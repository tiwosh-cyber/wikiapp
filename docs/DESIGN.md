# WikiApp — accueil v0.1 proposé

Statut au 22 décembre 2026 · en attente de validation de Pierre.

L’[aperçu React](../design-preview/) met en œuvre l’accueil de l’option D et son parcours de recherche publique sur une seule page. Les choix fonctionnels de référence sont dans [START_HERE.md](START_HERE.md).

## Direction visuelle

Les trois écrans exacts ont été relus dans Refero MCP. Apple Help guide la composition. Apple Support et Newsroom guident respectivement l’en-tête et l’éphéméride.

| Référence | Application à WikiApp |
| --- | --- |
| [Apple Help](https://refero.design/pages/9ce4705e-3425-4ff1-89e4-afe12d703ae3) | Un axe central, un nom bien visible et le formulaire au-dessus du premier défilement sur mobile. |
| [Apple Support](https://refero.design/pages/6dd0cf82-3dc8-4855-b33d-77fd59dcb1ac) | Un en-tête fin sur la largeur du contenu, avec la marque, le thème et la connexion. |
| [Apple Newsroom](https://refero.design/pages/b3a2caf1-3b77-41f3-b731-0d48ef28e80f) | Une grille éditoriale avec images facultatives, texte hors image et date commune. |

Le monogramme W, le fond minéral, le bleu encre et les grandes années en Georgia définissent l’identité proposée pour WikiApp. Les valeurs et états réutilisables sont dans le [design system proposé](UXUI_DESIGN_SYSTEM.md).

## Aperçu local

Prérequis de la vérification · Node.js 26, npm et Google Chrome installé. Depuis WikiApp avec PowerShell :

```powershell
Set-Location design-preview
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

Ouvrir [WikiApp sur localhost](http://localhost:5173/). Dans un second terminal depuis `design-preview` :

```powershell
npm.cmd run build
npm.cmd run test:browser
```

Le test réécrit les quatre PNG de [preuve](../design-preview/evidence/). L’éphéméride dépend du jour local. Les captures montrent le 22 décembre 2026.

- Bureau 1440 × 900 · [clair](../design-preview/evidence/desktop-clair.png) et [sombre](../design-preview/evidence/desktop-sombre.png).
- Mobile 390 × 844 · [clair](../design-preview/evidence/mobile-clair.png) et [sombre](../design-preview/evidence/mobile-sombre.png).

## Périmètre et limites

La connexion présente une boîte d’information et conserve la recherche quand on la ferme. L’historique, les compteurs, les statistiques et les écrans de compte relèvent des phases suivantes.

Les suggestions, résultats et cartes utilisent les réponses publiques de Wikipédia en français sans intermédiaire. Les résultats présentent jusqu’à douze articles. Les captures sont prises sur Chromium avec des dimensions mobiles émulées. Le flux Wikifeeds est en dépréciation progressive et son adaptateur est isolé. En cas d’indisponibilité des cartes, la section disparaît. Les crédits mènent aux fiches des fichiers quand une miniature est affichée. [API REST MediaWiki](https://www.mediawiki.org/wiki/API:REST_API/Reference) · [Wikifeeds](https://www.mediawiki.org/wiki/Wikifeeds_API)
