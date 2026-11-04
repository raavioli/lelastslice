/** A strip of washi tape. Place inside a positioned parent such as Paper. */
export function Tape({ corner = false }: { corner?: boolean }) {
  return <span className={corner ? 'tape tape-corner' : 'tape'} aria-hidden="true" />
}
