"""Intégration SQL réelle : exige TEST_DATABASE_URL (URL directe, non poolée, d'une branche Neon DEV/test).

Ignoré sans cette variable : aucune base n'est simulée. Chaque exécution travaille dans un schéma
temporaire `lot1_test_<hex>` supprimé à la fin ; rien n'est écrit dans `public`.
"""
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote

import psycopg
import pytest
from fastapi.testclient import TestClient

from api.index import app
from api.migrations.apply import apply
from api.tests.tokens import bearer, make_token

URL = os.environ.get('TEST_DATABASE_URL')
pytestmark = pytest.mark.skipif(not URL, reason='TEST_DATABASE_URL absent : branche Neon DEV/test requise')
TODAY = "(now() AT TIME ZONE 'UTC')::date"
MIGRATIONS = ['001_init.sql', '002_pending_receipts.sql', '003_accounts.sql', '004_answered_by_submission_day.sql']
TABLES = ('event_receipts', 'search_daily', 'term_daily', 'click_daily', 'search_history', 'admin_users')
A, B = bearer(make_token('user-a')), bearer(make_token('user-b'))


@pytest.fixture(scope='module')
def db():
    schema = f'lot1_test_{uuid.uuid4().hex[:12]}'
    with psycopg.connect(URL, autocommit=True) as admin:
        admin.execute(f'CREATE SCHEMA {schema}')
        try:
            scoped = URL + ('&' if '?' in URL else '?') + 'options=' + quote(f'-c search_path={schema}')
            with psycopg.connect(scoped, autocommit=True) as conn:
                assert apply(conn) == MIGRATIONS  # base neuve
                assert apply(conn) == MIGRATIONS  # base existante
                yield conn, scoped
        finally:
            admin.execute(f'DROP SCHEMA {schema} CASCADE')


@pytest.fixture
def api(db, monkeypatch):
    conn, scoped = db
    monkeypatch.setenv('DATABASE_URL', scoped)
    for table in TABLES:
        conn.execute(f'TRUNCATE {table}')
    return TestClient(app), conn


def rows(conn, sql):
    return conn.execute(sql).fetchall()


def test_search_counts_once_and_retransmission_is_ignored(api):
    client, conn = api
    body = {'event_id': str(uuid.uuid4()), 'query': '  Mercure ', 'results': 3}
    assert client.post('/api/searches', json=body).status_code == 204
    assert client.post('/api/searches', json=body).status_code == 204
    assert rows(conn, f'SELECT signed_in, searches, zero_results, failed FROM search_daily WHERE day = {TODAY}') == [(False, 1, 0, 0)]
    assert rows(conn, 'SELECT term, count FROM term_daily') == [('mercure', 1)]


def test_zero_results_and_failed(api):
    client, conn = api
    client.post('/api/searches', json={'event_id': str(uuid.uuid4()), 'query': 'zzzz', 'results': 0})
    client.post('/api/searches', json={'event_id': str(uuid.uuid4()), 'query': 'zzzz', 'results': None})
    assert rows(conn, 'SELECT searches, zero_results, failed FROM search_daily') == [(2, 1, 1)]
    assert rows(conn, 'SELECT term, count FROM term_daily') == [('zzzz', 2)]


def stats(conn):
    return rows(conn, 'SELECT searches, zero_results, failed FROM search_daily') + rows(conn, 'SELECT term, count FROM term_daily')


def test_pending_counts_at_submission_and_is_not_zero_results(api):
    # Onglet fermé avant la réponse Wikipédia : seul l'envoi « pending » arrive.
    client, conn = api
    body = {'event_id': str(uuid.uuid4()), 'query': 'Mercure', 'results': 'pending'}
    assert client.post('/api/searches', json=body).status_code == 204
    assert client.post('/api/searches', json=body).status_code == 204  # retransmission
    assert stats(conn) == [(1, 0, 0), ('mercure', 1)]
    assert rows(conn, 'SELECT resolved FROM event_receipts') == [(False,)]


