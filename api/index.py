"""WikiApp API — lot 1 : santé et compteurs anonymes ; lot 2 : session vérifiée, /me et historique privé."""
import os
import re
import unicodedata
from datetime import timedelta
from itertools import islice
from typing import Annotated, Literal
from uuid import UUID

import psycopg
from fastapi import Depends, FastAPI, Header, HTTPException, Path, Query
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from api.auth import user_id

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


def record(event_id: UUID, statements: list[tuple[str, tuple]], outcome: list[tuple[str, tuple]] | tuple = (),
           pending: bool = False, owner: str | None = None) -> None:
    """Applique les agrégats une seule fois par event_id, dans une transaction.

    pending : événement en attente de résultat (seuls `statements` sont appliqués).
    Sinon, événement résolu : `statements` + `outcome` s'il est nouveau, `outcome` seul s'il était
    en attente, rien s'il était déjà résolu — quel que soit l'ordre d'arrivée des deux envois.
    owner : compte vérifié (None = anonyme). Un reçu en attente n'est résolu que par le même propriétaire ;
    sinon rien n'est appliqué (ni mélange compte/anonyme, ni résolution par un autre compte).
    """
    url = os.environ.get('DATABASE_URL')
    if not url:
        raise HTTPException(503, 'Base de données indisponible')
    try:
        # prepare_threshold=None : compatible avec le pooler Neon (PgBouncer, mode transaction).
        with psycopg.connect(url, connect_timeout=5, prepare_threshold=None) as conn:
            if pending:
                new = conn.execute(
                    'INSERT INTO event_receipts (event_id, resolved, user_id) VALUES (%s, false, %s) ON CONFLICT DO NOTHING',
                    (event_id, owner),
                ).rowcount
                todo = statements if new else []
            else:
                # Ligne verrouillée par ON CONFLICT : deux résolutions concurrentes ne s'appliquent qu'une fois.
                # xmax = 0 : ligne insérée (événement inconnu) plutôt que passée de l'attente à résolue.
                row = conn.execute(
                    'INSERT INTO event_receipts (event_id, user_id) VALUES (%s, %s) ON CONFLICT (event_id) DO UPDATE SET resolved = true '
                    'WHERE NOT event_receipts.resolved AND event_receipts.user_id IS NOT DISTINCT FROM EXCLUDED.user_id '
                    'RETURNING xmax = 0', (event_id, owner)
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
    # Lot 2 : tout en-tête Authorization doit être un jeton valide (401 sinon, pas de bascule en anonyme).
    uid = user_id(authorization) if authorization is not None else None
    # La soumission compte dès 'pending' ; le résultat (0 ou échec) s'ajoute à sa réception.
    # Une soumission restée en attente (onglet fermé avant Wikipédia) n'est ni un 0 ni un échec.
    upsert = (
        f'INSERT INTO search_daily (day, signed_in, searches, zero_results, failed) VALUES ({TODAY}, %s, %s, %s, %s) '
        'ON CONFLICT (day, signed_in) DO UPDATE SET searches = search_daily.searches + EXCLUDED.searches, '
        'zero_results = search_daily.zero_results + EXCLUDED.zero_results, failed = search_daily.failed + EXCLUDED.failed'
    )
    signed_in = uid is not None
    pending = body.results == 'pending'
    statements = [(upsert, (signed_in, 1, 0, 0))]
    # Lot 3 (R-ADM-01) : le résultat s'ajoute au jour UTC de soumission porté par le reçu (même s'il arrive après
    # minuit) ; `answered` = réponses abouties, dénominateur de la part « sans résultat ». Le reçu est déjà écrit
    # par `record` dans la même transaction, avant cette instruction.
    outcome = [] if pending else [(
        'INSERT INTO search_daily (day, signed_in, searches, zero_results, failed, answered) '
        'SELECT day, %s, 0, %s, %s, %s FROM event_receipts WHERE event_id = %s '
        'ON CONFLICT (day, signed_in) DO UPDATE SET zero_results = search_daily.zero_results + EXCLUDED.zero_results, '
        'failed = search_daily.failed + EXCLUDED.failed, answered = search_daily.answered + EXCLUDED.answered',
        (signed_in, int(body.results == 0), int(body.results is None), int(body.results is not None), body.event_id),
    )]
    if uid:
        # Appliqué avec la première phase reçue (même event_id) : une seule entrée, retransmissions ignorées.
        statements.append(('INSERT INTO search_history (user_id, query) VALUES (%s, %s)', (uid, body.query)))
    term = normalize_term(body.query)
    if term_eligible(term):
        statements.append((
            f'INSERT INTO term_daily (day, term, count) VALUES ({TODAY}, %s, 1) '
            'ON CONFLICT (day, term) DO UPDATE SET count = term_daily.count + 1',
            (term,),
        ))
    record(body.event_id, statements, outcome, pending, uid)


@app.post('/api/clicks', status_code=204)
def post_click(body: Click):
    record(body.event_id, [(
        f'INSERT INTO click_daily (day, title, source, count) VALUES ({TODAY}, %s, %s, 1) '
        'ON CONFLICT (day, title, source) DO UPDATE SET count = click_daily.count + 1',
        (body.title, body.source),
    )])


# --- Lot 2 : routes authentifiées. L'identité vient uniquement du JWT vérifié (jamais du corps ni d'un en-tête libre).

def session(authorization: Annotated[str | None, Header()] = None) -> str:
    if authorization is None:
        raise HTTPException(401, 'Session requise')
    return user_id(authorization)


Session = Annotated[str, Depends(session)]


def run(sql: str, params: tuple) -> tuple[list[tuple], int]:
    """Une requête paramétrée ; renvoie (lignes, nombre de lignes touchées)."""
    url = os.environ.get('DATABASE_URL')
    if not url:
        raise HTTPException(503, 'Base de données indisponible')
    try:
        with psycopg.connect(url, connect_timeout=5, prepare_threshold=None) as conn:
            cursor = conn.execute(sql, params)
            return (cursor.fetchall() if cursor.description else []), cursor.rowcount
    except psycopg.Error:
        raise HTTPException(503, 'Base de données indisponible') from None


@app.get('/api/me')
def me(uid: Session):
    rows, _ = run('SELECT 1 FROM admin_users WHERE user_id = %s', (uid,))
    return {'isAdmin': bool(rows)}


@app.get('/api/history')
def history(uid: Session):
    # Hypothèse DEV Q7 : 50 dernières entrées.
    rows, _ = run('SELECT id, query, created_at FROM search_history WHERE user_id = %s '
                  'ORDER BY created_at DESC, id DESC LIMIT 50', (uid,))
    return [{'id': id, 'query': query, 'createdAt': created_at.isoformat()} for id, query, created_at in rows]


@app.delete('/api/history/{entry_id}', status_code=204)
def delete_entry(entry_id: Annotated[int, Path(ge=1, le=2**63 - 1)], uid: Session):
    # 404 aussi pour l'entrée d'un autre compte : rien n'est divulgué.
    if not run('DELETE FROM search_history WHERE id = %s AND user_id = %s', (entry_id, uid))[1]:
        raise HTTPException(404, 'Entrée introuvable')


@app.delete('/api/history', status_code=204)
def clear_history(uid: Session):
    run('DELETE FROM search_history WHERE user_id = %s', (uid,))


# --- Lot 3 : tableau de bord administrateur. Agrégats seulement : ni historique individuel, ni user_id.

# Proposition DEV non validée (Q2), à relire par Pierre. Un terme ou un titre contenant l'un de ces mots est exclu
# des Top 10 (il reste compté dans les volumes). Complétable sans code par STATS_SENSITIVE_TERMS (mots séparés par
# des virgules). Prudence : on préfère exclure à tort un terme anodin qu'afficher une donnée sensible.
SENSITIVE = frozenset(normalize_term(w) for w in (
    'sexe sexuel sexuelle sexualité porno pornographie viol inceste pédophilie prostitution '
    'suicide avortement ivg vih sida cancer maladie dépression handicap psychiatrie overdose drogue '
    'homosexuel homosexuelle homosexualité gay lesbienne bisexuel transgenre trans '
    'religion musulman musulmane juif juive chrétien chrétienne athée '
    'adresse téléphone salaire dette casier condamnation plainte'
).split())


def rank_threshold() -> int:
    # Seuil de rareté (Q2, proposition DEV non validée : 5 occurrences sur la période), configurable par STATS_MIN_COUNT.
    try:
        return max(1, int(os.environ.get('STATS_MIN_COUNT', '5')))
    except ValueError:
        return 5


def displayable(label: str) -> bool:
    words = set(re.findall(r'\w+', normalize_term(label)))
    extra = {normalize_term(w) for w in os.environ.get('STATS_SENSITIVE_TERMS', '').split(',') if w.strip()}
    return term_eligible(normalize_term(label)) and not words & (SENSITIVE | extra)


def top10(rows) -> list[dict]:
    # islice : on cesse de consommer `rows` (donc de lire des lots) dès les 10 libellés admissibles trouvés.
    return [{'label': label, 'count': count}
            for label, count in islice(((l, c) for l, c in rows if displayable(l)), 10)]


def batches(sql: str, params: tuple, size: int = 200):
    # Lots successifs du classement : le filtre de confidentialité (Python) ne peut plus vider le Top 10.
    offset = 0
    while True:
        rows, _ = run(f'{sql} LIMIT %s OFFSET %s', (*params, size, offset))
        yield from rows
        if len(rows) < size:
            return
        offset += size


@app.get('/api/admin/stats')
def admin_stats(uid: Session, days: Annotated[int, Query(ge=1, le=365)] = 30):
    # Autorisation côté serveur à chaque appel : rôle lu en base, 403 sans aucune donnée.
    if not run('SELECT 1 FROM admin_users WHERE user_id = %s', (uid,))[0]:
        raise HTTPException(403, 'Accès réservé aux administrateurs')
    # Période : les `days` derniers jours UTC, aujourd'hui compris ; « évolution » = comparaison à la période précédente.
    period = f'day > {TODAY} - %s::int AND day <= {TODAY}'
    daily, _ = run(f'SELECT day, signed_in, searches, zero_results, failed, answered FROM search_daily WHERE {period}', (days,))
    [(today, previous)], _ = run(f'SELECT {TODAY}, coalesce(sum(searches), 0) FROM search_daily '
                                 f'WHERE day > {TODAY} - %s::int AND day <= {TODAY} - %s::int', (2 * days, days))
    threshold = rank_threshold()
    # Ordre total (n DESC, libellé) : pagination par OFFSET déterministe.
    ranking = 'SELECT {0}, sum(count) AS n FROM {1} WHERE ' + period + ' GROUP BY {0} HAVING sum(count) >= %s ORDER BY n DESC, {0}'
    top_terms = top10(batches(ranking.format('term', 'term_daily'), (days, threshold)))
    top_articles = top10(batches(ranking.format('title', 'click_daily'), (days, threshold)))

    by_day = {}
    for day, signed_in, searches, zero, failed, answered in daily:
        d = by_day.setdefault(day, {'signedIn': 0, 'anonymous': 0, 'zeroResults': 0, 'failed': 0, 'answered': 0})
        d['signedIn' if signed_in else 'anonymous'] += searches
        d['zeroResults'] += zero
        d['failed'] += failed
        # Inconnu si l'une des deux lignes du jour est antérieure à la migration 004.
        d['answered'] = None if answered is None or d['answered'] is None else d['answered'] + answered
    series = []
    for offset in range(days - 1, -1, -1):
        day = today - timedelta(days=offset)
        d = by_day.get(day, {'signedIn': 0, 'anonymous': 0, 'zeroResults': 0, 'failed': 0, 'answered': 0})
        searches = d['signedIn'] + d['anonymous']
        known = d['answered'] is not None
        series.append({'day': day.isoformat(), 'searches': searches, **d,
                       # En attente : soumissions jamais résolues (onglet fermé avant la réponse) — ni 0 ni échec.
                       'pending': searches - d['answered'] - d['failed'] if known else None})
    measured = [d for d in series if d['answered'] is not None]
    answered = sum(d['answered'] for d in measured)
    zero = sum(d['zeroResults'] for d in measured)
    return {
        'days': days,
        'minCount': threshold,
        'daily': series,
        'totals': {
            'searches': sum(d['searches'] for d in series),
            'signedIn': sum(d['signedIn'] for d in series),
            'anonymous': sum(d['anonymous'] for d in series),
            'failed': sum(d['failed'] for d in series),
            'previousSearches': previous,
            # Part « sans résultat » = 0 résultat / réponses abouties, sur les seuls jours où le dénominateur est connu.
            'answered': answered,
            'zeroResults': zero,
            'pending': sum(d['pending'] for d in measured),
            'zeroResultRate': zero / answered if answered else None,
            'unknownDays': len(series) - len(measured),
        },
        'topTerms': top_terms,
        'topArticles': top_articles,
    }
