import { useState } from 'react'
import type { FormEvent, RefObject } from 'react'
import { auth, currentUser, GOOGLE_ENABLED } from './auth'
import type { User } from './auth'

type Mode = 'signin' | 'signup' | 'forgot' | 'reset'
type Failure = { code?: string; status?: number } | null | undefined

const titles: Record<Mode, string> = {
  signin: 'Connexion', signup: 'Créer un compte', forgot: 'Mot de passe oublié', reset: 'Nouveau mot de passe',
}

function message(error: Failure, mode: Mode) {
  const code = error?.code ?? ''
  // A1 : aucune association automatique. L'utilisateur se reconnecte avec sa méthode d'origine.
  if (code.startsWith('USER_ALREADY_EXISTS')) return 'Un compte existe déjà avec cette adresse. Connectez-vous avec votre méthode d’origine.'
  if (code === 'INVALID_EMAIL_OR_PASSWORD') return 'Adresse ou mot de passe incorrect.'
  if (code === 'EMAIL_NOT_VERIFIED') return 'Confirmez d’abord votre adresse avec le lien reçu par e-mail.'
  if (code.startsWith('PASSWORD_TOO')) return 'Le mot de passe doit contenir au moins 8 caractères.'
  if (mode === 'reset' && error?.status === 400) return 'Ce lien a expiré. Demandez un nouveau lien.'
  return 'La connexion a échoué. Réessayez dans un instant.'
}

/** Remplace le dialogue d'information de l'aperçu. Fermer ou échouer laisse la recherche publique intacte. */
export function AuthDialog({ dialog, resetToken, onSignedIn }: {
  dialog: RefObject<HTMLDialogElement | null>; resetToken: string | null; onSignedIn: (user: User) => void
}) {
  const [mode, setMode] = useState<Mode>(resetToken ? 'reset' : 'signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function switchTo(next: Mode) {
    setMode(next)
    setError('')
    setNotice('')
    setPassword('')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!auth) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'forgot') {
        const { error } = await auth.requestPasswordReset({ email, redirectTo: `${location.origin}/` })
        // Hypothèse F4 (message pour une adresse inconnue non décidé) : réponse neutre, sans révéler l'existence du compte.
        if (error && (error.status ?? 500) >= 500) setError(message(error, mode))
        else setNotice('Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé.')
        return
      }
      if (mode === 'reset') {
        const { error } = await auth.resetPassword({ newPassword: password, token: resetToken! })
        if (error) return setError(message(error, mode))
        history.replaceState(null, '', location.pathname)
        switchTo('signin')
        setNotice('Mot de passe modifié. Vous pouvez vous connecter.')
        return
      }
      const { error } = mode === 'signup'
        ? await auth.signUp.email({ email, password, name: name.trim() || email.split('@')[0] })
        : await auth.signIn.email({ email, password })
      if (error) return setError(message(error, mode))
      const user = await currentUser()
      if (!user) return setNotice('Compte créé. Confirmez votre adresse avec le lien reçu par e-mail, puis connectez-vous.')
      setPassword('')
      onSignedIn(user)
      dialog.current?.close()
    } catch {
      setError(message(null, mode))
    } finally {
      setBusy(false)
    }
  }

  return <dialog ref={dialog} aria-labelledby="dialog-title" className="auth">
    <h2 id="dialog-title">{titles[mode]}</h2>
    {!auth ? <p>La connexion n’est pas disponible pour le moment. Vous pouvez continuer à rechercher sur Wikipédia.</p> : <>
      {(mode === 'signin' || mode === 'signup') && <>
        <button type="button" className="sign-in wide" disabled={!GOOGLE_ENABLED} aria-describedby="google-note">Continuer avec Google</button>
        <p id="google-note" className="note">Connexion Google bientôt disponible.</p>
      </>}
      <form className="fields" onSubmit={submit}>
        {mode === 'signup' && <label>Nom (facultatif)<input value={name} onChange={e => setName(e.target.value)} autoComplete="name" maxLength={100} /></label>}
        {mode !== 'reset' && <label>Adresse e-mail<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" maxLength={254} /></label>}
        {mode !== 'forgot' && <label>{mode === 'reset' ? 'Nouveau mot de passe' : 'Mot de passe'}<input type="password" required minLength={8} maxLength={128} value={password} onChange={e => setPassword(e.target.value)}
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} /></label>}
        <p role="alert" className="form-error">{error}</p>
        <p role="status" className="note">{notice}</p>
        <button className="primary wide" disabled={busy}>{busy ? 'Patientez…' : {
          signin: 'Se connecter', signup: 'Créer le compte', forgot: 'Envoyer le lien', reset: 'Enregistrer',
        }[mode]}</button>
      </form>
      <p className="switch">
        {mode === 'signin' && <><button type="button" className="link" onClick={() => switchTo('signup')}>Créer un compte</button> · <button type="button" className="link" onClick={() => switchTo('forgot')}>Mot de passe oublié</button></>}
        {mode !== 'signin' && <button type="button" className="link" onClick={() => switchTo('signin')}>J’ai déjà un compte</button>}
      </p>
    </>}
    <form method="dialog"><button className={auth ? 'sign-in wide' : 'primary'}>Fermer</button></form>
  </dialog>
}
