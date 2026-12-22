# WikiApp — plan d'implémentation

Statut : **plan validé ; lot 1 autorisé par Pierre le 22/12/2026 à 08h20 (Paris), en local uniquement**. Lot 2 autorisé en N+1 le 22/12/2026 à 08h44, en worktree isolé, sur base provisoire et **sans activation de Google ni de l'association (A1 ouvert)**. Lots 3 et 4 non autorisés. Aucun push, merge, déploiement, production, VPS ni provisionnement de service. Suivi : lot 1 §11, lot 2 §12.

## 1. Contexte et état constaté

**Validé par Pierre et conservé tel quel** : recherche publique Wikipédia FR (suggestions, résultats, éphéméride), historique personnel synchronisé, compteurs anonymes, tableau de bord admin avec deux Top 10, inscription par e-mail et mot de passe ou Google avec association explicite, design de l'accueil et retouches sémantiques (validé le 22/12/2026 à 03h22, reprise à 07h36 ; [fiche Notion](https://app.notion.com/p/43d282ff070c80aa886ee0939816530c), captures `design-preview/evidence/`). Stack : React TS Vite, FastAPI, PostgreSQL Neon, Neon Managed Better Auth, Vercel, pas de VPS.

**Dépôt (commit `7840ffd` + modifications locales non commitées)**
- `design-preview/` : SPA React 19 / Vite 7 / TS 5.9, sans dépendance de routage.
  - `src/main.tsx` contient l'App, la recherche, les cartes et un dialogue de connexion simulé.
  - `src/wikipedia.ts` est l'adaptateur Wikipédia (`search`, `onThisDay`, `mediaCredit`, types `Article`/`HistoryEntry`).
  - `src/style.css` porte les tokens.
  - `verify.mjs` est le test Playwright. Il utilise les réponses **réelles** de Wikipédia et ne simule que les erreurs (503). Les captures `evidence/` dépendent donc des données du 22/12/2026.
- Modifications non commitées à préserver : `AGENTS.md`, `design-preview/src/main.tsx`, `style.css`, `tsconfig.json`, `docs/FRONTEND.md` (non suivi).
- Passation du 22/12/2026 : `docs/PRD.md` (exigences R-…), `docs/APP_FLOW.md` (parcours F1 à F7, écrans E1 à E4) et `docs/GLOSSARY.md` créés depuis START_HERE.md, sans refaire le cadrage.
- Absents : backend, base, auth, `docs/openapi.yaml`, `DATA.md`, `TESTING.md`, `PRE-DEPLOIEMENT.md`, `DEPLOYMENT.md`.

**Incohérences documentaires (état au 22/12/2026 après passation)**
1. En-tête d'`AGENTS.md` en « phase UX/UI uniquement ». → **Fait** le 22/12/2026 : lot 1 autorisé, local, Claude backend/frontend, Codex QA.
2. Validation visuelle non datée dans le dépôt. → **Fait** : 22/12/2026 à 03h22, reprise à 07h36 (fiche Notion, quatre captures), consignée dans START_HERE, UXUI_DESIGN_SYSTEM et FRONTEND.
3. Liens de START_HERE. → **Fait**.
4. APP_FLOW. → **Fait** : Dot a comparé APP_FLOW.md à la fiche Notion, les sept parcours sont conformes.
5. Le dialogue actuel affiche « La connexion n'est pas encore disponible dans cet aperçu ». C'est prévu, il sera remplacé au lot 2.
6. **Fait** : description de l’accueil conservée dans UXUI_DESIGN_SYSTEM.md ; Dot a importé le modèle universel DESIGN.md de la boîte à outils locale, sans changement du design.

## 2. Vérifications documentaires officielles (22/12/2026)

