import * as THREE from 'three';

/* --------------------------------------------------------------------------
   Race roster, in three dimensions.

   The garage portraits are the reference art: each driver is a specific
   animal with their own kit and their own kart livery. The chase-cam models
   below are built from those portraits so the kart you pick in the menu is
   the kart you see on the grid.

   Everything here is built from rounded, bevelled forms rather than raw
   boxes: soft bodywork with clearcoat paint, lathed tyres with real rims, a
   rear delivery box badged with the house leaf, and a driver with a face,
   shoulders, gloves on the wheel and hair that reads from behind — which is
   the angle the chase camera actually gives you.
   -------------------------------------------------------------------------- */

/* ------------------------------------------------------------- environment */

/* A small painted sky is handed in by the world builder so paint, chrome and
   helmet glass pick up warm sunset reflections instead of flat grey. */
let ENV = null;
export function setKartEnvironment(tex) { ENV = tex; }

/* --------------------------------------------------------------- materials */

const matCache = new Map();
const geoCache = new Map();

function M(hex, o = {}) {
  const rough = o.rough ?? .7;
  const metal = o.metal ?? .04;
  const emissive = o.emissive || '#000000';
  const ei = o.ei ?? (o.emissive ? .6 : 0);
  const opacity = o.opacity ?? 1;
  const key = [hex, rough, metal, emissive, ei, opacity, o.cc ? 1 : 0, o.side || '', ENV ? 1 : 0, o.env ?? ''].join('|');
  if (matCache.has(key)) return matCache.get(key);
  const params = {
    color: hex,
    roughness: rough,
    metalness: metal,
    emissive,
    emissiveIntensity: ei,
    transparent: opacity < 1,
    opacity,
    side: o.side === 'double' ? THREE.DoubleSide : THREE.FrontSide,
    depthWrite: opacity >= 1
  };
  if (ENV) {
    params.envMap = ENV;
    params.envMapIntensity = o.env ?? (metal > .35 ? 1.1 : (o.cc ? .95 : .35));
  }
  const m = o.cc
    ? new THREE.MeshPhysicalMaterial(Object.assign({}, params, {clearcoat: .85, clearcoatRoughness: .18}))
    : new THREE.MeshStandardMaterial(params);
  matCache.set(key, m);
  return m;
}

/* ----------------------------------------------------------------- geometry */

const G = (key, make) => {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
};

const box = (w, h, d) => G(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
const ball = (r, w = 18, h = 12) => G(`s${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h));
const tube = (r, len, rs = 10, cs = 4) => G(`c${r}|${len}|${rs}`, () => new THREE.CapsuleGeometry(r, len, cs, rs));
const cylG = (rt, rb, h, seg = 14, open = false) =>
  G(`y${rt}|${rb}|${h}|${seg}|${open ? 1 : 0}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
const ring = (r, t, rad = 8, seg = 26, arc = Math.PI * 2) =>
  G(`t${r}|${t}|${rad}|${seg}|${arc}`, () => new THREE.TorusGeometry(r, t, rad, seg, arc));

/* A rounded solid: a rounded-rectangle profile extruded with a soft bevel, so
   the corners catch light the way moulded bodywork does. */
function round(w, h, d, r = .06) {
  return G(`r${w}|${h}|${d}|${r}`, () => {
    const rr = Math.max(.004, Math.min(r, w / 2 - .002, h / 2 - .002));
    const hw = w / 2, hh = h / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-hw + rr, -hh);
    shape.lineTo(hw - rr, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + rr);
    shape.lineTo(hw, hh - rr);
    shape.quadraticCurveTo(hw, hh, hw - rr, hh);
    shape.lineTo(-hw + rr, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - rr);
    shape.lineTo(-hw, -hh + rr);
    shape.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
    const bevel = Math.min(rr * .85, d * .3, .05);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(.004, d - bevel * 2),
      bevelEnabled: bevel > .005,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      curveSegments: 5,
      steps: 1
    });
    g.translate(0, 0, -(d - bevel * 2) / 2);
    return g;
  });
}

/* Tyre: a lathed cross-section gives a rounded shoulder, not a tin can. */
function tireGeo(R, W) {
  return G(`tyre${R}|${W}`, () => {
    const p = [
      new THREE.Vector2(R * .56, -W / 2),
      new THREE.Vector2(R * .84, -W / 2 + .004),
      new THREE.Vector2(R * .97, -W * .33),
      new THREE.Vector2(R, -W * .14),
      new THREE.Vector2(R, W * .14),
      new THREE.Vector2(R * .97, W * .33),
      new THREE.Vector2(R * .84, W / 2 - .004),
      new THREE.Vector2(R * .56, W / 2)
    ];
    return new THREE.LatheGeometry(p, 24);
  });
}

function add(parent, geo, material, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  parent.add(mesh);
  return mesh;
}

const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/* A tapered limb stretched between two points: shoulders to elbows, elbows to
   hands, hips to knees. Capsules keep the silhouette soft. */
function limb(parent, from, to, r, material, rs = 10) {
  V1.fromArray(from);
  V2.fromArray(to);
  const dir = new THREE.Vector3().subVectors(V2, V1);
  const len = dir.length();
  const mesh = new THREE.Mesh(tube(r, Math.max(.01, +(len - r * 1.7).toFixed(3)), rs), material);
  mesh.position.copy(V1).addScaledVector(dir, .5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  parent.add(mesh);
  return mesh;
}

/* ----------------------------------------------------------------- textures */

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function numberTex(number, accent, ink) {
  return canvasTex(256, 160, (c, w, h) => {
    c.fillStyle = '#f6f8f2';
    c.fillRect(0, 0, w, h);
    c.fillStyle = accent;
    c.fillRect(0, 0, w, 16);
    c.fillRect(0, h - 16, w, 16);
    c.strokeStyle = accent;
    c.lineWidth = 8;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = ink || '#12140f';
    c.font = '800 104px "Barlow Condensed", Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(number, w / 2, h / 2 + 8);
  });
}

/* The house leaf, drawn as pointed leaflets so the delivery box reads even at
   chase-camera distance. */
function leafTex(col, bg) {
  return canvasTex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    if (bg) {
      c.fillStyle = bg;
      c.beginPath();
      c.arc(w / 2, h / 2, 118, 0, Math.PI * 2);
      c.fill();
    }
    c.save();
    c.translate(w / 2, h * .74);
    c.fillStyle = col;
    const leaflet = (ang, len, wid) => {
      c.save();
      c.rotate(ang);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-wid, -len * .42, 0, -len);
      c.quadraticCurveTo(wid, -len * .42, 0, 0);
      c.fill();
      c.restore();
    };
    const spread = [-.95, -.66, -.34, 0, .34, .66, .95];
    spread.forEach((a, i) => {
      const len = (Math.abs(a) < .01 ? 1 : 1 - Math.abs(a) * .42) * 92;
      leaflet(a, len, 20);
    });
    c.strokeStyle = col;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(0, 6);
    c.lineTo(0, 26);
    c.stroke();
    c.restore();
  });
}

