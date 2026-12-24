// Passkey ceremonies. The server speaks WebAuthn JSON options; the base64url
// to ArrayBuffer work and the JSON form of the credential are done by
// @simplewebauthn/browser (MIT).
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { postJson, withTimeout } from './client'

export function passkeysSupported(): boolean {
  return browserSupportsWebAuthn()
}

async function ok(res: Response, want: number, what: string): Promise<Response> {
  if (res.status !== want) throw new Error(`${what} failed with status ${res.status}`)
  return res
}

/**
 * Add a passkey to the signed in account: start, ceremony, finish (201). Each POST gives up after
 * REQUEST_TIMEOUT_MS; the wait at the passkey prompt is never timed.
 */
export async function registerPasskey(): Promise<void> {
  const options = await withTimeout(async (signal) => { // rule: passkey-register-start-times-out
    const start = await ok(await postJson('/api/auth/passkey/register/start', undefined, signal), 200, 'Passkey setup')
    return (await start.json()) as never
  })
  const credential = await startRegistration({ optionsJSON: options }) // rule: passkey-register-prompt-is-never-timed
  await withTimeout(async (signal) => ok(await postJson('/api/auth/passkey/register/finish', credential, signal), 201, 'Passkey setup')) // rule: passkey-register-finish-times-out
}

/**
 * Sign in with a passkey: start, ceremony, finish (200). Each POST gives up after
 * REQUEST_TIMEOUT_MS; the wait at the passkey prompt is never timed.
 */
export async function loginWithPasskey(): Promise<void> {
  const options = await withTimeout(async (signal) => { // rule: passkey-login-start-times-out
    const start = await ok(await postJson('/api/auth/passkey/login/start', {}, signal), 200, 'Passkey sign in')
    return (await start.json()) as never
  })
  const credential = await startAuthentication({ optionsJSON: options }) // rule: passkey-login-prompt-is-never-timed
  await withTimeout(async (signal) => ok(await postJson('/api/auth/passkey/login/finish', credential, signal), 200, 'Passkey sign in')) // rule: passkey-login-finish-times-out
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
