# WikiApp — procédure de déploiement (démo privée exécutée ; production NON exécutée)

**Statut 22/12/2026** : démo privée déployée sur Vercel (accord de Pierre à 15h08), migrations 001→004 appliquées sur la branche Neon démo uniquement, bilan GO AVEC RÉSERVES ([PRE-DEPLOIEMENT.md](PRE-DEPLOIEMENT.md)). Production/public : NO GO.

**Réglages du projet Vercel de la démo** (dans le projet, `vercel.json` non modifié) : Framework preset **Vite** (l'autodétection FastAPI donnait accueil/API en 404) ; build `npm --prefix frontend ci && npm --prefix frontend run build` ; output `frontend/dist` ; Node 24 ; région `fra1` ; Vercel Authentication `all`. Retour arrière démo : re-promouvoir le déploiement précédent ou suspendre le projet.

Pour la production, aucune étape n'est autorisée sans accord explicite de Pierre sur le SHA et gates de [PRE-DEPLOIEMENT.md](PRE-DEPLOIEMENT.md) fermés. Pas de VPS. Un seul projet Vercel à la racine (`vercel.json`).

## 1. Variables (Vercel, par environnement ; jamais dans le dépôt)
| Variable | Portée | Note |
|---|---|---|
| `DATABASE_URL` | serveur | chaîne **poolée** de la branche Neon de l'environnement (Preview ≠ production) |
| `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` | serveur | Neon Auth de la même branche |
| `NEON_AUTH_AUDIENCE` | serveur | **obligatoire** hors DEV (`VERCEL_ENV` ≠ `development`), sinon 503 sur les routes authentifiées ; valeur = `aud` relevé par T-JWT |
| `STATS_MIN_COUNT`, `STATS_SENSITIVE_TERMS` | serveur | selon décision Q2 |
| `VITE_NEON_AUTH_URL` | build (public) | URL Neon Auth ; absente = connexion indisponible, recherche intacte |

## 2. Ordre
1. Base : appliquer `api/migrations` 001→004 sur la branche cible (`python -m api.migrations.apply --dev-branch` est réservé au DEV ; production = action manuelle de Dot avec accord de Pierre, après sauvegarde/branche Neon de secours). **004 avant le code** (sinon 503 sur `POST /api/searches`).
2. Premier admin : `INSERT INTO admin_users(user_id) VALUES ('<sub>')` en SQL par Dot.
3. Neon Auth : domaines de confiance, SMTP propre (G6), Google seulement après A1 (G5).
4. Preview **protégée** (Vercel Deployment Protection) : H1, en-têtes (G9), parcours anonyme, connexion e-mail, `/compte`, `/admin`, `/confidentialite`, `/mentions-legales`, grep de secrets dans `dist`.
5. Production : promotion du SHA validé uniquement.

## 3. Contrôles après déploiement
`GET /api/health` → 200 ; recherche + compteur ; connexion ; 401/403 négatifs (plan §6) ; en-têtes `Content-Security-Policy`, `Strict-Transport-Security`, `Cache-Control: no-store` sur `/api/*`.

## 4. Retour arrière
Re-promouvoir le déploiement précédent (Vercel). Migrations additives et idempotentes : pas de retour de schéma nécessaire ; en cas de doute, restaurer la branche Neon de secours.
