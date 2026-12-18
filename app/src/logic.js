export const meta = { game: 'Street Dealer', minPlayers: 1, maxPlayers: 1 };

const LAP_LENGTH = 1200;
const RACE_LENGTH = 3600;
const TRACK_COUNT = 20;
const ITEMS = ['green', 'canister', 'shell', 'banana', 'nitro', 'shield', 'oil', 'star', 'barry', 'homing', 'shock', 'smoke', 'dynamite'];
/* Every entry in ITEMS needs a name here: validateAction refuses to fire an item
   that has no entry, so a missing name makes the weapon permanently unusable even
   when a crate hands it over. `homing` and `shock` were exactly that — implemented
   in the tick loop, unreachable in play. */
const ITEM_NAME = {green: 'GREEN SHELL', canister: 'LEAF CANISTER', shell: 'RED SHELL', banana: 'BANANA PEEL', nitro: 'NITRO TANK', shield: 'DEFLECTOR SHIELD', oil: 'OIL SLICK', star: 'OVERDRIVE', barry: 'BULLET BARRY', homing: 'HOMING SHELL', shock: 'SHOCK BLAST', smoke: 'SMOKE SCREEN', dynamite: 'DYNAMITE'};
/* Crate loot runs in a fixed order so the star stays rare: one in every ten
   pickups, which lands at one or two per race rather than every corner. */
const LOOT = ['canister', 'shell', 'banana', 'nitro', 'shield', 'oil', 'canister', 'shell', 'barry', 'star', 'smoke', 'nitro', 'dynamite'];
/* Round 4: crates roll a weighted item from a seeded hash (track, crate, tick), so the
   server replay draws exactly what the client drew. Rubber-band odds: the leader gets
   weaker items, the back of the pack stronger ones. Dynamite stays common (~13%). */
const ITEM_WEIGHTS = {green: 11, canister: 12, shell: 13, banana: 11, nitro: 11, shield: 9, oil: 8, dynamite: 13, homing: 6, smoke: 6, shock: 4, barry: 3, star: 3};
const STRONG = {star: 1, barry: 1, shock: 1, homing: 1, smoke: 1, nitro: 0.5};
const WEAK = {green: 0.7, banana: 1, oil: 1, canister: 1, shield: 0.6};
export function hash32(a, b, c) {
  let h = 2166136261 >>> 0;
  for (const v of [a | 0, b | 0, c | 0]) { h ^= v; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; }
  return h >>> 0;
}
export function itemOdds(rank, field) {
  const t = field > 1 ? Math.max(0, Math.min(1, (rank - 1) / (field - 1))) : 0.5;
  const out = {};
  for (const [k, w] of Object.entries(ITEM_WEIGHTS)) {
    let m = 1;
    if (STRONG[k]) m *= 1 + STRONG[k] * ((0.25 + 1.75 * t) - 1);
    if (WEAK[k]) m *= 1 + WEAK[k] * ((1.5 - t) - 1);
    out[k] = w * m;
  }
  return out;
}
export function rollItem(seed, rank, field) {
  const odds = itemOdds(rank, field);
  const total = Object.values(odds).reduce((a, b) => a + b, 0);
  let r = (seed / 4294967296) * total;
  for (const [k, w] of Object.entries(odds)) { if (r < w) return k; r -= w; }
  return 'canister';
}
/* Overdrive: six seconds of invincibility at 60 ticks a second. */
export const STAR_TICKS = 360;
/* Six seconds of protection. An untimed shield stayed up for the rest of the race
   once fired, so the slot read ACTIVE forever and the weapon felt stuck. */
export const SHIELD_TICKS = 360;
/* Dynamite is a dropped, fused charge: it sits behind the kart for 1.5 seconds
   flashing, then explodes in a lane-wide radius. Unlike a shell it does not need
   to travel — the threat is that someone follows you into it. */
export const DYNAMITE_FUSE = 90;          /* ticks before it goes off (~1.5s) */
export const DYNAMITE_RADIUS = 55;        /* track units either side of the charge */
export const DYNAMITE_LANE_REACH = 6;     /* lane units: nearly the full width */
export const DYNAMITE_STUN = 70;
export const DYNAMITE_BLAST_TICKS = 26;   /* how long the fireball is drawn */
/* Thrown dynamite (round 3): F lobs it forward, it slows to a stop on the road and
   goes off on the first kart it touches, or when the fuse runs out. Holding the
   brake while firing drops it behind the kart instead. The kart that threw it
   is never hurt by it. */
export const DYNAMITE_THROW_SPD = 230;      /* units per second at release */
export const DYNAMITE_DRAG = 0.975;         /* speed kept per tick while it rolls */
export const DYNAMITE_CONTACT = 8;          /* along-road touch distance */
export const DYNAMITE_CONTACT_LANE = 3.8;   /* sideways touch distance */
export const DYNAMITE_PLAYER_RADIUS = 28;   /* blast reach on the player's kart */
export const DYNAMITE_PLAYER_SPIN = 60;     /* ticks of spin-out */
/* Bullet Barry is the shorter, faster cousin of the star: the kart becomes a
   projectile for two and a half seconds and the wheel is out of your hands. */
export const BARRY_TICKS = 150;
const RIVAL_LANES = [-4, 1, 5, -2, 4];
/* Speed pads: one every 300 lap units, alternating side of the road, so there
   is something to aim at on every straight. */
export const PAD_SPACING = 300;
export const PAD_LANES = [-5.5, 5.5];
export const PAD_WIDTH = 2.9, PAD_DEPTH = 7;

/* One balance row per circuit, in stage order — the star rating the player sees
   on the select screen is the difficulty. Early circuits are generous so a
   first-timer gets the toy: bigger pad payout, a longer nitro, more warning
   before a rival shot. The three-star circuits trim all three, so the same
   mechanics still bite for someone who knows the lines. */
export const CIRCUIT_TUNE = [
  {padTurbo: 30, padKick: 6, nitroTicks: 110, warnTicks: 54},  // ★☆☆ Frostbite Pass
  {padTurbo: 30, padKick: 6, nitroTicks: 106, warnTicks: 52},  // ★★☆ Coral Cay
  {padTurbo: 26, padKick: 5, nitroTicks: 96, warnTicks: 46},   // ★★★ Neon Heights
  {padTurbo: 28, padKick: 5, nitroTicks: 100, warnTicks: 48},  // ★★★ Harvest Loop
  {padTurbo: 24, padKick: 4, nitroTicks: 90, warnTicks: 43},   // ★★★ Redrock Run
  {padTurbo: 24, padKick: 4, nitroTicks: 88, warnTicks: 41},   // ★★★ After Midnight
  {padTurbo: 26, padKick: 5, nitroTicks: 98, warnTicks: 47},   // ★★★ Koopa Cove
  {padTurbo: 30, padKick: 6, nitroTicks: 104, warnTicks: 50},  // ★★★ Sunset Blvd
  {padTurbo: 24, padKick: 4, nitroTicks: 92, warnTicks: 44},   // ★★★ Canopy Run
  {padTurbo: 24, padKick: 4, nitroTicks: 90, warnTicks: 42},   // ★★★ Caldera
  {padTurbo: 28, padKick: 6, nitroTicks: 102, warnTicks: 49},  // ★★★ Moonshot
  {padTurbo: 26, padKick: 5, nitroTicks: 96, warnTicks: 46}    // ★★★ Rainline,
  ,{padTurbo: 28, padKick: 6, nitroTicks: 108, warnTicks: 52},  // Neon Tokyo
  {padTurbo: 24, padKick: 5, nitroTicks: 104, warnTicks: 50},  // Sump Line
  {padTurbo: 30, padKick: 6, nitroTicks: 110, warnTicks: 54},  // SoCal Shore
  {padTurbo:28,padKick:6,nitroTicks:106,warnTicks:51},   // Belmont Breakers
{padTurbo:26,padKick:5,nitroTicks:98,warnTicks:46},{padTurbo:26,padKick:5,nitroTicks:98,warnTicks:46},{padTurbo:26,padKick:5,nitroTicks:98,warnTicks:46},{padTurbo:26,padKick:5,nitroTicks:98,warnTicks:46}
];

export function circuitTune(track) {
  return CIRCUIT_TUNE[track] || CIRCUIT_TUNE[0];
}

/* How much faster a trimmed kart is expected to be over a lap. Top speed is the
   dominant term; the boost axis contributes half its headline because turbo is
   only usable in bursts. Used to scale the clock goals so a tuned kart has to
   beat a proportionally quicker time instead of getting an easier star. */
export function tunePaceFactor(tune) {
  const a = tune && Number.isFinite(tune.a) ? tune.a : 0;
  const b = tune && Number.isFinite(tune.b) ? tune.b : 0;
  return (1 + 0.03 * a) * (1 + 0.05 * b);
}

/* Signature sections: each circuit has one stretch that plays differently, not
   just looks different. Distances are lap units (LAP_LENGTH = 1200). */
export const TRACK_ZONES = [
  [{from: 360, to: 540, kind: 'ice'}],        // Frostbite Pass: a frozen lake
  [{from: 300, to: 440, kind: 'boost'}],      // Coral Cay: boost channel
  [{from: 470, to: 630, kind: 'alley'}],      // Neon Heights: service alley
  [{from: 620, to: 760, kind: 'mud'}],        // Harvest Loop: mud chute
  [{from: 520, to: 660, kind: 'wind'}],       // Canyon Dusk: crosswind gust
  [{from: 300, to: 430, kind: 'chicane'}],    // After Midnight: tight chicane
  [{from: 420, to: 560, kind: 'boost'}],      // Koopa Cove: boost along the shore
  [{from: 200, to: 380, kind: 'boost'}],      // Sunset Blvd: long boulevard pull
  [{from: 500, to: 640, kind: 'mud'}],        // Canopy Run: wet jungle track
  [{from: 380, to: 520, kind: 'wind'}],       // Caldera: ash gusts off the crater
  [{from: 260, to: 470, kind: 'lunar'}],      // Moonshot: low-gravity crest
  [{from: 540, to: 680, kind: 'ice'}],         // Rainline: slick wet section
  [{from: 380, to: 520, kind: 'boost'}],   // Neon Tokyo
  [{from: 500, to: 640, kind: 'mud'}],     // Sump Line
  [{from: 300, to: 460, kind: 'boost'}],   // SoCal Shore
  [{from:275,to:404,kind:'boost'}], // Breakwater straight
 [{from:200,to:325,kind:'boost'}],[{from:415,to:475,kind:'ice'}],[{from:245,to:330,kind:'boost'},{from:850,to:940,kind:'boost'}],[{from:975,to:1130,kind:'boost'}]
];

