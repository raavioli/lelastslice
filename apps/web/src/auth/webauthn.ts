// Passkey ceremonies. The server speaks WebAuthn JSON options; the base64url
// to ArrayBuffer work and the JSON form of the credential are done by
// @simplewebauthn/browser (MIT).
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { postJson } from './client'

export function passkeysSupported(): boolean {
  return browserSupportsWebAuthn()
}

async function ok(res: Response, want: number, what: string): Promise<Response> {
  if (res.status !== want) throw new Error(`${what} failed with status ${res.status}`)
  return res
}

/** Add a passkey to the signed in account: start, ceremony, finish (201). */
export async function registerPasskey(): Promise<void> {
  const start = await ok(await postJson('/api/auth/passkey/register/start'), 200, 'Passkey setup')
  const credential = await startRegistration({ optionsJSON: (await start.json()) as never })
  await ok(await postJson('/api/auth/passkey/register/finish', credential), 201, 'Passkey setup')
}

/** Sign in with a passkey: start, ceremony, finish (200). */
export async function loginWithPasskey(): Promise<void> {
  const start = await ok(await postJson('/api/auth/passkey/login/start', {}), 200, 'Passkey sign in')
  const credential = await startAuthentication({ optionsJSON: (await start.json()) as never })
  await ok(await postJson('/api/auth/passkey/login/finish', credential), 200, 'Passkey sign in')
}

/** Why a ceremony failed, for a friendly message. */
export function passkeyFailure(e: unknown): 'cancelled' | 'unsupported' | 'rate' | 'failed' {
  if (e instanceof Error) {
    if (/failed with status 429$/.test(e.message)) return 'rate'
    if (e.name === 'NotAllowedError' || e.name === 'AbortError') return 'cancelled'
    if (/not supported/i.test(e.message)) return 'unsupported'
  }
  return 'failed'
}
