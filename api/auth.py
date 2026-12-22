"""Vérification serveur des JWT Neon Auth (EdDSA, JWKS). Le rôle ne vient jamais du jeton ni du client."""
import os
from functools import lru_cache
from urllib.parse import urlsplit

import jwt
from fastapi import HTTPException


@lru_cache(maxsize=1)
def jwks_client(url: str) -> jwt.PyJWKClient:
    # Clés mises en cache par PyJWKClient (rechargées si un `kid` inconnu apparaît).
    return jwt.PyJWKClient(url, cache_keys=True, timeout=5)


def issuers() -> list[str]:
    # T-JWT à confirmer en DEV : Better Auth émet `iss` = URL de base ; l'origine seule est aussi acceptée.
    base = os.environ.get('NEON_AUTH_BASE_URL', '').rstrip('/')
    parts = urlsplit(base)
    return [base, f'{parts.scheme}://{parts.netloc}'] if parts.scheme and parts.netloc else []


def user_id(authorization: str) -> str:
    """Renvoie `sub` d'un jeton valide, sinon 401 (jamais de repli anonyme)."""
    scheme, _, token = authorization.partition(' ')
    jwks_url, allowed = os.environ.get('NEON_AUTH_JWKS_URL'), issuers()
    if scheme.lower() != 'bearer' or not token or not jwks_url or not allowed:
        raise HTTPException(401, 'Session invalide')
    audience = os.environ.get('NEON_AUTH_AUDIENCE')
    # Hors DEV (Vercel Preview/Production, VERCEL_ENV toujours défini par Vercel) : audience obligatoire, refus sinon.
    if not audience and os.environ.get('VERCEL_ENV', 'development') != 'development':
        raise HTTPException(503, 'Authentification mal configurée')
    try:
        key = jwks_client(jwks_url).get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token, key, algorithms=['EdDSA'], issuer=allowed, audience=audience,
            options={'require': ['exp', 'iss', 'sub'], 'verify_aud': bool(audience)},
        )
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(503, 'Authentification indisponible') from None
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(401, 'Session invalide') from None
    sub = claims['sub']
    if not isinstance(sub, str) or not 0 < len(sub) <= 255:
        raise HTTPException(401, 'Session invalide')
    return sub
