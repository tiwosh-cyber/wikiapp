# WikiApp — passation frontend

## Entretien sémantique du 22 décembre 2026

Références : [aperçu](../design-preview/), [DESIGN.md](DESIGN.md), [design system](UXUI_DESIGN_SYSTEM.md) et [cadrage](START_HERE.md). Pierre demande de conserver le visuel existant. Design validé par Pierre le 22/12/2026 à 03h22 (Paris), reprise après ces retouches validée à 07h36 ([fiche Notion](https://app.notion.com/p/43d282ff070c80aa886ee0939816530c), [UXUI_DESIGN_SYSTEM.md](UXUI_DESIGN_SYSTEM.md)).

- HTML de l'accueil : 11 à 6 balises `div` dans `main.tsx`. En-têtes de section en `header`, médias avec `figure` et `figcaption`, état de recherche en `p` avec `role="status"`. Conteneur de contenu supprimé. Les six `div` servent à la mise en page.
- CSS : espacement inférieur transféré sur `main`, marge native de `figure` neutralisée. Les captures historiques restent disponibles dans `design-preview/evidence/`.
- `npm.cmd run build` : réussi (TypeScript et Vite).
- `verify.mjs` : réussi sur Chrome, 1440 × 900 et 390 × 844, clair et sombre, avec les recherches réelles Wikipédia, le clavier, les liens, le thème, les erreurs, le retour à l'accueil et le dialogue de connexion. Exécution d'une copie du script vers un dossier temporaire ignoré pour préserver les captures historiques.
- Comparaison avant/après de huit captures (accueil et résultats, deux dimensions, deux thèmes) : identiques pixel par pixel. Les réponses et images de référence sont contrôlées uniquement dans le test local, pour assurer une comparaison reproductible.
- Connexion simulée dans l'aperçu. Historique, statistiques et authentification réelle relèvent des phases suivantes. Les tests de conformité WCAG exhaustifs et les tests sur un téléphone physique restent à effectuer si nécessaires.
