# DESIGN.md — V1.3

> Version : 1.3 | Date : 2026-12-03 | Statut : CANDIDAT — séparation documentaire validée, règles d’interaction enrichies, à tester.
> Modèle universel Product Builder V2 — langue française, comme les autres modèles techniques.
> Destination du modèle : `BOITES-A-OUTILS/templates/DESIGN.md`.
> Destination de la copie projet : `docs/DESIGN.md`.

## 1. Mission et règles de fonctionnement

Concevoir des interfaces professionnelles, distinctives, accessibles, cohérentes et adaptées aux utilisateurs. Ne pas confondre modernité et accumulation d'effets décoratifs. La qualité se juge sur le rendu réel et les parcours, pas uniquement sur le code.

- Lire `AGENTS.md`, les décisions produit et d'architecture validées ainsi que `FRONTEND.md` avant de concevoir.
- Les contraintes fonctionnelles, la stack validée et les obligations d'accessibilité restent applicables. Signaler les conflits plutôt que les résoudre silencieusement.
- Toutes les règles de ce document sont universelles ; la section 7 définit uniquement la structure du fichier projet distinct `docs/UXUI_DESIGN_SYSTEM.md`. Appliquer les règles selon leur niveau défini en section 4 et suivre la procédure de la section 5.
- Les exemples de valeurs ne sont pas des tokens imposés à tous les projets.
- `DESIGN.md` définit les exigences visuelles et d'expérience ; `FRONTEND.md` définit leur implémentation technique. Éviter la duplication des règles techniques.
- Tout agent intervenant sur l'interface consulte les règles de `docs/DESIGN.md`, le design system `docs/UXUI_DESIGN_SYSTEM.md` (dès sa création) et `design-preview/`. Le preview historique reste intact ; le design system approuvé et ses évolutions documentées constituent la référence visuelle courante.
- Toute modification visuelle substantielle nécessite un accord humain. Actualiser les tokens, composants concernés et `docs/UXUI_DESIGN_SYSTEM.md` dans le même lot après approbation. Ne jamais modifier le modèle universel depuis un projet.
- En cas de divergence entre documentation, preview et code, identifier la dernière décision humaine vérifiable. À défaut, signaler l'écart et demander un arbitrage avant de modifier le design.

## 2. Bonnes pratiques UI

| # | Principe | Exigence opérationnelle |
|---|---|---|
| 01 | Hiérarchie visuelle | Donner une priorité claire au contenu et à l'action principale par la taille, le contraste, le poids et le placement. |
| 02 | Typographie | Limiter les familles de polices, définir une échelle typographique, des hauteurs de ligne et des longueurs de lecture confortables. |
| 03 | Palette | Choisir une palette maîtrisée et des couleurs sémantiques pour les surfaces, textes, actions et statuts. |
| 04 | Espacements | Utiliser des tokens cohérents, par exemple une échelle de 4 ou 8 px, adaptée au produit. |
| 05 | Alignement | Aligner textes, contrôles et surfaces sur une grille commune ; éviter les décalages arbitraires. |
| 06 | Contraste | Respecter WCAG 2.2 AA : notamment 4,5:1 pour le texte courant, 3:1 pour le grand texte et les éléments non textuels concernés, selon les exceptions du standard. |
| 07 | Cohérence | Réutiliser les conventions visuelles, libellés et interactions d'un écran à l'autre. |
| 08 | Composants | Réutiliser les composants et variantes du design system ; ne pas multiplier les styles équivalents. |
| 09 | Actions | Distinguer actions principales, secondaires, tertiaires et destructives ; éviter plusieurs CTA concurrents. |
| 10 | Iconographie | Employer une bibliothèque cohérente, avec tailles, traits et alignements homogènes. |
| 11 | Espaces blancs | Utiliser le vide pour structurer et favoriser la lecture, sans sacrifier la densité utile : adapter la densité aux tâches, notamment pour les tableaux de bord professionnels. |
| 12 | Responsive | Adapter la composition à l'espace disponible, au contenu et au mode d'interaction, plutôt que simplement réduire l'écran desktop. |
| 13 | États visuels | Prévoir selon le composant : défaut, hover, focus visible, actif, sélectionné, désactivé, chargement, succès et erreur. |
| 14 | Mouvement | Employer des transitions courtes et utiles ; respecter la préférence de réduction des animations. |
| 15 | Identité | Définir une direction artistique propre au secteur, à la cible et à la marque ; éviter l'esthétique générique. |

