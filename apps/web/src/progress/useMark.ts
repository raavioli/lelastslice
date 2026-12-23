// The one way a button marks progress: as the signed in account (so the store can refuse a
// mark the device no longer belongs to, and any mark made signed out, which is not kept:
// decision-7), asking /api/me again when it does refuse, and off while a sign out is under
// way (a mark then would stop the clearing).
import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import type { Part } from './merge'
import { useProgressReady, useProgressStore } from './ProgressProvider'
import { SignedOutError, StaleSessionError } from './store'

/** What a learner who marks progress while signed out is told. */
export const SIGN_IN_TO_SAVE = 'Sign in to save your progress.'

export function useMark() {
  const store = useProgressStore()
  const ready = useProgressReady()
  const { state, refresh, signingOut } = useAuth()
  const [said, setSaid] = useState('')
  const userId = state.status === 'in' ? state.me.id : undefined
  return {
    /** False while the store may hold another account's rows or a sign out is running. */
    canMark: ready && !signingOut,
    /** Whether a mark can be saved at all: only an account keeps one, so a signed out learner is offered no mark button where it can be left out. */
    signedIn: state.status === 'in',
    /**
     * SIGN_IN_TO_SAVE after a mark was refused because nobody is signed in, else ''. Render it
     * in an always present status element: text inserted with its element is often not read out.
     */
    signInPrompt: state.status === 'out' ? said : '',
    mark: (course: string, episode: string, part: Part) =>
      store.mark(course, episode, part, new Date(), userId).catch((e) => {
        // Nobody is signed in, or this tab's idea of who is is out of date (another tab signed
        // out): nothing was saved; say so, and in the second case find out now. Cleared first
        // and set on the next frame, so a repeat refusal is announced again.
        if (e instanceof SignedOutError || e instanceof StaleSessionError) {
          setSaid('')
          requestAnimationFrame(() => setSaid(SIGN_IN_TO_SAVE))
        }
        if (e instanceof StaleSessionError) void refresh()
        throw e
      }),
  }
}
