# WikiApp — design system proposé

Proposition v0.1 pour l’accueil. Validation de Pierre en attente. Les couleurs et styles sont appliqués dans [style.css](../design-preview/src/style.css).

| Rôle | Clair | Sombre |
| --- | --- | --- |
| Fond de page | `#f5f4ef` | `#15191e` |
| Surfaces de lecture et contrôles | `#fffefa` | `#1d232a` |
| Texte principal | `#19212a` | `#f1f0eb` |
| Texte secondaire | `#545d68` | `#b2bcc8` |
| Séparateurs | `#dadad2` | `#363e47` |
| Accent et actions | `#244780` | `#a9c5ff` |
| Texte sur accent | `#ffffff` | `#14213a` |
| Anneau de focus | `#315db5` | `#a9c5ff` |

- **Typographie.** Police système pour l’interface et les titres, Georgia pour les années et le monogramme. Titre d’accueil de 58 à 104 px, titres de section de 23 à 35 px, texte de carte à 14 px.
- **Composition.** Largeur de lecture de 1 120 px. Recherche centrée jusqu’à 640 px. En-tête de 64 px sur ordinateur et 60 px sur mobile. Jusqu’à trois colonnes pour les cartes, une seule à 650 px et moins. Marges latérales de 18 px sur mobile.
- **Surfaces.** Rayon de 14 px pour les cartes, le champ et le dialogue, de 9 px pour les commandes. Une bordure suffit aux cartes. La liste flottante des suggestions et le dialogue utilisent une ombre.
- **Recherche.** La saisie ouvre les suggestions après une courte pause. Un clic sur une suggestion ouvre directement Wikipédia dans un nouvel onglet. Depuis le champ, Entrée ou le bouton Rechercher soumet la requête. Les flèches permettent de rejoindre les liens de suggestion, Entrée sur un lien l’ouvre, Échap ferme la liste. Effacer restaure l’accueil.
- **Résultats.** Ils occupent l’emplacement des cartes sur la même page. Le titre prend le focus à la soumission. Chargement, erreur et absence de résultats sont annoncés. Réessayer reprend la recherche depuis la saisie conservée. Images et extraits restent facultatifs.
- **Cartes du jour.** Une seule date au-dessus de la grille, jusqu’à trois entrées en français. Chaque carte donne l’année, un titre d’article, un texte et un lien externe. L’image disparaît si elle manque ou échoue. Le crédit est accessible depuis l’image affichée.
- **Thème et focus.** Le thème suit le système au premier accès. Le bouton mémorise le choix dans le navigateur. Les contrôles affichent un anneau de focus et l’indicateur de chargement respecte la réduction des animations.
- **Connexion.** Dialogue natif fermable par Échap ou Fermer. Il indique l’indisponibilité dans l’aperçu. Le navigateur restaure le focus sur le bouton Connexion.