## 3. Bonnes pratiques UX

| # | Principe | Exigence opérationnelle |
|---|---|---|
| 01 | Utilisateur | Concevoir à partir des personas, besoins et objectifs validés, sans inventer de fonctionnalités. |
| 02 | Simplicité | Supprimer les étapes, contrôles et informations inutiles sans supprimer une capacité nécessaire. |
| 03 | Charge cognitive | Limiter les décisions simultanées, privilégier la reconnaissance et employer un vocabulaire familier. Appliquer un ton cohérent et des microtextes explicites : boutons orientés action, erreurs utiles, confirmations factuelles, états vides et aide contextualisés. |
| 04 | Navigation | Indiquer où l'utilisateur se trouve, où il peut aller et comment revenir ; conserver les repères. |
| 05 | Feedback | Confirmer les actions et montrer leur état réel ; ne jamais simuler un succès non confirmé. |
| 06 | Prévention | Utiliser des contraintes et validations adaptées ; confirmer les actions graves lorsque nécessaire. |
| 07 | Erreurs | Expliquer le problème, sa localisation et la façon de le corriger ; préserver les saisies lorsque possible. |
| 08 | Contrôle | Permettre d'annuler, revenir ou modifier une décision quand le fonctionnement métier le permet. |
| 09 | Accessibilité | Assurer navigation clavier, focus visible, non entièrement masqué par du contenu créé par l’auteur (WCAG 2.2, 2.4.11 AA), ordre logique, noms accessibles, alternatives textuelles et information non fondée uniquement sur la couleur. |
| 10 | Divulgation progressive | Présenter les options avancées au moment utile, sans masquer les informations essentielles. |
| 11 | Conventions | Respecter les habitudes du web et des plateformes ; justifier les interactions inhabituelles. |
| 12 | Formulaires | Limiter les champs, utiliser des labels persistants, préciser le caractère obligatoire et afficher les erreurs près des champs. |
| 13 | Performance perçue | Fournir des états de chargement adaptés aux attentes ; éviter les écrans figés, les doubles soumissions et les sauts de mise en page. |
| 14 | Parcours | Optimiser le chemin vers l'objectif utilisateur ; prévoir états vides, erreurs, interruptions et reprise lorsque pertinents. |
| 15 | Validation | Tester les parcours critiques selon les critères d'acceptation ; distinguer tests réels, simulations et hypothèses non vérifiées. |

### Lois UX — exigences de qualité obligatoires

| Principe | Exigence opérationnelle |
|---|---|
| Loi de Fitts | Rendre l’action principale la plus facile à atteindre et à activer : taille de cible, espacement, proximité avec la tâche et placement adaptés au clavier, à la souris et au tactile. Ne pas réduire les autres cibles sous les exigences d’accessibilité. |
| Loi de Hick | Limiter les choix simultanés et les entrées de navigation aux fonctions principales ; regrouper les fonctions secondaires et révéler les options avancées au moment utile. Ne pas supprimer de fonctionnalité nécessaire. |
| Seuil de Doherty | Viser un retour perceptible à toute interaction valide en moins de 400 ms. Si le traitement réel est plus long, afficher rapidement un état de progression ou de chargement, sans simuler un résultat ni un succès. |

## 4. Contraintes visuelles

### A. Interdictions strictes

Toute dérogation exige un accord humain explicite et une trace dans `docs/UXUI_DESIGN_SYSTEM.md`. Une obligation d’accessibilité ne peut pas être écartée par une dérogation graphique.

