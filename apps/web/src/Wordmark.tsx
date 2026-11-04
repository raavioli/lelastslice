import { Link } from 'react-router'

/** Inline pizza slice, drawn in the brand palette. */
export function SliceIcon({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false" className="slice-icon">
      <path d="M8 12 Q24 4 40 12 L25 44 Z" fill="var(--dough)" stroke="var(--ink)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M8 12 Q24 4 40 12 L38 17 Q24 10 10 17 Z" fill="#c98b3e" stroke="var(--ink)" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="20" cy="22" r="3.6" fill="var(--tomato)" stroke="var(--ink)" strokeWidth="1.5" />
      <circle cx="30" cy="24" r="3.6" fill="var(--tomato)" stroke="var(--ink)" strokeWidth="1.5" />
      <circle cx="25" cy="33" r="3" fill="var(--tomato)" stroke="var(--ink)" strokeWidth="1.5" />
      <path d="M22 28 l3 -3 l3 3 z" fill="var(--basil)" />
    </svg>
  )
}

export function Wordmark() {
  return (
    <Link to="/" className="wordmark">
      <SliceIcon />
      <span className="wordmark-text">
        Le Last <span className="wordmark-accent">Slice</span>
      </span>
    </Link>
  )
}
