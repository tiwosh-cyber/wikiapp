"""Jetons de test : paire Ed25519 générée à chaque exécution, JWKS servi sans réseau. Aucun secret réel."""
import json
import time

import jwt
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

BASE = 'https://auth.test.invalid/neondb/auth'
JWKS_URL = BASE + '/.well-known/jwks.json'
KEY = Ed25519PrivateKey.generate()
OTHER_KEY = Ed25519PrivateKey.generate()  # même kid, autre clé : signature invalide


def public_jwk(key):
    return json.loads(jwt.algorithms.OKPAlgorithm.to_jwk(key.public_key())) | {'kid': 'k1', 'alg': 'EdDSA', 'use': 'sig'}


def make_token(sub='user-a', key=KEY, algorithm='EdDSA', **claims):
    """Un claim à None est omis du jeton."""
    payload = {'sub': sub, 'iss': BASE, 'iat': int(time.time()), 'exp': int(time.time()) + 900} | claims
    return jwt.encode({k: v for k, v in payload.items() if v is not None}, key, algorithm=algorithm, headers={'kid': 'k1'})


def bearer(token):
    return {'Authorization': f'Bearer {token}'}


def jwks(fetch):
    client = jwt.PyJWKClient(JWKS_URL)
    client.fetch_data = fetch
    return client