| # | Contrainte | Règle |
|---|---|---|
| 01 | Dégradés et glow | Interdire les dégradés et effets glow décoratifs ajoutés à l'interface. Utiliser des aplats et des ombres discrètes uniquement pour une élévation utile. Ne pas confondre effets UI et contenu photographique fourni. |
| 02 | Emojis | Ne pas utiliser d'emojis à la place des icônes UI. Employer des icônes SVG cohérentes (Lucide, par exemple), avec libellés accessibles si nécessaire. Les emojis appartenant au contenu utilisateur ne sont pas concernés. |
| 07 | Glassmorphism | Interdire le glassmorphism décoratif : surfaces vitrées et flous sans fonction utile. Les flous fonctionnels et transitoires de la section 4.B.1 ne relèvent pas de cette interdiction. |
| 14 | Animations gratuites | Interdire les animations décoratives permanentes (pulsations, flottements). Les animations fonctionnelles restent soumises aux règles de mouvement de la section 2. |

### B. Exigences de qualité

Application obligatoire avec jugement professionnel. Une exception locale justifiée dans le livrable ne nécessite pas d’accord individuel, sauf si elle modifie substantiellement le design approuvé ou enfreint une interdiction stricte.

| # | Contrainte | Règle |
|---|---|---|
| 03 | Badges | Supprimer les badges décoratifs ou redondants. Réserver les badges aux statuts, alertes ou catégories qui apportent une information utile. |
| 04 | Cartes imbriquées | Aplatir les cartes dans des cartes ; privilégier sections, listes, séparateurs subtils et espaces. Toute imbrication indispensable doit être justifiée. |
| 05 | Regroupement | Regrouper les éléments fonctionnellement liés par proximité, alignement et rythme ; séparer les groupes distincts. |
| 06 | Arrondis concentriques | Harmoniser les coins des surfaces imbriquées. Pour des coins réellement concentriques et un retrait uniforme d, utiliser un rayon intérieur max(0, rayon extérieur - d), où d = padding + épaisseur de bordure de la surface extérieure (pour un élément directement placé à ce retrait). Ne pas appliquer cette formule aux composants indépendants. |
| 08 | Cardification | Ne pas transformer chaque texte, statistique ou fonctionnalité en carte ; employer le conteneur le plus simple adapté au contenu. |
| 09 | Arrondis excessifs | Utiliser une échelle de rayons cohérente ; réserver les formes de pilule aux contrôles et contenus qui le justifient. |
| 10 | Texte de remplissage | Supprimer slogans génériques, répétitions et descriptions sans valeur ; conserver les explications, labels et mentions nécessaires. |
| 15 | Bordures systématiques | Ne pas encadrer chaque élément ; structurer d'abord par alignement, typographie, espacement et contraste. Préserver les limites des contrôles lorsqu'elles sont nécessaires. |

### B.1. Design d’interaction et micro-interactions

Le feedback des actions est obligatoire. Les autres effets sont à privilégier lorsqu’ils servent la compréhension, la continuité visuelle ou l’orientation ; ne pas les imposer à chaque composant. Une interaction inadaptée, intrusive, inaccessible ou pénalisante pour les performances doit être simplifiée ou écartée, avec justification locale selon le niveau B.

| Composant / situation | Comportement attendu |
|---|---|
| Boutons et contrôles | Réagir immédiatement à l’activation (état pressé, variation discrète d’échelle, de couleur ou d’élévation) ; distinguer feedback, chargement, succès et erreur. Prévoir un retour équivalent au clavier et au tactile. |
| Cartes ouvrables | Privilégier l’agrandissement fluide de la carte existante pour révéler son contenu, plutôt qu’un nouvel écran, si le parcours et le volume de contenu le permettent. Préserver les repères, la fermeture et le retour au point de départ. Conserver une navigation dédiée lorsqu’elle est nécessaire. |
| Changement d’icône | Privilégier un fondu court entre les états, accompagné d’un très léger flou transitoire si pertinent ; conserver la lisibilité et la signification du contrôle. |
| Fin de liste | Privilégier un léger effet élastique en limite de défilement lorsque le support le permet ; ne pas perturber le défilement natif, les gestes ou la navigation. |
| Apparition des images | Privilégier une révélation progressive par masque animé plutôt qu’une apparition brutale ; réserver l’espace de l’image, éviter de retarder le contenu essentiel. |
| Fenêtres, pop-up et modales | Privilégier un léger flou fonctionnel de l’arrière-plan pour focaliser l’attention, avec assombrissement si nécessaire ; maintenir le contraste, le focus et une fermeture accessible. Ne pas appliquer de flou décoratif permanent. |

