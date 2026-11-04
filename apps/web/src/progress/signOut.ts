// What an explicit sign out does to the device's progress: wait for the sync
// in flight, make one last sync while the session still exists, then clear.
// Kept apart from React so its timing can be tested directly.

export type SignOutSteps = {
  userId: string | null
  /** Fires when sign out has given up waiting (see SIGN_OUT_WAIT_MS). */
  signal: AbortSignal
  pause: () => Promise<void>
  sync: (userId: string) => Promise<void>
  clear: (userId: string) => Promise<boolean>
}

export async function lastSyncAndClear(a: SignOutSteps): Promise<void> {
  await a.pause()
  if (a.userId === null || a.signal.aborted) return
  try {
    await a.sync(a.userId)
  } catch {
    // Offline or refused: unpushed rows stay (clearing keeps them).
  }
  // Sign out stopped waiting for us and went on; by now someone else may be signed in.
  if (a.signal.aborted) return
  await a.clear(a.userId)
}