function stripeTex(colors) {
  return canvasTex(64, 256, (c, w, h) => {
    const band = h / colors.length;
    colors.forEach((col, i) => {
      c.fillStyle = col;
      c.fillRect(0, i * band, w, band + 1);
    });
  });
}

/* Tie-dye: concentric wobbling rings, so the shirt has its own art instead of
   a flat fill. */
function tieDyeTex(base, a, b, c2) {
  return canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    const rings = [[a, 118], [b, 88], [c2, 58], [a, 32]];
    rings.forEach(([col, r], i) => {
      c.beginPath();
      for (let k = 0; k <= 64; k++) {
        const t = k / 64 * Math.PI * 2;
        const rr = r * (1 + Math.sin(t * 5 + i * 2.1) * .11);
        const x = w * .46 + Math.cos(t) * rr;
        const y = h * .52 + Math.sin(t) * rr;
        k ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.closePath();
      c.fillStyle = col;
      c.globalAlpha = .92;
      c.fill();
    });
    c.globalAlpha = 1;
  });
}

function smileyTex() {
  return canvasTex(128, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#ffd94a';
    c.beginPath();
    c.arc(w / 2, h / 2, 52, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2a1c05';
    c.beginPath();
    c.arc(w * .38, h * .42, 6, 0, Math.PI * 2);
    c.arc(w * .62, h * .42, 6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#2a1c05';
    c.lineWidth = 7;
    c.beginPath();
    c.arc(w / 2, h * .54, 22, .15 * Math.PI, .85 * Math.PI);
    c.stroke();
  });
}

function softShadowTexture() {
  return canvasTex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,.6)');
    g.addColorStop(.55, 'rgba(0,0,0,.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

/* ------------------------------------------------------------- the roster */

export const LOOKS = [
  {
    key: 'vex',
    species: 'mouse',
    fur: '#b98cff',
    furShade: '#8f63d8',
    ear: '#c9a6ff',
    earInner: '#e8dcff',
    hair: '#171319',
    hairStyle: 'dreads',
    headgear: 'vr',
    headgearColor: '#1a181e',
    eye: '#2b1d3a',
    sclera: '#f4ecff',
    lid: .62,
    cheek: '#ff9fd1',
    mechEars: true,
    accent: '#b98cff',
    outfit: 'hoodie',
    outfitColor: '#2c2c33',
    outfitTrim: '#b6ff4a',
    pants: '#24242a',
    shoes: '#141418',
    gloves: null,
    tail: 'long',
    kart: {body: '#33363c', accent: '#2b2f36', seat: '#24262b', trim: '#9dff3c', number: '07', exhausts: 2, wing: 'low'}
  },
  {
    key: 'trip',
    species: 'rodent',
    fur: '#3fe0d0',
    furShade: '#2aa79b',
    ear: '#2fbfb2',
    earInner: '#9ef7ec',
    hair: '#ffd94a',
    hairStyle: 'noodles',
    headgear: 'capBack',
    headgearColor: '#7d5cff',
    eye: '#ff2f5e',
    sclera: '#ff9db4',
    lid: .74,
    cheek: '#ff8fb2',
    mechEars: true,
    stickers: true,
    accent: '#3fe0d0',
    outfit: 'puffer',
    outfitColor: '#ff7a9c',
    outfitTrim: '#ff9a3d',
    pants: '#2b2340',
    shoes: '#f2f2ea',
    gloves: '#7d5cff',
    tail: 'long',
    kart: {body: '#ff7a3d', accent: '#ff5f9e', seat: '#6a44d8', trim: '#c76bff', number: '23', exhausts: 2, wing: 'tall'}
  },
  {
    key: 'braidz',
    species: 'mole',
    fur: '#2b2b30',
    furShade: '#1d1d22',
    ear: '#3a3a42',
    earInner: '#6a6a78',
    hair: '#ff9ec4',
    hairStyle: 'braids',
    headgear: 'helmetOpen',
    headgearColor: '#0d0d10',
    eye: '#1b1420',
    sclera: '#ffd7e0',
    lid: .7,
    cheek: '#c96b8a',
    bead: '#e8c15a',
    accent: '#c5fa4b',
    outfit: 'suit',
    outfitColor: '#15151a',
    outfitTrim: '#c5fa4b',
    pants: '#15151a',
    shoes: '#0f0f12',
    gloves: '#101014',
    tail: 'short',
    kart: {body: '#141418', accent: '#c5fa4b', seat: '#101014', trim: '#c5fa4b', number: '02', exhausts: 3, wing: 'tall'}
  },
  {
    key: 'static',
    species: 'bot',
    fur: '#1d1d21',
    furShade: '#141417',
    ear: '#26262c',
    earInner: '#4a4a54',
    hair: '#141417',
    hairStyle: 'dreadTips',
    headgear: 'capBack',
    headgearColor: '#e8342f',
    eye: '#ffd94a',
    sclera: '#ff6f8f',
    lid: .76,
    cheek: '#a3403f',
    mechEars: true,
    scouter: '#ff9ad5',
    accent: '#ff6b8a',
    outfit: 'stripes',
    outfitColor: '#3f7fd6',
    outfitTrim: '#ffd54a',
    pants: '#20202a',
    shoes: '#f4f4ef',
    gloves: '#141418',
    tail: 'stub',
    kart: {body: '#2f6fd0', accent: '#ffd54a', seat: '#2f6fd0', trim: '#ff6b8a', number: '45', exhausts: 3, wing: 'tall', graffiti: true}
  }
];

/* Rivals reuse the same builder with their own single-colour kit, so the
   grid stays consistent: dark suit, team helmet, team kart. */
export function rivalLook(i, name, accent) {
  const base = LOOKS[(i + 1) % LOOKS.length];
  return {
    key: 'rival' + i,
    name,
    species: i === 1 ? 'mouse' : 'rodent',
    fur: accent,
    furShade: '#20262b',
    ear: accent,
    earInner: '#f0f6ff',
    hair: '#1a1a20',
    hairStyle: 'none',
    headgear: 'helmetOpen',
    headgearColor: accent,
    eye: '#121820',
    cheek: '#ffffff',
    accent,
    outfit: 'suit',
    outfitColor: '#1b2228',
    outfitTrim: accent,
    pants: '#1b2228',
    shoes: '#151a1e',
    gloves: '#151a1e',
    tail: i === 1 ? 'short' : 'long',
    base,
    kart: {body: '#2a3138', accent, seat: '#1c2228', trim: accent, number: String(30 + i * 7), exhausts: 2, wing: 'low'}
  };
}

/* -------------------------------------------------------------- kart parts */

/* Wheel assembly. Everything is built along +Y and then tilted onto the axle,
   so spinning the group about X rolls the tyre. */
function wheel(k, R, W, front, isPlayer) {
  const spin = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.rotation.z = Math.PI / 2;
  spin.add(tilt);

  const rubber = M('#101216', {rough: .96, metal: .02});
  const rimMetal = M(front ? '#c9d3da' : '#dfe7ec', {rough: .22, metal: .95});
  const rimPaint = M(k.kart.accent, {rough: .3, metal: .55, cc: true});

  add(tilt, tireGeo(R, W), rubber);
  add(tilt, ring(R * .995, .012, 4, 26), rubber, [0, W * .3, 0], [Math.PI / 2, 0, 0]);
  add(tilt, ring(R * .995, .012, 4, 26), rubber, [0, -W * .3, 0], [Math.PI / 2, 0, 0]);
  add(tilt, cylG(R * .64, R * .64, W * .9, 20), rimMetal);
  add(tilt, cylG(R * .4, R * .4, W * .96, 18), rimPaint);

  const spokes = front ? 4 : 5;
  for (let i = 0; i < spokes; i++) {
    const a = i / spokes * Math.PI * 2;
    add(tilt, round(R * .5, W * .62, .06, .02), rimMetal,
      [Math.cos(a) * R * .3, 0, Math.sin(a) * R * .3], [0, -a, 0]);
  }
  add(tilt, cylG(R * .17, R * .2, W * 1.02, 14), rimMetal);
  add(tilt, ball(R * .09, 12, 8), M('#0e1116', {rough: .4, metal: .8}), [0, W * .5, 0]);
  if (isPlayer) {
    add(tilt, ring(R * .42, .014, 6, 22), M(k.kart.trim, {emissive: k.kart.trim, ei: .5}), [0, W * .47, 0], [Math.PI / 2, 0, 0]);
  }
  spin.userData.front = !!front;
  weld(tilt);
  return spin;
}

function chassis(k, isPlayer, hi) {
  const g = new THREE.Group();
  const paint = M(k.kart.body, {rough: .16, metal: .42, cc: true, env: 1.6});
  const accent = M(k.kart.accent, {rough: .24, metal: .38, cc: true, emissive: k.kart.accent, ei: .12, env: 1.4});
  const trim = M(k.kart.trim, {rough: .34, metal: .25, emissive: k.kart.trim, ei: .6, env: 1});
  const seat = M(k.kart.seat, {rough: .86, metal: .05});
  const dark = M('#15171b', {rough: .58, metal: .35});
  const carbon = M('#1c1f25', {rough: .4, metal: .6});
  const chrome = M('#dbe4ea', {rough: .08, metal: 1});
  const lens = M('#fff2c4', {rough: .12, metal: .1, emissive: '#fff0bd', ei: .9});
  const tail = M('#ff2f24', {rough: .3, metal: .1, emissive: '#ff3b2c', ei: .8});

  /* ---- floor pan + tub ---- */
  add(g, round(1.9, .12, 3.16, .08), carbon, [0, .3, 0]);
  add(g, round(1.5, .3, 2.62, .1), dark, [0, .41, -.02]);
  add(g, round(1.3, .46, 2.24, .19), paint, [0, .62, -.05]);
  add(g, round(1.18, .1, 1.9, .05), accent, [0, .85, -.05]);       // painted deck
  add(g, round(.5, .028, 1.7, .014), trim, [-.2, .9, -.1]);        // racing stripes
  add(g, round(.5, .028, 1.7, .014), trim, [.2, .9, -.1]);

  /* ---- nose ---- */
  add(g, round(1.26, .34, 1.16, .16), paint, [0, .58, 1.4]);
  add(g, round(.88, .25, .5, .12), accent, [0, .55, 1.94]);
  add(g, round(1.9, .07, .3, .035), accent, [0, .39, 2.02]);
  add(g, cylG(.085, .085, 1.84, 12), trim, [0, .48, 2.06], [0, 0, Math.PI / 2]);
  const nosePlate = add(g, new THREE.PlaneGeometry(.82, .46), new THREE.MeshBasicMaterial({map: numberTex(k.kart.number, k.kart.accent)}), [0, .755, 1.63], [-Math.PI / 2 + .12, 0, 0]);
  nosePlate.material.side = THREE.DoubleSide;

  /* headlights + intake */
  for (const s of [-1, 1]) {
    add(g, ball(.09, 12, 8), lens, [s * .44, .6, 1.92], [0, 0, 0], [1.3, .75, .6]);
    add(g, ring(.095, .014, 6, 16), chrome, [s * .44, .6, 1.9], [0, Math.PI / 2, 0], [1.2, 1, 1]);
  }
  add(g, round(.5, .16, .1, .05), dark, [0, .78, 1.9]);

  /* ---- side pods ---- */
  for (const s of [-1, 1]) {
    add(g, round(.5, .46, 1.62, .19), paint, [s * .98, .58, .04]);
    add(g, round(.52, .07, 1.28, .035), accent, [s * .98, .8, .04]);
    add(g, round(.34, .22, .22, .08), dark, [s * .98, .58, .78]);      // intake mouth
    add(g, round(.3, .12, .12, .05), carbon, [s * .86, .58, .9]);
    if (hi) {
      add(g, round(.06, .05, .8, .02), trim, [s * 1.2, .65, -.02]);
    }
    /* team number, readable from the chase cam */
    const plate = add(g, new THREE.PlaneGeometry(.8, .42),
      new THREE.MeshBasicMaterial({map: numberTex(k.kart.number, k.kart.accent)}),
      [s * 1.235, .58, -.05], [0, s * Math.PI / 2, 0]);
    plate.material.side = THREE.DoubleSide;
  }

  /* ---- spray-tag livery ---- */
  if (k.kart.graffiti) {
    const tag = new THREE.MeshBasicMaterial({map: graffitiTex(), transparent: true, depthWrite: false});
    for (const s of [-1, 1]) {
      add(g, new THREE.PlaneGeometry(.46, .34), tag, [s * 1.238, .61, .34], [0, s * Math.PI / 2, 0]);
    }
    add(g, new THREE.PlaneGeometry(.5, .3), tag, [0, .78, 1.62], [-Math.PI / 2 + .12, 0, 0]);
  }

  /* ---- rear deck, engine, exhausts ---- */
  add(g, round(1.22, .24, .8, .1), paint, [0, .84, -1.16]);
  add(g, round(.82, .42, .56, .09), dark, [0, .92, -1.28]);
  add(g, round(.6, .1, .34, .03), chrome, [0, 1.14, -1.24]);
  const pipes = k.kart.exhausts || 2;
  for (let i = 0; i < pipes; i++) {
    const x = pipes === 1 ? 0 : -.42 + (i * .84) / (pipes - 1);
    add(g, cylG(.082, .082, .5, 12), chrome, [x, 1.0, -1.6], [Math.PI / 2, 0, 0]);
    add(g, cylG(.1, .1, .1, 14), chrome, [x, 1.0, -1.86], [Math.PI / 2, 0, 0]);
    add(g, cylG(.07, .07, .02, 12), M('#0b0c0f', {rough: .9}), [x, 1.0, -1.91], [Math.PI / 2, 0, 0]);
  }
  add(g, round(.9, .05, .5, .02), carbon, [0, 1.16, -1.3]);

  /* ---- rear wing ---- */
  const wingY = k.kart.wing === 'tall' ? 1.72 : 1.56;
  add(g, round(1.95, .08, .44, .04), accent, [0, wingY, -1.94], [-.08, 0, 0]);
  add(g, round(1.86, .05, .3, .02), trim, [0, wingY + .07, -1.93], [-.08, 0, 0]);
  for (const s of [-1, 1]) {
    add(g, round(.07, .36, .46, .03), paint, [s * .95, wingY, -1.94]);
    add(g, cylG(.048, .048, wingY - .96, 10), carbon, [s * .8, (wingY + .96) / 2, -1.9]);
    add(g, round(.14, .06, .34, .02), carbon, [s * .8, .97, -1.86]);
  }
  add(g, cylG(.085, .085, 1.86, 12), accent, [0, .52, -2.0], [0, 0, Math.PI / 2]);

  /* ---- cockpit: seat, wheel, dash ---- */
  add(g, round(.9, .14, .68, .08), seat, [0, .85, -.42]);
  add(g, round(.86, .62, .16, .08), seat, [0, 1.12, -.74], [-.14, 0, 0]);
  add(g, round(.46, .18, .18, .08), seat, [0, 1.42, -.79], [-.14, 0, 0]);
  for (const s of [-1, 1]) {
    add(g, round(.13, .38, .56, .06), seat, [s * .42, 1.0, -.4], [0, 0, s * .04]);
    add(g, round(.11, .24, .14, .04), seat, [s * .36, 1.32, -.72], [-.14, 0, 0]);
  }
  add(g, round(.5, .11, .2, .05), dark, [0, 1.08, .74]);
  limb(g, [0, 1.02, .76], [0, 1.19, .54], .042, carbon, 8);
  const steer = add(g, ring(.235, .05, 10, 24), M('#1a1c21', {rough: .5}), [0, 1.19, .52], [-.52, 0, 0]);
  add(g, ball(.075, 12, 8), accent, [0, 1.19, .52]);
  for (let i = 0; i < 3; i++) {
    const a = -.9 + i * .9;
    add(g, round(.42, .05, .035, .02), M('#15171b', {rough: .5}), [Math.sin(a) * .1, 1.18 + Math.cos(a) * .1, .56], [-.52, 0, a]);
  }
  steer.userData.steer = true;

  /* ---- delivery box: the reason this kart exists ---- */
  const boxMat = M('#8dff5a', {rough: .3, metal: .16, cc: true, env: 1.1});
  const boxDark = M('#20401c', {rough: .55, metal: .2});
  const boxTrim = M('#d8ffb8', {rough: .35, metal: .1, emissive: '#b6ff4a', ei: .18});
  /* the cooler rides on a bolted rack, not in mid air */
  add(g, round(.96, .07, .7, .02), carbon, [0, .99, -1.44]);
  for (const s of [-1, 1]) add(g, round(.09, .22, .34, .02), carbon, [s * .34, .9, -1.44]);
  add(g, round(.9, .66, .58, .1), boxMat, [0, 1.27, -1.44]);
  add(g, round(.96, .11, .64, .05), boxDark, [0, 1.62, -1.44]);
  add(g, round(.22, .07, .18, .02), boxTrim, [0, 1.57, -1.73]);
  const badgeMat = new THREE.MeshBasicMaterial({map: leafTex('#12370f', 'rgba(255,255,255,.16)'), transparent: true, depthWrite: false});
  const badge = add(g, new THREE.PlaneGeometry(.48, .48), badgeMat, [0, 1.3, -1.742], [0, 0, 0]);
  badge.material.side = THREE.DoubleSide;
  for (const s of [-1, 1]) {
    add(g, round(.05, .6, .62, .02), boxDark, [s * .38, 1.27, -1.44]);
    const p = add(g, new THREE.PlaneGeometry(.3, .19),
      new THREE.MeshBasicMaterial({map: numberTex(k.kart.number, k.kart.accent)}),
      [s * .452, 1.27, -1.44], [0, s * Math.PI / 2, 0]);
    p.material.side = THREE.DoubleSide;
  }
  if (hi) {
    add(g, round(.64, .05, .03, .015), M('#f4f7f2', {rough: .5}), [0, 1.45, -1.74]);
  }

  /* ---- antenna + flag, mirrors ---- */
  add(g, cylG(.014, .019, .82, 6), carbon, [-.62, 1.5, -1.72]);
  add(g, new THREE.PlaneGeometry(.28, .16), M(k.kart.accent, {side: 'double', emissive: k.kart.accent, ei: .4}), [-.48, 1.82, -1.72], [0, .3, 0]);
  for (const s of [-1, 1]) {
    add(g, cylG(.018, .018, .22, 6), carbon, [s * .6, .92, .66], [0, 0, s * .9]);
    add(g, round(.16, .1, .07, .03), accent, [s * .68, 1.0, .66]);
  }

  /* ---- wheels ---- */
  const wheels = {front: [], rear: []};
  const axles = [
    [-.99, 1.28, .35, .27, true], [.99, 1.28, .35, .27, true],
    [-1.0, -1.22, .45, .38, false], [1.0, -1.22, .45, .38, false]
  ];
  for (const [x, z, R, W, front] of axles) {
    const w = wheel(k, R, W, front, isPlayer);
    if (front) {
      /* steering pivot outside the spin group, so turning and rolling never
         fight over the same rotation */
      const pivot = new THREE.Group();
      pivot.userData.noMerge = true;
      pivot.position.set(x, R, z);
      pivot.add(w);
      g.add(pivot);
      wheels.front.push({spin: w, pivot});
    } else {
      w.userData.noMerge = true;
      w.position.set(x, R, z);
      g.add(w);
      wheels.rear.push(w);
    }
    /* suspension arm so the wheel is attached to something */
    limb(g, [x * .62, .52, z], [x * .96, R + .02, z], .03, carbon, 6);
    limb(g, [x * .62, .72, z + (front ? -.28 : .3)], [x * .96, R + .02, z], .028, carbon, 6);
  }

  /* ---- ground shadow + glow ---- */
  const glow = add(g, new THREE.RingGeometry(1.30, 2.35, 30),
    new THREE.MeshBasicMaterial({color: k.kart.accent, transparent: true, opacity: isPlayer ? .26 : .12, depthWrite: false, side: THREE.DoubleSide}),
    [0, .055, 0], [-Math.PI / 2, 0, 0]);
  glow.material.depthWrite = false;

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 24),
    new THREE.MeshBasicMaterial({map: softShadowTexture(), transparent: true, opacity: .62, depthWrite: false})
  );
  shadow.position.set(0, .04, 0);
  shadow.rotation.set(-Math.PI / 2, 0, 0);
  shadow.material.depthWrite = false;
  g.add(shadow);

  g.userData.wheels = wheels;
  return g;
}