| Point | Source | Constat |
|---|---|---|
| `disableImplicitLinking` (Better Auth) | better-auth.com/docs/concepts/users-accounts, /docs/reference/options | L'option existe, `false` par défaut. Avec `true`, une connexion OAuth avec le même e-mail renvoie `account_not_linked`. L'association passe ensuite par `linkSocial()` en étant connecté. Avis de sécurité GHSA-g38m-r43w-p2q7 : la liaison implicite permet une prise de compte pré-enregistré. |
| Ce réglage dans **Neon Managed** | neon.com/docs/auth/*, skill officielle `neon-auth` | **Aucun réglage de liaison documenté.** Le client Managed n'accepte pas d'options et les plugins sont fixes. La documentation OAuth laisse entendre une liaison automatique quand l'e-mail du fournisseur est vérifié. La question est ouverte côté Neon (issue `neondatabase/neon-js#297`) sans réponse documentée. → **Arbitrage A1 bloquant pour le lot 2.** |
| JWT Neon Auth | skill `neon-auth` | EdDSA (Ed25519), expiration 15 min, **pas de claims personnalisés** (le rôle ne peut pas venir du jeton). `.token()` puis `data.token` côté client. `NEON_AUTH_JWKS_URL`, émetteur dérivé de `NEON_AUTH_BASE_URL`. La déconnexion ne révoque pas un JWT déjà émis. |
| Auth Managed, autres points | idem | Google partagé réservé au DEV (identifiants propres en production). SMTP partagé réservé au DEV (SMTP propre en production). Domaines de confiance à déclarer. `updateUser()` ne change ni l'e-mail ni le mot de passe. AWS uniquement. |
| FastAPI sur Vercel | vercel.com/docs/frameworks/backend/fastapi | Instance `app` exposée par un point d'entrée Python, exécutée comme une seule Vercel Function. Les Vercel Services (frontend + FastAPI) sont **en bêta** et documentés avec Next.js. |

## 3. Architecture cible (minimale)

```
WikiApp/
├── design-preview/          # référence historique, NE PLUS MODIFIER
├── frontend/                # copie de design-preview (src, index.html, configs, verify.mjs adapté)
│   └── src/ main.tsx · wikipedia.ts · style.css · api.ts · auth.ts · AuthDialog.tsx · Account.tsx · Admin.tsx
├── api/                     # FastAPI : une seule fonction Vercel
│   ├── index.py             # app FastAPI + routes
│   ├── auth.py              # vérification JWT (JWKS, iss, exp, sub) + rôle admin en base
│   ├── db.py                # connexion psycopg, chaîne poolée Neon, TLS
│   ├── stats.py             # normalisation des termes, filtres sensibles et rares
│   ├── migrations/001_init.sql
│   └── tests/
├── requirements.txt · vercel.json · .env.example
└── docs/ IMPLEMENTATION_PLAN · GLOSSARY · openapi.yaml (3.2.0) · DATA · TESTING (+ PRD, APP_FLOW, GLOSSARY existants)
```

- **Frontend** : `frontend/` copie l'aperçu sans le reconstruire, pour respecter la règle « ne pas modifier le preview historique ».
  - Pas de routeur : trois vues (`/`, `/compte`, `/admin`) sélectionnées par `location.pathname` et `popstate`, avec repli SPA sur Vercel.
  - Les composants restent ceux existants. Les nouveaux écrans réutilisent les tokens de `style.css` et `dialog`, `section`, `table`, `button`.
- **Recherche** : elle reste directe navigateur → Wikipédia, sans proxy. Après la réponse, le frontend signale la recherche soumise à l'API (requête + nombre de résultats, ou `null` en cas d'échec Wikipédia).
- **Auth** : SDK `@neon/auth` côté SPA (`VITE_NEON_AUTH_URL`).
  - FastAPI vérifie le Bearer JWT avec `PyJWT[crypto]` : EdDSA, JWKS mis en cache, `iss`, `exp`, `sub`, et `aud` si présent.
  - **Rôle lu en base** (`admin_users`), jamais depuis le client.
- **Base** : schéma applicatif `public`. Le schéma `neon_auth` est géré par Neon et n'est pas modifié.
  - `search_history(id bigserial PK, user_id text not null, query text not null check (char_length between 1 and 300), created_at timestamptz default now())` + index `(user_id, created_at desc)`.
  - `admin_users(user_id text PK, created_at)` : inséré manuellement en SQL par Dot sur la base, jamais par l'API.
  - `search_daily(day date, signed_in boolean, searches int, zero_results int, PK(day, signed_in))`.
  - `term_daily(day, term text, count int, PK(day, term))`.
  - `click_daily(day, title text, source text check in ('result','suggestion','on_this_day'), count int, PK(day, title, source))`.
  - Agrégats en `INSERT … ON CONFLICT DO UPDATE SET count = count + 1`. Aucune IP, aucun identifiant de visiteur, aucune frappe. Les agrégats ne contiennent pas de `user_id`. Ne pas conserver les termes identifiés comme sensibles dans les compteurs détaillés ; conserver leur volume global. Les événements réessayés doivent être idempotents, avec identifiant aléatoire par événement et durée de conservation courte sans rattachement à une personne.
- **API** (à inscrire dans `openapi.yaml` une fois implémentée) :
  - `POST /api/searches` : auth facultative. Avec un jeton valide, écrit l'historique et l'agrégat connecté. Sans jeton, écrit l'agrégat anonyme. Jeton présent mais invalide → 401, pas de bascule silencieuse en anonyme.
  - `POST /api/clicks` : anonyme, via `sendBeacon`.
  - `GET /api/me` → `{ isAdmin }`.
  - `GET /api/history` : 50 dernières entrées du demandeur.
  - `DELETE /api/history/{id}` : 404 si l'entrée n'appartient pas au demandeur, pour ne rien divulguer.
  - `DELETE /api/history`.
  - `GET /api/admin/stats?days=30` : 401 sans session, 403 pour un non-admin.
  - `GET /api/health`.
- **Déploiement Vercel** : un projet à la racine. Build Vite de `frontend/`, fonction Python `api/index.py`, réécriture `/api/(.*)` et repli SPA. Même origine, donc pas de CORS. Ce montage est une **hypothèse H1** à prouver sur un déploiement Preview. Repli possible sur Vercel Services (bêta) si H1 échoue.

## 4. Prérequis (Dot / Pierre, sans code Claude)

- **P0** : fait le 22/12/2026 par Claude Code sur autorisation de Pierre (commit local de passation sur `feature/wikiapp-lot1`, sans push). Reste : import du modèle `DESIGN.md` (§1, point 6).
- **P1** : environnements DEV et variables, avec saisie locale confidentielle (fiche wizard) et rien dans le dépôt.
  - DEV : Dot a créé la branche isolée dev-lot1 du projet Wikiapp EU. Rôle de test dédié à cette branche, URL locale ignorée par Git. Production intacte.
  - Managed Auth et Google prévus au lot 2, sous réserve de A1.
  - Projet Vercel en Preview seulement, sans production.
  - Variables : `DATABASE_URL` (poolée, serveur uniquement), `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `VITE_NEON_AUTH_URL`.
- **P2** : deux comptes de test (ordinaire A et B) et l'e-mail du premier admin.
- **Arbitrage A1 (Pierre, avant le lot 2)** : Neon Managed ne documente pas `disableImplicitLinking`. Options :
  - (a) Le test T-LINK observe le comportement réel en DEV. Le lot 2 démarre par cette observation.
  - (b) Accepter la liaison implicite Managed pour un e-mail Google vérifié. Cela **modifie la décision** de Pierre et ajoute un risque de prise de compte (GHSA).
  - (c) Better Auth auto-hébergé (Node sur Vercel) avec `disableImplicitLinking: true`. Cela sort du choix « Managed » et ajoute un runtime.
  - **Recommandation : (a) d'abord.** Si le test confirme une liaison implicite non désactivable, Pierre choisit entre (b) et (c).
- **Questions Pierre (non bloquantes pour le lot 1)**. Q3, Q6 et Q8 : leurs propositions sont appliquées au lot 1 comme **hypothèses DEV réversibles**, pas comme décisions :
  - Q1 : durée de conservation de l'historique et des agrégats de termes.
  - Q2 : seuil de rareté du Top 10 (proposition : ≥ 5 occurrences sur la période) et liste de termes sensibles (proposition : fichier serveur relu par Pierre).
  - Q3 : « Réessayer » ne compte pas comme une nouvelle recherche ; relancer depuis l'historique compte (proposition).
  - Q4 : pages de confidentialité et mentions adaptées à prévoir avant toute ouverture ; validation humaine du texte et du périmètre.
  - Q5 : suppression de compte hors MVP ?
  - Q6 : une recherche dont l'appel Wikipédia échoue entre-t-elle dans le dénominateur de la part « sans résultat » ? (proposition : comptée comme recherche, exclue du calcul de cette part)
  - Q7 : l'historique affiche-t-il tout, ou les N dernières entrées ? (proposition : 50, comme `GET /api/history`)
  - Q8 : les « Règles proposées » de comptage (START_HERE.md) sont-elles validées telles quelles ? Le plan les applique.

## 5. Lots

### Lot 1 — Socle et comptage anonyme (interne)
**Exigences** : R-STAT-01 (visiteurs), R-STAT-02 ; non-régression de R-SRCH-01 à 08, R-OTD-01 et 02, R-UI-01 et 02.
**Dépend de** P0, P1.

**Contenu**
- `frontend/` copié depuis l'aperçu, sans aucun changement visuel.
- `api/` avec `health`, `searches` en anonyme et `clicks`, et migration `001_init.sql`.
- Branchement du frontend : envoi après Entrée ou Rechercher, et `sendBeacon` sur les clics de résultat, de suggestion et de carte.
- Documents : actualiser `GLOSSARY.md` si besoin ; créer `DATA.md`, `TESTING.md`, `openapi.yaml`. Fichiers `.env.example`, `vercel.json`, `requirements.txt`.

**Critères**
- Captures de `frontend` et de `design-preview` identiques pixel par pixel, prises dans la même exécution avec des réponses Wikipédia figées par le test, comme pour la comparaison de FRONTEND.md. Les 4 PNG d'`evidence/` ne sont pas reproductibles : ils viennent de données réelles datées.
- Une soumission → +1 dans `search_daily` (`signed_in = false`) et, si éligible, `term_daily`. Une retransmission du même événement ne double pas les compteurs. 0 résultat → +1 dans `zero_results`. Un clic sur une suggestion → +1 dans `click_daily`, sans aucune ligne dans `search_daily`.
- La frappe seule n'écrit rien. API indisponible → la recherche fonctionne et aucune erreur n'est visible.
- Migration rejouée sur une base neuve et sur une base existante, sans erreur.

**Smoke Claude** : `npm run build`, `pytest api/tests` (branche Neon de test), `verify.mjs` en mode comparaison.
**QA Codex** : critères sur le SHA, parcours réel en local, cas limites (requête de 300 caractères, emoji, espaces).

### Lot 2 — Authentification et historique (visible, validation Pierre)
**Exigences** : R-AUTH-01 à 05, R-HIST-01 à 04, R-STAT-01 (connectés) ; parcours F3 à F6.
**Dépend de** lot 1 et A1.

**Contenu**
- Test T-LINK d'abord.
- `AuthDialog` réel (Google, connexion ou inscription par e-mail, mot de passe oublié) dans le `dialog` existant.
- Parcours d'association explicite selon l'arbitrage A1.
- Vérification JWT et `GET /me`.
- Historique : écriture via `POST /searches` authentifié, vue `/compte` (liste, relancer, supprimer une entrée, tout effacer), déconnexion.
- La recherche en cours est conservée à travers la connexion (`sessionStorage` si l'OAuth redirige).

**Critères**
- Inscription et connexion par e-mail, et Google, en DEV. La recherche en cours est retrouvée après connexion. Annulation ou échec → recherche publique intacte.
- Un e-mail existant déclenche « reconnectez-vous avec la méthode d'origine » puis une confirmation. Après association, les deux méthodes ouvrent le même historique. Annulation → compte inchangé.
- Réinitialisation du mot de passe par e-mail (SMTP partagé DEV).
- Historique : seules les soumissions sont enregistrées. Synchronisation entre deux navigateurs. Après déconnexion, l'historique disparaît de l'écran.

**Smoke Claude** : build, pytest (auth via des JWKS de test Ed25519 générés), parcours DEV avec le compte A.
**QA Codex** : tests négatifs complets (§6), mobile 390 px, tablette 768 px et ordinateur, clair et sombre, clavier, focus du dialogue.

### Lot 3 — Tableau de bord administrateur (visible, validation Pierre)
**Exigences** : R-ADM-01 à 03 ; parcours F7.
**Dépend de** lot 2 (session, `/me`). Le développement peut commencer pendant la revue du lot 2.

**Contenu**
- `GET /admin/stats` et vue `/admin` : volume par jour, évolution, part des recherches sans résultat, ventilation connectés / anonymes.
- Top 10 des termes (filtres sensibles et rares, Q2) et Top 10 des articles cliqués.
- Lien Admin visible seulement si `isAdmin`, sans que cela serve de contrôle d'accès.

**Critères**
- Chiffres égaux à des requêtes SQL de référence sur un jeu fictif.
- Aucun historique individuel ni `user_id` dans la réponse.
- Un terme sous le seuil ou sensible est absent du Top 10 mais compté dans les volumes.

### Lot 4 — Pré-déploiement (Dot, Claude et Codex pour les contrôles)
- `PRE-DEPLOIEMENT.md` et `DEPLOYMENT.md`, pages de confidentialité et mentions adaptées avant ouverture.
- Preview Vercel pour prouver H1.
- Identifiants Google et SMTP de production, domaines de confiance.
- Verdict GO / GO AVEC RÉSERVES / NO GO. **Aucune production sans accord de Pierre sur le SHA.**

## 6. Tests négatifs obligatoires (lots 2 et 3)
- Appel sans jeton à `/history`, `/me` ou `/admin/stats` → 401. Jeton expiré, mal signé, `iss` erroné ou `alg: none` → 401.
- Compte A : `DELETE /history/{id de B}` → 404, et la ligne de B est intacte. `GET /history` ne renvoie jamais les entrées de B.
- Compte ordinaire sur `/admin/stats` → 403, sans données dans le corps. Navigation directe vers `/admin` → aucune donnée affichée.
- `user_id` ou `isAdmin` injecté dans le corps ou les en-têtes → ignoré.
- Jeton invalide sur `POST /searches` → 401, et aucune écriture anonyme.
- Requête vide, de plus de 300 caractères, champs inconnus, `source` de clic hors liste → 422.
- Requêtes SQL paramétrées uniquement : un essai d'injection est stocké comme texte.
- Aucun secret dans le bundle (`grep` de `dist/`) ni dans les journaux.
- Google avec l'e-mail d'un compte existant n'est jamais lié sans confirmation (T-LINK, selon A1).

## 7. Hypothèses et tests DEV restant à faire

| ID | Hypothèse | Preuve attendue |
|---|---|---|
| T-LINK | Comportement Managed pour Google avec le même e-mail qu'un compte mot de passe (liaison implicite ou `account_not_linked`) | Observation DEV ; support Neon seulement si nécessaire et autorisé. |
| T-PWD | Ajouter un mot de passe à un compte Google seul (réinitialisation par e-mail ?), puisque `updateUser` est indisponible | Essai DEV |
| T-JWT | Claims réels (`iss`, `aud`, `sub`) et URL JWKS | Jeton DEV décodé, sans le publier |
| T-OAUTH | Popup ou redirection Google en SPA, rappel, domaines de confiance | Essai DEV, localhost et Preview |
| H1 | Vite + `api/index.py` dans un seul projet Vercel, même origine | Déploiement Preview |
| H2 | Connexion poolée Neon depuis une fonction Python sans épuisement | Smoke Preview |
| H3 | Budget gratuit Neon et Vercel suffisant | Revue Dot au lot 4 |

## 8. Risques
- **A1 non résolu** : bloque le lot 2, ou impose une dérogation à une décision de Pierre.
- Statistiques déclarées par le client : gonflement possible. Risque à limiter dès le lot 1 (validation serveur, taille, dédoublonnage par identifiant d'événement à durée courte, limitation de débit proportionnée), sans identifiant visiteur ni IP persistante.
- Flux Wikifeeds en dépréciation : l'adaptateur est isolé et la rubrique disparaît proprement.
- Un JWT reste valide jusqu'à 15 min après la déconnexion : borné, et documenté.
- Des termes de recherche peuvent contenir des données personnelles : filtres, seuil et conservation (Q1, Q2).
- Services Vercel en bêta : à éviter si H1 suffit.

## 9. Preuves à conserver par lot
SHA, commandes et sorties (build, pytest, verify), captures 1440, 768 et 390 px en clair et en sombre pour les lots visibles, résultats des tests négatifs, points non vérifiés. Tout est consigné dans ce même fichier et dans le ticket du lot.

## 10. Revue Dot avant approbation

- Claude a vérifié la documentation mais aucun test Neon/Vercel réel. Aucune confirmation du réglage d'association explicite : conserver la décision de Pierre. Si Managed ne la permet pas, demander un arbitrage avant de connecter Google. Ne pas contacter le support sans accord.
- Contrôler les erreurs de requête Wikipédia séparément des résultats vides ; définir le dénominateur de statistiques (soumissions totales vs réponses valides), contrôler l'idempotence et les compteurs dès le lot 1. Pas de termes libres dans les logs.
- Aucun lot, ticket ni déploiement jusqu'à validation du plan. Le P0 devra préserver les retouches locales et la référence historique. Le plan ne déclare pas de tests réels non exécutés.

## 11. Suivi du lot 1

**Statut : implémenté en local, smoke Claude partiel, à contrôler par Codex.** Ticket : [#1](https://github.com/tiwosh-cyber/wikiapp/issues/1). Branche locale `feature/wikiapp-lot1`, non poussée. Commit de passation `284d9aa` ; SHA du lot : voir le commit « feat(lot1) » qui suit.

**Livré**
- `frontend/` : copie de l'aperçu + `src/api.ts` (envoi `fetch` `keepalive`, sans erreur visible) + `vite.config.ts` (proxy `/api` local). Envoi après la réponse à une soumission ; clics résultat, suggestion, carte du jour. `design-preview/` inchangé.
- `api/index.py` (FastAPI) : `GET /api/health`, `POST /api/searches`, `POST /api/clicks` ; `api/migrations/001_init.sql` (tables du lot 1 seulement) et `apply.py` (refus sans `--dev-branch`).
- `docs/openapi.yaml` (3.2.0), `docs/DATA.md`, `docs/TESTING.md`, `GLOSSARY.md` ; `.env.example`, `vercel.json`, `.vercelignore`, `requirements.txt`, `requirements-dev.txt`.

**Écarts mineurs au plan (sans effet produit)** : colonne `failed` dans `search_daily` (proposition Q6) ; table `event_receipts` pour l'idempotence ; `fetch keepalive` plutôt que `sendBeacon` (même effet, interceptable en test) ; `search_history` et `admin_users` reportées à la migration du lot 2 ; tout jeton sur `POST /api/searches` → 401 au lot 1.

**Résultats (22/12/2026, poste de Pierre)**

| Contrôle | Résultat |
|---|---|
| `npm run build` (frontend) | Réussi (tsc + Vite) |
| `pytest api/tests` | 35 réussis, **5 ignorés** (`test_db.py` : pas de `TEST_DATABASE_URL`) |
| `compare.mjs` | 8 paires identiques pixel par pixel (frontend vs design-preview) |
| `verify.mjs` | Réussi : 4 configurations, contrat `/api`, API 503 et coupée, éphéméride indisponible |

**Critères du lot**
- Captures identiques : **prouvé** (compare.mjs).
- Frappe seule sans écriture ; API indisponible sans erreur visible : **prouvé côté frontend** (verify.mjs).
- +1 `search_daily` / `term_daily`, retransmission sans doublon, `zero_results`, clic suggestion sans `search_daily`, migration rejouée sur base neuve et existante : **codé et testé dans `test_db.py`, NON EXÉCUTÉ** faute de base DEV.

**Limites et dépendance DEV**
- Branche Neon DEV dev-lot1 disponible, rôle wikiapp_dev_test dédié. Tests SQL à exécuter par Codex ; aucune preuve avant leur résultat.
- Non vérifié : parcours navigateur → proxy Vite → FastAPI réel (appels HTTP depuis le shell refusés dans la session de Claude) ; montage Vercel (H1, lot 4) — Vercel peut exposer chaque `.py` de `api/` comme fonction, à vérifier en Preview.
- Limitation de débit non codée : à traiter au lot 4 (pare-feu Vercel), sans IP persistante.
- Modèle universel DESIGN.md importé à l’identique par Dot.

## 12. Suivi du lot 2 (N+1)

**Statut : N+1 en cours, base provisoire `af5165c`, périmètre indépendant de A1 implémenté en local, NON TESTÉ en exécution** (voir Résultats). Ticket [#2](https://github.com/tiwosh-cyber/wikiapp/issues/2). Branche `feature/wikiapp-lot2` (worktree `.worktrees/WikiApp-lot2`), non poussée. Suite après acceptation de N et rebasage par Dot.

**Livré (indépendant de A1)**
- `api/auth.py` : vérification du Bearer JWT côté serveur (PyJWT, **EdDSA uniquement**, JWKS `NEON_AUTH_JWKS_URL` en cache, `exp`/`iss`/`sub` obligatoires, `aud` vérifiée si `NEON_AUTH_AUDIENCE` est définie). Émetteur accepté : `NEON_AUTH_BASE_URL` ou son origine (T-JWT). JWKS injoignable → 503 ; tout autre défaut → 401.
- `api/index.py` : `POST /api/searches` avec jeton valide → agrégat `signed_in = true` + entrée d'historique dans la même transaction idempotente ; jeton invalide → 401 sans écriture. `GET /api/me` (`isAdmin` lu dans `admin_users`), `GET /api/history` (50 dernières, Q7), `DELETE /api/history/{id}` (404 si absente ou d'un autre compte), `DELETE /api/history`. L'identité vient uniquement du `sub` vérifié.
- `api/migrations/002_accounts.sql` : `search_history`, `admin_users` (idempotente, non appliquée).
- Frontend : `@neon/auth` 0.9.0 (SDK officiel, dépôt neondatabase/neon-pkgs). `auth.ts` (client créé seulement si `VITE_NEON_AUTH_URL` existe ; `auth.token()` → `data.token` à chaque appel, jamais stocké par WikiApp ; `getJWTToken` n'est pas exposé par `createAuthClient()` en 0.9.0, cf. Résultats), `AuthDialog.tsx` (connexion, inscription, mot de passe oublié, nouveau mot de passe via `?token=`, dans le `dialog` natif existant), `Account.tsx` (E3 `/compte` : liste, relancer, effacer une entrée, tout effacer avec confirmation native, déconnexion), en-tête « Mon espace » une fois connecté. Tokens de l'accueil uniquement. Sans variable DEV : message « connexion indisponible », recherche intacte, en-tête inchangé.
- Tests : `api/tests/tokens.py` + `conftest.py` (paire Ed25519 générée, JWKS local sans réseau) ; `test_api.py` (refus 401 : sans jeton, expiré, mal signé, `iss` erroné, `alg: none`, HS256, sans `sub`/`exp`, schéma non Bearer ; audience ; JWKS injoignable 503 ; id invalide 422) ; `test_db.py` (isolation A/B, suppression inter-comptes 404 et ligne intacte, en-têtes `X-Is-Admin`/`X-User-Id` ignorés, `user_id` dans le corps 422, rôle lu en base, limite 50, idempotence de l'historique, injection stockée comme texte).

**Bloqué par A1 (non implémenté volontairement)**
- Google : bouton affiché **désactivé** (« bientôt disponible », `GOOGLE_ENABLED = false`). Aucun appel `signIn.social`, aucune connexion Google réelle.
- Association de méthodes (F5, R-AUTH-04) : non codée. Une inscription avec une adresse existante affiche seulement « Connectez-vous avec votre méthode d'origine ». WikiApp n'appelle aucune liaison.
- Conservation de la recherche à travers une redirection OAuth (`sessionStorage`) : inutile sans Google ; à faire avec lui. En e-mail, le dialogue ne quitte pas la page : saisie et résultats restent en place.

**Procédure A1 / T-LINK proposée (à exécuter par Dot après accord de Pierre, branche DEV uniquement)**
1. Sur la branche Neon DEV (jamais production), créer **un compte de test** e-mail/mot de passe avec une adresse de test fournie par Pierre (aucun compte réel ; l'envoi d'e-mail de vérification exige l'accord de Pierre).
2. Avec un compte Google **de test** de la même adresse, tenter `signIn.social('google')` depuis `localhost` (le bouton reste désactivé dans l'UI : script ou réglage local temporaire, non commité).
3. Observer : erreur `account_not_linked` (liaison implicite désactivée) ou session ouverte sur le même `user.id` (liaison implicite). Relever `neon_auth.account` pour l'utilisateur de test, sans publier de jeton ni d'e-mail.
4. Supprimer les comptes de test. Consigner le résultat ici ; Pierre choisit (b) ou (c) si la liaison est implicite et non désactivable.

**Dépendances avec la correction de N (lot 1, en cours dans une autre session)**
- Fichiers communs modifiés : `api/index.py` (`post_search` : `signed_in` paramétré, ajout de l'insertion d'historique ; le 401 « tout jeton » du lot 1 devient « jeton invalide ») et `frontend/src/api.ts` (`countSearch` asynchrone pour joindre le jeton). `record()`, `event_receipts`, la normalisation et les règles Q3/Q6 ne sont pas modifiés. `main.tsx` : `submit` reçoit un terme facultatif (relance). Conflits possibles au rebasage si N touche ces fonctions : à vérifier par Dot.
- `verify.mjs` et `compare.mjs` non modifiés.
- **Réserve d'impact de la correction de N (non intégrée, à traiter seulement après GO de N)** : le lot 1 corrigé introduit un nouveau protocole (réception `pending` immédiate, puis réponse identique pour un même `event_id`) et une migration `002_pending_receipts`, en concurrence de numéro avec `002_accounts.sql` de ce lot. Lors de la mise à jour sur la base corrigée : renuméroter `002_accounts` (ex. `003_accounts`), et revoir `post_search` (historique écrit dans la même transaction que la réception, rejeu du même `event_id` sans doublon d'historique) ainsi que `test_db.py`. Rien de cela n'est anticipé ici.

**Résultats (22/12/2026, session reprise après coupure)**

| Contrôle | Résultat |
|---|---|
| `npm run build`, `tsc` (session reprise) | **Non exécuté** alors (permissions) ; voir ligne « après correctif » |
| `pytest api/tests` | **Non exécuté** (même raison) ; `test_db.py` exige `TEST_DATABASE_URL`, absent |
| `compare.mjs`, `verify.mjs` | **Non exécutés** |
| Installations | `npm ci` réussi ; `@neon/auth@0.9.0` ajouté à `package.json` et au verrou (installation interrompue par la coupure, à rejouer par `npm ci`) ; venv Python avec `pyjwt[crypto]==2.15.1` |
| Retour Dot (22/12) | `npm ci` OK ; `npm run build` KO : TS2339 `src/auth.ts(25,25)`, `getJWTToken` absent. Cause vérifiée dans le SDK installé : `createAuthClient()` renvoie seulement l'adaptateur Better Auth (`dist/neon-auth.js`) ; `getJWTToken` n'existe que sur `createInternalNeonAuth` (interne), et l'exemple `auth.getJWTToken?.()` du README renverrait `undefined`. Correctif : `auth.token()` (plugin `jwtClient` préconfiguré par le SDK, `GET /token`, JWT EdDSA vérifié par JWKS côté FastAPI), conforme au §2. Aucun changement serveur. |
| `npm run build` + `tsc` après correctif | **OK** (avertissements Rollup sur des commentaires de `zod`, sans effet) ; aucun motif de secret dans `dist/` |
| `pytest api/tests/test_api.py` (JWT hors ligne) | **Non exécuté** : Python refusé par les permissions de cette session |

**Reste à tester (Codex / Dot)** : build et typecheck (notamment les types `requestPasswordReset` et `resetPassword` du client), pytest complet, `compare.mjs` (accueil déconnecté identique), `verify.mjs` (contrat `/api` sans jeton inchangé), `test_db.py` sur branche DEV, puis en DEV avec variables : T-JWT (claims et `iss` réels), inscription/connexion e-mail avec compte de test, réinitialisation (SMTP partagé DEV, accord requis), synchronisation entre deux navigateurs, 390/768/1440 px clair et sombre, clavier et focus du dialogue, `grep` de secrets dans `dist/`.

**Réserves** : JWT valide jusqu'à 15 min après déconnexion (pas de révocation) ; message neutre pour une adresse inconnue (F4, hypothèse) ; relance depuis l'historique comptée comme recherche (Q3, hypothèse) ; `api/auth.py` pourrait être exposé comme fonction Vercel (H1, lot 4) ; si le jeton est indisponible côté client, la recherche part sans en-tête et compte en anonyme sans historique.