@pytest.mark.parametrize('results, outcome', [(3, (1, 0, 0)), (0, (1, 1, 0)), (None, (1, 0, 1))])
@pytest.mark.parametrize('order', ['pending_first', 'result_first', 'result_only'])
def test_pending_then_result_counts_once_in_any_order(api, results, outcome, order):
    client, conn = api
    event_id = str(uuid.uuid4())
    pending = {'event_id': event_id, 'query': 'Mercure', 'results': 'pending'}
    result = pending | {'results': results}
    sequence = {'pending_first': [pending, result, result, pending],
                'result_first': [result, pending, result],
                'result_only': [result, result]}[order]  # result_only : envoi « pending » perdu
    for body in sequence:
        assert client.post('/api/searches', json=body).status_code == 204
    assert stats(conn) == [outcome, ('mercure', 1)]
    assert rows(conn, 'SELECT resolved FROM event_receipts') == [(True,)]


def test_concurrent_pending_and_results_count_once(api):
    client, conn = api
    pending = {'event_id': str(uuid.uuid4()), 'query': 'Mercure', 'results': 'pending'}
    bodies = [pending, pending | {'results': 0}] * 4
    with ThreadPoolExecutor(8) as pool:
        assert {r.status_code for r in pool.map(lambda b: client.post('/api/searches', json=b), bodies)} == {204}
    assert stats(conn) == [(1, 1, 0), ('mercure', 1)]


def test_personal_term_counted_in_volume_only(api):
    client, conn = api
    client.post('/api/searches', json={'event_id': str(uuid.uuid4()), 'query': 'jean@example.org', 'results': 0})
    assert rows(conn, 'SELECT searches FROM search_daily') == [(1,)]
    assert rows(conn, 'SELECT count(*) FROM term_daily') == [(0,)]


def test_suggestion_click_does_not_count_as_search(api):
    client, conn = api
    body = {'event_id': str(uuid.uuid4()), 'title': 'Mercure (planète)', 'source': 'suggestion'}
    assert client.post('/api/clicks', json=body).status_code == 204
    assert client.post('/api/clicks', json=body).status_code == 204
    assert rows(conn, 'SELECT title, source, count FROM click_daily') == [('Mercure (planète)', 'suggestion', 1)]
    assert rows(conn, 'SELECT count(*) FROM search_daily') == [(0,)]


def test_injection_is_stored_as_text(api):
    client, conn = api
    query = "x'); DROP TABLE term_daily; --"
    assert client.post('/api/searches', json={'event_id': str(uuid.uuid4()), 'query': query, 'results': 0}).status_code == 204
    assert rows(conn, 'SELECT term FROM term_daily') == [(query.lower(),)]


# --- Lot 2 : historique privé et rôle lu en base.

def submit(client, query, headers, results=3):
    body = {'event_id': str(uuid.uuid4()), 'query': query, 'results': results}
    assert client.post('/api/searches', json=body, headers=headers).status_code == 204
    return body


def test_signed_in_search_writes_history_once(api):
    client, conn = api
    body = submit(client, '  Mercure ', A)
    assert client.post('/api/searches', json=body, headers=A).status_code == 204  # retransmission
    assert rows(conn, 'SELECT user_id, query FROM search_history') == [('user-a', 'Mercure')]
    assert rows(conn, 'SELECT signed_in, searches FROM search_daily') == [(True, 1)]


def test_anonymous_and_invalid_token_write_no_history(api):
    client, conn = api
    submit(client, 'Mercure', {})
    body = {'event_id': str(uuid.uuid4()), 'query': 'Vénus', 'results': 1}
    assert client.post('/api/searches', json=body, headers=bearer('x.y.z')).status_code == 401
    assert rows(conn, 'SELECT count(*) FROM search_history') == [(0,)]
    assert rows(conn, 'SELECT signed_in, searches FROM search_daily') == [(False, 1)]  # rien pour le 401


