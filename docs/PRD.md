# PRD — WikiApp

Passation du 22/12/2026. Source unique : décisions de Pierre du 21 et 22/12/2026 consignées dans [START_HERE.md](START_HERE.md) (cadrage et App Flow V2). Ce document les reformule en exigences vérifiables sans en ajouter. Parcours détaillés : [APP_FLOW.md](APP_FLOW.md). Vocabulaire : [GLOSSARY.md](GLOSSARY.md).

## Public et problème

- **Public** : personnes qui cherchent un article de Wikipédia en français, sur téléphone, tablette ou ordinateur. Elles utilisent WikiApp sans compte ou avec un compte personnel. Un administrateur suit l'usage global. *Le public n'est pas décrit plus précisément dans les décisions ; à confirmer (H-1).*
- **Problème** : trouver vite un article Wikipédia, le retrouver plus tard depuis n'importe quel appareil et découvrir l'éphéméride du jour. L'administrateur doit mesurer l'usage sans accéder aux historiques individuels.

## Résultat et indicateur

- **Résultat attendu** : recherche publique libre avec suggestions et résultats, éphéméride sur l'accueil, historique personnel synchronisé après connexion et tableau de bord administrateur.
- **Indicateurs disponibles** : ceux du tableau de bord (volume par jour, évolution, part des recherches sans résultat, ventilation connecté/anonyme, Top 10 des mots-clés et des articles cliqués). *Aucune cible chiffrée n'a été décidée (H-2).*

## Exigences

Statut de chaque exigence : **prévu** (aucune implémentée côté serveur). La recherche publique et l'éphéméride existent déjà dans `design-preview/` (aperçu, connexion simulée).

