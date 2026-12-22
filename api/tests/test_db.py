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

URL = os.environ.get('TEST_DATABASE_URL')
pytestmark = pytest.mark.skipif(not URL, reason='TEST_DATABASE_URL absent : branche Neon DEV/test requise')
TODAY = "(now() AT TIME ZONE 'UTC')::date"


@pytest.fixture(scope='module')
def db():
    schema = f'lot1_test_{uuid.uuid4().hex[:12]}'
    with psycopg.connect(URL, autocommit=True) as admin:
        admin.execute(f'CREATE SCHEMA {schema}')
        try:
            scoped = URL + ('&' if '?' in URL else '?') + 'options=' + quote(f'-c search_path={schema}')
            with psycopg.connect(scoped, autocommit=True) as conn:
                migrations = ['001_init.sql', '002_pending_receipts.sql']
                assert apply(conn) == migrations  # base neuve
                assert apply(conn) == migrations  # base existante
                yield conn, scoped
        finally:
            admin.execute(f'DROP SCHEMA {schema} CASCADE')


@pytest.fixture
def api(db, monkeypatch):
    conn, scoped = db
    monkeypatch.setenv('DATABASE_URL', scoped)
    for table in ('event_receipts', 'search_daily', 'term_daily', 'click_daily'):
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
