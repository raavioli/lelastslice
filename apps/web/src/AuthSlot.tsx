import { Link } from 'react-router'
import { useAuth } from './auth/AuthContext'

/** The header's account control: Sign in when signed out, the email initial in a sketch badge when signed in. */
export function AuthSlot() {
  const { state } = useAuth()
  if (state.status === 'loading') return null
  if (state.status === 'out') {
    return (
      <Link to="/registrar" className="sign-in">
        Sign in
      </Link>
    )
  }
  const email = state.me.email
  return (
    <Link to="/registrar" className="account-badge" aria-label={`Account: ${email}`} title={email}>
      <span aria-hidden="true">{(email.trim()[0] ?? '?').toUpperCase()}</span>
    </Link>
  )
}