/* ------------------------------------------------------------------ rider */

function heartTex() {
  return canvasTex(128, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#ff5f93';
    c.beginPath();
    c.moveTo(w / 2, h * .82);
    c.bezierCurveTo(w * .06, h * .52, w * .18, h * .16, w / 2, h * .34);
    c.bezierCurveTo(w * .82, h * .16, w * .94, h * .52, w / 2, h * .82);
    c.fill();
  });
}

function dotTex() {
  return canvasTex(64, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#a45cff';
    c.beginPath();
    c.arc(w / 2, h / 2, 26, 0, Math.PI * 2);
    c.fill();
  });
}

function graffitiTex() {
  return canvasTex(256, 192, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const cols = ['#ff3b8d', '#7a3ff2', '#22d3ee', '#ffd54a', '#ff5f3b'];
    for (let i = 0; i < 5; i++) {
      c.strokeStyle = cols[i % cols.length];
      c.lineWidth = 11 - i;
      c.lineCap = 'round';
      c.beginPath();
      const y = 42 + i * 26;
      c.moveTo(22, y);
      c.bezierCurveTo(80, y - 32, 150, y + 30, 234, y - 6);
      c.stroke();
    }
    c.save();
    c.translate(w / 2, h / 2 + 8);
    c.rotate(-.09);
    c.font = '900 66px "Barlow Condensed", Impact, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 10;
    c.strokeStyle = '#101014';
    c.strokeText('WEXY', 0, 0);
    c.fillStyle = '#ffe14a';
    c.fillText('WEXY', 0, 0);
    c.restore();
    c.fillStyle = 'rgba(255,59,141,.85)';
    for (let i = 0; i < 6; i++) c.fillRect(32 + i * 34, 124 + (i % 3) * 8, 5, 20 + (i % 4) * 10);
  });
}

