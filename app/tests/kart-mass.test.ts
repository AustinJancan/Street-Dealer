// @ts-nocheck
import { describe, expect, it } from 'vitest'
import { KART_MASS, massOf } from '../src/logic.js'

/* The van is meant to shove harder than a normal kart. These keep the table and
   the helper honest so a future kart cannot silently inherit van weight. */
describe('kart mass', () => {
  it('gives every kart a positive mass', () => {
    expect(KART_MASS.length).toBeGreaterThanOrEqual(13)
    for (const m of KART_MASS) expect(m).toBeGreaterThan(0)
  })

  it('makes the van heavier than a standard kart', () => {
    const van = massOf(12)
    const standard = massOf(0)
    expect(van).toBeGreaterThan(standard)
    // a van bump must displace at least twice as far as a standard bump
    expect(3 * van).toBeGreaterThanOrEqual(2 * (3 * standard))
  })

  it('falls back to standard mass for an unknown kart', () => {
    expect(massOf(99)).toBe(1)
  })
})
