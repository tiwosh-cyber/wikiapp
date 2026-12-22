# WikiApp — pré-déploiement (lot 4)

État au 22/12/2026 : **démo privée Vercel déployée** (accord de Pierre à 15h08), bilan **GO AVEC RÉSERVES** ; production/public : **NO GO**, rien de validé pour l'ouverture publique. Verdict attendu : GO / GO AVEC RÉSERVES / NO GO par Dot et Codex, puis accord de Pierre sur le SHA. Procédure : [DEPLOYMENT.md](DEPLOYMENT.md).

## Décision Pierre : démo privée (ticket #4, branche `docs/wikiapp-demo-private`)

Périmètre choisi : **démo privée**, comptes fictifs, aucune inscription publique, aucun déploiement production. Cette section ne lève aucun gate de production et ne valide aucune décision légale.

### Gates démo privée (déployée et protégée ; statuts ci-dessous antérieurs au déploiement, voir le bilan plus bas)

| Gate | Condition | Statut |
|---|---|---|
| D1 — README racine | `README.md` présent, commandes conformes à TESTING.md, aucun secret ni résultat inventé | Fait (docs), à relire par Codex |
| D2 — `.env.example` | Noms de variables uniquement, toutes valeurs vides | Constaté conforme |
| D3 — Comptes fictifs | Aucun compte réel ni e-mail réel ; aucune inscription publique (inscription désactivée ou fermée sur la cible) | **Ouvert** : deux comptes `.test` et inscription désactivée déclarés par Dot, à prouver sur la cible |
| D4 — Preview Vercel protégée | Accès restreint (protection Vercel), jamais publique ; accord explicite de Pierre sur SHA, cible et action avant tout envoi | **Ouvert, non autorisé** (projet vide protégé créé ; 1er déploiement = « production » Vercel, accord Pierre requis) |
| D5 — Neon Auth de la cible | Branche DEV/démo isolée, `NEON_AUTH_AUDIENCE` renseignée (G4), domaine de la Preview en domaine de confiance (G7) | **Ouvert** (branche `demo-private` créée, sans tables applicatives ; deux comptes fictifs existent ; audience et domaine restent à renseigner) |
| D6 — Technique sur la Preview | H1 montage (G8), en-têtes et CSP sans erreur (G9), grep de secrets sur `dist` (G12) | **Ouvert** |
| D7 — Textes légaux | Bandeau « Document provisoire » conservé, aucun faux engagement ; démo privée présentée comme telle | Conforme au code actuel, à relire |

Non requis pour la démo privée seulement : G1 définitif, G2, G3 définitifs, G5, G6 (aucun e-mail envoyé), G10 (pas de production), G11. Ils restent **bloquants pour la production**.

### Bilan démo privée (22/12/2026, base `8ecd870`, code `908a7f3` inchangé) : **GO AVEC RÉSERVES**

Accord de Pierre le 22/12 à 15h08 : déploiement Vercel privé (premier déploiement techniquement « Production », projet protégé sur tous les accès) et migrations **exclusivement sur la branche démo**. Preuves relayées par Dot, non rejouées par Claude.

- **Incident corrigé** : premier déploiement READY mais accueil et API en 404 (autodétection backend FastAPI). Correction par réglages du projet uniquement (preset Vite, build `npm --prefix frontend ci && npm --prefix frontend run build`, sortie `frontend/dist`, Node 24, région `fra1`) ; `vercel.json` et code inchangés ; second déploiement READY.
- **Accès** : `https://wikiapp-demo.vercel.app/`, Vercel Authentication = `all` ; anonyme (accueil, API, URL générée) → 302 vers la connexion.
- **Navigateur authentifié** : accueil, événements du jour, recherche « Mercure » (12 résultats), `/api/health` `status: ok`, `/api/me` sans jeton → « Session requise », confidentialité avec bandeau provisoire.
- **Base (branche démo)** : 4 migrations (15 instructions), 6 tables, 1 admin fictif, recherche + réponse + terme persistés ; deux comptes fictifs, zéro réel, inscriptions désactivées. Connexion Neon des deux comptes via l'API et un JWT réel : `aud`/`sub` concordants, mot de passe non exposé.
- **Réserves / non vérifié** : parcours connecté (historique, admin) sur Vercel (déjà vérifié en DEV) ; console CSP et grep du bundle en ligne non rejoués (D6, G9, G12) ; SMTP et réinitialisation reportés (G6).
- Aucun changement de production Neon ni de VPS. Aucun nom d'hôte, identifiant interne, mot de passe ni donnée de compte consigné. Ticket #4 **ouvert** pour les réserves ; pas de clôture publique.

### Production : **bloquée (NO GO)**

Les gates G1 à G13 ci-dessous restent tous requis avant toute ouverture publique. Aucune décision légale n'est tranchée ici.

## Gates bloquants production (aucune ouverture publique tant qu'une case reste vide)

