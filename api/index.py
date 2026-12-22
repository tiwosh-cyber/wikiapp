"""WikiApp API — lot 1 : santé et compteurs anonymes (aucune authentification)."""
import os
import re
import unicodedata
from typing import Annotated, Literal
from uuid import UUID

import psycopg
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

app = FastAPI(title='WikiApp API')

Text300 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
TODAY = "(now() AT TIME ZONE 'UTC')::date"
# Hypothèse DEV en attente de Q2 : e-mails et longues suites de chiffres (téléphone, carte)
# restent dans les volumes mais ne sont pas conservés dans term_daily.
PERSONAL = re.compile(r'@|(?:\d[\s.-]?){9,}')


class Event(BaseModel):
    model_config = ConfigDict(extra='forbid')
    event_id: UUID


class Search(Event):
    query: Text300
    # 'pending' : envoyé à la validation, avant la réponse Wikipédia ; null : échec Wikipédia.
    results: Literal['pending'] | Annotated[int, Field(strict=True, ge=0, le=10_000)] | None


class Click(Event):
    title: Text300
    source: Literal['result', 'suggestion', 'on_this_day']


def normalize_term(query: str) -> str:
    return ' '.join(unicodedata.normalize('NFKC', query).casefold().split())


def term_eligible(term: str) -> bool:
    return 0 < len(term) <= 300 and not PERSONAL.search(term)


def record(event_id: UUID, statements: list[tuple[str, tuple]], outcome: list[tuple[str, tuple]] | tuple = (), pending: bool = False) -> None:
    """Applique les agrégats une seule fois par event_id, dans une transaction.

    pending : événement en attente de résultat (seuls `statements` sont appliqués).
    Sinon, événement résolu : `statements` + `outcome` s'il est nouveau, `outcome` seul s'il était
    en attente, rien s'il était déjà résolu — quel que soit l'ordre d'arrivée des deux envois.
    """
    url = os.environ.get('DATABASE_URL')
    if not url:
        raise HTTPException(503, 'Base de données indisponible')
    try:
        # prepare_threshold=None : compatible avec le pooler Neon (PgBouncer, mode transaction).
        with psycopg.connect(url, connect_timeout=5, prepare_threshold=None) as conn:
            if pending:
                new = conn.execute(
                    'INSERT INTO event_receipts (event_id, resolved) VALUES (%s, false) ON CONFLICT DO NOTHING', (event_id,)
                ).rowcount
                todo = statements if new else []
            else:
                # Ligne verrouillée par ON CONFLICT : deux résolutions concurrentes ne s'appliquent qu'une fois.
                # xmax = 0 : ligne insérée (événement inconnu) plutôt que passée de l'attente à résolue.
                row = conn.execute(
                    'INSERT INTO event_receipts (event_id) VALUES (%s) ON CONFLICT (event_id) DO UPDATE SET resolved = true '
                    'WHERE NOT event_receipts.resolved RETURNING xmax = 0', (event_id,)
                ).fetchone()
                todo = [] if row is None else [*(statements if row[0] else []), *outcome]
            for sql, params in todo:
                conn.execute(sql, params)
            # shortcut: purge à chaque événement, suffisant pour un petit MVP ; passer à une tâche planifiée si le volume grandit.
            conn.execute("DELETE FROM event_receipts WHERE received_at < now() - interval '1 day'")
    except psycopg.Error:
        raise HTTPException(503, 'Base de données indisponible') from None


@app.get('/api/health')
def health():
    return {'status': 'ok'}


@app.post('/api/searches', status_code=204)
def post_search(body: Search, authorization: Annotated[str | None, Header()] = None):
    if authorization is not None:
        # Lot 1 : aucun jeton n'est vérifiable ; pas de bascule silencieuse en anonyme.
        raise HTTPException(401, 'Authentification non disponible')
    # La soumission compte dès 'pending' ; le résultat (0 ou échec) s'ajoute à sa réception.
    # Une soumission restée en attente (onglet fermé avant Wikipédia) n'est ni un 0 ni un échec.
    upsert = (
        f'INSERT INTO search_daily (day, signed_in, searches, zero_results, failed) VALUES ({TODAY}, false, %s, %s, %s) '
        'ON CONFLICT (day, signed_in) DO UPDATE SET searches = search_daily.searches + EXCLUDED.searches, '
        'zero_results = search_daily.zero_results + EXCLUDED.zero_results, failed = search_daily.failed + EXCLUDED.failed'
    )
    pending = body.results == 'pending'
    statements = [(upsert, (1, 0, 0))]
    outcome = [] if pending or body.results else [(upsert, (0, int(body.results == 0), int(body.results is None)))]
    term = normalize_term(body.query)
    if term_eligible(term):
        statements.append((
            f'INSERT INTO term_daily (day, term, count) VALUES ({TODAY}, %s, 1) '
            'ON CONFLICT (day, term) DO UPDATE SET count = term_daily.count + 1',
            (term,),
        ))
    record(body.event_id, statements, outcome, pending)


@app.post('/api/clicks', status_code=204)
def post_click(body: Click):
    record(body.event_id, [(
        f'INSERT INTO click_daily (day, title, source, count) VALUES ({TODAY}, %s, %s, 1) '
        'ON CONFLICT (day, title, source) DO UPDATE SET count = click_daily.count + 1',
        (body.title, body.source),
    )])