function ears(g, k) {
  const mech = !!k.mechEars;
  if (k.species === 'mouse' || k.species === 'rodent' || k.species === 'bot') {
    const r = k.species === 'bot' ? .215 : k.species === 'mouse' ? .205 : .18;
    for (const s of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(s * .2, .19, -.02);
      ear.rotation.set(-.12, 0, s * .26);
      add(ear, ball(r, 18, 12), M(k.ear, {rough: mech ? .42 : .72, metal: mech ? .38 : .03, cc: mech}), [0, 0, 0], [0, 0, 0], [1, 1, .48]);
      add(ear, ball(r * .66, 14, 10), M(k.earInner, {rough: .8}), [0, 0, .016], [0, 0, 0], [1, 1, .32]);
      if (mech) {
        /* panel lines, vent slats and an aerial: the sheets give these drivers
           little machines for ears, not fur */
        for (let i = 0; i < 3; i++) {
          add(ear, round(r * 1.15, .018, .028, .008), M('#0c0d11', {rough: .7}), [0, -.05 + i * .05, .05]);
        }
        add(ear, ring(r * .95, .016, 5, 18), M('#0c0d11', {rough: .55, metal: .5}), [0, 0, .02], [0, 0, 0], [1, 1, .5]);
        add(ear, cylG(.022, .028, .16, 8), M('#aab4c0', {metal: .9, rough: .22}), [0, r * .52, -.01], [0, 0, s * .18]);
      }
      g.add(ear);
    }
  } else {
    for (const s of [-1, 1]) {
      add(g, ball(.085, 12, 8), M(k.ear, {rough: .82}), [s * .23, .12, -.03], [0, 0, s * .34], [1, 1.15, .6]);
      add(g, ball(.045, 10, 8), M(k.earInner, {rough: .9}), [s * .23, .12, .01], [0, 0, s * .34], [1, 1, .4]);
    }
  }
}