Définir des durées et courbes courtes et cohérentes dans le design system projet. Pour une préférence de mouvement réduit, supprimer les mouvements non essentiels et conserver un retour d’état immédiatement compréhensible. Ne jamais bloquer une action pour attendre la fin d’une animation.

### C. Liberté créative encadrée

L’agent choisit les solutions adaptées au contenu et à la direction artistique validée. Justifier les choix significatifs, sans multiplier les demandes d’accord.

| # | Contrainte | Règle |
|---|---|---|
| 11 | Décoration gratuite | Chaque élément décoratif doit servir l'identité, la compréhension ou l'interaction ; éviter le bruit visuel. |
| 12 | Composition automatique | Éviter les grilles répétitives de trois cartes et la symétrie systématique ; choisir une composition selon le contenu, sans interdire les grilles utiles. |
| 13 | Couleurs arbitraires | Ne pas multiplier les couleurs d'accent sans justification sémantique ou artistique ; garder les statuts cohérents. |
| 16 | Design générique | Fonder la conception sur des références pertinentes et une direction artistique argumentée ; ne pas reproduire mécaniquement un template ou une interface concurrente. |

## 5. Méthodologie de conception

### A. Recherche et direction artistique

1. Identifier le type de produit, sa cible, ses objectifs, les parcours E-xxx et les contraintes validées.
2. Consulter 2 à 4 références professionnelles pertinentes (Refero, produits existants, références fournies). Noter URL, écran, principe retenu et raison. Ne pas copier une marque, un écran entier ou des assets sans droit d'utilisation. Si aucun accès n'est disponible, signaler la limite et utiliser les références fournies ; ne pas prétendre avoir consulté un site.
3. Consulter les skills UX/UI Pro Max et Apple Design s'ils sont disponibles et pertinents. Ils sont des aides, non des exigences de style universelles ; leurs recommandations ne prévalent pas sur les contraintes approuvées.
4. Définir une direction artistique : intention, densité, tonalité, typographie, palette, composition et traitement des composants. Faire arbitrer les divergences importantes avant implémentation.

### B. Preview et design system

1. Codex lit le modèle universel et le copie dans `docs/DESIGN.md` avant de concevoir, sans écraser une copie existante. Si le modèle manque, signaler le blocage. Dans les traces de travail du preview, marquer les choix examinés mais non approuvés PROPOSÉ ; les choix non examinés restent À CONFIRMER.
2. Construire une page représentative dans `design-preview/` en HTML/CSS/JS sans dépendance, conformement au workflow commun.
3. Centraliser les tokens de couleur (primitives et rôles sémantiques), typographie, espacements, rayons, ombres et mouvement. Décrire les composants, leurs variantes et leurs états utiles. Prototyper les micro-interactions pertinentes de la section 4.B.1 et vérifier les lois UX de la section 3 avant validation.
4. Examiner le rendu dans un navigateur ; corriger les écarts ; soumettre le preview à validation humaine.
5. Après accord humain explicite, l’agent chargé du preview (04-A) doit documenter les valeurs exactes et les références approuvées dans un nouveau fichier `docs/UXUI_DESIGN_SYSTEM.md`, selon la structure de la section 7, avec chemin des fichiers de tokens ou composants. Ne pas inventer les états non examinés : les marquer À CONFIRMER.
6. Condition de fin de conception : `docs/UXUI_DESIGN_SYSTEM.md` créé ou actualisé (sans écraser les décisions existantes) et renseigné pour le périmètre approuvé, preuve d’accord et limites consignées. Claude Code lit cette référence avant de construire le vrai frontend dans la stack validée, sans reconstruire inutilement le preview. Réutiliser les tokens ; les styles en code doivent rester cohérents avec le document. Privilégier les composants existants et les fonctionnalités natives ; ne pas ajouter de bibliothèque UI ou d’animation pour un simple effet esthétique. Respecter la stack validée et faire arbitrer toute nouvelle dépendance non prévue.

