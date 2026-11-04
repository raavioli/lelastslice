import { describe, expect, it } from 'vitest'
import { channelLabel, keyToAction, remoteReducer, type RemoteAction, type RemoteState } from './remoteState'

const at = (channel: number, count = 20): RemoteState => ({ channel, count, buffer: '', guide: false })
const run = (s: RemoteState, ...as: RemoteAction[]) => as.reduce(remoteReducer, s)
const digits = (...ds: number[]) => ds.map((d): RemoteAction => ({ type: 'digit', d }))

describe('remote reducer', () => {
  it('channel up and down step one season and wrap around', () => {
    expect(run(at(1), { type: 'up' }).channel).toBe(2)
    expect(run(at(20), { type: 'up' }).channel).toBe(1)
    expect(run(at(1), { type: 'down' }).channel).toBe(20)
    expect(run(at(5), { type: 'down' }).channel).toBe(4)
  })

  it('tunes at once when no further digit could make a valid channel', () => {
    // 20 channels: "3" cannot start 30 or more, so it tunes to 3 straight away.
    expect(run(at(1), ...digits(3))).toMatchObject({ channel: 3, buffer: '' })
    // With 3 channels, "2" tunes at once.
    expect(run(at(1, 3), ...digits(2))).toMatchObject({ channel: 2, buffer: '' })
  })

  it('waits for a second digit when one could follow', () => {
    const one = run(at(4), ...digits(1))
    expect(one).toMatchObject({ channel: 4, buffer: '1' })
    expect(run(one, ...digits(2))).toMatchObject({ channel: 12, buffer: '' })
    expect(run(one, { type: 'ok' })).toMatchObject({ channel: 1, buffer: '' })
    expect(run(one, { type: 'flush' })).toMatchObject({ channel: 1, buffer: '' })
  })

  it('ignores a leading zero and channels that do not exist', () => {
    expect(run(at(4), ...digits(0))).toMatchObject({ channel: 4, buffer: '' })
    expect(run(at(4), ...digits(2, 5))).toMatchObject({ channel: 4, buffer: '' })
  })

  it('up and down drop half typed digits', () => {
    expect(run(at(4), ...digits(1), { type: 'up' })).toMatchObject({ channel: 5, buffer: '' })
  })

  it('opens and closes the guide; picking a channel from it closes it', () => {
    const open = run(at(2), { type: 'guide', open: true })
    expect(open.guide).toBe(true)
    expect(run(open, { type: 'guide', open: false }).guide).toBe(false)
    expect(run(open, { type: 'set', channel: 7 })).toMatchObject({ channel: 7, guide: false })
  })

  it('clamps a set channel into range', () => {
    expect(run(at(2), { type: 'set', channel: 99 }).channel).toBe(20)
    expect(run(at(2), { type: 'set', channel: 0 }).channel).toBe(1)
  })

  it('maps PageUp, PageDown, ] and [ to channel up and down, Escape closes the guide', () => {
    expect(keyToAction('PageUp')).toEqual({ type: 'up' })
    expect(keyToAction(']')).toEqual({ type: 'up' })
    expect(keyToAction('PageDown')).toEqual({ type: 'down' })
    expect(keyToAction('[')).toEqual({ type: 'down' })
    expect(keyToAction('Escape')).toEqual({ type: 'guide', open: false })
    expect(keyToAction('a')).toBeNull()
  })

  it('labels a channel like a TV', () => {
    expect(channelLabel(3, 'Season 3')).toBe('CH 3: Season 3')
  })
})
