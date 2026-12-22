import { useEffect, useRef, useState } from 'react'
import { call } from './api'
import type { HistoryItem } from './api'
import type { User } from './auth'

type State = { kind: 'loading' | 'error' } | { kind: 'ready'; items: HistoryItem[] }

const when = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

/** E3 — espace personnel. Les données viennent uniquement de l'API, qui filtre par l'identité du JWT vérifié. */
export function Account({ user, onRelaunch, onSignIn, onRetry, onSignOut }: {
  user: User | null | undefined | false; onRelaunch: (query: string) => void; onSignIn: () => void; onRetry: () => void; onSignOut: () => void
}) {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [failure, setFailure] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)

  async function load() {
    setState({ kind: 'loading' })
    try {
      setState({ kind: 'ready', items: await call<HistoryItem[]>('history') })
    } catch {
      setState({ kind: 'error' })
    }
  }

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    if (user) void load()
  }, [user])

  async function remove(path: string, keep: (item: HistoryItem) => boolean) {
    setFailure('')
    try {
      await call(path, 'DELETE')
      setState(current => current.kind === 'ready' ? { kind: 'ready', items: current.items.filter(keep) } : current)
    } catch (status) {
      // 404 : déjà effacée ailleurs (autre appareil) ; on resynchronise.
      if (status === 404) return void load()
      setFailure('L’effacement a échoué. Réessayez dans un instant.')
    }
  }

  if (!user) return <section className="shell account" aria-labelledby="account-title">
    <header className="section-head"><h2 id="account-title" ref={heading} tabIndex={-1}>Mon espace</h2></header>
    {user === undefined
      ? <p role="status" className="result-status"><span className="spinner" aria-hidden="true" /> Vérification de la session…</p>
      : user === false ? <>
        <p role="status" className="result-status">Session momentanément indisponible. Votre historique reste masqué ; la recherche Wikipédia fonctionne toujours.</p>
        <button type="button" className="primary retry" onClick={onRetry}>Vérifier à nouveau</button>
      </> : <>
        <p className="result-status">Connectez-vous pour retrouver votre historique de recherche.</p>
        <button type="button" className="primary retry" onClick={onSignIn}>Connexion</button>
      </>}
  </section>

  return <section className="shell account" aria-labelledby="account-title">
    <header className="section-head">
      <h2 id="account-title" ref={heading} tabIndex={-1}>Mon espace</h2>
      <span className="who">{user.email}</span>
    </header>
    <div className="account-head">
      <h3>Historique</h3>
      <div className="commands">
        {state.kind === 'ready' && state.items.length > 0 && <button type="button" className="sign-in" onClick={() => {
          if (confirm('Effacer tout votre historique ? Cette action est définitive.')) void remove('history', () => false)
        }}>Tout effacer</button>}
        <button type="button" className="sign-in" onClick={onSignOut}>Se déconnecter</button>
      </div>
    </div>
    <p role="status" className={state.kind === 'ready' && state.items.length ? 'sr-only' : 'result-status'}>
      {state.kind === 'loading' && <><span className="spinner" aria-hidden="true" /> Chargement de l’historique…</>}
      {state.kind === 'error' && 'Historique momentanément indisponible.'}
      {state.kind === 'ready' && (state.items.length ? `${state.items.length} recherches.` : 'Aucune recherche enregistrée pour le moment.')}
    </p>
    {state.kind === 'error' && <button type="button" className="sign-in retry" onClick={() => void load()}>Réessayer</button>}
    <p role="alert" className="form-error">{failure}</p>
    {state.kind === 'ready' && state.items.length > 0 && <ul className="results history">
      {state.items.map(item => <li key={item.id}>
        <div>
          <h4><button type="button" className="link" onClick={() => onRelaunch(item.query)} aria-label={`Relancer la recherche « ${item.query} »`}>{item.query}</button></h4>
          <time dateTime={item.createdAt}>{when.format(new Date(item.createdAt))}</time>
        </div>
        <button type="button" className="sign-in" onClick={() => void remove(`history/${item.id}`, other => other.id !== item.id)}
          aria-label={`Effacer « ${item.query} » de l’historique`}>Effacer</button>
      </li>)}
    </ul>}
  </section>
}