### C. Contrôle et reprise entre agents

- À chaque jalon, avant une interruption prévisible ou une passation, enregistrer les décisions, leur statut, les fichiers concernés et la prochaine action dans les traces de travail du preview avant validation, puis dans `docs/UXUI_DESIGN_SYSTEM.md` dès sa création. Ne pas attendre la validation finale pour conserver les choix proposés. Ne pas créer le fichier de design system final avant l’accord humain. Si l’interruption est imprévue, le prochain agent reprend depuis les dernières traces disponibles et signale les lacunes.

- Phase 05 : contrôler concordance entre décisions produit, preview, DESIGN.md, UXUI_DESIGN_SYSTEM.md et frontend réel ; GO / GO AVEC RÉSERVES / NO GO selon le workflow.
- Phase 06 : conserver les deux documents et les preuves dans le dépôt ; vérifier la règle de lecture dans AGENTS.md.
- Phases 07–08 : lire les décisions existantes avant intervention ; ne pas réinventer le design lors d'un changement d'agent. Documenter les évolutions approuvées avec le code.
- Phase 09 : réutiliser les preuves valides et rejouer les contrôles critiques concernés ; appliquer également FRONTEND.md, TESTING.md et PRE-DEPLOIEMENT.md selon le workflow.

## 6. Checklist d'audit visuel et UX

Statuts de contrôle : OK = contrôle effectué et réussi ; ÉCHEC = contrôle effectué et non satisfait ; NON VÉRIFIÉ = preuve insuffisante ou contrôle non effectué ; NON APPLICABLE = hors périmètre, avec justification. Un contrôle non effectué n'est jamais déclaré OK. Les défauts critiques et divergences non approuvées bloquent la validation correspondante.

- [ ] Direction artistique identifiable, adaptée au produit et cohérente avec les références.
- [ ] Hiérarchie claire : contenu prioritaire et action principale identifiables.
- [ ] Typographie lisible, échelle et espacements cohérents ; alignements vérifiés.
- [ ] Palette, contrastes et tokens vérifiés ; aucune couleur arbitraire.
- [ ] Interdictions respectées ou dérogations approuvées documentées ; exigences de qualité contrôlées et exceptions locales justifiées ; liberté créative cohérente avec la direction validée.
- [ ] Composants, icônes, rayons, bordures et ombres cohérents.
- [ ] Aucun texte de remplissage, badge redondant ou conteneur superflu.
- [ ] Navigation et parcours critiques testés selon les rôles et critères validés.
- [ ] Formulaires et microtextes : labels, erreurs, aide, actions, états vides et confirmations pertinents, ton cohérent.
- [ ] États vides, chargement, erreur, succès et désactivation adaptés aux fonctionnalités réelles.
- [ ] Rendu observé à des tailles représentatives mobile, tablette et desktop (par exemple 375, 768 et 1440 px) ; vérifier aussi le reflow à 320 CSS px lorsque applicable, sans débordement injustifié.
- [ ] Navigation clavier, ordre et visibilité du focus (aucun composant focalisé entièrement masqué, notamment par un en-tête fixe ou un bandeau cookies), noms accessibles, alternatives textuelles, contrastes et tailles de cibles vérifiés ; respecter WCAG 2.2 AA, notamment 24 × 24 CSS px pour les cibles concernées sous réserve des exceptions.
- [ ] Zoom, contenu long et textes localisés contrôlés lorsque pertinents.
- [ ] Animations utiles, non intrusives et respect de prefers-reduced-motion.
- [ ] Lois de Fitts et de Hick : action principale facilement accessible, cibles adaptées, menus centrés sur les fonctions essentielles.
- [ ] Seuil de Doherty : feedback perceptible en moins de 400 ms visé et contrôlé sur les interactions représentatives ; progression visible en cas de traitement long.
- [ ] Micro-interactions pertinentes vérifiées : feedback des boutons, agrandissement des cartes, transition des icônes, fin de liste, révélation des images et arrière-plan des modales ; effets écartés justifiés lorsque applicables.
- [ ] Pas de fausse confirmation, d'état métier fictif présenté comme réel ni de contrôle trompeur.
- [ ] Autocritique : identifier et corriger les signes d'une UI générique avant présentation.
- [ ] Comparaison visuelle avec le preview et le design system approuvés ; aucun changement non autorisé.
- [ ] Preuves conservées : écran, viewport, méthode, résultat, limites, date et commit si disponible.
- [ ] Validation humaine explicite obtenue pour les éléments concernés.

