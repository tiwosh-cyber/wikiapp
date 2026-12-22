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
    results: Annotated[int, Field(strict=True, ge=0, le=10_000)] | None  # null : échec Wikipédia


class Click(Event):
    title: Text300
    source: Literal['result', 'suggestion', 'on_this_day']


def normalize_term(query: str) -> str:
    return ' '.join(unicodedata.normalize('NFKC', query).casefold().split())


def term_eligible(term: str) -> bool:
    return 0 < len(term) <= 300 and not PERSONAL.search(term)


def record(event_id: UUID, statements: list[tuple[str, tuple]]) -> None:
    """Applique les agrégats une seule fois par event_id, dans une transaction."""
    url = os.environ.get('DATABASE_URL')
    if not url:
        raise HTTPException(503, 'Base de données indisponible')
    try:
        # prepare_threshold=None : compatible avec le pooler Neon (PgBouncer, mode transaction).
        with psycopg.connect(url, connect_timeout=5, prepare_threshold=None) as conn:
            new = conn.execute(
                'INSERT INTO event_receipts (event_id) VALUES (%s) ON CONFLICT DO NOTHING', (event_id,)
            ).rowcount
            if new:
                for sql, params in statements:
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
    statements = [(
        f'INSERT INTO search_daily (day, signed_in, searches, zero_results, failed) VALUES ({TODAY}, false, 1, %s, %s) '
        'ON CONFLICT (day, signed_in) DO UPDATE SET searches = search_daily.searches + 1, '
        'zero_results = search_daily.zero_results + EXCLUDED.zero_results, failed = search_daily.failed + EXCLUDED.failed',
        (int(body.results == 0), int(body.results is None)),
    )]
    term = normalize_term(body.query)
    if term_eligible(term):
        statements.append((
            f'INSERT INTO term_daily (day, term, count) VALUES ({TODAY}, %s, 1) '
            'ON CONFLICT (day, term) DO UPDATE SET count = term_daily.count + 1',
            (term,),
        ))
    record(body.event_id, statements)


@app.post('/api/clicks', status_code=204)
def post_click(body: Click):
    record(body.event_id, [(
        f'INSERT INTO click_daily (day, title, source, count) VALUES ({TODAY}, %s, %s, 1) '
        'ON CONFLICT (day, title, source) DO UPDATE SET count = click_daily.count + 1',
        (body.title, body.source),
    )])
