import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from './auth/AuthContext'
import { ensureCsrf, verifyMagicLink } from './auth/client'
import { Button, Highlight, Paper } from './design'

// The token travels in the URL fragment, so it never reaches a server log or a
// referrer. Read it once, then take it out of the address bar.
function tokenFromHash(): string | null {
  const t = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('token')
  return t ? t : null
}

/**
 * "/registrar/confirm#token=...": the page the email link opens. Loading it
 * only reads the token; the link is used up by the button, never by the load
 * (a mail scanner that runs JavaScript must not burn it).
 */
export function ConfirmPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const [token] = useState(tokenFromHash)
  const [used, setUsed] = useState(false) // the server said the link is expired or used
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const posting = useRef(false)

  useEffect(() => {
    if (window.location.hash !== '') window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    void ensureCsrf()
  }, [])

  async function confirm() {
    if (token === null || posting.current) return
    posting.current = true
    setBusy(true)
    setProblem(null)
    try {
      const r = await verifyMagicLink(token)
      if (r.kind === 'ok') {
        signIn(r.me)
        void navigate('/registrar')
        return
      }
      setUsed(true)
    } catch {
      setProblem('Could not confirm your sign in. Try again in a moment.')
    }
    posting.current = false
    setBusy(false)
  }

  if (token === null || used) {
    return (
      <section className="page">
        <Paper tape>
          <h1>
            Link <Highlight>not working</Highlight>
          </h1>
          <p role="alert" className="notice notice-bad">
            This link has expired or was already used. Ask for a fresh one and it will work.
          </p>
          <Link to="/registrar" className="sketch-button sketch-button-primary">
            Request a new link
          </Link>
        </Paper>
      </section>
    )
  }

  return (
    <section className="page">
      <Paper tape>
        <h1>
          <Highlight>Confirm sign in</Highlight>
        </h1>
        <p>One tap finishes signing you in on this device.</p>
        {problem && (
          <p role="alert" className="notice notice-bad">
            {problem}
          </p>
        )}
        <Button primary onClick={confirm} disabled={busy}>
          Confirm sign in
        </Button>
      </Paper>
    </section>
  )
}