| Gate | Statut | Qui |
|---|---|---|
| G1 — Textes légaux : champs « À compléter » de `/confidentialite` et `/mentions-legales` remplis et validés (éditeur, contact, hébergeur, base légale, durées, cookies Neon Auth, régions) | **Ouvert** | Pierre |
| G2 — Q1 durées de conservation (historique, agrégats), Q5 suppression de compte | **Ouvert** | Pierre |
| G3 — Q2 seuil de rareté (5) et liste de termes sensibles du Top 10 | **Ouvert** (propositions DEV) | Pierre |
| G4 — T-JWT : `iss`, `aud`, `sub` réels d'un jeton DEV ; `NEON_AUTH_AUDIENCE` renseignée avec l'`aud` observé. Si le jeton Neon n'a **pas** de claim `aud`, la règle « audience obligatoire hors DEV » bloque toute connexion : arbitrage Pierre requis. **Preuve DEV (QA lot 3)** : jeton EdDSA avec `aud` = origine HTTPS de Neon Auth (schéma + hôte de `VITE_NEON_AUTH_URL`), 200/401/403 avec audience validée ; reste à renseigner cette origine pour la cible et la re-vérifier | **Ouvert (preuve DEV acquise)** | Dot/Codex |
| G5 — A1 liaison Google : voir ci-dessous. Google reste **désactivé** (`GOOGLE_ENABLED = false`) | **Ouvert, non validé** | Pierre |
| G6 — SMTP propre et réinitialisation du mot de passe : Neon documente le SMTP partagé pour le DEV seulement ; SMTP de production, expéditeur et test de réception réels | **Ouvert, non validé** (aucun e-mail envoyé) | Pierre/Dot |
| G7 — Domaines de confiance Neon Auth (URL Preview puis domaine final) ; nom de domaine final | **Ouvert** | Dot |
| G8 — H1 montage Vercel (Vite + `api/index.py`, même origine) prouvé sur Preview **protégée** ; vérifier que `api/auth.py` n'est pas exposé comme fonction utile (sinon arbitrage de structure) | **Ouvert** (pas de Preview publique autorisée) | Dot |
| G9 — En-têtes de sécurité (`vercel.json`) vérifiés sur Preview : CSP sans erreur console (Wikipédia, images, Neon Auth), puis `connect-src https://*.neon.tech` restreint à l'hôte Neon Auth exact | **Ouvert** | Codex |
| G10 — Migrations 001→004 appliquées sur la branche Neon de production **avant** le code du lot 3 ; premier admin inséré en SQL | **Ouvert** | Dot, accord Pierre |
| G11 — Limitation de débit (pare-feu Vercel), sans IP persistante ; H2 connexions poolées ; H3 budget gratuit | **Ouvert** | Dot |
| G12 — Aucun secret : dépôt et `frontend/dist` (voir commande) | Dépôt : **OK** (22/12, Claude) ; `dist` : à refaire après build | Codex |
| G13 — QA lot 3 GO et intégration lot 2/3/4 sur `main` | **Ouvert** | Codex/Dot |

## Arbitrage A1 (Google + association de méthodes)

Vérifié le 22/12/2026 dans le code installé (`@neon/auth` 0.9.0) : aucune option `disableImplicitLinking`/`accountLinking` ni méthode `linkSocial` côté SDK client ; l'option n'existe que dans la configuration **serveur** de Better Auth (`@better-auth/core`, `init-options.ts`), que Neon Managed gère et n'expose pas. Documentation Neon : aucun réglage documenté (constat du plan §2, non rafraîchi en ligne dans cette session : recherche web refusée par les permissions). **Sécurité de la liaison explicite non prouvée → rien implémenté.**

Décision demandée à Pierre (A1) :
- (a) T-LINK en DEV (procédure plan §12) pour observer `account_not_linked` ou liaison implicite. Prérequis : accord pour un compte de test Google et un compte e-mail de test, réglage local non commité.
- (b) Accepter la liaison implicite Managed pour un e-mail Google vérifié : modifie la décision initiale, risque GHSA-g38m-r43w-p2q7.
- (c) Better Auth auto-hébergé avec `disableImplicitLinking: true` : changement de stack.
- (d) Ouvrir sans Google (e-mail + mot de passe seulement), Google reporté : compatible avec le code actuel.

## Questions humaines restantes
Q1, Q2, Q4 (texte légal = G1), Q5 ; A1 ; choix du domaine ; SMTP de production ; identifiants Google propres si (a)/(b)/(c). Q3, Q6, Q7, Q8 : hypothèses DEV appliquées, à confirmer.

## Vérification « aucun secret »
```powershell
git grep -nE "postgres(ql)?://[^ ]*:[^ ]*@|npg_[A-Za-z0-9]{8,}|GOCSPX-|BEGIN [A-Z ]*PRIVATE KEY"
Select-String -Path frontend/dist/assets/* -Pattern "postgres://","npg_","DATABASE_URL","GOCSPX-"
```
Attendu : aucune ligne. Le bundle ne doit contenir que `VITE_NEON_AUTH_URL` (public par nature).

## Decision Pierre 22/12/2026 13h42

V1 email/mot de passe uniquement. Google et association A1 reportes apres V1. Lot 4 accepte en DEV avec controle exceptionnel Dot (136 API offline, build, Chrome local avec CSP, recherche Wikipedia 12 resultats, navigation legale, clavier, responsive ; aucun motif de secret detecte). Codex indisponible avant QA. Code main 908a7f3 verifie. GO integration DEV ; NO GO ouverture publique. Ticket #4 ouvert pour mentions definitives, conservation/suppression, SMTP/reset, configuration cible et Preview Vercel. Aucun deploiement autorise. Cette decision remplace les anciennes demandes de QA/validation du lot 4.