function hair(g, k, hi) {
  const col = M(k.hair, {rough: .74, metal: k.key === 'static' ? .25 : .04});
  const bead = M(k.bead || '#ff3b3b', {rough: .3, metal: .35, emissive: k.bead || '#ff3b3b', ei: .2});
  if (k.hairStyle !== 'none') {
    /* a mass of hair behind the crown, so a driver still reads as a character
       from the chase camera instead of a bare helmet */
    add(g, ball(.272, 22, 14), col, [0, .02, -.13], [0, 0, 0], [1.02, .97, .84]);
  }
  if (k.hairStyle === 'dreads' || k.hairStyle === 'dreadTips') {
    const n = hi ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const a = -1.35 + (i / (n - 1)) * 2.7;
      const x = Math.sin(a) * .265;
      const z = -Math.cos(a) * .245;
      const top = [x * .82, .19, z * .82];
      const len = .34 + (i % 3) * .09;
      const tip = [x * 1.06, .19 - len, z * 1.06 - .02];
      limb(g, top, tip, .045, col, 8);
      add(g, ball(.052, 10, 8), bead, tip);
      add(g, ring(.048, .012, 5, 10), M(k.outfitTrim, {rough: .5}), [tip[0], tip[1] + .08, tip[2]], [Math.PI / 2, 0, 0]);
    }
    /* cables running from the dreads into the headset */
    if (k.headgear === 'vr' && hi) {
      for (const s of [-1, 1]) {
        const c = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * .17, .17, -.18),
          new THREE.Vector3(s * .27, .2, -.02),
          new THREE.Vector3(s * .25, .13, .12)
        ]);
        add(g, new THREE.TubeGeometry(c, 12, .014, 6, false), M('#101014', {rough: .6}));
      }
    }
  } else if (k.hairStyle === 'braids') {
    for (let i = 0; i < (hi ? 7 : 5); i++) {
      const s = i < 4 ? -1 : 1;
      const off = (i % 4) * .06;
      const from = [s * (.3 + off), .0, -.27];
      const to = [s * (.34 + off), -.58 - (i % 2) * .08, -.28];
      limb(g, from, to, .04, col, 8);
      add(g, ring(.045, .016, 5, 10), bead, [to[0], to[1] + .2, to[2]], [Math.PI / 2, 0, 0]);
      add(g, ball(.052, 10, 8), bead, to);
    }
  } else if (k.hairStyle === 'noodles') {
    add(g, ball(.16, 18, 12), col, [0, .13, .17], [0, 0, 0], [1.55, .52, .62]);
    for (let i = 0; i < (hi ? 7 : 5); i++) {
      const a = -.95 + i * .32;
      const from = [Math.sin(a) * .18, .12, .13];
      const to = [Math.sin(a) * .26, .19 + (i % 2) * .03, .3];
      limb(g, from, to, .036, col, 6);
    }
  }
}

