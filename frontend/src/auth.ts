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

/** JWT court (15 min) à transmettre en Bearer ; jamais stocké par WikiApp. Le serveur le vérifie. */
// `getJWTToken` n'existe pas sur createAuthClient() en 0.9.0 (interne) ; `token()` vient du plugin jwtClient préconfiguré (GET /token).
export async function authToken(): Promise<string | null> {
  if (!auth) return null
  try {
    const { data } = await auth.token()
    return data?.token ?? null
  } catch {
    return null
  }
}
