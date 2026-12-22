# WikiApp — plan d'implémentation

Statut : **plan validé ; lot 1 autorisé par Pierre le 22/12/2026 à 08h20 (Paris), en local uniquement**. Lot 2 autorisé en N+1 le 22/12/2026 à 08h44, en worktree isolé, sur base provisoire et **sans activation de Google ni de l'association (A1 ouvert)**. Lots 3 et 4 autorisés en DEV par Pierre le 22/12/2026 à 11h15 (enchaînement selon le workflow, sans mise en production) : lot 3 en N+1 dans le worktree `WikiApp-lot3`, base provisoire `1ebaef7` ; lot 4 seulement après validation des impacts de N+1. **Lot 4 autorisé par Pierre le 22/12/2026 (DEV)** : lot 2 validé et fusionné (`1ebaef7`), lot 3 `9f5f28b` en QA Codex ; worktree `WikiApp-lot4`, report validé de Google, A1, SMTP/réinitialisation et audience au lot 4. Aucun push, merge, déploiement, production, VPS ni provisionnement de service. Suivi : lot 1 §11, lot 2 §12, lot 3 §13, lot 4 §14.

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

**Statut : QA Codex NO GO sur `af5165c`, correction 1 livrée en local (voir fin de section), recontrôle Codex attendu.** Ticket : [#1](https://github.com/tiwosh-cyber/wikiapp/issues/1). Branche locale `feature/wikiapp-lot1`, non poussée. Commit de passation `284d9aa` ; SHA du lot : voir le commit « feat(lot1) » qui suit.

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

### Correction 1 — après QA Codex NO GO (22/12/2026, base `af5165c`)

**Verdict Codex initial : NO GO.** Validé : 40 tests dont 5 SQL sur DEV, 2 migrations rejouées, 8 paires de captures identiques, parcours navigateur → Vite → FastAPI → Neon (5 deltas OK). **Bloquant** : deux soumissions rapprochées, la première réponse Wikipédia retardée, la seconde annulait la première avant `countSearch` → 1 seul événement, contraire à R-STAT-01 (+1 par validation). Mineurs : `maxLength` du champ (unités UTF-16) tronquait 300 emoji à 150 ; `openapi.yaml` déclarait `Authorization` comme paramètre ordinaire, ce qu'OpenAPI 3.2.0 ignore.

**Correction (frontend + docs, API inchangée)**
- `main.tsx` : la requête Wikipédia d'une soumission n'est plus interrompue ; seul son affichage est annulé. Chaque soumission envoie exactement un événement avec son vrai résultat (nombre réel ; `null` seulement en cas d'échec Wikipédia, Q6). « Réessayer » n'envoie toujours rien (Q3) ; l'`event_id` reste unique par soumission (déduplication serveur inchangée). Aucun changement visuel.
- Champ : `maxLength` retiré, limite de 300 **points Unicode** (comme l'API) ; troncature seulement au-delà de la limite, curseur conservé.
- `openapi.yaml` : déclaration `Authorization` retirée ; description du refus 401 sans écriture et de la fenêtre d'idempotence (reçus purgés après 1 jour). `DATA.md` et `TESTING.md` actualisés.

**Contrôle ciblé (poste de Pierre, ports libres 5186/5187, serveurs arrêtés ensuite)**

| Contrôle | Résultat |
|---|---|
| `npm run build` | Réussi |
| `pytest api/tests` | 35 réussis, 5 ignorés (SQL DEV non relancés : API et migration inchangées depuis la QA Codex) |
| `compare.mjs` | 8 paires identiques pixel par pixel |
| `verify.mjs` | Réussi, dont la nouvelle régression déterministe (2 soumissions rapprochées → 2 événements distincts, annulation par « Effacer » comptée, « Réessayer » sans doublon) et 300 emoji acceptés |
| Régression sur l'ancien code | Échoue comme attendu (1 événement au lieu de 2) |

Réserves maintenues avant toute ouverture, hors lot 1 : Q2, confidentialité, limitation de débit, montage Vercel (H1), WCAG. Recontrôle Codex attendu sur le nouveau SHA.

### Correction 2 — après QA Codex NO GO n° 2 (22/12/2026, base `0636cff`)

**Verdict Codex : NO GO.** Autres cas re-QA réussis. **Bloquant** : onglet fermé juste après la soumission, avant la réponse Wikipédia → 0 au lieu de +1 (l'envoi partait après la réponse).

**Correction (API + frontend + migration additive DEV)**
- Frontend (`api.ts`, `main.tsx`) : à la validation, envoi immédiat `results: "pending"` (keepalive, survit à la fermeture) ; à la réponse, envoi du résultat réel avec le **même** `event_id`. « Réessayer » n'envoie toujours rien (Q3) ; requête Wikipédia non interrompue et annulation d'affichage comptée (correction 1 conservée). Clics inchangés. Aucun changement visuel.
- API (`POST /api/searches`) : `results` accepte `"pending"`. « pending » → +1 `searches` et terme, reçu non résolu. Résultat → `zero_results` / `failed` seulement si le reçu était en attente ; tout (recherche + terme + résultat) si « pending » s'est perdu ; rien s'il était déjà résolu. Ordre indifférent, retransmissions et concurrence sans doublon (`INSERT … ON CONFLICT … WHERE NOT resolved`, une transaction). Une soumission jamais résolue n'est ni un 0 ni un échec.
- Migration `002_pending_receipts.sql` : colonne `event_receipts.resolved boolean NOT NULL DEFAULT true`, additive et idempotente. Aucun terme brut, IP ou identifiant de visiteur ajouté. **Non appliquée** (ni DEV ni production) dans cette session.
- Distinction : fermeture avant la réponse Wikipédia → +1 (corrigé) ; réseau totalement coupé à la validation → l'envoi échoue, rien n'est compté (pas de file hors ligne au lot 1, inchangé).
- `openapi.yaml`, `DATA.md`, `TESTING.md` actualisés.

**Tests ajoutés** : `test_api.py` (`"pending"` accepté, autres chaînes refusées) ; `test_db.py` (pending seul, pending + résultat 3/0/null dans les deux ordres et résultat seul, concurrence, migration 002 rejouée) ; `verify.mjs` (paire pending/résultat par soumission, fermeture d'onglet avant Wikipédia → 1 envoi `pending`).

**Contrôle ciblé : NON EXÉCUTÉ par Claude** (pytest, npm, gh refusés par les permissions de la session). Commandes à lancer : voir TESTING.md ; migration DEV puis `test_db.py` avec `TEST_DATABASE_URL`.

**Réserves** : la part « sans résultat » du lot 3 doit exclure les soumissions jamais résolues, non comptées séparément (`searches - failed` les inclut) ; résultat reçu après minuit UTC compté sur le jour de réception ; un résultat arrivant plus d'un jour après son « pending » (reçu purgé) serait recompté (improbable : délai Wikipédia 9 s).

**Contrôle ciblé relayé par Dot, 22/12/2026 09h48 Paris** : 39 tests API hors ligne réussis (`pytest api/tests/test_api.py`), compilation TypeScript + Vite réussie (`npm run build`). Migration DEV et scénario Chromium avec fermeture avant réponse à vérifier par Codex ; aucune preuve de ce dernier scénario à ce stade. Pas de push, merge ni production.

**Lot 1 accepté** : QA Codex **GO avec réserves** ([#1](https://github.com/tiwosh-cyber/wikiapp/issues/1#issuecomment-7944211845)), fusion/push autorisés par Pierre, `main` = `9095c23`, ticket #1 fermé. Réserves reportées au lot 3 (voir §12, « Réserves lot 3 »).

## 12. Suivi du lot 2 (N+1)

**Statut : N+1 en cours, intégré localement sur le lot 1 accepté `9095c23`** (merge local `--no-commit` lancé par Dot sur le checkpoint `bb808fb`, 7 conflits résolus par Claude, merge non commité : Dot vérifie et commite). Ticket [#2](https://github.com/tiwosh-cyber/wikiapp/issues/2). Branche `feature/wikiapp-lot2` (worktree `.worktrees/WikiApp-lot2`), non poussée.

**Livré (indépendant de A1)**
- `api/auth.py` : vérification du Bearer JWT côté serveur (PyJWT, **EdDSA uniquement**, JWKS `NEON_AUTH_JWKS_URL` en cache, `exp`/`iss`/`sub` obligatoires, `aud` vérifiée si `NEON_AUTH_AUDIENCE` est définie). Émetteur accepté : `NEON_AUTH_BASE_URL` ou son origine (T-JWT). JWKS injoignable → 503 ; tout autre défaut → 401.
- `api/index.py` : `GET /api/me` (`isAdmin` lu dans `admin_users`), `GET /api/history` (50 dernières, Q7), `DELETE /api/history/{id}` (404 si absente ou d'un autre compte), `DELETE /api/history`. L'identité vient uniquement du `sub` vérifié.
- `api/migrations/003_accounts.sql` (ex-`002_accounts.sql`, renumérotée, jamais appliquée) : `search_history`, `admin_users`, colonne `event_receipts.user_id`. `002_pending_receipts.sql` du lot 1 conservée telle quelle.
- Frontend : `@neon/auth` 0.9.0. `auth.ts` (client seulement si `VITE_NEON_AUTH_URL` existe ; `auth.token()`, JWT gardé en mémoire seulement, jamais persisté par WikiApp), `AuthDialog.tsx` (connexion, inscription, mot de passe oublié, nouveau mot de passe via `?token=`, `dialog` natif), `Account.tsx` (E3 `/compte` : liste, relancer, effacer une entrée, tout effacer avec confirmation native, déconnexion), en-tête « Mon espace » une fois connecté. Sans variable DEV : « connexion indisponible », recherche intacte, en-tête inchangé.

**Intégration du protocole pending/résolu du lot 1 avec le compte (22/12/2026)**
- `POST /api/searches` : les deux phases (même `event_id`) passent par la vérification du jeton ; jeton invalide sur l'une ou l'autre → 401 sans écriture (pas de bascule en anonyme). Avec un jeton valide, la première phase reçue écrit +1 `search_daily` (`signed_in = true`), le terme et **une seule** entrée d'historique ; le résultat met ensuite à jour `zero_results`/`failed` de la même ligne `signed_in`, ou reste inconnu s'il n'arrive jamais (onglet fermé). Ordre, retransmissions et concurrence : inchangés depuis le lot 1 (`ON CONFLICT`, une transaction).
- Propriétaire du reçu : `event_receipts.user_id` = `sub` vérifié, `NULL` en anonyme (aucun identifiant de visiteur, purgé après 1 jour). La résolution exige le même propriétaire (`IS NOT DISTINCT FROM`) : un autre compte, ou un mélange compte/anonyme, est ignoré (204, rien d'écrit) ; le propriétaire peut toujours résoudre.
- Frontend (`api.ts`, `main.tsx`) : `countSearch(term, user !== null)`. Anonyme : envoi « pending » synchrone, identique au lot 1 (fermeture d'onglet couverte, `verify.mjs` inchangé). Connecté : le jeton est capturé une fois à la soumission et les deux phases l'utilisent ; une déconnexion ou un changement de compte entre les deux ne change donc pas le propriétaire de l'`event_id`. JWT court gardé **en mémoire seulement** (`auth.ts`, ni localStorage ni cookie WikiApp), préchargé à la connexion ou à la session retrouvée, vidé (`forgetToken`) à la connexion et à la déconnexion ; un `GET /token` lancé avant un changement de compte n'est ni mis en cache ni utilisé. Jeton en cache valable plus de 60 s : « pending » part de façon synchrone (fermeture d'onglet couverte) ; sinon il attend `auth.token()`. **Aucun repli anonyme** : connecté sans jeton utilisable (`/token` en panne, session expirée, compte changé entretemps), rien n'est envoyé, la recherche n'est pas comptée (perte assumée plutôt que mélange des compteurs). Limites : onglet fermé pendant l'attente de `auth.token()` (cache absent ou presque expiré) → recherche perdue. Changement de compte dans un autre onglet : voir « Correction 1 » ci-dessous.
- Tests ajoutés : `test_api.py` (401 sur les deux phases avec jeton expiré, 503 avec jeton valide) ; `test_db.py` (migrations 001/002/003 rejouées ; deux phases connectées dans les deux ordres → une recherche, une entrée ; « pending » connecté seul → résultat inconnu ; A→B, A→anonyme, anonyme→A ignorés puis résolution par le propriétaire ; reçu anonyme sans `user_id` ; jeton invalide sur la résolution → 401). Tests lot 1 et JWT/isolation lot 2 conservés sans modification.

**Bloqué par A1 (non implémenté volontairement)**
- Google : bouton **désactivé** (`GOOGLE_ENABLED = false`), aucun appel `signIn.social`.
- Association de méthodes (F5, R-AUTH-04) : non codée, aucune liaison implicite appelée par WikiApp. Adresse existante → « Connectez-vous avec votre méthode d'origine ».
- Conservation de la recherche à travers une redirection OAuth : à faire avec Google.
- Procédure A1 / T-LINK (Dot, après accord de Pierre, branche DEV uniquement) : compte de test e-mail/mot de passe, tentative `signIn.social('google')` avec un compte Google de test de la même adresse depuis `localhost` (réglage local non commité), observer `account_not_linked` ou même `user.id`, relever `neon_auth.account`, supprimer les comptes de test. Aucune inscription réelle ni envoi d'e-mail dans ce lot.

**Contrôle ciblé (22/12/2026, après résolution du merge)**

| Contrôle | Résultat |
|---|---|
| `npm run build` (tsc + Vite) | **Réussi** (avertissements Rollup sur des commentaires de `zod`, sans effet) |
| `pytest api/tests` | **Non exécuté** : Python refusé par les permissions de la session de Claude (checkpoint `bb808fb` : 100 tests hors ligne OK avant reprise) |
| `test_db.py` (SQL DEV) | **Non exécuté** : `TEST_DATABASE_URL` absent ; migration 003 non appliquée |
| `compare.mjs`, `verify.mjs` | **Non exécutés** (serveurs locaux non lancés) ; `verify.mjs` non modifié, le parcours anonyme étant inchangé |
| `npm run test:auth` (`frontend/auth.test.mjs`, ajouté après la revue de Dot : pas de repli anonyme sans jeton) | **Non exécuté** : npm/node refusés par les permissions de la session de Claude ; `npm run build` à refaire après ce correctif (`auth.ts`, `api.ts`, `main.tsx` modifiés) |

**Reste à tester (Codex / Dot)** : pytest complet hors ligne ; `test_db.py` sur branche DEV (migrations 002 + 003) ; `compare.mjs`, `verify.mjs` ; en DEV avec variables : T-JWT (claims et `iss` réels), connexion e-mail avec compte de test, recherche connectée (une entrée d'historique, deltas `signed_in = true`), déconnexion pendant une recherche lente, fermeture d'onglet connecté, 390/768/1440 px clair et sombre, clavier et focus du dialogue, `grep` de secrets dans `dist/`.

**Réserves lot 2** : JWT valide jusqu'à 15 min après déconnexion (pas de révocation) ; message neutre pour une adresse inconnue (F4) ; relance depuis l'historique comptée comme recherche (Q3) ; `api/auth.py` peut être exposé comme fonction Vercel (H1, lot 4) ; fermeture d'onglet connecté avant l'obtention du jeton, ou avant l'issue de la lecture de session, non couverte (réduite par le cache mémoire) ; connecté sans jeton utilisable, recherche non comptée (pas de repli anonyme) ; lecture de session en échec, recherches non comptées jusqu'à une lecture saine (correction 2).

**Réserves lot 3 (documentées, non développées)** — issues de la QA GO du lot 1 :
- Calcul du taux « sans résultat » : exclure les soumissions jamais résolues (restées « pending »), non comptées séparément aujourd'hui (`searches - failed` les inclut), et distinguer `signed_in`.
- Rattachement au jour : un résultat reçu après minuit UTC est compté sur le jour de réception, pas sur celui de la soumission.

**Contrôle ciblé relayé par Dot, 22/12/2026 10h23 Paris** : après reprise du contrat N, 107 tests API hors ligne réussis ; `npm run test:auth` 6 scénarios réussis après correction du harnais SSR ; `npm run build` réussi (avertissements non bloquants de zod). Contrôle inter-onglets réel, SQL DEV, T-JWT et comptes réels encore à faire par Codex. Aucun e-mail, compte externe ou migration appliquée. Attente du feu vert pour deux identités fictives .test DEV. A1 reste à valider séparément.

**Correction 1 après QA NO GO (`602f78f`, [#2](https://github.com/tiwosh-cyber/wikiapp/issues/2#issuecomment-7945453890)), 22/12/2026** — frontend seul, API et SQL inchangés.
- État de session explicite (`main.tsx`) : `undefined` = session en lecture (chargement, retour d'onglet), `null` = anonyme confirmé. Au début de chaque lecture : jeton oublié, compte et historique masqués aussitôt (« Vérification de la session… », ni « Mon espace » ni « Connexion » dans l'en-tête). Seule la dernière lecture est appliquée ; une connexion/déconnexion la remplace.
- Réponses obsolètes : `Account` est remonté à chaque changement d'identité (`key` = id du compte) ; une réponse ou une action en vol du compte précédent n'atteint jamais l'écran du suivant.
- Jeton lié au compte affiché (`auth.ts`) : `forgetToken(id)` fixe le propriétaire ; aucun jeton sans compte confirmé, et un jeton dont le `sub` diffère de l'id du compte affiché (session changée ailleurs sans relecture ici) n'est ni rendu ni mis en cache. Hypothèse à confirmer par T-JWT : `sub` du JWT Neon = `user.id` de `getSession()`.
- Soumission pendant la lecture de session : la recherche Wikipédia part aussitôt ; l'événement de comptage est mis en file jusqu'à l'issue (compte → deux phases avec son jeton ; anonyme confirmé → deux phases anonymes). Jamais d'envoi anonyme par défaut. Limite : onglet fermé avant l'issue → recherche non comptée (comme l'attente de `GET /token`).
- Tests : `frontend/session.test.mjs` (nouveau, Chrome, Auth/API simulés, 4 scénarios reprenant ceux de la QA) ; `auth.test.mjs` adapté (`forgetToken('A')`) + 2 scénarios (relecture sans jeton, `sub` étranger refusé). Pour rejouer `browser.mjs` de la QA, son faux `getSession` doit renvoyer `user.id` = `sub` du jeton (`qa-A`, `qa-B`).
- Contrôle : **non exécuté par Claude** (node/npm refusés par les permissions de la session) : `npm run build`, `npm run test:auth`, `npm run test:session`, `browser.mjs` adapté. SQL et 107 tests API non rejoués (code serveur inchangé).

**Contrôle ciblé relayé par Dot, 22/12/2026 10h49 Paris** : `npm run build` réussi ; `npm run test:auth` 8 scénarios réussis ; `npm run test:session` 4 scénarios Chrome simulés réussis (ancien historique masqué, réponse tardive ignorée, soumission différée avec jeton correct et anonyme confirmé). API et SQL inchangés depuis la QA. T-JWT, comptes DEV réels et A1 non vérifiés ; nouvelle QA indépendante attendue.

**Correction 2 après re-QA NO GO (`ad6c1de`, [#2](https://github.com/tiwosh-cyber/wikiapp/issues/2#issuecomment-7946213296)), 22/12/2026** — frontend seul (`auth.ts`, `main.tsx`, `Account.tsx`), API et SQL inchangés ; preuves QA existantes non modifiées.
- RQ-01 : `currentUser()` ne renvoie `null` (anonyme confirmé) que sur une réponse saine sans compte ; une exception ou une réponse d'erreur (503…) est levée. Nouvel état de session `false` = lecture en échec, compte inconnu : historique et identité masqués, en-tête « Session indisponible · Vérifier », `/compte` affiche « Session momentanément indisponible… » et « Vérifier à nouveau » (relit la session). Recherche Wikipédia toujours disponible.
- Comptage en cas d'échec : un événement en attente au moment de l'échec, ou soumis pendant l'état `false`, **n'est pas compté** (ni anonyme, ni attribué plus tard à un compte confirmé après coup) : aucune attribution erronée possible, au prix d'une perte de statistiques pendant une panne de Neon Auth (y compris pour les visiteurs anonymes, tant que `VITE_NEON_AUTH_URL` est défini).
- RQ-02 : la file n'attend plus de promesse de lecture. Les comptages en attente sont des résolveurs (`waiting`) libérés par `settle()` dès qu'une issue est appliquée (lecture courante, connexion, déconnexion ou échec) ; un numéro de lecture (`reading`) fait ignorer toute lecture remplacée, même si elle ne répond jamais. `event_id` et jeton restent fixés par `countSearch` au moment de l'envoi.
- Tests : `session.test.mjs` passe à 7 scénarios (5 : exception, 6 : 503, avec B toujours connecté → aucun POST, état indisponible, données masquées, B retrouvé par « Vérifier à nouveau » sans attribution des recherches de la panne ; 7 : lecture A jamais résolue puis B confirmé → deux phases sous B aussitôt, même `event_id`, A tardive ignorée).
- Contrôle Claude (22/12/2026) : `npm run build` réussi ; `npm run test:auth` 8/8 ; `npm run test:session` 7/7 (les 4 scénarios précédents inchangés). Non fait : exécution des scénarios 5-7 sur `ad6c1de` pour prouver l'échec (restauration temporaire des sources refusée par les permissions), `browser.mjs` de la QA non rejoué, T-JWT, comptes DEV et A1.

## 13. Suivi du lot 3 (N+1)

**Statut : N+1 en cours, développé sur la base provisoire `1ebaef7`** (lot 2 GO technique simulé, QA Codex réelle du lot 2 en cours). Ticket [#3](https://github.com/tiwosh-cyber/wikiapp/issues/3). Branche `feature/wikiapp-lot3` (worktree `.worktrees/WikiApp-lot3`), modifications **non commitées** (git add/commit et `gh` refusés par les permissions de la session de Claude : Dot commite et trace le ticket), non poussée. Lot 4 non commencé.

**Livré**
- `GET /api/admin/stats?days=30` (`api/index.py`, 1 ≤ `days` ≤ 365) : 401 sans session ou jeton invalide, **403 sans données** si le `sub` vérifié n'est pas dans `admin_users` (rôle relu à chaque appel). Réponse agrégée seulement : série quotidienne (connectés/anonymes, 0 résultat, échecs, réponses abouties, en attente), totaux, évolution (période précédente de même durée), deux Top 10 (`label`, `count`). Aucun historique, aucun `user_id`, aucun secret.
- Top 10 : seuil de rareté à la lecture (`STATS_MIN_COUNT`, défaut **5, proposition DEV non validée**, Q2) ; exclusion des termes ou titres contenant un mot de la liste explicite `SENSITIVE` (santé, sexualité, religion, données de contact… **proposition DEV à relire par Pierre**), extensible par `STATS_SENSITIVE_TERMS`, plus le filtre e-mail/chiffres du lot 1. Exclus des classements, toujours comptés dans les volumes. Articles : toutes sources de clic confondues.
- **Réserve R-ADM-01 résolue** (migration additive `004_answered_by_submission_day.sql`, **non appliquée**) : `event_receipts.day` (jour UTC de soumission) ; le résultat s'ajoute à ce jour même s'il arrive après minuit. `search_daily.answered` = réponses abouties (0 compris), dénominateur durable : part sans résultat = `zero_results / answered`. « En attente » (`searches - answered - failed`) : ni 0 ni échec. Lignes antérieures à 004 : `answered = NULL` (inconnu), volumes affichés, part sans résultat calculée sans elles et signalée (`unknownDays`, « — »). Aucun chiffre historique inventé ni transformé.
- Frontend : `Admin.tsx` (E4 `/admin`), lien « Admin » dans l'en-tête seulement si `GET /api/me` → `isAdmin` pour le compte affiché (confort, pas un contrôle). `/admin` direct : anonyme → aucun appel ; compte ordinaire → 403 serveur, aucune donnée ; vue remontée à chaque changement d'identité. HTML sémantique (`dl`, `ol`, `table`, `section`), tokens existants, responsive clair/sombre, aucune dépendance.
- Docs : `openapi.yaml` (route + schémas `Stats`), `DATA.md`, `TESTING.md`, `GLOSSARY.md`, `UXUI_DESIGN_SYSTEM.md` (E4).

**Préservé** : comptage à la validation, idempotence, deux phases, propriétaire du reçu (lots 1 et 2) : même transaction et même verrou ; seule l'instruction du résultat change (jour du reçu, `answered`). Tests lots 1 et 2 inchangés.

**Contrôle ciblé Claude (22/12/2026)**

| Contrôle | Résultat |
|---|---|
| `pytest api/tests` (hors ligne) | **131 réussis**, 35 ignorés (`test_db.py` : pas de `TEST_DATABASE_URL`) |
| `npm run build` (tsc + Vite) | **Réussi** |
| `test_db.py` lot 3 (migration 004, jour de soumission, référence SQL, 403) | **Non exécuté** : aucune base DEV dans la session ; migration 004 non appliquée |
| `npm run test:admin` (5 scénarios + captures) | **Non exécuté** : node refusé par les permissions de la session |
| `test:auth`, `test:session`, `compare.mjs`, `verify.mjs` | Non rejoués (parcours anonymes et session inchangés ; l'en-tête change seulement pour un administrateur) |

**Critères du ticket → preuve attendue (Codex)**
- Chiffres = requêtes SQL de référence sur jeu fictif : `test_db.py::test_admin_stats_match_reference_sql_without_individual_data`.
- Aucun historique individuel ni `user_id` : même test + schéma `Stats` sans champ individuel.
- Terme sensible ou sous le seuil absent du Top 10 mais compté : même test (`sida` ×6, `rare` ×4).
- 401/403 sans données, rôle non injectable : `test_api.py` (routes protégées), `test_db.py::test_admin_stats_requires_admin_role_in_database`, `admin.test.mjs` 1-2.
- R-ADM-01 : `test_result_is_attached_to_submission_day_and_answered_counted`, `test_migration_004_keeps_legacy_denominator_unknown`.
- Responsive 1440/768/390 clair/sombre : `admin.test.mjs` 5 (captures non versionnées).

**Limites et réserves lot 3**
- Seuil 5 et liste sensible : propositions DEV non validées (Q2) ; filtrage par mots entiers (un terme sensible orthographié autrement passe).
- Jours antérieurs à 004 : part sans résultat inconnue (pas de reconstitution). Un résultat reçu plus d'un jour après sa soumission (reçu purgé) reste recompté (réserve lot 1 inchangée).
- Ordre de déploiement : migration 004 avant le code du lot 3 (sinon 503 sur `POST /api/searches`). À intégrer au lot 4.
- En-tête administrateur à moins de 390 px non vérifié.
- Dépendance lot 2 : aucune modification du code lot 2 hors `main.tsx` (lien et vue) ; si la QA du lot 2 modifie `main.tsx`, `api/index.py` (`POST /api/searches`, `run`, `session`) ou `003_accounts.sql`, rejouer l'intégration et `test_db.py`.

**Passation Codex** : QA sur le SHA du commit « feat(lot3) » que Dot crée sur `feature/wikiapp-lot3` : appliquer 001→004 sur branche Neon DEV/test, `test_db.py` avec `TEST_DATABASE_URL`, `npm run test:admin`, revue visuelle des 6 captures, parcours DEV avec un compte de test inséré dans `admin_users` par Dot (aucun compte créé par Claude).

**Contrôle ciblé relayé par Dot, 22/12/2026 11h30 Paris** : Claude rapporte 131 tests API hors ligne et build réussis ; `npm run test:admin` exécuté par Dot : 5 scénarios Chrome simulés réussis (refus anonyme et compte ordinaire, admin autorisé, déconnexion, responsive 1440/768/390 clair/sombre). SQL DEV et parcours admin réel à vérifier par Codex ; aucune migration 004 appliquée ni rôle admin réel affecté.

**Correction 1 après QA NO GO (`9f5f28b`, gravité moyenne), 22/12/2026** — `api/index.py` seul ; filtre de confidentialité, seuil, SQL des agrégats et frontend inchangés.
- Défaut : `LIMIT 200` appliqué en SQL avant le filtre Python des libellés ; 200 libellés sensibles mieux classés vidaient les deux Top 10.
- Correctif : classement lu par lots de 200 (`batches`, `LIMIT/OFFSET` sur l'ordre total `n DESC, libellé`, donc déterministe) ; `top10` consomme les lots à la demande et s'arrête dès 10 libellés admissibles (ou fin du classement). Volume lu borné par le nombre de libellés exclus devant les 10 admissibles.
- Tests : `test_api.py::test_top10_reads_batches_past_200_sensitive_labels` (hors ligne : 450 sensibles devant les admissibles, 3 lots lus puis arrêt) ; `test_db.py::test_admin_top10_survives_more_than_200_sensitive_labels` (reproduction QA : 201 « sida » ×20 devant un admissible ×5, termes et articles, via `GET /api/admin/stats`).
- Contrôle : **non exécuté par Claude** (pytest/Python refusés par les permissions de la session). À lancer : `pytest api/tests/test_api.py` hors ligne ; `test_db.py` avec `TEST_DATABASE_URL` (Codex). Autres preuves réelles de la QA non rejouées (inchangées).

Contrôle ciblé relayé par Dot : 132 tests API hors ligne réussis (2,02 s). QA réelle ciblée Codex à exécuter sur le correctif avant fusion.

**Clôture lot 3 (22/12/2026)** : après la QA initiale Codex (NO GO ciblé), Codex étant indisponible au retest, contrôle exceptionnel de la correction 1 par Dot : **132 tests API hors ligne et 2 tests SQL ciblés réels** réussis. Aperçu validé et **acceptation de Pierre à 13h29** ; seuil `STATS_MIN_COUNT` = **5, provisoire**. Fusion dans `main` : `6a4d7aa` ; ticket #3 fermé.

## 14. Suivi du lot 4 (N+1, pré-déploiement)

**Statut : commité (`2352074`), lot 3 accepté intégré (`6a4d7aa`, fusion non commitée), en attente de QA Codex ; rien déployé.** Branche `feature/wikiapp-lot4`, base `9f5f28b`. Gates et décisions : [PRE-DEPLOIEMENT.md](PRE-DEPLOIEMENT.md) ; procédure : [DEPLOYMENT.md](DEPLOYMENT.md).

**Livré**
- Audience JWT obligatoire hors DEV (`api/auth.py`) : si `VERCEL_ENV` (défini par Vercel) ≠ `development` et `NEON_AUTH_AUDIENCE` vide → 503, jamais d'acceptation sans `aud`. DEV local inchangé. Tests `test_api.py` (preview/production/autre → 503 sans audience, 401 si `aud` absent ou erroné ; DEV facultatif) ; `conftest.py` neutralise `VERCEL_ENV`.
- Pages `/confidentialite` et `/mentions-legales` (`frontend/src/Legal.tsx`, `article`/`section`, bandeau « Document provisoire »). Faits issus de DATA.md seulement ; tout champ inconnu marqué « À compléter » (`mark`). Liens dans un `nav` du pied de page (`aria-current`, navigation sans rechargement). **Changement visuel du pied de page** : `compare.mjs` signalera une différence attendue, à valider par Pierre.
- `vercel.json` : CSP (Wikipédia, images Wikimedia, `https://*.neon.tech` à restreindre), HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store` sur `/api/*`.
- Migration : aucune nouvelle ; 004 (lot 3) placée **avant** le code dans DEPLOYMENT.md (G10).
- A1 : vérifié dans le code installé, non sécurisable sans réglage serveur Neon ; rien implémenté, arbitrage précisé (option (d) ajoutée : ouverture sans Google). Google, SMTP/réinitialisation de production : gates G5/G6 **non validés**.
- Aucun secret dans le dépôt (grep 22/12, motifs Postgres/Neon/Google/clés privées) ; `.gitignore` couvre `.env*`, `*.pem`, `*.key`.

**Contrôle ciblé Claude (22/12/2026)** : `pytest`, `npm ci`/`npm run build` **non exécutés** (python et npm refusés par les permissions de la session ; `node_modules` absent du worktree). Recherche web refusée : documentation Neon non rafraîchie en ligne.

**À faire par Codex** : `pytest api/tests`, `npm ci && npm run build`, `test:auth`, `test:session`, `test:admin`, `verify.mjs` (pied de page), `compare.mjs` (différence attendue au pied de page uniquement), navigation clavier vers les pages légales 390/768/1440 clair/sombre, absence d'erreur CSP, grep de secrets dans `dist`.

**Contrôle ciblé relayé par Dot (22/12/2026, 12h33 Paris)** : 135 tests API hors ligne réussis et build Vite/TypeScript réussi. QA réelle lot 3 a observé un JWT EdDSA avec audience égale à l'origine HTTPS Neon Auth et a obtenu 200/401/403 avec validation de cette audience en DEV. Le code lot 4 reste à contrôler sur sa version intégrée ; valeur attendue à renseigner dans la cible avant ouverture. Aucun déploiement, SMTP ni Google activé. Lot 3 est NO GO ciblé (classements après filtrage), correction en parallèle ; intégration des impacts requise avant QA lot 4.

**Intégration lot 3 → lot 4 (22/12/2026)** : `6a4d7aa` (lot 3 accepté) fusionné `--no-ff --no-commit` dans `feature/wikiapp-lot4` ; seul conflit `docs/IMPLEMENTATION_PLAN.md`, résolu en conservant §13 (correction 1, clôture) et §14. Correctif Top 10 (`api/index.py`, tests) repris tel quel. Statut : intégration non commitée (Dot commite).

**Frontend sous la CSP de `vercel.json` (lecture du code par Claude)** : aucun `<script>` inline (Vite émet des fichiers) ; seul style inline : barre de volume de `Admin.tsx`, appliquée par React via CSSOM, non bloquée par `style-src 'self'` ; `innerHTML` de `wikipedia.ts` sur un nœud détaché (décodage d'entités), sans exécution ; images `upload`/`thumb.wikimedia.org`, appels `fr.wikipedia.org`, Neon Auth (`*.neon.tech`) et `/api` couverts. **Aucun défaut avéré, aucune correction.** Non exécutés par Claude : pytest, build, navigateur avec les en-têtes réels.

**Audience JWT (G4, preuve DEV)** : la QA réelle lot 3 a observé un jeton EdDSA dont `aud` = **origine HTTPS de Neon Auth** (schéma + hôte de `VITE_NEON_AUTH_URL`, sans chemin), et obtenu 200/401/403 avec cette audience validée. Configuration : `NEON_AUTH_AUDIENCE` = cette origine, par environnement Neon Auth (valeur non secrète, volontairement non recopiée ici) ; Dot la renseigne dans Vercel avant ouverture et la re-vérifie sur un jeton de la cible.

**QA lot 4 (Codex, sur le SHA intégré)** : liste « À faire par Codex » ci-dessus + `test_db.py` (001→004) avec `TEST_DATABASE_URL` ; 401 si `aud` absent/erroné et 503 hors DEV sans `NEON_AUTH_AUDIENCE` ; aucune erreur CSP en console sur `/`, article, `/compte`, `/admin` et pages légales, servis avec les en-têtes de `vercel.json`. Gates ouverts (PRE-DEPLOIEMENT.md) : G4 valeur cible à renseigner, G5 Google et G6 SMTP non validés, A1 non arbitré.

Contrôle ciblé relayé par Dot après intégration du lot 3 : 136 tests API hors ligne réussis et build TypeScript/Vite réussi (22/12/2026). QA indépendante Codex sur SHA intégré attendue. Aucune mise en ligne.

## Decision Pierre 22/12/2026 13h42

V1 email/mot de passe uniquement. Google et association A1 reportes apres V1. Lot 4 accepte en DEV avec controle exceptionnel Dot (136 API offline, build, Chrome local avec CSP, recherche Wikipedia 12 resultats, navigation legale, clavier, responsive ; aucun motif de secret detecte). Codex indisponible avant QA. Code main 908a7f3 verifie. GO integration DEV ; NO GO ouverture publique. Ticket #4 ouvert pour mentions definitives, conservation/suppression, SMTP/reset, configuration cible et Preview Vercel. Aucun deploiement autorise. Cette decision remplace les anciennes demandes de QA/validation du lot 4.

## 15. Ticket #4 — démo privée (documentaire, 22/12/2026)

Branche `docs/wikiapp-demo-private` (base `main` 137cbe6). Pierre choisit une **démo privée** : comptes fictifs, aucune inscription publique, aucun déploiement production. **Aucun code applicatif modifié** ; aucun commit, push, migration, accès fournisseur ni secret.

**Livré** : `README.md` racine (commandes recopiées de TESTING.md, `package.json`, `requirements*.txt`, `vite.config.ts`, `apply.py`) ; [PRE-DEPLOIEMENT.md](PRE-DEPLOIEMENT.md) distingue gates démo privée (D1–D7) et production (G1–G13, **bloquée**). `.env.example` : déjà noms seuls, valeurs vides, inchangé.

**Contrôles Claude** : cohérence README / fichiers réels et liens relatifs ; `git diff --check`. **Non exécutés** : pytest, build, tests navigateur (les 136 tests restent ceux de la décision du 22/12 13h42, non rejoués).

**Reste** : D3 à D6 (preuves sur Preview protégée, accord explicite de Pierre sur SHA, cible et action), puis décisions légales G1–G3 pour la production.

### 15.1 Démo privée Vercel (22/12/2026, base `8ecd870`) : GO AVEC RÉSERVES

Accord de Pierre à 15h08 (déploiement Vercel privé, migrations branche démo uniquement). Premier déploiement READY mais 404 (autodétection FastAPI) ; corrigé par réglages projet (preset Vite, build `npm --prefix frontend ci && npm --prefix frontend run build`, `frontend/dist`, Node 24, `fra1`), code `908a7f3` et `vercel.json` inchangés ; second déploiement READY, protection `all`. Preuves relayées par Dot, non rejouées par Claude : détail dans [PRE-DEPLOIEMENT.md](PRE-DEPLOIEMENT.md). **Reste** : parcours connecté sur Vercel, console CSP et grep du bundle en ligne, SMTP/reset ; public NO GO ; ticket #4 ouvert.