function headgear(g, k, hi) {
  const helmetish = k.headgear === 'helmetOpen';
  const shell = M(k.headgearColor, {
    rough: helmetish ? .14 : .46,
    metal: helmetish ? .3 : .12,
    cc: helmetish,
    env: helmetish ? 1.5 : .55
  });
  if (k.headgear === 'vr') {
    add(g, round(.48, .23, .17, .09), shell, [0, .07, .3]);
    add(g, round(.4, .09, .03, .02), M('#0a0b0e', {rough: .3, metal: .5}), [0, .08, .395]);
    add(g, round(.44, .05, .02, .01), M('#ff7a3d', {emissive: '#ff7a3d', ei: .5, rough: .5}), [-.02, .11, .4]);
    /* the little skull, chevrons and arrow decals from the sheet */
    add(g, new THREE.PlaneGeometry(.05, .05), M('#ff7a3d', {emissive: '#ff7a3d', ei: .9}), [-.16, .08, .392]);
    for (let i = 0; i < 3; i++) add(g, new THREE.PlaneGeometry(.028, .02), M('#ffd94a', {emissive: '#ffd94a', ei: .85}), [.06 + i * .04, .08, .392]);
    add(g, new THREE.PlaneGeometry(.03, .02), M('#ff3b3b', {emissive: '#ff3b3b', ei: .8}), [.17, .06, .392]);
    add(g, round(.05, .14, .17, .03), M('#ffd94a', {emissive: '#ffd94a', ei: .4, rough: .5}), [-.26, .07, .24]);
    for (const s of [-1, 1]) {
      add(g, round(.07, .07, .26, .02), shell, [s * .25, .07, .06]);
      add(g, round(.05, .05, .04, .01), M('#3fe3ff', {emissive: '#3fe3ff', ei: .8}), [s * .25, .07, .42]);
    }
    add(g, ring(.285, .022, 6, 22), M('#0d1013', {rough: .65}), [0, .05, 0], [Math.PI / 2, 0, 0]);
  } else if (k.headgear === 'capBack' || k.headgear === 'capFront') {
    const back = k.headgear === 'capBack';
    add(g, G('capdome', () => new THREE.SphereGeometry(.316, 22, 14, 0, Math.PI * 2, 0, Math.PI * .56)), shell, [0, .05, -.01], [0, 0, 0], [1.02, .98, 1.04]);
    add(g, round(.44, .07, .36, .05), shell, [0, .1, back ? -.3 : .3], [back ? .18 : -.08, 0, 0]);
    add(g, ball(.05, 10, 8), M(k.outfitTrim, {rough: .5}), [0, .26, -.02]);
    add(g, round(.035, .16, .35, .02), M(k.outfitTrim, {rough: .5, metal: .2}), [0, .2, -.14], [.1, 0, 0]);
    if (back) {
      /* snapback strap and buckle, exactly where the sheet puts them */
      add(g, round(.17, .05, .06, .02), M('#1d1c21', {rough: .6}), [0, .12, -.31]);
      add(g, round(.05, .045, .05, .015), M('#c8cfd6', {metal: .9, rough: .2}), [0, .12, -.335]);
    } else {
      add(g, round(.2, .12, .03, .015), M('#ff9ec4', {opacity: .55, rough: .1, metal: .5}), [.13, .05, .27], [0, .2, 0]);
    }
  } else if (k.headgear === 'helmetOpen') {
    /* open-face shell: the whole point is that the face and the braids show */
    add(g, G('helmdome', () => new THREE.SphereGeometry(.322, 26, 16, 0, Math.PI * 2, 0, Math.PI * .5)), shell, [0, .05, -.02], [0, 0, 0], [1, .99, 1.05]);
    add(g, G('helmskirt', () => new THREE.SphereGeometry(.322, 24, 14, 0, Math.PI * 2, Math.PI * .3, Math.PI * .26)), shell, [0, .05, -.05], [0, 0, 0], [1, .99, 1.02]);
    add(g, round(.42, .03, .19, .015), shell, [0, .13, .29], [-.2, 0, 0]);          // peak
    add(g, ring(.323, .02, 6, 26), M(k.kart.accent, {emissive: k.kart.accent, ei: .35, metal: .4, rough: .35}), [0, .05, -.02], [Math.PI / 2, 0, 0]);
    add(g, round(.11, .02, .5, .01), M(k.kart.accent, {rough: .4, metal: .3}), [0, .33, -.02]);
    if (hi) {
      for (let i = 0; i < 3; i++) add(g, round(.08, .016, .04, .008), M('#0b0d10', {rough: .7}), [-.06 + i * .06, .3, -.2]);
    }
  } else {
    add(g, ball(.29, 18, 12), M(k.fur, {rough: .7}), [0, .02, 0], [0, 0, 0], [1, .98, 1]);
  }

  /* scouter: a translucent pink lens on a little alloy arm */
  if (k.scouter) {
    add(g, round(.2, .13, .02, .03), M(k.scouter, {rough: .08, metal: .1, opacity: .8}), [.15, .05, .33], [0, .3, 0]);
    add(g, round(.04, .04, .26, .012), M('#9aa4b0', {metal: .9, rough: .25}), [.29, .06, .19], [0, .55, 0]);
    add(g, round(.02, .02, .02, .008), M('#ffd94a', {emissive: '#ffd94a', ei: .8}), [.15, .07, .345]);
  }
}

