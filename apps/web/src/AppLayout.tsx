import { useState, type ReactNode } from 'react'
import { Outlet } from 'react-router'
import { AuthProvider } from './auth/AuthContext'
import { AuthSlot } from './AuthSlot'
import { SketchDefs } from './design'
import { NotesSyncProvider } from './notes-sync/NotesSyncProvider' // rule: layout-mounts-the-provider
import { ProgressProvider } from './progress/ProgressProvider'
import { pickTagline } from './tagline'
import { Wordmark } from './Wordmark'

/** Header, main and footer around any content. */
export function Frame({ children }: { children: ReactNode }) {
  // One line per visit: picked once, kept while the page stays open.
  const [tagline] = useState(() => pickTagline())
  return (
    <div className="app">
      <SketchDefs />
      <header className="site-header">
        <Wordmark />
        <AuthSlot />
      </header>
      <main className="site-main">{children}</main>
      <footer className="site-footer">
        <p>{tagline}</p>
      </footer>
    </div>
  )
}

export function Layout() {
  return (
    <AuthProvider>
      <ProgressProvider>
        {/* The provider wraps every route, so a sign out (made on the Registrar page) runs the notes last push and wipe whichever route is mounted. */}
        <NotesSyncProvider>
          <Frame>
            <Outlet />
          </Frame>
        </NotesSyncProvider>
      </ProgressProvider>
    </AuthProvider>
  )
}
