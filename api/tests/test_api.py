"""Contrat HTTP sans base : validation, refus et indisponibilité réelle de la base (503)."""
import uuid

import pytest
from fastapi.testclient import TestClient

from api.index import app, normalize_term, term_eligible

client = TestClient(app)


@pytest.fixture(autouse=True)
def no_database(monkeypatch):
    monkeypatch.delenv('DATABASE_URL', raising=False)


def search(**fields):
    return {'event_id': str(uuid.uuid4()), 'query': 'Mercure', 'results': 3} | fields


def click(**fields):
    return {'event_id': str(uuid.uuid4()), 'title': 'Mercure', 'source': 'result'} | fields


def test_health():
    assert client.get('/api/health').json() == {'status': 'ok'}


@pytest.mark.parametrize('body', [
    search(query='a' * 300), search(query='😀' * 300), search(query='  Mercure  '), search(results=0), search(results=None),
    search(results='pending'),
])
def test_valid_search_reaches_database(body):
    # Validation passée ; sans DATABASE_URL la base est réellement indisponible.
    assert client.post('/api/searches', json=body).status_code == 503


def test_valid_click_reaches_database():
    for source in ('result', 'suggestion', 'on_this_day'):
        assert client.post('/api/clicks', json=click(source=source)).status_code == 503


@pytest.mark.parametrize('body', [
    search(query=''), search(query='   '), search(query='a' * 301), search(query='😀' * 301),
    search(results=-1), search(results='3'), search(results=True), search(results=10_001),
    search(results='Pending'), search(results='done'), search(results=''),
    search(event_id='pas-un-uuid'), search(user_id='u1'), search(signed_in=True),
    {k: v for k, v in search().items() if k != 'results'},
    {k: v for k, v in search().items() if k != 'event_id'},
])
def test_invalid_search_is_422(body):
    assert client.post('/api/searches', json=body).status_code == 422


@pytest.mark.parametrize('body', [
    click(source='autre'), click(title=''), click(title='a' * 301), click(isAdmin=True),
    {k: v for k, v in click().items() if k != 'source'},
])
def test_invalid_click_is_422(body):
    assert client.post('/api/clicks', json=body).status_code == 422


def test_token_on_search_is_401_without_anonymous_fallback():
    response = client.post('/api/searches', json=search(), headers={'Authorization': 'Bearer x'})
    assert response.status_code == 401


def test_normalize_term():
    assert normalize_term('  Révolution   FRANÇAISE ') == 'révolution française'
    assert normalize_term('ﬁn\tdu\nmonde') == 'fin du monde'
    assert normalize_term("'; DROP TABLE term_daily; --") == "'; drop table term_daily; --"


@pytest.mark.parametrize('term, eligible', [
    ('mercure', True), ('guerre 1914-1918', True), ('😀', True),
    ('jean@example.org', False), ('06 12 34 56 78', False), ('4111111111111111', False),
    ('', False), ('a' * 301, False),
])
def test_term_eligible(term, eligible):
    assert term_eligible(term) is eligible