function outfit(g, k, hi) {
  const cloth = M(k.outfitColor, {rough: .88});
  const trim = M(k.outfitTrim, {rough: .4, metal: .2, emissive: k.outfitTrim, ei: k.outfit === 'suit' ? .5 : .3});
  const pants = M(k.pants, {rough: .9});
  const shoe = M(k.shoes, {rough: .55, metal: .08, cc: true});
  const glove = M(k.gloves || k.fur, {rough: .62, metal: .12});

  /* hips + legs tucked into the footwell */
  add(g, round(.5, .28, .44, .11), pants, [0, 1.0, -.3]);
  for (const s of [-1, 1]) {
    limb(g, [s * .19, .99, -.2], [s * .22, .93, .28], .125, pants, 12);       // thigh
    limb(g, [s * .22, .93, .28], [s * .23, .73, .58], .105, pants, 12);       // shin
    add(g, ball(.105, 12, 10), pants, [s * .22, .95, .3], [0, 0, 0], [1, 1, 1.1]);
    add(g, ring(.105, .022, 5, 12), trim, [s * .22, .95, .3], [0, 0, 0]);
    add(g, round(.2, .16, .46, .07), shoe, [s * .23, .69, .68], [-.12, 0, 0]);
    add(g, round(.22, .06, .48, .04), M('#f6f8f2', {rough: .55}), [s * .23, .6, .68], [-.12, 0, 0]);
    add(g, round(.19, .06, .1, .03), trim, [s * .23, .78, .5], [-.5, 0, 0]);
  }

  /* torso */
  if (k.outfit === 'hoodie') {
    add(g, G('torso', () => new THREE.CapsuleGeometry(.28, .3, 6, 16)), cloth, [0, 1.32, -.17], [.08, 0, 0], [1.02, 1, .82]);
    add(g, G('hood', () => new THREE.SphereGeometry(.32, 16, 10, 0, Math.PI * 2, 0, Math.PI * .58)), cloth, [0, 1.53, -.3], [.4, 0, 0], [1.02, .8, .9]);
    for (const s of [-1, 1]) add(g, round(.032, .46, .028, .01), trim, [s * .12, 1.33, .05]);
    add(g, round(.44, .05, .05, .02), trim, [0, 1.13, .04]);
    add(g, round(.34, .18, .06, .03), M(k.outfitColor, {rough: .9}), [0, 1.12, .02]);
  } else if (k.outfit === 'puffer') {
    const puffs = ['#ffa53d', '#ff7a9c', '#c76bff', '#7a3ff2'];
    puffs.forEach((col, i) => {
      add(g, ball(.34, 18, 12), M(col, {rough: .92}), [0, 1.14 + i * .15, -.15], [0, 0, 0], [1.02 - i * .04, .52, .8]);
    });
    add(g, ring(.27, .075, 10, 20), M('#7a3ff2', {rough: .8}), [0, 1.62, -.12], [Math.PI / 2, 0, 0]);
    const smile = new THREE.Mesh(new THREE.PlaneGeometry(.17, .17),
      new THREE.MeshBasicMaterial({map: smileyTex(), transparent: true, depthWrite: false}));
    smile.position.set(.18, 1.42, .07);
    smile.rotation.y = .5;
    g.add(smile);
    add(g, round(.12, .12, .04, .03), M('#5fe08a', {rough: .7}), [-.24, 1.5, -.05], [0, -.4, .2]);
    add(g, round(.03, .5, .03, .01), M('#f2f2ea', {rough: .6}), [.1, 1.35, .08], [0, 0, .12]);
  } else if (k.outfit === 'suit') {
    add(g, G('torso', () => new THREE.CapsuleGeometry(.28, .3, 6, 16)), cloth, [0, 1.32, -.17], [.08, 0, 0], [1.02, 1, .82]);
    add(g, round(.09, .54, .05, .02), trim, [0, 1.36, .06]);
    add(g, round(.5, .06, .05, .02), trim, [0, 1.14, .02]);
    add(g, round(.44, .1, .06, .03), M(k.outfitColor, {rough: .9}), [0, 1.6, -.12], [.2, 0, 0]);
    for (const s of [-1, 1]) {
      add(g, round(.1, .05, .3, .02), trim, [s * .24, 1.52, -.14], [.1, s * .12, 0]);
      add(g, round(.04, .36, .03, .01), trim, [s * .13, 1.4, .04]);
    }
  } else {
    const tex = stripeTex(['#ffd54a', '#5fe08a', '#3f9fd6', '#ff6f9c', '#a45cff', '#ffd54a']);
    const shirt = new THREE.Mesh(new THREE.CapsuleGeometry(.285, .3, 6, 18),
      new THREE.MeshStandardMaterial({map: tex, roughness: .9}));
    shirt.position.set(0, 1.32, -.17);
    shirt.rotation.set(.08, 0, 0);
    shirt.scale.set(1.02, 1, .82);
    g.add(shirt);
    add(g, ring(.28, .05, 8, 20), M('#f4f4ef', {rough: .8}), [0, 1.62, -.15], [Math.PI / 2, 0, 0]);
  }

  /* shoulders + arms into the wheel */
  for (const s of [-1, 1]) {
    add(g, ball(.155, 16, 12), cloth, [s * .29, 1.53, -.16], [0, 0, 0], [1, .95, .95]);
    add(g, ring(.155, .028, 6, 14), trim, [s * .29, 1.53, -.16], [0, .3, .2]);
    limb(g, [s * .32, 1.5, -.1], [s * .37, 1.32, .1], .095, cloth, 12);
    add(g, ball(.095, 12, 8), cloth, [s * .37, 1.32, .1]);
    limb(g, [s * .37, 1.32, .1], [s * .25, 1.18, .47], .086, cloth, 12);
    add(g, round(.15, .14, .18, .05), glove, [s * .228, 1.19, .51], [0, s * .2, 0]);
    add(g, round(.06, .07, .1, .02), glove, [s * .18, 1.2, .47], [0, 0, s * .5]);
    for (let f = 0; f < 4; f++) {
      add(g, round(.052, .036, .14, .015), glove, [s * .232, 1.135 + f * .036, .55], [0, 0, 0]);
    }
    if (hi) add(g, round(.14, .035, .12, .014), trim, [s * .37, 1.28, .1]);
  }
}

