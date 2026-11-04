import type { ButtonHTMLAttributes } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }

/** Sketch style button; defaults to type="button". */
export function Button({ primary = false, className = '', type = 'button', ...rest }: ButtonProps) {
  const cls = ['sketch-button', primary ? 'sketch-button-primary' : '', className].filter(Boolean).join(' ')
  return <button {...rest} type={type} className={cls} />
}
