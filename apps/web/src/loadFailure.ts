// The line a page shows when its request fails: the reason, then what the learner can do (docs/specs/episode-pages.md).

/** The reason with its trailing full stops and white space taken off, then the one next step. Firefox ends its own text with a full stop. */
export function withNextStep(message: string): string {
  const reason = message.replace(/[.\s]+$/, '') // rule: load-failure-has-one-full-stop
  const step = 'Check your connection, then reload the page.'
  return reason === '' ? step : `${reason}. ${step}` // rule: load-failure-ends-with-a-next-step
}