function head(g, k, hi) {
  const fur = M(k.fur, {rough: .64, metal: k.key === 'static' ? .28 : .02});
  const shade = M(k.furShade, {rough: .7});
  const h = new THREE.Group();
  h.position.set(0, 1.9, -.06);
  g.add(h);

  add(h, ball(.29, 26, 18), fur, [0, 0, 0], [0, 0, 0], [1, .98, 1.02]);
  add(h, ball(.24, 20, 14), fur, [0, -.12, -.06], [0, 0, 0], [1, .9, .95]);

  if (k.species === 'bot') {
    add(h, G('botSnout', () => new THREE.ConeGeometry(.15, .34, 14)), shade, [0, -.05, .26], [-Math.PI / 2, 0, 0], [1, 1, .9]);
    add(h, ball(.055, 12, 8), M('#2a2230', {rough: .35, metal: .2}), [0, -.03, .43]);
    for (const s of [-1, 1]) add(h, round(.03, .03, .06, .01), M('#9aa4b0', {metal: .9, rough: .25}), [s * .12, -.02, .34]);
  } else if (k.species === 'mole') {
    add(h, G('snout', () => new THREE.ConeGeometry(.15, .34, 14)), shade, [0, -.06, .24], [-Math.PI / 2, 0, 0], [1, 1, .85]);
    add(h, ball(.06, 12, 8), M('#ffb0c6', {rough: .5}), [0, -.05, .41]);
  } else {
    add(h, ball(.165, 20, 14), shade, [0, -.055, .2], [0, 0, 0], [1.15, .84, 1.05]);
    add(h, ball(.058, 14, 10), M(k.species === 'mouse' ? '#ffb3c8' : '#20222a', {rough: .38, metal: .1}), [0, .01, .34], [0, 0, 0], [1.2, 1, .9]);
  }

  /* sleepy eyes: coloured sclera, small pupil, heavy upper lid */
  if (k.headgear !== 'vr') {
    const sclera = M(k.sclera || '#fbfdff', {rough: .3});
    const pupil = M(k.eye || '#121018', {rough: .22, metal: .15});
    const lid = M(k.fur, {rough: .62});
    const lidH = k.lid === undefined ? .62 : k.lid;
    for (const s of [-1, 1]) {
      add(h, ball(.088, 16, 12), sclera, [s * .115, .028, .214], [0, 0, 0], [.94, 1.05, .8]);
      add(h, ball(.031, 12, 10), pupil, [s * .118, .008, .262], [0, 0, 0], [1, 1.15, .85]);
      add(h, ball(.01, 8, 6), M('#ffffff', {rough: .2}), [s * .129, .026, .282]);
      /* a fur lid dropped over the top third, plus a lash line: the sleepy
         half-closed look every sheet shares */
      add(h, ball(.065, 16, 12), lid, [s * .115, .075, .222], [0, 0, 0], [1.15, lidH * .3, .6]);
      if (hi) add(h, round(.115, .022, .05, .01), M(k.furShade, {rough: .7}), [s * .12, .122, .238], [.1, 0, s * .26]);
    }
    /* closed-mouth smile */
    add(h, ring(.058, .012, 5, 16, Math.PI * .8), M('#2a1c22', {rough: .55}), [0, -.125, .33], [0, 0, Math.PI * 1.1]);
    add(h, ball(.052, 10, 8), M(k.cheek, {rough: .8, opacity: .42}), [-.205, -.045, .175], [0, 0, 0], [1.1, .7, .5]);
    add(h, ball(.052, 10, 8), M(k.cheek, {rough: .8, opacity: .42}), [.205, -.045, .175], [0, 0, 0], [1.1, .7, .5]);
  }

  /* face stickers: the rodent runs a sticker-bombed muzzle */
  if (k.stickers) {
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(.09, .09), new THREE.MeshBasicMaterial({map: smileyTex(), transparent: true, depthWrite: false}));
    sm.position.set(-.19, -.03, .262);
    sm.rotation.y = -.55;
    h.add(sm);
    const heart = new THREE.Mesh(new THREE.PlaneGeometry(.07, .07), new THREE.MeshBasicMaterial({map: heartTex(), transparent: true, depthWrite: false}));
    heart.position.set(.2, -.1, .24);
    heart.rotation.y = .5;
    h.add(heart);
    const dot = new THREE.Mesh(new THREE.PlaneGeometry(.05, .05), new THREE.MeshBasicMaterial({map: dotTex(), transparent: true, depthWrite: false}));
    dot.position.set(.12, -.2, .212);
    dot.rotation.y = .35;
    h.add(dot);
  }

  ears(h, k);
  hair(h, k, hi);
  headgear(h, k, hi);
}

function tail(g, k) {
  const col = M(k.fur, {rough: .7});
  if (k.tail === 'long') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(.16, .98, -.38),
      new THREE.Vector3(.34, 1.1, -.62),
      new THREE.Vector3(.44, 1.34, -.8),
      new THREE.Vector3(.42, 1.58, -.86)
    ]);
    const geo = new THREE.TubeGeometry(curve, 16, .046, 8, false);
    add(g, geo, col);
    add(g, ball(.05, 10, 8), col, [.42, 1.58, -.86]);
  } else if (k.tail === 'short') {
    limb(g, [.12, .96, -.4], [.28, 1.1, -.6], .05, col, 8);
    add(g, ball(.055, 10, 8), col, [.28, 1.1, -.6]);
  } else {
    add(g, ball(.085, 12, 8), col, [0, 1.0, -.44], [0, 0, 0], [1, 1, 1.2]);
  }
}

/* ---------------------------------------------------------------- assembly */

/* Everything static on the kart is welded into one mesh per material before we
   hand it to the scene: a detailed driver is ~200 parts, and four of those at
   once would cost more draw calls than the whole circuit. Wheels opt out so
   they can still spin and steer. */
function weld(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const doomed = [];
  const strip = (obj) => {
    for (const child of obj.children.slice()) {
      if (child.userData && child.userData.noMerge) continue;
      if (child.isMesh && !child.isSprite && child.geometry && child.material && !Array.isArray(child.material)) {
        const key = child.material.uuid;
        if (!buckets.has(key)) buckets.set(key, {mat: child.material, geos: []});
        const geo = child.geometry.clone();
        geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, child.matrixWorld));
        buckets.get(key).geos.push(geo);
        doomed.push(child);
      }
      strip(child);
    }
  };
  strip(root);
  for (const child of doomed) if (child.parent) child.parent.remove(child);

  const merge = (geos) => {
    const parts = geos.map(g => (g.index ? g.toNonIndexed() : g));
    let total = 0;
    parts.forEach(p => { total += p.attributes.position.count; });
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const uvs = new Float32Array(total * 2);
    let at = 0;
    const withNormals = parts.every(p => !!p.attributes.normal);
    parts.forEach(p => {
      const c = p.attributes.position.count;
      pos.set(p.attributes.position.array.subarray(0, c * 3), at * 3);
      if (withNormals) nor.set(p.attributes.normal.array.subarray(0, c * 3), at * 3);
      if (p.attributes.uv) uvs.set(p.attributes.uv.array.subarray(0, c * 2), at * 2);
      at += c;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    if (!withNormals) g.computeVertexNormals();
    return g;
  };

  for (const {mat, geos} of buckets.values()) {
    if (geos.length === 1) {
      const m = new THREE.Mesh(geos[0], mat);
      m.frustumCulled = false;
      root.add(m);
      continue;
    }
    const m = new THREE.Mesh(merge(geos), mat);
    m.frustumCulled = false;
    root.add(m);
  }
}

export function buildKartModel(look, isPlayer, detail) {
  const k = look;
  const hi = detail === undefined ? !!isPlayer : !!detail;
  const g = new THREE.Group();
  const shell = chassis(k, isPlayer, hi);
  g.add(shell);

  const rider = new THREE.Group();
  tail(rider, k);
  outfit(rider, k, hi);
  head(rider, k, hi);
  g.add(rider);

  if (isPlayer) {
    const key = new THREE.PointLight('#fff4de', 34, 20, 2);
    key.position.set(0, 4.6, 3.1);
    g.add(key);
    const rim = new THREE.PointLight(k.kart.accent, 24, 12, 2);
    rim.position.set(0, 2.6, -3.2);
    g.add(rim);
    const fill = new THREE.PointLight('#cfe9ff', 9, 12, 2);
    fill.position.set(-2.4, 1.6, 2.6);
    g.add(fill);
  }

  const wheels = shell.userData.wheels;
  weld(g);
  g.userData.spin = (dt, speed, steer) => {
    const roll = Math.min(28, speed * .16);
    wheels.rear.forEach(w => { w.rotation.x -= roll * dt * 6; });
    wheels.front.forEach(({spin, pivot}) => {
      spin.rotation.x -= roll * dt * 6;
      pivot.rotation.y = -steer * .38;
    });
  };
  g.userData.look = k;
  return g;
}
