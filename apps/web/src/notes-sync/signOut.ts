// What an explicit sign out does to the device's notes (decision-10; backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md, section 5): a last
// push while the session still exists (lastSync, shared with progress), then, once the logout has succeeded, the wipe.
// A last push that failed leaves notes the server lacks, and then nothing is cleared (founder ruling 2026-11-05).
import type { NotesStore } from '../notesStore'
import { pendingChanges } from './merge'

export { afterSignOut, lastSync } from '../progress/signOut'

/**
 * Wipes the device copy unless the server lacks something it holds, or the device no longer belongs to `expectOwner`
 * (a sign out that finishes late must not clear the account that signed in since). True: wiped.
 */
export function clearNotesForSignOut(store: NotesStore, expectOwner: string): boolean {
  // Another tab may have saved a note this tab has not heard of; storage is what the wipe would drop.
  store.reload() // rule: sign-out-reads-storage-first
  if (store.meta().owner !== expectOwner) return false // rule: sign-out-clears-only-its-own-device
  if (pendingChanges(store.snapshot(), store.meta().pushed).length > 0) return false // rule: failed-last-push-clears-nothing
  store.clear()
  return true
}
