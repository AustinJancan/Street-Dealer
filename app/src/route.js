/* Every level owns its own circuit shape.
 *
 * The first version of the game drew each track from the same ellipse
 * (x = sin t * rx, z = cos t * rz) and only changed the aspect ratio and a
 * radial wobble, so every lap of every level turned the same way. Here each
 * circuit is its own closed loop: a corner polygon, rounded and resampled by
 * arc length. The levels now differ in where their straights are, which way
 * each corner turns and how tight it is.
 *
 * Every consumer (road ribbon, kerbs, gates, scenery scatter, minimap, hero
 * map) walks the route through routePoint(), so nothing else needs to know
 * about the shapes.
 */

/* Closed corner loops in world units. The first point is the start/finish,
   facing the second one. minR caps how tight a corner may get, so no level
   pinches the road into a hairpin thinner than the tarmac. */
export const ROUTES = [
  /* 0 · FROSTBITE PASS — long right sweepers, a left flick and a quick right-left */
  { minR: 20, points: [[0, 150], [120, 146], [196, 104], [212, 30], [188, -44], [140, -96], [86, -126], [34, -116], [10, -80], [-34, -86], [-96, -118], [-164, -104], [-202, -44], [-188, 40], [-142, 114], [-68, 148]] },

  /* 1 · TROPIC REEF — peanut: the waist hands the wheel back the other way */
  { minR: 19, points: [[0, 146], [88, 132], [150, 92], [162, 34], [118, 2], [92, -44], [44, -94], [-30, -114], [-94, -86], [-110, -32], [-152, 2], [-176, 64], [-126, 122], [-52, 146]] },

  /* 2 · NEON DOWNTOWN — street grid: straights, then square corners both ways */
  { minR: 19, points: [[0, 144], [146, 144], [146, -30], [60, -30], [60, -132], [-24, -132], [-24, -36], [-96, -36], [-96, 60], [-166, 60], [-166, 144]] },

  /* 3 · HARVEST LOOP — counter-clockwise ring with a hairpin hook off the back straight */
  { minR: 19, points: [[0, 150], [-90, 146], [-164, 116], [-196, 52], [-186, -14], [-140, -70], [-96, -96], [-56, -86], [-40, -44], [-4, -22], [40, -36], [62, -78], [68, -118], [122, -134], [180, -104], [204, -44], [206, 26], [178, 108], [104, 150]] },

  /* 4 · CANYON DUSK — flowing S: every corner hands the wheel back the other way */
  { minR: 21, points: [[0, 148], [-88, 140], [-168, 98], [-196, 32], [-176, -30], [-120, -64], [-96, -108], [-40, -132], [28, -136], [78, -104], [92, -56], [120, -16], [176, 10], [200, 66], [176, 124], [112, 150]] },

  /* 5 · AFTER MIDNIGHT — staircase downtown, alternating left and right 90s */
  { minR: 19, points: [[0, 142], [78, 142], [78, 84], [140, 84], [140, 26], [72, 26], [72, -34], [140, -34], [140, -96], [16, -96], [16, -42], [-52, -42], [-52, 10], [-124, 10], [-124, 74], [-70, 116], [-24, 142]] },

  /* 6 · PARADISE COVE — wide beach sweep, one hairpin round a rock and a long shore straight */
  { minR: 22, points: [[0, 152], [96, 150], [172, 116], [204, 54], [186, -14], [130, -50], [128, -104], [66, -138], [-10, -140], [-78, -116], [-146, -84], [-196, -20], [-198, 54], [-150, 116], [-74, 152]] },

  /* 7 · SUNSET BLVD — city blocks: long straights, four square corners, no zig-zag */
  { minR: 26, points: [[0, 152], [170, 152], [170, 64], [96, 64], [96, -20], [-90, -20], [-90, -108], [-190, -108], [-190, 40], [-120, 96], [-40, 152]] },

  /* 8 · CANOPY RUN — jungle: sweeping esses through the trees */
  /* 8 · CANOPY RUN — two lobes with a hairpin pocket on the north shoulder */
  { minR: 20, points: [[0, 235], [70, 192], [107, 127], [128, 74], [135, 24], [138, -24], [142, -82], [128, -153], [79, -217], [0, -243], [-79, -217], [-128, -153], [-142, -82], [-138, -24], [-138, 24], [-142, 82], [-128, 153], [-79, 216]] },

  /* 9 · CALDERA — volcano ring: two long climbs, a hairpin and a fast esses */
  { minR: 21, points: [[0, 150], [-84, 144], [-158, 110], [-192, 44], [-176, -26], [-118, -68], [-96, -118], [-30, -142], [44, -134], [92, -96], [110, -36], [150, 6], [190, 62], [172, 124], [104, 150]] },

  /* 10 · MOONSHOT — crater plain: one huge straight, then a set of wide crater arcs */
  { minR: 23, points: [[0, 150], [110, 144], [188, 96], [196, 20], [150, -40], [96, -64], [92, -118], [20, -144], [-60, -136], [-130, -96], [-176, -30], [-172, 56], [-120, 118], [-50, 148]] },

  /* 11 · RAINLINE — coastal sweep: long fast arcs down a wet shoreline */
  { minR: 22, points: [[0, 148], [96, 142], [168, 104], [196, 38], [176, -26], [118, -60], [104, -112], [34, -140], [-44, -138], [-118, -108], [-178, -56], [-196, 14], [-166, 92], [-90, 140]] },

  /* 12 · NEON TOKYO — added circuit, 1223 units, clearance 14.2 */
  { minR: 20, points: [[0, 207], [65, 180], [109, 130], [155, 89], [199, 35], [199, -35], [155, -89], [109, -130], [65, -180], [0, -207], [-65, -180], [-109, -130], [-155, -89], [-199, -35], [-199, 35], [-155, 89], [-109, 130], [-65, 180]] },/* 13 · SUMP LINE — added circuit, 1281 units, clearance 14.9 */
  { minR: 20, points: [[0, 223], [79, 191], [125, 125], [158, 65], [196, 0], [205, -85], [152, -152], [71, -171], [0, -169], [-71, -171], [-152, -152], [-205, -85], [-196, 0], [-158, 65], [-125, 125], [-79, 191]] },/* 14 · SOCAL SHORE — added circuit, 1172 units, clearance 13.7 */
  { minR: 20, points: [[0, 197], [84, 174], [143, 114], [172, 39], [172, -39], [143, -114], [84, -174], [0, -197], [-84, -174], [-143, -114], [-172, -39], [-172, 39], [-143, 114], [-84, 174]] },
  // 15 · Belmont Breakers. Pier straight, two sweeping headlands and a scalloped cove.
  {minR:38,points:[[-81,167],[6,168],[99,164],[173,137],[206,75],[179,16],[202,-50],[164,-124],[92,-158],[25,-127],[-45,-141],[-111,-173],[-177,-148],[-205,-69],[-174,14],[-191,90],[-155,147]].map(([x,z])=>[x*.91,z*.91])},

 {minR:27,points:[[0,150],[135,150],[185,95],[185,12],[70,0],[70,-65],[178,-86],[145,-165],[-68,-165],[-178,-90],[-165,35],[-84,39],[-83,150]].map(([x,z])=>[x*.86,z*.86])},
 {minR:32,points:[[0,175],[-100,145],[-195,60],[-131,-12],[-161,-112],[-52,-176],[41,-96],[159,-149],[209,-47],[112,28],[163,120],[89,147]].map(([x,z])=>[x*.86,z*.86])},
 {minR:24,points:[[0,201],[64,162],[90,67],[182,11],[119,-29],[155,-149],[43,-177],[0,-98],[-79,-179],[-160,-120],[-125,-30],[-184,60],[-70,84],[-51,170]].map(([x,z])=>[x*.86,z*.86])},
 {minR:33,points:[[0,140],[-91,183],[-178,134],[-200,35],[-109,-9],[-137,-95],[-48,-190],[56,-162],[53,-64],[153,-102],[210,-4],[150,114],[66,90]].map(([x,z])=>[x*.86,z*.86])},
];

