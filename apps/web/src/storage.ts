// The browser's localStorage, or a substitute when the browser will not give it out. Some browsers throw a
// SecurityError at the mere reading of window.localStorage (every cookie blocked, for one); the campus must
// still open. The substitute lives in memory, so what is kept there lasts for the visit only.

class MemoryStorage implements Storage {
  private items = new Map<string, string>()
  get length() {
    return this.items.size
  }
  clear() {
    this.items.clear()
  }
  getItem(key: string) {
    return this.items.get(key) ?? null
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null
  }
  removeItem(key: string) {
    this.items.delete(key)
  }
  setItem(key: string, value: string) {
    this.items.set(key, String(value))
  }
}

let stand: Storage | undefined

/** window.localStorage as it is, or one shared storage held in memory when reading it throws. */
export function safeLocalStorage(): Storage {
  try {
    return window.localStorage
  } catch {
    return (stand ??= new MemoryStorage())
  }
}

/** For tests: forgets the substitute held in memory, which is otherwise one object for the life of the page. */
export function resetStandIn(): void {
  stand = undefined
}
