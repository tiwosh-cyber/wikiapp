"""Contrat HTTP sans base : validation, refus et indisponibilité réelle de la base (503)."""
import time
import uuid

import jwt
import pytest
from fastapi.testclient import TestClient

import api.auth
import api.index as index
from api.index import app, displayable, normalize_term, rank_threshold, term_eligible, top10
from api.tests.tokens import OTHER_KEY, bearer, jwks, make_token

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


# --- Lot 2 : sessions (JWKS de test Ed25519 générés, voir conftest.py ; aucun réseau, aucune base).

PROTECTED = [('get', '/api/me'), ('get', '/api/history'), ('delete', '/api/history'), ('delete', '/api/history/1'),
             ('get', '/api/admin/stats')]
BAD_TOKENS = {
    'expiré': make_token(exp=int(time.time()) - 10),
    'mal signé': make_token(key=OTHER_KEY),
    'iss erroné': make_token(iss='https://evil.invalid'),
    'alg none': make_token(key=None, algorithm='none'),
    'HS256': make_token(key='secret-partage-de-test-assez-long', algorithm='HS256'),
    'sans sub': make_token(sub=None),
    'sans exp': make_token(exp=None),
    'sub vide': make_token(sub=''),
    'illisible': 'abc.def.ghi',
}


@pytest.mark.parametrize('method, path', PROTECTED)
def test_protected_routes_need_a_session(method, path):
    assert client.request(method, path).status_code == 401


@pytest.mark.parametrize('method, path', PROTECTED + [('post', '/api/searches')])
@pytest.mark.parametrize('name', BAD_TOKENS)
def test_invalid_token_is_401(method, path, name):
    response = client.request(method, path, headers=bearer(BAD_TOKENS[name]), json=search() if method == 'post' else None)
    assert response.status_code == 401
    assert 'isAdmin' not in response.text


@pytest.mark.parametrize('header', ['Basic dXNlcjpwYXNz', 'Bearer', make_token()])
def test_non_bearer_scheme_is_401(header):
    assert client.get('/api/me', headers={'Authorization': header}).status_code == 401


@pytest.mark.parametrize('method, path', PROTECTED + [('post', '/api/searches')])
def test_valid_token_passes_auth_then_needs_database(method, path):
    # 503 : le jeton est accepté, puis la base est réellement absente (aucune base simulée).
    response = client.request(method, path, headers=bearer(make_token()), json=search() if method == 'post' else None)
    assert response.status_code == 503


@pytest.mark.parametrize('results', ['pending', 0, None])
def test_both_search_phases_check_the_token(results):
    # Aucune phase (attente ou résultat) ne bascule en anonyme avec un jeton invalide.
    assert client.post('/api/searches', json=search(results=results), headers=bearer(BAD_TOKENS['expiré'])).status_code == 401
    assert client.post('/api/searches', json=search(results=results), headers=bearer(make_token())).status_code == 503


def test_issuer_origin_is_accepted():
    assert client.get('/api/me', headers=bearer(make_token(iss='https://auth.test.invalid'))).status_code == 503


def test_audience_checked_only_when_configured(monkeypatch):
    monkeypatch.setenv('NEON_AUTH_AUDIENCE', 'wikiapp')
    assert client.get('/api/me', headers=bearer(make_token())).status_code == 401
    assert client.get('/api/me', headers=bearer(make_token(aud='autre'))).status_code == 401
    assert client.get('/api/me', headers=bearer(make_token(aud='wikiapp'))).status_code == 503


@pytest.mark.parametrize('env', ['preview', 'production', 'autre'])
def test_audience_mandatory_outside_dev(monkeypatch, env):
    monkeypatch.setenv('VERCEL_ENV', env)
    assert client.get('/api/me', headers=bearer(make_token(aud='wikiapp'))).status_code == 503
    assert client.post('/api/searches', json=search(), headers=bearer(make_token())).status_code == 503
    monkeypatch.setenv('NEON_AUTH_AUDIENCE', 'wikiapp')
    assert client.get('/api/me', headers=bearer(make_token())).status_code == 401
    assert client.get('/api/me', headers=bearer(make_token(aud='autre'))).status_code == 401


def test_audience_optional_in_dev(monkeypatch):
    monkeypatch.setenv('VERCEL_ENV', 'development')
    assert client.get('/api/me', headers=bearer(make_token())).status_code == 503  # 503 = base absente, jeton accepté


def test_auth_not_configured_is_401(monkeypatch):
    monkeypatch.delenv('NEON_AUTH_JWKS_URL')
    assert client.get('/api/me', headers=bearer(make_token())).status_code == 401


def test_jwks_unreachable_is_503(monkeypatch):
    def unreachable():
        raise jwt.PyJWKClientConnectionError('injoignable')
    broken = jwks(unreachable)
    monkeypatch.setattr(api.auth, 'jwks_client', lambda url: broken)
    assert client.get('/api/me', headers=bearer(make_token())).status_code == 503


@pytest.mark.parametrize('path', ['/api/history/0', '/api/history/-1', '/api/history/abc', f'/api/history/{2**63}'])
def test_invalid_history_id_is_422(path):
    assert client.delete(path, headers=bearer(make_token())).status_code == 422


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


# --- Lot 3 : tableau de bord administrateur.

@pytest.mark.parametrize('days', ['0', '366', 'abc', '-1'])
def test_invalid_stats_period_is_422(days):
    assert client.get(f'/api/admin/stats?days={days}', headers=bearer(make_token())).status_code == 422


def test_invalid_period_without_session_is_still_401():
    assert client.get('/api/admin/stats?days=abc').status_code == 401


@pytest.mark.parametrize('label, shown', [
    ('Mercure (planète)', True), ('Révolution française', True), ('Transport', True),
    ('jean@example.org', False), ('SIDA', False), ('dépression nerveuse', False), ('Religion', False),
])
def test_displayable(label, shown):
    assert displayable(label) is shown


def test_top10_reads_batches_past_200_sensitive_labels(monkeypatch):
    # NO GO QA lot 3 : 200 libellés sensibles mieux classés vidaient le Top 10 (LIMIT 200 avant filtrage).
    ranking = [(f'sida {i:03}', 20) for i in range(450)] + [('mercure', 5)] + [(f'terme {i}', 5) for i in range(20)]
    calls = []

    def fake_run(sql, params):
        *_, size, offset = params
        calls.append(offset)
        return ranking[offset:offset + size], 0
    monkeypatch.setattr(index, 'run', fake_run)
    top = top10(index.batches('SELECT', ()))
    assert top[0] == {'label': 'mercure', 'count': 5} and len(top) == 10
    assert calls == [0, 200, 400]  # arrêt dès 10 admissibles, sans lire tout le classement


def test_sensitive_terms_and_threshold_are_configurable(monkeypatch):
    monkeypatch.setenv('STATS_SENSITIVE_TERMS', 'Mercure, Vénus')
    assert not displayable('mercure (planète)') and not displayable('VÉNUS') and displayable('Mars')
    assert top10([('mercure', 9), ('mars', 7)] + [(f'terme {i}', 6) for i in range(12)])[:2] == [
        {'label': 'mars', 'count': 7}, {'label': 'terme 0', 'count': 6}]
    assert len(top10([(f'terme {i}', 6) for i in range(12)])) == 10
    monkeypatch.delenv('STATS_MIN_COUNT', raising=False)
    assert rank_threshold() == 5
    for value, expected in [('8', 8), ('0', 1), ('x', 5)]:
        monkeypatch.setenv('STATS_MIN_COUNT', value)
        assert rank_threshold() == expected
