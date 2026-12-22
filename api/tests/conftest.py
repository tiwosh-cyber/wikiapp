"""Configuration Neon Auth de test pour chaque test : JWKS local (api/tests/tokens.py), aucun réseau."""
import pytest

import api.auth
from api.tests.tokens import BASE, JWKS_URL, KEY, jwks, public_jwk


@pytest.fixture(autouse=True)
def neon_auth(monkeypatch):
    monkeypatch.setenv('NEON_AUTH_BASE_URL', BASE)
    monkeypatch.setenv('NEON_AUTH_JWKS_URL', JWKS_URL)
    monkeypatch.delenv('NEON_AUTH_AUDIENCE', raising=False)
    monkeypatch.delenv('VERCEL_ENV', raising=False)
    client = jwks(lambda: {'keys': [public_jwk(KEY)]})
    monkeypatch.setattr(api.auth, 'jwks_client', lambda url: client)
