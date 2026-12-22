# WikiApp — design system et accueil v0.1

**Statut : validé par Pierre** le 22/12/2026 à 03h22 (Paris), reprise validée après retouches sémantiques le 22/12/2026 à 07h36. Source : [fiche Notion](https://app.notion.com/p/43d282ff070c80aa886ee0939816530c). Preuves : [quatre captures](../design-preview/evidence/) (bureau 1440 × 900 et mobile 390 × 844, clair et sombre, données Wikipédia du 22/12/2026). Les couleurs et styles sont appliqués dans [style.css](../design-preview/src/style.css). Règles universelles : [DESIGN.md](DESIGN.md).

Toute évolution visuelle substantielle demande un nouvel accord de Pierre. E3 et E4 ([APP_FLOW.md](APP_FLOW.md)) réutiliseront ces tokens et composants.

## Tokens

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
- **Connexion.** Dialogue natif fermable par Échap ou Fermer. Il indique l’indisponibilité (remplacé au lot 2). Le navigateur restaure le focus sur le bouton Connexion.

## Accueil v0.1 (document historique, déplacé depuis DESIGN.md le 22/12/2026)

L’[aperçu React](../design-preview/) met en œuvre l’accueil de l’option D et son parcours de recherche publique sur une seule page. Les choix fonctionnels de référence sont dans [START_HERE.md](START_HERE.md), mis en forme dans [PRD.md](PRD.md) et [APP_FLOW.md](APP_FLOW.md).

### Direction visuelle

Les trois écrans exacts ont été relus dans Refero MCP. Apple Help guide la composition. Apple Support et Newsroom guident respectivement l’en-tête et l’éphéméride.

| Référence | Application à WikiApp |
| --- | --- |
| [Apple Help](https://refero.design/pages/9ce4705e-3425-4ff1-89e4-afe12d703ae3) | Un axe central, un nom bien visible et le formulaire au-dessus du premier défilement sur mobile. |
| [Apple Support](https://refero.design/pages/6dd0cf82-3dc8-4855-b33d-77fd59dcb1ac) | Un en-tête fin sur la largeur du contenu, avec la marque, le thème et la connexion. |
| [Apple Newsroom](https://refero.design/pages/b3a2caf1-3b77-41f3-b731-0d48ef28e80f) | Une grille éditoriale avec images facultatives, texte hors image et date commune. |

Le monogramme W, le fond minéral, le bleu encre et les grandes années en Georgia définissent l’identité de WikiApp.

### Aperçu local

Prérequis de la vérification · Node.js 26, npm et Google Chrome installé. Depuis WikiApp avec PowerShell :

```powershell
Set-Location design-preview
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

Ouvrir [WikiApp sur localhost](http://localhost:5173/). Dans un second terminal depuis `design-preview` :

```powershell
npm.cmd run build
npm.cmd run test:browser
```

Le test réécrit les quatre PNG de [preuve](../design-preview/evidence/) : ne pas le lancer sur l’aperçu historique sans copier le script ailleurs (voir [FRONTEND.md](FRONTEND.md)). L’éphéméride dépend du jour local. Les captures montrent le 22 décembre 2026.

- Bureau 1440 × 900 · [clair](../design-preview/evidence/desktop-clair.png) et [sombre](../design-preview/evidence/desktop-sombre.png).
- Mobile 390 × 844 · [clair](../design-preview/evidence/mobile-clair.png) et [sombre](../design-preview/evidence/mobile-sombre.png).

### Périmètre et limites de l’aperçu

La connexion présente une boîte d’information et conserve la recherche quand on la ferme. L’historique, les compteurs, les statistiques et les écrans de compte relèvent des lots suivants.

Les suggestions, résultats et cartes utilisent les réponses publiques de Wikipédia en français sans intermédiaire. Les résultats présentent jusqu’à douze articles. Les captures sont prises sur Chromium avec des dimensions mobiles émulées. Le flux Wikifeeds est en dépréciation progressive et son adaptateur est isolé. En cas d’indisponibilité des cartes, la section disparaît. Les crédits mènent aux fiches des fichiers quand une miniature est affichée. [API REST MediaWiki](https://www.mediawiki.org/wiki/API:REST_API/Reference) · [Wikifeeds](https://www.mediawiki.org/wiki/Wikifeeds_API)

### E4 — tableau de bord administrateur (lot 3, à valider par Pierre)

Sans maquette ; aucun nouveau token, aucune dépendance. Réutilise `section-head`, les surfaces et bordures des cartes, `result-status`, `sign-in` et les couleurs existantes (barres de volume en `--accent`), en clair et en sombre.

- Lien « Admin » dans l’en-tête, à gauche de « Mon espace », seulement si `GET /api/me` renvoie `isAdmin` pour le compte affiché. Sous 650 px, l’en-tête administrateur est resserré (icône de « Mon espace » masquée) ; les autres états de l’en-tête sont inchangés.
- Quatre chiffres (`dl`) : recherches, évolution vs période précédente, part sans résultat, connectés / anonymes ; notes de calcul (`ul`) ; deux Top 10 (`ol`) côte à côte, empilés sous 650 px ; volume par jour en `table` avec barre proportionnelle (masquée sous 650 px, défilement horizontal du seul tableau si nécessaire).
- Captures : `npm run test:admin` (1440/768/390, clair et sombre, dans `frontend/test-results/admin/`, non versionnées).
