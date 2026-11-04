import { useLocation } from 'react-router'
import { ConfirmPage } from '../ConfirmPage'
import { RegistrarPage } from '../RegistrarPage'

/** The registration desk in a window: /registrar/confirm shows the confirm step, anything else the desk. */
export function RegistrationWindow() {
  const { pathname } = useLocation()
  return pathname === '/registrar/confirm' ? <ConfirmPage /> : <RegistrarPage />
}
