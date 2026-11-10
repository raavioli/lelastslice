// A value that keeps its identity while its key is the same, so a memo or a
// cache keyed on identity does not rebuild for a copy with the same contents:
// the campus redraws its classrooms only when progress or bookmarks change.
import { useRef } from 'react'

export function useStable<T>(value: T, key: string): T {
  const ref = useRef<{ key: string; value: T } | null>(null)
  if (ref.current === null || ref.current.key !== key) ref.current = { key, value }
  return ref.current.value
}
