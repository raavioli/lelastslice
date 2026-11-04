import type { ReactNode } from 'react'

/** Inline marker swipe behind text. */
export function Highlight({ children }: { children: ReactNode }) {
  return <span className="highlight">{children}</span>
}