def test_history_is_private_and_body_identity_ignored(api):
    client, conn = api
    submit(client, 'Mercure', A)
    submit(client, 'Vénus', B)
    body = {'event_id': str(uuid.uuid4()), 'query': 'Mars', 'results': 1, 'user_id': 'user-b'}
    assert client.post('/api/searches', json=body, headers=A).status_code == 422
    assert [e['query'] for e in client.get('/api/history', headers=A).json()] == ['Mercure']
    assert [e['query'] for e in client.get('/api/history', headers=B).json()] == ['Vénus']


def test_cannot_delete_another_account_entry(api):
    client, conn = api
    submit(client, 'Vénus', B)
    b_id = client.get('/api/history', headers=B).json()[0]['id']
    assert client.delete(f'/api/history/{b_id}', headers=A).status_code == 404
    assert client.delete('/api/history', headers=A).status_code == 204
    assert rows(conn, 'SELECT user_id, query FROM search_history') == [('user-b', 'Vénus')]
    assert client.delete(f'/api/history/{b_id}', headers=B).status_code == 204
    assert client.delete(f'/api/history/{b_id}', headers=B).status_code == 404


def test_history_order_limit_and_clear(api):
    client, conn = api
    for i in range(52):
        submit(client, f'terme {i}', A)
    entries = client.get('/api/history', headers=A).json()
    assert len(entries) == 50 and entries[0]['query'] == 'terme 51'
    assert client.delete('/api/history', headers=A).status_code == 204
    assert client.get('/api/history', headers=A).json() == []


@pytest.mark.parametrize('order', ['pending_first', 'result_first'])
def test_signed_in_two_phases_one_search_one_history_entry(api, order):
    client, conn = api
    pending = {'event_id': str(uuid.uuid4()), 'query': 'Mercure', 'results': 'pending'}
    result = pending | {'results': 0}
    for body in ([pending, result, result, pending] if order == 'pending_first' else [result, pending]):
        assert client.post('/api/searches', json=body, headers=A).status_code == 204
    assert rows(conn, 'SELECT signed_in, searches, zero_results, failed FROM search_daily') == [(True, 1, 1, 0)]
    assert rows(conn, 'SELECT user_id, query FROM search_history') == [('user-a', 'Mercure')]
    assert rows(conn, 'SELECT term, count FROM term_daily') == [('mercure', 1)]


def test_signed_in_pending_without_result_stays_unknown(api):
    # Onglet fermé connecté : recherche comptée, historique écrit, résultat inconnu (ni 0 ni échec).
    client, conn = api
    body = {'event_id': str(uuid.uuid4()), 'query': 'Mercure', 'results': 'pending'}
    assert client.post('/api/searches', json=body, headers=A).status_code == 204
    assert rows(conn, 'SELECT signed_in, searches, zero_results, failed FROM search_daily') == [(True, 1, 0, 0)]
    assert rows(conn, 'SELECT user_id, query FROM search_history') == [('user-a', 'Mercure')]
    assert rows(conn, 'SELECT user_id, resolved FROM event_receipts') == [('user-a', False)]


@pytest.mark.parametrize('first, second', [(A, B), (A, {}), ({}, A)])
def test_receipt_cannot_be_resolved_by_another_owner(api, first, second):
    # Autre compte, ou bascule compte/anonyme (déconnexion) : la résolution est ignorée, rien n'est mélangé.
    client, conn = api
    pending = {'event_id': str(uuid.uuid4()), 'query': 'Mercure', 'results': 'pending'}
    assert client.post('/api/searches', json=pending, headers=first).status_code == 204
    assert client.post('/api/searches', json=pending | {'results': None}, headers=second).status_code == 204
    assert rows(conn, 'SELECT signed_in, searches, zero_results, failed FROM search_daily') == [(first is A, 1, 0, 0)]
    assert rows(conn, 'SELECT user_id, query FROM search_history') == ([('user-a', 'Mercure')] if first is A else [])
    assert rows(conn, 'SELECT resolved FROM event_receipts') == [(False,)]
    # Le vrai propriétaire peut toujours résoudre.
    assert client.post('/api/searches', json=pending | {'results': None}, headers=first).status_code == 204
    assert rows(conn, 'SELECT searches, failed FROM search_daily') == [(1, 1)]


