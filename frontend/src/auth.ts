/// <reference types="vite/client" />
import { createAuthClient } from '@neon/auth'

// Sans VITE_NEON_AUTH_URL (aucune variable DEV), la connexion est indisponible et la recherche publique reste intacte.
const url = import.meta.env.VITE_NEON_AUTH_URL as string | undefined
export const auth = url ? createAuthClient(url) : null

// A1 non arbitré : Google et l'association de méthodes restent désactivés (aucune liaison implicite côté WikiApp).
export const GOOGLE_ENABLED = false

export type User = { id: string; email: string; name?: string | null }

/** null seulement sur une réponse saine sans compte (anonyme confirmé). Exception réseau ou réponse
 *  d'erreur (503…) : levée, jamais assimilée à « anonyme » (le compte peut être toujours connecté). */
export async function currentUser(): Promise<User | null> {
  const { data, error } = await auth!.getSession()
  if (error) throw error
  return data?.user ? { id: data.user.id, email: data.user.email, name: data.user.name } : null
}

// JWT court gardé en mémoire seulement (ni localStorage ni cookie WikiApp), pour que la recherche connectée
// parte sans attendre GET /token (onglet fermé aussitôt). `generation` change à chaque changement de compte :
// un jeton demandé avant ce changement n'est ni mis en cache ni rendu. `owner` = id du compte affiché :
// aucun jeton sans compte confirmé (session en relecture), ni jeton d'un autre compte (`sub` différent,
// session changée dans un autre onglet sans relecture ici).
let cached: { token: string; exp: number } | null = null
let generation = 0
let owner: string | null = null

/** À chaque connexion, déconnexion ou relecture de session (avant tout nouvel envoi) : oublie le jeton
 *  du compte précédent ; `next` = id du compte désormais affiché (null : inconnu ou anonyme). */
export function forgetToken(next: string | null = null) {
  cached = null
  owner = next
  generation++
}

function claims(token: string): { exp: number; sub?: string } {
  try {
    const { exp, sub } = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return { exp: exp * 1000, sub }
  } catch {
    return { exp: 0 } // illisible : jamais rendu
  }
}

/** Jeton en cache s'il reste valable au moins 60 s (les deux phases d'une recherche), sinon null. */
export const cachedToken = (now = Date.now()) => cached && cached.exp - now > 60_000 ? cached.token : null

/** JWT court (15 min) à transmettre en Bearer ; jamais persisté par WikiApp. Le serveur le vérifie. */
// `getJWTToken` n'existe pas sur createAuthClient() en 0.9.0 (interne) ; `token()` vient du plugin jwtClient préconfiguré (GET /token).
export async function authToken(): Promise<string | null> {
  const hit = cachedToken()
  if (hit || !auth || !owner) return hit
  const asked = generation
  try {
    const { data } = await auth.token()
    if (asked !== generation || !data?.token) return null
    const { exp, sub } = claims(data.token)
    if (sub !== owner) return null
    cached = { token: data.token, exp }
    return data.token
  } catch {
    return null
  }
}
