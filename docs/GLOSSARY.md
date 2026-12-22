# GLOSSARY — WikiApp

Termes métier issus des décisions de Pierre du 21 et 22/12/2026 ([START_HERE.md](START_HERE.md)). Un terme marqué *non confirmé* attend un arbitrage. À tenir à jour quand le vocabulaire évolue.

| Terme | Définition métier confirmée | Exemple / contre-exemple | Variantes à éviter |
|---|---|---|---|
| Recherche soumise | Requête validée par Entrée ou le bouton Rechercher. Seule unité comptée comme recherche et enregistrée dans l'historique. | Taper « Mercure » puis Entrée. / Taper sans valider ; cliquer une suggestion. | « requête » pour une simple frappe |
| Suggestion | Titre d'article proposé pendant la saisie ; un clic ouvre directement l'article. | Liste sous le champ après « Mercu ». / Liste des résultats. | autocomplétion, « résultat » |
| Résultat | Article listé après une recherche soumise : titre, extrait, miniature si disponible. | Les résultats remplacent les cartes du jour. / Une suggestion. | — |
| Article | Page de Wikipédia en français, toujours ouverte sur Wikipédia dans un nouvel onglet. | `fr.wikipedia.org/wiki/Mercure`. / Un aperçu dans WikiApp (hors MVP). | fiche, page WikiApp |
| Ce jour dans l'histoire | Rubrique de l'accueil : jusqu'à trois cartes pour la date locale. | — | éphéméride (accepté dans les documents techniques) |
| Carte du jour | Élément de la rubrique : année, texte court, lien, image d'archive facultative. | Une carte avec l'année en grand et son lien. / Un résultat de recherche. | — |
| Visiteur | Personne non connectée. Ses recherches alimentent seulement des compteurs anonymes. | — | utilisateur anonyme suivi, visiteur identifié |
| Utilisateur connecté | Personne avec une session ouverte (e-mail et mot de passe ou Google). | — | membre, abonné |
| Administrateur | Compte qui accède en plus au tableau de bord. Rôle attribué côté serveur. *Procédure d'attribution non confirmée.* | — | admin client, super-utilisateur |
| Méthode de connexion | E-mail et mot de passe, ou Google. | — | fournisseur (terme technique) |
| Association de méthodes | Rattachement explicite et confirmé d'une seconde méthode au compte existant de même adresse. | Reconnexion par mot de passe puis confirmation de Google. / Liaison automatique sans confirmation. | fusion de comptes |
| Espace personnel | Écran de l'utilisateur connecté : historique et déconnexion. | — | profil, compte (pour l'écran) |
| Historique | Liste des recherches soumises d'un utilisateur connecté, synchronisée entre appareils, visible de lui seul. | — | journal, logs |
| Entrée d'historique | Une recherche soumise de l'historique ; peut être relancée ou effacée. | — | — |
| Compteur anonyme | Agrégat de recherches ou de clics sans historique individuel ni identifiant de visiteur, jamais rattaché ensuite à un compte. | +1 recherche déconnectée le 22/12. / Liste des requêtes d'un visiteur. | suivi anonyme, tracking |
| Statut de connexion | Ventilation des statistiques : connecté ou déconnecté. | — | — |
| Clic vers Wikipédia | Ouverture d'un article depuis WikiApp, comptée par source : résultat, suggestion ou carte du jour. | — | clic sortant (accepté) |
| Recherche sans résultat | Recherche soumise dont la réponse ne contient aucun article. *Traitement des échecs Wikipédia non confirmé (Q6).* | — | recherche en erreur |
| Recherche en échec | Recherche soumise dont l'appel à Wikipédia a échoué. Comptée comme recherche, distincte d'une recherche sans résultat (hypothèse DEV Q6, voir [DATA.md](DATA.md)). | Wikipédia répond 503. / Réponse vide. | — |
| Événement | Envoi d'une recherche soumise ou d'un clic à l'API, avec un identifiant aléatoire qui empêche de le compter deux fois. Sans lien avec une personne. | — | identifiant visiteur |
| Tableau de bord administrateur | Écran des statistiques globales et des deux Top 10, sans historique individuel. | — | back-office |
| Top 10 des mots-clés | Classement des termes les plus recherchés, hors termes sensibles et rares. | — | — |
| Top 10 des articles cliqués | Classement des articles les plus ouverts depuis WikiApp, toutes sources confondues. *Agrégation par source non confirmée.* | — | — |
| Terme sensible / terme rare | Terme exclu des classements. *Définition et seuil non confirmés (Q2).* | — | — |
| Réponse aboutie | Recherche soumise dont Wikipédia a répondu (0 résultat compris). Dénominateur de la part « sans résultat », rattachée au jour UTC de la soumission (lot 3, voir [DATA.md](DATA.md)). | Recherche sans résultat. / Recherche en échec. | — |
| Recherche en attente | Recherche soumise dont le résultat n'est jamais arrivé (page fermée avant la réponse). Comptée dans le volume, ni sans résultat ni en échec. | — | — |
