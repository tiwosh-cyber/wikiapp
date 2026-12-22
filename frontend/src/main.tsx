import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent, MouseEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { call, countClick, countSearch } from './api'
import { Account } from './Account'
import { Admin } from './Admin'
import { auth, authToken, currentUser, forgetToken } from './auth'
import type { User } from './auth'
import { AuthDialog } from './AuthDialog'
import { Notice, Privacy } from './Legal'
import { mediaCredit, onThisDay, search } from './wikipedia'
import type { Article, HistoryEntry } from './wikipedia'
import './style.css'

const paths = {
  search: 'M20 20l-4.5-4.5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  moon: 'M20 15.4A8.5 8.5 0 0 1 8.6 4 8.5 8.5 0 1 0 20 15.4Z',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  person: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  arrow: 'M6 18 18 6 M8 6h10v10',
  x: 'M6 6l12 12M18 6 6 18',
}

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

type Session = User | null | undefined | false

type Results =
  | { kind: 'home' }
  | { kind: 'loading' | 'error'; query: string }
  | { kind: 'ready'; query: string; articles: Article[] }

function CardImage({ article }: { article: Article }) {
  const [failed, setFailed] = useState(false)
  if (!article.image || failed) return null
  return <figure className="media">
    <img src={article.image} alt="" onError={() => setFailed(true)} />
    <figcaption><a className="credit" href={mediaCredit(article.image)} target="_blank" rel="noreferrer" aria-label={`Crédit de l’image — ${article.title} (nouvel onglet)`}>Crédit image</a></figcaption>
  </figure>
}

function Cards({ entries, date }: { entries: HistoryEntry[]; date: Date }) {
  if (!entries.length) return null
  const label = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(date)
  return <section className="shell" aria-labelledby="history-title">
    <header className="section-head">
      <h2 id="history-title">Ce jour dans l’histoire</h2>
      <time dateTime={`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`}>{label}</time>
    </header>
    <div className="cards">
      {entries.map(entry => <article className="card" key={entry.text}>
        <CardImage article={entry} />
        <div className="card-body">
          <span className="year">{entry.year}</span>
          <h3><a href={entry.url} target="_blank" rel="noreferrer" aria-label={`${entry.title} (nouvel onglet)`} onClick={() => countClick(entry.title, 'on_this_day')}>{entry.title} <Icon name="arrow" /></a></h3>
          <p>{entry.text}</p>
        </div>
      </article>)}
    </div>
  </section>
}

function themePreference() {
  const stored = localStorage.getItem('wikiapp-theme')
  return stored === 'dark' || stored === 'light' ? stored : null
}