| ID | Exigence | Parcours | Critère vérifiable |
|---|---|---|---|
| R-SRCH-01 | La saisie affiche des suggestions. Un clic sur une suggestion ouvre directement l'article. | F1 | Après une courte pause de saisie, une liste de suggestions apparaît. Un clic ouvre `fr.wikipedia.org/wiki/…` dans un nouvel onglet. |
| R-SRCH-02 | Entrée ou Rechercher affiche la liste des résultats : titre, extrait, miniature si disponible. Un clic ouvre l'article. | F1 | Les résultats remplacent les cartes du jour sur la même page. Chaque lien ouvre l'article dans un nouvel onglet. |
| R-SRCH-03 | Un indicateur de chargement apparaît pendant la recherche. | F1 | Il est visible pendant la requête et disparaît à la réponse. |
| R-SRCH-04 | Un résultat sans image reste lisible et fonctionnel. | F1 | Titre, extrait et lien sont présents sans miniature. |
| R-SRCH-05 | Une recherche sans résultat invite à modifier les mots-clés. | F1 | Un message s'affiche et la saisie est conservée. |
| R-SRCH-06 | En cas d'échec de la requête, l'utilisateur peut réessayer sans perdre sa saisie. | F1 | Un message d'erreur et une action Réessayer apparaissent, et la saisie est intacte. |
| R-SRCH-07 | Si les suggestions sont indisponibles, la recherche manuelle reste accessible. | F1 | En cas d'échec des suggestions, Entrée et Rechercher fonctionnent. |
| R-SRCH-08 | Effacer la recherche restaure l'accueil. | F1 | Une fois le champ vidé, les cartes du jour reviennent. |
| R-OTD-01 | « Ce jour dans l'histoire » : jusqu'à trois cartes en français pour la date locale, avec année, texte court, lien vers l'article et image d'archive si elle existe. | F2 | Au plus 3 cartes à la date du jour de l'appareil, lisibles sans image, liens ouverts dans un nouvel onglet. |
| R-OTD-02 | Si la rubrique est indisponible, elle est masquée sans bloquer la recherche. | F2 | En cas d'échec du flux, la section est absente et la recherche fonctionne. |
| R-UI-01 | Le mode sombre conserve les résultats et le texte reste lisible. | F1, F2 | Changer de thème ne vide pas les résultats, et les contrastes sont conformes. |
| R-UI-02 | L'interface est responsive. | Tous | Les parcours fonctionnent sur mobile, tablette et ordinateur. |
| R-AUTH-01 | Inscription et connexion par e-mail et mot de passe, ou via Google. | F3 | Les deux méthodes créent un compte et ouvrent une session. |
| R-AUTH-02 | La recherche en cours est retrouvée après connexion. En cas d'annulation ou d'échec, la recherche publique reste accessible. | F3 | La saisie et les résultats sont identiques avant et après connexion. Après une annulation, l'accueil reste utilisable. |
| R-AUTH-03 | Réinitialisation du mot de passe par e-mail. | F4 | Un lien reçu par e-mail permet de définir un nouveau mot de passe. |
| R-AUTH-04 | Une adresse déjà associée à un compte déclenche une association explicite : reconnexion avec la méthode d'origine, puis confirmation de la seconde. En cas d'annulation, le compte reste inchangé. | F5 | Aucune liaison n'a lieu sans confirmation. Une fois associées, les deux méthodes ouvrent le même historique. |
| R-AUTH-05 | L'utilisateur connecté accède à son espace personnel, à son historique et à la déconnexion. | F6 | Les trois accès sont visibles une fois connecté. |
| R-HIST-01 | Seules les recherches soumises (Entrée ou Rechercher) sont enregistrées dans l'historique d'un utilisateur connecté, sans les frappes intermédiaires. | F1, F6 | La frappe seule n'enregistre rien et une soumission crée une entrée. |
| R-HIST-02 | L'historique est synchronisé entre appareils et retrouvé après reconnexion. | F6 | Une entrée créée sur un appareil apparaît sur un autre avec le même compte. |
| R-HIST-03 | Relancer une recherche, effacer une entrée, effacer tout l'historique. | F6 | Chaque action produit l'effet attendu et persiste après rechargement. |
| R-HIST-04 | Après déconnexion, l'historique disparaît de l'écran. Un autre compte ne peut pas le consulter. | F6 | Rien n'est affiché après déconnexion, et l'accès inter-comptes est refusé côté serveur. |
| R-STAT-01 | Toutes les recherches sont comptabilisées à la validation par Entrée ou Rechercher. Pour un visiteur déconnecté : compteurs anonymes seulement, sans historique ni rattachement ultérieur à un compte. | F1, F7 | Une soumission compte +1, la frappe 0. Aucun identifiant de visiteur n'est conservé. |
| R-STAT-02 | Les clics vers Wikipédia sont comptés séparément selon leur source : résultats, suggestions, cartes du jour. Un clic direct sur une suggestion ne compte pas comme une recherche soumise. | F1, F2, F7 | Un clic sur une suggestion ajoute +1 aux clics « suggestion » et 0 aux recherches. |
| R-ADM-01 | Tableau de bord : volume par jour, évolution, proportion de recherches sans résultat, ventilation par statut de connexion. Aucun historique individuel. | F7 | Les chiffres correspondent aux requêtes de référence, sans donnée individuelle dans la réponse. |
| R-ADM-02 | Deux Top 10 : mots-clés recherchés et articles les plus cliqués depuis WikiApp. Les termes sensibles et rares sont exclus des classements. | F7 | Un terme sensible ou sous le seuil est absent du Top 10 et reste compté dans les volumes. |
| R-ADM-03 | Un compte ordinaire n'accède ni au tableau de bord ni aux données administratives. | F7 | Refus côté serveur, sans donnée dans la réponse. |

## Exclusions et hypothèses ouvertes

**Hors première version** (décision de Pierre) : favoris, recherche multilingue, prévisualisation des articles, bouton aléatoire, graphe interactif.

**Hypothèses et points non tranchés** (aucun n'est inventé ici ; arbitrages suivis dans [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) §4) :
- H-1 : public cible non détaillé.
- H-2 : aucun objectif chiffré.
- H-3 : les règles de comptage figurent sous l'intitulé « Règles proposées » dans la section du cadrage validé. Elles sont reprises ici comme exigences ; Pierre doit confirmer qu'elles sont validées.
- A1 : association explicite (R-AUTH-04) peut-être impossible avec Neon Managed Auth. Arbitrage bloquant pour l'authentification.
- Q1 : durée de conservation. Q2 : définition des termes « sensibles » et « rares ». Q3 : « Réessayer » ou une relance depuis l'historique comptent-ils comme recherche ? Q4 : confidentialité et mentions légales. Q5 : suppression de compte. Q6 : dénominateur de la part « sans résultat » quand Wikipédia échoue. Q7 : nombre d'entrées affichées dans l'historique.
- Désignation de l'administrateur : un seul compte ou plusieurs, et procédure d'attribution, non décrites dans les décisions.
