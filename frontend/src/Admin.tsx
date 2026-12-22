import { useEffect, useRef, useState } from 'react'
import { call } from './api'
import type { Stats } from './api'
import type { User } from './auth'

type State = { kind: 'loading' | 'denied' | 'error' } | { kind: 'ready'; stats: Stats }

const number = new Intl.NumberFormat('fr-FR')
const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 })
const signedPercent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const dayLabel = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function Ranking({ id, title, items, empty }: { id: string; title: string; items: Stats['topTerms']; empty: string }) {
  return <section aria-labelledby={id}>
    <h3 id={id}>{title}</h3>
    {items.length ? <ol className="ranking">
      {items.map(item => <li key={item.label}><span>{item.label}</span><span>{number.format(item.count)}</span></li>)}
    </ol> : <p className="result-status">{empty}</p>}
  </section>
}

/** E4 — tableau de bord. Le lien n'est qu'un confort : l'API refuse (401/403, sans données) tout compte non administrateur. */
export function Admin({ user }: { user: User | null | undefined | false }) {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const heading = useRef<HTMLHeadingElement>(null)

  async function load() {
    setState({ kind: 'loading' })
    try {
      setState({ kind: 'ready', stats: await call<Stats>('admin/stats?days=30') })
    } catch (status) {
      setState({ kind: status === 401 || status === 403 ? 'denied' : 'error' })
    }
  }

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    if (user) void load()
  }, [user])

  // Session en lecture, en échec ou anonyme : aucun appel, aucune donnée.
  const stats = user && state.kind === 'ready' ? state.stats : null
  const totals = stats?.totals
  const peak = Math.max(1, ...(stats?.daily.map(day => day.searches) ?? []))

  return <section className="shell account" aria-labelledby="admin-title">
    <header className="section-head">
      <h2 id="admin-title" ref={heading} tabIndex={-1}>Statistiques</h2>
      {stats && <span className="who">{stats.days} derniers jours (UTC)</span>}
    </header>
    {!stats && <p role="status" className="result-status">
      {user === undefined && <><span className="spinner" aria-hidden="true" /> Vérification de la session…</>}
      {user === false && 'Session momentanément indisponible.'}
      {user === null && 'Accès réservé aux administrateurs. Connectez-vous avec un compte autorisé.'}
      {user && state.kind === 'loading' && <><span className="spinner" aria-hidden="true" /> Chargement des statistiques…</>}
      {user && state.kind === 'denied' && 'Accès réservé aux administrateurs.'}
      {user && state.kind === 'error' && 'Statistiques momentanément indisponibles.'}
    </p>}
    {user && state.kind === 'error' && <button type="button" className="sign-in retry" onClick={() => void load()}>Réessayer</button>}

    {stats && totals && <>
      <dl className="figures">
        <div><dt>Recherches</dt><dd>{number.format(totals.searches)}</dd></div>
        <div><dt>Évolution</dt><dd>{totals.previousSearches ? signedPercent.format(totals.searches / totals.previousSearches - 1) : '—'}</dd>
          <dd className="hint">vs {stats.days} jours précédents ({number.format(totals.previousSearches)})</dd></div>
        <div><dt>Sans résultat</dt><dd>{totals.zeroResultRate === null ? '—' : percent.format(totals.zeroResultRate)}</dd>
          <dd className="hint">{number.format(totals.zeroResults)} sur {number.format(totals.answered)} réponses abouties</dd></div>
        <div><dt>Connectés / anonymes</dt><dd>{number.format(totals.signedIn)} / {number.format(totals.anonymous)}</dd>
          <dd className="hint">{totals.searches ? `${percent.format(totals.signedIn / totals.searches)} connectés` : 'Aucune recherche'}</dd></div>
      </dl>
      <ul className="notes">
        <li>Part sans résultat = recherches à 0 résultat ÷ réponses Wikipédia abouties. Exclues : {number.format(totals.failed)} en échec Wikipédia, {number.format(totals.pending)} sans réponse connue (page fermée avant la réponse).</li>
        {totals.unknownDays > 0 && <li>{totals.unknownDays} jour(s) antérieur(s) au suivi des réponses abouties : comptés dans les volumes, exclus de la part sans résultat (signalés « — » ci-dessous).</li>}
        <li>Classements : termes et titres sensibles, ou vus moins de {stats.minCount} fois sur la période, exclus (toujours comptés dans les volumes).</li>
      </ul>

      <div className="rankings">
        <Ranking id="top-terms" title="Top 10 des mots-clés" items={stats.topTerms} empty="Aucun mot-clé au-dessus du seuil." />
        <Ranking id="top-articles" title="Top 10 des articles cliqués" items={stats.topArticles} empty="Aucun article au-dessus du seuil." />
      </div>

      <section aria-labelledby="daily-title">
        <h3 id="daily-title">Volume par jour</h3>
        <div className="table-scroll">
          <table className="daily">
            <thead><tr><th scope="col">Jour</th><th scope="col">Recherches</th><th scope="col">Connectés</th><th scope="col">Anonymes</th><th scope="col">Sans résultat</th></tr></thead>
            <tbody>
              {[...stats.daily].reverse().map(day => <tr key={day.day}>
                <th scope="row"><time dateTime={day.day}>{dayLabel.format(new Date(day.day))}</time></th>
                <td><span className="bar-value">{number.format(day.searches)}</span><span className="volume" aria-hidden="true" style={{ inlineSize: `${day.searches / peak * 100}%` }} /></td>
                <td>{number.format(day.signedIn)}</td>
                <td>{number.format(day.anonymous)}</td>
                <td>{day.answered === null ? '—' : day.answered ? percent.format(day.zeroResults / day.answered) : '—'}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </section>
    </>}
  </section>
}