def test_anonymous_receipt_has_no_identifier(api):
    client, conn = api
    submit(client, 'Mercure', {}, results='pending')
    assert rows(conn, 'SELECT user_id FROM event_receipts') == [(None,)]


def test_invalid_token_on_resolution_is_401_and_changes_nothing(api):
    client, conn = api
    pending = submit(client, 'Mercure', A, results='pending')
    assert client.post('/api/searches', json=pending | {'results': 0}, headers=bearer('x.y.z')).status_code == 401
    assert rows(conn, 'SELECT signed_in, searches, zero_results FROM search_daily') == [(True, 1, 0)]
    assert rows(conn, 'SELECT resolved FROM event_receipts') == [(False,)]


def test_role_comes_from_database_only(api):
    client, conn = api
    spoofed = A | {'X-Is-Admin': 'true', 'X-User-Id': 'admin'}
    assert client.get('/api/me', headers=spoofed).json() == {'isAdmin': False}
    conn.execute("INSERT INTO admin_users (user_id) VALUES ('user-a')")
    assert client.get('/api/me', headers=A).json() == {'isAdmin': True}
    assert client.get('/api/me', headers=B).json() == {'isAdmin': False}


def test_admin_stats_requires_admin_role_in_database(api):
    client, conn = api
    assert client.get('/api/admin/stats').status_code == 401
    spoofed = A | {'X-Is-Admin': 'true', 'X-User-Id': 'admin'}
    response = client.get('/api/admin/stats?isAdmin=true', headers=spoofed)
    assert response.status_code == 403 and 'daily' not in response.text
    conn.execute("INSERT INTO admin_users (user_id) VALUES ('user-a')")
    assert client.get('/api/admin/stats', headers=A).status_code == 200
    assert client.get('/api/admin/stats', headers=B).status_code == 403


# --- Lot 3 : réserve R-ADM-01 (dénominateur, jour de soumission) et tableau de bord.

def test_result_is_attached_to_submission_day_and_answered_counted(api):
    client, conn = api
    pending = submit(client, 'Mercure', {}, results='pending')
    # Soumission la veille (UTC), résultat reçu aujourd'hui : simulé en reculant le jour du reçu.
    conn.execute(f'UPDATE event_receipts SET day = {TODAY} - 1')
    conn.execute(f'UPDATE search_daily SET day = {TODAY} - 1')
    assert client.post('/api/searches', json=pending | {'results': 0}).status_code == 204
    assert rows(conn, f'SELECT day = {TODAY} - 1, searches, zero_results, failed, answered FROM search_daily') == [(True, 1, 1, 0, 1)]
    submit(client, 'Vénus', {}, results=4)
    submit(client, 'Mars', {}, results=None)
    submit(client, 'Pluton', {}, results='pending')  # jamais résolue
    assert rows(conn, f'SELECT searches, zero_results, failed, answered FROM search_daily WHERE day = {TODAY}') == [(3, 0, 1, 1)]


def test_migration_004_keeps_legacy_denominator_unknown(api):
    client, conn = api
    submit(client, 'Mercure', {}, results=0)
    conn.execute('UPDATE search_daily SET answered = NULL')  # ligne antérieure à 004
    submit(client, 'Vénus', {}, results=2)
    assert rows(conn, 'SELECT searches, zero_results, answered FROM search_daily') == [(2, 1, None)]


