# ARCHITECTURE — WikiApp

Passation du 22/12/2026. Ce document récapitule les choix approuvés et les réserves. L'architecture cible détaillée (dossiers, schéma, routes) est dans [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) §3, plan validé par Pierre (lot 1 autorisé le 22/12/2026) ; elle n'est pas dupliquée ici. Exigences : [PRD.md](PRD.md).

## Contraintes et décisions approuvées

- Stack : React TypeScript Vite (frontend), FastAPI (API), PostgreSQL Neon, Neon Managed Better Auth, Vercel. Pas de VPS.
- Frontend : réutiliser l'aperçu [design-preview/](../design-preview/) sans reconstruction ; le preview historique reste intact.
- Wikipédia : appels directs du navigateur aux API publiques en français (CORS `*` vérifié), sans proxy.
- Rôle administrateur stocké et contrôlé côté serveur, jamais transmis par le client. Toute autorisation est vérifiée côté serveur.
- Statistiques : agrégats séparés de l'historique, sans frappe, IP, identifiant de visiteur ni historique individuel.
- Secrets uniquement côté serveur ou dans les variables d'environnement, jamais dans le dépôt ni le bundle.

## Composants et flux

- **Existant** : `design-preview/` (référence historique) ; `frontend/` (copie à rendu identique + `api.ts` pour les compteurs) ; `api/index.py` (FastAPI, compteurs anonymes). Connexion simulée. Rien n'est déployé.
- **Prévu** : SPA → Wikipédia (recherche, suggestions, éphéméride) ; SPA → Neon Auth (session, JWT) ; SPA → FastAPI (comptage, historique, statistiques) avec le JWT en Bearer ; FastAPI → PostgreSQL Neon (connexion TLS poolée).

## Contrats, autorisations et données

- Routes implémentées au lot 1 (local) : [openapi.yaml](openapi.yaml) (`/api/health`, `/api/searches`, `/api/clicks`). Données : [DATA.md](DATA.md). Autres routes proposées : plan §3.
- Autorisations attendues : 401 sans session, 403 pour un compte non administrateur, refus inter-comptes sur l'historique, suppression limitée au propriétaire.
- JWT vérifié via JWKS (signature, émetteur, expiration, `sub`, audience si présente). Le rôle ne vient pas du jeton.

## Risques, arbitrages et liens ADR

- **A1, bloquant pour l'authentification** : l'association explicite exige de désactiver la liaison implicite de Better Auth, et Neon Managed ne documente pas ce réglage. Voir le plan §2 et §4.
- Flux Wikifeeds en dépréciation progressive : l'adaptateur est isolé et la rubrique masquée en cas d'échec.
- Montage Vercel (Vite + fonction FastAPI, même origine) non prouvé : hypothèse H1 du plan.
- Aucun ADR rédigé à ce jour.

## Vérification de faisabilité du 22/12/2026 (archive)


GO pour l'aperçu d'accueil uniquement. Stack conservée. Aucun service créé, déployé ni modifié.
- PC fixe : requêtes HTTP réelles avec Origin http://localhost:5173. /w/rest.php/v1/search/title?q=Mercu&limit=4 : 200, CORS *, 4 suggestions. /search/page?q=Mercure&limit=4 : 200, CORS *, 4 résultats, dont Mercure sans miniature. La recherche zz... vide : 200, pages: []. 
- /api/rest_v1/feed/onthisday/all/12/22 et api.wikimedia.org/feed/v1/wikipedia/fr/onthisday/all/12/22 : 200, CORS *, texte français, catégories selected/events/births/deaths/holidays. Réponse volumineuse ~897 Ko. Préférer selected si possible, plafonner 3 cartes, date locale, masquer si indisponible. Feed annoncé en dépréciation progressive, isoler l'adaptateur ; fallback potentiel /w/rest.php/v1/page/22_décembre/html 200 CORS * rubriques Sciences et techniques et Naissances. Pas de classification scientifique inventée.
- Sources : https://www.mediawiki.org/wiki/Wikifeeds_API ; https://www.mediawiki.org/wiki/API:REST_API/Reference . Attribuer Wikipédia et licences des médias/extraits ; ne jamais injecter le HTML non assaini.
- Vite et FastAPI compatibles officiellement Vercel. Deux services avec routage /api éventuel pour même origine ; connexion PostgreSQL TLS poolée côté serveur : https://vercel.com/docs/frameworks/backend/fastapi ; https://vercel.com/docs/frameworks/frontend/vite ; https://vercel.com/docs/services . Aucun déploiement testé.
- Neon Managed Better Auth : SDK React SPA VITE_NEON_AUTH_URL et JWT pour FastAPI. Valider signature avec JWKS de branche, émetteur/audience attendus, expiration et sub ; ne jamais se fier à user_id ou rôle du client. Remonter le rôle depuis une table interne, user par défaut, admin attribué uniquement côté serveur. Historique filtré par identité authentifiée et requests de suppression limitées au propriétaire ; 401 sans session, 403 non-admin, refus inter-comptes. PostgreSQL accès serveur limité, secrets hors client.
- Statistiques anonymes agrégées séparées ; aucune frappe, IP/id visiteur ou historique individuel dans les agrégats ; filtrer termes sensibles/rares ; compter soumissions et clics séparément, dédoublonner événements. 
- Réserve bloquante pour AUTH réelle, non pour aperçu public : Better Auth lie automatiquement certains comptes de même e-mail par défaut (https://better-auth.com/docs/concepts/users-accounts). Exiger disableImplicitLinking et association explicite, vérifier que Neon Managed expose bien ce réglage ; sinon escalader avant implémentation de l'auth, ne pas modifier la décision. Vérifier Google + mot de passe, reset, OAuth callback, domaines de confiance et sessions révoquées sur un vrai environnement DEV après validation visuelle. https://neon.com/docs/auth/migrate/from-legacy-auth ; https://neon.com/docs/data-api/custom-authentication-providers .
- Rôle et permissions : règles définies, tests réels non réalisables avant création des comptes/serveur. Aucun faux test. Budget gratuit à revalider au déploiement. Aucun VPS.
