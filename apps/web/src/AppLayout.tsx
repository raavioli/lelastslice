import type { ReactNode } from 'react'
import { Outlet } from 'react-router'
import { AuthProvider } from './auth/AuthContext'
import { AuthSlot } from './AuthSlot'
import { SketchDefs } from './design'
import { Wordmark } from './Wordmark'

/** Header, main and footer around any content. */
export function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="app">
      <SketchDefs />
      <header className="site-header">
        <Wordmark />
        <AuthSlot />
      </header>
      <main className="site-main">{children}</main>
      <footer className="site-footer">
        <p>Le Last Slice. Hard ideas, served as pizza.</p>
      </footer>
    </div>
  )
}

export function Layout() {
  return (
    <AuthProvider>
      <Frame>
        <Outlet />
      </Frame>
    </AuthProvider>
  )
}