function App() {
  const [theme, setTheme] = useState(themePreference)
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const dark = theme ? theme === 'dark' : systemDark
  const [date] = useState(() => new Date())
  const [cards, setCards] = useState<HistoryEntry[]>([])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Results>({ kind: 'home' })
  const [suggesting, setSuggesting] = useState(false)
  const [suggestions, setSuggestions] = useState<Article[]>([])
  const [suggestionSignal, setSuggestionSignal] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const searchRequest = useRef<AbortController | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const focusResults = useRef(false)
  // Vues sans routeur (plan §3) : /, /compte, /admin, /confidentialite, /mentions-legales.
  const [path, setPath] = useState(() => location.pathname)
  // undefined : session en cours de lecture (chargement, retour d'onglet) ; false : lecture en échec (état
  // inconnu, données privées masquées) ; null : anonyme confirmé par une réponse saine ; User : connecté.
  const [user, setUser] = useState<Session>(auth ? undefined : null)
  const reading = useRef(0) // numéro de la lecture courante : une lecture remplacée n'applique rien
  const waiting = useRef<((next: Session) => void)[]>([]) // comptages en attente de l'issue de la lecture courante
  const known = useRef(user) // même valeur que `user`, à jour sans attendre le rendu (soumission immédiate)
  const [resetToken] = useState(() => new URLSearchParams(location.search).get('token'))

  useEffect(() => {
    const update = () => setPath(location.pathname)
    addEventListener('popstate', update)
    if (auth) revalidate()
    if (resetToken) dialog.current?.showModal()
    return () => removeEventListener('popstate', update)
  }, [resetToken])

  function navigate(to: string) {
    if (location.pathname !== to) history.pushState(null, '', to)
    setPath(to)
  }

  // Lien interne : navigation sans rechargement, sauf ouverture dans un nouvel onglet (touches de modification).
  const go = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(to)
  }

  // Issue de session (compte, anonyme confirmé, ou échec `false`) : remplace toute lecture en cours et
  // libère aussitôt les comptages en attente, sans attendre une lecture remplacée.
  function settle(next: Exclude<Session, undefined>) {
    reading.current++
    forgetToken(next ? next.id : null)
    setUser(known.current = next)
    if (next) void authToken()
    const queued = waiting.current
    waiting.current = []
    queued.forEach(resolve => resolve(next))
  }
  const signedIn = (next: User | null) => settle(next)

  // Lecture de session (chargement, retour d'onglet, « Vérifier à nouveau »). Compte, historique et jeton
  // masqués tout de suite ; l'issue n'est appliquée que si aucune lecture ou connexion plus récente ne l'a remplacée.
  function revalidate() {
    forgetToken()
    setUser(known.current = undefined)
    const read = ++reading.current
    currentUser().then(
      next => { if (reading.current === read) settle(next) },
      () => { if (reading.current === read) settle(false) })
  }

  // Lien « Admin » affiché seulement si /me le confirme pour le compte affiché ; simple confort,
  // l'API reste seule juge (401/403 sur /api/admin/stats).
  const [isAdmin, setIsAdmin] = useState(false)
  useEffect(() => {
    setIsAdmin(false)
    if (!user) return
    let current = true
    call<{ isAdmin: boolean } | undefined>('me').then(me => { if (current) setIsAdmin(me?.isAdmin === true) }, () => {})
    return () => { current = false }
  }, [user])

  useEffect(() => {
    if (!auth) return
    const recheck = () => { if (document.visibilityState === 'visible') revalidate() }
    document.addEventListener('visibilitychange', recheck)
    return () => document.removeEventListener('visibilitychange', recheck)
  }, [])

  async function signOut() {
    // Le JWT déjà émis reste valide au plus 15 min côté serveur (pas de révocation Neon) : limite documentée.
    forgetToken()
    try { await auth?.signOut() } catch { /* l'écran est vidé quoi qu'il arrive */ }
    signedIn(null)
    navigate('/')
  }

  // Session en cours de lecture : ni envoi anonyme par défaut ni abandon ; l'événement attend l'issue de la
  // lecture courante (compte → avec son jeton, anonyme confirmé → anonyme). Lecture en échec (avant ou après
  // la soumission) : compte inconnu, l'événement n'est pas compté plutôt que mal attribué (limite documentée).
  // La recherche Wikipédia, elle, n'attend jamais.
  function count(term: string) {
    const now = known.current
    if (now === false) return undefined
    if (now !== undefined) return countSearch(term, now !== null)
    const queued = new Promise<Session>(resolve => waiting.current.push(resolve))
      .then(next => next === false ? undefined : countSearch(term, next !== null))
    return (results: number | null) => void queued.then(finish => finish?.(results))
  }

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = () => setSystemDark(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  useEffect(() => {
    const request = new AbortController()
    onThisDay(date, request.signal).then(setCards).catch(() => {})
    return () => request.abort()
  }, [date])

  useEffect(() => {
    if (!suggesting || query.trim().length < 2) return
    const request = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const articles = await search(query.trim(), 'title', request.signal)
        if (!request.signal.aborted) {
          setSuggestions(articles)
          setSuggestionSignal(articles.length ? `${articles.length} suggestions disponibles.` : '')
        }
      } catch {
        if (!request.signal.aborted) setSuggestionSignal('Suggestions indisponibles. Vous pouvez lancer la recherche.')
      }
    }, 240)
    return () => {
      clearTimeout(timer)
      request.abort()
    }
  }, [query, suggesting])

  useEffect(() => {
    if (focusResults.current && results.kind === 'loading') {
      heading.current?.focus({ preventScroll: true })
      focusResults.current = false
    }
  }, [results])

  function closeSuggestions() {
    setSuggesting(false)
    setSuggestions([])
    setSuggestionSignal('')
  }

  function edit(value: string) {
    setQuery(value)
    setSuggestions([])
    setSuggestionSignal('')
    setSuggesting(true)
    if (!value.trim()) {
      searchRequest.current?.abort()
      setResults({ kind: 'home' })
    }
  }

  // maxLength compte des unités UTF-16 (un emoji = 2) ; l'API limite à 300 points Unicode.
  // Le texte n'est tronqué qu'au-delà de la limite, et le curseur reste en place.
  function limit(field: HTMLInputElement) {
    const chars = Array.from(field.value)
    if (chars.length <= 300) return edit(field.value)
    const caret = field.selectionStart ?? 300
    edit(chars.slice(0, 300).join(''))
    requestAnimationFrame(() => input.current?.setSelectionRange(caret, caret))
  }

  // R-STAT-01 : exactement un envoi par soumission, même si une soumission plus récente ou « Effacer »
  // annule son affichage ; la requête Wikipédia n'est donc pas interrompue, seul l'affichage l'est.
  // Hypothèse DEV Q3 : « Réessayer » (retry) n'est pas une nouvelle recherche soumise.
  async function submit(event?: FormEvent, retry = false, term = query.trim()) {
    event?.preventDefault()
    closeSuggestions()
    if (!term) {
      edit('')
      input.current?.focus()
      return
    }
    searchRequest.current?.abort()
    const display = new AbortController()
    searchRequest.current = display
    focusResults.current = true
    // Compté dès la validation (onglet fermé avant Wikipédia : +1 quand même), résultat réel ensuite.
    const report = retry ? undefined : count(term)
    setResults({ kind: 'loading', query: term })
    const articles = await search(term, 'page', new AbortController().signal).catch(() => null)
    report?.(articles?.length ?? null) // null : échec Wikipédia (Q6)
    if (display.signal.aborted) return
    setResults(articles ? { kind: 'ready', query: term, articles } : { kind: 'error', query: term })
  }

  function searchKeys(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Escape' && suggesting) {
      event.preventDefault()
      input.current?.focus()
      closeSuggestions()
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const links = Array.from(list.current?.querySelectorAll('a') ?? [])
    if (!links.length) return
    const index = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (index < 0 && event.target !== input.current) return
    event.preventDefault()
    if (event.key === 'ArrowDown') links[(index + 1) % links.length].focus()
    else if (index > 0) links[index - 1].focus()
    else if (index === 0) input.current?.focus()
    else links.at(-1)?.focus()
  }

  function toggleTheme() {
    const next = dark ? 'light' : 'dark'
    localStorage.setItem('wikiapp-theme', next)
    setTheme(next)
  }

  return <>
    <header className="bar">
      <div className="shell bar-inner">
        <a className="wordmark" href="./" onClick={event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          navigate('/')
          edit('')
          closeSuggestions()
          requestAnimationFrame(() => input.current?.focus())
        }}><span className="monogram" aria-hidden="true">W</span>WikiApp</a>
        <div className={user && isAdmin ? 'commands compact' : 'commands'}>
          <button type="button" className="icon-button" aria-label={dark ? 'Activer le thème clair' : 'Activer le thème sombre'} onClick={toggleTheme}><Icon name={dark ? 'sun' : 'moon'} /></button>
          {user && isAdmin && <a className="sign-in" href="/admin" aria-current={path === '/admin' ? 'page' : undefined} onClick={go('/admin')}>Admin</a>}
          {user === undefined ? null : user
            ? <a className="sign-in" href="/compte" aria-current={path === '/compte' ? 'page' : undefined} onClick={go('/compte')}><Icon name="person" />Mon espace</a>
            : user === false
              ? <button type="button" className="sign-in" onClick={revalidate}><Icon name="person" />Session indisponible · Vérifier</button>
              : <button type="button" className="sign-in" onClick={() => dialog.current?.showModal()}><Icon name="person" />Connexion</button>}
        </div>
      </div>
    </header>

    {path === '/confidentialite' ? <main><Privacy /></main> : path === '/mentions-legales' ? <main><Notice /></main> : path === '/admin' ? <main>
      {/* Remonté à chaque changement d'identité : aucune donnée d'un compte précédent ne reste affichée. */}
      <Admin key={user ? user.id : String(user)} user={user} />
    </main> : path === '/compte' ? <main>
      {/* Remonté à chaque changement d'identité : état et réponses en vol du compte précédent abandonnés. */}
      <Account key={user ? user.id : String(user)} user={user} onSignIn={() => dialog.current?.showModal()} onRetry={revalidate} onSignOut={() => void signOut()} onRelaunch={term => {
        // Hypothèse DEV Q3 : relancer depuis l'historique est une nouvelle recherche soumise (comptée et ajoutée).
        navigate('/')
        setQuery(term)
        void submit(undefined, false, term)
      }} />
    </main> : <main>
      <section className="hero" aria-labelledby="page-title">
        <h1 id="page-title">WikiApp<span aria-hidden="true">.</span></h1>
        <p>Explorez Wikipédia en français.</p>
        <form className="search" role="search" aria-label="Wikipédia" onSubmit={submit}
          onKeyDown={searchKeys} onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) closeSuggestions()
          }}>
          <div className="search-box">
            <label htmlFor="search-input" className="search-label"><Icon name="search" /><span className="sr-only">Rechercher sur Wikipédia</span></label>
            <input id="search-input" ref={input} value={query} onChange={event => limit(event.currentTarget)} onFocus={() => setSuggesting(true)}
              placeholder="Rechercher sur Wikipédia" autoComplete="off" enterKeyHint="search" />
            {query && <button className="icon-button clear" type="button" aria-label="Effacer la recherche" onClick={() => { edit(''); input.current?.focus() }}><Icon name="x" /></button>}
            <button type="submit" className="primary">Rechercher</button>
          </div>
          <span className="sr-only" role="status">{suggestionSignal}</span>
          {suggesting && suggestions.length > 0 && <ul className="suggestions" ref={list} aria-label="Suggestions Wikipédia">
            {suggestions.map(article => <li key={article.url}><a href={article.url} target="_blank" rel="noreferrer" onClick={() => {
              countClick(article.title, 'suggestion')
              input.current?.focus()
              closeSuggestions()
            }} aria-label={`${article.title} (nouvel onglet)`}><span>{article.title}</span><Icon name="arrow" /></a></li>)}
          </ul>}
        </form>
      </section>

      {results.kind === 'home' ? <Cards entries={cards} date={date} /> : <section className="shell" aria-labelledby="results-title">
        <header className="section-head"><h2 id="results-title" ref={heading} tabIndex={-1}>Résultats pour « {results.query} »</h2></header>
        <p role="status" className={results.kind === 'ready' && results.articles.length ? 'sr-only' : 'result-status'}>
          {results.kind === 'loading' && <><span className="spinner" aria-hidden="true" /> Recherche en cours…</>}
          {results.kind === 'error' && 'Wikipédia est momentanément inaccessible. Votre recherche est conservée.'}
          {results.kind === 'ready' && (results.articles.length
            ? `${results.articles.length} résultats affichés.`
            : 'Aucun résultat. Essayez d’autres mots-clés.')}
        </p>
        {results.kind === 'error' && <button type="button" className="sign-in retry" onClick={() => void submit(undefined, true)}>Réessayer</button>}
        {results.kind === 'ready' && results.articles.length > 0 && <ul className="results">
          {results.articles.map(article => <li key={article.url}>
            <CardImage article={article} />
            <div>
              <h3><a href={article.url} target="_blank" rel="noreferrer" aria-label={`${article.title} (nouvel onglet)`} onClick={() => countClick(article.title, 'result')}>{article.title} <Icon name="arrow" /></a></h3>
              {article.text && <p>{article.text}</p>}
            </div>
          </li>)}
        </ul>}
      </section>}
    </main>}

    <footer className="shell footer">
      <span>WikiApp</span>
      <nav aria-label="Informations légales"><a href="/confidentialite" aria-current={path === '/confidentialite' ? 'page' : undefined} onClick={go('/confidentialite')}>Confidentialité</a> · <a href="/mentions-legales" aria-current={path === '/mentions-legales' ? 'page' : undefined} onClick={go('/mentions-legales')}>Mentions légales</a></nav>
      <span>Textes de <a href="https://fr.wikipedia.org/" target="_blank" rel="noreferrer">Wikipédia</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noreferrer">CC BY-SA</a></span>
    </footer>

    <AuthDialog dialog={dialog} resetToken={resetToken} onSignedIn={signedIn} />
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
