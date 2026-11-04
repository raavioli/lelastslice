// The seasons remote: channel n shows season n of the open course.

export type RemoteState = { channel: number; count: number; buffer: string; guide: boolean }

export type RemoteAction =
  | { type: 'up' }
  | { type: 'down' }
  | { type: 'digit'; d: number }
  | { type: 'ok' } // commit typed digits now
  | { type: 'flush' } // typing paused: commit typed digits
  | { type: 'set'; channel: number }
  | { type: 'guide'; open: boolean }

const clamp = (c: number, n: number) => Math.max(1, Math.min(n, Math.round(c)))

function commit(s: RemoteState, typed: string): RemoteState {
  const v = Number(typed)
  return v >= 1 && v <= s.count ? { ...s, channel: v, buffer: '' } : { ...s, buffer: '' }
}

export function remoteReducer(s: RemoteState, a: RemoteAction): RemoteState {
  switch (a.type) {
    case 'up':
      return { ...s, channel: (s.channel % s.count) + 1, buffer: '' }
    case 'down':
      return { ...s, channel: ((s.channel - 2 + s.count) % s.count) + 1, buffer: '' }
    case 'digit': {
      const typed = s.buffer + String(a.d)
      if (Number(typed) === 0) return { ...s, buffer: '' }
      // Tune now when no further digit could still name a channel.
      if (Number(typed) * 10 > s.count) return commit(s, typed)
      return { ...s, buffer: typed }
    }
    case 'ok':
    case 'flush':
      return s.buffer ? commit(s, s.buffer) : s
    case 'set':
      return { ...s, channel: clamp(a.channel, s.count), buffer: '', guide: false }
    case 'guide':
      return { ...s, guide: a.open, buffer: '' }
  }
}

const KEYS: Record<string, RemoteAction> = {
  PageUp: { type: 'up' },
  ']': { type: 'up' },
  PageDown: { type: 'down' },
  '[': { type: 'down' },
  Escape: { type: 'guide', open: false },
}

export function keyToAction(key: string): RemoteAction | null {
  return KEYS[key] ?? null
}

export const channelLabel = (channel: number, title: string) => `CH ${channel}: ${title}`
