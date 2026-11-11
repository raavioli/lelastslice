// The sign in API client. The session cookie (lls_session) is HttpOnly and
// never read here; the CSRF cookie (lls_csrf) is readable and echoed in the
// X-CSRF-Token header of every POST.

export type ProviderId = 'email' | 'passkey' | 'google' | 'apple'
export type Provider = { id: ProviderId; enabled: boolean }
export type Identity = { kind: string; label?: string }
export type Me = { id: string; email: string; displayName: string; roles: string[]; identities: Identity[] }

const CSRF_COOKIE = 'lls_csrf'

/** The CSRF token from the lls_csrf cookie, or null when there is none. */
export function csrfToken(): string | null {
  for (const part of document.cookie.split(';')) {
    const eq = part.indexOf('=')
    if (part.slice(0, eq).trim() !== CSRF_COOKIE) continue
    const value = part.slice(eq + 1).trim()
    return value === '' ? null : decodeURIComponent(value)
  }
  return null
}

/** POST with the CSRF header and same-origin credentials; the one place a POST is made. */
export function postJson(path: string, body?: unknown, signal?: AbortSignal): Promise<Response> {
  const headers: Record<string, string> = {}
  const token = csrfToken()
  if (token !== null) headers['X-CSRF-Token'] = token
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    ...(signal ? { signal } : {}),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
}

/** GET /api/auth/providers; rejects on a non 200. */
export async function getProviders(): Promise<Provider[]> {
  const res = await fetch('/api/auth/providers', { credentials: 'same-origin' })
  if (res.status !== 200) throw new Error(`Provider request failed with status ${res.status}`)
  return (await res.json()) as Provider[]
}

/** The page link that starts a Google or Apple sign in; null unless that provider is enabled. */
export function oauthHref(providers: Provider[], id: 'google' | 'apple'): string | null {
  return providers.some((p) => p.id === id && p.enabled) ? `/api/auth/oauth/${id}/start` : null
}

export type MagicLinkResult = 'sent' | 'email' | 'rate' | 'unavailable'

/**
 * POST /api/auth/magic-link. 202 is "sent" for every valid address, new or
 * existing, so the page never reveals whether an account exists. 400 is a
 * malformed address, 429 too many requests; anything else, or a network
 * failure, is "unavailable".
 */
export async function requestMagicLink(email: string): Promise<MagicLinkResult> {
  try {
    const res = await postJson('/api/auth/magic-link', { email })
    if (res.status === 202) return 'sent'
    if (res.status === 400) return 'email'
    if (res.status === 429) return 'rate'
    return 'unavailable'
  } catch {
    return 'unavailable'
  }
}

/** Make sure the lls_csrf cookie exists: the server sets it on any /api response, so ask /api/me once. */
export async function ensureCsrf(signal?: AbortSignal): Promise<void> {
  if (csrfToken() !== null) return
  try {
    await fetch('/api/me', { credentials: 'same-origin', ...(signal ? { signal } : {}) })
  } catch {
    // The POST that follows will fail loudly if there is still no cookie.
  }
}

const isMe = (v: unknown): v is Me => {
  const m = v as Partial<Me> | null
  return typeof m === 'object' && m !== null && typeof m.email === 'string' && typeof m.id === 'string' && Array.isArray(m.roles) && Array.isArray(m.identities)
}

/** How long a getMe, sync or logout request may take before it counts as failed. */
export const REQUEST_TIMEOUT_MS = 5000
/** How long a logout request may take; the same bound as every other request. */
export const LOGOUT_TIMEOUT_MS = REQUEST_TIMEOUT_MS

/**
 * GET /api/me: the account, or null when signed out (401) or when the body
 * cannot be read or is not an account (including a body read cut off by the
 * timeout). Rejects on a non 200 status, a network failure, or no answer
 * within REQUEST_TIMEOUT_MS.
 */
export async function getMe(): Promise<Me | null> {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch('/api/me', { credentials: 'same-origin', signal: stop.signal })
    if (res.status === 401) return null
    if (res.status !== 200) throw new Error(`Account request failed with status ${res.status}`)
    const body: unknown = await res.json().catch(() => null)
    return isMe(body) ? body : null
  } finally {
    clearTimeout(timer)
  }
}

/** POST /api/auth/logout; rejects unless the server answers 204, or at once if it does not answer in LOGOUT_TIMEOUT_MS. */
export async function logout(): Promise<void> {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), LOGOUT_TIMEOUT_MS)
  let res: Response
  try {
    res = await postJson('/api/auth/logout', undefined, stop.signal)
  } finally {
    clearTimeout(timer)
  }
  if (res.status !== 204) throw new Error(`Sign out failed with status ${res.status}`)
}

export type VerifyResult = { kind: 'ok'; me: Me } | { kind: 'link' }

/**
 * POST /api/auth/magic-link/verify {token}: 200 with the account, or 400
 * {"error":"link"} for a link that is expired, used or unknown. Any other
 * failure throws, so it is not mistaken for a bad link.
 */
export async function verifyMagicLink(token: string): Promise<VerifyResult> {
  await ensureCsrf()
  const res = await postJson('/api/auth/magic-link/verify', { token })
  const body: unknown = await res.json().catch(() => null)
  if (res.status === 200 && isMe(body)) return { kind: 'ok', me: body }
  if (res.status === 400 && (body as { error?: string } | null)?.error === 'link') return { kind: 'link' }
  throw new Error(`Sign in confirmation failed with status ${res.status}`)
}
