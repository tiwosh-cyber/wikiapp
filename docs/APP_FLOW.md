# APP_FLOW — WikiApp

> Flux validé par Pierre le 21/12/2026 (App Flow V2 et cadrage), consigné dans [START_HERE.md](START_HERE.md). Ce document le met en forme sans le modifier. Claude Code l'implémente ; Codex vérifie les parcours dans les lots. Exigences : [PRD.md](PRD.md).
> Le 22/12/2026, Dot a comparé ce document à la fiche Notion : les sept parcours sont conformes. Les comptages Q3, Q6 et Q8 restent des propositions, appliquées seulement comme hypothèses DEV réversibles.

## Écrans

| ID | Écran | Accès | État au 22/12/2026 |
|---|---|---|---|
| E1 | Accueil : en-tête (marque, thème, Connexion), recherche, « Ce jour dans l'histoire » | Tous | Implémenté dans `design-preview/` |
| E1-R | Accueil, état résultats : les résultats remplacent les cartes sur la même page | Tous | Implémenté dans `design-preview/` |
| E2 | Dialogue de connexion : choix de méthode, inscription, connexion, mot de passe oublié, association | Visiteur | Simulé (message « non disponible dans cet aperçu ») |
| E3 | Espace personnel : historique, relance, suppression, déconnexion | Utilisateur connecté | Prévu, sans maquette |
| E4 | Tableau de bord administrateur : statistiques globales et deux Top 10 | Administrateur | Prévu, sans maquette |

Une seule page pour la recherche publique. Tous les articles s'ouvrent dans un nouvel onglet. E3 et E4 n'ont pas de maquette : ils réutilisent le design system de l'accueil ([UXUI_DESIGN_SYSTEM.md](UXUI_DESIGN_SYSTEM.md)).

## F1 — Rechercher un article

- **Acteur** : tout visiteur, connecté ou non.
- **Préconditions et déclencheur** : E1 ouvert ; saisie dans « Rechercher sur Wikipédia ».
- **Étapes et écrans**
  1. La saisie affiche des suggestions (E1). Un clic sur une suggestion ouvre directement l'article. Cela compte un clic « suggestion », pas une recherche, et n'ajoute rien à l'historique.
  2. Entrée ou Rechercher soumet la requête. Un indicateur de chargement s'affiche. La recherche est comptée (anonyme ou connectée) et ajoutée à l'historique si l'utilisateur est connecté.
  3. Les résultats (titre, extrait, miniature si disponible) remplacent les cartes du jour (E1-R).
  4. Un clic sur un résultat ouvre l'article et compte un clic « résultat ».
  5. Effacer la recherche restaure l'accueil (E1).
- **Résultat, erreurs, refus et reprise**
  - Aucun résultat : un message invite à modifier les mots-clés, la saisie est conservée.
  - Échec de la requête : message et Réessayer, la saisie est conservée.
  - Suggestions indisponibles : la recherche manuelle reste accessible.
  - Le changement de thème conserve les résultats.
- **Exigences liées** : R-SRCH-01 à 08, R-UI-01, R-UI-02, R-HIST-01, R-STAT-01, R-STAT-02.

## F2 — Consulter « Ce jour dans l'histoire »

- **Acteur** : tout visiteur.
- **Préconditions et déclencheur** : ouverture de E1 sans recherche active.
- **Étapes et écrans** : sous la recherche, une date commune (date locale) et jusqu'à trois cartes en français : année bien visible, texte court, lien, image d'archive si elle existe. Un clic ouvre l'article et compte un clic « carte du jour ».
- **Résultat, erreurs, refus et reprise** : rubrique indisponible, la section est masquée sans bloquer la recherche ; image absente ou en échec, la carte reste lisible. Une recherche remplace les cartes, effacer les restaure.
- **Exigences liées** : R-OTD-01, R-OTD-02, R-STAT-02.

## F3 — S'inscrire ou se connecter

- **Acteur** : visiteur.
- **Préconditions et déclencheur** : bouton Connexion de l'en-tête (E1), recherche en cours ou non.
- **Étapes et écrans** : E2 s'ouvre ; choix entre e-mail et mot de passe (inscription ou connexion) et Google. Après succès, retour à E1 avec la recherche en cours retrouvée. Les accès à l'espace personnel et à la déconnexion apparaissent, plus le tableau de bord pour un administrateur.
- **Résultat, erreurs, refus et reprise** : annulation ou échec, la recherche publique reste accessible et intacte. Adresse déjà utilisée, voir F5.
- **Exigences liées** : R-AUTH-01, R-AUTH-02, R-AUTH-05.

## F4 — Réinitialiser le mot de passe

- **Acteur** : visiteur avec un compte e-mail.
- **Préconditions et déclencheur** : « mot de passe oublié » dans E2.
- **Étapes et écrans** : saisie de l'adresse, e-mail de réinitialisation, définition d'un nouveau mot de passe, connexion.
- **Résultat, erreurs, refus et reprise** : en cas d'échec ou d'abandon, la recherche publique reste accessible. *Le message affiché pour une adresse inconnue n'est pas décidé.*
- **Exigences liées** : R-AUTH-03.

## F5 — Associer une seconde méthode de connexion

- **Acteur** : visiteur dont l'adresse correspond déjà à un compte.
- **Préconditions et déclencheur** : inscription ou connexion (E2) avec une méthode différente de celle d'origine, pour la même adresse.
- **Étapes et écrans** : WikiApp propose de se reconnecter avec la méthode d'origine, puis de confirmer l'association de la seconde. Une fois associées, les deux méthodes donnent accès au même historique.
- **Résultat, erreurs, refus et reprise** : annulation, le compte reste inchangé. **Arbitrage A1 ouvert** : Neon Managed Auth ne documente pas la désactivation de la liaison automatique ; voir [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) §4.
- **Exigences liées** : R-AUTH-04.

## F6 — Gérer son historique

- **Acteur** : utilisateur connecté.
- **Préconditions et déclencheur** : session ouverte ; accès à l'espace personnel (E3).
- **Étapes et écrans** : E3 liste les recherches soumises, synchronisées entre appareils. Relancer une entrée exécute la recherche sur E1-R. Effacer une entrée ou tout l'historique. Déconnexion.
- **Résultat, erreurs, refus et reprise** : après déconnexion, l'historique disparaît de l'écran. Un autre compte ne peut pas le consulter (refus côté serveur). *Le comptage d'une relance comme recherche n'est pas décidé (Q3).*
- **Exigences liées** : R-AUTH-05, R-HIST-01 à 04.

## F7 — Consulter les statistiques

- **Acteur** : administrateur.
- **Préconditions et déclencheur** : session ouverte avec le rôle administrateur, attribué côté serveur ; accès au tableau de bord (E4).
- **Étapes et écrans** : E4 affiche le volume par jour, l'évolution, la proportion de recherches sans résultat, la ventilation connecté/anonyme, le Top 10 des mots-clés (sans termes sensibles ni rares) et le Top 10 des articles cliqués. Aucun historique individuel.
- **Résultat, erreurs, refus et reprise** : un compte ordinaire ou un visiteur n'accède ni à l'écran ni aux données (refus côté serveur).
- **Exigences liées** : R-STAT-01, R-STAT-02, R-ADM-01 à 03.
