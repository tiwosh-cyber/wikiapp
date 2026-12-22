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

- `api/tests/test_api.py` : contrat HTTP **sans base** (validation 422, 503 réel sans `DATABASE_URL`, normalisation et filtre des termes). Lot 2 : refus 401 sur `/api/me`, `/api/history`, `DELETE /api/history[/{id}]` et `POST /api/searches` (sans jeton, expiré, mal signé, `iss` erroné, `alg: none`, HS256, sans `sub`/`exp`, schéma non Bearer, auth non configurée), y compris sur les deux phases « pending » et résultat, audience, JWKS injoignable (503), id invalide (422). Jetons signés par une paire Ed25519 générée à chaque exécution (`api/tests/tokens.py`, JWKS servi sans réseau par `conftest.py`). Ne prouve aucune écriture SQL.
- `api/tests/test_db.py` : intégration SQL **réelle** (migrations 001, 002, 003 rejouées sur schéma neuf puis existant, compteurs, idempotence, 0 résultat, échec, clic suggestion sans recherche, injection stockée comme texte ; « pending » seul compté sans 0 ni échec ; « pending » + résultat dans les deux ordres ou résultat seul → une recherche, un résultat ; envois concurrents sans doublon). Ignoré sans `TEST_DATABASE_URL` (URL **directe, non poolée** d'une branche Neon DEV/test). Travaille dans un schéma temporaire `lot1_test_<hex>` supprimé à la fin. Aucune base simulée.
- `api/tests/test_db.py`, lot 2 : historique écrit une fois par événement, aucune écriture pour un jeton invalide, isolation A/B (lecture, suppression d'une entrée de B par A → 404 et ligne intacte, effacement total limité au demandeur), `user_id` dans le corps → 422, `X-Is-Admin`/`X-User-Id` ignorés, rôle lu dans `admin_users`, limite de 50, injection stockée comme texte. Deux phases connectées (deux ordres) → une recherche `signed_in = true`, une entrée d'historique ; « pending » connecté seul → résultat inconnu ; reçu non résolu par un autre compte ni par l'anonyme (A→B, A→anonyme, anonyme→A), puis résolu par son propriétaire ; reçu anonyme sans `user_id` ; jeton invalide sur la résolution → 401, rien d'écrit.
- Lot 3, `test_api.py` : `/api/admin/stats` ajouté aux routes protégées (401 sans jeton et pour chaque jeton invalide, 503 avec jeton valide sans base) ; `days` hors 1–365 ou non entier → 422 (401 d'abord sans session) ; filtre d'affichage (sensible, e-mail, mots entiers : « Transport » conservé) ; liste et seuil configurables (`STATS_SENSITIVE_TERMS`, `STATS_MIN_COUNT`, défaut 5, minimum 1) ; Top 10 tronqué à 10 ; classement lu par lots de 200 jusqu'à 10 admissibles (450 sensibles en tête → 3 lots puis arrêt). `test_db.py::test_admin_top10_survives_more_than_200_sensitive_labels` : 201 libellés sensibles ×20 devant un admissible ×5, termes et articles (correction 1 de la QA lot 3).
- Lot 3, `test_db.py` : migration 004 rejouée (neuve puis existante) ; `/api/admin/stats` 401 / 403 (y compris `X-Is-Admin`, `?isAdmin=true`) / 200 selon `admin_users` ; résultat rattaché au jour de soumission (reçu reculé d'un jour) ; `answered` compte 0 résultat et succès, pas l'échec ni « pending » ; ligne antérieure à 004 → `answered` reste `NULL` ; chiffres égaux à une requête SQL de référence sur un jeu fictif (connectés/anonymes, part sans résultat sur jours connus, en attente, jour inconnu, période précédente) ; terme sensible et terme rare absents du Top 10 mais comptés ; aucun `user_id` dans la réponse.

## Frontend

```powershell
npm.cmd run build --prefix frontend
npm.cmd run test:auth --prefix frontend   # sans serveur ni réseau
npm.cmd run test:session --prefix frontend   # Chrome local (CHROME_PATH sinon chemin Windows par défaut), sans réseau
npm.cmd run test:admin --prefix frontend     # lot 3, Chrome local, sans réseau ; captures dans frontend/test-results/admin/
# terminal 1 : frontend
npm.cmd run dev --prefix frontend -- --port 5174 --strictPort
# terminal 2 : aperçu historique (référence)
npm.cmd run dev --prefix design-preview -- --port 5175 --strictPort
# terminal 3
npm.cmd run test:compare --prefix frontend
npm.cmd run test:browser --prefix frontend
```

- `auth.test.mjs` (lot 2, **déterministe**) : charge les vrais `src/api.ts` et `src/auth.ts` via Vite (`ssrLoadModule`), `@neon/auth` remplacé par un faux client dont `GET /token` est piloté, `fetch` intercepté ; aucun compte ni e-mail. Connecté avec `/token` en panne ou sans jeton → **aucun envoi** (pas de repli anonyme) ; anonyme → envoi synchrone sans `Authorization` ; jeton préchargé → « pending » synchrone avec Bearer, sans `GET /token` ; changement de compte A→B entre les deux phases → chaque `event_id` garde un seul jeton, celui de son propriétaire ; `GET /token` de A encore en vol pendant le changement de compte → jeton ni envoyé ni mis en cache ; jeton du cache à moins de 60 s de l'expiration → redemandé. Correction 1 : session en relecture (compte inconnu) → aucun `GET /token` ni jeton ; jeton dont le `sub` n'est pas le compte affiché → refusé, rien envoyé.
- `session.test.mjs` (correction 1 du lot 2, **déterministe**, régression de la QA NO GO `602f78f`) : vrai frontend servi par Vite dans Chrome, `@neon/auth` simulé (session lue dans `localStorage`, lecture retenue à volonté), API et Wikipédia servis par Playwright (historique selon le `sub` du Bearer) ; aucune base, aucun compte, aucun secret. Vérifie : relecture différée B → A, compte et historique masqués dès le retour sur l'onglet puis historique A seul ; réponse d'historique de A retardée après l'affichage de B → jamais affichée ; soumission pendant la lecture initiale d'une session A → résultat public affiché, aucun envoi avant l'issue, puis deux phases avec le jeton de A ; même cas, anonyme confirmé → deux phases anonymes après l'issue. Correction 2 (re-QA NO GO `ad6c1de`) : lecture de session en échec (exception puis réponse 503) alors que B reste connecté → aucun POST, « Session indisponible », identité et historique masqués, B retrouvé par « Vérifier à nouveau » sans attribution des recherches de la panne ; lecture A jamais résolue puis B confirmé → deux phases sous B aussitôt, même `event_id`, A tardive ignorée.
- `admin.test.mjs` (lot 3, **déterministe**, même harnais que `session.test.mjs`, port 18358) : `/api/me` et `/api/admin/stats` servis selon le `sub` (A admin, B ordinaire → 403). Anonyme : lien absent, `/admin` sans appel ; B : lien absent, `/admin` direct → 403, aucune donnée ; A : lien visible, chiffres (évolution, part sans résultat, connectés/anonymes), deux Top 10, 30 jours, réserves ; déconnexion → lien et données retirés ; captures 1440/768/390 clair et sombre sans débordement horizontal.
- `compare.mjs` : 8 paires de captures (accueil et résultats « Mercure », 1440 × 900 et 390 × 844, clair et sombre) de `frontend` et `design-preview`, dans la même exécution, avec réponses Wikipédia figées (première réponse réelle mise en cache puis servie aux deux). Égalité octet par octet des PNG. En cas d'écart, captures dans `frontend/test-results/` (ignoré).
- `verify.mjs` : parcours réels Wikipédia (4 configurations) et contrat des envois `/api` interceptés : rien à la frappe, par soumission un envoi `results: "pending"` à la validation puis un envoi du résultat avec le même `event_id`, `results` 0 / null, « Réessayer » sans envoi, clics `on_this_day`, `suggestion`, `result`, `event_id` uuid v4 unique, cas limites (300 caractères, emoji, espaces, 301 tronqué par le champ, 300 emoji acceptés : limite en points Unicode comme l'API). API en 503 puis coupée : recherche intacte, aucune erreur visible. Éphéméride indisponible : masquée. Ne réécrit aucune preuve de `design-preview/evidence/`.
  - Régression R-STAT-01 **déterministe** (réponses Wikipédia figées, retenues à la demande) : soumission « Lente » retenue puis « Rapide » → seul « Rapide » s'affiche, 2 événements distincts avec leurs vrais résultats ; soumission retenue puis « Effacer » → comptée (0, pas un échec) ; échec → `null`, puis « Réessayer » réussi → aucun envoi de plus. Ce bloc échoue sur l'ancien code (1 événement au lieu de 2).
  - Régression fermeture d'onglet (NO GO n° 2) : réponse Wikipédia jamais servie, onglet fermé juste après Entrée → 1 envoi `pending` reçu avec la requête, aucun résultat inventé. Attendu en échec sur `0636cff` (aucun envoi avant la réponse Wikipédia) ; à confirmer par exécution.
- URL surchargeables : `WIKIAPP_URL`, `PREVIEW_URL`. Si le shell interdit de définir des variables : `node --input-type=module -e "process.env.WIKIAPP_URL='http://localhost:5186'; await import('./frontend/verify.mjs')"`.

## Parcours local complet (avec API)

```powershell
uv run --no-project --python .venv python -m uvicorn api.index:app --host 127.0.0.1 --port 8000
```

Le serveur Vite du frontend relaie `/api` vers `127.0.0.1:8000` (`frontend/vite.config.ts`). Sans `DATABASE_URL`, l'API répond 503 aux écritures et le frontend l'ignore silencieusement.

Lot 2 : sans `VITE_NEON_AUTH_URL` (dans `frontend/.env.local`, ignoré), le dialogue indique « connexion indisponible ». Avec les variables DEV (`NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` côté API), utiliser uniquement des comptes de test de la branche DEV ; aucun envoi d'e-mail ni connexion Google sans accord (A1).
