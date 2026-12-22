/// <reference types="vite/client" />
import { createAuthClient } from '@neon/auth'

// Sans VITE_NEON_AUTH_URL (aucune variable DEV), la connexion est indisponible et la recherche publique reste intacte.
const url = import.meta.env.VITE_NEON_AUTH_URL as string | undefined
export const auth = url ? createAuthClient(url) : null

// A1 non arbitré : Google et l'association de méthodes restent désactivés (aucune liaison implicite côté WikiApp).
export const GOOGLE_ENABLED = false

export type User = { email: string; name?: string | null }

export async function currentUser(): Promise<User | null> {
  try {
    const { data } = await auth!.getSession()
    return data?.user ? { email: data.user.email, name: data.user.name } : null
  } catch {
    return null
  }
}

// JWT court gardé en mémoire seulement (ni localStorage ni cookie WikiApp), pour que la recherche connectée
// parte sans attendre GET /token (onglet fermé aussitôt). `generation` change à chaque changement de compte :
// un jeton demandé avant ce changement n'est ni mis en cache ni rendu.
let cached: { token: string; exp: number } | null = null
let generation = 0

/** À appeler à la connexion et à la déconnexion (avant tout nouvel envoi) : oublie le jeton du compte précédent. */
export function forgetToken() {
  cached = null
  generation++
}

function expiry(token: string): number {
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000
  } catch {
    return 0 // illisible : jamais réutilisé depuis le cache
  }
}

/** Jeton en cache s'il reste valable au moins 60 s (les deux phases d'une recherche), sinon null. */
export const cachedToken = (now = Date.now()) => cached && cached.exp - now > 60_000 ? cached.token : null

/** JWT court (15 min) à transmettre en Bearer ; jamais persisté par WikiApp. Le serveur le vérifie. */
// `getJWTToken` n'existe pas sur createAuthClient() en 0.9.0 (interne) ; `token()` vient du plugin jwtClient préconfiguré (GET /token).
export async function authToken(): Promise<string | null> {
  const hit = cachedToken()
  if (hit || !auth) return hit
  const asked = generation
  try {
    const { data } = await auth.token()
    if (asked !== generation || !data?.token) return null
    cached = { token: data.token, exp: expiry(data.token) }
    return data.token
  } catch {
    return null
  }
}