const CACHE = new WeakMap();

function centripetal(p0, p1, p2, p3, t) {
  /* Barry-Goldman form of a centripetal Catmull-Rom segment: no cusps or
     overshoot even where the control points are unevenly spaced. */
  const d = (a, b) => Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), .5) || 1e-4;
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const tt = t1 + (t2 - t1) * t;
  const lerp = (a, b, ta, tb) => {
    const k = (tt - ta) / (tb - ta || 1e-6);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  const a1 = lerp(p0, p1, t0, t1), a2 = lerp(p1, p2, t1, t2), a3 = lerp(p2, p3, t2, t3);
  const b1 = lerp(a1, a2, t0, t2), b2 = lerp(a2, a3, t1, t3);
  return lerp(b1, b2, t1, t2);
}

/* Walk a closed polyline and redistribute n points evenly by arc length. */
function uniform(xs, zs, n) {
  const m = xs.length;
  const cum = new Float64Array(m + 1);
  for (let i = 1; i <= m; i++) {
    const a = (i - 1) % m, b = i % m;
    cum[i] = cum[i - 1] + Math.hypot(xs[b] - xs[a], zs[b] - zs[a]);
  }
  const total = cum[m];
  const ox = new Float64Array(n), oz = new Float64Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const target = i / n * total;
    while (j < m - 1 && cum[j + 1] < target) j++;
    const span = cum[j + 1] - cum[j] || 1e-6;
    const k = (target - cum[j]) / span;
    const a = j % m, b = (j + 1) % m;
    ox[i] = xs[a] + (xs[b] - xs[a]) * k;
    oz[i] = zs[a] + (zs[b] - zs[a]) * k;
  }
  return {xs: ox, zs: oz, total};
}

