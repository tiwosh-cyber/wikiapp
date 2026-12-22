// Pages légales (lot 4). Brouillon : tout champ marqué « À compléter » attend une décision humaine (PRE-DEPLOIEMENT.md).
// Aucune information inventée ; ce texte doit être relu et validé par Pierre avant toute ouverture publique.

const Todo = ({ children }: { children: string }) => <mark className="todo">À compléter : {children}</mark>

export function Privacy() {
  return <article className="shell legal" aria-labelledby="legal-title">
    <h1 id="legal-title">Confidentialité</h1>
    <p className="legal-draft" role="note">Document provisoire, non validé : il ne vaut pas engagement tant que les mentions « À compléter » subsistent.</p>

    <section aria-labelledby="who">
      <h2 id="who">Responsable du traitement</h2>
      <p><Todo>nom ou raison sociale du responsable</Todo> · <Todo>adresse e-mail de contact pour exercer vos droits</Todo></p>
    </section>

    <section aria-labelledby="public">
      <h2 id="public">Recherche sans compte</h2>
      <p>La recherche interroge directement Wikipédia depuis votre navigateur : Wikipédia (Wikimedia Foundation) reçoit votre requête selon sa propre politique de confidentialité.</p>
      <p>WikiApp compte chaque recherche validée de façon anonyme : volume par jour, part sans résultat, termes et articles cliqués agrégés. Ces compteurs ne contiennent ni adresse IP, ni identifiant de visiteur, ni identifiant de compte, ni les lettres tapées avant validation. Les termes qui ressemblent à une adresse e-mail ou à un numéro sont exclus des compteurs détaillés. Un identifiant aléatoire par événement, sans lien avec vous, est conservé un jour pour éviter les doublons.</p>
    </section>

    <section aria-labelledby="account">
      <h2 id="account">Avec un compte</h2>
      <p>Données traitées : adresse e-mail et mot de passe (gérés par le service d'authentification Neon Auth, jamais stockés par WikiApp), et votre historique de recherches validées. Vous pouvez effacer une entrée ou tout l'historique depuis « Mon espace ».</p>
      <p>Connexion avec Google : <Todo>non disponible à ce jour ; à décrire si elle est activée</Todo></p>
    </section>

    <section aria-labelledby="retention">
      <h2 id="retention">Durées de conservation</h2>
      <ul>
        <li>Identifiant d'événement anti-doublon : 1 jour.</li>
        <li>Historique de recherches : <Todo>durée de conservation (décision Q1)</Todo></li>
        <li>Compteurs agrégés : <Todo>durée de conservation (décision Q1)</Todo></li>
        <li>Compte : <Todo>durée et modalités de suppression du compte (décision Q5)</Todo></li>
      </ul>
    </section>

    <section aria-labelledby="basis">
      <h2 id="basis">Base légale et droits</h2>
      <p><Todo>base légale de chaque traitement, validée par le responsable</Todo></p>
      <p>Vous disposez des droits d'accès, de rectification, d'effacement, d'opposition et de limitation, et du droit d'introduire une réclamation auprès de la CNIL (cnil.fr). Pour les exercer : <Todo>contact</Todo></p>
    </section>

    <section aria-labelledby="processors">
      <h2 id="processors">Prestataires et stockage</h2>
      <p>Hébergement de l'application : Vercel. Base de données et authentification : Neon. <Todo>régions d'hébergement retenues et garanties en cas de transfert hors Union européenne</Todo></p>
      <p>Stockage local : seul votre choix de thème clair ou sombre est enregistré dans votre navigateur. Le service d'authentification peut déposer ses propres éléments de session lorsque vous êtes connecté : <Todo>liste vérifiée des cookies ou stockages de Neon Auth</Todo></p>
    </section>
  </article>
}

export function Notice() {
  return <article className="shell legal" aria-labelledby="legal-title">
    <h1 id="legal-title">Mentions légales</h1>
    <p className="legal-draft" role="note">Document provisoire, non validé : il ne vaut pas engagement tant que les mentions « À compléter » subsistent.</p>
    <section aria-labelledby="editor">
      <h2 id="editor">Éditeur</h2>
      <p><Todo>nom ou raison sociale, statut, adresse, e-mail ou téléphone de contact</Todo></p>
      <p>Directeur de la publication : <Todo>nom</Todo></p>
    </section>
    <section aria-labelledby="host">
      <h2 id="host">Hébergeur</h2>
      <p>Vercel Inc. <Todo>adresse et téléphone de l'hébergeur, vérifiés sur le contrat</Todo></p>
    </section>
    <section aria-labelledby="content">
      <h2 id="content">Contenus</h2>
      <p>Les textes et images affichés proviennent de <a href="https://fr.wikipedia.org/" target="_blank" rel="noreferrer">Wikipédia</a> et de Wikimedia Commons, sous licence <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noreferrer">CC BY-SA</a> ou selon la licence indiquée pour chaque média. WikiApp n'est pas affilié à la Wikimedia Foundation.</p>
    </section>
  </article>
}
