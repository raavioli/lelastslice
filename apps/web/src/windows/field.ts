// What counts as a field inside a window: somewhere a learner types, or a list they pick from.
// One rule, shared by the keys that treat a field differently (Escape in WindowHost, Alt with the arrows in Window).

// Inputs with nothing to type and no list to pick from: a choice, a button, a slider.
const NOT_TYPED = new Set(['radio', 'checkbox', 'button', 'submit', 'reset', 'image', 'range', 'color', 'file', 'hidden'])

export function isField(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  if (el instanceof HTMLInputElement) return !NOT_TYPED.has(el.type)
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true
  // Text edited in place: the browser says whether it can be edited, so contenteditable="false" does not count.
  if (typeof el.isContentEditable === 'boolean') return el.isContentEditable
  // Only for the unit tests: jsdom does not implement isContentEditable, so there the nearest attribute answers,
  // as a browser would work it out. Without this every unit test would see text edited in place as no field at all.
  const host = el.closest('[contenteditable]')
  return host !== null && host.getAttribute('contenteditable')?.toLowerCase() !== 'false'
}
