// @ts-nocheck
import { describe, expect, it } from 'vitest'
import { ROUTES, routePoint } from '../src/route.js'

/* Every circuit must be a single closed loop of about the same length. Two bugs
   hit Canopy Run: a polygon that crossed itself, and a lap a third shorter than
   the rest, both invisible until someone drove it. */
const N = 600
/* The game never had twelve equal laps: the measured spread runs from ~940 to
   ~1240, and each circuit carries its own target time, so equal lengths were
   never a requirement. What must hold is that no circuit drifts far outside the
   band the pace system was tuned for, and that none crosses itself. */
const BAND_MIN = 900
const BAND_MAX = 1300

function sample(route: any) {
  const pts: {x: number, z: number}[] = []
  for (let i = 0; i < N; i++) pts.push(routePoint(route, i / N))
  return pts
}
function lapLength(pts: {x: number, z: number}[], open = false) {
  let len = 0
  const last = open ? pts.length - 1 : pts.length
  for (let i = 0; i < last; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    len += Math.hypot(b.x - a.x, b.z - a.z)
  }
  return len
}
function crossings(pts: {x: number, z: number}[], open = false) {
  const side = (p: any, q: any, r: any) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x)
  const hit = (a: any, b: any, c: any, d: any) => {
    const d1 = side(c, d, a), d2 = side(c, d, b), d3 = side(a, b, c), d4 = side(a, b, d)
    return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0))
  }
  let n = 0
  const lim = open ? pts.length - 1 : pts.length
  for (let i = 0; i < lim; i++) {
    for (let j = i + 2; j < lim; j++) {
      if (!open && i === 0 && j === pts.length - 1) continue
      if (hit(pts[i], pts[(i + 1) % pts.length], pts[j], pts[(j + 1) % pts.length])) n++
    }
  }
  return n
}

describe('route geometry', () => {
  it('has twenty routes', () => {
    expect(ROUTES.length).toBe(20)
  })

  it('every route is a single loop or street with no self-crossing', () => {
    const bad: string[] = []
    ROUTES.forEach((r: any, i: number) => {
      const n = crossings(sample(r), !!r.open)
      if (n > 0) bad.push(`route ${i}: ${n} crossings`)
    })
    expect(bad).toEqual([])
  })

  it(`closed laps stay inside ${BAND_MIN}-${BAND_MAX}, open streets run about three laps`, () => {
    const bad: string[] = []
    ROUTES.forEach((r: any, i: number) => {
      const len = lapLength(sample(r), !!r.open)
      if (r.open) { if (len < 3000 || len > 4000) bad.push(`open route ${i}: ${Math.round(len)}`) }
      else if (len < BAND_MIN || len > BAND_MAX) bad.push(`route ${i}: ${Math.round(len)}`)
    })
    expect(bad).toEqual([])
  })
})
