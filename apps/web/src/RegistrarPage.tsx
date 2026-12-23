import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from './auth/AuthContext'
import { getProviders, oauthHref, requestMagicLink, type Me, type Provider } from './auth/client'
import { loginWithPasskey, passkeyFailure, passkeysSupported, registerPasskey } from './auth/webauthn'
import { Button, Highlight, Paper } from './design'

const METHOD: Record<string, string> = { email: 'Email', passkey: 'Passkey', google: 'Google', apple: 'Apple' }
const methodText = (i: Me['identities'][number]) => {
  const name = METHOD[i.kind] ?? i.kind
  return i.label ? `${name}: ${i.label}` : name
}

const MAGIC_LINK_FAILED = {
  email: 'Please enter a valid email address.',
  rate: 'Too many requests, try again later.',
  unavailable: 'We could not send the email, try again.',
}

/** Above the form: sign in is shut for now, and what still works without it. */
const SIGN_IN_NOTE = 'Sign in is not open to friends yet. Every lesson, cheat sheet and test opens without it. Marking a part done needs an account, so that waits too.' // rule: sign-in-note-before-the-form

const TOO_MANY_STARTS = 'Too many sign in attempts from this network. Try again in a few minutes.'

const PASSKEY_FAILED: Record<ReturnType<typeof passkeyFailure>, string> = {
  cancelled: 'The passkey prompt was cancelled. Try again, or use your email.',
  unsupported: 'This browser cannot use passkeys. Use your email instead.',
  rate: TOO_MANY_STARTS,
  failed: 'That passkey did not work. Try again, or use your email.',
}

/** "/registrar": the registration desk. */
export function RegistrarPage() {
  const { state } = useAuth()
  if (state.status === 'loading') return <p className="status" role="status">Opening the desk...</p>
  return state.status === 'in' ? <Account me={state.me} /> : <SignIn />
}

function SignIn() {
  const { refresh } = useAuth()
  const [params] = useSearchParams()
  const linkFailed = params.get('error') === 'link'
  const tooManyStarts = params.get('error') === 'rate'
  // Until the list arrives only email is offered; a failed request leaves it so.
  const [providers, setProviders] = useState<Provider[]>([{ id: 'email', enabled: true }])
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    getProviders().then(
      (list) => live && setProviders(list),
      () => {},
    )
    return () => {
      live = false
    }
  }, [])

  const on = (id: Provider['id']) => providers.some((p) => p.id === id && p.enabled)
  const passkeyOn = on('passkey') && passkeysSupported()

  async function submit(e: FormEvent) {
    e.preventDefault()
    const address = email.trim()
    if (address === '') return
    setBusy(true)
    setProblem(null)
    const result = await requestMagicLink(address)
    setBusy(false)
    if (result === 'sent') setSent(true)
    else setProblem(MAGIC_LINK_FAILED[result])
  }

  async function usePasskey() {
    setProblem(null)
    setBusy(true)
    try {
      await loginWithPasskey()
      await refresh()
    } catch (e) {
      setProblem(PASSKEY_FAILED[passkeyFailure(e)])
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page">
      <Paper tape>
        <h1>
          <Highlight>Sign in</Highlight> or create an account
        </h1>
        <p>Take a number at the registration desk. One email is all it takes; no password to remember.</p>
        <p className="notice" id="sign-in-note">
          {SIGN_IN_NOTE}
        </p>
        {linkFailed && (
          <p role="alert" className="notice notice-bad">
            That sign in link did not work. It may have expired or already been used. Ask for a fresh one below.
          </p>
        )}
        {tooManyStarts && (
          <p role="alert" className="notice notice-bad">
            {TOO_MANY_STARTS}
          </p>
        )}
        {problem && (
          <p role="alert" className="notice notice-bad">
            {problem}
          </p>
        )}
        {sent ? (
          <div role="status" className="notice notice-good">
            <strong>Check your email</strong>
            <span>If {email.trim()} can sign in here, a link is on its way. Open it on this device.</span>
          </div>
        ) : (
          on('email') && (
            <form onSubmit={submit} className="desk-form">
              <label htmlFor="desk-email">Email</label>
              <input id="desk-email" name="email" type="email" required autoComplete="username webauthn" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Button primary type="submit" disabled={busy}>
                Email me a sign in link
              </Button>
            </form>
          )
        )}
        <div className="desk-ways">
          <h2>Or sign in another way</h2>
          <div className="desk-option">
            <Button onClick={usePasskey} disabled={!passkeyOn || busy}>
              Use a passkey
            </Button>
            {!passkeyOn && <span className="soon">{on('passkey') ? 'not on this browser' : 'coming soon'}</span>}
          </div>
          {(['google', 'apple'] as const).map((id) => {
            const href = oauthHref(providers, id)
            const label = `Continue with ${METHOD[id]}`
            return (
              <div className="desk-option" key={id}>
                {href ? (
                  <a className="sketch-button" href={href}>
                    {label}
                  </a>
                ) : (
                  <>
                    <Button disabled>{label}</Button>
                    <span className="soon">coming soon</span>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </Paper>
    </section>
  )
}

function Account({ me }: { me: Me }) {
  const { refresh, signOut } = useAuth()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [added, setAdded] = useState(false)

  async function addPasskey() {
    setProblem(null)
    setAdded(false)
    setBusy(true)
    try {
      await registerPasskey()
      await refresh()
      setAdded(true)
    } catch (e) {
      const why = passkeyFailure(e)
      setProblem(why === 'failed' ? 'Could not add a passkey. Try again in a moment.' : PASSKEY_FAILED[why])
    } finally {
      setBusy(false)
    }
  }

  async function out() {
    setProblem(null)
    setBusy(true)
    try {
      await signOut()
    } catch {
      setProblem('Could not sign out. Try again in a moment.')
      setBusy(false)
    }
  }

  return (
    <section className="page">
      <Paper tape>
        <h1>
          Your <Highlight>account</Highlight>
        </h1>
        <div role="region" aria-label="Your account" className="account-card">
          <dl>
            <dt>Email</dt>
            <dd>{me.email}</dd>
            <dt>Roles</dt>
            <dd>
              <ul className="chips">
                {me.roles.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </dd>
            <dt>Ways to sign in</dt>
            <dd>
              <ul>
                {me.identities.map((i, k) => (
                  <li key={`${i.kind}-${k}`}>{methodText(i)}</li>
                ))}
              </ul>
            </dd>
          </dl>
        </div>
        {problem && (
          <p role="alert" className="notice notice-bad">
            {problem}
          </p>
        )}
        {added && (
          <p role="status" className="notice notice-good">
            Passkey added.
          </p>
        )}
        <div className="desk-options">
          <Button onClick={addPasskey} disabled={busy || !passkeysSupported()}>
            Add a passkey
          </Button>
          <Button primary onClick={out} disabled={busy}>
            Sign out
          </Button>
          <Link to="/" className="back-link">
            Back to the campus
          </Link>
        </div>
      </Paper>
    </section>
  )
}
