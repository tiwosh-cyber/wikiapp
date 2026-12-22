# WikiApp

Recherche publique Wikipédia en français, avec historique personnel synchronisé et tableau de bord administrateur. Projet portfolio, **démo privée** : comptes fictifs uniquement, aucune inscription publique, **aucune mise en production**.

> Statut (22/12/2026) : lots 1 à 4 intégrés et acceptés **en DEV** sur `main`. Ouverture publique : NO GO (ticket #4 ouvert). Un projet Vercel vide protégé et une branche Neon `demo-private` existent (rien déployé) ; tout déploiement, même privé, attend l'accord explicite de Pierre. Voir [Limites](#limites).

## Fonctionnalités testées

Preuves : [docs/TESTING.md](docs/TESTING.md) et [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) (suivis par lot).

- Recherche Wikipédia (API REST publique), suggestions, résultats avec extrait et miniature, ouverture de l'article dans un nouvel onglet, thème clair/sombre, responsive.
- « Ce jour dans l'histoire » (jusqu'à trois cartes, masquées si indisponibles).
- Comptage des recherches et des clics : compteurs anonymes pour les visiteurs déconnectés, sans historique individuel.
- Connexion par e-mail et mot de passe (Neon Auth) ; historique personnel (relancer, supprimer une entrée ou tout effacer), isolé par compte.
- Tableau de bord administrateur : volume par jour, part sans résultat, connectés/anonymes, deux Top 10 (mots-clés, articles) filtrés (termes sensibles, seuil de rareté provisoire de 5).
- Pages `/confidentialite` et `/mentions-legales` : **provisoires**, champs « À compléter ».

Hors V1 : connexion Google et association de méthodes (A1), reportés.

## Architecture

| Couche | Technologie | Dossier |
|---|---|---|
| Frontend | React 19, TypeScript, Vite 7 | `frontend/` |
| API | FastAPI (Python), `psycopg`, `pyjwt` | `api/` |
| Base de données | PostgreSQL (Neon), migrations SQL `001`→`004` | `api/migrations/` |
| Authentification | Neon Auth (Better Auth géré) ; JWT vérifiés côté API via JWKS | `api/auth.py`, `frontend/src/auth.ts` |
| Hébergement cible (non utilisé) | Vercel, même origine (`vercel.json`) | — |

Le rôle administrateur est lu côté serveur (table `admin_users`), jamais depuis le navigateur. `design-preview/` est la référence visuelle historique, à ne pas modifier. Détails : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DATA.md](docs/DATA.md).

## Prérequis

Versions lues dans les fichiers du dépôt :

