// @ts-nocheck
import { describe, expect, it } from 'vitest'
import src from '../src/client-entry.js?raw'
import strings from '../public/strings.json'

/* The finish screen looks up LIVERIES[track]. With 13 paint jobs and 15
   circuits that threw on the three new ones and froze the results screen. These
   tests keep the two tables in step. */
describe('livery table', () => {
  it('has at least one paint job per circuit', () => {
    const m = src.match(/const LIVERIES = \[([\s\S]*?)\n\];/)
    expect(m, 'LIVERIES array missing').toBeTruthy()
    const rows = [...m![1].matchAll(/\{name:/g)].length
    expect(rows).toBeGreaterThanOrEqual(strings.tracks.length)
  })

  it('guards the results lookup with a fallback', () => {
    expect(src).toMatch(/LIVERIES\[track\] \? LIVERIES\[track\]\.name :/)
  })
})