/* Pull the tightest corners open until every one of them respects minR, then
   re-space the points so the lap still runs at a constant speed. */
function relax(pts, n, minR) {
  let {xs, zs} = pts;
  for (let pass = 0; pass < 60; pass++) {
    const seg = 1;
    let worst = Infinity;
    const nx = Float64Array.from(xs), nz = Float64Array.from(zs);
    for (let i = 0; i < n; i++) {
      const a = (i - 1 + n) % n, b = (i + 1) % n;
      const ax = xs[a], az = zs[a], bx = xs[i], bz = zs[i], cx = xs[b], cz = zs[b];
      const v1x = bx - ax, v1z = bz - az, v2x = cx - bx, v2z = cz - bz;
      const l1 = Math.hypot(v1x, v1z) || 1e-6, l2 = Math.hypot(v2x, v2z) || 1e-6;
      const sinA = Math.abs(v1x * v2z - v1z * v2x) / (l1 * l2);
      const ang = Math.asin(Math.min(1, sinA));
      const r = ang < 1e-5 ? 1e6 : ((l1 + l2) * .5) / ang;
      worst = Math.min(worst, r);
      if (r < minR) {
        const k = Math.min(.8, (minR - r) / minR * .8);
        nx[i] = bx + ((ax + cx) * .5 - bx) * k;
        nz[i] = bz + ((az + cz) * .5 - bz) * k;
      }
    }
    const u = uniform(nx, nz, n);
    xs = u.xs; zs = u.zs;
    if (worst >= minR) break;
  }
  return uniform(xs, zs, n);
}

/* An open route is a street, not a circuit: it runs from one end to the other
   and never comes back. Sampled by arc length without wrapping, so distance
   maps straight onto the road for its whole length. */