- **Node.js et npm** : aucune contrainte `engines` ; Node v26.14.0 constaté sur le poste de développement.
- **Python 3.12** via [`uv`](https://docs.astral.sh/uv/) (`--no-python-downloads`, comme dans TESTING.md).
- Dépendances API figées : `fastapi==0.168.4`, `psycopg[binary]==3.3.10`, `pyjwt[crypto]==2.15.1` ; dev : `pytest==9.2.0`, `httpx==0.29.0`, `uvicorn==0.58.0` (`requirements*.txt`).
- Frontend : `react ^19.2.0`, `vite ^7.3.0`, `typescript ~5.9.3`, `@neon/auth 0.9.0`, `playwright-core ^1.58.0` (`frontend/package.json`).
- **Google Chrome** local pour `test:session`, `test:admin`, `test:browser` (variable facultative `CHROME_PATH`).
- Pour les parcours avec compte ou écriture : une **branche Neon DEV** (jamais la production) et ses variables, voir ci-dessous.

## Installation

Depuis la racine (PowerShell) :

```powershell
uv venv .venv --python 3.12 --no-python-downloads
uv pip install --python .venv -r requirements-dev.txt
npm.cmd ci --prefix frontend
```

## Configuration

[.env.example](.env.example) liste les **noms** des variables, toutes vides. Les valeurs se renseignent **uniquement en local**, jamais dans le dépôt :

- **API** : elle lit `os.environ` ; la commande Uvicorn ci-dessous ne charge **aucun fichier `.env`**. Définir les variables dans le **même terminal PowerShell** que celui qui lance l'API, avant Uvicorn : `$env:NOM='…'` (durée de vie : ce terminal). Variables : `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_AUTH_AUDIENCE`.
- **Audience** : `VERCEL_ENV` absent = environnement `development`, où `NEON_AUTH_AUDIENCE` est facultative ; sur tout autre environnement (Preview, production), elle est **obligatoire**.
- **Tests SQL** : `TEST_DATABASE_URL` (URL directe, non poolée, d'une branche DEV/test), à définir de la même façon.
- **Frontend** : `VITE_NEON_AUTH_URL` dans `frontend/.env.local` (fichier ignoré par git ; Vite le lit).

Sans ces variables, l'application démarre : l'API répond 503 aux écritures, le dialogue de connexion indique « connexion indisponible » et la recherche publique reste utilisable.

Migrations (branche DEV uniquement ; refusées sans `--dev-branch`) : `uv run --no-project --python .venv python api/migrations/apply.py --dev-branch` avec `DATABASE_URL` défini (commande lue dans `apply.py`, non exécutée).

## Démarrage local (deux services)

Terminal 1, API (port 8000) :

```powershell
uv run --no-project --python .venv python -m uvicorn api.index:app --host 127.0.0.1 --port 8000
```

Terminal 2, frontend (Vite relaie `/api` vers `127.0.0.1:8000`, voir `frontend/vite.config.ts`) :

```powershell
npm.cmd run dev --prefix frontend
```

Ouvrir l'URL affichée par Vite (hôte `localhost`). Pour le compte administrateur de démo, insérer l'identifiant d'un compte **fictif** dans `admin_users` de la branche DEV.

## Tests

```powershell
# API : hors ligne si TEST_DATABASE_URL est absente (test_db.py ignoré) ;
# si elle est définie (branche DEV/test, URL directe non poolée), test_db.py exécute le SQL réel
uv run --no-project --python .venv python -m pytest api/tests -q -rs

# Frontend
npm.cmd run build --prefix frontend          # typecheck + build
npm.cmd run test:auth --prefix frontend      # sans serveur ni réseau
npm.cmd run test:session --prefix frontend   # Chrome local
npm.cmd run test:admin --prefix frontend     # Chrome local
```

`test:compare` demande **les deux serveurs** lancés : frontend (port 5174) et `design-preview` (port 5175). Pour `test:browser`, suivre [docs/TESTING.md](docs/TESTING.md) (commandes exactes, prérequis et périmètres).

**Derniers résultats connus** (relayés par Dot, 22/12/2026, non rejoués lors de la rédaction de ce README) : 136 tests API hors ligne réussis ; build TypeScript/Vite réussi ; contrôle Chrome local avec la CSP de `vercel.json`. Les tests SQL réels (`test_db.py`) dépendent d'une branche Neon DEV ; la QA indépendante Codex du lot 4 a eu lieu le 22/12/2026 à 14h02 (via VS Code) sur `137cbe6` (code `908a7f3`). Résultats relayés via le ticket #4, non exécutés par Claude : 5 tests JWT ciblés ; six scénarios Chrome (clair/sombre, 390/768/1440) ; navigation et clavier, CSP locale sans violation ; recherche simulée ; grep du bundle : 0 motif (voir plan §14).

## Documentation

[START_HERE](docs/START_HERE.md) · [PRD](docs/PRD.md) · [APP_FLOW](docs/APP_FLOW.md) · [ARCHITECTURE](docs/ARCHITECTURE.md) · [DATA](docs/DATA.md) · [GLOSSARY](docs/GLOSSARY.md) · [DESIGN](docs/DESIGN.md) · [UXUI_DESIGN_SYSTEM](docs/UXUI_DESIGN_SYSTEM.md) · [IMPLEMENTATION_PLAN](docs/IMPLEMENTATION_PLAN.md) · [TESTING](docs/TESTING.md) · [PRE-DEPLOIEMENT](docs/PRE-DEPLOIEMENT.md) · [DEPLOYMENT](docs/DEPLOYMENT.md) · [openapi.yaml](docs/openapi.yaml)

## Limites

- **Démo privée** : comptes fictifs, aucune inscription publique, aucun déploiement. Pas de production.
- Textes légaux provisoires ; durées de conservation, suppression de compte, seuil de rareté et liste de termes sensibles non validés (gates G1–G3).
- Google/A1 désactivé (`GOOGLE_ENABLED = false`) ; SMTP de production et réinitialisation du mot de passe non validés (G6).
- Montage Vercel, en-têtes de sécurité et domaines de confiance Neon Auth : non prouvés, en attente de la Preview protégée (G7–G9).
- Voir [PRE-DEPLOIEMENT.md](docs/PRE-DEPLOIEMENT.md) pour les gates **démo privée** et les gates **production** (bloquée).
