# WikiApp — cycle N+1 : lot 4 en worktree isolé (local, DEV)
Autorisation de Pierre du 22/12/2026 (DEV) : lot 2 validé et fusionné (`1ebaef7`) ; lot 3 accepté par Pierre (13h29, seuil provisoire 5) et fusionné dans `main` (`6a4d7aa`), ticket #3 fermé. Le **lot 4 (N+1, pré-déploiement)** de [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) intègre `6a4d7aa` dans le worktree `.worktrees/WikiApp-lot4`, branche `feature/wikiapp-lot4` ; prochaine étape : **QA Codex lot 4** sur le SHA intégré (liste et gates au §14 du plan et dans docs/PRE-DEPLOIEMENT.md), sans toucher `main`. Pierre a validé le report en lot 4 de Google, de la liaison sécurisée (A1), du SMTP/réinitialisation et de l'audience JWT. Objectif : produit prêt au contrôle, **sans déploiement**. Dot commite après contrôle ; Codex fait la QA. Lire docs/START_HERE.md, docs/IMPLEMENTATION_PLAN.md, docs/PRE-DEPLOIEMENT.md, docs/APP_FLOW.md, docs/DESIGN.md et docs/UXUI_DESIGN_SYSTEM.md.

Interdits sans nouvelle validation : modifier le dépôt principal, les autres branches ou `main` ; redévelopper le lot 3 ; Preview Vercel publique, production, déploiement, base externe ; activation de Google ou de l'association de méthodes tant que A1 n'est pas arbitré ; changement de stack ; accès aux secrets ou modification de réglages externes ; liaison implicite de comptes ; création de compte réel, envoi d'e-mail ou ressource externe ; application de migration hors branche Neon DEV/test, modification du schéma Neon du lot 2 ; push, merge, déploiement, production, VPS, dépense. Ne jamais toucher la branche Neon de production. `design-preview/` reste la référence visuelle historique, non modifiée. Ne jamais exposer de secrets.

Les consignes spécifiques WikiApp ci-dessus priment. Les règles universelles ci-dessous s'appliquent selon la phase et le périmètre autorisés.

# PRODUCT BUILDER V2 — règles universelles des agents

## Démarrage
- Comptes rendus en français, courts, factuels et sans répétitions.
- Lire `AGENTS.md`, `docs/START_HERE.md` (ou la passation disponible), puis examiner le code, les tests et les preuves réels. Consulter `docs/GLOSSARY.md` et `docs/openapi.yaml` s'ils existent. Ne pas refaire les phases déjà validées ni se connecter à Notion pendant les phases de développement.
- Respecter la stack, le MVP, le design et les décisions validées ; signaler toute contradiction sans modifier le périmètre silencieusement.
- Conserver `design-preview/` comme référence visuelle et réutiliser le vrai frontend déjà construit par Codex. Pas de reconstruction sans nécessité ni accord humain.
- Respecter la structure native du projet (`src/`, `app/`, `public/`, etc.). Utiliser des noms descriptifs sans préfixes numériques ; ne pas créer de dossiers vides ni réorganiser inutilement l'existant.
- Pour organiser le code, consulter les sections « Architecture de référence » des modèles `FRONTEND.md` et, seulement en présence de code serveur propre, `BACKEND.md` dans la boîte à outils. Codex et Claude Code appliquent les mêmes conventions : créer seulement les dossiers nécessaires, conserver les chemins natifs du framework et le code existant. Ces modèles sont des références de classement, pas des arborescences obligatoires ; ne pas copier systématiquement les modèles dans `docs/`.

## Code et documentation
- Privilégier les éléments HTML sémantiques et les fonctionnalités natives du navigateur (`header`, `nav`, `main`, `section`, `article`, `button`, `dialog`, etc.). Utiliser `div` lorsqu'aucun élément sémantique n'est adapté, notamment pour la mise en page. Éviter les composants et abstractions inutiles.
- Le dépôt (code, `docs/`, tests et preuves) est la référence opérationnelle après passation. Notion conserve les décisions initiales et reçoit le bilan final.
- Tenir à jour `docs/GLOSSARY.md` quand le vocabulaire métier évolue. Si une API HTTP est applicable, tenir à jour `docs/openapi.yaml` en **OpenAPI 3.2.0** selon les routes réellement implémentées. Un squelette `paths: {}` est acceptable tant que les routes ne sont pas connues : ne jamais inventer de routes.
- La boîte à outils se trouve dans le dossier Documents Windows : `PROJET LOCAL/BOITES-A-OUTILS/templates/`. Pour le localiser en PowerShell : `Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'PROJET LOCAL\BOITES-A-OUTILS\templates'`. Utiliser en priorité les modèles déjà copiés dans `docs/` ; importer seulement les autres modèles réellement nécessaires. Si la source est inaccessible, le signaler sans bloquer inutilement ni prétendre avoir lu un fichier.

