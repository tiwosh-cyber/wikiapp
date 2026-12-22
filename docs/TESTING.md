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

- `api/tests/test_api.py` : contrat HTTP **sans base** (validation 422, 401 si `Authorization`, 503 réel sans `DATABASE_URL`, normalisation et filtre des termes). Ne prouve aucune écriture SQL.
- `api/tests/test_db.py` : intégration SQL **réelle** (migration rejouée sur schéma neuf puis existant, compteurs, idempotence, 0 résultat, échec, clic suggestion sans recherche, injection stockée comme texte ; « pending » seul compté sans 0 ni échec ; « pending » + résultat dans les deux ordres ou résultat seul → une recherche, un résultat ; envois concurrents sans doublon). Ignoré sans `TEST_DATABASE_URL` (URL **directe, non poolée** d'une branche Neon DEV/test). Travaille dans un schéma temporaire `lot1_test_<hex>` supprimé à la fin. Aucune base simulée.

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
- `verify.mjs` : parcours réels Wikipédia (4 configurations) et contrat des envois `/api` interceptés : rien à la frappe, par soumission un envoi `results: "pending"` à la validation puis un envoi du résultat avec le même `event_id`, `results` 0 / null, « Réessayer » sans envoi, clics `on_this_day`, `suggestion`, `result`, `event_id` uuid v4 unique, cas limites (300 caractères, emoji, espaces, 301 tronqué par le champ, 300 emoji acceptés : limite en points Unicode comme l'API). API en 503 puis coupée : recherche intacte, aucune erreur visible. Éphéméride indisponible : masquée. Ne réécrit aucune preuve de `design-preview/evidence/`.
  - Régression R-STAT-01 **déterministe** (réponses Wikipédia figées, retenues à la demande) : soumission « Lente » retenue puis « Rapide » → seul « Rapide » s'affiche, 2 événements distincts avec leurs vrais résultats ; soumission retenue puis « Effacer » → comptée (0, pas un échec) ; échec → `null`, puis « Réessayer » réussi → aucun envoi de plus. Ce bloc échoue sur l'ancien code (1 événement au lieu de 2).
  - Régression fermeture d'onglet (NO GO n° 2) : réponse Wikipédia jamais servie, onglet fermé juste après Entrée → 1 envoi `pending` reçu avec la requête, aucun résultat inventé. Attendu en échec sur `0636cff` (aucun envoi avant la réponse Wikipédia) ; à confirmer par exécution.
- URL surchargeables : `WIKIAPP_URL`, `PREVIEW_URL`. Si le shell interdit de définir des variables : `node --input-type=module -e "process.env.WIKIAPP_URL='http://localhost:5186'; await import('./frontend/verify.mjs')"`.

## Parcours local complet (avec API)

```powershell
uv run --no-project --python .venv python -m uvicorn api.index:app --host 127.0.0.1 --port 8000
```

Le serveur Vite du frontend relaie `/api` vers `127.0.0.1:8000` (`frontend/vite.config.ts`). Sans `DATABASE_URL`, l'API répond 503 aux écritures et le frontend l'ignore silencieusement.