Un build réussi, une capture unique ou un score automatique ne prouvent pas à eux seuls la qualité UX ni la conformité d'accessibilité. Ne pas prétendre avoir testé un navigateur, des utilisateurs ou un outil indisponible.

---

## 7. Structure obligatoire du fichier UXUI_DESIGN_SYSTEM.md

Cette section est un schéma de sortie, pas une zone à remplir. Apres validation du design par Pierre et avant implementation, Codex crée `docs/UXUI_DESIGN_SYSTEM.md` (ou actualise le fichier existant sans perdre son historique). Aucun second modèle dans la boîte à outils. Ne jamais renseigner les décisions du projet dans DESIGN.md.

Statuts : PROPOSÉ = examiné mais non approuvé ; VALIDÉ = accord humain explicite et vérifiable ; À CONFIRMER = non examiné ou information insuffisante ; NON APPLICABLE = hors périmètre, justifié.

Le fichier généré contient les rubriques suivantes, avec les valeurs réelles et les statuts pertinents :

| Rubrique | Contenu attendu |
|---|---|
| Métadonnées et direction artistique | Projet, version, statut, cible, intention, tonalité, densité, UX Writing (libellés, erreurs, confirmations, états vides, aide), preview et version/commit, écrans E-xxx approuvés et non approuvés, chemins des tokens/composants. |
| Références visuelles | URL ou chemin, écran, principe retenu, justification, statut. |
| Couleurs | Token, valeur exacte, rôle, statut ; fonds, surfaces, textes, actions, bordures, focus, succès, avertissement, erreur ; thèmes existants et couples de contraste. |
| Typographies | Rôle, famille et fallback, taille, poids, hauteur de ligne, statut. |
| Espacements, grille et dimensions | Échelle de tokens, marges, gouttières, largeur maximale, densité, composition, dimensions des contrôles et cibles tactiles. |
| Rayons, bordures et ombres | Échelle et usages, coins concentriques, couleurs/épaisseurs de bordure, niveaux d’élévation. |
| Iconographie et assets | Bibliothèque/version si connue, tailles, traits, alignement, chemins, droits et règles d’utilisation. |
| Composants et états | Composant, variantes, états, tokens/règles, fichier réel, statut ; seulement les composants pertinents. |
| Animations et interactions | Durées, courbes, transitions, micro-interactions retenues et variantes, effets écartés et motifs, mouvement réduit, clavier, tactile, focus ; critères de feedback et de performance perçue. |
| Responsive | Conditions ou tailles, composition, navigation, adaptation du contenu, statut. |
| Décisions et dérogations | Date/version, décision, motif, périmètre, preuve d’accord humain, statut. |
| Preuves, limites et reprise | Dernier audit, résultats, captures/liens/chemins, écarts, contrôles non vérifiés, prochaine action autorisée, arbitrages nécessaires. |

Documenter uniquement les choix réellement observés ou approuvés ; ne pas inventer de valeurs, composants ni preuves. Les détails déjà centralisés dans le code peuvent être référencés par leur chemin exact sans duplication inutile. La copie projet de DESIGN.md reste universelle et inchangée lors des évolutions visuelles.

---
Fin du modèle universel V1.3. Aucun choix visuel spécifique au projet n’est prévalidé.