export function zoneAt(track, d) {
  const lap = ((d % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
  for (const z of TRACK_ZONES[track] || []) if (lap >= z.from && lap <= z.to) return z;
  return null;
}

/* ---------------------------------------------------------- drift charge */
/* Hold a slide and the charge climbs 0 → 100 at 0.9 a tick: roughly half a
   second to the first tier, one second to the second, a second and a half to the
   third. Letting go straight pays it out as a mini-turbo — three tiers, each one
   a longer and harder push. Letting go into a cone pays nothing. */
/* Per-kart collision mass. Everything is 1 except the delivery van, which is
   heavy: it shoves rivals further on contact than a normal kart does. */
/* Handling per kart: bike turns harder with grip to match, board is loose. */
export const KART_STEER = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.28, 1.5];
export const KART_GRIP  = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.10, 0.72];
export const KART_MASS = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.6];
export const massOf = (kart) => KART_MASS[kart] || 1;
export const KART_COUNT = KART_STEER.length;

/* Which items actually have a forward AND a backward mode. Shells and canisters
   fly ahead or behind, a banana is tossed in front or dropped behind, dynamite is
   lobbed or dropped. Everything else ignores direction: nitro, shield, overdrive,
   smoke, Barry and the shock blast are self-applied, and the oil slick is always
   laid behind the kart. The THROW/DROP button and the back-fire key only mean
   something for these. */
export const DIRECTIONAL_ITEMS = ['green', 'canister', 'shell', 'homing', 'banana', 'dynamite'];
export const isDirectionalItem = (kind) => DIRECTIONAL_ITEMS.includes(kind);


/* ------------------------------------------------ Round 19: level overhaul
   Rocket start, ramps + air tricks, chevron pads, boost shortcuts and one
   signature hazard per circuit. Everything here is a pure function of the
   track index and the tick, so the server replay lands on the same result. */