def test_admin_stats_match_reference_sql_without_individual_data(api):
    client, conn = api
    conn.execute("INSERT INTO admin_users (user_id) VALUES ('user-a')")
    for i in range(6):
        submit(client, 'Mercure', A if i % 2 else {}, results=3)
    for query in ['zzzz'] * 5 + ['sida'] * 6 + ['rare'] * 4:
        submit(client, query, {}, results=0)
    submit(client, 'Pluton', {}, results='pending')
    submit(client, 'Mars', B, results=None)
    for i in range(5):
        client.post('/api/clicks', json={'event_id': str(uuid.uuid4()), 'title': 'Mercure (planète)', 'source': 'result'})
    # Jour antérieur à 004 (dénominateur inconnu) et jour hors période.
    conn.execute(f"INSERT INTO search_daily VALUES ({TODAY} - 3, false, 7, 2, 0, NULL), ({TODAY} - 40, false, 9, 0, 0, 9)")
    body = client.get('/api/admin/stats?days=30', headers=A).json()
    totals = body['totals']
    [(searches, signed, zero, failed, answered)] = rows(conn, f'''
        SELECT sum(searches), sum(searches) FILTER (WHERE signed_in), sum(zero_results) FILTER (WHERE answered IS NOT NULL),
               sum(failed), sum(answered) FROM search_daily WHERE day > {TODAY} - 30''')
    assert (totals['searches'], totals['signedIn'], totals['anonymous']) == (searches, signed, searches - signed) == (30, 4, 26)
    assert (totals['zeroResults'], totals['answered'], totals['failed']) == (zero, answered, failed) == (15, 21, 1)
    assert totals['zeroResultRate'] == 15 / 21 and totals['pending'] == 1 and totals['unknownDays'] == 1
    assert totals['previousSearches'] == 9 and len(body['daily']) == 30 and body['minCount'] == 5  # J-40 : période précédente
    [(today,)] = rows(conn, f'SELECT {TODAY}::text')
    assert body['daily'][-1] == {'day': today, 'searches': 23, 'signedIn': 4, 'anonymous': 19,
                                 'zeroResults': 15, 'failed': 1, 'answered': 21, 'pending': 1}
    assert body['daily'][-4]['answered'] is None and body['daily'][-4]['pending'] is None
    # Sensible (sida) et rare (4 < 5) absents du Top 10, mais comptés dans les volumes ci-dessus.
    assert body['topTerms'] == [{'label': 'mercure', 'count': 6}, {'label': 'zzzz', 'count': 5}]
    assert body['topArticles'] == [{'label': 'Mercure (planète)', 'count': 5}]
    assert 'user-' not in str(body) and 'user_id' not in str(body)


def test_admin_top10_survives_more_than_200_sensitive_labels(api):
    # Reproduction du NO GO QA lot 3 : 201 libellés « sida » à 20 occurrences devant un libellé admissible à 5.
    client, conn = api
    conn.execute("INSERT INTO admin_users (user_id) VALUES ('user-a')")
    conn.execute(f"INSERT INTO term_daily SELECT {TODAY}, 'sida ' || i, 20 FROM generate_series(1, 201) i")
    conn.execute(f"INSERT INTO click_daily SELECT {TODAY}, 'Sida ' || i, 'result', 20 FROM generate_series(1, 201) i")
    conn.execute(f"INSERT INTO term_daily VALUES ({TODAY}, 'mercure', 5)")
    conn.execute(f"INSERT INTO click_daily VALUES ({TODAY}, 'Mercure (planète)', 'result', 5)")
    body = client.get('/api/admin/stats?days=30', headers=A).json()
    assert body['topTerms'] == [{'label': 'mercure', 'count': 5}]
    assert body['topArticles'] == [{'label': 'Mercure (planète)', 'count': 5}]


def test_history_injection_is_stored_as_text(api):
    client, conn = api
    query = "x'); DELETE FROM search_history; --"
    submit(client, query, A)
    submit(client, 'Mercure', B)
    assert [e['query'] for e in client.get('/api/history', headers=A).json()] == [query]
    assert rows(conn, 'SELECT count(*) FROM search_history') == [(2,)]
