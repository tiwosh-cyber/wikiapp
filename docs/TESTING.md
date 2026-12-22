# TESTING — WikiApp

## Prérequis

Node.js et npm, Google Chrome, `uv` avec Python 3.12 installé (aucun téléchargement de runtime). Depuis la racine du dépôt (PowerShell) :

```powershell
uv venv .venv --python 3.12 --no-python-downloads
uv pip install --python .venv -r requirements-dev.txt
npm.cmd ci --prefix frontend
```

## API (pytest)

```powershell
uv run --no-project --python .venv python -m pytest api/tests -q -rs
```

- `api/tests/test_api.py` : contrat HTTP **sans base** (validation 422, 503 réel sans `DATABASE_URL`, normalisation et filtre des termes). Lot 2 : refus 401 sur `/api/me`, `/api/history`, `DELETE /api/history[/{id}]` et `POST /api/searches` (sans jeton, expiré, mal signé, `iss` erroné, `alg: none`, HS256, sans `sub`/`exp`, schéma non Bearer, auth non configurée), audience, JWKS injoignable (503), id invalide (422). Jetons signés par une paire Ed25519 générée à chaque exécution (`api/tests/tokens.py`, JWKS servi sans réseau par `conftest.py`). Ne prouve aucune écriture SQL.
- `api/tests/test_db.py`, lot 2 : historique écrit une fois par événement, aucune écriture pour un jeton invalide, isolation A/B (lecture, suppression d'une entrée de B par A → 404 et ligne intacte, effacement total limité au demandeur), `user_id` dans le corps → 422, `X-Is-Admin`/`X-User-Id` ignorés, rôle lu dans `admin_users`, limite de 50, injection stockée comme texte.
- `api/tests/test_db.py` : intégration SQL **réelle** (migration rejouée sur schéma neuf puis existant, compteurs, idempotence, 0 résultat, échec, clic suggestion sans recherche, injection stockée comme texte). Ignoré sans `TEST_DATABASE_URL` (URL **directe, non poolée** d'une branche Neon DEV/test). Travaille dans un schéma temporaire `lot1_test_<hex>` supprimé à la fin. Aucune base simulée.

## Frontend

```powershell
npm.cmd run build --prefix frontend
# terminal 1 : frontend
npm.cmd run dev --prefix frontend -- --port 5174 --strictPort
# terminal 2 : aperçu historique (référence)
npm.cmd run dev --prefix design-preview -- --port 5175 --strictPort
# terminal 3
npm.cmd run test:compare --prefix frontend
npm.cmd run test:browser --prefix frontend
```

- `compare.mjs` : 8 paires de captures (accueil et résultats « Mercure », 1440 × 900 et 390 × 844, clair et sombre) de `frontend` et `design-preview`, dans la même exécution, avec réponses Wikipédia figées (première réponse réelle mise en cache puis servie aux deux). Égalité octet par octet des PNG. En cas d'écart, captures dans `frontend/test-results/` (ignoré).
- `verify.mjs` : parcours réels Wikipédia (4 configurations) et contrat des envois `/api` interceptés : rien à la frappe, 1 envoi par soumission après réponse, `results` 0 / null, « Réessayer » sans envoi, clics `on_this_day`, `suggestion`, `result`, `event_id` uuid v4 unique, cas limites (300 caractères, emoji, espaces, 301 tronqué par le champ). API en 503 puis coupée : recherche intacte, aucune erreur visible. Éphéméride indisponible : masquée. Ne réécrit aucune preuve de `design-preview/evidence/`.
- URL surchargeables : `WIKIAPP_URL`, `PREVIEW_URL`.

## Parcours local complet (avec API)

```powershell
uv run --no-project --python .venv python -m uvicorn api.index:app --host 127.0.0.1 --port 8000
```

Le serveur Vite du frontend relaie `/api` vers `127.0.0.1:8000` (`frontend/vite.config.ts`). Sans `DATABASE_URL`, l'API répond 503 aux écritures et le frontend l'ignore silencieusement.

Lot 2 : sans `VITE_NEON_AUTH_URL` (dans `frontend/.env.local`, ignoré), le dialogue indique « connexion indisponible ». Avec les variables DEV (`NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` côté API), utiliser uniquement des comptes de test de la branche DEV ; aucun envoi d'e-mail ni connexion Google sans accord (A1).
