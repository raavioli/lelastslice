import { vi } from 'vitest'

// jsdom has no layout: give the map a 1280 x 760 box and a ResizeObserver
// that does nothing, so IsoCampus measures a size and draws. Pair with
// vi.restoreAllMocks() and vi.unstubAllGlobals() in afterEach.
export function stubMapLayout() {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, right: 1280, bottom: 760, width: 1280, height: 760, toJSON() {},
  } as DOMRect)
}
