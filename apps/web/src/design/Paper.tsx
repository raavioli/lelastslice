import type { HTMLAttributes } from 'react'
import { Tape } from './Tape'

type PaperProps = HTMLAttributes<HTMLDivElement> & { tape?: boolean; dough?: boolean }

/** A card with a wobbly sketch border. `tape` sticks washi tape on top. */
export function Paper({ tape = false, dough = false, className = '', children, ...rest }: PaperProps) {
  const cls = ['paper', dough ? 'paper-dough' : '', className].filter(Boolean).join(' ')
  return (
    <div {...rest} className={cls}>
      {tape && <Tape />}
      {children}
    </div>
  )
}
