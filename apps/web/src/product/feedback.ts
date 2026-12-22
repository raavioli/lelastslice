// Where the comment card goes (docs/specs/product-page.md, "Tell us what you think"). The address is a build value,
// VITE_FEEDBACK_ADDRESS, and no source file holds one: feedback.test.ts scans for it.

/** The address this build was given, trimmed; null when it was given none or only spaces. */
export function feedbackAddress(): string | null {
  const value = String(import.meta.env.VITE_FEEDBACK_ADDRESS ?? '').trim()
  return value === '' ? null : value
}

const SUBJECT = 'Le Last Slice pilot feedback'

/** The link that opens the learner's own mail app, with the subject filled in. */
export const feedbackHref = (address: string): string => `mailto:${address}?subject=${encodeURIComponent(SUBJECT)}`