export const AIR_TICKS = 40, LAND_TICKS = 54, LAND_PUSH = 22;
export const ROCKET_TICKS = 50, ROCKET_PUSH = 30, ROCKET_SPEED = 40, BOG_TICKS = 24;
export const ROCKET_WINDOW_MS = [-520, 40], BOG_EARLY_MS = -1600;
export const CHEV_TICKS = 36, CHEV_PUSH = 16, CHEV_WIDTH = 2.4, CHEV_DEPTH = 9;
export const RING_PUSH = 14, RING_TICKS = 40, SLIDE_TICKS = 42, HAZARD_HIT = 30;
export const CUT_GAIN = 0.22, CUT_LANE_LIMIT = 13.6;
export const HAZARD_KIND = ['ice', 'crab', 'drone', 'bale', 'boulder', 'drone', 'crab', 'barrier', 'log', 'boulder', 'meteor', 'puddle', 'drone', 'sludge', 'crab', 'crab','barrier','ice','drone','log'];
const STATIC_HAZARDS = ['ice', 'puddle', 'sludge'];
export const isSlideHazard = k => STATIC_HAZARDS.includes(k);
const routes=[
[560,980,0,-2,640,-1,[180,450,690,880]],
[340,895,-3,2,506,1,[163,308,601,1000]],
[480,1040,3,-2,735,1,[175,390,692,930]],
[320,790,-1,3,915,-1,[195,504,706,1096]],
[585,1130,3,0,345,1,[147,430,750,979]],
[410,940,0,-3,600,1,[223,390,663,890]],
[295,855,-3,-2,995,-1,[150,470,650,830]],
[390,1080,2,1,760,-1,[212,510,690,970]],
[328,762,-2,3,550,1,[172,420,725,997]],
[620,1005,3,-2,405,-1,[201,540,775,980]],
[360,846,0,2,1030,1,[179,334,620,815]],
[503,906,-2,0,686,-1,[178,482,615,1090]],
[380,780,2,-3,955,1,[202,356,650,1120]],
[442,1120,0,2,736,-1,[167,418,620,920]],
[350,910,-3,0,520,1,[207,328,785,1085]],
null,[490,1015,2,-1,710,1,[185,463,818,990]],
[337,944,-2,3,562,-1,[213,311,645,920]],
[544,1112,1,-2,793,1,[163,502,727,1020]],
[402,803,-3,2,975,-1,[195,379,603,761]]
];
export const incidents=['Snow slide','Reef surge','Power grid','Hay convoy','Rockfall','Neon gates','High surf','Rush hour','Falling timber','Lava burst','Meteor shower','Flash flood','Express train','Pipe rupture','Lifeguard patrol','King tide','Lab lockdown','Yeti stomp','Freeway traffic','Tractor crossing'];
export function encounter(t){return 230+((t*17)%53)}
export function eventLane(t,tick){return Math.sin(tick/(t===18?66:87)+t)*7}
const FEAT_CACHE = [];
export function trackFeatures(track) {
  const t = Math.max(0, Math.min(TRACK_COUNT - 1, track | 0));
  if (FEAT_CACHE[t]) return FEAT_CACHE[t];
  const h = k => hash32(t + 1, k, 7919);
  if(t===15)return FEAT_CACHE[t]={
    ramps:[{d:114,lane:-3.5,w:5.65,depth:17},{d:720,lane:0,w:7.5,depth:17}],
    chevrons:[{d:313,lane:-6},{d:529,lane:4.8},{d:897,lane:-5.5},{d:1100,lane:4}],
    hazards:[{kind:'crab',d:462,lane:0,w:2.2,len:5,amp:7,period:79,phase:1},
      {kind:'crab',d:944,lane:0,w:2.2,len:5,amp:7,period:88,phase:4}],
    shortcut:BRANCHES[15]?{from:BRANCHES[15].from,to:BRANCHES[15].to,side:BRANCHES[15].side,branch:true}:{from:91,to:188,side:1}
  };
  // Launch points, lateral lines, cut start and side, boost chain.
  const [a,b,x,y,from,side,pads]=routes[t];
  const ramps = [a,b].map((d,i)=>({d,lane:i?y:x,w:7.5,depth:6}));
  const chevrons = pads.map((d,i)=>({d,lane:(i%2?-side:side)*(5+(t+i)%4)}));
  const kind = HAZARD_KIND[t];
  const hazards = t===16?[]:[370 + (t * 17) % 50, 800 + (t * 11) % 60].map((d, i) => isSlideHazard(kind)
    ? {kind, d, lane: ((h(i) % 3) - 1) * 4.5, w: 3.2, len: 16, amp: 0}
    : {kind, d, lane: 0, w: 2.4, len: 5, amp: 8, period: 60 + (h(i) % 40), phase: (h(i + 9) % 628) / 100});

  const br = BRANCHES[t];
  const shortcut = br ? {from: br.from, to: br.to, side: br.side, branch: true} : {from, to: from + 64+(t%4)*8, side};
  return (FEAT_CACHE[t] = {ramps, chevrons, hazards, shortcut});
}
export function hazardLane(track, i, tick) {
  const hz = trackFeatures(track).hazards[i];
  if (!hz) return 0;
  return hz.amp ? hz.lane + hz.amp * Math.sin(tick / hz.period + hz.phase) : hz.lane;
}
export function shortcutAt(track, d) {
  const c = trackFeatures(track).shortcut;
  const lap = ((d % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
  return c && lap >= c.from && lap <= c.to ? c : null;
}
// One clock drives the waterline, kart drag and the sandbar route in every mode.
export function tideEdge(d,tick,finalLap=d>=2400){
  const s=((d%1200)+1200)%1200;
  const channel=Math.max(0,1-Math.abs(s-743)/29);
  return 7.3-3.75*Math.sin(tick/58-s*Math.PI/150)+1.1*Math.cos(s*Math.PI/60)
    -(finalLap?2.35:0)-channel*16;
}
/* Real shortcuts (prototype: Frostbite Pass, Neon Heights): a narrow branch that
   splits off the main road, bows out across the inside of a corner and rejoins.
   The branch is drawn as a lateral offset of the road, so a kart on it keeps the
   normal distance+lane model; because the offset line is shorter, progress runs
   faster there by `gain`. The strip of rough ground between road and branch is a
   wall except at the entry and exit mouths. */
export const BRANCHES = {
  0: {from: 690, to: 930, side: -1, peak: 17.5, half: 3.4, mouth: 60, gain: 0.8, rough: 0, theme: 'ice cave'},
  2: {from: 455, to: 680, side: -1, peak: 15.5, half: 3.2, mouth: 60, gain: 1.3, rough: 0, theme: 'alley'},
  1: {from: 140, to: 320, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 1.3, rough: 0, theme: 'reef boardwalk'},
  3: {from: 480, to: 660, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 1.6, rough: 0, theme: 'orchard lane'},
  4: {from: 840, to: 1020, side: 1, peak: 16, half: 3.2, mouth: 55, gain: 0.9, rough: 0, theme: 'slot canyon'},
  5: {from: 480, to: 720, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 0.7, rough: 0, theme: 'neon alley'},
  6: {from: 560, to: 800, side: 1, peak: 16, half: 3.2, mouth: 55, gain: 1.3, rough: 0, theme: 'palm trail'},
  7: {from: 120, to: 300, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 1.3, rough: 0, theme: 'service alley'},
  8: {from: 480, to: 700, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 0.5, rough: 0, theme: 'vine tunnel'},
  9: {from: 880, to: 1060, side: 1, peak: 16, half: 3.2, mouth: 55, gain: 1.1, rough: 0, theme: 'lava tube'},
  10: {from: 480, to: 660, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 0.9, rough: 0, theme: 'crater trench'},
  11: {from: 180, to: 380, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 1.1, rough: 0, theme: 'flooded underpass'},
  12: {from: 500, to: 680, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 2, rough: 0, theme: 'lantern alley'},
  13: {from: 320, to: 500, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 0.9, rough: 0, theme: 'drain pipe'},
  14: {from: 480, to: 720, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 0.7, rough: 0, theme: 'boardwalk'},
  15: {from: 760, to: 940, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 0.7, rough: 0, theme: 'sandbar'},
  16: {from: 280, to: 460, side: 1, peak: 16, half: 3.2, mouth: 55, gain: 1.3, rough: 0, theme: 'service corridor'},
  17: {from: 700, to: 880, side: 1, peak: 16, half: 3.2, mouth: 55, gain: 0.7, rough: 0, theme: 'snow trail'},
  18: {from: 380, to: 560, side: -1, peak: 16, half: 3.2, mouth: 55, gain: 1.6, rough: 0, theme: 'back alley'},
  19: {from: 520, to: 700, side: 1, peak: 16, half: 3.2, mouth: 55, gain: 0.9, rough: 0, theme: 'farm track'},
};
export function branchAt(track, d) {
  const b = BRANCHES[track];
  if (!b) return null;
  const lap = ((d % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
  return lap >= b.from && lap <= b.to ? b : null;
}
export function branchCenter(b, d) {
  const lap = ((d % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
  const u = Math.max(0, Math.min(1, (lap - b.from) / (b.to - b.from)));
  return b.side * (10.4 + (b.peak - 10.4) * Math.sin(Math.PI * u) ** 0.8);
}
export function branchMouth(b, d) {
  const lap = ((d % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
  return lap < b.from + b.mouth || lap > b.to - b.mouth;
}
export function branchDrivable(track, d, lane) {
  const b = branchAt(track, d);
  if (!b) return false;
  const c = branchCenter(b, d) * b.side, l = lane * b.side;
  // Wide mouths: the whole apron between road and branch is drivable there.
  if (branchMouth(b, d)) return l > 9 && l <= c + b.half + 0.4;
  return Math.abs(l - c) <= b.half + 0.4;
}
export function onBranch(track, d, lane) {
  const b = branchAt(track, d);
  return !!b && Math.abs(lane - branchCenter(b, d)) <= b.half + 0.4;
}

export function shortcutOpen(track, d, lane, boosted, tick=0) {
  if (BRANCHES[track]) return false; // real branch replaces the boost strip
  if(track===15)return !!shortcutAt(track,d)&&lane>=4.6&&lane<=9.8&&lane<tideEdge(d,tick);
  const c = shortcutAt(track, d);
  return !!(c && boosted && lane * c.side > 10.3);
}
/* pressMs: when the throttle started being held, relative to GO (negative =
   before). Held through GO inside the sweet spot = rocket; held from way back
   in the countdown = a wheel-spin bog; anything else is a normal launch. */
export function launchFromCountdown(pressMs, heldAtGo) {
  if (!heldAtGo || !Number.isFinite(pressMs)) return 0;
  if (pressMs <= BOG_EARLY_MS) return 2;
  if (pressMs >= ROCKET_WINDOW_MS[0] && pressMs <= ROCKET_WINDOW_MS[1]) return 1;
  return 0;
}

export const DRIFT_TIERS = [25, 55, 85];
export const DRIFT_PUSH = [10, 16, 22];    // extra target speed per tier
export const DRIFT_FRAMES = [24, 40, 60];  // burst length in ticks (0.4/0.67/1s)

export function driftTierOf(charge) {
  return charge >= DRIFT_TIERS[2] ? 3 : charge >= DRIFT_TIERS[1] ? 2 : charge >= DRIFT_TIERS[0] ? 1 : 0;
}

// Drafting uses the start-of-tick position of both karts. An online room
// computes the same test against its six seats. No boost comes from the client.
export const DRAFT_TICKS=36, PASS_TICKS=48;
// Aim at the next boost strip when it is within a realistic approach distance.
// Career order follows the map, independent of asset IDs.
const raceOrder=[0,1,2,3,6,7,14,15,5,11,12,13,4,8,9,10,19,17,16,18];
export const racePace=track=>Math.max(0,raceOrder.indexOf(track))/19;
export function rivalLine(track,d,home,seat){
 const lap=((d%1200)+1200)%1200;
 const look=24+racePace(track)*26+seat*2;
 for(const pad of trackFeatures(track).chevrons){
   const ahead=(pad.d-lap+1200)%1200;
   if(ahead<look)return home+(pad.lane-home)*Math.min(1,(look-ahead)/14);
   if(ahead>1192)return pad.lane;
 }
 return home;
}
export function inWake(d,lane,otherD,otherLane){
  const gap=otherD-d;
  return gap>=5.6&&gap<=27&&Math.abs(otherLane-lane)<1.95+gap*.028;
}
export function setup(players) {
  return {
    players: [...players], phase: 'ready', tick: 0,
    distance: 0, speed: 0, lane: 0, turbo: 65, drift: 0, boosting: false,
    draft: 0, draftBoost: 0, draftWait: 0, passes: 0, driftTier: 0, mini: 0, miniTier: 0,
    deliveries: 0, pickups: 0, hit: 0, lastGate: -1, lastPickup: -1, lastCone: -1,
    kart: 0, item: null, shots: [], rivalStun: Array(5).fill(0), fireCd: 0, hits: 0,
    spin: 0, spinHits: 0, rivalSpin: Array(5).fill(0),
    nitro: 0, lastPad: -1, padHits: 0, incoming: 0,
    shield: 0, shieldTicks: 0, shieldFlash: 0, oils: [], oilHits: 0,
    dynamites: [], explosions: [], blasts: 0,
    star: 0, starHits: 0, barry: 0, barryHits: 0,
    /* Kart tuning, two axes set in the garage: a = top speed against handling,
       b = boost punch against turbo endurance. Zero is the stock kart. */
    tune: {a: 0, b: 0},
    rivals: [12, 23, 34, 44, 56], rivalLane: [...RIVAL_LANES],
    /* The AI now races with items: one held each, a cooldown, and short timed
       effects. Kept as plain arrays so the state stays serialisable. */
    rivalItem: ['', '', '', '', ''], rivalCd: [0, 0, 0, 0, 0],
    rivalBoost: [0, 0, 0, 0, 0], rivalShield: [0, 0, 0, 0, 0],
    bumps: 0, bumpTick: -999,
    position: 4, selected: 0, track: 0,
    /* Sprint sessions are one lap and a pinned kart; a normal race is three. */
    laps: 3, fixedKart: null, difficulty: 1,
    score: 0, combo: 1, comboTimer: 0, driftBank: 0, bestCombo: 1, lastCash: 0,
    launch: 0, rocket: 0, bog: 0, air: 0, trick: 0, tricks: 0, jumps: 0, landBoost: 0, landings: 0,
    chevBoost: 0, chevHits: 0, lastChev: -1, ringBoost: 0, ringHits: 0, hazardHits: 0, lastHaz: -1,
    slide: 0, slideDir: 0, cutTicks: 0, driftIn: false
  };
}

export function validateAction(s, id, a) {
  if (!s.players.includes(id)) return {ok: false, error: 'spectator'};
  if (!a || typeof a !== 'object') return {ok: false, error: 'invalid action'};
  if (a.type === 'select') {
    if (s.phase !== 'ready') return {ok: false, error: 'not in garage'};
    if (!Number.isInteger(a.track) || a.track < 0 || a.track >= TRACK_COUNT) return {ok: false, error: 'invalid track'};
    /* The roster grew past the first six; capping at 5 silently rejected the
       whole select for Zed and the other later drivers, so their races ran on
       the default circuit rules and every lap they submitted failed replay. */
    if (!Number.isInteger(a.driver) || a.driver < 0 || a.driver > 31) return {ok: false, error: 'invalid driver'};
    /* The kart is optional too (older clients never sent it): a whole index into the
       handling tables. It is what makes the bike turn harder and the van shove. */
    if (a.kart !== undefined && (!Number.isInteger(a.kart) || a.kart < 0 || a.kart >= KART_COUNT)) return {ok: false, error: 'invalid kart'};
    /* Tuning is optional; when present both axes are whole steps in -2..2. */
    if (a.tune !== undefined) {
      const t = a.tune;
      if (!t || typeof t !== 'object') return {ok: false, error: 'invalid tune'};
      for (const k of ['a', 'b']) {
        if (!Number.isInteger(t[k]) || Math.abs(t[k]) > 2) return {ok: false, error: 'invalid tune'};
      }
    }
    return {ok: true};
  }
  if (a.type === 'start') {
    if (s.phase !== 'ready') return {ok: false, error: 'already started'};
    if (a.launch !== undefined && ![0, 1, 2].includes(a.launch)) return {ok: false, error: 'invalid launch'};
    return {ok: true};
  }
  /* Sprint: one lap, straight off the line, kart fixed by the event. */
  if (a.type === 'sprint') {
    if (s.phase !== 'ready') return {ok: false, error: 'not in garage'};
    if (!Number.isInteger(a.track) || a.track < 0 || a.track >= TRACK_COUNT) return {ok: false, error: 'invalid track'};
    return {ok: true};
  }
  /* Instant retry: same event, no garage pass. */
  if (a.type === 'retry') return s.phase !== 'ready' ? {ok: true} : {ok: false, error: 'nothing to retry'};
  if (a.type === 'pause') return ['racing', 'paused'].includes(s.phase) ? {ok: true} : {ok: false, error: 'not racing'};
  if (a.type === 'restart') return {ok: true};
  if (a.type === 'fire') {
    if (s.phase !== 'racing') return {ok: false, error: 'not racing'};
    if (!s.item || !ITEM_NAME[s.item]) return {ok: false, error: 'no item'};
    if (s.fireCd > 0) return {ok: false, error: 'cooling down'};
    return {ok: true};
  }
  if (a.type !== 'drive' || s.phase !== 'racing') return {ok: false, error: 'not racing'};
  if (!Number.isFinite(a.steer) || Math.abs(a.steer) > 1 || typeof a.brake !== 'boolean' || typeof a.boost !== 'boolean' || typeof a.drift !== 'boolean') return {ok: false, error: 'invalid controls'};
  if (a.throttle !== undefined && (typeof a.throttle !== 'number' || !Number.isFinite(a.throttle) || a.throttle < 0 || a.throttle > 1)) return {ok: false, error: 'invalid throttle'};
  return {ok: true};
}

// Speed model, track units per second: cruise 64 → 108 at full throttle → 130 with turbo.
export function applyAction(s, id, a) {
  if (!validateAction(s, id, a).ok) return s;
  if (a.type === 'restart') return setup(s.players);
  if (a.type === 'select') return {...s, track: a.track, selected: a.driver, kart: Number.isInteger(a.kart) ? a.kart : (s.kart || 0), tune: a.tune ? {a: a.tune.a, b: a.tune.b} : s.tune, difficulty: Number.isInteger(a.difficulty) ? Math.max(0, Math.min(2, a.difficulty)) : s.difficulty};
  /* Grid order: the player lines up at the front and the rivals are staggered
     behind, instead of the old table that put the whole field ahead of you
     at the lights. */
  if (a.type === 'start') {
    const L = a.launch === 1 || a.launch === 2 ? a.launch : 0;
    return {...s, phase: 'racing', distance: 50, rivals: [40, 30, 20, 10, 0], launch: L,
      rocket: L === 1 ? ROCKET_TICKS : 0, bog: L === 2 ? BOG_TICKS : 0,
      speed: L === 1 ? ROCKET_SPEED : s.speed, turbo: L === 1 ? Math.min(100, s.turbo + 10) : s.turbo};
  }
  if (a.type === 'sprint') {
    const base = setup(s.players);
    const sprintKart = Number.isInteger(a.kart) && a.kart >= 0 && a.kart < KART_COUNT ? a.kart : null;
    return {...base, track: a.track, selected: s.selected, tune: s.tune,
      kart: sprintKart !== null ? sprintKart : (s.kart || 0),
      distance: 50, rivals: [40, 30, 20, 10, 0],
      laps: 1, fixedKart: Number.isInteger(a.kart) ? a.kart : (s.fixedKart ?? null), phase: 'racing'};
  }
  if (a.type === 'retry') {
    const base = setup(s.players);
    return {...base, track: s.track, selected: s.selected, tune: s.tune, kart: s.kart || 0,
      laps: s.laps || 3, fixedKart: s.fixedKart ?? null, phase: 'racing'};
  }
  if (a.type === 'pause') return {...s, phase: s.phase === 'paused' ? 'racing' : 'paused'};
  if (a.type === 'fire') {
    const kind = s.item;
    /* Drop/throw behind: the fire carries back:true (Down/S held, touch DROP mode or pull-back brake). */
    const back = isDirectionalItem(kind) && (!!a.back || !!s.braking);
    /* The nitro tank is a speed weapon: it does not throw anything, it lights
       the engine for a second and a half. */
    if (kind === 'nitro') return {...s, item: null, fireCd: 24, nitro: circuitTune(s.track).nitroTicks};
    /* Shield: one charge that eats the next incoming projectile. */
    if (kind === 'shield') return {...s, item: null, fireCd: 12, shield: 1, shieldTicks: SHIELD_TICKS};
    /* Overdrive: six seconds of invincibility and extra pace. Nothing is
       thrown; the kart itself becomes the weapon. */
    if (kind === 'star') return {...s, item: null, fireCd: 26, star: STAR_TICKS};
    /* Smoke: burns as a boost, not a weapon. The kart disappears into its own
       cloud and comes out faster, the way a mushroom does in the older games. */
    if (kind === 'smoke') return {...s, item: null, fireCd: 26,
      nitro: Math.round(circuitTune(s.track).nitroTicks * 1.7), smoke: 90};
    /* Bullet Barry: hand over the wheel and become the weapon. */
    if (kind === 'barry') return {...s, item: null, fireCd: 30, barry: BARRY_TICKS, lane: 0};
    /* Shock blast: no projectile. Every rival loses ground at once, so it pays
       out in a pack and does little from the lead. */
    if (kind === 'shock') return {...s, item: null, fireCd: 30,
      rivals: s.rivals.map(d => d - 5),
      rivalStun: s.rivalStun.map(() => 45),
      /* Round 6: MK64 lightning feel - the whole field visibly spins out. */
      rivalSpin: (s.rivalSpin || s.rivals.map(() => 0)).map(() => 30)};
    /* Oil slick: dropped just behind the kart, waiting for whoever is following. */
    /* Dynamite: dropped behind the kart on a fuse, then a blast. */
    /* Round 3: thrown forward by default (rolls to a stop, blows on the first kart it
       touches); brake held = dropped behind on the fuse. owner 0 = the player. */
    if (kind === 'dynamite') {
      const dyn = back
        ? {d: s.distance - 20, lane: s.lane, fuse: DYNAMITE_FUSE, ttl: 300, spd: 0, owner: 0, age: 0}
        : {d: s.distance + 10, lane: s.lane, fuse: DYNAMITE_FUSE, ttl: 300, spd: DYNAMITE_THROW_SPD, owner: 0, age: 0};
      return {...s, item: null, fireCd: 22, dynamites: [...(s.dynamites || []), dyn]};
    }
    if (kind === 'oil') return {...s, item: null, fireCd: 20, oils: [...(s.oils || []), {d: s.distance - 14, lane: s.lane, ttl: 620}]};
    const banana = kind === 'banana';
    const shot = {
      kind,
      /* A peel is tossed out in front so the driver sees it land and it stays
         there as a trap; the thrown weapons fly forward at speed. */
      d: back ? s.distance - (banana ? 10 : 8) : s.distance + 8,
      lane: s.lane,
      spd: banana ? 0 : (back ? -0.7 : 1) * (kind === 'green' ? 255 : kind === 'shell' ? 235 : kind === 'homing' ? 205 : 170),
      ttl: banana ? 420 : kind === 'homing' ? 300 : 250,
      age: 0
    };
    return {...s, shots: [...s.shots, shot], item: null, fireCd: 18};
  }

  const n = {...s, rivals: [...s.rivals], rivalLane: [...(s.rivalLane || RIVAL_LANES)], shots: [...s.shots], rivalStun: [...s.rivalStun], rivalSpin: [...(s.rivalSpin || [])].concat(Array(Math.max(0, s.rivals.length - (s.rivalSpin || []).length)).fill(0)), tick: s.tick + 1};
  const RN = s.rivals.length;
  n.rivalItem = [...(s.rivalItem || Array(RN).fill(''))];
  n.rivalCd = [...(s.rivalCd || Array(RN).fill(0))];
  n.rivalBoost = [...(s.rivalBoost || Array(RN).fill(0))];
  n.rivalShield = [...(s.rivalShield || Array(RN).fill(0))];
  while (n.rivalItem.length < RN) n.rivalItem.push('');
  while (n.rivalCd.length < RN) n.rivalCd.push(0);
  while (n.rivalBoost.length < RN) n.rivalBoost.push(0);
  while (n.rivalShield.length < RN) n.rivalShield.push(0);
  /* Calmer base pace with the boost doing the work: cruise sits in the low 60s,
     a full thumb reaches the high 70s, and turbo is the only way past 90. */
  /* Round 19: in the air the drift button is the trick button, not a slide. */
  const rawDrift = !!a.drift;
  const airborne = (s.air || 0) > 0;
  if (airborne && a.drift) a = {...a, drift: false};
  const throttle = a.throttle === undefined ? 0.5 : a.throttle;
  /* Lifting off used to drop the target straight to cruise, which read as the
     kart hitting a wall whenever a thumb relaxed. A lift now coasts: the kart
     keeps almost all of its speed and bleeds it slowly, so easing off is a
     decision rather than a punishment. */
  const lifting = !a.brake && throttle <= 0.05;
  n.braking = !!a.brake;
  let target = a.brake ? 34 : 46 + throttle * 30;
  /* Coasting keeps more of its speed: the floor went 48 -> 54 and the bleed
     0.996 -> 0.998, so easing off through a corner costs a little rather than
     reading as a stop. */
  if (lifting) target = Math.max(s.speed * 0.998, 54);
  /* Garage tuning. `a` trades top speed against steering rate; `b` trades the
     size of a boost against how long the turbo bar lasts. Both are whole steps
     from -2 to +2, so a trimmed kart is always better at one thing and worse at
     the other — never a straight upgrade. */
  const tune = s.tune || {a: 0, b: 0};
  const speedTrim = 1 + 0.03 * (tune.a || 0);
  const steerTrim = 1 - 0.06 * (tune.a || 0);
  const boostTrim = 1 + 0.10 * (tune.b || 0);
  const drainTrim = 1 + 0.12 * (tune.b || 0);
  if (target > 40) target *= speedTrim;
  /* GLOBAL PACE TRIM. The field was reading as too quick: everything under the
     player is the same, but the numbers were tuned when karts were larger on
     screen and the sensation came from that. 0.90 keeps the tuning trade intact
     (speedTrim still applies on top) and just takes the edge off. */
  target *= 0.94;
  n.boosting = a.boost && s.turbo > 1 && !a.brake && throttle > 0.05;
  // Heat uses recorded boost input, so server replay and the client agree.
  n.heatTime=Math.max(0,(s.heatTime||0)-1);
  if(s.rivals.length && s.heat===100 && a.boost && !a.brake && !s.hit && !s.spin){
    n.heatTime=150;n.heat=0;
  }
  if(n.heatTime && !a.brake)target+=n.boosting?8:15;
  if (n.boosting) { target += 18 * boostTrim; n.turbo = Math.max(0, s.turbo - 0.75 * drainTrim); }
  else n.turbo = Math.min(100, s.turbo + 0.03);
  const zone = zoneAt(s.track, s.distance);
  /* Round 6: the kart can run 2 units onto the snow/dirt, where it really slows. */
  let laneLimit = 12, laneMul = 1;
  /* Low gravity: the kart floats, so the wheel has less say and the verge stops
     punishing — you skim it instead of scrubbing. Crest speed is up a little
     too, which is what makes the section worth taking flat. */
  let lunar = 0;
  if (zone) {
    if (zone.kind === 'ice') laneMul = 1.55;          // slides wider than you steer
    else if (zone.kind === 'alley') laneLimit = 5.2;  // walls close in
    /* Mud used to cap the target at 52, which on Canopy Run's wet stretch read
       as the kart stopping rather than slowing. It is a drag now, not a brake. */
    else if (zone.kind === 'mud') target = Math.min(target, 64);
    else if (zone.kind === 'chicane') laneLimit = 6.4;
    else if (zone.kind === 'wind') { laneLimit = 9.2; target -= 3; }
    else if (zone.kind === 'lunar') { lunar = 1; laneMul = .62; target += 5; }
  }
  /* Grip curve: the old one handed the wheel only 30% authority at a standstill,
     which is why a slow corner felt vague and refused to bite. Base authority is
     up and the curve is steeper early, so the kart answers at real speeds and a
     drift holds its line instead of washing wide. */
  /* Turning must never cost speed. Whatever else the rules do to the target,
     a kart that is turning gets a small allowance back, so a long corner holds
     pace instead of sagging into the apex. */
  if (s.track!==15 && shortcutAt(s.track, s.distance)) laneLimit = Math.max(laneLimit, CUT_LANE_LIMIT);
  const branch = branchAt(s.track, s.distance);
  if (branch) { laneLimit = Math.max(laneLimit, branch.peak + branch.half + 0.6); laneMul = Math.max(laneMul, 1.5); }
  const kartIndex = s.kart || 0;
  const grip = (0.48 + s.speed / 86) * (KART_GRIP[kartIndex] || 1);
  if (Math.abs(a.steer) > 0.4) target += 2.5;
  /* Drifting is meant to be faster, not slower. A held slide gets its own
     allowance so the charge pays while you hold it, rather than only on
     release. */
  // Six consistent ticks engage a slide. Allow four ticks of thumb correction
  // without generating charge, changing tier or triggering an exit burst.
  const dir=a.drift && s.speed>30 && !s.hit && !s.spin && Math.abs(a.steer)>.15 ? Math.sign(a.steer):0;
  const grace=a.drift && s.speed>30 && !s.hit && !s.spin && s.turnCount>=6 && dir!==s.turnDir && (s.turnGrace||0)<4;
  n.turnGrace=grace?(s.turnGrace||0)+1:0;
  n.turnDir=grace?s.turnDir:dir;
  n.turnCount=grace?s.turnCount:!dir?0:dir===s.turnDir?Math.min(6,s.turnCount+1):1;
  n.turnStart=n.turnCount<=1?s.lane:(s.turnStart??s.lane);
  const driftHeld=n.turnCount>=6&&!grace&&(s.lane-n.turnStart)*dir>.65;
  if (driftHeld) target += 4;
  const driftHold = (a.drift ? 0.100 : 0.105) * (KART_STEER[kartIndex] || 1);
  n.lane = Math.max(-laneLimit, Math.min(laneLimit, s.lane + a.steer * driftHold * laneMul * grip * steerTrim));
  if (branch) {
    // The gap between road and path is deep snow / kerb clutter (off-road drag);
    // the far side of the path is a hard bank.
    const side = branch.side, outer = branchCenter(branch, s.distance) * side + branch.half + 0.5;
    if (n.lane * side > outer) { n.lane = outer * side; n.branchBump = 1; }
  }
  /* A crosswind pushes regardless of steering; a chicane shoves the kart left
     and right in turn, so the player has to correct rather than hold a line. */
  if (zone && zone.kind === 'wind') {
    n.lane = Math.max(-laneLimit, Math.min(laneLimit, n.lane + Math.sin(n.tick / 40) * 0.055));
  } else if (zone && zone.kind === 'chicane') {
    n.lane = Math.max(-laneLimit, Math.min(laneLimit, n.lane + Math.sin((s.distance - zone.from) / 24) * 0.05));
  }
  /* Slick hazard: the kart keeps sliding sideways for a moment. */
  if ((s.slide || 0) > 0) { n.slide = s.slide - 1; n.lane = Math.max(-laneLimit, Math.min(laneLimit, n.lane + (s.slideDir || 1) * 0.11)); } else n.slide = 0;
  if (zone && zone.kind === 'boost' && !a.brake) {
    target += 10;
    n.turbo = Math.min(100, s.turbo + 0.7);
  }
  /* Edge scrub used to drop the target to 42 the instant |lane| passed 8.7,
     i.e. 1.3 units before the tarmac even ended — a normal city corner paid for
     it. It now starts on the verge (9.4) and fades in over the last 1.6 units. */
  const scrub = (lunar || branchDrivable(s.track, s.distance, n.lane)) ? 0 : Math.max(0, Math.min(1, (Math.abs(n.lane) - 9.8) / 2.6));
  /* A held drift is a line, not a mistake: the verge costs it a fraction of
     what it costs a kart that simply ran wide. */
  /* Turning must never cost speed. The lane model moves the kart sideways as
     you steer, so holding a turn parks it against the verge — and the verge
     penalty then ate the throttle for the whole corner, which is the "it slows
     when I turn" everyone kept feeling. The penalty now applies only when the
     kart is wide and the player is NOT steering back, and it is a fraction of
     what it was. */
  const scrubCost = driftHeld ? 0 : scrub;
  const steeringIn = Math.abs(a.steer) > .2;
  if (scrubCost > 0 && target > 40 && !steeringIn) target -= (target - 40) * scrubCost * 0.20;
  /* Overdrive: faster, and nothing on the road can stop it. */
  const starOn = (s.star || 0) > 0;
  if (starOn) { target *= 1.25; n.star = s.star - 1; }
  else n.star = 0;
  /* Bullet Barry: fixed rocket pace, the steering input ignored (the lane is
     pulled to the centre), and anything it touches goes up in the air. */
  const bulletOn = (s.barry || 0) > 0;
  if (bulletOn) {
    target = 122;
    n.lane = s.lane * .84;
    n.barry = s.barry - 1;
  } else n.barry = 0;
  const fury = starOn || bulletOn;
  /* Round 6 off-road: past the tarmac edge (10.3) the target speed is capped,
     fading in over 1.2 lane units; star/Barry and the lunar crest ignore it.
     Unlike the verge scrub this applies while steering, and the corner rule
     below no longer protects speed off the road. */
  const cutOK = shortcutOpen(s.track, s.distance, n.lane, n.boosting || (s.nitro || 0) > 0 || (s.mini || 0) > 0 || (s.rocket || 0) > 0 || (s.landBoost || 0) > 0,n.tick);
  if(s.track===15&&!airborne&&!fury){
    const depth=n.lane-tideEdge(s.distance,n.tick);
    // Wet pack carries speed. Breaking waves cause drag without stealing steering.
    if(depth>0)target-=Math.min(21,depth*5);
    else if(depth>-4)target+=5;
    if(cutOK)target+=8;
  }
  // 0.6 s in a wake pays one 0.8 s burst. The cooldown includes that
  // burst. Braking, being hit or leaving the track immediately breaks charge.
  const clear=!a.brake&&!s.hit&&!s.spin&&!fury&&Math.abs(s.lane)<10.3;
  const canDraft=clear&&!airborne&&!s.draftWait&&s.speed>=40&&throttle>.05;
  const tucked=canDraft&&(s.gridWake||s.rivals.some((d,i)=>!s.rivalStun[i]&&
    inWake(s.distance,s.lane,d,s.rivalLane[i])));
  n.draftWait=Math.max(0,(s.draftWait||0)-1);
  n.draft=canDraft?(tucked?(s.draft||0)+1:Math.max(0,(s.draft||0)-3)):0;
  n.draftBoost=clear?Math.max(0,(s.draftBoost||0)-1):0;
  if(n.draft>=DRAFT_TICKS){
    n.draft=0;n.draftWait=135;n.draftBoost=PASS_TICKS;
    n.passes=(s.passes||0)+1;
  }
  if(n.draftBoost)target+=16;
  const offAmt = (lunar || fury || cutOK || branchDrivable(s.track, s.distance, n.lane)) ? 0 : Math.max(0, Math.min(1, (Math.abs(n.lane) - 10.3) / 1.2));
  n.offroad = offAmt > 0 ? 1 : 0;
  if (offAmt > 0) target = Math.min(target, 74 - 26 * offAmt);
  if (s.hit > 0 && !fury) { target = Math.min(target, 42); n.hit = s.hit - 1; }
  /* A peel under the wheels drops the kart into a slow spin for a moment. */
  if (s.spin > 0 && !fury) { target = Math.min(target, 30); n.spin = s.spin - 1; }
  else n.spin = 0;
  /* A rival shot telegraphs for two thirds of a second, then lands. */
  n.shieldFlash = Math.max(0, (s.shieldFlash || 0) - 1);
  /* The shield is timed now: it burns down while it is up and drops on its own. */
  if (s.shield > 0) {
    n.shieldTicks = Math.max(0, (s.shieldTicks || 0) - 1);
    if (n.shieldTicks === 0) n.shield = 0;
  } else n.shieldTicks = 0;
  if (s.incoming === 1 && s.hit === 0 && !fury) {
    if (n.shield > 0) {
      /* The shield takes the hit instead of the kart. */
      n.shield = 0;
      n.shieldFlash = 22;
    } else n.hit = 34;
  }
  /* A lit nitro tank overrides the hit penalty: it is the one thing that pulls
     you out of trouble. */
  if (s.nitro > 0) { target += 24; n.nitro = s.nitro - 1; }
  if ((s.rocket || 0) > 0) { target += ROCKET_PUSH; n.rocket = s.rocket - 1; } else n.rocket = 0;
  if ((s.landBoost || 0) > 0) { target += LAND_PUSH; n.landBoost = s.landBoost - 1; } else n.landBoost = 0;
  if ((s.chevBoost || 0) > 0) { target += CHEV_PUSH; n.chevBoost = s.chevBoost - 1; } else n.chevBoost = 0;
  if ((s.ringBoost || 0) > 0) { target += RING_PUSH; n.ringBoost = s.ringBoost - 1; } else n.ringBoost = 0;
  if ((s.bog || 0) > 0) { target = Math.min(target, 6); n.bog = s.bog - 1; } else n.bog = 0;
  /* A released drift charge pays out as a mini-turbo: extra target speed for a
     few frames, and it costs nothing from the turbo bar — it is payment for the
     slide you just held. A direct hit cancels a burst in flight. */
  /* Corner exit: releasing a held drift cleanly keeps the momentum going — a
     small push on top of the mini-turbo, so the kart comes out of the bend
     driving rather than bogged. */
  if (s.hit === 0 && (s.driftTier || 0) > 0 && !a.drift) target += 5;
  if (s.hit > 0) n.mini = 0;
  else if ((s.mini || 0) > 0) {
    const tier = Math.min(3, Math.max(1, s.miniTier || 1));
    target += DRIFT_PUSH[tier - 1];
    n.mini = s.mini - 1;
    n.miniTier = s.miniTier;
  }
  /* Quicker to answer the throttle, slower to let go of speed: a kart should
     feel like it is being driven, not dragged through treacle. */
  const approach = lifting ? 0.02 : 0.095;
  n.speed = s.speed + (target - s.speed) * approach;
  /* No sudden stops, ever. Whatever the rules decide — a cone hit, mud, a rival
     shove, a verge — the speed may only bleed this much per frame. A real brake
     from the player is allowed to bite harder (and a spin still spins), but a
     racing kart never goes from speed to a crawl in one tick. */
  /* Turning and drifting may never bleed speed. Everything above decides what
     the target should be; this enforces the rule that a corner is not a brake.
     Penalties still bite — a hit, a spin or a real brake input bypasses it. */
  const turning = Math.abs(a.steer) > 0.25 || a.drift;
  if (turning && !n.offroad && s.hit === 0 && s.spin === 0 && !a.brake && target < s.speed) target = s.speed;
  const maxDrop = (a.brake || s.spin > 0) ? 2.4 : n.offroad ? 1.1 : (turning && s.hit === 0 ? (driftHeld || grace ? 0 : .18) : 0.7);
  if (n.speed < s.speed - maxDrop) n.speed = Math.max(0, s.speed - maxDrop);
  n.distance = s.distance + n.speed / 60;
  /* A boosted cut through the inside verge is a shorter line. */
  if (cutOK) { n.distance += n.speed / 60 * CUT_GAIN; n.cutTicks = (s.cutTicks || 0) + 1; }
  const onCut = !!branch && onBranch(s.track, s.distance, n.lane);
  if (onCut) {
    n.distance += n.speed / 60 * branch.gain;
    n.cutTicks = (s.cutTicks || 0) + 1;
    // Risk: rough packed edges. Riding the rim of the narrow path bleeds speed.
    if (Math.abs(n.lane - branchCenter(branch, s.distance)) > branch.half * 0.65) n.speed *= 0.985;
  }
  const here=s.distance%1200,at=encounter(s.track||0),travel=n.distance-s.distance;
  if(s.track!==16&&here<at&&here+travel>=at){
    const delta=Math.abs(n.lane-eventLane(s.track||0,n.tick));
    if(delta<2.7&&!airborne&&!starOn&&!bulletOn&&!s.shield&&!n.boosting){
      n.speed*=.91;n.eventDelay=18;n.eventMiss=(s.eventMiss||0)+1;
    }else{n.eventClear=(s.eventClear||0)+1;n.turbo=Math.min(100,n.turbo+9)}
  }
  if(s.eventDelay>0){n.eventDelay=s.eventDelay-1;n.speed*=.993}

  if(here<1090&&here+travel>=1090&&Math.abs(n.lane-(s.track%2?-6:6))<3)n.parcel=true;
  n.fireCd = Math.max(0, s.fireCd - 1);

  if (driftHeld) {
    n.drift = Math.min(100, s.drift + (lunar ? 0.55 : 0.9));
    n.turbo = Math.min(100, n.turbo + 0.25);
    n.driftTier = driftTierOf(n.drift);
  } else if(!grace) {
    /* The slide ended, so the charge is spent here whether it pays or not:
       otherwise a player could tap the stick on and off to farm tier-three
       bursts out of a single corner. */
    const held = s.driftTier || 0;
    if (held > 0 && s.hit === 0) {
      n.mini = DRIFT_FRAMES[held - 1];
      n.miniTier = held;
    }
    n.drift = held > 0 ? 0 : Math.max(0, s.drift - 3);
    n.driftTier = 0;
  }

  // Drift bank + combo: you earn while sliding and only get paid when you
  // straighten out cleanly. A cone hit wipes the multiplier back to 1.
  const sliding = driftHeld || grace;
  if (sliding) {
    n.driftBank = (s.driftBank || 0) + (grace ? 0 : n.speed / 60 * 0.5);
    n.comboTimer = 150;
  } else if ((s.driftBank || 0) >= 1) {
    n.lastCash = Math.round((s.driftBank || 0) * (s.combo || 1));
    n.score = (s.score || 0) + n.lastCash;
    n.combo = Math.min(8, Math.round(((s.combo || 1) + 0.5) * 10) / 10);
    n.comboTimer = 200;
    n.driftBank = 0;
  } else {
    n.driftBank = 0;
    n.comboTimer = Math.max(0, (s.comboTimer || 0) - 1);
    if (n.comboTimer === 0) n.combo = 1;
  }
  n.bestCombo = Math.max(s.bestCombo || 1, n.combo);

  const local = n.distance % LAP_LENGTH, lap = Math.floor(n.distance / LAP_LENGTH);

  // Delivery gates award a package and turbo.
  const gate = Math.floor(local / 400) + lap * 3, gp = local % 400;
  if (gp > 210 && gp < 220 && s.lastGate !== gate) {
    const lane = Math.floor(local / 400) % 2 === 0 ? -3.5 : 3.5;
    if (Math.abs(n.lane - lane) < 3) {
      n.deliveries++;
      n.turbo = Math.min(100, n.turbo + 20);
      n.lastGate = gate;
      n.score = (n.score || 0) + Math.round(25 * (n.combo || 1));
    }
  }

  // Weapon crates sit in the pickup band.
  const pickup = Math.floor(local / 160) + lap * 8, pp = local % 160;
  if (pp > 70 && pp < 78 && s.lastPickup !== pickup && Math.abs(n.lane - (Math.floor(local / 160) % 3 - 1) * 5) < 2.6) {
    if (!n.item) n.item = rollItem(hash32(pickup, (s.track | 0) + 1, n.tick), s.position || 1, (s.rivals || []).length + 1);
    n.pickups = s.pickups + 1;
    n.turbo = Math.min(100, n.turbo + 8);
    n.lastPickup = pickup;
  }

  /* Speed pads: crossing one inside its lane pays turbo and a shove forward. */
  const padIdx = Math.floor(local / PAD_SPACING), padOff = local % PAD_SPACING;
  const padLane = PAD_LANES[padIdx % PAD_LANES.length];
  /* The trigger covers the painted strip exactly (padOff 0..PAD_DEPTH), so the
     turbo lands as you drive over the chevrons rather than a kart length later. */
  if (padOff < PAD_DEPTH + 1 && s.lastPad !== padIdx && Math.abs(n.lane - padLane) < PAD_WIDTH) {
    const tune = circuitTune(s.track);
    n.lastPad = padIdx;
    n.padHits = (s.padHits || 0) + 1;
    n.turbo = Math.min(100, n.turbo + tune.padTurbo);
    n.speed = Math.min(96, n.speed + tune.padKick);
  }


  /* ---- Round 19: ramps + tricks, chevron pads, signature hazards ---- */
  const feat = trackFeatures(s.track);
  const prevLocal = ((s.distance % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
  const crossed = at => (prevLocal < at && local >= at) || (prevLocal > local && (at > prevLocal || at <= local));
  n.driftIn = rawDrift;
  if (airborne) {
    n.air = s.air - (s.track===10 && s.air>4 && n.tick%4===0 ? 0 : 1);
    if (rawDrift && !s.driftIn && !s.trick) {
      n.trick = 1; n.tricks = (s.tricks || 0) + 1; n.trickTick = n.tick;
      n.score = (n.score || 0) + Math.round(40 * (n.combo || 1));
    }
    if (n.air === 0) {
      if (n.trick) {
        n.landBoost = LAND_TICKS; n.turbo = Math.min(100, n.turbo + 15);
        n.speed = Math.min(112, n.speed + 6); n.landings = (s.landings || 0) + 1;
      }
      n.trick = 0;
    }
  } else {
    n.air = 0;
    for (const r of feat.ramps) {
      if (crossed(r.d) && Math.abs(n.lane - r.lane) < r.w) {
        n.air = AIR_TICKS; n.trick = 0; n.jumps = (s.jumps || 0) + 1; n.speed = Math.min(110, n.speed + 3);
        break;
      }
    }
  }
  if (!(n.air > 0)) {
    for (let i = 0; i < feat.chevrons.length; i++) {
      const c = feat.chevrons[i], key = lap * 64 + i;
      if (s.lastChev !== key && local >= c.d && local < c.d + CHEV_DEPTH && Math.abs(n.lane - c.lane) < CHEV_WIDTH) {
        n.lastChev = key; n.chevHits = (s.chevHits || 0) + 1; n.chevBoost = CHEV_TICKS;
        n.turbo = Math.min(100, n.turbo + 12); n.speed = Math.min(108, n.speed + 6);
      }
    }
  }
  for (let i = 0; i < feat.hazards.length; i++) {
    const hz = feat.hazards[i], key = lap * 64 + i;
    if (s.lastHaz === key || n.lastHaz === key) continue;
    if (Math.abs(local - hz.d) >= hz.len / 2 + 1.5) continue;
    const hl = hazardLane(s.track, i, n.tick);
    if (Math.abs(n.lane - hl) >= hz.w) continue;
    if (hz.kind === 'ring') {
      n.lastHaz = key; n.ringHits = (n.ringHits || 0) + 1; n.ringBoost = RING_TICKS;
      n.turbo = Math.min(100, n.turbo + 20);
      continue;
    }
    if (n.air > 0 || fury) continue;
    n.lastHaz = key; n.hazardHits = (n.hazardHits || 0) + 1;
    if (isSlideHazard(hz.kind)) { n.slide = SLIDE_TICKS; n.slideDir = n.lane >= hl ? 1 : -1; }
    else if (n.shield > 0) { n.shield = 0; n.shieldFlash = 22; }
    else { n.hit = Math.max(n.hit || 0, HAZARD_HIT); n.combo = 1; n.driftBank = 0; }
  }

  const cone = Math.floor(local / 260) + lap * 5, cp = local % 260;
  if (cp > 130 && cp < 135 && s.lastCone !== cone && !starOn && !(n.air > 0) && Math.abs(n.lane - (Math.floor(local / 260) % 2 === 0 ? 5 : -5)) < 1.6) {
    n.hit = 55;
    n.lastCone = cone;
    n.combo = 1;
    n.driftBank = 0;
  }

  /* ---- AI items -----------------------------------------------------------
     A rival carries one item at a time and uses it on a cooldown, scaled by how
     deep the race is: early circuits are gentle, later ones press. Rivals never
     get a free pass on the player's shield/star rules — a rival shield really
     does eat a shell, and a rival shell really does telegraph before it lands.
     Balance comes from three numbers: how often they pick up, how fast they can
     fire again, and how far a shot will reach. */
  const depth = Math.min(1, (s.track || 0) / 15);
  const PICK_EVERY = Math.round(560 - 200 * depth);      /* 560 -> 360 ticks */
  const FIRE_GAP = Math.round(150 - 55 * depth);          /* 150 -> 95 ticks */
  for (let i = 0; i < n.rivals.length; i++) {
    n.rivalCd[i] = Math.max(0, n.rivalCd[i] - 1);
    n.rivalBoost[i] = Math.max(0, n.rivalBoost[i] - 1);
    n.rivalShield[i] = Math.max(0, n.rivalShield[i] - 1);
    if (!n.rivalItem[i] && n.tick > 90 && (n.tick + i * 71) % PICK_EVERY === 0) {
      const rank = 1 + (n.distance > n.rivals[i] ? 1 : 0) + n.rivals.filter((d, j) => j !== i && d > n.rivals[i]).length;
      const pick = rollItem(hash32(n.tick, i + 17, (s.track | 0) + 3), rank, n.rivals.length + 1);
      n.rivalItem[i] = pick;
    }
    if (!n.rivalItem[i] || n.rivalCd[i] > 0) continue;
    const kind = n.rivalItem[i];
    const gap = n.rivals[i] - n.distance;
    n.rivalItem[i] = '';
    n.rivalCd[i] = FIRE_GAP;
    if (kind === 'shell' || kind === 'green' || kind === 'homing' || kind === 'barry' || kind === 'shock') {
      /* A shot only reaches if it makes sense: behind the player and close
         enough to matter, otherwise it is held as a threat down the road. */
      if (gap < -8 && gap > -140) n.incoming = circuitTune(s.track).warnTicks;
      else if (gap >= 0 && gap < 90) n.shots.push({kind: 'shell', d: n.rivals[i] + 6, lane: n.rivalLane[i], spd: 215, ttl: 220, age: 0, rival: i + 1});
    } else if (kind === 'banana') {
      n.shots.push({kind: 'banana', d: n.rivals[i] - 11, lane: n.rivalLane[i], spd: 0, ttl: 320, age: 30});
    } else if (kind === 'oil') {
      n.shots.push({kind: 'oil', d: n.rivals[i] - 9, lane: n.rivalLane[i], spd: 0, ttl: 400, age: 30});
    } else if (kind === 'nitro') {
      n.rivalBoost[i] = 80;
    } else if (kind === 'star') {
      n.rivalBoost[i] = 110; n.rivalShield[i] = 110;
    } else if (kind === 'smoke') {
      n.rivalBoost[i] = 70;
    } else if (kind === 'shield') {
      n.rivalShield[i] = 150;
    } else if (kind === 'dynamite') {
      /* Rivals throw dynamite at a player just ahead in their lane, drop it in front
         of a chaser, and otherwise hold it for a better moment. */
      const ahead = n.distance - n.rivals[i];
      const side = Math.abs(n.lane - n.rivalLane[i]);
      if (ahead > 8 && ahead < 48 && side < 5) {
        n.dynamites = [...(n.dynamites || []), {d: n.rivals[i] + 10, lane: n.rivalLane[i] + Math.max(-1.5, Math.min(1.5, n.lane - n.rivalLane[i])), fuse: DYNAMITE_FUSE, ttl: 300, spd: DYNAMITE_THROW_SPD, owner: i + 1, age: 0}];
      } else if (ahead < -6 && ahead > -70 && side < 6) {
        n.dynamites = [...(n.dynamites || []), {d: n.rivals[i] - 14, lane: n.rivalLane[i], fuse: DYNAMITE_FUSE, ttl: 300, spd: 0, owner: i + 1, age: 0}];
      } else {
        n.rivalItem[i] = kind;
        n.rivalCd[i] = 30;
      }
    }
  }

  // Spread progression across all courses. Front runners press early, but
  // the pace advantage tapers before the more technical final circuits.
  const course=Math.min(15,Math.max(0,s.track||0));
  const progress=racePace(s.track);
  const shiftPace=.010*(s.shift||0);
  const tier=[.93,1,1.065][Math.max(0,Math.min(2,s.difficulty??1))];
  const curve=.012+.115*progress+.012*Math.sin(progress*Math.PI);
  // Modest pace lift for the front of the field. Keep Easy and the
  // existing catch-up limits intact. The same formula runs in replays.
  const competitive=s.difficulty===0?0:(.047-.010*progress);
  // Circuit signatures apply to the fifth CPU, including in verified replays.
  const style=({3:'jinx',15:'foreign',13:'rook',10:'zed',18:'ghost'})[s.track];
  // Rivals advance, slower while stunned.
  n.rivals = s.rivals.map((d, i) => {
    const stunned = s.rivalStun[i] > 0;
    const gap = d - n.distance;
    const opening=(s.difficulty===1 ? .014 : 0)*Math.max(0,1-course/2)*(i+1)/5;
    let speed=(65+i*1.15+Math.sin(n.tick/120+i)*1.6)*(1+curve+opening+shiftPace)*tier;
    speed*=1+competitive*(.45+.55*i/4);
    if (n.rivalBoost[i] > 0) speed *= 1.14;
    const lap=d%1200;
    if(i===4&&style){
      if(style==='jinx'&&Math.abs(s.rivalLane[i])>4) speed+=2;
      if(style==='foreign'&&lap>90&&lap<188&&s.rivalLane[i]>4.6&&s.rivalLane[i]<tideEdge(d,n.tick))speed+=5;
      if(style==='rook'&&Math.abs(gap)<22)speed+=1;
      if(style==='zed'&&trackFeatures(s.track).chevrons.some(p=>lap>=p.d&&lap<p.d+38&&Math.abs(p.lane-s.rivalLane[i])<2.4))speed+=4;
      if(style==='ghost'&&d>2400&&gap<0&&gap>-65)speed+=4;
    }
    if(trackFeatures(s.track).chevrons.some(pad=>lap>=pad.d&&lap<pad.d+19&&Math.abs(s.rivalLane[i]-pad.lane)<2.4))speed*=1.09;
    speed*=1.05;
    /* Round 6 pack racing: a smooth rubber band instead of two hard steps, so
       the field stays bunched around the player for all three laps. A rival far
       ahead eases off, one far behind charges back, and on the final lap any
       rival close in front fights harder. */
    if (gap > 45) speed -= Math.min(7, (gap - 45) * 0.06);
    else if (gap < -20) speed += Math.min(5, (-gap - 20) * 0.046);
    if (n.distance > ((s.laps || 3) - 1) * LAP_LENGTH && gap > 0 && gap < 60) speed += .6;
    if (stunned) speed *= 0.28;
    n.rivalStun[i] = Math.max(0, s.rivalStun[i] - 1);
    return d + speed / 60;
  });

  /* Kart-on-kart contact. Every kart is a distance along the lap plus a lane
     offset, so contact is a rectangle test in that space: inside a kart length
     and a kart width the two are shoved apart instead of driving through each
     other. Across the road both give way — the rival yields more, because the
     player is the one carrying momentum into the hit — so a rear-end knocks the
     kart ahead off its line and you pass beside it rather than through it. */
  const KART_LEN = 7.4, KART_W = 3.5, LANE_EDGE = 9.6;
  /* A shoved rival drifts back to its own line instead of staying off it. */
  n.rivalLane = n.rivalLane.map((l, i) => {
    let home=rivalLine(s.track,n.rivals[i],RIVAL_LANES[i],i);
    const ahead=n.distance-n.rivals[i];
    // Give quicker drivers a passing lane earlier. Leave slower karts room to recover.
    // Different lines for patient, defensive, late-braking and passing drivers.
    const reach=[14,18,22,25,29][i%5]+progress*4+(competitive?3:0);
    if(i===4&&style){
      const d=n.rivals[i],u=d%1200;
      if(style==='jinx')home=5.6*Math.sin(d/68);
      if(style==='foreign'&&u<185)home=Math.min(6.4,tideEdge(d,n.tick)-1);
      if(style==='rook'&&ahead<0&&ahead>-34)home=Math.max(-4,Math.min(4,n.lane));
      if(style==='zed'){const p=trackFeatures(s.track).chevrons.find(p=>p.d-u>=0&&p.d-u<90);if(p)home=p.lane}
      if(style==='ghost'&&ahead>0&&ahead<65)home=n.lane+(n.lane>=0?-4:4);
    }
    for(let j=0;j<n.rivals.length;j++){
      const lead=n.rivals[j]-n.rivals[i];
      if(lead>4&&lead<reach&&Math.abs(s.rivalLane[j]-home)<2.6){
        home=s.rivalLane[j]+(s.rivalLane[j]>0?-3.85:3.85);
        break;
      }
    }
    if(ahead>2&&ahead<reach&&Math.abs(n.lane-home)<2.8){
      const side=course<5 ? (n.lane>=0 ? -1 : 1) : Math.abs(n.lane)>2 ? -Math.sign(n.lane) : (i%2 ? -1 : 1);
      home=n.lane+side*3.8;
    }
    return Math.max(-LANE_EDGE, Math.min(LANE_EDGE, home + (l - home) * (.952-.005*i)));
  });
  /* Round 6 rival driving: dodge peels/slicks lying ahead in their lane, and
     lean on the player when running side by side (kart-to-kart bumping). */
  const hazards = (s.shots || []).filter(h => h.kind === 'banana' || h.kind === 'oil').concat(s.oils || []);
  for (let i = 0; i < n.rivals.length; i++) {
    let steer = 0;
    for (const h of hazards) {
      const ahead = h.d - n.rivals[i];
      const lat = n.rivalLane[i] - h.lane;
      if (ahead > 4 && ahead < 45 && Math.abs(lat) < 3.4) steer += (lat >= 0 ? 1 : -1) * 0.32;
    }
    const along = n.rivals[i] - n.distance;
    const toward = n.lane - n.rivalLane[i];
    if (!steer && along > -9 && along < 10 && Math.abs(toward) < 6.5 && Math.abs(toward) > 1.2 && (n.tick + i * 37) % 240 < 150) steer += Math.sign(toward) * 0.09;
    if (steer) n.rivalLane[i] = Math.max(-LANE_EDGE, Math.min(LANE_EDGE, n.rivalLane[i] + Math.max(-0.4, Math.min(0.4, steer))));
  }
  for (let i = 0; i < n.rivals.length; i++) {
    const along = n.rivals[i] - n.distance;
    const lat = n.rivalLane[i] - n.lane;
    if (Math.abs(along) >= KART_LEN || Math.abs(lat) >= KART_W) continue;
    const dir = lat > 0.001 ? 1 : lat < -0.001 ? -1 : (n.lane >= 0 ? 1 : -1);
    const pen = KART_W - Math.abs(lat);
    n.lane = Math.max(-laneLimit, Math.min(laneLimit, n.lane - dir * pen * 0.45));
    n.rivalLane[i] = Math.max(-LANE_EDGE, Math.min(LANE_EDGE, n.rivalLane[i] + dir * pen * 0.65));
    /* A rival pinned against the edge of the road has nowhere to be shoved, so
       the player is held at its bumper instead of driving through it. */
    if (Math.abs(n.rivalLane[i] - n.lane) < KART_W * 0.5) {
      if (along >= 0) n.distance = Math.min(n.distance, n.rivals[i] - KART_LEN * 0.9);
      else n.rivals[i] = Math.min(n.rivals[i], n.distance - KART_LEN * 0.9);
    }
    /* Contact costs a little momentum — once per hit, not once per frame of it. */
    /* Overdrive: contact spins the rival out instead of costing you pace. */
    if (fury) {
      n.rivalStun[i] = Math.max(n.rivalStun[i], 90);
      n.rivalSpin[i] = 34;
      n.starHits = (n.starHits || 0) + 1;
      if (bulletOn) n.barryHits = (n.barryHits || 0) + 1;
      n.score = (n.score || 0) + Math.round(35 * (n.combo || 1));
      n.rivals[i] -= 3 * massOf(s.kart || 0);
    } else if (n.tick - (s.bumpTick ?? -999) > 10) {
      n.bumps = (s.bumps || 0) + 1;
      n.bumpTick = n.tick;
      n.speed *= 0.985;
      n.rivals[i] += 0.12;
    }
  }
  /* Oil slicks age out, and a rival that drives over one spins: a long stun
     plus a shove back down the road, so the slick is worth the crate. */
  n.oils = (n.oils || []).filter(o => o.ttl > 0).map(o => ({...o, ttl: o.ttl - 1}));

  /* Dynamite: fuse, then blast. Resolved after the slicks so a charge that goes
     off this tick hits rivals at their position for this tick, not last. */
  if ((n.dynamites || []).length) {
    const live = [];
    for (const d0 of n.dynamites) {
      const dyn = {...d0, ttl: d0.ttl - 1, age: (d0.age || 0) + 1};
      /* A thrown charge rolls forward and slows to a stop. */
      if ((dyn.spd || 0) > 0.5) { dyn.d += dyn.spd / 60; dyn.spd *= DYNAMITE_DRAG; } else dyn.spd = 0;
      const owner = dyn.owner || 0;
      /* Contact: any kart but the thrower sets it off. */
      let touched = false;
      for (let i = 0; i < n.rivals.length && !touched; i++) {
        if (owner === i + 1) continue;
        if (Math.abs(n.rivals[i] - dyn.d) < DYNAMITE_CONTACT && Math.abs((n.rivalLane[i] || 0) - dyn.lane) < DYNAMITE_CONTACT_LANE) touched = true;
      }
      if (!touched && owner !== 0 && Math.abs(n.distance - dyn.d) < DYNAMITE_CONTACT && Math.abs(n.lane - dyn.lane) < DYNAMITE_CONTACT_LANE) touched = true;
      if (d0.fuse > 0 && !touched) { live.push({...dyn, fuse: d0.fuse - 1}); continue; }
      /* Boom. */
      n.explosions = [...(n.explosions || []), {d: dyn.d, lane: dyn.lane, ttl: DYNAMITE_BLAST_TICKS}];
      n.blastCount = (n.blastCount || 0) + 1;
      let caught = 0;
      for (let i = 0; i < n.rivals.length; i++) {
        if (owner === i + 1) continue;
        if (Math.abs(n.rivals[i] - dyn.d) > DYNAMITE_RADIUS) continue;
        if (Math.abs((n.rivalLane[i] || 0) - dyn.lane) > DYNAMITE_LANE_REACH) continue;
        /* Only the player's own charge scores; a rival's charge just knocks. */
        if (owner === 0) caught++;
        if (n.rivalShield[i] > 0) { n.rivalShield[i] = Math.max(0, n.rivalShield[i] - 40); continue; }
        n.rivalStun[i] = Math.max(n.rivalStun[i] || 0, DYNAMITE_STUN);
        n.rivalSpin[i] = Math.max(n.rivalSpin[i] || 0, 40);
        n.rivals[i] -= 6;
      }
      /* The player's kart: not for the player's own charge, not through Overdrive. */
      if (owner !== 0 && !fury && Math.abs(n.distance - dyn.d) <= DYNAMITE_PLAYER_RADIUS && Math.abs(n.lane - dyn.lane) <= DYNAMITE_LANE_REACH) {
        if (n.shield > 0) {
          n.shield = 0;
          n.shieldFlash = 22;
        } else {
          n.spin = DYNAMITE_PLAYER_SPIN;
          n.spinHits = (n.spinHits || 0) + 1;
          n.blastHit = (n.blastHit || 0) + 1;
          n.speed *= 0.4;
          n.combo = 1;
          n.driftBank = 0;
          const kick = n.lane >= dyn.lane ? 1 : -1;
          n.lane = Math.max(-laneLimit, Math.min(laneLimit, n.lane + kick * 2.5));
        }
      }
      if (caught) {
        n.blasts = (n.blasts || 0) + 1;
        n.hits = (n.hits || 0) + caught;
        n.score = (n.score || 0) + Math.round(60 * caught * (n.combo || 1));
        n.combo = Math.min(8, Math.round(((n.combo || 1) + 0.4) * 10) / 10);
      }
    }
    n.dynamites = live;
  }
  /* Fireballs fade out on their own. */
  n.explosions = (n.explosions || []).map(e => ({...e, ttl: e.ttl - 1})).filter(e => e.ttl > 0);
  for (const oil of n.oils) {
    if (oil.spent) continue;
    for (let i = 0; i < n.rivals.length; i++) {
      if (n.rivalStun[i] > 0) continue;
      if (Math.abs(n.rivals[i] - oil.d) < 9 && Math.abs(n.rivalLane[i] - oil.lane) < 3.4) {
        n.rivalStun[i] = 130;
        n.rivals[i] -= 7;
        oil.spent = true;
        n.oilHits = (s.oilHits || 0) + 1;
        n.score = (n.score || 0) + Math.round(30 * (n.combo || 1));
        break;
      }
    }
  }

  /* Overdrive and Barry wipe out slicks they drive over. */
  if (fury) {
    n.oils = n.oils.filter(o => {
      if (Math.abs(o.d - n.distance) < 14 && Math.abs(o.lane - n.lane) < 4.2) {
        n.starHits = (n.starHits || 0) + 1;
        return false;
      }
      return true;
    });
  }

  /* Rivals can shove each other too, now that their lanes move. */
  for (let i = 0; i < n.rivalLane.length; i++) {
    for (let j = i + 1; j < n.rivalLane.length; j++) {
      if (Math.abs(n.rivals[j] - n.rivals[i]) >= KART_LEN) continue;
      const dl = n.rivalLane[j] - n.rivalLane[i];
      if (Math.abs(dl) >= KART_W) continue;
      const d = dl >= 0 ? 1 : -1;
      const push = (KART_W - Math.abs(dl)) * 0.5;
      n.rivalLane[i] = Math.max(-LANE_EDGE, Math.min(LANE_EDGE, n.rivalLane[i] - d * push));
      n.rivalLane[j] = Math.max(-LANE_EDGE, Math.min(LANE_EDGE, n.rivalLane[j] + d * push));
    }
  }

  // Projectiles travel forward and stun the first rival they reach.
  n.shots = n.shots.filter(shot => shot.ttl > 0).map(shot => ({...shot, d: shot.d + shot.spd / 60, ttl: shot.ttl - 1, age: (shot.age || 0) + 1}));
  n.rivalSpin = n.rivalSpin.map(v => Math.max(0, v - 1));
  for (const shot of n.shots) {
    /* Overdrive ploughs through peels instead of hitting them. */
    if (fury && shot.kind === 'banana' && shot.ttl > 0 && Math.abs(shot.d - n.distance) < 14 && Math.abs(shot.lane - n.lane) < 4.2) {
      shot.ttl = 0;
      n.starHits = (n.starHits || 0) + 1;
      continue;
    }
    /* Peels lie where they were dropped, so anyone can run over them — but a
       peel needs a moment to settle, so the driver who threw it does not spin
       on their own toss. */
    if (shot.kind === 'banana' && shot.ttl > 0 && !fury && (shot.age || 0) > 24 && Math.abs(shot.d - n.distance) < 3 && Math.abs(shot.lane - n.lane) < 3.6) {
      n.spin = 34;
      n.spinHits = (n.spinHits || 0) + 1;
      n.combo = 1;
      n.driftBank = 0;
      shot.ttl = 0;
      continue;
    }
    for (let i = 0; i < n.rivals.length; i++) {
      const ahead = n.rivals[i] - shot.d;
      if (shot.kind === 'homing' && shot.spd > 0) {
        /* Bends toward whoever is ahead: a step in lane each tick. */
        let best = -1, bestGap = 1e9;
        for (let i = 0; i < n.rivals.length; i++) {
          const gap = n.rivals[i] - shot.d;
          if (gap > -4 && gap < bestGap) { bestGap = gap; best = i; }
        }
        if (best >= 0) {
          const want = (n.rivalLane && n.rivalLane[best] !== undefined) ? n.rivalLane[best] : shot.lane;
          shot.lane += Math.max(-0.13, Math.min(0.13, want - shot.lane));
        }
      }
      const reach = shot.kind === 'banana' ? 3.2 : shot.kind === 'homing' ? 22 : 20;
      /* A rival's own shell never hits the rival that threw it. */
      if (shot.rival === i + 1) continue;
      /* A moving shot only hits what lies in its direction of travel (with room for
         a kart level with the thrower): a shell thrown forward used to clip
         a kart sitting just behind the thrower, and one thrown back clipped a kart
         just ahead. A peel on the road hits whoever rolls over it, either side. */
      const dir = shot.spd < 0 ? -1 : 1;
      const inReach = shot.kind === 'banana' || shot.spd === 0 ? Math.abs(ahead) < reach : (ahead * dir > -10 && ahead * dir < reach);
      if (inReach && Math.abs(shot.lane - n.rivalLane[i]) < 4.5 && shot.ttl > 0) {
        if (n.rivalShield[i] > 0) { n.rivalShield[i] = Math.max(0, n.rivalShield[i] - 20); }
        else n.rivalStun[i] = shot.kind === 'shell' ? 90 : 60;
        /* A peeled rival spins out visibly as well as slowing down. */
        if (shot.kind === 'banana') n.rivalSpin[i] = 34;
        shot.ttl = 0;
        /* Only the player's own shots score; a rival's shell just stuns. */
        if (!shot.rival) {
          n.hits = (n.hits || 0) + 1;
          n.score = (n.score || 0) + Math.round(40 * (n.combo || 1));
          n.combo = Math.min(8, Math.round(((n.combo || 1) + 0.4) * 10) / 10);
        }
        break;
      }
    }
  }

  // Rivals occasionally fire back at the player.
  n.incoming = Math.max(0, (s.incoming || 0) - 1);
  for (let i = 0; i < n.rivals.length; i++) {
    if (n.tick % 520 === 210 + i * 70 && i > 0 && Math.abs(n.rivals[i] - n.distance) < 130 && s.hit === 0 && !starOn) {
      /* Warning length is part of the circuit's balance row. */
      n.incoming = circuitTune(s.track).warnTicks;
    }
    /* A rival ahead sometimes lobs a peel back down the road behind itself,
       which is the one the player is most likely to run over. */
    if (n.tick > 1200 && n.tick % 1500 === 340 + i * 130 && n.rivals[i] > n.distance + 20 && n.rivals[i] - n.distance < 120 && Math.abs(n.rivalLane[i]-n.lane)<3.8) {
      n.shots.push({kind: 'banana', d: n.rivals[i] - 12, lane: n.rivalLane[i], spd: 0, ttl: 320, age: 30});
    }
  }

  const prevPosition = s.position;
  n.position = 1 + n.rivals.filter(d => d > n.distance).length;
  if (n.position < prevPosition) n.score = (n.score || 0) + Math.round(20 * (n.combo || 1)) * (prevPosition - n.position);
  if(n.rivals.length&&!n.heatTime){
    const pass=s.tick>0?Math.max(0,prevPosition-n.position):0;
    const close=pass&&n.rivals.some((d,i)=>{
      const gap=Math.abs(n.rivalLane[i]-n.lane);
      return s.rivals[i]>s.distance&&d<=n.distance&&gap>KART_W&&gap<KART_W+1.6;
    });
    const points=pass*12+(close?8:0)+(n.deliveries>s.deliveries?12:0)+(n.landings>s.landings?16:0)
      +(n.mini>(s.mini||0)?15:0)+(n.draftBoost>(s.draftBoost||0)?12:0)+(n.chevHits>(s.chevHits||0)?8:0);
    n.heat=Math.min(100,(s.heat||0)+points);
  }
  n.bestCombo = Math.max(n.bestCombo || 1, n.combo || 1);
  const raceLength = (RACE_LENGTH / 3) * (n.laps || 3);
  if (n.smoke > 0) n.smoke = Math.max(0, n.smoke - 1);
  if (n.distance >= raceLength) {
    n.finishDistance=n.distance; // Match the unrounded distance used to rank the finish.
    n.distance = RACE_LENGTH;
    n.phase = 'finished';
  }
  return n;
}

export function isGameOver(s) {
  return s.phase === 'finished' ? {over: true, winner: s.position === 1 ? s.players[0] : 'rival'} : {over: false};
}

export function viewFor(s, id) {
  return {...s, you: id, goal: 'Finish three laps', nextStep: 'Race through the delivery gates and fire your weapon'};
}