## Plan d'implémentation
- Identifier le travail réellement restant et les risques ; faire le moins de lots possible (un seul pour un petit MVP si approprié).
- Créer ou actualiser **le même** `docs/IMPLEMENTATION_PLAN.md` : lots, dépendances, critères de réussite et tests critiques. Ne pas coder avant validation du plan ; ne pas lancer de service pour simplement planifier.

## Développement
- Appliquer le plan validé, raccorder les API et les données réelles au frontend existant ; éviter tout backend ou infrastructure artificiels.
- Si Supabase est retenu, privilégier le Cloud de développement et vérifier RLS, rôles, permissions et secrets ; ne pas imposer Docker ou Supabase local. Ne jamais tester sur des données de production sans autorisation appropriée.
- Tester de manière proportionnée les modifications ; vérifier les accès interdits pour l'authentification et les données. Conserver commandes, résultats et limites vérifiables ; ne pas répéter les tests encore valides ni masquer les échecs.
- Garder `main` stable et travailler sur des branches adaptées. Pas de push, merge ou action susceptible de déclencher une production sans accord humain explicite.
- Après chaque lot, mettre à jour le même `docs/IMPLEMENTATION_PLAN.md` et les documents métier/API concernés. Aucune synchronisation Notion pendant cette phase. Toute évolution du périmètre produit demande validation humaine.

## Tests finaux et déploiement
- Utiliser les modèles `PRE-DEPLOIEMENT.md` et `DEPLOYMENT.md` pertinents, en priorité leurs copies dans `docs/` ; importer celui qui manque si accessible.
- Vérifier les parcours critiques, le build, la sécurité, les permissions, les secrets, l'accessibilité et les obligations légales applicables (confidentialité, cookies, mentions, conditions, etc.). Ne pas déclarer un contrôle réussi sans preuve.
- Présenter un verdict **GO / GO AVEC RÉSERVES / NO GO**. Aucune mise en production, migration destructive ou action indirectement déployante sans accord humain explicite sur la version, la cible et l'action.
- Après une livraison autorisée, effectuer les vérifications ciblées en production, conserver URL, commit, résultats et options de retour arrière. Synchroniser Notion **une seule fois après livraison vérifiée**, si accessible ; sinon conserver le bilan dans le dépôt. Aucun statut « Validée » ou « Livré » sans accord humain.

## Sécurité permanente
- Ne jamais exposer de secrets ou clés privilégiées dans le dépôt, les logs ou le code client ; `.env.example` contient seulement les noms des variables et des exemples non sensibles.
- Contrôler les autorisations côté serveur ou base, jamais seulement dans le navigateur. Tester les refus d'accès et les politiques RLS si Supabase est utilisé côté client.
- Pas d'opération destructrice, de dépense ni de modification sensible non autorisée. Préserver les preuves, signaler les limites et dimensionner les vérifications selon les risques.

## Interface et continuité visuelle

Pour toute création ou modification d’interface, lire `docs/DESIGN.md` (règles universelles) et, dès sa création, `docs/UXUI_DESIGN_SYSTEM.md` (décisions du projet) ; consulter le preview historique. Avant 04-B, vérifier que l’agent de preview a créé le design system après accord humain explicite. Signaler les références manquantes ; ne pas inventer de validation. Respecter le design system approuvé et les contraintes universelles ; toute dérogation stricte ou évolution visuelle substantielle exige un accord humain. Actualiser `docs/UXUI_DESIGN_SYSTEM.md` et le code concerné dans le même lot après approbation. Ne pas modifier les règles universelles de DESIGN.md ni le preview historique.
