// @ts-nocheck
import { describe, expect, it } from 'vitest'
import src from '../src/client-entry.js?raw'

/* Seat placement is back to the shipped behaviour: the first four karts place
   the driver from a wheel grip point, the four special bodies have explicit
   seats, and nothing measures or rescales anything at runtime. These tests pin
   that so a future "improvement" cannot quietly re-seat the whole roster. */
describe('driver seat placement', () => {
  it('places the original karts from a wheel grip point', () => {
    expect(src).toMatch(/wheel\.y \* KART_MODEL_SCALE - grip\.y \* s/)
  })

  it('keeps explicit seats for the four special bodies', () => {
    for (const model of [8, 9, 10, 11]) {
      expect(src).toMatch(new RegExp(`${model}:\\s*\\{y:`))
    }
  })

  it('has no runtime measurement or rescale of the driver', () => {
    expect(src).not.toMatch(/Seat auto-fit/)
    expect(src).not.toMatch(/const rimY = bb\.min\.y/)
    expect(src).not.toMatch(/\(kh \* 0\.95\) \/ dh/)
  })

  it('seats karts 05, 06 and 07 from one data table', () => {
    expect(src).toContain('const SEAT_NUDGE = {')
    expect(src).toContain('6: {z: -0.58, y: 0.22}')
    expect(src).toContain('7: {z: -0.28, y: 0.12}')
    expect(src).toContain("'7:3': 2.2")
    expect(src).toContain('nudge.z * k * perDriver')
    expect(src).toContain('nudge.y + liftExtra')
  })

  it('has no per-driver nudge table', () => {
    expect(src).not.toMatch(/const\s+nudge\s*=\s*\{\s*\d+\s*:/)
  })
})