function openTable(route, n) {
  const poly = route.points;
  const dense = [];
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i], b = poly[i + 1];
    const steps = 24;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  dense.push(poly[poly.length - 1]);
  const acc = [0];
  for (let i = 1; i < dense.length; i++) {
    acc.push(acc[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  }
  const total = acc[acc.length - 1];
  const xs = new Float64Array(n), zs = new Float64Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const d = total * i / (n - 1);
    while (j < acc.length - 2 && acc[j + 1] < d) j++;
    const seg = acc[j + 1] - acc[j] || 1e-6;
    const t = (d - acc[j]) / seg;
    xs[i] = dense[j][0] + (dense[j + 1][0] - dense[j][0]) * t;
    zs[i] = dense[j][1] + (dense[j + 1][1] - dense[j][1]) * t;
  }
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    minX = Math.min(minX, xs[i]); maxX = Math.max(maxX, xs[i]);
    minZ = Math.min(minZ, zs[i]); maxZ = Math.max(maxZ, zs[i]);
  }
  return {n, xs, zs, total, minX, maxX, minZ, maxZ, open: true};
}

function table(route, n = 900) {
  const cached = CACHE.get(route);
  if (cached) return cached;
  if (route.open) { const t = openTable(route, n); CACHE.set(route, t); return t; }
  const poly = route.points, per = poly.length;
  const steps = Math.max(n * 2, per * 40);
  const rawX = [], rawZ = [];
  for (let i = 0; i < steps; i++) {
    const u = i / steps * per;
    const i1 = Math.floor(u) % per, i0 = (i1 - 1 + per) % per, i2 = (i1 + 1) % per, i3 = (i1 + 2) % per;
    const p = centripetal(poly[i0], poly[i1], poly[i2], poly[i3], u - Math.floor(u));
    rawX.push(p[0]); rawZ.push(p[1]);
  }
  const seeded = uniform(Float64Array.from(rawX), Float64Array.from(rawZ), n);
  const out = relax(seeded, n, route.minR || 16);

  /* Keep the start/finish where the polygon puts it. */
  const start = poly[0];
  let si = 0, best = Infinity;
  for (let i = 0; i < n; i++) {
    const d = Math.hypot(out.xs[i] - start[0], out.zs[i] - start[1]);
    if (d < best) { best = d; si = i; }
  }
  const xs = new Float64Array(n), zs = new Float64Array(n);
  for (let i = 0; i < n; i++) { xs[i] = out.xs[(si + i) % n]; zs[i] = out.zs[(si + i) % n]; }

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    if (xs[i] < minX) minX = xs[i];
    if (xs[i] > maxX) maxX = xs[i];
    if (zs[i] < minZ) minZ = zs[i];
    if (zs[i] > maxZ) maxZ = zs[i];
  }
  const result = {n, xs, zs, total: out.total, minX, maxX, minZ, maxZ};
  CACHE.set(route, result);
  return result;
}

export function routeTotal(route) { return table(route).total; }
export function routeBounds(route) {
  const t = table(route);
  return {minX: t.minX, maxX: t.maxX, minZ: t.minZ, maxZ: t.maxZ, w: t.maxX - t.minX, h: t.maxZ - t.minZ};
}

/* f in [0,1) along the lap → point, forward tangent and left normal. */
export function routePoint(route, f) {
  const t = table(route);
  const n = t.n;
  const open = !!t.open;
  const gg = open ? Math.min(0.999999, Math.max(0, f)) : (((f % 1) + 1) % 1);
  const g = gg * n;
  const i = Math.floor(g) % n;
  const k = g - Math.floor(g);
  /* An open street must not interpolate back to its start: at the last sample
     the next index is the last one, not zero. */
  const j = t.open ? Math.min(n - 1, i + 1) : (i + 1) % n;
  const x = t.xs[i] + (t.xs[j] - t.xs[i]) * k;
  const z = t.zs[i] + (t.zs[j] - t.zs[i]) * k;
  const a = (i - 1 + n) % n, b = (j + 1) % n;
  let dx = t.xs[b] - t.xs[a], dz = t.zs[b] - t.zs[a];
  const len = Math.hypot(dx, dz) || 1e-6;
  dx /= len; dz /= len;
  return {x, z, dx, dz, nx: -dz, nz: dx, yaw: Math.atan2(dx, dz)};
}
