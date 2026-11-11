// What an explicit sign out does to the device's progress. Two steps, because
// the clearing must wait until the server has really ended the session:
//   lastSync     (before logout): wait for the sync in flight, then make one
//                last push while the session still exists. Clears nothing.
//   afterSignOut (after logout):  clear only if logout succeeded; either way
//                let the sync runner go again.
// Kept apart from React so its timing can be tested directly.

export type LastSyncSteps = {
  userId: string | null
  /** Fires when sign out has given up waiting (see SIGN_OUT_WAIT_MS). */
  signal: AbortSignal
  pause: () => Promise<void>
  sync: (userId: string) => Promise<void>
}

export async function lastSync(a: LastSyncSteps): Promise<void> {
  await a.pause()
  if (a.userId === null || a.signal.aborted) return
  try {
    await a.sync(a.userId)
  } catch {
    // Offline or refused: unpushed rows stay (clearing keeps them).
  }
}

export type AfterSteps = {
  userId: string | null
  clear: (userId: string) => Promise<boolean>
  resume: () => void
}

/** A failed logout leaves the learner signed in, so their rows and owner stay. */
export async function afterSignOut(signedOut: boolean, a: AfterSteps): Promise<void> {
  try {
    if (signedOut && a.userId !== null) await a.clear(a.userId)
  } finally {
    a.resume()
  }
}
