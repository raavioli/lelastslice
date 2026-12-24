// The road network as data: two trunks and half of ring road 1, fixed on the peninsula. Nothing is drawn here.
import { describe, expect, it } from 'vitest'
import { roadNetwork } from './network'

// LLS-171 slice 1, spec section 4 "Roads": the network of the peninsula is fixed data, whatever slots are shown.
describe('the road network of the peninsula', () => {
  it('is exactly six roads: both trunks and half of ring road 1, with no half and no ring above 1', () => {
    const net = roadNetwork()
    expect(net.reach).toBe(1)
    expect(net.rings).toEqual([1])
    expect(net).not.toHaveProperty('half')
    expect(net.roads.map((r) => [r.id, r.kind, r.axis, r.at, r.from, r.to])).toEqual([
      ['trunk/x', 'trunk', 'x', 0, -132, 114],
      ['trunk/y', 'trunk', 'y', 0, -206, 93],
      ['ring/1/x/low', 'ring', 'x', -64, -64, 0],
      ['ring/1/y/low', 'ring', 'y', -64, -64, 0],
      ['ring/1/x/high', 'ring', 'x', 64, 0, 64],
      ['ring/1/y/high', 'ring', 'y', 64, 0, 64],
    ])
  })

  it('is the same however it is read twice', () => {
    expect(roadNetwork()).toEqual(roadNetwork())
  })
})
