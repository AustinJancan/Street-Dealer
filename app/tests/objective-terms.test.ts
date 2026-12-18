// @ts-nocheck
import { describe, expect, it } from 'vitest'
import src from '../src/client-entry.js?raw'
import html from '../public/index.html?raw'

/* One vocabulary: gates are checkpoint arches, crates are item boxes. The data
   used to say "deliveries" for gates and "pickups" for crates, which is how the
   end of the game ended up asking for the wrong count. */
describe('objective vocabulary', () => {
  it('uses only gates and crates as objective ids', () => {
    const ids = [...src.matchAll(/goal: '(\w+)'/g)].map(m => m[1])
    expect(ids.length).toBeGreaterThan(0)
    expect([...new Set(ids)].sort()).toEqual(['crates', 'gates'])
  })

  it('maps objective ids to the historical state keys', () => {
    expect(src).toContain("goalStateKey = (goal) => (goal === 'gates' ? 'deliveries' : 'pickups')")
  })

  it('never shows the legacy words in HUD or results copy', () => {
    expect(html).not.toContain('<small>DELIVERIES</small>')
    expect(src).not.toContain("['DELIVERIES', state.deliveries]")
  })
})
