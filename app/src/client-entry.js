import {terrain,raceWalls,skylineLights} from './scenic-pass.js';
import {fitLamps} from './rear-lamps.js';
import {landmarks} from './landmarks.js';
import {showHandbook} from './item-guide.js';
import {pulse} from './customs.js';
import {events} from './events.js';
import {awardRace,awardOnline,dress} from './league.js';
import {grade,verge} from './verge.js';

import {changed,installCloud,switchSave} from './cloud.js';
import {installBay} from "./bay.js";
import {itemFX} from './item-fx.js';
import {wonderWorld} from './wonder.js';
import {styleKart,garageKit} from './customs.js';
import {medals,splitClock,progress} from './rewards.js';
import {pitlane} from './pitlane.js';
import {coursePicker} from './course-picker.js';
import {raceDetail,raceSky} from './circuit-art.js';
import {createBeach} from './belmont.js';
import {rideRamp,rivalFlight} from './jump-motion.js';
import {buildJumps} from './jump-art.js';
import {liveStage} from './live-stage.js';
import {glossHighlights,reflectiveRoad} from './reflections.js';
import {showcase} from './showcase.js';
import {installTour} from './tour.js';
import {installRaceUI} from './race-ui.js';
import {privateRace} from './online.js';
import {scenery} from './scenery.js';
import {traction, adapt, renderPlan, sceneRatio, qualityLevels} from './ride.js';
import {steeringRange, startSteering, moveSteering} from './steering.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {collectGpu, disposeObject3D} from './gpu-memory.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {LOOKS, rivalLook, buildKartModel, setKartEnvironment} from './karts.js';
import {setup, applyAction, validateAction, isDirectionalItem, TRACK_ZONES, zoneAt, PAD_SPACING, PAD_LANES, PAD_WIDTH, PAD_DEPTH, tunePaceFactor, trackFeatures, hazardLane, isSlideHazard, BRANCHES, branchCenter, launchFromCountdown, HAZARD_KIND, AIR_TICKS, CHEV_WIDTH, CHEV_DEPTH} from './logic.js';
import {COURSE_ACCENTS, paintCourseHero, roadGeometry, strataTexture, seaTexture} from './presentation.js';
import {copySeatFromRig} from './grid-seat.js';
import {nudgeFor} from './driver-nudge.js';
import {ROUTES, routePoint} from './route.js';
import {dailyDateKey, dailyTrackIndex, DAILY_TRACK_COUNT, dailyStorageKey, dailyBadgeDate, parseDailyBest, isNewDailyBest, mergeDailyBest} from './daily.js';
import {drawResultCard, buildCaption, cardFileName, placeLabel, SHARE_URL} from './share-card.js';

const $ = id => document.getElementById(id);
/* One clamp helper for the whole file. It is declared up here because the music
   engine reaches for it during start-up, before the later helpers exist. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* no-store: the stage list is built from this file, so a cached copy hides
   newly added circuits from a returning player. */
const S = await fetch('/strings.json', {cache: 'no-store'}).then(r => r.json());
const racers = S.racers;
let rivalsInfo = S.rivals,episode=null,passAt=-1000;
/* Ghost 00 as a garage driver: only the owner racer Foreign Buffett sees him. */
const GHOST_OWNER_ID='EsxbpFEu6EJ9Xps01vq1JA';
function ghostOwner(){try{return JSON.parse(localStorage.getItem('sd-id.v1')||'null')?.id===GHOST_OWNER_ID}catch{return false}}
let ghostPick=false;
try{ghostPick=ghostOwner()&&localStorage.getItem('sd-ghost-pick')==='1'}catch{}
function racingGhost(){return !!episode?.ghost||ghostPick}
function saveGhostPick(){try{if(ghostOwner())localStorage.setItem('sd-ghost-pick',ghostPick?'1':'0')}catch{}}
function react(now,t){
 const node=karts[0]?.userData.driverNodes?.[0];
 const u=t??((now-passAt)/600);
 if(!node||u<0||u>=1||jumpReduced.matches)return p3Render();
 const a=Math.sin(Math.PI*u)*(t!=null&&Number(selected)===2&&Number(kartPick)===2?.22:1),id=Number(selected),r=node.rotation,x=r.x,z=r.z;
 try{
  r.x+=a*(t!=null&&state.position>3?.12:.08*Math.sin(u*Math.PI*(2+id%3)));
  r.z+=a*(id%2?1:-1)*(t==null?.075:.13)*Math.cos(u*Math.PI*(id%4));
  p3Render()
 }finally{r.x=x;r.z=z}
}
let online;

const isTouch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
const LOW = isTouch || Math.min(innerWidth, innerHeight) < 760;
const Q = LOW ? 0.62 : 1;
const LAP_LENGTH = 1200;
/* Downtown Drop is one open street three laps long, so its distance maps onto
   the whole route once instead of wrapping every lap. */
/* All active stages use the closed three-lap race format. */
const DOWNTOWN_IDX = -1;
const SPAN = () => (trackIndex === DOWNTOWN_IDX ? LAP_LENGTH * 3 : LAP_LENGTH);
document.body.classList.add(isTouch ? 'touch' : 'desktop');

let garageTimer,viewRequest=0;
let selected = 0, state = setup(['you']), running = false, counting = false, loaded = false;
/* The kart you race is picked separately from the driver name and portrait. */
/* Clamped to the last kart in the list, not the old eight: the saved pick has to survive a reload for the hover cars too. */
let kartPick = Math.min(11, Math.max(0, Number(localStorage.getItem('sd-kart')) || 0));
let difficultySel = Math.max(0, Math.min(2, Number(localStorage.getItem('sd-diff') ?? 1)));
/* Chase camera by default; the driver-view toggle puts the eye at the seat. */
let fpView = localStorage.getItem('sd-view') === 'fp';
const EYE_HEIGHT = 1.88, EYE_FORWARD = 1.32;
/* Close chase rig: just behind and above the seat, looking over the driver. */
const CAM_BACK = 8.5, CAM_HEIGHT = 2.55, CAM_SIDE = .2, CAM_LOOK = 11.5, CAM_LOOK_Y = 2.9;
let renderer, scene, camera, karts = [], world = {}, last = 0, acc = 0;
let eventUntil = 0, eventText = '', frameCount = 0, fps = 60, frameStart = 0, uiTick = 0;
let lateral = 0, bodyYaw = 0, bodyRoll = 0, bodyPitch = 0, priorSpeed = 0;
let smoothSteer = 0, smoothThrottle = 0, topSpeed = 0, lastLap = 1, lastScore = 0, lapSplits = [], lapMarkT = 0;
/* Daily Track Challenge state: dailyMode = the player chose the daily from the title screen,
   dailyRun = the race currently on the grid/track IS a daily run, lastResultCard = data for the share card. */
let dailyMode = false, dailyPrevTrack = -1, dailyRun = null, lastResultCard = null;
/* The pedal as the sound engine hears it: 1 wide open, ~.32 on the brake. */
let engineLoad = 1;
let lastPos = 0, lastItem = null, lastOrderKey = '';
const planFor=mode=>renderPlan(mode,isTouch,innerWidth,innerHeight,devicePixelRatio||1);
let PERF=planFor('auto');
// Keep the driver readable while effects warm up. Preserve the low-cost preset.
function raceRatio(){
  const base=sceneRatio(PERF.level,isTouch,PERF.cap);
  if(!isTouch || PERF.mode==='performance')return base;
  const budget=PERF.mode==='ultra'?3600000:PERF.level===2?1280000:960000;
  return Math.max(base,Math.min([1.12,1.32,1.72,1.75][PERF.level],
    devicePixelRatio||1,Math.sqrt(budget/Math.max(1,innerWidth*innerHeight))));
}
let pixelRatio=raceRatio();
const gfxHints={
  auto:'Adjusts detail as you drive to keep turns smooth.',
  performance:'Lighter reflections and fewer particles for busy races.',
  balanced:'Sharper roads with moderate reflections and effects.',
  ultra:'Adaptive Ultra · native phone detail or up to 4K on desktop. Higher battery use.'
};
function configureGraphics(mode,keepLevel=false){
  const prev=PERF;
  PERF=planFor(mode);
  if(keepLevel&&prev.mode===mode){
    PERF.level=Math.min(prev.level,PERF.ceiling);
    PERF.effects=Math.min(prev.effects,PERF.level);
  }
  const next=raceRatio();
  if(loaded&&renderer&&Math.abs(renderer.getPixelRatio()-next)>.001)renderer.setPixelRatio(next);
  pixelRatio=next;
}
const keys = new Set();

const DRIVER_FALLBACK = ['#b98cff', '#3fe0d0', '#c5fa4b', '#ff6b8a'];
/* The garage portrait is the source of truth: the driver model on the grid
   is built from the very same look, so a pick never turns into a stranger. */
function driverSpec(i) {
  const r = racers[i] || racers[0] || {};
  const look = LOOKS[i % LOOKS.length];
  return {
    name: r.name || 'DRIVER',
    role: r.role || '',
    accent: r.accent || look.accent,
    number: r.number || look.kart.number,
    look
  };
}
function rivalSpec(i) {
  const r = rivalsInfo[i] || {};
  const accent = r.color || DRIVER_FALLBACK[i % 4];
  const name = r.name || 'RIVAL';
  return {name, accent, number: String(30 + i * 7), look: rivalLook(i, name, accent)};
}
function paintDriverChrome() {
  const spec = ghostPick ? {name:'Ghost 00',accent:'#52f4ff',number:'00'} : driverSpec(selected);
  if ($('rankDot')) $('rankDot').style.background = spec.accent;
  if ($('rankName')) $('rankName').textContent = spec.name.toUpperCase();
  if ($('rankNumber')) $('rankNumber').textContent = '#' + spec.number;
  if ($('startLabel')) $('startLabel').textContent = 'START AS ' + spec.name.toUpperCase();
}
paintDriverChrome();

const trackInfo = S.tracks;
const itemInfo = S.items;
/* Kart picker shows the karts on their own, so the choice is about the machine
   rather than a second copy of the driver cards. */
const KART_KEYS = ['vex', 'trip', 'braidz', 'static', 'nova', 'chrome', 'carbon', 'mint', 'thrust', 'apex', 'buggy', 'saucer', 'frost', 'bong', 'cloudy'];
/* ONE KART PER CHARACTER. The garage no longer offers a kart choice: each
   racer owns their machine, so a driver only ever has to fit their own vehicle
   and no cross-kart seat table is needed. Index for index, driver i drives
   kart i — 15 characters, 15 bodies. */
const KART_FOR_DRIVER = KART_KEYS.map((_, i) => i);
const KART_LABELS = ['CHARCOAL NEON', 'SUNSET GRADIENT', 'BLACK LIME', 'GRAFFITI', 'GRAPE VOLT', 'CHROME RED', 'CARBON GOLD', 'MINT SWIRL', 'LIME THRUST', 'BLUE APEX', 'DUNE RAIL', 'GREEN SAUCER', 'GLACIER ICE', 'MAD SCIENCE', 'CLOUD NINE'];
/* Each kart carries its own accent so the eight cards read apart at a glance. */
const KART_ACCENTS = ['#7ce8ff', '#ff7a59', '#c5fa4b', '#ff6b8a', '#8a5bff', '#ff3b30', '#ffd166', '#31d6c4', '#b6ff3d', '#3fa9ff', '#ffb038', '#8dff5e', '#bfe9ff', '#8cff3d', '#e6e0ff'];
/* Alternate front three-quarter art, shown while a kart is hovered or selected. */
/* Garage-preview driver rotation per kart. The preview rig and the race rig face
   opposite ways for some bodies, so this is separate from the race seat table. */
const PREVIEW_DRIVER_ROT = {};
/* Drivers are captured sitting in a kart, so on the bike their knees read as a
   footwell. Sinking them into the bodywork and leaning them in turns that kart
   pose into a rider straddling the machine. */
/* Rider posture on the bike, applied identically in the garage and on track so
   the two views cannot disagree. The other bodies keep their own table values. */
const PREVIEW_DRIVER_LEAN = {12: 0.26};
const PREVIEW_DRIVER_SINK = {12: 0.16};
const BIKE_LEAN = 0.26;
const BIKE_SINK = 0.16;
const KART_FRONT = {};
/* Per-kart model scale. The hover board's mesh comes in far larger than a kart,
   so it is scaled to sit at kart size on the grid. */
/* Cloud Nine arrives at roughly 1.02 raw units tall where every other kart is
   ~1.73, so it needs its own factor. The value is DIVIDED by the shared
   KART_MODEL_SCALE because the rig multiplies the root by that again — setting
   it in rig units is what made the first attempt come out at 5.96. */
/* Cloud Nine's own model is far smaller than every other kart (raw 1.02 against
   ~1.73), so it needs its own factor. The value is DIVIDED by the shared
   KART_MODEL_SCALE because the rig multiplies the root by that again — setting
   it in rig units is what produced 5.96 the first time. */
const KART_MODEL_SCALE_BY_KART = {};
let trackIndex = 0, worldTrack = -1;

/* Four themed circuits, one per level of the championship. Each entry owns its
   whole look: sky gradient, ground, kerbs, props and the theme flag buildWorld
   switches on. */
const TRACKS = [
  {key: 'snow', theme: 'snow',
   sky: ['#1d4a7c', '#3f7fb8', '#7fc0e0', '#cfeaf4', '#f2fbff'], fog: '#dff0f7', fogFar: 980, exposure: 1.14,
   water: null, land: '#eef6fb', turf: '#e4f0f7', floor: '#e8f3f9',
   buildings: ['#cfe3f0', '#b9d6e6', '#dcecf5'],
   neon: ['#7ce8ff', '#ffffff'], kerbA: '#ffffff', kerbB: '#e0453f',
   road: '#262d36', shoulder: '#b9ccd9', line: '#ffffff',
   sun: '#ffffff', hemiA: '#eaf7ff', hemiB: '#9fc4d8', harbor: false, canyon: true, night: false},
  {key: 'island', theme: 'island',
   sky: ['#1f6fd0', '#48a8e8', '#8fd6f2', '#cdf0f7', '#f2fdff'], fog: '#bfeaf2', fogFar: 1040, exposure: 1.2,
   water: '#25c9d6', land: '#f4e3b4', turf: '#7fc95e', floor: '#0f8f9c',
   buildings: ['#ffd9a8', '#9fe3c8', '#ffb9a8', '#cfe6ff'],
   neon: ['#ff7a59', '#25d9c4'], kerbA: '#ffffff', kerbB: '#ff6f4d',
   road: '#4d5f63', shoulder: '#f6ecd2', line: '#fffdf2',
   sun: '#fff6d8', hemiA: '#f2fdff', hemiB: '#2f8fa8', harbor: false, canyon: false, night: false},
  {key: 'city', theme: 'city',
   sky: ['#2a3f8f', '#5a6fd0', '#8fa8e8', '#cfdcf7', '#f2f6ff'], fog: '#c8d6ef', fogFar: 780, exposure: 1.22,
   water: null, land: '#8f9bb0', turf: '#9aa6bb', floor: '#8b96a8',
   buildings: ['#b9c8e8', '#e8d9f2', '#cfe8dc', '#f2e2c8', '#c8d8f2'],
   neon: ['#ffd166', '#ff7ab8', '#7ce8ff'], kerbA: '#ffffff', kerbB: '#7a5cff',
   road: '#3f4854', shoulder: '#9aa6bb', line: '#ffffff',
   sun: '#fff2d8', hemiA: '#eef2ff', hemiB: '#5a6a8a', harbor: true, canyon: false, night: false},
  {key: 'farm', theme: 'farm',
   sky: ['#2f6fb8', '#5fa8dd', '#9fd0ee', '#d8ecf7', '#fbf7e8'], fog: '#e6ecc8', fogFar: 920, exposure: 1.2,
   water: null, land: '#d8c98a', turf: '#8fbf5a', floor: '#9cc46a',
   buildings: ['#c85f4a', '#e8dcc0', '#b9a06a'],
   neon: ['#ffd166', '#e2603f'], kerbA: '#ffffff', kerbB: '#d94f3d',
   road: '#5b5a52', shoulder: '#d8c98a', line: '#fffbe8',
   sun: '#fff3cf', hemiA: '#fdf9e8', hemiB: '#6f8a4a', harbor: false, canyon: false, night: false},
  {key: 'desert', theme: 'desert',
   sky: ['#3b3f80', '#8f4a8e', '#d96a7c', '#ff9340', '#ffdc90'], fog: '#f4a878', fogFar: 880, exposure: 1.26,
   water: null, land: '#d99a63', turf: '#e0a970', floor: '#b9784a',
   buildings: ['#b3745a', '#cc8c64', '#9c6550', '#e3a878'],
   neon: ['#ffd98f', '#ff9c6b'], kerbA: '#fff0d6', kerbB: '#e2603f',
   road: '#5a4340', shoulder: '#e0b083', line: '#fff3d6',
   sun: '#ffd39c', hemiA: '#ffe6c4', hemiB: '#6d4636', harbor: false, canyon: true, night: false},
  {key: 'night', theme: 'city',
   sky: ['#0a1026', '#152046', '#33245c', '#5b3470', '#8f4a6a'], fog: '#2a2a4a', fogFar: 660, exposure: 1.3,
   water: null, land: '#2a3040', turf: '#2a3040', floor: '#1c2230',
   buildings: ['#46608a', '#634f75', '#3a7a86', '#7a5568', '#54708f'],
   neon: ['#69f6ff', '#ff74b1', '#ffd977'], kerbA: '#ffffff', kerbB: '#5b95ff',
   road: '#33434f', shoulder: '#3a4450', line: '#eaf6ff',
   sun: '#c6dcff', hemiA: '#89a6e0', hemiB: '#141a2a', harbor: true, canyon: false, night: true},
  {key: 'beach', theme: 'beach',
   sky: ['#1c86d8', '#4fb2ea', '#8fd9f4', '#d4f2fb', '#fdfaf0'], fog: '#cdeef6', fogFar: 1100, exposure: 1.24,
   water: '#1fbfd4', land: '#f6e3b4', turf: '#e8d49a', floor: '#0e93a8',
   buildings: ['#ffe2b8', '#ffb9a0', '#bfe8dc'],
   neon: ['#ff8a5c', '#31d6c4'], kerbA: '#ffffff', kerbB: '#ff6f4d',
   road: '#55636b', shoulder: '#f7ecd0', line: '#fffdf4',
   sun: '#fff6da', hemiA: '#f4fdff', hemiB: '#3aa3b8', harbor: false, canyon: false, night: false},
  {key: 'socal', theme: 'socal',
   sky: ['#2f74c8', '#5b9fe0', '#9ccdf0', '#e2edf7', '#fff4e2'], fog: '#e8e3cf', fogFar: 1200, exposure: 1.24,
   water: null, land: '#b9b6a8', turf: '#9fae86', floor: '#a8a89c',
   buildings: ['#f2e2c4', '#e8c9a8', '#cfe0e8', '#e6d2d8', '#d8dcc4'],
   neon: ['#ff8f5e', '#ffd166', '#5fd3e8'], kerbA: '#ffffff', kerbB: '#ff8f5e',
   road: '#4a4f57', shoulder: '#c9c3b2', line: '#fffdf2',
   sun: '#fff2cc', hemiA: '#fff6e6', hemiB: '#8f9a86', harbor: true, canyon: false, night: false},
  {key: 'jungle', theme: 'jungle',
   sky: ['#1c6a52', '#379a6e', '#6cc48c', '#bde4b0', '#eef7d8'], fog: '#a9d6a2', fogFar: 760, exposure: 1.18,
   water: null, land: '#3f6b3a', turf: '#2f5d33', floor: '#28492a',
   buildings: ['#7d8f5a', '#9aa86a', '#b3b07a'],
   neon: ['#d8ff7a', '#7ae0b0'], kerbA: '#f4f0d8', kerbB: '#c8b45a',
   road: '#3f4a3f', shoulder: '#5d6b45', line: '#eef7d8',
   sun: '#f4ffd8', hemiA: '#dcf5c8', hemiB: '#2a4a2e', harbor: false, canyon: false, night: false},
  {key: 'volcano', theme: 'volcano',
   sky: ['#2a1a24', '#5a2a30', '#8f3a34', '#c85a38', '#ffb46a'], fog: '#7a3a34', fogFar: 700, exposure: 1.3,
   water: null, land: '#3a3030', turf: '#463634', floor: '#2e2626',
   buildings: ['#4a3a38', '#5c4442', '#3a2e2e'],
   neon: ['#ff8a3c', '#ffd166'], kerbA: '#f7e8d8', kerbB: '#ff5a2a',
   road: '#3a3334', shoulder: '#4a3c38', line: '#ffe9cc',
   sun: '#ffb070', hemiA: '#ffd0a8', hemiB: '#3a2226', harbor: false, canyon: true, night: false},
  {key: 'moon', theme: 'moon',
   sky: ['#03040c', '#070a18', '#0d1426', '#162036', '#2a3a58'], fog: '#12192a', fogFar: 1100, exposure: 1.1,
   /* Dark basalt regolith. The old values were pale greys that read as snow
      under the bright key light, which is why the level still felt like
      Frostbite even after the snow props were removed. */
   water: null, land: '#4b4e57', turf: '#3f4249', floor: '#33363c',
   buildings: ['#b9c2cc', '#9aa6b4', '#cfd6de'],
   neon: ['#8fe3ff', '#ffffff'], kerbA: '#ffffff', kerbB: '#ff6a4a',
   road: '#3a3d45', shoulder: '#4b4e57', line: '#eaf2ff',
   sun: '#c9d6ff', hemiA: '#41506e', hemiB: '#0d1220', harbor: false, canyon: true, night: true},
  {key: 'rain', theme: 'rain',
   sky: ['#1c2a3e', '#334a63', '#54738f', '#8fa8bd', '#e6a878'], fog: '#6d8496', fogFar: 820, exposure: 1.2,
   water: '#2d5f6e', land: '#6f7d6a', turf: '#5e6f5c', floor: '#2c4550',
   buildings: ['#8fa6b4', '#a8b8b0', '#c2a88f'],
   neon: ['#31d6c4', '#ff8a5c'], kerbA: '#ffffff', kerbB: '#ff6f4d',
   road: '#3a4248', shoulder: '#6f7d6a', line: '#eaf6ff',
   sun: '#ffd9b0', hemiA: '#cddce8', hemiB: '#2c3a44', harbor: true, canyon: false, night: false},
  {key: 'tokyo', theme: 'city',
   sky: ['#0a0a1e', '#161034', '#2a1450', '#4a1a5e', '#7a2a6a'], fog: '#2a1442', fogFar: 760, exposure: 1.3,
   water: null, land: '#2a2438', turf: '#241f31', floor: '#1d1a28',
   buildings: ['#3a2a52', '#52266a', '#2a3a6a', '#6a2a4a'], 
   neon: ['#ff3fa4', '#3fe8ff'], kerbA: '#ffffff', kerbB: '#ff3fa4',
   road: '#22202c', shoulder: '#332a44', line: '#ffe8ff',
   sun: '#d8c8ff', hemiA: '#3a2a6a', hemiB: '#0a0a18', harbor: false, canyon: false, night: true},
  {key: 'sewer', theme: 'sewer',
   sky: ['#05070a', '#070a10', '#0a0e16', '#0c121a', '#101822'], fog: '#0a1016', fogFar: 420, exposure: 1.2,
   water: '#284a2a', land: '#3a3a34', turf: '#2e2e2a', floor: '#26302a',
   buildings: ['#3a3a34', '#44443c', '#2e2e2a'],
   neon: ['#a6ff3f', '#3fffc8'], kerbA: '#c8c8b4', kerbB: '#7ac83c',
   road: '#26262a', shoulder: '#333330', line: '#e8ffd8',
   sun: '#c8ffd0', hemiA: '#2a3a2a', hemiB: '#070a08', harbor: false, canyon: false, night: true},
  {key: 'socal', theme: 'beach',
   sky: ['#2f8ede', '#59aee8', '#9cd6f4', '#d8ecf8', '#fff6e2'], fog: '#d8eef8', fogFar: 1000, exposure: 1.22,
   water: '#2fc4d8', land: '#f2e2b8', turf: '#e8d69a', floor: '#1fb0c8',
   buildings: ['#ffb9a8', '#ffd9a8', '#9fe3c8', '#cfe6ff'],
   neon: ['#ff7a59', '#31d6c4'], kerbA: '#ffffff', kerbB: '#ff7a59',
   road: '#5a5f6a', shoulder: '#e6d6a8', line: '#fffdf0',
   sun: '#fff3d8', hemiA: '#fff8e8', hemiB: '#8fb8c8', harbor: true, canyon: false, night: false},

  {key:'belmont',theme:'belmont',
   sky:['#076aca','#219bf2','#62cdfc','#baeaff','#fff1cf'],fog:'#b6e4f5',fogFar:440,exposure:1.04,
   water:'#00bccd',land:'#efc478',turf:'#f6cf85',floor:'#2cbce4',
   buildings:['#ff9569','#ffdf8c','#a2d7d7','#ece9dc'],neon:['#23e3ee','#ff9524','#ffe560'],
   road:'#ffc96d',shoulder:'#ffe7ba',line:'#ffffff',kerbA:'#fffde9',kerbB:'#ff7438',
   sun:'#fff3db',hemiA:'#fff5e6',hemiB:'#9ababa',harbor:true,canyon:false,night:false},
{"key": "lab404", "theme": "lab404", "sky": ["#061121", "#134465", "#28d9c8", "#dffff5", "#193a50"], "fog": "#28d9c8", "fogFar": 380, "exposure": 1.04, "water": null, "land": "#193a50", "turf": "#193a50", "floor": "#193a50", "buildings": ["#061121", "#134465", "#28d9c8"], "neon": ["#dffff5", "#28d9c8", "#134465"], "road": "#253444", "shoulder": "#134465", "line": "#dffff5", "kerbA": "#dffff5", "kerbB": "#28d9c8", "sun": "#dffff5", "hemiA": "#dffff5", "hemiB": "#193a50", "night": true},
{"key": "yeti", "theme": "yeti", "sky": ["#142159", "#3764ac", "#96d9ff", "#f6ffff", "#96b4e1"], "fog": "#96d9ff", "fogFar": 380, "exposure": 1.04, "water": null, "land": "#96b4e1", "turf": "#96b4e1", "floor": "#c4e4ff", "buildings": ["#142159", "#3764ac", "#96d9ff"], "neon": ["#f6ffff", "#96d9ff", "#3764ac"], "road": "#385878", "shoulder": "#3764ac", "line": "#f6ffff", "kerbA": "#f6ffff", "kerbB": "#96d9ff", "sun": "#f6ffff", "hemiA": "#f6ffff", "hemiB": "#96b4e1", "night": false},
{"key": "losangeles", "theme": "losangeles", "sky": ["#432869", "#df6389", "#ffa057", "#ffe794", "#744d79"], "fog": "#ffa057", "fogFar": 380, "exposure": 1.04, "water": null, "land": "#744d79", "turf": "#744d79", "floor": "#4a3955", "buildings": ["#432869", "#df6389", "#ffa057"], "neon": ["#ffe794", "#ffa057", "#df6389"], "road": "#261747", "shoulder": "#df6389", "line": "#ffe794", "kerbA": "#ffe794", "kerbB": "#ffa057", "sun": "#ffe794", "hemiA": "#ffe794", "hemiB": "#744d79", "night": false},
{"key": "clover", "theme": "clover", "sky": ["#156ac7", "#5cbce7", "#fff5c8", "#fffff4", "#78b543"], "fog": "#fff5c8", "fogFar": 380, "exposure": 1.04, "water": null, "land": "#78b543", "turf": "#78b543", "floor": "#80ba42", "buildings": ["#156ac7", "#5cbce7", "#fff5c8"], "neon": ["#fffff4", "#fff5c8", "#5cbce7"], "road": "#665349", "shoulder": "#5cbce7", "line": "#fffff4", "kerbA": "#fffff4", "kerbB": "#fff5c8", "sun": "#fffff4", "hemiA": "#fffff4", "hemiB": "#78b543", "night": false}
];

/* The theme dresses the circuit; the route in route.js decides its shape, so no
   two levels share a layout or turn the same way round the lap. */
TRACKS.forEach((t, i) => { t.route = ROUTES[i % ROUTES.length]; });

/* Paint, chrome and helmet glass are lit by a small painted sky rather than
   plain lamps, so bodywork picks up the sunset instead of reading flat. Built
   from the active circuit's own palette through the renderer's PMREM. */
function kartEnvMap(T0, keepRT) {
  const T = T0 || TRACKS[Math.max(0, worldTrack < 0 ? trackIndex : worldTrack)] || TRACKS[0];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, T.sky[0]);
  g.addColorStop(.34, T.sky[1]);
  g.addColorStop(.5, T.sky[2]);
  g.addColorStop(.6, T.sky[3]);
  g.addColorStop(.68, T.sky[4]);
  g.addColorStop(.8, trackFog(T));
  g.addColorStop(1, T.road);
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 256);
  const s = x.createRadialGradient(148, 148, 4, 148, 148, 96);
  s.addColorStop(0, 'rgba(255,248,220,.95)');
  s.addColorStop(.5, 'rgba(255,214,160,.45)');
  s.addColorStop(1, 'rgba(255,214,160,0)');
  x.fillStyle = s;
  x.fillRect(0, 0, 512, 256);
  x.fillStyle = 'rgba(22,16,36,.45)';
  for (let i = 0; i < 9; i++) x.fillRect(i * 58, 170 - (i % 4) * 8, 18 + (i % 3) * 14, 64);
  /* softbox strips: crisp, elongated highlights are what make paint and
     chrome read as polished instead of plastic */
  [[78, 46, 'rgba(255,236,198,.9)'], [296, 60, 'rgba(206,240,255,.72)'], [430, 34, 'rgba(255,198,146,.62)']]
    .forEach(([cx, w, col]) => {
      const bar = x.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
      bar.addColorStop(0, 'rgba(0,0,0,0)');
      bar.addColorStop(.5, col);
      bar.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = bar;
      x.fillRect(cx - w / 2, 24, w, 132);
    });
  // A horizon break and paired light panels travel across curved bodywork.
  x.save();
  x.globalAlpha=.48;x.fillStyle=T.road;x.fillRect(0,139,512,22);
  for(const start of [14,111,204,344,454]){
    x.fillStyle=T.night?T.kerbA:T.sky[1];x.globalAlpha=.8;
    x.fillRect(start,95,29,36);
    x.fillStyle=T.night?'#aafaff':'#fff7dc';x.globalAlpha=.94;
    x.fillRect(start,99,29,6);x.fillRect(start,108,29,2);
  }
  x.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromEquirectangular(tex);
  pmrem.dispose();
  tex.dispose();
  return keepRT ? rt : rt.texture;
}

const SFX = {ctx: null, effects: null, master: null, noise: null, engine: null};

function sfxCtx() {
  if (!audio.on) return null;
  return audioCtx();
}

function beep(freq, dur, type, gain, delay) {
  const ctx = sfxCtx();
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain || .05, t0);
    osc.connect(g);
    g.connect(SFX.effects);
    osc.start(t0);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + (dur || .16));
    osc.stop(t0 + (dur || .16) + .02);
  } catch (e) {}
}

function sweep(freq, endFreq, dur, type, gain, delay) {
  const ctx = sfxCtx();
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sawtooth';
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(gain || .07, t0);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    osc.connect(g);
    g.connect(SFX.effects);
    osc.start(t0);
    osc.stop(t0 + dur + .02);
  } catch (e) {}
}

/* Garage engine rev: a blip up the range, a longer fall back down, and a puff of
   exhaust noise under it. Used when a kart is picked on the selection screen. */
function revSound() {
  const ctx = sfxCtx();
  if (!ctx) return;
  /* A click is a valid user gesture, so this is where a suspended context is
     allowed to start again. */
  try { if (ctx.state === 'suspended') ctx.resume(); } catch (e) {}
  sweep(74, 220, .32, 'sawtooth', .085);
  sweep(196, 92, .48, 'sawtooth', .07, .28);
  beep(148, .09, 'square', .028, .02);
  beep(112, .07, 'square', .022, .34);
  noiseBurst(.2, 'bandpass', 1100, 340, .035, .26);
}

function noiseBurst(dur, filterType, freq, endFreq, gain, delay) {
  const ctx = sfxCtx();
  if (!ctx || !SFX.noise) return;
  try {
    const t0 = ctx.currentTime + (delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = SFX.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filterType || 'lowpass';
    f.frequency.setValueAtTime(freq || 900, t0);
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    f.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain || .12, t0);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(SFX.effects);
    src.start(t0);
    src.stop(t0 + dur + .03);
  } catch (e) {}
}

function crashSound(big) {
  musicDuckPulse(.6, 260);
  noiseBurst(big ? .46 : .26, 'lowpass', big ? 1500 : 1100, 180, big ? .34 : .2);
  sweep(big ? 130 : 96, 42, big ? .34 : .22, 'sine', big ? .3 : .16);
  noiseBurst(.16, 'highpass', 2600, 900, big ? .12 : .07, .02);
}

/* Kart-on-kart contact: a short body thud, quieter than a cone crash so a
   side-by-side scrap does not drown the engine. */
function bumpSound() {
  noiseBurst(.13, 'lowpass', 820, 240, .15);
  sweep(132, 62, .15, 'triangle', .1);
}

/* Item box: a four-step rise into a bright chime, so driving through a crate
   sounds like a pickup and not like a checkpoint. */
function pickupSound() {
  [784, 988, 1175, 1568].forEach((f, i) => beep(f, .1, 'square', .05, i * .05));
  beep(2093, .26, 'triangle', .038, .2);
  noiseBurst(.14, 'highpass', 5200, 9000, .045, .19);
  musicDuckPulse(.72, 220);
}

function fireSound(kind) {
  /* The weapon voice was mixed far quieter than the engine and the music, so a
     shot on a phone speaker was effectively silent. Resume the context here too:
     firing is a gesture and the first shot after a tab switch was being dropped. */
  try { const c = audioCtx(); if (c && c.state === 'suspended') c.resume(); } catch (err) {}
  musicDuckPulse(.68, 200);
  /* Overdrive had no voice of its own: give it an ascending sparkle, and give
     the smoke screen a soft whoosh that swells as the cloud blooms. */
  if (kind === 'star') {
    sweep(520, 1560, .42, 'triangle', .1);
    sweep(780, 2340, .3, 'sine', .06);
    noiseBurst(.26, 'highpass', 2400, 5200, .07);
    return;
  }
  if (kind === 'smoke') {
    noiseBurst(.55, 'lowpass', 1800, 240, .2);
    sweep(180, 420, .5, 'sine', .09);
    return;
  }
  if (kind === 'shield') {
    sweep(420, 1180, .3, 'triangle', .09);
    noiseBurst(.18, 'bandpass', 2200, 1200, .07);
  } else if (kind === 'oil') {
    noiseBurst(.34, 'lowpass', 1400, 220, .18);
    sweep(220, 90, .3, 'sine', .1);
  } else if (kind === 'nitro') {
    noiseBurst(.42, 'bandpass', 500, 3600, .18);
    sweep(120, 640, .38, 'sawtooth', .1);
    } else if (kind === 'shell') {
    /* Shell: a hard CRACK. Very short, bright, then a fast fall — reads as
       something hard leaving the barrel. */
    noiseBurst(.09, 'highpass', 4200, 1600, .32);
    sweep(1500, 150, .16, 'square', .24);
    sweep(900, 120, .2, 'sawtooth', .16);
    } else if (kind === 'banana') {
    /* Banana: a comedy BOING, all in the low-mids and rising where the shell
       falls, with no noise at all — so the two can never be confused even on a
       phone speaker. */
    sweep(220, 640, .12, 'sine', .26);
    sweep(330, 880, .1, 'triangle', .16, .06);
    sweep(180, 300, .18, 'sine', .12, .02);
  } else if (kind === 'dynamite') {
    /* A fuse hiss and a throw whoosh. */
    noiseBurst(.28, 'bandpass', 900, 3200, .16);
    sweep(260, 760, .24, 'sawtooth', .07);
  } else {
    sweep(1150, 240, .2, 'square', .09);
    noiseBurst(.12, 'highpass', 2200, 900, .08);
  }
}

/* Dynamite going off: a low thump with a crack on top. */
function boomSound() {
  try { musicDuckPulse(.5, 360); } catch (err) {}
  noiseBurst(.75, 'lowpass', 2600, 70, .5);
  sweep(150, 34, .6, 'sine', .42);
  noiseBurst(.18, 'highpass', 3200, 900, .2);
}

function hitRivalSound() {
  musicDuckPulse(.7, 220);
  sweep(300, 70, .2, 'square', .1);
  noiseBurst(.18, 'bandpass', 2400, 700, .12);
}

function boostSound() {
  noiseBurst(.42, 'bandpass', 600, 3200, .14);
  sweep(160, 420, .34, 'sawtooth', .05);
}

/* Drift charge payout: the whoosh is sized by the tier that paid for it, so a
   purple release is audibly bigger than a blue one. */
function driftBurstSound(tier) {
  const t = clamp(Number(tier) || 1, 1, 3);
  const ctx = sfxCtx();
  if (!ctx) return;
  musicDuckPulse(.78, 220);
  sweep(150 + t * 70, 380 + t * 190, .16 + t * .05, 'sawtooth', .05 + t * .015);
  noiseBurst(.14 + t * .05, 'bandpass', 1000 + t * 350, 2400, .05 + t * .02);
}

/* Spark colours per drift tier: blue, orange, purple, matching the HUD bar. */
/* MK64 tiers: blue mini-turbo, orange super mini-turbo, purple ultra mini-turbo;
   index 4 is the Overdrive gold. */
const SPARK_RGB = [[.12, .88, 1], [1, .62, .06], [1, .18, .73], [1, .84, .3]];
const BOOST_CYAN = [.45, .95, 1];
let introAt=0;
let boostFx = 0, speedLinesEl = null;

function sparkAt(w, x, y, z, vx, vy, vz, tier) {
  const i = w.cursor;
  w.cursor = (w.cursor + 1) % w.max;
  w.pos[i * 3] = x; w.pos[i * 3 + 1] = y; w.pos[i * 3 + 2] = z;
  w.vel[i * 3] = vx; w.vel[i * 3 + 1] = vy; w.vel[i * 3 + 2] = vz;
  w.life[i] = .3 + Math.random() * .26;
  const c = SPARK_RGB[clamp(tier, 1, 4) - 1];
  w.col[i * 3] = c[0]; w.col[i * 3 + 1] = c[1]; w.col[i * 3 + 2] = c[2];
}

/* ===== Build 20261212a — Pass 2: visual-only 3D polish =====
   Nothing in here touches physics, steering, speed, collision, AI, racer yaw or
   the HUD. It only tints lights/fog, polishes the road material, makes the boost
   chevrons glow, adds twin exhaust flames and softens the snow sprites. */
const P2_GOLD = new THREE.Color('#ffd9a0');
/* How much golden-hour warmth a circuit takes. Night circuits stay cold; the
   alpine Frostbite stage gets the most. */
function trackGold(T) {
  if (T.night) return 0;
  if (T.theme === 'snow') return .7;
  if (T.theme === 'volcano') return .15;
  if (T.theme === 'sewer') return .08;
  if (T.harbor) return .12;
  return .3;
}
/* One fog colour for the sky dome, the horizon haze and the scene fog, so they
   all agree at the horizon. */
function trackFog(T) {
  return '#' + new THREE.Color(T.fog).lerp(P2_GOLD, trackGold(T) * .22).getHexString();
}

/* Twin exhaust flames: two shared additive cones per kart (outer glow plus a
   white-hot core), laid out in world space from the kart's own heading so each
   model's baked yaw offset is cancelled and Dr. Bong / Cloudy stay aligned. Two
   shared materials and one shared geometry for the whole grid. */
const FLAME_GEO = (() => {
  const g = new THREE.ConeGeometry(.105, 1, 9, 5, true);
  g.translate(0, .5, 0);
  g.rotateX(Math.PI / 2);
  return g;
})();
const FLAME_BACK=1, FLAME_SIDE=.3, FLAME_Y=.36;
const flameColors=['#ff8a2a','#37e6ff','#fff3d6'].map(c=>new THREE.Color(c));
function buildFlameRig(n) {
  // Each kart has two pipes, each with a core and an outer glow.
  // Additive blending allows one unordered batch for the whole field.
  const material=new THREE.MeshBasicMaterial({transparent:true,opacity:.86,
    blending:THREE.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false,side:THREE.DoubleSide});
  // Fade from a hot nozzle through a translucent plume. Use the existing
  // instanced exhaust pass so six karts still share a single draw.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 jetUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\njetUV=uv; transformed.xy*=.86+.36*sin(uv.y*3.141593);');
    shader.fragmentShader='varying vec2 jetUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       float fadeJet=1.-smoothstep(.03,.95,jetUV.y);
       float jetRay=.83+.17*cos(jetUV.x*37.699+jetUV.y*4.);
       outgoingLight=mix(outgoingLight,vec3(1.,.93,.7),.64*(1.-smoothstep(.03,.28,jetUV.y)));
       diffuseColor.a*=fadeJet*jetRay;
       #include <opaque_fragment>`);
  };
  material.forceSinglePass=true;
  const group=new THREE.InstancedMesh(FLAME_GEO,material,n*4);
  group.frustumCulled=false;group.renderOrder=6;group.count=0;
  group.name='Exhaust';group.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.setColorAt(0,flameColors[0]);group.instanceColor.setUsage(THREE.DynamicDrawUsage);
  scene.add(group);P3.disposables.push(group,material);
  return {n,group,pose:new THREE.Object3D()};
}

function updateFlames(now, racing) {
  if (!scene || !karts.length) return;
  if (!world.flames || world.flames.n !== karts.length || world.flames.group.parent !== scene) world.flames = buildFlameRig(karts.length);
  const {group,pose}=world.flames;
  group.count=0;
  for (let i = 0; i < karts.length; i++) {
    const k = karts[i];
    let power = 0, boost = false;
    if (racing && k && k.visible !== false) {
      if (i === 0) {
        const spd = Math.min(1, Math.max(0, (state.speed || 0) / 85));
        boost = !!(state.boosting || (state.nitro || 0) > 0 || (state.star || 0) > 0 || (state.barry || 0) > 0 || (state.mini || 0) > 0);
        const drift = (state.driftTier || 0) > 0;
        boost=boost||state.draftBoost>0||state.landBoost>0||AIRF.kick>.35;
        power = .22 + spd * .38 + (drift ? .22 : 0) + (boost ? .6 : 0) + AIRF.kick*.25;
      } else {
        power = .38 + .08 * Math.sin(now / 90 + i * 2.1);
      }
    }
    const model = i === 0 ? kartPick : (k && k.userData.model);
    for (let s = 0; s < 2; s++) {
      if (power <= .01 || !k) continue;
      const flick = 1 + .16 * Math.sin(now / 38 + s * 1.9 + i * 3.1) + .08 * Math.sin(now / 17 + s * 4.3);
      const len = (.34 + power * 1.65) * flick;
      const wid = .8 + power * .55;
      const heading = k.rotation.y + (i?0:jumpTurn(state)) - (KART_YAW[model] || 0);
      const fx = Math.sin(heading), fz = Math.cos(heading), rx = Math.cos(heading), rz = -Math.sin(heading);
      const side = s ? 1 : -1;
      const x = k.position.x - fx * FLAME_BACK + rx * side * FLAME_SIDE;
      const z = k.position.z - fz * FLAME_BACK + rz * side * FLAME_SIDE;
      const pitch=k.userData.jumpPitch||0;
      const y = k.position.y + FLAME_Y + Math.sin(pitch)*FLAME_BACK;
      if(k.userData.jets){
        const jet=k.userData.jetTip.copy(k.userData.jets[s]).applyQuaternion(k.quaternion).add(k.position);
        pose.position.copy(jet)
      }else pose.position.set(x,y,z);
      pose.rotation.set(-pitch,heading+Math.PI,0,'YXZ');
      const j=group.count;
      pose.scale.set(wid,wid,len);pose.updateMatrix();
      group.setMatrixAt(j,pose.matrix);group.setColorAt(j,k.userData.pipe||flameColors[boost?1:0]);
      pose.scale.set(wid*.45,wid*.45,len*.55);pose.updateMatrix();
      group.setMatrixAt(j+1,pose.matrix);group.setColorAt(j+1,flameColors[2]);
      group.count+=2;
    }
  }
  if(group.count){
    group.instanceMatrix.needsUpdate=true;group.instanceColor.needsUpdate=true;
  }
}

/* Round 8: boost juice. One eased 0..1 value drives the camera pull-back, the FOV
   widening and the speed-line overlay; the wheel trails read the same sources. */
function boostJuice(dt, now, preparing) {
  const racing = state.phase === 'racing';
  const hot = racing && (state.heatTime>0 || state.draftBoost>0 || state.boosting || (state.nitro || 0) > 0 || (state.star || 0) > 0 || (state.barry || 0) > 0 || (state.mini || 0) > 0);
  const target = hot ? 1 : AIRF.kick*.38;
  boostFx += (target - boostFx) * (1 - Math.exp(-dt * (target > boostFx ? 9 : 2.6)));
  if (boostFx < .002) boostFx = 0;
  if (!speedLinesEl) {
    speedLinesEl = document.createElement('div');
    speedLinesEl.id = 'sdSpeedLines';
    speedLinesEl.setAttribute('aria-hidden', 'true');
    speedLinesEl.style.cssText = 'position:fixed;inset:-12%;z-index:3;pointer-events:none;display:none;opacity:0;will-change:transform,opacity;'
      + 'background:repeating-conic-gradient(from 0deg at 50% 52%,rgba(255,255,255,0) 0deg 3.45deg,rgba(255,255,255,.7) 3.5deg 3.62deg,rgba(255,255,255,0) 3.68deg 7.32deg,rgba(210,245,255,.45) 7.36deg 7.46deg,rgba(255,255,255,0) 7.5deg 9deg);'
      + '-webkit-mask:radial-gradient(ellipse 58% 52% at 50% 52%,transparent 66%,#000 100%);mask:radial-gradient(ellipse 58% 52% at 50% 52%,transparent 66%,#000 100%)';
    document.body.appendChild(speedLinesEl);
  }
  /* Build 20261212b: speed lines softened to ~28% of the old strength. */
  const op = racing ? boostFx * .15 : 0;
  if (op > .006) {
    speedLinesEl.style.display = 'block';
    speedLinesEl.style.opacity = op.toFixed(3);
    speedLinesEl.style.transform = 'rotate(' + ((now * .06) % 9).toFixed(2) + 'deg) scale(' + (1.03 + Math.sin(now * .031) * .02).toFixed(3) + ')';
  } else if (speedLinesEl.style.display !== 'none') {
    speedLinesEl.style.display = 'none';
  }
  try { updateFlames(now, racing || preparing); } catch (err) {}
  const tr = world.trails, k = karts[0];
  if (!tr || !k) return;
  const dTier = Math.min(3, Math.max(0, state.driftTier || 0));
  const src = !racing || AIRF.y>.01 ? null
    : (state.mini || 0) > 0 ? SPARK_RGB[clamp(state.miniTier || 1, 1, 3) - 1]
    : ((state.star || 0) > 0 || (state.barry || 0) > 0) ? SPARK_RGB[3]
    : dTier > 0 ? SPARK_RGB[dTier - 1]
    : (state.boosting || (state.nitro || 0) > 0) ? BOOST_CYAN : null;
  if (src && state.speed > 18 && now - tr.last > 24) {
    tr.last = now;
    const yaw = k.rotation.y-(KART_YAW[k.userData.model]||0), fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    tmpObj.rotation.order = 'YXZ';
    for (const side of [-1, 1]) {
      const i = tr.cursor;
      tr.cursor = (tr.cursor + 1) % tr.max;
      tmpObj.position.set(k.position.x + rx * side * .62 - fx * .55, .075, k.position.z + rz * side * .62 - fz * .55);
      tmpObj.rotation.set(-Math.PI / 2, yaw, 0);
      tmpObj.scale.set(.3, 1.15, 1);
      tmpObj.updateMatrix();
      tr.mesh.setMatrixAt(i, tmpObj.matrix);
      tr.life[i] = tr.maxLife;
      tr.base[i * 3] = src[0]; tr.base[i * 3 + 1] = src[1]; tr.base[i * 3 + 2] = src[2];
    }
    tr.live = true;
  }
  if (!tr.live) return;
  let any = false;
  for (let i = 0; i < tr.max; i++) {
    if (tr.life[i] <= 0) continue;
    tr.life[i] -= dt;
    if (tr.life[i] <= 0) {
      tr.life[i] = 0;
      tr.mesh.setMatrixAt(i, tr.hidden);
      tr.mesh.setColorAt(i, tr.tint.setRGB(0, 0, 0));
      continue;
    }
    any = true;
    const f = tr.life[i] / tr.maxLife * .9;
    tr.mesh.setColorAt(i, tr.tint.setRGB(tr.base[i * 3] * f, tr.base[i * 3 + 1] * f, tr.base[i * 3 + 2] * f));
  }
  tr.mesh.instanceMatrix.needsUpdate = true;
  if (tr.mesh.instanceColor) tr.mesh.instanceColor.needsUpdate = true;
  tr.live = any;
}

function gateSound() {
  beep(784, .1, 'triangle', .06);
  beep(1046, .14, 'triangle', .055, .06);
}

function countSound(step) {
  // Follow the displayed lights, including server-timed starts.
  if (step === 3) {
    beep(1046, .44, 'square', .095);
    beep(1568, .38, 'triangle', .07);
    sweep(105, 340, .35, 'sawtooth', .065);
    noiseBurst(.23, 'bandpass', 1600, 480, .055, .02);
    return;
  }
  const peak = 136 + step * 40;
  beep([440, 523, 659][step], .26, 'square', .095);
  sweep(68 + step * 12, peak, .26, 'sawtooth', .068, .07);
  sweep(peak, 83 + step * 12, .36, 'triangle', .105, .31);
}

function finishSound() {
  [523, 659, 784, 1046].forEach((f, i) => beep(f, .26, 'triangle', .07));
  sweep(523, 1568, .7, 'triangle', .05);
}

/* --------------------------------------------------------------- engine FX */
/* The kart's voice is four stacked sources through a soft clipper: two saws a
   few cents apart for the crank, a square sub an octave down for the bottom end,
   and a quiet triangle two octaves up for the valve whine. Two cascaded
   lowpasses stand in for load — closed and dull at a crawl, open and hard under
   power — and a sine on the exhaust level gives the chug of a single-cylinder
   four-stroke. Rumble and tyre scrub ride two separate noise bands, so a drift
   scrubs while the motor still rumbles underneath it. */
const engineSound = {nodes: null, on: false};
let ENGINE_CURVE = null;

function engineCurve() {
  if (ENGINE_CURVE) return ENGINE_CURVE;
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(x * 2.4) / Math.tanh(2.4);
  }
  ENGINE_CURVE = c;
  return c;
}

function engineStart() {
  const ctx = sfxCtx();
  if (!ctx || engineSound.on) return;
  try {
    const noiseBuf = SFX.noise;
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 56; o1.detune.value = -7;
    const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 56; o2.detune.value = 8;
    const o3 = ctx.createOscillator(); o3.type = 'square'; o3.frequency.value = 28;
    const o4 = ctx.createOscillator(); o4.type = 'triangle'; o4.frequency.value = 112;
    const g1 = ctx.createGain(); g1.gain.value = .52;
    const g2 = ctx.createGain(); g2.gain.value = .38;
    const g3 = ctx.createGain(); g3.gain.value = .34;
    const g4 = ctx.createGain(); g4.gain.value = .1;
    const shaper = ctx.createWaveShaper();
    shaper.curve = engineCurve();
    shaper.oversample = '2x';
    const lp1 = ctx.createBiquadFilter(); lp1.type = 'lowpass'; lp1.frequency.value = 620; lp1.Q.value = 1.1;
    const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 1600; lp2.Q.value = .7;
    /* chug: the exhaust level is modulated at firing rate, never around zero. */
    const chug = ctx.createGain(); chug.gain.value = 1;
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 26;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = .28;
    const g = ctx.createGain(); g.gain.value = 0;
    o1.connect(g1); o2.connect(g2); o3.connect(g3); o4.connect(g4);
    g1.connect(shaper); g2.connect(shaper); g3.connect(shaper); g4.connect(shaper);
    shaper.connect(lp1); lp1.connect(lp2); lp2.connect(chug); chug.connect(g); g.connect(SFX.effects);
    lfo.connect(lfoGain); lfoGain.connect(chug.gain);

    const rum = ctx.createBufferSource(); rum.buffer = noiseBuf; rum.loop = true;
    const rumF = ctx.createBiquadFilter(); rumF.type = 'lowpass'; rumF.frequency.value = 380; rumF.Q.value = 1.3;
    const rumG = ctx.createGain(); rumG.gain.value = 0;
    const scrub = ctx.createBufferSource(); scrub.buffer = noiseBuf; scrub.loop = true;
    const scrubF = ctx.createBiquadFilter(); scrubF.type = 'bandpass'; scrubF.frequency.value = 2200; scrubF.Q.value = 0.9;
    const scrubG = ctx.createGain(); scrubG.gain.value = 0;
    rum.connect(rumF); rumF.connect(rumG); rumG.connect(SFX.effects);
    scrub.connect(scrubF); scrubF.connect(scrubG); (sdLp=globalThis.sdLp=ctx.createBiquadFilter(),sdLp.type='lowpass',sdLp.frequency.value=2400,sdLp.Q.value=.7,sdLp.connect(SFX.effects),scrubG.connect(sdLp));

    // Resonant rubber over a broader road hiss. Share the looping noise
    // source so steering never creates a new audio graph per frame.
    const tire=ctx.createBiquadFilter(); tire.type='bandpass'; tire.Q.value=5;
    const tireGain=ctx.createGain(); tireGain.gain.value=0;
    scrub.connect(tire); tire.connect(tireGain); tireGain.connect(sdLp);
    [o1, o2, o3, o4, lfo, rum, scrub].forEach(src => src.start());
    engineSound.nodes = {o1, o2, o3, o4, lp1, lp2, chug, lfo, lfoGain, g, rum, rumF, rumG, scrub, scrubF, scrubG, tire,tireGain,slip:false,tier:0};
    engineSound.on = true;
  } catch (e) { engineSound.on = false; }
}

/* load is the pedal: 1 at full throttle, ~.32 under the brake. */
function engineUpdate(speed, boosting, drifting, live, throttle) {
  const ctx = SFX.ctx;
  if (!engineSound.on || !ctx || !engineSound.nodes) return;
  const n = engineSound.nodes, t = ctx.currentTime;
  const s = clamp(speed / 78, 0, 1);
  const load = clamp((throttle == null ? .8 : throttle) * .55 + s * .55, 0, 1);
  const base = 52 + s * 150 + (boosting ? 22 : 0);
  n.o1.frequency.setTargetAtTime(base, t, .05);
  n.o2.frequency.setTargetAtTime(base * 1.006, t, .05);
  n.o3.frequency.setTargetAtTime(base * .5, t, .05);
  n.o4.frequency.setTargetAtTime(base * 2.02, t, .07);
  n.lfo.frequency.setTargetAtTime(Math.max(9, base * .5), t, .06);
  n.lfoGain.gain.setTargetAtTime(.1 + load * .22, t, .1);
  n.lp1.frequency.setTargetAtTime(320 + load * 1500 + (boosting ? 700 : 0), t, .06);
  n.lp2.frequency.setTargetAtTime(900 + load * 3000 + (boosting ? 1300 : 0), t, .06);
  n.g.gain.setTargetAtTime(live ? (.054 + s * .108) * (boosting ? 1.25 : 1) : 0, t, .09);
  const ground=live&&!(state.air>0);
  const rough=state.offroad||trackIndex===15;
  const slip=ground&&speed>15&&(state.drift>2||state.spin>0);
  const tier=slip?Math.min(3,state.driftTier||0):0;
  if(slip&&!n.slip&&t>=(n.nextChirp||0)){
    n.nextChirp=t+.26;
    noiseBurst(.11,'bandpass',rough?700:1150,rough?380:720,.1);
    if(!rough)sweep(760,560,.09,'sine',.03);
    musicDuckPulse(.65,350);
  }
  if(tier>n.tier)beep([0,660,830,990][tier],.13,'triangle',.12);
  n.slip=slip;n.tier=tier;
  const bite=clamp((state.drift||0)/100,0,1);
  n.rumF.frequency.setTargetAtTime(250+s*470+(rough?230:0),t,.12);
  n.rumG.gain.setTargetAtTime(ground?s*(rough?.15:.078):0,t,.08);
  n.scrubF.frequency.setTargetAtTime(slip?(rough?650:1000)+bite*220:2200,t,.08);
  n.scrubG.gain.setTargetAtTime(ground?(slip?.2+bite*.06:drifting?.085:boosting?.08:s*.025):0,t,.06);
  n.tire.frequency.setTargetAtTime((rough?430:640)+s*170+bite*110+14*Math.sin(t*11),t,.04);
  n.tireGain.gain.setTargetAtTime(slip?(rough?.16:.4):0,t,slip?.08:.11);
}

function engineStop() {
  const ctx = SFX.ctx;
  if (!engineSound.on || !ctx || !engineSound.nodes) return;
  const n = engineSound.nodes, t = ctx.currentTime;
  try {
    n.g.gain.setTargetAtTime(0, t, .08);
    n.rumG.gain.setTargetAtTime(0, t, .08);
    n.scrubG.gain.setTargetAtTime(0, t, .08);
    n.tireGain.gain.setTargetAtTime(0,t,.04);
    /* Sources are stopped, not just muted: an oscillator left running is a node
       the mixer keeps paying for on a phone. */
    [n.o1, n.o2, n.o3, n.o4, n.lfo, n.rum, n.scrub].forEach(src => src.stop(t + .5));
  } catch (e) {}
  engineSound.on = false;
  engineSound.nodes = null;
}

const storage = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v);if(/^(sd-career|sd-kart|sd-tune|sd-tour)/.test(k))changed(); } catch (e) {} }
};

/* ------------------------------------------------------------ the dispatch */

/* Career progress lives on the device: stars per circuit, the equipped livery
   and the prizes already announced. Nothing here touches the room, so the
   career works offline and never needs a server round trip. */
const CAREER_KEY = 'sd-career.v1';

/* Three objectives per circuit. The clock is a clean three-lap run plus a little
   slack — it is the star you chase once you can already win — and the cargo
   goal is what makes a second pass on a circuit worth driving. */
const CAREER = [
  {time: 52, goal: 'gates', need: 3},
  {time: 52, goal: 'crates', need: 7},
  {time: 54, goal: 'gates', need: 4},
  {time: 57, goal: 'crates', need: 8},
  {time: 55, goal: 'gates', need: 5},
  {time: 55, goal: 'gates', need: 6},
  {time: 54, goal: 'gates', need: 4},
  {time: 50, goal: 'crates', need: 9},
  {time: 56, goal: 'gates', need: 5},
  {time: 55, goal: 'crates', need: 8},
  {time: 52, goal: 'gates', need: 5},
  {time: 53, goal: 'crates', need: 9},
  /* New circuits need the same shape as the rest: a clock to beat, a goal and a
     count. Their first entries were missing `time`, which left targetTime NaN
     and froze the results screen when a race there finished. */
  {time: 53, goal: 'gates', need: 4},
  {time: 56, goal: 'crates', need: 9},
  {time: 54, goal: 'gates', need: 5},
  {time: 54, goal: 'crates', need: 6},
{time:56,goal:'gates',need:4},{time:55,goal:'crates',need:6},{time:54,goal:'gates',need:5},{time:54,goal:'crates',need:7}
];
const GOAL_TEXT = {
  gates: n => `Pass ${n} gates this race`,
  crates: n => `Collect ${n} crates on the way`
};
/* Objective ids are the vocabulary now: gates = checkpoint arches,
   crates = item boxes. */
const GOAL_TAG = {gates: 'GATES', crates: 'CRATES'};
/* The race state still counts gates under its historical key. */
const goalStateKey = (goal) => (goal === 'gates' ? 'deliveries' : 'pickups');

/* One livery per circuit: the prize for putting a star on the board. Each one
   paints the player's kart and lights it from underneath. */
const LIVERIES = [
  /* Last entry: the probe reward. Unlocked by finding five hidden data probes
     on Moonshot, not by stars, so it is never counted in the circuit ladder. */
  {name: 'GLACIER', tint: '#cfe9ff', glow: '#7ce8ff'},
  {name: 'REEF', tint: '#ffbfa8', glow: '#25d9c4'},
  {name: 'PINK SLIP', tint: '#ffb3d4', glow: '#ff74b1'},
  {name: 'GOLD RUSH', tint: '#ffe6a3', glow: '#ffb038'},
  {name: 'SUNBURN', tint: '#ffb08a', glow: '#ff7a4a'},
  {name: 'AFTERGLOW', tint: '#a9f4ff', glow: '#69f6ff'},
  {name: 'SUNSCREEN', tint: '#ffe6b0', glow: '#31d6c4'},
  {name: 'LOWRIDER', tint: '#ffd3c2', glow: '#ff8f5e'},
  {name: 'CANOPY', tint: '#d8ff9e', glow: '#8ce06a'},
  {name: 'MAGMA', tint: '#ffb08a', glow: '#ff6a24'},
  {name: 'LUNAR', tint: '#e6f4ff', glow: '#8fe3ff'},
  {name: 'SQUALL', tint: '#a8d8e8', glow: '#31d6c4'},
  {name: 'MOON DUST', tint: '#d9e6ff', glow: '#8ff0ff'},
  {name: 'NEON TOKYO', tint: '#ffb0e0', glow: '#ff3fa4'},
  {name: 'SUMP GREEN', tint: '#b6ff3d', glow: '#7dff3f'},
  {name: 'SEA GLASS', tint: '#b3ffeb', glow: '#00e4ce'},
  {name:'LAB404',tint:'#28d9c8',glow:'#dffff5'},
  {name:'YETI',tint:'#96d9ff',glow:'#f6ffff'},
  {name:'LOSANGELES',tint:'#ffa057',glow:'#ffe794'},
  {name:'CLOVER',tint:'#fff5c8',glow:'#fffff4'},
  {name: 'SOCAL SUN', tint: '#ffd166', glow: '#ff7a59'},
];

/* Karts 03 and 04 are earned rather than given. */
/* One rule for every kart: the first two are yours, the rest open in order as
   the star total climbs. 12 circuits x 3 stars = 36 available. */
/* Model-space heading correction: the saucer mesh is built facing across its
   travel axis, so it drew as if sliding. Yaw offsets live here, per kart. */
/* Race-only heading correction: applied in the kart update loop, never in
   turntableRig, so the garage preview keeps the pose that was signed off. */
/* Per-kart camera pull-back. The hover bike is long and thin, so at the shared
   chase distance its nose enters the near plane and gets clipped. */
/* The bike used to need six extra units of chase distance to keep its long nose
   out of the near plane. With the hull grounded and the yaw fixed it no longer
   does, and that pull-back made the rider read tiny. A single unit keeps a
   little margin without shrinking the machine. */
const CAM_EXTRA_BACK = {};

/* Downtown Drop is the only circuit with kickers in the road. Three ramps on
   the boulevard, placed as fractions of the run, lift the kart for a moment so
   the descent reads as traffic-free airtime rather than a flat sprint. */
const JUMP_TRACK = -1;
const JUMP_ATS = [0.11, 0.29, 0.47, 0.63, 0.81];
const JUMP_SPAN = 0.026;

/* Downtown Drop is the one circuit with a height axis: the run starts at the
   top of the hill and comes down, street by street, to the water. Everything
   that stands on the road reads this profile, so props, gates and the chase
   camera all follow the same descent instead of the old flat plane. */
const HILL_TOP = 26;
/* Crests, not a smooth ramp: the street rolls over four humps on its way down,
   so the kart unweights over each one instead of sliding down a plane. */
const HILL = f => HILL_TOP * Math.pow(1 - f, 1.5)
  + Math.sin(f * Math.PI * 5) * 1.6 * (1 - f)
  + Math.sin(f * Math.PI * 7 + .6) * 3.6 * (1 - f);

/* The six districts of the descent. Each owns a slice of the run, its own accent
   and its own kit of props; the road, HUD and music read the same table. */
const DISTRICTS = [
  {name: 'HILLTOP HEIGHTS', from: 0.00, to: 0.17, accent: '#ffb08a', kit: 'victorian'},
  {name: 'CABLE CAR CHAOS', from: 0.17, to: 0.35, accent: '#ff7a4d', kit: 'trolley'},
  {name: 'CHINATOWN DRIFT', from: 0.35, to: 0.53, accent: '#ff4d6d', kit: 'lanterns'},
  {name: 'ROOFTOP RUSH', from: 0.53, to: 0.70, accent: '#7ce8ff', kit: 'rooftop'},
  {name: 'DOWNTOWN FREEFALL', from: 0.70, to: 0.87, accent: '#ffd166', kit: 'towers'},
  {name: 'WATERFRONT FINISH', from: 0.87, to: 1.00, accent: '#31d6c4', kit: 'waterfront'}
];
function districtAt(f) {
  const x = Math.min(0.999, Math.max(0, f));
  for (const d of DISTRICTS) if (x >= d.from && x < d.to) return d;
  return DISTRICTS[DISTRICTS.length - 1];
}
/* Cross-slope: the road leans into a corner, read straight off the route's own
   yaw change so every bend banks the right way without hand-authored values. */
function bankAt(d) {
  if (trackIndex !== DOWNTOWN_IDX) return 0;
  const a = path(d - 14).yaw, b = path(d + 14).yaw;
  const dy = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  /* Clamp in radians. The old 1.35 cap allowed a 77 degree cross-slope, which
     tipped the kerb ribbons up into red-and-white walls mid-corner. A real
     street banks a few degrees; 0.18 rad is about 10. */
  return Math.max(-0.18, Math.min(0.18, dy * 2.2));
}
function hillY(d) {
  if (trackIndex !== DOWNTOWN_IDX) return 0;
  return HILL(Math.min(1, Math.max(0, d / SPAN())));
}
/* Nearest-road height, for scenery that is placed by x/z rather than distance. */
function groundAt(x, z) {
  if (trackIndex !== DOWNTOWN_IDX) return 0;
  let best = Infinity, bf = 0;
  for (let i = 0; i < 360; i++) {
    const p = routePoint(TRACKS[trackIndex].route, i / 360);
    const dx = p.x - x, dz = p.z - z, d2 = dx * dx + dz * dz;
    if (d2 < best) { best = d2; bf = i / 360; }
  }
  return HILL(bf);
}
function jumpHeight(d) {
  if (trackIndex !== JUMP_TRACK) return 0;
  const f = Math.min(1, Math.max(0, d / SPAN()));
  for (const at of JUMP_ATS) {
    const t = (f - at) / JUMP_SPAN;
    if (t >= 0 && t <= 1) return Math.sin(Math.PI * t) * 2.4;
  }
  return 0;
}
/* The rebuilt bike's long axis already lies on Z, so the quarter turn that
   suited the old hull leaves it broadside. No yaw needed for this body. */
const KART_YAW = {11: Math.PI * 0.5, 12: 0, 13: Math.PI * 0.5, 14: Math.PI * 0.5};
/* RACE-ONLY extra yaw for a driver, on top of the garage pose. Dr. Bong's driver is
   modelled facing his kart's tail, so once the kart is turned to the heading he
   still faces backwards. The garage never calls forceSeatRow, so previews are
   untouched. */
const RACE_DRIVER_TURN = {13: Math.PI};
/* Horizontal shift of the saucer hull, in model units, applied when the mesh is
   re-origined at load. Positive moves the shell toward the right of the road. */
const SAUCER_SHIFT_X = 0;
/* Lateral correction for the RENDERED SHELL only. The kart's world position is
   correct — it sits on the racing line — but this model draws to one side of its
   own group origin. This shifts the mesh, not the vehicle. */
/* Measured on the deployed build with __kartScreen(): the saucer's body drew
   at 0.473 of screen width against 0.494 for the kart origin — 2.1% left.
   At that camera distance 2.1% is ~0.38 world units, so the shift goes from
   0.35 to ~0.73 to put the shell dead centre. */
/* Measured: +0.73 moved bodyX from 0.474 to 0.468 — i.e. 0.025 of screen
   width per world unit is the sensitivity, and the sign is inverted. To reach
   0.493 from 0.468 needs about +0.025 of screen, so the shift goes negative. */
/* Measured sensitivity is ~0.002 of screen per 3 units of shift, so shifting the
   node cannot centre this shell. Left neutral until the mesh is re-origined. */
const KART_BODY_SHIFT = {11: {x: 0, z: 0}};

/* Race-only driver nudge. The garage preview is the reference and is never
   touched; these values are applied on top of the cloned preview pose, in the
   race build only. */
/* Zed (driver 11) on the GREEN SAUCER (kart 11), race only, kart units.
   The saucer is yawed a quarter turn in the race, so its local Z runs ACROSS
   the road: +z reads as LEFT from the chase camera. y is lift. */
/* z +0.40 puts him back on the garage's lateral line (centred in the cockpit),
   which reads as a touch LEFT of where he raced before. Lift comes from his
   11:11 seat row, so garage and race rise together. */
const ZED_SAUCER_TRIM = {x: 0, y: -0.10, z: 0.40};
const RACE_DRIVER_OFF = {
    11: {y: 0.85, z: 0.95, s: 0.9, yFrac: 0.40, zFrac: 0.50, rotY: Math.PI}    // GREEN SAUCER · faces the wheel   /* depth is +x: three notches back from -1.25 */
};
const KART_UNLOCK = [
  {index: 13, stars: 44},
  {index: 2, stars: 3}, {index: 3, stars: 6}, {index: 4, stars: 10},
  {index: 5, stars: 14}, {index: 6, stars: 18}, {index: 7, stars: 24},
  {index: 8, stars: 28}, {index: 9, stars: 32}, {index: 10, stars: 36},
  /* The saucer is the last thing you earn: nothing else may sit above it. */
  {index: 11, stars: 40}, {index: 12, stars: 8}
];

/* Circuits ride the same ladder, in the same order: every threshold opens a
   pair of circuits, so circuits and karts advance together. */
const CIRCUIT_UNLOCK = [0, 0, 3, 3, 6, 6, 10, 10, 14, 14, 18, 24, 28, 32, 36, 0, 0, 0, 0, 0];
/* Characters are earned on the same ladder: the first four are yours, the rest
   open at 4, 8, 12, 16, 20, 24 and 28 stars. */
/* One entry per racer, in roster order. Jet's model was removed from this list
   when Jet left the roster; leaving it in shifted every index after it, so
   Rook loaded Jet's body and Zed loaded Rook's. */
const DRIVER_MODEL_FILES = ['vex', 'trip', 'braidz', 'static', 'tiger', 'beanie', 'jungle', 'sticker', 'tusk', 'mole', 'rook', 'zed', 'freeze', 'bong', 'cloudy'];
const DRIVER_UNLOCK = [4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48];
function driverRequirement(i) { return i < 4 ? 0 : (DRIVER_UNLOCK[i - 4] || 0); }
function driverUnlocked(i) { return debugUnlock || !!career.seen['driver' + i] || careerTotal() >= driverRequirement(i); }
/* ?unlock in the URL drops the gates so a build can be checked end to end. */
const debugUnlock = new URLSearchParams(location.search).has('unlock');
function circuitRequirement(i) { return CIRCUIT_UNLOCK[i] || 0; }
function circuitUnlocked(i) { return debugUnlock || !!career.seen['circuit' + i] || careerTotal() >= circuitRequirement(i); }
const CAREER_RANKS = [[0, 'ROOKIE'], [4, 'RUNNER'], [8, 'REGULAR'], [12, 'NAME BRAND'], [16, 'KINGPIN'], [24, 'BIG FISH'], [32, 'BOSS'], [40, 'LEGEND'], [48, 'GHOST']];

const career = {paintVersion: 3, stars: {}, livery: -1, paintSelected: false, seen: {}, shift: 0, probes: [], probeReward: false};
try {
  const saved = JSON.parse(storage.get(CAREER_KEY) || '{}') || {};
  /* Only circuits that exist count: progress saved on a removed circuit is ignored. */
  if (saved.stars && typeof saved.stars === 'object') for (const k of Object.keys(saved.stars)) { const n = Number(k); if (Number.isInteger(n) && n >= 0 && n < CAREER.length && saved.stars[k] && typeof saved.stars[k] === 'object') career.stars[n] = saved.stars[k]; }
  // Older saves defaulted to Glacier even before it was unlocked.
  if (Number.isInteger(saved.livery) && (saved.livery > 0 || saved.paintSelected === true)) {
    // The probe reward occupied slot 15 before the sand circuit was added.
    career.livery = (saved.livery===15&&!saved.paintVersion)||(saved.livery===16&&saved.paintVersion===2) ? LIVERIES.length - 1 : saved.livery;
    career.paintSelected = true;
  }
  if (saved.seen && typeof saved.seen === 'object') career.seen = saved.seen;
  if (Number.isInteger(saved.shift) && saved.shift > 0) career.shift = saved.shift;
  if (Array.isArray(saved.probes)) career.probes = saved.probes;
  if (saved.probeReward) career.probeReward = true;
} catch (err) {}

function saveCareer() {
  try { storage.set(CAREER_KEY, JSON.stringify(career)); } catch (err) {}
  try { notifyUnlocks(); } catch (err) {}
}
function careerStars(i) {
  const s = career.stars[i] || {};
  return (s.place ? 1 : 0) + (s.time ? 1 : 0) + (s.goal ? 1 : 0);
}
/* The fourth star on a circuit is gold: it only exists once the three base
   objectives are earned, and it asks for the clock scaled one notch harder. */
function careerGold(i) { return !!(career.stars[i] || {}).gold; }
function careerBase() {
  let total = 0;
  for (let i = 0; i < CAREER.length; i++) total += careerStars(i);
  return total;
}
function careerGoldCount() {
  let n = 0;
  for (let i = 0; i < CAREER.length; i++) if (careerGold(i)) n++;
  return n;
}
function careerTotal() { return careerBase() + careerGoldCount(); }
const CAREER_CEILING = CAREER.length * 4;

/* Career shifts: each completed career tightens every clock by 5%, and the
   garage you earned is kept — it is a New Game Plus, not a wipe. */
const shiftTighten = () => Math.max(0.72, 1 - 0.05 * (career.shift || 0));
function liveryUnlocked(i) {
  /* The last paint job is the probe reward: five data probes found on Moonshot. */
  if (i === LIVERIES.length - 1) return !!career.probeReward;
  return careerStars(i) > 0;
}

/* ------------------------------------------------------------- kart tuning
   Stars earned in the career are the currency: one star buys one tuning step,
   and moving a slider back toward stock refunds it. Each kart carries its own
   two-axis setup, so a speed build and a handling build can coexist. */
const TUNE_KEY = 'sd-tune';
const tuneStore = (() => {
  try {
    const raw = JSON.parse(storage.get(TUNE_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch (err) { return {}; }
})();
const clampTune = v => Math.max(-2, Math.min(2, Number.isFinite(v) ? Math.round(v) : 0));
function kartTune(i) {
  const t = tuneStore[i] || {};
  return {a: clampTune(t.a), b: clampTune(t.b)};
}
const tuneSpent = () => Object.keys(tuneStore)
  .reduce((n, k) => { const t = kartTune(Number(k)); return n + Math.abs(t.a) + Math.abs(t.b); }, 0);
const tuneBudget = () => careerTotal();
function saveTune() { try { storage.set(TUNE_KEY, JSON.stringify(tuneStore)); } catch (err) {} }
function tuneCost(t){return Math.abs(t.a)+Math.abs(t.b)}
function commitTune(index,next){
  const t={a:clampTune(next.a),b:clampTune(next.b)};
  const change=tuneCost(t)-tuneCost(kartTune(index));
  if(change>0&&tuneSpent()+change>tuneBudget())return false;
  tuneStore[index]=t;saveTune();return true;
}
const TUNE_TEXT = (axis, v) => axis === 'a'
  ? (v === 0 ? 'BALANCED' : v > 0 ? `SPEED +${v * 3}% · STEER −${v * 6}%` : `HANDLING +${-v * 6}% · SPEED −${-v * 3}%`)
  : (v === 0 ? 'BALANCED' : v > 0 ? `BOOST +${v * 10}% · TANK −${v * 12}%` : `ENDURANCE +${-v * 12}% · BOOST −${-v * 10}%`);

/* The garage is already a long scroll on a phone, so tuning opens on demand:
   one summary line by default, the two sliders when tapped. */
let tuneOpen = false;
function tuneSummary(t) {
  const bits = [];
  if (t.a) bits.push(t.a > 0 ? `SPD +${t.a * 3}%` : `HDL +${-t.a * 6}%`);
  if (t.b) bits.push(t.b > 0 ? `BST +${t.b * 10}%` : `END +${-t.b * 12}%`);
  return bits.length ? bits.join(' · ') : 'STOCK';
}
function renderTune() {
  const el = $('tunePanel');
  if (!el) return;
  const t = kartTune(kartPick);
  const budget = tuneBudget();
  const left = Math.max(0, budget - tuneSpent());
  const locked = budget === 0;
  el.className = 'tune-panel' + (tuneOpen ? ' open' : '');
  el.innerHTML = `
    <div class="tune-head" role="button" tabindex="0" aria-expanded="${tuneOpen}">
      <span class="tune-title">TUNE UP · KART ${String(Number(kartPick)+1).padStart(2,'0')}<i class="tune-sum">${tuneSummary(t)}</i></span>
      <span id="tunePool" class="tune-pool">${locked ? 'EARN ★ TO TUNE' : (left > 0 ? `★ ${left} FREE` : 'ALL POINTS SPENT')}<b class="tune-caret" aria-hidden="true">▾</b></span>
    </div>
    <div class="tune-promo" role="note">${locked ? 'Earn stars to unlock tuning — each star buys one point' : (left > 0 ? `${left} tuning point${left === 1 ? '' : 's'} to spend — tap to trade speed against handling` : 'Every point is spent — tap to rebalance')}
    </div>
    <div class="tune-body">
      <div class="tune-axis">
        <div class="tune-legend"><span>HANDLING</span><span>TOP SPEED</span></div>
        <input type="range" min="-2" max="2" step="1" value="${t.a}" data-axis="a" aria-label="Top speed against handling">
        <b>${TUNE_TEXT('a', t.a)}</b>
      </div>
      <div class="tune-axis">
        <div class="tune-legend"><span>ENDURANCE</span><span>BOOST PUNCH</span></div>
        <input type="range" min="-2" max="2" step="1" value="${t.b}" data-axis="b" aria-label="Boost punch against turbo endurance">
        <b>${TUNE_TEXT('b', t.b)}</b>
      </div>
      <div class="tuneLab">
        <label>COMPARE PREVIEW WITH<select id="compareTune"><option value="-1">Current setup</option><option value="-2">Stock</option></select></label>
        <div id="tuneChanges"></div><small role="status" id="tuneBalance"></small>
        <div><button id="cancelTune">DISCARD</button><button id="commitTune">APPLY</button></div>
      </div>
    </div>`;
  if(!tuneOpen)return;
  const select=$('compareTune'),before=Number(kartPick);
  KART_LABELS.forEach((name,i)=>{if(i!==before&&kartUnlocked(i))select.add(new Option(name,String(i)))});
  const inputs=el.querySelectorAll('input[data-axis]');
  const preview=()=>({a:Number(inputs[0].value),b:Number(inputs[1].value)});
  const stats=v=>[100+3*v.a,100-6*v.a,100+10*v.b,100-12*v.b];
  function compare(){
    const p=preview(),k=Number(select.value),ref=stats(k===-2?{a:0,b:0}:k===-1?t:kartTune(k)),values=stats(p);
    inputs.forEach(input=>{input.nextElementSibling.textContent=TUNE_TEXT(input.dataset.axis,Number(input.value))});
    $('tuneChanges').innerHTML=['Speed','Handling','Boost','Endurance'].map((key,i)=>{
      const delta=values[i]-ref[i];
      return '<div>'+key+'<b>'+ref[i]+' → '+values[i]+'%</b><em class="'+(delta>0?'up':delta<0?'down':'')+'">'+(delta>0?'+':'')+delta+'</em></div>'
    }).join('');
    const remain=budget-tuneSpent()+tuneCost(t)-tuneCost(p),same=t.a===p.a&&t.b===p.b;
    $('tuneBalance').textContent=(same?'Current setup':'Preview only')+' · '+(remain<0?'Earn '+(-remain)+' more ★ to apply':remain+' ★ left after changes');
    $('commitTune').disabled=same||remain<0;
    $('cancelTune').disabled=same;
  }
  select.onchange=compare;
  inputs.forEach(input=>input.oninput=compare);
  $('cancelTune').onclick=()=>{renderTune()};
  $('commitTune').onclick=()=>{
    if(before!==Number(kartPick)||!commitTune(before,preview()))return;
    beep(730,.07,'triangle',.04);renderTune();paintObjectives(trackIndex);
    $('tuneBalance').textContent='Setup saved on this device';
  };
  compare();
}
if (typeof document !== 'undefined') {
  const tunePanel = document.getElementById('tunePanel');
  if (tunePanel) {
    tunePanel.addEventListener('click', (e) => {
      const head = e.target && e.target.closest ? e.target.closest('.tune-head') : null;
      if (!head) return;
      tuneOpen = !tuneOpen;
      beep(tuneOpen ? 720 : 520, .05, 'square', .03);
      renderTune();
    });
    tunePanel.addEventListener('keydown', (e) => {
      const head = e.target && e.target.closest ? e.target.closest('.tune-head') : null;
      if (!head || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      tuneOpen = !tuneOpen;
      renderTune();
    });
  }
}
/* Clock goals are quoted in the selected kart's own pace. A tuned kart is
   expected to be quicker, so it has to beat a proportionally tighter time;
   a handling build gets a slightly softer clock. Stock reads exactly as before. */
function kartPace() { return tunePaceFactor(kartTune(kartPick)); }
function targetTime(i) {
  const cfg = CAREER[i];
  return cfg ? Math.round((cfg.time / kartPace()) * shiftTighten() * 10) / 10 : 0;
}
/* Gold time: the same clock, five per cent harder — the target that only opens
   once the circuit is already three-starred. */
function goldTime(i) { return Math.round(targetTime(i) * 0.95 * 10) / 10; }
function tuneNote() {
  const pct = Math.round((kartPace() - 1) * 1000) / 10;
  return Math.abs(pct) < 0.5 ? '' : ` · KART ${pct > 0 ? '+' : ''}${pct}%`;
}
function kartRequirement(i) {
  const gate = KART_UNLOCK.find(g => g.index === i);
  return gate ? gate.stars : 0;
}
function kartUnlocked(i) { return debugUnlock || !!career.seen['kart' + i] || careerTotal() >= kartRequirement(i); }
function careerRank() {
  const total = careerTotal();
  let label = CAREER_RANKS[0][1];
  for (const [at, name] of CAREER_RANKS) if (total >= at) label = name;
  return label;
}
/* A save from before the career existed should not announce prizes the player
   already holds. */
for (let i = 0; i < CAREER.length; i++) {
  if (careerStars(i) > 0) career.seen['livery' + i] = 1;
}
KART_UNLOCK.forEach(g => { if (careerTotal() >= g.stars) career.seen['kart' + g.index] = 1; });

function ensureKartUnlocked() {
  if (!kartUnlocked(kartPick)) {
    kartPick = 0;
    try { storage.set('sd-kart', '0'); } catch (err) {}
  }
}
ensureKartUnlocked();

/* The livery paints the kart body only — the driver keeps their own colours —
   and drops a matching light underneath so it reads at night too. */
function applyLivery(target, glowRoot) {
  const i = career.livery;
  const livery = LIVERIES[i];
  if (!livery || !liveryUnlocked(i) || !target) return;
  const tint = new THREE.Color(livery.tint);
  const paint = m => {
    const c = m.clone();
    if (c.color) c.color.lerp(tint, .38);
    c.needsUpdate = true;
    return c;
  };
  target.traverse(o => {
    if (!o.isMesh || !o.material) return;
    o.material = Array.isArray(o.material) ? o.material.map(paint) : paint(o.material);
  });
  try {
    const glow = new THREE.PointLight(new THREE.Color(livery.glow), 1.5, 8, 2);
    glow.position.set(0, .62, 0);
    (glowRoot || target).add(glow);
  } catch (err) {}
}

function renderKartGrid() {
  const el = $('karts');
  if (!el) return;
  el.innerHTML = KART_KEYS.map((key, i) => {
    const locked = !kartUnlocked(i);
    const need = kartRequirement(i);
    return `<button class="driver kart-pick ${i === kartPick ? 'active' : ''} ${locked ? 'locked' : ''}" data-kart="${i}" style="--art:url('/assets/cards/${KART_KEYS[i]}.jpg?v=5')" data-front="/assets/cards/${(KART_FRONT[i] || KART_KEYS[i])}.jpg" aria-label="${locked ? 'Locked kart, needs ' + need + ' stars' : 'Race the ' + KART_LABELS[i] + ' kart'}" aria-pressed="${i === kartPick}"${locked ? ' aria-disabled="true"' : ''}>`
      + (locked ? `<small class="kart-lock">★ ${need}</small>` : '')
      /* The art is the card's own background, not an <img> inside it: an image
         element kept getting sized by older thumbnail rules and floated in the
         corner. As a background it fills the card exactly, at every width. */
      + `<em class="livery" style="--accent:${KART_ACCENTS[i]}"></em>`
      /* No per-card badge: on a 260px card the requirement truncated to "STARS".
         The section header states it instead — "N OF 12 UNLOCKED · NEXT ★ 3". */
      + '</button>';
  }).join('');
  if ($('kartHint')) {
    const locked = KART_KEYS.filter((k, i) => !kartUnlocked(i)).length;
    /* The badge on a locked card is easy to miss against the artwork, so the
       requirement is stated in the section header as well — it is the one line
       that is always readable. */
    const nextGate = KART_UNLOCK.find(g => !kartUnlocked(g.index));
    $('kartHint').textContent = locked
      ? `${KART_KEYS.length - locked} OF ${KART_KEYS.length} UNLOCKED${nextGate ? ` · NEXT ★ ${nextGate.stars}` : ''}`
      : `ALL ${KART_KEYS.length} KARTS UNLOCKED`;
  }
  renderTune();
}
function selectKart(i) {
  if (!kartUnlocked(i)) {
    beep(196, .16, 'square', .045);
    if ($('kartHint')) $('kartHint').textContent = `KART 0${i + 1} NEEDS ${kartRequirement(i)} STARS`;
    return;
  }
  kartPick = i;
  if (ghostPick) { ghostPick = false; saveGhostPick(); renderDrivers(); paintDriverChrome(); }
  try { storage.set('sd-kart', String(i)); } catch (err) {}
  renderKartGrid();
  /* The turntable shows the kart as well as the driver, so picking a new one
     has to rebuild it. */
  paintDriverView(selected);
  /* Picking a kart: one full spin on the turntable, a blip of engine and a
     puff of exhaust out of the tail. */
  spinTurntable();
  revSound();
  spawnExhaust(14);
  beep(720, .09, 'triangle', .035);
}

/* ---- stage slider ---- */
/* Twelve circuits no longer fit a grid, so the stage list is a single row that
   scrolls sideways. These are the nudge controls for it. */
function stepStage(dir) {
  const n = trackInfo.length;
  selectTrack(((trackIndex + dir) % n + n) % n);
}
if ($('stagePrev')) $('stagePrev').onclick = () => stepStage(-1);
if ($('stageNext')) $('stageNext').onclick = () => stepStage(1);
window.addEventListener('keydown', e => {
  if (running || counting || e.repeat) return;
  if (e.code === 'ArrowLeft') { e.preventDefault(); stepStage(-1); }
  if (e.code === 'ArrowRight') { e.preventDefault(); stepStage(1); }
});

/* ---- career board ---- */
let careerPick = 0;

function paintCareerBadge() {
  const badge = $('careerBadge');
  if (badge) badge.textContent = String(careerTotal());
  /* Twelve circuits hold 36 stars, not the 18 the six-circuit build shipped
     with, so the ceiling is written from the career table. */
  const maxStars = CAREER_CEILING;
  if ($('careerMax')) $('careerMax').textContent = String(maxStars);
  if ($('careerMax2')) $('careerMax2').textContent = String(maxStars);
  try { paintSeasonActions(); } catch (err) {}
}

function careerRow(done, title, sub) {
  return `<div class="obj ${done ? 'done' : ''}"><span class="obj-star">★</span>`
    + `<span><b>${title}</b><small>${sub}</small></span>`
    + `<span class="tick ${done ? '' : 'obj-go'}">${done ? 'DONE' : 'OPEN'}</span></div>`;
}

function renderCareer() {
  const map = $('seasonMap');
  if (!map) return;
  const total = careerTotal();
  if ($('careerTotal')) $('careerTotal').textContent = String(total);
  if ($('careerBar')) $('careerBar').style.width = Math.round(total / CAREER_CEILING * 100) + '%';
  if ($('careerRank')) $('careerRank').textContent = careerRank();
  const next = KART_UNLOCK.find(g => total < g.stars);
  const nextEl = $('careerNext');
  if (nextEl) {
    nextEl.innerHTML = next
      ? `NEXT PRIZE · <b>${KART_LABELS[next.index]}</b> KART AT <b>${next.stars} STARS</b> — ${next.stars - total} TO GO`
      : 'EVERY KART AND LIVERY IN THE GARAGE IS YOURS.';
  }

  map.innerHTML = trackInfo.map((t, i) => {
    const stars = careerStars(i);
    const gold = careerGold(i) ? '<span class="goldstar">★</span>' : '';
    const marks = '★'.repeat(stars) + `<span class="off">${'☆'.repeat(3 - stars)}</span>` + gold;
    return `<button class="map-node ${i === careerPick ? 'active' : ''} ${stars === 3 ? 'cleared' : ''}" data-circuit="${i}" aria-pressed="${i === careerPick}">`
      + `<span class="node-no">0${i + 1}</span>`
      + `<span class="node-body"><strong>${t.name}</strong><small>${t.spec} · ${GOAL_TAG[CAREER[i].goal]} ${CAREER[i].need}+${circuitUnlocked(i) ? '' : ` <i class="node-lock"><span aria-hidden="true">🔒</span> ★${circuitRequirement(i)}</i>`}</small></span>`
      + `<span class="node-stars">${marks}</span>`
      + '</button>';
  }).join('');

  const cfg = CAREER[careerPick];
  const got = career.stars[careerPick] || {};
  const detail = $('careerDetail');
  if (detail && cfg) {
    detail.innerHTML = `<h4>${trackInfo[careerPick].name.toUpperCase()} <span>· CIRCUIT 0${careerPick + 1}</span></h4>`
      + careerRow(got.place, 'Win the race', 'FINISH 1ST')
      + careerRow(got.time, 'Beat the clock', `UNDER ${targetTime(careerPick).toFixed(1)}s OVER 3 LAPS${tuneNote()}`)
      + careerRow(got.goal, GOAL_TEXT[cfg.goal](cfg.need), `${GOAL_TAG[cfg.goal]} ${cfg.need}+ THIS RACE`)
      + (careerStars(careerPick) === 3
        ? careerRow(!!got.gold, 'Gold time', `UNDER ${goldTime(careerPick).toFixed(1)}s OVER 3 LAPS`) : '');
  }

  const unlocks = $('careerUnlocks');
  if (unlocks) {
    const kartCards = KART_UNLOCK.map(g => {
      const ok = total >= g.stars;
      const accent = racers[g.index] ? racers[g.index].accent : '#c5fa4b';
      return `<div class="unlock ${ok ? '' : 'locked'}"><span class="swatch kart" style="--a:#222c34;--b:${accent}"></span>`
        + `<span><b>${KART_LABELS[g.index]}</b><small>KART 0${g.index + 1} · ${ok ? 'UNLOCKED' : g.stars + ' STARS'}</small></span>`
        + `<span class="${ok ? 'pick' : 'lockmark'}">${ok ? 'READY' : '★ ' + (g.stars - total)}</span></div>`;
    }).join('');
    /* The six circuit liveries used to be six more rows of the same card, which
       turned the prize list into a wall. They are one strip of swatches now:
       the karts stay readable as prizes, and a livery is still one tap away. */
    const liveryChips = LIVERIES.map((l, i) => {
      const ok = liveryUnlocked(i);
      const on = ok && career.livery === i;
      return `<button class="livery-chip ${ok ? '' : 'locked'} ${on ? 'on' : ''}" data-livery="${i}"`
        + ` aria-label="${l.name} livery${ok ? (on ? ', fitted' : '') : ', locked'}"${ok ? '' : ' aria-disabled="true"'}`
        + ` style="--a:${l.tint};--b:${l.glow}"></button>`;
    }).join('');
    const fitted = LIVERIES.filter((l, i) => liveryUnlocked(i)).length;
    unlocks.innerHTML = `<h4>GARAGE PRIZES</h4><div class="unlock-grid">${kartCards}</div>`
      + `<div class="livery-strip"><span class="livery-cap">PAINT JOBS <b>${fitted}/6</b></span><small class="livery-note">Earn ★ to unlock more paint schemes</small>`
      + `<span class="livery-chips"><button class="livery-chip ${career.livery === -1 ? 'on' : ''}" data-livery="-1" aria-pressed="${career.livery === -1}" style="width:auto;padding:0 7px;--a:#283143;--b:#101723;color:white;font:bold 10px sans-serif">ORIGINAL</button>${liveryChips}</span></div>`;
  }
}

function openCareer() {
  try {
    careerPick = trackIndex;
    renderCareer();
    paintCareerBadge();
    openSheet('careerPanel');
  } catch (err) {
    const badge = $('careerBadge');
    if (badge) badge.textContent = 'ERR ' + (err && err.message ? err.message : String(err));
    throw err;
  }
}

/* Delegated rather than bound to the node: the launch row is inside the drag
   area, and a capture-phase listener on the document is the one thing that
   always sees the tap, including after the garage has been repainted. */
let careerOpenedAt = 0;
function openCareerOnce() {
  const now = performance.now();
  if (now - careerOpenedAt < 400) return;
  careerOpenedAt = now;
  openCareer();
}
const careerHit = e => (e.target && e.target.closest) ? e.target.closest('#careerBtn') : null;
document.addEventListener('pointerdown', e => {
  if (!careerHit(e)) return;
  e.preventDefault();
  openCareerOnce();
}, true);
document.addEventListener('click', e => {
  if (!careerHit(e)) return;
  e.preventDefault();
  openCareerOnce();
}, true);
if ($('careerClose')) $('careerClose').onclick = () => closeSheet('careerPanel');
if ($('careerDone')) $('careerDone').onclick = () => closeSheet('careerPanel');
if ($('careerPanel')) $('careerPanel').addEventListener('pointerdown', e => { if (e.target === $('careerPanel')) closeSheet('careerPanel'); });
if ($('seasonMap')) $('seasonMap').addEventListener('click', e => {
  const b = e.target.closest('[data-circuit]');
  if (!b) return;
  careerPick = Number(b.dataset.circuit);
  renderCareer();
  /* The objective card sits above the board, so bring it back into view. */
  const body = $('careerPanel') && $('careerPanel').querySelector('.sheet-body');
  if (body) body.scrollTo({top: 0, behavior: 'smooth'});
  beep(600, .08, 'triangle', .03);
});
if ($('careerUnlocks')) $('careerUnlocks').addEventListener('click', e => {
  const b = e.target.closest('[data-livery]');
  if (!b) return;
  const i = Number(b.dataset.livery);
  if (i !== -1 && !liveryUnlocked(i)) { beep(196, .14, 'square', .045); return; }
  career.livery = i;
  career.paintSelected = true;
  paintDriverView(selected);
  saveCareer();
  renderCareer();
  beep(640, .09, 'triangle', .04);
  if (loaded) buildKarts();
});
if ($('careerRace')) $('careerRace').onclick = () => {
  /* The career sheet can browse locked circuits, but launching one used to fall
     through to a race the world was never built for — a black screen. Refuse
     here, before the sheet closes, so the player sees why. */
  if (!circuitUnlocked(careerPick)) {
    beep(196, .16, 'square', .045);
    message(`CIRCUIT ${String(careerPick + 1).padStart(2, '0')} NEEDS ${circuitRequirement(careerPick)} STARS`);
    return;
  }
  selectTrack(careerPick);
  closeSheet('careerPanel');
  const start = $('start');
  if (start) start.click();
};

/* Scored on the results screen: an objective, once earned, stays earned. */
function careerRate(track, pos, time, s) {
  const cfg = CAREER[track];
  if (!cfg) return null;
  const before = {...(career.stars[track] || {})};
  const now = {
    place: pos === 1,
    time: time <= targetTime(track),
    goal: (s[goalStateKey(cfg.goal)] || 0) >= cfg.need
  };
  /* Gold: only once the circuit is already three-starred, and only against the
     tightened clock. */
  const baseDone = before.place && before.time && before.goal;
  if (baseDone && time <= goldTime(track)) now.gold = true;
  career.stars[track] = {
    podium: Math.min(before.place?1:before.podium||4,pos,4),
    place: !!before.place || now.place,
    time: !!before.time || now.time,
    goal: !!before.goal || now.goal,
    gold: !!before.gold || !!now.gold
  };
  const fresh = ['place', 'time', 'goal'].filter(k => now[k] && !before[k]);
  const unlocked = [];
  if (fresh.length && !career.seen['livery' + track]) {
    career.seen['livery' + track] = 1;
    unlocked.push({kind: 'livery', index: track, label: (LIVERIES[track] ? LIVERIES[track].name : 'CIRCUIT ' + (track + 1)) + ' paint job'});
  }
  KART_UNLOCK.forEach(g => {
    if (careerTotal() >= g.stars && !career.seen['kart' + g.index]) {
      career.seen['kart' + g.index] = 1;
      unlocked.push({kind: 'kart', index: g.index, label: KART_LABELS[g.index] + ' kart'});
    }
  });
  /* Circuits ride the same ladder, so a new star total can open new stages. */
  CIRCUIT_UNLOCK.forEach((need, i) => {
    if (need > 0 && careerTotal() >= need && !career.seen['circuit' + i]) {
      career.seen['circuit' + i] = 1;
      unlocked.push({kind: 'circuit', index: i, label: trackInfo[i].name + ' circuit'});
    }
  });
  saveCareer();
  /* Redraw the slider once the award is in, so freshly opened circuits lose
     their lock badge. Safe here: this runs after the menu has been built. */
  if (unlocked.some(u => u.kind === 'circuit')) {
    try { renderTracks(); paintStageStars(); } catch (err) {}
  }
  return {now, merged: {...career.stars[track]}, fresh, unlocked, stars: careerStars(track)};
}

function paintCareerResult(rate) {
  paintCareerBadge();
  renderKartGrid();
  /* The garage behind the results card is already showing the new stars on the
     stage cards and in the hero objective strip. */
  paintStageStars();
  paintObjectives(trackIndex);
  const el = $('careerResult');
  if (!el) return;
  if (!rate) { el.hidden = true; el.innerHTML = ''; return; }
  const cfg = CAREER[trackIndex];
  const rows = [
    ['place', 'Win the race', 'FINISH 1ST'],
    ['time', 'Beat the clock', `UNDER ${targetTime(trackIndex).toFixed(1)}s`],
    ['goal', GOAL_TEXT[cfg.goal](cfg.need), `${GOAL_TAG[cfg.goal]} ${cfg.need}+`]
  ].map(([k, title, sub]) => `<div><i class="${rate.merged[k] ? '' : 'no'}">${rate.merged[k] ? '★' : '☆'}</i>`
    + `<span>${title}${rate.fresh.includes(k) ? ' · <b style="color:#7dff9b">NEW</b>' : ''}</span></div>`).join('');
  const toast = rate.unlocked.length
    ? `<div class="career-unlock-toast">UNLOCKED · ${rate.unlocked.map(u => u.label.toUpperCase()).join(' · ')}</div>`
    : '';
  el.innerHTML = `<div class="career-result-top"><b>${rate.stars+Number(rate.merged.gold)}/4</b> STARS ON THIS CIRCUIT <em>DISPATCH ${careerTotal()}/${CAREER_CEILING}</em></div>`
    + `<div class="career-result-list">${rows}</div>${toast}`;
  el.hidden = false;
  if (rate.unlocked.length) setTimeout(() => { beep(1046, .14, 'triangle', .06); beep(1568, .18, 'triangle', .05, .1); }, 700);
}

renderKartGrid();
paintCareerBadge();

const ITEM_ICONS = {
  star: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="stg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff6b4"/><stop offset=".42" stop-color="#ffc72f"/><stop offset="1" stop-color="#dd7a04"/></linearGradient></defs><path d="M32 3.4l8.8 17.8 19.4 2.9-14.1 13.7 3.4 19.4L32 48.2 14.5 57.2l3.4-19.4L3.8 24.1l19.4-2.9z" fill="url(#stg)" stroke="#452701" stroke-width="2.8" stroke-linejoin="round"/><path d="M32 11.6l5.8 11.6 12.6 1.9-9.2 8.9 2.2 12.6L32 40.6l-11.4 6-2.2-12.6-9.2-8.9 12.6-1.9z" fill="#fffce4" opacity=".42"/><path d="M35.6 17.4l-10 14.2h7.2l-2.8 12.4 10.4-15h-7.6z" fill="#ffffff" stroke="#452701" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.6 18.4l-3.4-3.6M54.4 18.4l3.4-3.6" stroke="#ffe793" stroke-width="2.4" stroke-linecap="round" opacity=".8"/></svg>',
  canister: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#f4ffe0"/><stop offset=".3" stop-color="#b6ff62"/><stop offset=".72" stop-color="#38cb52"/><stop offset="1" stop-color="#0d6b2e"/></linearGradient><radialGradient id="cgl" cx="50%" cy="52%" r="50%"><stop stop-color="#b6ff5c" stop-opacity=".75"/><stop offset="1" stop-color="#b6ff5c" stop-opacity="0"/></radialGradient></defs><circle cx="32" cy="34" r="28" fill="url(#cgl)"/><rect x="19" y="13" width="26" height="41" rx="12" fill="url(#cg)" stroke="#07230f" stroke-width="2"/><rect x="23" y="6" width="18" height="9" rx="4" fill="#16281a" stroke="#caffa4" stroke-width="2"/><rect x="22.5" y="22" width="6" height="21" rx="3" fill="#ffffff" opacity=".38"/><path d="M32 24c7 2 9.6 7 9 12-5 0-9.6-4-9-12z" fill="#0d2a17" opacity=".92"/><path d="M32 35c-4.4-2.6-7.4-2.6-9.4-.6 2.2 3.2 6.2 4 9.4.6z" fill="#0d2a17" opacity=".5"/></svg>',
  homing: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="#ff9f43" stroke-width="2" opacity=".5"/><path d="M32 8c7 6 11 14 11 22 0 4-2 8-5 11l-6 4-6-4c-3-3-5-7-5-11 0-8 4-16 11-22z" fill="#ffb066" stroke="#3a1a05" stroke-width="2.4"/><path d="M32 16v26" stroke="#3a1a05" stroke-width="2"/><path d="M21 26l-7 6 7 2M43 26l7 6-7 2" fill="#ff7a1e" stroke="#3a1a05" stroke-width="2" stroke-linejoin="round"/><path d="M26 41l6 12 6-12" fill="#ffd166" stroke="#3a1a05" stroke-width="2.4" stroke-linejoin="round"/><circle cx="32" cy="28" r="4" fill="#fff6d8" stroke="#3a1a05" stroke-width="1.8"/></svg>',
  shell: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="shd" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff8663"/><stop offset=".5" stop-color="#df2a10"/><stop offset="1" stop-color="#8b1004"/></linearGradient><linearGradient id="shw" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fffdf0"/><stop offset="1" stop-color="#cdb992"/></linearGradient><clipPath id="shc"><path d="M9 38C9 19.8 19 9 32 9s23 10.8 23 29z"/></clipPath></defs><path d="M5.5 38.4h53c2.6 0 4.5 2 4.5 4.6 0 6.6-13.4 11.6-31 11.6S1 49.6 1 43c0-2.6 1.9-4.6 4.5-4.6z" fill="url(#shw)" stroke="#2a0b06" stroke-width="2.4" stroke-linejoin="round"/><path d="M10.5 40.6v6.2M18 41.4v7.4M25.5 42v8M32 42.2v8.2M38.5 42v8M46 41.4v7.4M53.5 40.6v6.2" stroke="#a9946f" stroke-width="1.6" opacity=".7"/><path d="M9 38C9 19.8 19 9 32 9s23 10.8 23 29z" fill="url(#shd)" stroke="#2a0b06" stroke-width="2.8" stroke-linejoin="round"/><g clip-path="url(#shc)" fill="#a8140a" stroke="#470702" stroke-width="1.6"><path d="M32 11.4l9.6 7-3.6 10.6H26l-3.6-10.6z"/><path d="M17.8 20.4l9.6 6.6-3.2 10.2H13.4l-4-10.2z"/><path d="M46.2 20.4l8.4 6.6-3.6 10.2H38.6l-3.2-10.2z"/></g><path d="M32 11.2c4.8.6 8 3.4 8.6 7.8-2.8-2.4-5.4-4.2-8.6-5.2z" fill="#ffffff" opacity=".55"/><ellipse cx="21.4" cy="17.6" rx="5" ry="2.6" fill="#ffffff" opacity=".3" transform="rotate(-30 21.4 17.6)"/><path d="M32 9c-11.8 0-21 9.4-21.6 22.6" stroke="#ffb59c" stroke-width="1.4" fill="none" opacity=".55"/></svg>',
  green: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="gsd" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8dff9c"/><stop offset=".5" stop-color="#22b24a"/><stop offset="1" stop-color="#0b5a1f"/></linearGradient><linearGradient id="gsw" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fffdf0"/><stop offset="1" stop-color="#cdb992"/></linearGradient><clipPath id="gsc"><path d="M9 38C9 19.8 19 9 32 9s23 10.8 23 29z"/></clipPath></defs><path d="M5.5 38.4h53c2.6 0 4.5 2 4.5 4.6 0 6.6-13.4 11.6-31 11.6S1 49.6 1 43c0-2.6 1.9-4.6 4.5-4.6z" fill="url(#gsw)" stroke="#04180a" stroke-width="2.4" stroke-linejoin="round"/><path d="M10.5 40.6v6.2M18 41.4v7.4M25.5 42v8M32 42.2v8.2M38.5 42v8M46 41.4v7.4M53.5 40.6v6.2" stroke="#a9946f" stroke-width="1.6" opacity=".7"/><path d="M9 38C9 19.8 19 9 32 9s23 10.8 23 29z" fill="url(#gsd)" stroke="#04180a" stroke-width="2.8" stroke-linejoin="round"/><g clip-path="url(#gsc)" fill="#17883a" stroke="#063d14" stroke-width="1.6"><path d="M32 11.4l9.6 7-3.6 10.6H26l-3.6-10.6z"/><path d="M17.8 20.4l9.6 6.6-3.2 10.2H13.4l-4-10.2z"/><path d="M46.2 20.4l8.4 6.6-3.6 10.2H38.6l-3.2-10.2z"/></g><path d="M32 11.2c4.8.6 8 3.4 8.6 7.8-2.8-2.4-5.4-4.2-8.6-5.2z" fill="#ffffff" opacity=".55"/><ellipse cx="21.4" cy="17.6" rx="5" ry="2.6" fill="#ffffff" opacity=".3" transform="rotate(-30 21.4 17.6)"/><path d="M32 9c-11.8 0-21 9.4-21.6 22.6" stroke="#b9ffc6" stroke-width="1.4" fill="none" opacity=".55"/></svg>',
  smoke: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="smg" cx="40%" cy="35%" r="70%"><stop stop-color="#f4f8f6"/><stop offset=".6" stop-color="#b9c6c1"/><stop offset="1" stop-color="#7f8d88"/></radialGradient></defs><g stroke="#0b1a18" stroke-width="2.4" stroke-linejoin="round" fill="url(#smg)"><circle cx="22" cy="40" r="12"/><circle cx="42" cy="40" r="12"/><circle cx="32" cy="29" r="14"/><circle cx="46" cy="27" r="7"/><circle cx="16" cy="27" r="6"/></g><g fill="#ffffff" opacity=".55"><ellipse cx="28" cy="23" rx="5" ry="3" transform="rotate(-25 28 23)"/><ellipse cx="18" cy="35" rx="3.5" ry="2" transform="rotate(-25 18 35)"/></g></svg>',
  banana: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="bg" x1=".1" y1="0" x2=".9" y2="1"><stop stop-color="#fff8c2"/><stop offset=".42" stop-color="#ffd63e"/><stop offset="1" stop-color="#cf8306"/></linearGradient></defs><path d="M12 20c1 20 14 33 34 35 5 0 7.5-4 4.5-7.4-11.4-4.2-19.6-13.2-23.6-24.2-1.2-4.2-6.2-6-10.2-5-2.4.6-4.7 1.6-4.7 1.6z" fill="url(#bg)" stroke="#5a3904" stroke-width="2.4" stroke-linejoin="round"/><path d="M15.5 23.5c4 15.4 14.4 26.4 29.6 30.4" stroke="#fffbe4" stroke-width="3.2" fill="none" opacity=".8"/><path d="M10 19.4c.4-4.6 4-7.8 9-7" stroke="#5a3904" stroke-width="2.8" fill="none" stroke-linecap="round"/></svg>',
  barry: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="bbg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e8f1ff"/><stop offset=".45" stop-color="#93a8c8"/><stop offset="1" stop-color="#39465f"/></linearGradient><linearGradient id="bfl" x1="1" y1="0" x2="0" y2="0"><stop stop-color="#fff5b0"/><stop offset=".5" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff4d1e"/></linearGradient></defs><path d="M6 32c6-1 10-4 13-7 0 5 0 9 0 14-3-3-7-6-13-7z" fill="url(#bfl)" stroke="#4a1a02" stroke-width="1.8" stroke-linejoin="round"/><path d="M16 21h28a11 11 0 0111 11 11 11 0 01-11 11H16z" fill="url(#bbg)" stroke="#1b2436" stroke-width="2.8" stroke-linejoin="round"/><path d="M55 21l7 11-7 11z" fill="#ff4d3d" stroke="#1b2436" stroke-width="2.4" stroke-linejoin="round"/><path d="M26 15l6 6h-11z" fill="#93a8c8" stroke="#1b2436" stroke-width="2" stroke-linejoin="round"/><circle cx="27" cy="30" r="4.6" fill="#ffffff" stroke="#1b2436" stroke-width="1.6"/><circle cx="28.6" cy="30.4" r="2" fill="#1b2436"/><circle cx="40" cy="30" r="4.6" fill="#ffffff" stroke="#1b2436" stroke-width="1.6"/><circle cx="41.6" cy="30.4" r="2" fill="#1b2436"/><path d="M23 24l7 2M37 26l7-2" stroke="#1b2436" stroke-width="2.2" stroke-linecap="round"/></svg>',
  dynamite: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke="#0b1a18" stroke-width="2.4" stroke-linejoin="round"><rect x="8" y="26" width="40" height="12" rx="5" fill="#d23b2f"/><rect x="18" y="26" width="7" height="12" fill="#f4f4e9"/><rect x="31" y="26" width="7" height="12" fill="#f4f4e9"/></g><path d="M50 30c6-2 8-8 6-13" stroke="#0b1a18" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="56" cy="15" r="5" fill="#ffd166" stroke="#0b1a18" stroke-width="2"/><circle cx="56" cy="15" r="8" fill="#ffe9a3" opacity=".45"/></svg>',
  shield: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="dfb" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c8f6ff"/><stop offset=".42" stop-color="#38b8ff"/><stop offset="1" stop-color="#1038b4"/></linearGradient></defs><path d="M32 4l22 8.4V30c0 13.6-9.2 22.6-22 30C19.2 52.6 10 43.6 10 30V12.4z" fill="url(#dfb)" stroke="#06192b" stroke-width="2.8" stroke-linejoin="round"/><path d="M32 10.4l15.6 5.8V30c0 9.8-6.6 17-15.6 23.4C23 47 16.4 39.8 16.4 30V16.2z" fill="none" stroke="#eafeff" stroke-width="2" opacity=".65"/><path d="M23.4 23.6l9.2 8.4-9.2 8.4" fill="none" stroke="#062a3d" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M32.6 23.6l9.2 8.4-9.2 8.4" fill="none" stroke="#062a3d" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M23.4 23.6l9.2 8.4-9.2 8.4" fill="none" stroke="#8ff4ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M32.6 23.6l9.2 8.4-9.2 8.4" fill="none" stroke="#8ff4ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M17.8 20.4c3-4.6 7.8-7.6 13-8.4" stroke="#ffffff" stroke-width="2.2" fill="none" opacity=".65" stroke-linecap="round"/><circle cx="44" cy="17" r="2.6" fill="#ffffff" opacity=".8"/></svg>',
  oil: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="olg" cx="40%" cy="36%" r="64%"><stop stop-color="#525973"/><stop offset=".5" stop-color="#23252f"/><stop offset="1" stop-color="#07080d"/></radialGradient><linearGradient id="oilr" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#5cffd0"/><stop offset=".5" stop-color="#a06bff"/><stop offset="1" stop-color="#ff7ae0"/></linearGradient></defs><path d="M32 8c5.6 8.4 9 13 9 17.4a9 9 0 11-18 0C23 21 26.4 16.4 32 8z" fill="#2c2f3e" stroke="#04050a" stroke-width="2.4"/><path d="M27.6 19.6c-1.8 2.4-2.8 4.6-2.8 6.8" stroke="#aeb9ff" stroke-width="2.2" fill="none" opacity=".6" stroke-linecap="round"/><ellipse cx="32" cy="44" rx="27" ry="13.4" fill="url(#olg)" stroke="#04050a" stroke-width="2.6"/><path d="M12.4 41.6c5.4-3.6 12.6-5.4 19.6-5.4s14.2 1.8 19.6 5.4" stroke="url(#oilr)" stroke-width="2.8" fill="none" opacity=".9"/><path d="M17.4 47.6c4.4 2.2 9.4 3.4 14.6 3.4s10.2-1.2 14.6-3.4" stroke="url(#oilr)" stroke-width="2" fill="none" opacity=".45"/><ellipse cx="23.4" cy="39.6" rx="7.2" ry="2.6" fill="#d3dcff" opacity=".38"/><circle cx="43" cy="45.4" r="2.2" fill="#8ff6e4" opacity=".5"/></svg>',
  shock: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="34" r="26" fill="none" stroke="#8ce9ff" stroke-width="2" opacity=".35"/><circle cx="32" cy="34" r="18" fill="none" stroke="#8ce9ff" stroke-width="2.6" opacity=".6"/><circle cx="32" cy="34" r="10" fill="#bff4ff" stroke="#062a3d" stroke-width="2.2"/><path d="M34 8l-9 14h7l-3 12 11-16h-7z" fill="#0a2b3d" stroke="#eafeff" stroke-width="2" stroke-linejoin="round"/><path d="M6 34h8M50 34h8M32 54v6" stroke="#8ce9ff" stroke-width="3" stroke-linecap="round"/></svg>',
  nitro: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="ng" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#eafdff"/><stop offset=".38" stop-color="#69f6ff"/><stop offset="1" stop-color="#1b7fd6"/></linearGradient><radialGradient id="ngl" cx="50%" cy="50%" r="50%"><stop stop-color="#69f6ff" stop-opacity=".6"/><stop offset="1" stop-color="#69f6ff" stop-opacity="0"/></radialGradient></defs><circle cx="32" cy="34" r="28" fill="url(#ngl)"/><rect x="20" y="16" width="24" height="38" rx="9" fill="url(#ng)" stroke="#062231" stroke-width="2.4"/><rect x="27" y="8" width="10" height="9" rx="3" fill="#0d2b3a" stroke="#bff6ff" stroke-width="2"/><path d="M33 22l-9 15h6l-2 10 10-16h-6z" fill="#062231" opacity=".9"/></svg>',
  crate: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="kg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff5aa8"/><stop offset=".34" stop-color="#ffb038"/><stop offset=".67" stop-color="#b6ff3d"/><stop offset="1" stop-color="#35e0ff"/></linearGradient></defs><rect x="9" y="9" width="46" height="46" rx="10" fill="url(#kg)" stroke="#0a1a12" stroke-width="2.6"/><rect x="13" y="13" width="38" height="11" rx="5" fill="#ffffff" opacity=".3"/><text x="32" y="46" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-size="31" font-weight="900" fill="#0a1f14" opacity=".88">?</text></svg>'
};
// One decoded icon per pickup, shared by roulette, HUD and handbook.
const iconURLs = new Map();
function itemIcon(kind) {
  if (!iconURLs.has(kind)) {
    const art=ITEM_ICONS[kind] || ITEM_ICONS.crate;
    const color=itemInfo[kind]?.color || '#ffac53';
    const glow='<defs><radialGradient id="aura"><stop stop-color="'+color+'" stop-opacity=".52"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></radialGradient></defs><circle cx="32" cy="32" r="32" fill="url(#aura)"/>';
    const glint='<path d="M50 3l1.5 5.5L57 10l-5.5 1.5L50 17l-1.5-5.5L43 10l5.5-1.5Z" fill="#fff" stroke="'+color+'" stroke-width=".8"/>';
    const svg=art.replace('>', '>'+glow).replace('</svg>',glint+'</svg>');
    iconURLs.set(kind,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
  }
  return iconURLs.get(kind);
}

const best = Number(storage.get('wc-best') || 0);
if (best) $('best').textContent = 'PERSONAL BEST ' + format(best);

/* --------------------------------------------------------------- soundtrack */

// Each of the 20 tracks has a 24-bar arrangement in championship order.
// Never clamp late circuits onto the last song in a shorter list.
const LEVEL_TRACKS = TRACKS.map((_, i) =>
  '/audio/circuit-' + String(i + 1).padStart(2, '0') + '.m4a');
const LAST_LAP_RATE = 1.08;
const EIGHTHS_PER_LOOP = 24 * 8;
const JINGLES = {win: '/audio/jingle-win.m4a', lose: '/audio/jingle-lose.m4a'};

/* Music rides the same AudioContext as the engine, weapon and crash sounds: iOS
   caps how many contexts a page may open, and one clock keeps ducking in step
   with the effects. */
function audioCtx() {
  try {
    if (!SFX.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      SFX.ctx = new C();
      /* Repaint when the context actually starts or stops running, so the
         header note never disagrees with what is coming out of the speaker. */
      SFX.ctx.onstatechange = () => paintSound();
      SFX.master = SFX.ctx.createGain();
      SFX.master.gain.value = .85;
      SFX.master.connect(SFX.ctx.destination);
      SFX.effects = SFX.ctx.createGain();
      SFX.effects.gain.value = effectsVolume;
      SFX.effects.connect(SFX.master);
      const len = Math.floor(SFX.ctx.sampleRate * 1.6);
      const buf = SFX.ctx.createBuffer(1, len, SFX.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      SFX.noise = buf;
    }
    if (['suspended','interrupted'].includes(SFX.ctx.state)) SFX.ctx.resume().catch(()=>{});
    return SFX.ctx;
  } catch (e) { return null; }
}

/* volume slider lives in the controls sheet and is saved per device */
const savedEffects=parseFloat(storage.get('sd-effects'));
let effectsVolume=Number.isFinite(savedEffects)?Math.max(0,Math.min(1,savedEffects)):.9;
const MUSIC_KEY = 'wc-music';
const musicStored = parseFloat(storage.get(MUSIC_KEY));
/* Math.max/min rather than the shared clamp helper: this runs before that
   module-level const is initialised. */
let musicUser = Number.isFinite(musicStored) ? Math.max(0, Math.min(1, musicStored)) : .72;

const audio = {
  on: storage.get('wc-sound') !== 'off',
  track: null,          // 'menu' | 'race' — what should be playing
  url: null,            // the file behind it
  src: null,            // live Web Audio source (sample-accurate loop)
  srcGain: null,        // per-source gain, so track changes crossfade
  el: null,             // element fallback when decoding is unavailable
  bus: null, duck: null, filter: null,
  buffers: new Map(), pending: new Map(),
  intensity: 0, place: 4, duckHold: 1, token: 0, jingle: null, startAt: 0
};

/* Phones play the cue through an <audio> element: iOS mutes Web Audio with the
   ring/silent switch, while the media channel keeps playing. Desktop keeps the
   Web Audio graph, where ducking and the final-lap lift live. */
const ELEMENT_MUSIC = /[?&]elmusic=1/.test(location.search)
  || /iP(hone|ad|od)/.test(navigator.platform || '')
  || (/Macintosh/.test(navigator.userAgent || '') && navigator.maxTouchPoints > 1);

/* filter -> bus (user volume) -> duck (pause + effect dips) -> master */
function musicBus() {
  const ctx = audioCtx();
  if (!ctx) return null;
  if (!audio.bus) {
    audio.filter = ctx.createBiquadFilter();
    audio.filter.type = 'lowpass';
    audio.filter.frequency.value = 16000;
    audio.filter.Q.value = .4;
    audio.bus = ctx.createGain();
    audio.bus.gain.value = 0;
    audio.duck = ctx.createGain();
    audio.duck.gain.value = 1;
    audio.filter.connect(audio.bus);
    audio.bus.connect(audio.duck);
    audio.duck.connect(SFX.master);
  }
  return audio.bus;
}

function musicGainTarget() {
  if (!audio.on) return 0;
  /* First place gets a small lift so the cue reads triumphant, not louder. */
  const lift = audio.place === 1 ? 1.08 : 1;
  return clamp(musicUser * .9 * lift, 0, 1);
}

function rampMusic(ms) {
  const ctx = SFX.ctx;
  if (!ctx || !audio.bus) return;
  const t = ctx.currentTime;
  audio.bus.gain.cancelScheduledValues(t);
  audio.bus.gain.setTargetAtTime(musicGainTarget(), t, Math.max(.02, (ms || 600) / 3000));
}

function musicPlaying() {
  /* A scheduled source is not the same thing as audible music: a phone can
     leave the context suspended, so the graph is live and silent while the
     button claims the cue is running. Only a running context counts, which is
     what lets the unlock below keep retrying instead of giving up. */
  const ctx = SFX.ctx;
  if (audio.src) return !!(ctx && ctx.state === 'running');
  return !!(audio.el && !audio.el.paused);
}

function clearSoundPrompt() {
  const badge = $('soundPrompt');
  if (badge) badge.hidden = true;
}

// Each decoded stereo loop can exceed 16 MB. Keep the current and next
// circuit warm without retaining the entire championship in mobile memory.
function loadMusic(url) {
  if (audio.buffers.has(url)) return Promise.resolve(audio.buffers.get(url));
  if (audio.pending.has(url)) return audio.pending.get(url);
  const ctx = audioCtx();
  if (!ctx) return Promise.resolve(null);
  const job = fetch(url)
    .then(r => { if (!r.ok) throw new Error('music ' + r.status); return r.arrayBuffer(); })
    .then(buf => new Promise((ok, bad) => { try { ctx.decodeAudioData(buf, ok, bad); } catch (e) { bad(e); } }))
    .then(dec => {
      audio.buffers.set(url, dec);
      audio.pending.delete(url);
      const cues = [...audio.buffers.keys()].filter(key => LEVEL_TRACKS.includes(key));
      while (cues.length > 2) {
        const old = cues.find(key => key !== audio.url && key !== LEVEL_TRACKS[trackIndex]);
        if (!old) break;
        audio.buffers.delete(old);
        cues.splice(cues.indexOf(old), 1);
      }
      return dec;
    })
    .catch(() => { audio.pending.delete(url); return null; });
  audio.pending.set(url, job);
  return job;
}

function prefetchMusic(i) {
  if (!audio.on || ELEMENT_MUSIC) return;
  const url = LEVEL_TRACKS[i];
  if (url) loadMusic(url);
}

function stopSource(fadeMs) {
  const ctx = SFX.ctx;
  const ms = Math.max(0, fadeMs || 0);
  if (audio.src) {
    const src = audio.src, g = audio.srcGain;
    audio.src = null;
    audio.srcGain = null;
    try {
      if (ctx && g) {
        g.gain.cancelScheduledValues(ctx.currentTime);
        g.gain.setTargetAtTime(0, ctx.currentTime, Math.max(.01, ms / 3000));
      }
      src.stop(ctx ? ctx.currentTime + Math.max(.02, ms / 1000) : 0);
    } catch (e) {}
  }
  if (audio.el) {
    const el = audio.el;
    audio.el = null;
    /* A hard stop has to be a hard stop: the frame-driven fade below can stall
       on a backgrounded tab, and an element left playing there is a second copy
       of the cue the player can still hear. */
    if ((fadeMs || 0) <= 0) {
      try { el.pause(); el.volume = 0; el.src = ''; } catch (e) {}
    } else {
      const from = el.volume;
      const t0 = performance.now();
      const ms = Math.max(1, fadeMs || 0);
      const step = now => {
        const k = Math.min(1, (now - t0) / ms);
        el.volume = Math.max(0, from * (1 - k));
        if (k < 1) requestAnimationFrame(step);
        else { try { el.pause(); el.src = ''; } catch (e) {} }
      };
      requestAnimationFrame(step);
    }
  }
}

function startBuffer(buf, token) {
  const ctx = audioCtx();
  if (!ctx || token !== audio.token) return;
  audio.startAt = 0;
  stopSource(0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.loopStart = 0;
  src.loopEnd = buf.duration;
  src.playbackRate.value = 1;
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(g);
  g.connect(audio.filter);
  audio.loopStarted = ctx.currentTime;
  src.start(audio.loopStarted);
  g.gain.setTargetAtTime(1, ctx.currentTime, .12);
  audio.src = src;
  audio.srcGain = g;
  applyMood();
  rampMusic(900);
  clearSoundPrompt();
  paintSound();
}

/* If a browser refuses to decode the file, fall back to a plain looping element
   so the race still has music. */
function elementMusic(url, token) {
  if (token !== audio.token) return;
  /* One cue at a time. A retry — a blocked first start, a route change, the
     buffer path failing over to this one — used to leave the previous element
     running and start a second copy on top of it, which is exactly what makes
     the menu sound like two songs at once. */
  stopSource(0);
  const el = new Audio(url);
  el.loop = true;
  if (audio.intensity) el.playbackRate = LAST_LAP_RATE;
  el.preload = 'auto';
  el.setAttribute('playsinline', '');
  /* Straight to the working level: a frame-driven fade can stall on a
     backgrounded tab and leave the cue inaudible at volume 0. */
  el.volume = musicGainTarget();
  el.muted = musicUser===0;
  audio.el = el;
  /* A start in flight is not a failure: without this, every tap while the
     element was still buffering restarted the cue from the top. */
  audio.startAt = performance.now();
  const p = el.play();
  if (p && typeof p.then === 'function') {
    p.then(() => { audio.startAt = 0; clearSoundPrompt(); paintSound(); }).catch(() => {
      audio.startAt = 0;
      /* The element refused — no decoder for this file, or the gesture was not
         trusted yet. Drop back to the decoded buffer so a device that cannot
         use one path still gets the other. */
      if (token !== audio.token) { paintSound(); return; }
      audio.el = null;
      loadMusic(url).then(buf => {
        if (buf && token === audio.token) startBuffer(buf, token);
        else paintSound();
      });
    });
  }
}

/* ------------------------------------------------------- intensity + place */

/* Final lap: the loop speeds up a notch and a percussion layer comes in on top,
   which is what makes the last lap feel like the last lap. */
const percussion = {timer: 0, next: 0, step: 0, gain: null};

function startPercussion() {
  const ctx = audioCtx();
  if (!ctx || percussion.timer || !audio.src) return;
  if (!percussion.gain) {
    percussion.gain = ctx.createGain();
    percussion.gain.gain.value = 0;
    percussion.gain.connect(audio.duck);
  }
  // Phase-lock the final-lap layer to the song already in progress.
  // Use the decoded loop length so any codec padding stays in sync.
  const t = ctx.currentTime;
  const eighth = audio.src.buffer.duration / EIGHTHS_PER_LOOP;
  const step = eighth / LAST_LAP_RATE;
  const elapsed = Math.max(0, t - audio.loopStarted);
  percussion.step = Math.ceil((elapsed + .05) / eighth);
  percussion.next = t + (percussion.step * eighth - elapsed) / LAST_LAP_RATE;
  percussion.gain.gain.setTargetAtTime(.22 * musicGainTarget(), t, .4);
  const tick = () => {
    const c = SFX.ctx;
    if (!c) return;
    // Skip missed hits after a background interruption instead of stacking them.
    if (percussion.next < c.currentTime) {
      const missed = Math.ceil((c.currentTime - percussion.next) / step);
      percussion.step += missed;
      percussion.next += missed * step;
    }
    while (percussion.next < c.currentTime + .25) {
      percussionHit(percussion.step, percussion.next);
      percussion.next += step;
      percussion.step++;
    }
  };
  percussion.timer = setInterval(tick, 60);
  tick();
}

function percussionHit(step, at) {
  const ctx = SFX.ctx;
  if (!ctx || !percussion.gain) return;
  const bar = step % 8;
  try {
    if (bar === 0 || bar === 4) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, at);
      o.frequency.exponentialRampToValueAtTime(46, at + .13);
      g.gain.setValueAtTime(.5, at);
      g.gain.exponentialRampToValueAtTime(.0001, at + .16);
      o.connect(g); g.connect(percussion.gain);
      o.start(at); o.stop(at + .18);
    }
    if ((bar === 2 || bar === 6) && SFX.noise) {
      const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      s.buffer = SFX.noise; s.loop = true;
      f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .9;
      g.gain.setValueAtTime(.26, at);
      g.gain.exponentialRampToValueAtTime(.0001, at + .12);
      s.connect(f); f.connect(g); g.connect(percussion.gain);
      s.start(at); s.stop(at + .14);
    }
    if (bar % 2 === 1 && SFX.noise) {
      const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      s.buffer = SFX.noise; s.loop = true;
      f.type = 'highpass'; f.frequency.value = 7200;
      g.gain.setValueAtTime(.11, at);
      g.gain.exponentialRampToValueAtTime(.0001, at + .05);
      s.connect(f); f.connect(g); g.connect(percussion.gain);
      s.start(at); s.stop(at + .06);
    }
  } catch (e) {}
}

function stopPercussion() {
  if (!percussion.timer) return;
  clearInterval(percussion.timer);
  percussion.timer = 0;
  const ctx = SFX.ctx;
  if (ctx && percussion.gain) percussion.gain.gain.setTargetAtTime(0, ctx.currentTime, .2);
}

function applyMood() {
  const ctx = SFX.ctx;
  if (!ctx) return;
  const t = ctx.currentTime;
  const rate = (audio.intensity ? LAST_LAP_RATE : 1)*(running&&state.phase==='racing'&&state.heatTime>0?1.035:1);
  if (audio.src && audio.src.playbackRate.value !== rate) {
    audio.src.playbackRate.setValueAtTime(rate, t);
  }
  if (audio.el && audio.el.playbackRate !== rate) audio.el.playbackRate = rate;
  if (audio.filter) {
    const open = !!(audio.intensity || audio.place === 1);
    audio.filter.frequency.cancelScheduledValues(t);
    audio.filter.frequency.setTargetAtTime(open ? 20000 : 16000, t, .4);
  }
  rampMusic(500);
  if (audio.intensity && audio.on && audio.src) startPercussion(); else stopPercussion();
}

function musicSetIntensity(level) {
  const next = level ? 1 : 0;
  if (next === audio.intensity) return;
  audio.intensity = next;
  applyMood();
}

function musicSetPlace(place) {
  const next = clamp(Number(place) || 4, 1, 4);
  if (next === audio.place) return;
  audio.place = next;
  applyMood();
}

function setMusicVolume(v, persist) {
  musicUser = clamp(Number.isFinite(v) ? v : .72, 0, 1);
  if (persist !== false) storage.set(MUSIC_KEY, String(musicUser));
  rampMusic(220);
  if (percussion.timer) percussion.gain.gain.setTargetAtTime(.22 * musicGainTarget(), SFX.ctx.currentTime, .06);
  if (audio.el) { audio.el.volume = musicGainTarget(); audio.el.muted = musicUser===0; }
  const out = $('ctlMusicOut');
  if (out) out.textContent = Math.round(musicUser * 100) + '%';
  const slider = $('ctlMusic');
  if (slider && persist !== false) slider.value = String(musicUser);
}

/* One cue per circuit, plus the menu loop. A circuit's cue starts from the top
   the first time it is played; a crash, a respawn or a pause never restarts it,
   because the source is only replaced when the cue itself changes. */
function waitingForGreen() {
  return counting && state.phase === 'ready';
}
function playTrack(name) {
  if (!audio.on || waitingForGreen()) return;
  const url = name === 'race'
    ? LEVEL_TRACKS[trackIndex]
    : '/audio/menu.m4a';
  if (!url) return;
  if (audio.track === name && audio.url === url && musicPlaying()) { rampMusic(400); return; }
  const same = audio.track === name && audio.url === url;
  audio.track = name;
  audio.url = url;
  // A restart, unmute or return to the garage must not inherit a previous tempo.
  stopPercussion();
  audio.intensity = name === 'race' && state.distance >= 2 * LAP_LENGTH ? 1 : 0;
  audio.place = 4;
  if (!musicBus()) return;
  const token = ++audio.token;
  if (!same) stopSource(420);
  rampMusic(700);
  /* iOS routes Web Audio through the ambient channel, which the ring/silent
     switch mutes; an <audio> element plays through the media channel, so the
     cue is still heard with the phone on silent. Phones therefore take the
     element path on purpose, not as a fallback. */
  if (ELEMENT_MUSIC) { elementMusic(url, token); return; }
  loadMusic(url).then(buf => {
    if (token !== audio.token) return;
    if (buf) startBuffer(buf, token);
    else elementMusic(url, token);
  });
}

/* Victory and last-place stingers: one-shots over the top of the mix, then the
   menu cue comes back. */
function playJingle(kind) {
  if (!audio.on) return;
  if (!musicBus()) return;
  audio.token++;
  stopPercussion();
  stopSource(350);
  const url = kind === 'lose' ? JINGLES.lose : JINGLES.win;
  loadMusic(url).then(buf => {
    if (!buf || !audio.on) return;
    const ctx = SFX.ctx;
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = clamp(musicUser * .95, 0, 1);
    src.connect(g);
    g.connect(audio.duck);
    src.start();
    audio.jingle = src;
    src.onended = () => { if (audio.jingle === src) audio.jingle = null; };
  });
}

function stopAudio(fadeMs = 400) {
  audio.token++;
  audio.track = null;
  audio.url = null;
  audio.intensity = 0;
  audio.startAt = 0;
  const ctx = SFX.ctx;
  if (audio.bus && ctx) audio.bus.gain.setTargetAtTime(0, ctx.currentTime, .12);
  stopPercussion();
  stopSource(fadeMs);
  if (audio.jingle) { try { audio.jingle.stop(); } catch (e) {} audio.jingle = null; }
  paintSound();
}

/* Held duck: the pause sheet parks the music at a fraction of its level. */
function duckAudio(v) {
  audio.duckHold = clamp(Number.isFinite(v) ? v : 1, 0, 1);
  const ctx = SFX.ctx;
  if (!ctx || !audio.duck) return;
  audio.duck.gain.cancelScheduledValues(ctx.currentTime);
  audio.duck.gain.setTargetAtTime(audio.duckHold, ctx.currentTime, .12);
}

/* Momentary dip so a crash, a weapon hit or the finish fanfare is never buried
   under the music. */
let duckPulse = 0;
function musicDuckPulse(amount, holdMs) {
  if(!effectsVolume)return;
  const ctx = SFX.ctx;
  if (!ctx || !audio.duck || !musicPlaying()) return;
  const t = ctx.currentTime;
  audio.duck.gain.cancelScheduledValues(t);
  audio.duck.gain.setTargetAtTime(Math.min(audio.duckHold, amount || .55), t, .04);
  clearTimeout(duckPulse);
  duckPulse = setTimeout(() => {
    const c = SFX.ctx;
    if (!c || !audio.duck) return;
    audio.duck.gain.setTargetAtTime(audio.duckHold, c.currentTime, .18);
  }, holdMs || 260);
}

/* The button has to say what the mixer is actually doing: on and playing, on
   but still waiting for a tap, or off. Before this it only printed a glyph, so
   a silent menu and a muted menu looked the same on a phone. */
function paintSound() {
  const playing = audio.on && musicPlaying();
  [$('sound'), $('soundhud')].filter(Boolean).forEach(b => {
    b.textContent = audio.on ? '♪' : '✕';
    b.setAttribute('aria-pressed', String(audio.on));
    b.setAttribute('aria-label', !audio.on ? 'Sound off'
      : waitingForGreen() ? 'Sound on, race countdown' : playing ? 'Music on, playing' : 'Music on, waiting for a tap');
    b.classList.toggle('muted', !audio.on);
    b.classList.toggle('playing', playing);
  });
}

/* One short badge over the menu whenever the state changes, so a tap on the
   note never leaves the player guessing whether it worked. */
let soundFlashTimer = 0;
function flashSound(text) {
  const badge = $('soundPrompt');
  if (!badge) return;
  badge.textContent = text;
  badge.hidden = false;
  clearTimeout(soundFlashTimer);
  soundFlashTimer = setTimeout(() => {
    if (musicPlaying() || waitingForGreen()) badge.hidden = true;
    else if (audio.on) { badge.textContent = '♪ TAP ANYWHERE FOR SOUND'; }
    else badge.hidden = true;
  }, 1500);
}

function toggleSound() {
  audio.on = !audio.on;
  storage.set('wc-sound', audio.on ? 'on' : 'off');
  paintSound();
  if (!audio.on) { engineStop(); stopAudio(); flashSound('SOUND OFF'); }
  else {
    playTrack(counting || state.phase === 'racing' ? 'race' : 'menu');
    primeAudio();
    if(running&&state.phase==='racing')engineStart();
    flashSound('SOUND ON');
  }
}

paintSound();
[$('sound'), $('soundhud')].filter(Boolean).forEach(b => b.onclick = toggleSound);

/* Driver view: the same race seen from the seat, hands and wheel in frame. */
function paintView() {
  const b = $('view');
  if (!b) return;
  b.textContent = fpView ? '◉' : '◎';
  b.setAttribute('aria-pressed', String(fpView));
  b.style.color = fpView ? 'var(--course, #c5fa4b)' : '';
}
function toggleView() {
  fpView = !fpView;
  try { localStorage.setItem('sd-view', fpView ? 'fp' : 'chase'); } catch (e) {}
  camReady = false;
  lookSmooth.set(0, 0, 0);
  paintView();
  beep(600, .08, 'triangle', .03);
}
/* The view toggle was removed at the player's request: one camera, always
   behind the kart. The button is hidden and the key is unbound. */
if ($('view')) $('view').style.display = 'none';
window.addEventListener('keydown', e => { if (e.code === 'KeyC' && !e.repeat && false) toggleView(); });
paintView();
/* Audio cannot start until the page has been touched — browser policy, not a
   bug. Try anyway (allowed when the browser trusts the origin), and say so with
   a badge while the track is still blocked. */
const soundPrompt = $('soundPrompt');
/* iOS only starts a context that has been resumed from inside a gesture, and a
   one-sample silent buffer is the reliable way to prove that gesture to the
   audio stack before the decoded cue is scheduled. */
function primeAudio() {
  // Use the same media session for iOS Web Audio effects and the music element.
  try{
    if(ELEMENT_MUSIC && navigator.audioSession && navigator.audioSession.type==='auto')
      navigator.audioSession.type='playback';
  }catch{}
  const ctx = audioCtx();
  if (!ctx) return;
  try {
    if (ctx.state !== 'running') {
      const b = ctx.createBuffer(1, 1, 22050);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start(0);
    }
  } catch (e) {}
  if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) {} }
}

function unlockAudio() {
  /* Always retry: a blocked start still sets audio.track, so guarding on it
     meant a blocked start could never be retried by a later tap. */
  if (!audio.on) { clearSoundPrompt(); return; }
  primeAudio();
  playTrack(audio.track || (state.phase === 'racing' ? 'race' : 'menu'));
  setTimeout(() => {
    const playing = musicPlaying();
    if (soundPrompt && !soundFlashTimer) soundPrompt.hidden = playing || !audio.on || waitingForGreen();
    paintSound();
  }, 500);
}

/* Every tap is an invitation to start the cue, not just the prompt badge: on a
   phone the badge is easy to miss, and one blocked start used to mean a silent
   session. Throttled so a tap that fails does not stack restarts. */
let lastUnlockAt = 0;
function unlockFromGesture() {
  if (!audio.on || musicPlaying()) return;
  const t = performance.now();
  if (t - lastUnlockAt < 700) return;
  lastUnlockAt = t;
  unlockAudio();
}
['pointerdown', 'touchend', 'keydown', 'click'].forEach(ev =>
  window.addEventListener(ev, unlockFromGesture, {capture: true, passive: true}));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && audio.on && !musicPlaying()) unlockAudio();
});
if (soundPrompt && audio.on) {
  soundPrompt.hidden = false;
  const grab = e => { e.preventDefault(); e.stopPropagation(); unlockAudio(); };
  soundPrompt.addEventListener('pointerdown', grab);
  soundPrompt.addEventListener('touchend', grab);
  soundPrompt.addEventListener('click', grab);
  unlockAudio();
}
/* The first gesture is not always enough: a phone can refuse the context, a
   tab can come back from the background suspended, and an audio route change
   (headphones out) can drop the source. Keep offering the unlock on every
   gesture until a cue is genuinely running, then stop paying for it. */
function retryAudio() {
  if (!audio.on) return;
  if(!SFX.ctx||SFX.ctx.state!=='running')primeAudio();
  if(running&&state.phase==='racing'&&!engineSound.on)engineStart();
  /* Let a start that is already in flight land before starting another. */
  if (audio.startAt && performance.now() - audio.startAt < 2500) return;
  /* The element fallback can only be started from inside a gesture, so a
     blocked play() is retried right here rather than from a promise. */
  if (audio.el && audio.el.paused) {
    const p = audio.el.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }
  if (!musicPlaying()) unlockAudio();
}
window.addEventListener('pointerdown', retryAudio, {passive: true});
window.addEventListener('touchend', retryAudio, {passive: true});
window.addEventListener('keydown', retryAudio);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const ctx = SFX.ctx;
  if (ctx && ctx.state === 'suspended') ctx.resume();
  retryAudio();
  paintSound();
});

/* The stars on a stage card are the ones actually earned on that circuit —
   win, beat the clock, hit the cargo goal — not a decorative ramp. They read
   empty until the circuit has been raced, which is the point: a star is a
   thing you did, not a difficulty label. */
const stageStars = i => {
  const got = Math.max(0, Math.min(3, careerStars(i)));
  return '★'.repeat(got) + '☆'.repeat(3 - got);
};

/* The stage cards carry the same gold marker as the career panel: a fourth
   star that only appears once the circuit is cleared and the gold time beaten. */
function stageStarsHTML(i) {
  const got = Math.max(0, Math.min(3, careerStars(i)));
  /* Unearned stars used to be the hollow glyph ☆, which several phone fonts
     draw as a thin ring — it read as a mysterious empty circle next to the
     stars. They are now the same solid ★, just dimmed, so the shape never
     changes and the meaning is obvious: three star slots, some filled. */
  /* Emit the dimmed group only when something is still missing. A 3/3 circuit
     has nothing left to dim, and an empty span picked up the slot styling — the
     lone blank square that appeared on completed-but-not-gold circuits. */
  /* Four slots, always: three for the base objectives and one for the gold
     clock. Showing the gold star only when earned made a card read 4 next to a
     hero that read 3/3 — two different totals for the same circuit. */
  const missing = 3 - got;
  return '★'.repeat(got)
    + (missing > 0 ? `<span class="off">${'★'.repeat(missing)}</span>` : '')
    + (careerGold(i) ? '<span class="goldstar">★</span>' : '<span class="off">★</span>');
}
function paintStageStars() {
  document.querySelectorAll('[data-track]').forEach(b => {
    const el = b.querySelector('.stage-stars');
    if (el) el.innerHTML = stageStarsHTML(Number(b.dataset.track));
  });
  const hero = $('heroStars');
  if (hero) hero.innerHTML = stageStarsHTML(trackIndex);
}

/* What earns the three stars on the selected circuit, in one line under the
   hero tags. The strip doubles as the way into THE DISPATCH, where the same
   three objectives are tracked. */
function paintObjectives(i) {
  const el = $('heroObjectives');
  if (!el) return;
  const cfg = CAREER[i];
  if (!cfg) { el.textContent = ''; return; }
  const gates = cfg.goal === 'gates';
  /* Every objective carries its own state, so a player can see what is still
     owed without opening anything: ✓ done, • still to earn. */
  const st = career.stars[i] || {};
  const mark = (done) => done ? ' ✓' : ' •';
  const total = careerStars(i) + (careerGold(i) ? 1 : 0);
  el.innerHTML = `<b>${total}/4 ★</b>`
    + `<span>WIN THE RACE${mark(!!st.place)}</span>`
    + `<span>UNDER ${targetTime(i).toFixed(1)}s${mark(!!st.time)}${tuneNote()}</span>`
    + `<span>GOLD ${goldTime(i).toFixed(1)}s${mark(!!st.gold)}</span>`
    + `<span>${cfg.need} ${gates ? 'GATES' : 'CRATES'}${mark(!!st.goal)}</span>`
    + '<em>HOW STARS WORK ↗</em>';
}
if ($('heroObjectives')){
 $('heroObjectives').onclick=()=>openCareer();
 $('heroObjectives').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();openCareer()}};
}

function renderTracks() {
  $('tracks').innerHTML = trackInfo.map((t, i) => {
    const locked = !circuitUnlocked(i);
    const need = circuitRequirement(i);
    return `<button class="track ${i === trackIndex ? 'active' : ''} ${locked ? 'locked' : ''}" style="--accent:${COURSE_ACCENTS[i]};--art:url('/assets/courses/${t.art || t.theme}.jpg')" data-track="${i}" aria-pressed="${i === trackIndex}"${locked ? ' aria-disabled="true"' : ''}`
      + `<span class="stage-tag">STAGE ${String(i + 1).padStart(2, '0')}</span><span class="stage-stars">${stageStarsHTML(i)}</span><span class="track-no">${String(i + 1).padStart(2, '0')}</span>`
      + (locked ? `<span class="track-lock">★ ${need} STARS</span>` : `<span class="track-check">SELECTED</span>`)
      + `<strong>${t.name}</strong></button>`;
  }).join('');
  refreshLapCopy();
}
/* Downtown Drop gets its own read-out: a descent gauge instead of a lap counter,
   because a street run has no laps to count. */
function ensureDescentGauge() {
  let el = document.getElementById('descentGauge');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'descentGauge';
  el.innerHTML = '<span class="dg-cap">DESCENT</span><span class="dg-track"><i class="dg-fill"></i></span><span class="dg-num">0% DOWN</span><span class="dg-jumps">RAMPS 0/5</span>';
  el.style.cssText = 'position:fixed;right:10px;bottom:96px;z-index:40;display:none;flex-direction:column;gap:4px;'
    + 'padding:7px 9px;border-radius:10px;background:linear-gradient(180deg,#2a1a16ee,#160f0dee);border:1px solid #ff8a4d66;'
    + "font:700 9px/1 'Barlow Condensed',sans-serif;letter-spacing:1.6px;color:#ffd9b8;pointer-events:none;min-width:112px";
  const st = document.createElement('style');
  st.textContent = '#descentGauge .dg-track{display:block;height:5px;border-radius:3px;background:#ffffff1f;overflow:hidden}'
    + '#descentGauge .dg-fill{display:block;height:100%;width:0%;border-radius:3px;background:linear-gradient(90deg,#ffd166,#ff7a4d)}'
    + '#descentGauge .dg-num{color:#fff2e2;font-size:13px}#descentGauge .dg-jumps{color:#ffb08a;font-size:8px}'
    + '#descentGauge .dg-cap{color:#ff9a5a;font-size:8px}';
  document.head.appendChild(st);
  /* retired: this card is never mounted any more */
  return el;
}
/* A HUD built for a downhill run: one thin progress bar across the top with the
   ramps marked on it, a compact readout of how far down and how many kicks are
   left, and a warning that appears as a ramp comes up. Nothing sits over the
   road ahead. */
function ensureDescentBar() {
  let el = document.getElementById('descentBar');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'descentBar';
  el.innerHTML = '<div class="db-track"><i class="db-fill"></i><b class="db-you"></b>'
    + [0,1,2,3,4].map(i => '<s class="db-ramp" data-r="' + i + '"></s>').join('')
    + '</div><div class="db-row" style="display:none"><span class="db-pos">1ST</span><span class="db-pct">0%</span>'
    + '<span class="db-ramps">KICKS 0/5</span><span class="db-warn">JUMP AHEAD</span></div>'
    + '<div class="db-district">HILLTOP HEIGHTS</div>';
  const st = document.createElement('style');
  st.textContent = '#descentBar{position:fixed;left:50%;top:64px;transform:translateX(-50%);width:min(64vw,420px);z-index:40;pointer-events:none;font:700 9px/1 "Barlow Condensed",sans-serif;letter-spacing:1.4px;color:#ffd9b8}'
    + '#descentBar .db-track{position:relative;height:6px;border-radius:4px;background:#0b1116cc;border:1px solid #ffffff26;overflow:visible}'
    + '#descentBar .db-fill{position:absolute;inset:0 auto 0 0;width:0%;border-radius:4px;background:linear-gradient(90deg,#ffd166,#ff7a4d)}'
    + '#descentBar .db-you{position:absolute;top:-4px;width:2px;height:14px;background:#eafff4;box-shadow:0 0 6px #fff;left:0%}'
    + '#descentBar .db-ramp{position:absolute;top:-3px;width:2px;height:12px;background:#ff9a5a;opacity:.75}'
    + '#descentBar .db-row{display:flex;justify-content:space-between;margin-top:4px;text-shadow:0 1px 0 #000}'
    + '#descentBar .db-pos{color:#fff}#descentBar .db-warn{color:#ffb08a;opacity:0;transition:opacity .15s}'
    + '#descentBar .db-warn.on{opacity:1}'
    + '#descentBar .db-district{margin-top:3px;text-align:center;color:#9fe3c8;font-size:8px;opacity:.9}';
  document.head.appendChild(st);
  document.body.appendChild(el);
  return el;
}
let ddDistrict = -1, ddFinished = false;
/* Music follows the street: each district raises the layer and announces itself
   with a short two-note tag, so the ear tracks progress as well as the eye. */
function districtAudio(idx) {
  try {
    musicSetIntensity(Math.min(1, 0.30 + idx * 0.14));
    const base = [220, 247, 262, 294, 330, 349][idx] || 262;
    beep(base, .10, 'triangle', .045, 0);
    beep(base * 1.5, .12, 'triangle', .04, .10);
  } catch (err) {}
}
function finishSting() {
  try {
    const notes = [392, 523, 659, 784];
    notes.forEach((f, i) => beep(f, .18, 'triangle', .06, i * .12));
    musicSetIntensity(1);
  } catch (err) {}
}

function paintDescentBar(d) {
  const bar = ensureDescentBar();
  const on = trackIndex === DOWNTOWN_IDX;
  bar.style.display = on ? 'block' : 'none';
  if (!on) return;
  const span = SPAN();
  const pct = Math.min(100, Math.max(0, (d / span) * 100));
  const fill = bar.querySelector('.db-fill'), you = bar.querySelector('.db-you');
  if (fill) fill.style.width = pct.toFixed(2) + '%';
  if (you) you.style.left = 'calc(' + pct.toFixed(2) + '% - 1px)';
  bar.querySelectorAll('.db-ramp').forEach(el => {
    const r = JUMP_ATS[Number(el.dataset.r)];
    el.style.left = (r * 100).toFixed(2) + '%';
  });
  const px = bar.querySelector('.db-pct');
  if (px) px.textContent = Math.round(pct) + '% DOWN';
  const rk = bar.querySelector('.db-ramps');
  if (rk) rk.textContent = 'KICKS ' + Math.min(5, Math.floor(pct / 20)) + '/5';
  const posEl = bar.querySelector('.db-pos');
  if (posEl && state && state.position) posEl.textContent = state.position + (['ST','ND','RD','TH'][Math.min(3, state.position - 1)] || 'TH');
  /* Warn only when a kicker is genuinely close, so it stays quiet most of the run. */
  const fNow = Math.min(1, Math.max(0, d / span));
  const dist = districtAt(fNow);
  const idx = DISTRICTS.indexOf(dist);
  const nameEl = bar.querySelector('.db-district');
  if (nameEl) nameEl.textContent = dist.name + '  \u00b7  ' + Math.round(pct) + '% DOWN  \u00b7  KICKS ' + Math.min(5, Math.floor(pct / 20)) + '/5';
  if (idx !== ddDistrict) { ddDistrict = idx; districtAudio(idx); }
  if (state && state.phase === 'finished' && !ddFinished) { ddFinished = true; finishSting(); }
  if (state && state.phase !== 'finished') ddFinished = false;
  const warn = bar.querySelector('.db-warn');
  if (warn) {
    const near = JUMP_ATS.some(f => Math.abs(d - f * span) < span * 0.035);
    warn.classList.toggle('on', near);
  }
}
function paintDescentGauge(d) {
  const el = ensureDescentGauge();
  /* The top bar replaced this card; keep it out of the corner entirely. */
  el.style.display = 'none';
  if (el.parentNode) el.parentNode.removeChild(el);
  paintDescentBar(d);
  const on = trackIndex === DOWNTOWN_IDX;
  el.style.display = on ? 'flex' : 'none';
  if (!on) return;
  /* No laps on a street run: the lap panel steps aside for the gauge. */
  const lapPanel = document.querySelector('.hx-lap-main');
  if (lapPanel && lapPanel.parentElement) lapPanel.parentElement.style.display = on ? 'none' : '';
  const pct = Math.min(100, Math.max(0, (d / (LAP_LENGTH * 3)) * 100));
  const fill = el.querySelector('.dg-fill');
  if (fill) fill.style.width = pct.toFixed(1) + '%';
  const num = el.querySelector('.dg-num');
  if (num) num.textContent = Math.round(pct) + '% DOWN';
  const j = el.querySelector('.dg-jumps');
  if (j) j.textContent = 'RAMPS ' + Math.min(5, Math.floor(pct / 20)) + '/5';
}
/* The boulevard is a single run, so the garage and the launch button must not
   promise three laps. Called on render and again whenever the circuit changes. */
function refreshLapCopy() {
  const oneRun = trackIndex === DOWNTOWN_IDX;
  const hint = $('trackHint');
  if (hint) hint.textContent = oneRun ? 'ONE RUN · NO LAPS' : '3 LAPS EACH';
  const kicker = document.querySelector('#start .start-kicker');
  if (kicker) kicker.textContent = oneRun ? 'PRESS TO RACE · ONE RUN' : 'PRESS TO RACE · 3 LAPS';
}
renderTracks();
/* Menu probe: lets a build be checked from the console without guessing. */
window.__qa = {
  graphics:()=>({mode:PERF.mode,level:PERF.level,effects:PERF.effects,ratio:pixelRatio,
    lamps:!!karts[0]?.userData.lamps,width:renderer?.domElement.width,height:renderer?.domElement.height,...qualityLevels[PERF.effects]}),
  steer: () => ({active:drag.active, target:+drag.steer.toFixed(3), filtered:+smoothSteer.toFixed(3), input:+lateral.toFixed(3), mode:ctl.steerMode, pending:drag.pending}),
  jumpInfo:()=>({height:AIRF.y,pitch:karts[0]?.userData.jumpPitch,air:state.air,cue:cue.hidden?'':cue.innerText,ramps:FX.group?.children.filter(o=>o.name==='Jump deck').length}),
  stageInfo: () => ({sceneryParts:world?.districts?.parts,sceneryBatches:world?.districts?.batches,anchors:world?.districts?.anchors,markers:world?.raceArt?.nSigns,...world?.life?.stats(),...world?.surface?.stats(),coats:P3.kartMats.size,track:worldTrack}),
  tracks: () => trackInfo.length,
  cards: () => $('tracks').children.length,
  gate: i => ({need: circuitRequirement(i), open: circuitUnlocked(i), stars: careerTotal()}),
  redraw: () => { try { renderTracks(); return {ok: true, cards: $('tracks').children.length}; } catch (e) { return {ok: false, err: e.message}; } },
  /* Hand a weapon to the player from the console, for checking an item. */
  give: kind => { state = {...state, item: kind, fireCd: 0}; return state.item; },
  /* Test helper: plant a rival's armed dynamite just ahead of the player's kart. */
  charge: (ahead) => { state = {...state, dynamites: [...(state.dynamites || []), {d: state.distance + (ahead || 6), lane: state.lane, fuse: 60, ttl: 300, spd: 0, owner: 1, age: 5}]}; return (state.dynamites || []).length; },
  /* Read-only snapshot for automated checks. */
  snap: () => ({draft:state.draft,draftBoost:state.draftBoost,item: state.item, tick: state.tick, phase: state.phase, track: state.track, distance: state.distance, lane: state.lane,
    speed: state.speed, spin: state.spin || 0, shield: state.shield || 0, hits: state.hits || 0, debugItem: DEBUG_ITEM,
    dynamites: (state.dynamites || []).map(d => ({d: +d.d.toFixed(1), lane: d.lane, fuse: d.fuse, spd: +(d.spd || 0).toFixed(1), owner: d.owner || 0})),
    explosions: (state.explosions || []).length, blastCount: state.blastCount || 0, blastHit: state.blastHit || 0,
    rivals: state.rivals.map(v => +v.toFixed(1)), rivalStun: state.rivalStun, rivalItem: state.rivalItem}),
  /* Force the block burst so the white flash can be captured without waiting for
     a rival to land a shell. Gameplay state only; no rendering change. */
  block: () => { state = {...state, shield: 0, shieldFlash: 22}; return state.shieldFlash; },
  /* Stage an Overdrive highlight: star in hand, a rival alongside, a peel and a
     slick just ahead, so the whole feature fires in one short window. */
  stage: () => {
    state = {...state, item: 'star', fireCd: 0,
      rivals: [state.distance + 3, state.distance + 45, state.distance + 80],
      rivalLane: [state.lane, 2.5, 4.5],
      shots: [{kind: 'banana', d: state.distance + 16, lane: state.lane, spd: 0, ttl: 220, age: 40}],
      oils: [{d: state.distance + 22, lane: state.lane, ttl: 400}]};
    return true;
  },
  /* Advance the race by n ticks without needing input, for frame capture. */
  tick: n => {
    for (let i = 0; i < (n || 1); i++) action({type: 'drive', steer: 0, brake: false, drift: false, boost: true, throttle: 1});
    return {star: state.star, hits: state.starHits || 0, rivals: state.rivals.map(v => +v.toFixed(1)),
            gap: +(state.rivals[0] - state.distance).toFixed(1), shots: state.shots.length, oils: (state.oils || []).length};
  }
};
/* Delegated so a re-render after unlocking a circuit keeps working. */
$('tracks').addEventListener('click', e => {
  const b = e.target.closest('[data-track]');
  if (b) selectTrack(Number(b.dataset.track));
});
/* Drivers with a captured 3D card. Each entry is added as its render lands, so
   the row migrates one character at a time instead of half-swapping. */
const DRIVER_RENDERS = new Set([4]);

function renderDrivers() {
  const el = $('drivers');
  if (!el) return;
  el.innerHTML = racers.map((r, i) => {
    const locked = !driverUnlocked(i);
    const need = driverRequirement(i);
    return `<button class="driver ${i === selected ? 'active' : ''} ${locked ? 'locked' : ''}" data-driver="${i}" style=\"--art:url('${r.card || r.image}')\"" aria-label="${locked ? 'Locked driver, needs ' + need + ' stars' : 'Choose ' + r.name}" aria-pressed="${i === selected}"${locked ? ' aria-disabled="true"' : ''}>`
      + `<strong class="name">${r.name}</strong><em class="num">#${driverSpec(i).number}</em><em class="livery" style="--accent:${r.accent}"></em>`
      + (locked ? `<small class="driver-lock">★ ${need}</small>` : '')
      + '</button>';
  }).join('') + (ghostOwner() ? `<button class="driver ghost-driver ${ghostPick ? 'active' : ''}" data-driver="ghost" style="--art:url('/assets/cards/ghost_char.jpg?v=2')" aria-label="Choose Ghost 00" aria-pressed="${ghostPick}"><strong class="name">Ghost 00</strong><em class="num">#00</em><em class="livery" style="--accent:#52f4ff"></em></button>` : '');
  if (ghostPick) el.querySelectorAll('[data-driver]').forEach(b => { if (b.dataset.driver !== 'ghost') { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); } });
}
$('drivers').addEventListener('click', e => {
  const b = e.target.closest('[data-driver]');
  if (!b) return;
  if (b.dataset.driver === 'ghost') { if (ghostOwner()) selectGhost(); return; }
  selectDriver(Number(b.dataset.driver));
});
/* The kart grid belongs to the career layer — two of the four karts are prizes,
   and the grid has to be redrawn whenever one of them unlocks. */
$('karts').addEventListener('click', e => {
  const b = e.target.closest('[data-kart]');
  if (b) selectKart(Number(b.dataset.kart));
});

function selectTrack(i, force) {
  /* Circuits are earned now: the same star ladder as the karts. The Daily Challenge
     is the one exception: today's featured circuit is open to everyone. */
  if (!force) dailyMode = false;
  if (!Number.isInteger(i) || i < 0 || i >= trackInfo.length) return;
  if (!force && !circuitUnlocked(i)) {
    beep(196, .16, 'square', .045);
    message(`CIRCUIT ${String(i + 1).padStart(2, '0')} NEEDS ${circuitRequirement(i)} STARS`);
    return;
  }
  const changed = trackIndex !== i;
  trackIndex = i;
  refreshLapCopy();
  /* The world is built once, from the circuit that was selected at the time.
     Picking a different circuit used to leave the previous track in the scene
     while the rules ran the new one — which is the blank track players saw when
     they switched stages and pressed start. Rebuild here, while the garage is
     up, so the start is still instant. */
  if (changed && loaded && running) {
    try { buildWorld(); renderTune && renderTune(); } catch (err) {}
  }
  /* Loading the cue on selection means the race start is instant. */
  prefetchMusic(i);
  paintCourseHero(i, trackInfo, TRACKS);
  paintStageStars();
  paintObjectives(i);
  document.querySelectorAll('[data-track]').forEach(b => {
    const on = Number(b.dataset.track) === i;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  $('trackName').textContent = trackInfo[i].name.toUpperCase();
  action({type: 'select', track: i, driver: selected, kart: kartPick, tune: kartTune(kartPick), difficulty: difficultySel});
  /* Keep the chosen card centred in the stage slider. */
  const card = document.querySelector(`[data-track="${i}"]`);
  if (card && card.scrollIntoView) card.scrollIntoView({inline: 'center', block: 'nearest', behavior: 'smooth'});
  beep(540, .1, 'triangle', .035);
}
/* Stage clicks are handled by the delegated listener on #tracks. */
function selectGhost() {
  ghostPick = true;
  saveGhostPick();
  kartPick = 15;
  if ($('gridPilot')) $('gridPilot').src = '/assets/story/actor15.webp';
  renderDrivers();
  paintDriverChrome();
  paintDriverView(selected);
  beep(660, .09, 'triangle', .035);
}
function selectDriver(i) {
  if (!driverUnlocked(i)) {
    beep(196, .16, 'square', .045);
    message(`DRIVER NEEDS ${driverRequirement(i)} STARS`);
    return;
  }
  selected = i;
  if (ghostPick) { ghostPick = false; saveGhostPick(); }
  if($('gridPilot'))$('gridPilot').src='/assets/story/actor'+Number(selected)+'.webp';
  /* One kart per character: picking a racer picks their machine. */
  kartPick = KART_FOR_DRIVER[i] !== undefined ? KART_FOR_DRIVER[i] : i;
  try { storage.set('sd-kart', String(kartPick)); } catch (err) {}
  renderDrivers();
  renderTune();
  paintDriverChrome();
  paintDriverView(selected);
  try { renderNextDriver(); } catch (err) {}
  beep(660, .09, 'triangle', .035);
  action({type: 'select', track: trackIndex, driver: selected, kart: kartPick, tune: kartTune(kartPick), difficulty: difficultySel});
}
renderDrivers();
/* Progression line where the kart row used to be. Each racer owns their kart,
   so the thing worth showing is the next CHARACTER and the stars it takes. */
function renderNextDriver() {
  try {
    const firstCard = document.querySelector('[data-driver]');
    if (!firstCard) return;
    const host = firstCard.parentElement && firstCard.parentElement.parentElement;
    if (!host) return;
    let el = document.getElementById('nextDriver');
    if (!el) {
      el = document.createElement('div');
      el.id = 'nextDriver';
      el.style.cssText = 'margin:10px 2px 2px;font:600 11px/1.3 system-ui,sans-serif;letter-spacing:1.6px;color:#ffd166;text-transform:uppercase';
      host.appendChild(el);
    }
    const next = racers.findIndex((r, i) => !driverUnlocked(i));
    if (next < 0) { el.textContent = 'ALL ' + racers.length + ' STANDARD DRIVERS UNLOCKED'; return; }
    el.innerHTML = 'NEXT CHARACTER \u00b7 ' + racers[next].name.toUpperCase()
      + ' <span style="color:#9fe3c8">AT \u2605 ' + driverRequirement(next) + '</span>'
      + ' <span style="color:#7c8894">\u00b7 ' + careerTotal() + ' EARNED</span>';
  } catch (err) {}
}
renderNextDriver();
/* Bind the starting kart to the starting character before anything is drawn. */
kartPick = ghostPick ? 15 : KART_FOR_DRIVER[selected] !== undefined ? KART_FOR_DRIVER[selected] : 0;
/* The kart chooser is gone: each racer owns their machine, so there is nothing
   to choose and no cross-kart seat table to maintain. Hidden by label rather
   than by id, because the picker's markup is generated. */
(function hideKartChooser() {
  try {
    /* A stylesheet rule, not a one-off style: the grid is re-rendered on every
       selection, and a style set on the old container does not survive that.
       Kart choice is gone by design — each racer owns their machine. */
    const css = document.createElement('style');
    css.id = 'no-kart-pick';
    css.textContent = '[data-kart]{display:none!important}' +
      '[data-kart] ~ *{}';
    document.head.appendChild(css);
    for (const el of [...document.querySelectorAll('h1,h2,h3,div,span,p')]) {
      if (el.children.length) continue;
      if (/CHOOSE YOUR KART/i.test(el.textContent || '')) el.style.display = 'none';
    }
    const hint = document.getElementById('kartHint');
    if (hint) hint.style.display = 'none';
  } catch (err) {}
})();
$('trackName').textContent = trackInfo[trackIndex].name.toUpperCase();

paintCourseHero(trackIndex, trackInfo, TRACKS);
paintStageStars();
paintObjectives(trackIndex);
function format(t) { return `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`; }
function action(a) {
  if (online?.active && a.type==='fire') {
    if (state.item && !state.fireCd) { online.fire(!!a.back); state={...state,item:null,fireCd:12}; }
    return;
  }
  if (validateAction(state, 'you', a).ok) state = applyAction(state, 'you', a);
}
function message(text) {
  /* A callout is one short line. Long copy used to run the full width of a
     phone and squash the pill into an unreadable smear. */
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  eventText = clean.length > 26 ? clean.slice(0, 25).replace(/[\s·,;:-]+$/, '') + '…' : clean;
  eventUntil = performance.now() + 1400;
  if (navigator.vibrate && isTouch) navigator.vibrate(10);
}

/* Big "CHECKPOINT!" flash: short, bright, and out of the driver's eyeline. */
function cpFlash() {
  const t = $('cpToast');
  if (!t) return;
  t.classList.remove('show');
  void t.offsetWidth;
  t.classList.add('show');
}

/* ------------------------------------------------------------------ chrome */

const r6Roulette = {last: null, until: 0};
const r6Hop = {was: false, at: -1e9};
let r6Tag = null;
function r6OffroadTag(on) {
  if (!r6Tag) {
    if (!on) return;
    r6Tag = document.createElement('div');
    r6Tag.className = 'r6-offroad';
    r6Tag.textContent = 'OFF-ROAD · SLOWING';
    document.body.appendChild(r6Tag);
  }
  r6Tag.classList.toggle('on', on);
}
const R6_KEYS = [
  ['W / ↑', 'Surge (gas)'], ['S / ↓', 'Brake · hold + F drops item behind'], ['A D / ← →', 'Steer'],
  ['SHIFT', 'Drift + hop · release for mini-turbo'], ['SPACE', 'Turbo'], ['F', 'Use item'], ['P', 'Pause'],

];
function touchItemHint(){
  return ctl.showFire ? 'TAP FIRE' : 'TAP THE TRACK';
}
function r6ControlsHtml() {
  const rows=isTouch ? [
    [ctl.steerMode==='stick'?'STICK':'DRAG', 'Move left or right to steer'],
    ['BOOST',ctl.steerMode==='stick'?'Push the stick straight up':'Swipe up and hold to use turbo'],
    ['DRIFT','Hold a tight turn, then straighten to boost'],
    ['ITEM',ctl.showFire?'Tap the fire button to use your item':'Tap the track to use your item'],
    ['PAUSE','Tap the pause icon at the top right']
  ] : R6_KEYS;
  const row = ([k, v]) => '<div class="r6-key"><kbd>' + k + '</kbd><span>' + v + '</span></div>';
  return '<div class="r6-keys">' + rows.map(row).join('') + '</div>' +
    '<div class="r6-tips"><b>DRIFT</b> sparks go <i style="color:#6cc8ff">blue</i> → <i style="color:#ff9f3a">orange</i> → <i style="color:#c45cff">purple</i>: hold longer for a bigger boost.' +
    '<br><b>? BOXES</b> roll a random item · stay on the road: snow &amp; dirt slow you down.</div>';
}
function controls() {
  if (state.phase === 'racing') action({type: 'pause'});
  $('modalKicker').textContent = 'DRIVER HANDBOOK';
  $('modalTitle').textContent = 'KNOW YOUR KART.';
  clearResults();
  showHandbook($('modalBody'),r6ControlsHtml(),itemInfo,itemIcon,state.item);
  $('resume').textContent = state.phase === 'ready' ? 'GOT IT ↗' : 'BACK TO THE RACE ↗';
  $('modal').hidden = false;
}
$('help').onclick = controls;
$('resume').onclick = () => {
  if (state.phase === 'paused') { action({type: 'pause'}); duckAudio(1); }
  /* RACE AGAIN on the results card: same circuit, driver and kart, straight
     into a new countdown instead of dropping back to the garage. */
  if (state.phase === 'finished') { garage(); $('start').click();return; }
  $('modal').hidden = true;
};
function pause() {
  if (online?.active) { online.quit(); return; }
  if (counting || !['racing', 'paused'].includes(state.phase)) return;
  action({type: 'pause'});
  duckAudio(state.phase === 'paused' ? .14 : 1);
  if(state.phase==='paused')engineUpdate(0,false,false,false,0);
  $('modalKicker').textContent = 'PIT STOP';
  $('modalTitle').textContent = S.pause;
  clearResults();
  showHandbook($('modalBody'),r6ControlsHtml(),itemInfo,itemIcon,state.item);
  $('resume').textContent = 'BACK TO THE RACE ↗';
  $('modal').hidden = state.phase !== 'paused';
  resetDrag();
  stopFireHold();
}
/* A press that lands a few ticks too early (the crate pops on screen just
   before the rules hand the item over) or while the last weapon is still
   cooling down used to be dropped silently, so the first F after a pickup
   often did nothing. Such a press is now buffered briefly and fires on the
   first tick it is allowed, for every item. */
/* ?item=dynamite (or any item name): QA switch. Hands you that item at the start of the
   race and swaps every crate you pick up for it. Lap times are NOT submitted while it
   is on, so it can never touch the leaderboard. Off unless the URL asks for it. */
const DEBUG_ITEM = (() => {
  const v = new URLSearchParams(location.search).get('item');
  return v && ['canister', 'shell', 'banana', 'nitro', 'shield', 'oil', 'star', 'barry', 'homing', 'shock', 'smoke', 'dynamite'].includes(v) ? v : null;
})();
/* Round 27: the press buffer is now short and only covers a weapon you are ALREADY holding
   that is still cooling down. It used to also queue a press made with an empty slot, so the
   next crate you drove through (any weapon) fired the instant you picked it up. */
const FIRE_BUFFER_MS = 300;
let fireQueuedUntil = 0;
let fireMarked = 0;
let dropMode = false;   // touch THROW/DROP switch: true = the next directional item goes behind
function setDropMode(on) {
  dropMode = !!on;
  const b = document.getElementById('r4drop');
  if (b) { b.classList.toggle('on', dropMode); b.textContent = dropMode ? 'DROP ▼' : 'THROW ▲'; }
}
// Bridge the blind spot between the bumper and the simulated projectile.
function clearRearCast(){
  if(world.rearCast) world.rearCast.mesh.visible=false;
  world.rearCast=null;
}
function drawRearCast(now){
  const cast=world.rearCast, kart=karts[0];
  if(!cast || !kart) return;
  cast.start ??= now;
  const u=clamp((now-cast.start)/320,0,1);
  if(u>=1) return clearRearCast();
  const {mesh,kind}=cast, oil=kind==='oil';
  const p=kart.position, dx=camera.position.x-p.x, dz=camera.position.z-p.z;
  const step=(1.2+6.6*u)/Math.max(.01,Math.hypot(dx,dz));
  mesh.visible=true;
  mesh.position.set(p.x+dx*step,p.y+(oil ? .08 : .78+.52*Math.sin(Math.PI*u)-.53*u),p.z+dz*step);
  mesh.scale.setScalar(oil ? .2+.65*u : .65+.52*u);
  if(!oil) mesh.rotation.y=kart.rotation.y+u*6;
}
function tryFire() {
  if (state.phase !== 'racing' || !state.item || (state.fireCd || 0) > 0) return false;
  const kind = state.item;
  const before = state;
  /* Down / S held (or touch DROP mode / pull-back brake) = drop or throw behind. */
  /* Only shells, canisters, peels and dynamite have a behind: for a shield, boost, oil and
     the rest the direction means nothing, so they always fire as a plain use. */
  const back = isDirectionalItem(kind) && (keys.has('ArrowDown') || keys.has('KeyS') || dropMode || (drag.active && drag.brake));
  action(back ? {type: 'fire', back: true} : {type: 'fire'});
  if (state === before) return false;
  if(back || kind==='oil' || (online?.active ? ['banana','dynamite'].includes(kind) : before.braking && isDirectionalItem(kind))){
    clearRearCast();
    const mesh = world.rearItems?.[kind==='homing'?'shell':kind];
    if(mesh) world.rearCast = {mesh,kind};
  }
  world.itemFX?.fire(kind,!!world.rearCast);
  fireMarked = back ? 2 : 1;
  /* The THROW/DROP switch is per shot: it used to stay on DROP for every later pickup. */
  setDropMode(false);
  fireQueuedUntil = 0;
  $('fire').classList.remove('queued');
  fireSound(kind);
  if (navigator.vibrate && isTouch) navigator.vibrate(14);
  $('fire').classList.add('firing');
  setTimeout(() => $('fire').classList.remove('firing'), 200);
  return true;
}
function fire() {
  if (state.phase !== 'racing') return;
  if (tryFire()) return;
  /* Nothing in hand: the press does nothing (no buffering, no repeat). */
  if (!state.item) { fireQueuedUntil = 0; $('fire').classList.remove('queued'); return; }
  fireQueuedUntil = performance.now() + FIRE_BUFFER_MS;
  $('fire').classList.add('queued');
}
function pumpFireQueue() {
  if (state.phase !== 'racing' && fireHold !== null) stopFireHold();
  if (!fireQueuedUntil) return;
  if (state.phase !== 'racing' || !state.item || performance.now() > fireQueuedUntil) {
    fireQueuedUntil = 0;
    $('fire').classList.remove('queued');
    return;
  }
  tryFire();
}

/* Hold to keep shooting. Tapping repeatedly while steering around a corner is
   the one thing that does not work with two thumbs, so the button now repeats:
   the logic layer ignores a shot when the crate is empty or the weapon is still
   cooling down, which makes a 150 ms poll safe. Releasing the thumb stops it. */
const FIRE_REPEAT_MS = 150;
let fireHold = null;
function startFireHold() {
  if (fireHold !== null) return;
  /* Round 27: one press = one shot. The 150 ms repeat while the thumb rested on FIRE made every
     crate you picked up while holding it fire by itself, so the repeat timer is a no-op marker now. */
  fire();
  fireHold = setInterval(() => { if (!state.item) { fireQueuedUntil = 0; } }, FIRE_REPEAT_MS);
  $('fire').classList.add('holding');
}
function stopFireHold() {
  if (fireHold === null) return;
  clearInterval(fireHold);
  fireHold = null;
  $('fire').classList.remove('holding');
}
const fireEl = $('fire');
fireEl.addEventListener('pointerdown', e => { e.preventDefault(); startFireHold(); });
/* The item box is a second, always-visible way to use what you are holding:
   the fire button sits near the speedometer on small screens and can be
   covered, which left a shield in hand with nothing to press. */
try {
  const slotEl = $('slot0');
  if (slotEl) slotEl.addEventListener('pointerdown', e => { e.preventDefault(); fire(); });
} catch (err) {}
['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach(t =>
  fireEl.addEventListener(t, stopFireHold));
fireEl.addEventListener('contextmenu', e => e.preventDefault());
/* Rapid taps on FIRE used to register as a double-tap and zoom the page in. */
fireEl.addEventListener('touchend', e => e.preventDefault(), {passive: false});
fireEl.addEventListener('dblclick', e => e.preventDefault());
window.addEventListener('dblclick', e => e.preventDefault(), {passive: false});

// Once a thumb has travelled beyond tap slop it is steering, even if it
// ends near its starting point. A second thumb can still tap independently.
const TAP_SLOP = 8;
const taps = new Map();
/* Round 4g: the THROW/DROP toggle is UI, not a tap-to-fire tap. */
const uiHit = t => !!(t && t.closest && t.closest('#netBadge,#netPanel,#r4drop,#fire,#slot0,#pause,#soundhud,#sound,#help,#modal,#menu,.modal-wrap,footer'));
window.addEventListener('pointerdown', e => {
  if (!padActive() || !ctl.tapFire || uiHit(e.target)) return;
  taps.set(e.pointerId, {x: e.clientX, y: e.clientY, at: performance.now()});
}, true);
window.addEventListener('pointermove', e => {
  const t = taps.get(e.pointerId);
  if (t && Math.hypot(e.clientX-t.x, e.clientY-t.y) >= TAP_SLOP) taps.delete(e.pointerId);
}, {capture:true, passive:true});
const endTap = e => {
  const t = taps.get(e.pointerId);
  if (!t) return;
  taps.delete(e.pointerId);
  if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < TAP_SLOP && performance.now() - t.at < 420) fire();
};
window.addEventListener('pointerup', endTap, true);
['pointercancel'].forEach(t => window.addEventListener(t, e => taps.delete(e.pointerId), true));

/* ----------------------------------------------------------- control setup */
/* Thumb settings live on the device, not in the game state: they are about reach
   and habit, not about the race. Sensitivity scales the steering axis only, so a
   nervous thumb can be tamed without touching surge. */
const CTL_KEY = 'sd.controls.v1';
const CTL_DEFAULTS = {layout:'focus',graphics:'auto',steer: 1, fireScale: 1, fireSide: 'right', tapFire: true, autoThrottle: true, steerMode: 'drag', showFire: false};
let ctl = {...CTL_DEFAULTS};
try { Object.assign(ctl, JSON.parse(localStorage.getItem(CTL_KEY) || '{}')); } catch (err) {}
/* Build 20261211d: the on-screen FIRE button now defaults off (tap the track to fire).
   Saves from before carry showFire:true as the old default, so unless the player has
   picked the FIRE toggle themselves, hide it. */
if (ctl.fireBtnExplicit !== true) ctl.showFire = false;

function applyControls() {
  if(typeof ctl.graphics!=='string'||!Object.hasOwn(gfxHints,ctl.graphics))ctl.graphics='auto';
  if(ctl.layout!=='full')ctl.layout='focus';
  $('hud').dataset.layout=ctl.layout;
  for(const b of $('ctlRaceHud').children){
    b.classList.toggle('on',b.dataset.layout===ctl.layout);
    b.setAttribute('aria-pressed',String(b.dataset.layout===ctl.layout));
    b.onclick=()=>{ctl.layout=b.dataset.layout;saveControls()};
  }
  if(PERF.mode!==ctl.graphics)configureGraphics(ctl.graphics);
  for(const b of $('ctlGraphics').querySelectorAll('button')){
    const chosen=b.dataset.quality===ctl.graphics;
    b.classList.toggle('on',chosen);
    b.setAttribute('aria-pressed',String(chosen));
  }
  $('graphicsHint').textContent=gfxHints[ctl.graphics];
  ctl.steer = Number.isFinite(ctl.steer) ? clamp(ctl.steer, .6, 1.5) : 1;
  if (!Number.isFinite(ctl.fireScale)) ctl.fireScale = 1;
  /* A missing style — a device that saved settings before this existed — falls
     back to drag, which is what phones want. */
  if (ctl.steerMode !== 'stick') ctl.steerMode = 'drag';
  if (typeof ctl.showFire !== 'boolean') ctl.showFire = false;
  const root = document.documentElement;
  root.style.setProperty('--fire-scale', String(ctl.fireScale));
  root.classList.toggle('fire-left', ctl.fireSide === 'left');
  try { if (window.__pinHud) window.__pinHud(); } catch (err) {}
  const padElNow = $('pad');
  if ($('fireHint')) $('fireHint').textContent=isTouch?'TAP':'F';
  if (padElNow) padElNow.classList.toggle('stick', ctl.steerMode === 'stick');
  root.classList.toggle('nofire', !ctl.showFire);
  /* With the button gone, tapping the track is the only way to fire. */
  if (!ctl.showFire) ctl.tapFire = true;
  const mark = (group, test) => {
    const el = $(group);
    if (el) [...el.querySelectorAll('button')].forEach(b => b.classList.toggle('on', test(b)));
  };
  mark('ctlSteerMode', b => b.dataset.mode === ctl.steerMode);
  mark('ctlFireBtn', b => (b.dataset.show === 'on') === ctl.showFire);
  mark('ctlSize', b => Math.abs(parseFloat(b.dataset.size) - ctl.fireScale) < 0.001);
  mark('ctlSide', b => b.dataset.side === ctl.fireSide);
  mark('ctlTap', b => (b.dataset.tap === 'on') === ctl.tapFire);
  mark('ctlAuto', b => (b.dataset.auto === 'on') === ctl.autoThrottle);
  if ($('ctlSteer')) $('ctlSteer').value = String(ctl.steer);
  if ($('ctlSteerOut')) $('ctlSteerOut').textContent = ctl.steer.toFixed(2) + '×';
}
function saveControls() {
  try { localStorage.setItem(CTL_KEY, JSON.stringify(ctl)); } catch (err) {}
  applyControls();
}
function openSheet(id) {
  const el = $(id);
  if (!el) return;
  el.hidden = false;
  keys.clear();
  resetDrag();
  stopFireHold();
}
function closeSheet(id) { const el = $(id); if (el) el.hidden = true; }

$('ctlGraphics').onclick=e=>{
  const b=e.target.closest('button[data-quality]');
  if(b){ctl.graphics=b.dataset.quality;saveControls()}
};
if ($('ctlBtn')) $('ctlBtn').onclick = () => openSheet('ctlPanel');
if ($('ctlClose')) $('ctlClose').onclick = () => closeSheet('ctlPanel');
if ($('ctlDone')) $('ctlDone').onclick = () => closeSheet('ctlPanel');
if ($('notesBtn')) $('notesBtn').onclick = () => openSheet('notesPanel');
if ($('notesClose')) $('notesClose').onclick = () => closeSheet('notesPanel');
if ($('notesDone')) $('notesDone').onclick = () => closeSheet('notesPanel');
if ($('ctlReset')) $('ctlReset').onclick = () => { ctl = {...CTL_DEFAULTS}; saveControls(); };
['ctlPanel', 'notesPanel'].forEach(id => {
  const el = $(id);
  if (el) el.addEventListener('pointerdown', e => { if (e.target === el) closeSheet(id); });
});
if ($('ctlSteer')) $('ctlSteer').addEventListener('input', e => {
  ctl.steer = clamp(parseFloat(e.target.value) || 1, 0.6, 1.5);
  if ($('ctlSteerOut')) $('ctlSteerOut').textContent = ctl.steer.toFixed(2) + '×';
  saveControls();
});
/* Music sits on its own slider so the engine, weapons and crashes stay audible
   at any music level. */
function setEffectsVolume(v){
  effectsVolume=Math.min(1,Math.max(0,v));
  $('ctlEffects').value=String(effectsVolume);
  $('ctlEffectsOut').textContent=Math.round(effectsVolume*100)+'%';
  if(SFX.effects)SFX.effects.gain.setTargetAtTime(effectsVolume,SFX.ctx.currentTime,.018);
}
setEffectsVolume(effectsVolume);
$('ctlEffects').addEventListener('input',e=>setEffectsVolume(Number(e.target.value)));
$('ctlEffects').addEventListener('change',()=>{
  storage.set('sd-effects',String(effectsVolume));
  if(audio.on&&effectsVolume>0)noiseBurst(.18,'bandpass',1550,850,.23);
});
if ($('ctlMusic')) {
  $('ctlMusic').value = String(musicUser);
  $('ctlMusic').addEventListener('input', e => setMusicVolume(parseFloat(e.target.value)));
}
if ($('ctlMusicOut')) $('ctlMusicOut').textContent = Math.round(musicUser * 100) + '%';
if ($('ctlSize')) $('ctlSize').addEventListener('click', e => {
  const b = e.target.closest('button[data-size]');
  if (!b) return;
  ctl.fireScale = parseFloat(b.dataset.size);
  saveControls();
});
if ($('ctlSide')) $('ctlSide').addEventListener('click', e => {
  const b = e.target.closest('button[data-side]');
  if (!b) return;
  ctl.fireSide = b.dataset.side;
  saveControls();
});
if ($('ctlAuto')) $('ctlAuto').addEventListener('click', e => {
  const b = e.target.closest('button[data-auto]');
  if (!b) return;
  ctl.autoThrottle = b.dataset.auto === 'on';
  saveControls();
});
if ($('ctlTap')) $('ctlTap').addEventListener('click', e => {
  const b = e.target.closest('button[data-tap]');
  if (!b) return;
  ctl.tapFire = b.dataset.tap === 'on';
  saveControls();
});
if ($('ctlSteerMode')) $('ctlSteerMode').addEventListener('click', e => {
  const b = e.target.closest('button[data-mode]');
  if (!b) return;
  ctl.steerMode = b.dataset.mode === 'stick' ? 'stick' : 'drag';
  resetDrag();
  saveControls();
});
if ($('ctlFireBtn')) $('ctlFireBtn').addEventListener('click', e => {
  const b = e.target.closest('button[data-show]');
  if (!b) return;
  ctl.showFire = b.dataset.show === 'on';
  ctl.fireBtnExplicit = true;
  saveControls();
});
applyControls();
$('pause').onclick = pause;
$('restart').onclick = () => { exitDaily(); garage(); };

function garage() {
  unparkDriverView();
  garageKit(Number(kartPick),careerTotal(),()=>paintDriverView(selected));
  if(finishShot)finishShot.end();
  if(episode){const old=episode.old;episode=null;rivalsInfo=S.rivals;selectTrack(old,true)}
  hiddenRaceAt = null;
  duckAudio(1);
  showroom?.close();
  if(R4.el)R4.el.hidden=true;
  action({type: 'restart'});
  engineStop();
  running = false; counting = false;
  playTrack('menu');
  try { paintDailyBadge(); paintDailyCard(); } catch (err) {}
  $('countdown').hidden = true;
  $('menu').hidden = false;
  $('hud').hidden = true;
  $('modal').hidden = true;
  $('swipehint').classList.remove('show');
  keys.clear();
  resetDrag();
  stopFireHold();
  smoothSteer = 0;
  smoothThrottle = 0;
  lastZoneKind = null;
  stepFrom = null;
  fireQueuedUntil = 0;
  fireMarked = false;
}

/* Only the driving keys are tracked, and never while a field owns the keyboard:
   arrow keys on the sensitivity slider used to land in this set and stay there,
   which left the kart steering itself after the panel closed. */
const DRIVE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'Space']);
window.addEventListener('keydown', e => {
  const t = e.target;
  const ownsKeys = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  if (ownsKeys) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape') {
    if ($('ctlPanel') && !$('ctlPanel').hidden) { closeSheet('ctlPanel'); return; }
    if ($('notesPanel') && !$('notesPanel').hidden) { closeSheet('notesPanel'); return; }
  }
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) pause();
  if ((e.code === 'KeyF' || e.code === 'Enter') && !e.repeat) fire();
  if (DRIVE_KEYS.has(e.code)) keys.add(e.code);
});
window.addEventListener('keyup', e => keys.delete(e.code));
// A focus change can happen over a fully visible race (browser controls,
// system overlays, embedded views). Release stale input without showing Pit Stop.
function releaseRaceInput(event) {
  keys.clear();
  // A browser overlay can blur a visible race without ending a real touch.
  if (event?.type === 'blur' && !document.hidden && drag.active && drag.touch) {
    stopFireHold();
    return;
  }
  taps.clear();
  livePointers.clear();
  resetDrag();
  stopFireHold();
}
window.addEventListener('blur', releaseRaceInput);
let hiddenRaceAt = null;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    releaseRaceInput();
    if (running && !online?.active && state.phase === 'racing') hiddenRaceAt ??= Date.now();
    return;
  }
  const away = hiddenRaceAt === null ? 0 : Date.now() - hiddenRaceAt;
  hiddenRaceAt = null;
  // Ignore brief visibility flickers. A real app switch holds the solo race
  // until the player is ready. Online clocks always belong to the server.
  if (!online?.active && running && state.phase === 'racing' && away >= 1000) pause();
});

/* ------------------------------------------------------- drag to drive pad */

/* Two steering styles share one input path:

   DRAG (the phone default) — the sideways distance from wherever the thumb
   landed is the whole control. A small dead zone keeps a resting thumb
   straight, a short throw puts full lock within reach, and the kart cruises on
   its own so nothing else competes for the same axis. The vertical axis is
   reserved for one-shot gestures: flick up for turbo, slide down to brake.

   STICK — the older two-axis thumbstick: steer left/right, thrust up, brake
   down, for anyone who wants the throttle in their hand. */
// Keep the vertical boost/brake thresholds independent of steering travel.
let DRAG_SURGE = 56, DRAG_BRAKE = 64;
function sizeSteering() {
  const vertical = clamp(innerWidth * .118, 40, 66);
  DRAG_SURGE = vertical * .94;
  DRAG_BRAKE = vertical * 1.4;
}
sizeSteering();
window.addEventListener('resize', sizeSteering);
window.addEventListener('orientationchange', sizeSteering);

const drag = {active:false, id:null, ox:0, oy:0, steer:0, throttle:0, surge:false,
  brake:false, touch:false, range:0, sampled:false, pending:0, until:0};
const padEl = $('pad'), ringEl = $('padring'), knobEl = $('padknob');
let releaseTimer = 0, quietTimer = 0, lockedHaptic = false;

/* The rail is a reference, not furniture: it settles to a ghost after a moment
   of a still thumb and comes back the moment the thumb moves. */
function armQuiet() {
  padEl.classList.remove('quiet');
  clearTimeout(quietTimer);
  quietTimer = setTimeout(() => padEl.classList.add('quiet'), 900);
}

/* A short tick of haptics on the moments that matter: the thumb landing and the
   steering reaching full lock. iOS ignores this, so treat it as a bonus. */
function buzz(ms) {
  if (!navigator.vibrate) return;
  try { navigator.vibrate(ms); } catch (err) {}
}

/* The kart answers the thumb from the green light, not from the moment the
   countdown overlay disappears: `counting` stays true for most of a second
   AFTER GO, and gating on it left the kart unsteerable off the line. Planting
   a thumb during the lights is allowed too, so the first corner is already in
   hand when the race starts — the drive loop only reads steering while the
   phase is 'racing', so holding early cannot cheat the start. */
function padActive() { return running && state.phase === 'racing'; }
function padReady() { return running && (state.phase === 'racing' || counting); }

function padDown(e) {
  if (!padReady()) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  /* Second thumb: keep the finger that is already steering in charge, so the
     free thumb can tap the track or the fire button without straightening the
     kart — but if the finger that started the drag is no longer down, the drag is
     stale and this touch takes over instead of being ignored forever. */
  if (drag.active && e.pointerId !== drag.id) {
    // A fresh primary touch proves a cancelled touch is gone, even on a
    // browser that swallowed the old pointerup when the tab lost focus.
    if (livePointers.has(drag.id) && !(e.isPrimary && e.pointerType === 'touch' && drag.touch)) return;
    resetDrag();
  }
  clearTimeout(releaseTimer);
  drag.active = true;
  drag.id = e.pointerId;
  drag.touch = e.pointerType === 'touch';
  drag.pending = 0;
  drag.sampled = false;
  drag.range = steeringRange(innerWidth, innerHeight, ctl.steer, ctl.steerMode === 'stick');
  startSteering(drag, e.clientX);
  drag.ox = e.clientX;
  drag.oy = e.clientY;
  drag.steer = 0;
  drag.throttle = 0;
  drag.surge = false;
  drag.brake = false;
  lockedHaptic = false;
  padEl.classList.remove('releasing', 'lock-left', 'lock-right');
  try { padEl.setPointerCapture(e.pointerId); } catch (err) {}
  /* DRAG mode draws nothing during the race: the thumb already knows where it
     is, and a rail over the road was the one thing the player kept noticing. */
  if (ctl.steerMode === 'stick') {
    padEl.classList.add('active');
    armQuiet();
  }
  const t = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
  ringEl.style.transform = t;
  knobEl.style.transform = t;
  $('swipehint').classList.remove('show');
  buzz(4);
  e.preventDefault();
}

function padMove(e) {
  if (!drag.active || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.ox, dy = e.clientY - drag.oy;
  const stick = ctl.steerMode === 'stick';
  drag.steer = moveSteering(drag, e.clientX, innerWidth, drag.range, stick);
  if (stick) {
    armQuiet();
    drag.throttle = Math.abs(dy) < 8 ? 0 : clamp(-(Math.abs(dy) - 8) / 56 * Math.sign(dy), -1, 1);
    drag.surge = false;
    const center = drag.lock ? drag.peak - drag.lock * drag.full : drag.center;
    const kx = center + drag.steer * 44, ky = drag.oy + clamp(dy, -46, 46);
    ringEl.style.transform = `translate(${center}px, ${drag.oy}px) translate(-50%, -50%)`;
    knobEl.style.transform = `translate(${kx}px, ${ky}px) translate(-50%, -50%)`;
  } else {
    drag.throttle = 0;
    /* Vertical flicks are gestures on the axis the thumb is already holding:
       up spends turbo, down brakes into the corner. Both ask for a mostly
       vertical slide, so a diagonal steer never brakes or boosts by accident,
       and holding the slide keeps the brake on through the bend. */
    /* Braking used to fire whenever the slide leaned slightly down, which meant
       a thumb steering through a long right-hander drifted 40 degrees below the
       horizontal and cut the throttle mid-corner. The brake now has to be a
       deliberate mostly-downward pull: steeper than two-to-one against the
       sideways travel, held past a short dwell, and never while the thumb is
       working the wheel. It then stays latched until the pull is released. */
    /* Pulling back used to brake, which punished the most natural thumb
       movement there is: sliding down while settling into a corner. Braking on
       the pull is now opt-in (BRAKE ON PULL in settings); by default a downward
       slide does nothing at all and the throttle stays on. */
    const steep = Math.abs(dy) > Math.abs(dx) * 2.2;
    const steering = Math.abs(drag.steer) > .5;
    // A deliberate upward swipe starts boost. Allow a wider arc once it catches.
    const lift=-dy;
    drag.surge = drag.surge ? lift>DRAG_SURGE*.62 && lift>Math.abs(dx)*.75
      : lift>DRAG_SURGE && lift>Math.abs(dx)*1.65 && Math.abs(drag.steer)<.78;
    if (!ctl.pullBrake) { drag.brake = false; drag.brakeAt = 0; }
    else if (drag.brake) drag.brake = dy > DRAG_BRAKE * .7;
    else if (steep && !steering && dy > DRAG_BRAKE) {
      if (!drag.brakeAt) drag.brakeAt = performance.now();
      drag.brake = performance.now() - drag.brakeAt > 140;
    } else drag.brakeAt = 0;
    padEl.classList.toggle('lock-left', drag.steer < -.9);
    padEl.classList.toggle('lock-right', drag.steer > .9);
    if (!lockedHaptic && Math.abs(drag.steer) > .9) { lockedHaptic = true; buzz(9); }
    else if (lockedHaptic && Math.abs(drag.steer) < .7) lockedHaptic = false;
  }
  e.preventDefault();
}

function resetDrag() {
  const wasActive = drag.active;
  drag.active = false;
  drag.id = null;
  drag.brake = false;
  drag.brakeAt = 0;
  drag.steer = 0;
  drag.throttle = 0;
  drag.surge = false;
  drag.brake = false;
  drag.pending = 0;
  clearTimeout(quietTimer);
  padEl.classList.remove('lock-left', 'lock-right', 'quiet');
  if (wasActive) {
    /* Letting go returns the control to its neutral tick before it fades, so
       the release reads as the kart straightening rather than the stick
       vanishing mid-corner. */
    padEl.classList.add('releasing');
    knobEl.style.transform = `translate(${drag.ox}px, ${drag.oy}px) translate(-50%, -50%)`;
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(() => padEl.classList.remove('active', 'releasing'), 140);
  } else {
    padEl.classList.remove('active', 'releasing');
  }
}

// Only the pointer that owns steering can stop it. In particular, lifting
// the other thumb after using an item must never straighten the kart.
const livePointers = new Set();
window.addEventListener('pointerdown', e => livePointers.add(e.pointerId), true);
const endPointer = e => {
  livePointers.delete(e.pointerId);
  if (!drag.active || e.pointerId !== drag.id) return;
  const released = e.type === 'pointerup';
  if (released && !drag.sampled && Math.abs(e.clientX - drag.ox) >= TAP_SLOP) padMove(e);
  // A short swipe can start and finish between frames on a busy phone.
  // Let one simulation update see it. Never buffer cancels or button taps.
  const flick = released && !drag.sampled && padActive() &&
    Math.abs(e.clientX - drag.ox) >= TAP_SLOP ? drag.steer : 0;
  resetDrag();
  drag.pending = flick;
  drag.until = performance.now() + 120;
};
window.addEventListener('pointerup', endPointer, true);
window.addEventListener('pointercancel', endPointer, true);
padEl.addEventListener('pointerdown', padDown, {passive: false});
window.addEventListener('pointermove', padMove, {capture:true, passive:false});
padEl.addEventListener('lostpointercapture', endPointer);
padEl.addEventListener('contextmenu', e => e.preventDefault());

/* --------------------------------------------------------------- geometry */

/* Circuit geometry lives in route.js: each level's loop is sampled evenly by
   arc length, so lap distance maps straight onto the curve and a constant
   speed looks constant through every corner. */
function path(d, lane = 0) {
  const r = routePoint(TRACKS[trackIndex].route, trackIndex === DOWNTOWN_IDX ? Math.min(0.999999, Math.max(0, d / SPAN())) : ((((d / LAP_LENGTH) % 1) + 1) % 1));
  return {x: r.x + r.nx * lane, z: r.z + r.nz * lane, y: hillY(d), dx: r.dx, dz: r.dz, nx: r.nx, nz: r.nz, yaw: r.yaw};
}

/* Clearance to the racing line. A fixed lateral offset is fine on an oval, but
   the downtown circuits run streets only ~85 units apart, where "30 units off
   the line" is the next street's tarmac. Scenery tests against a sampled line so
   nothing is ever dropped on the road. */
let roadPts = null, roadPtsTrack = -1;
function roadPoints() {
  if (roadPtsTrack !== trackIndex || !roadPts) {
    roadPts = [];
    for (let i = 0; i < 420; i++) roadPts.push(routePoint(TRACKS[trackIndex].route, i / 420));
    roadPtsTrack = trackIndex;
  }
  return roadPts;
}
let branchPts = null, branchPtsTrack = -1;
function clearOfRoad(x, z, radius) {
  for (const p of roadPoints()) {
    const dx = p.x - x, dz = p.z - z;
    if (dx * dx + dz * dz < radius * radius) return false;
  }
  // Keep scenery off a real branch shortcut as well.
  const b = BRANCHES[trackIndex];
  if (b) {
    if (branchPtsTrack !== trackIndex || !branchPts) {
      branchPts = [];
      for (let d = b.from; d <= b.to; d += 4) branchPts.push(path(d, branchCenter(b, d)));
      branchPtsTrack = trackIndex;
    }
    const r2 = (radius + b.half + 3) ** 2;
    for (const p of branchPts) { const dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz < r2) return false; }
  }
  return true;
}

const tmpObj = new THREE.Object3D(), tmpColor = new THREE.Color();
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({color, roughness: .72, metalness: .06, ...extra});

function batch(geo, material, items) {
  if (!items.length) return null;
  if (world && world.batchKeep && !world.batchKeep.has(items)) return null;

  const mesh = new THREE.InstancedMesh(geo, material, items.length);
  items.forEach((a, i) => {
    tmpObj.position.set(a.x, a.y, a.z);
    tmpObj.rotation.set(a.rx || 0, a.rot || 0, a.rz || 0);
    tmpObj.scale.set(a.sx || 1, a.sy || 1, a.sz || 1);
    tmpObj.updateMatrix();
    mesh.setMatrixAt(i, tmpObj.matrix);
    if (a.color) { tmpColor.set(a.color); mesh.setColorAt(i, tmpColor); }
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

function crispTexture(t) {
  if (!t || !t.isTexture) return t;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = PERF.mode==='ultra'&&!isTouch?16:8;
  t.needsUpdate = true;
  return t;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return crispTexture(t);
}

function signMat(text, bg, fg) {
  const tex = canvasTexture(1024, 256, c => {
    c.fillStyle = bg || '#152a25';
    c.fillRect(0, 0, 1024, 256);
    c.fillStyle = fg || '#c5fa4b';
    c.font = 'bold 116px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 512, 128, 960);
  });
  return new THREE.MeshBasicMaterial({map: tex, side: THREE.DoubleSide});
}

function sunGlow(position, size, color) {
  const tex = canvasTexture(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,238,200,.95)');
    g.addColorStop(.45, 'rgba(255,192,152,.42)');
    g.addColorStop(1, 'rgba(255,170,130,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, color: color || '#ffd6aa', transparent: true, opacity: .6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  sprite.scale.set(size, size, 1);
  sprite.position.copy(position);
  return sprite;
}

function ribbon(width,y,color,texture=null,repeats=26) {
  /* SPAN(), not LAP_LENGTH: the open street is three laps long, so building the
     ribbon at one lap's length left the last two thirds of Downtown Drop with no
     road under the wheels at all. */
  /* The switchback hairpins are tight, so this street is tessellated finer than a
     closed lap would need. */
  const segs = trackIndex === DOWNTOWN_IDX ? Math.round(1000 * (LOW ? .55 : 1)) : Math.round(480 * (LOW ? .5 : 1));
  const g=roadGeometry(path,width,SPAN(),segs,repeats,(d)=>hillY(d),(d)=>bankAt(d));
  // Use the actual crossfall and grade for the road's specular response.
  // Central differences avoid a diagonal lighting seam through each quad.
  const {position:pts,normal:normals}=g.attributes;
  const across=new THREE.Vector3(),along=new THREE.Vector3(),tmp=new THREE.Vector3();
  const closed=trackIndex!==DOWNTOWN_IDX;
  for(let i=0;i<=segs;i++){
    const prev=i?i-1:closed?segs-1:0,next=i<segs?i+1:closed?1:segs;
    across.fromBufferAttribute(pts,2*i+1).sub(tmp.fromBufferAttribute(pts,2*i));
    for(let side=0;side<2;side++){
      along.fromBufferAttribute(pts,2*next+side).sub(tmp.fromBufferAttribute(pts,2*prev+side));
      along.cross(across).normalize();
      if(along.y<0)along.negate();
      if(along.y>.65)normals.setXYZ(2*i+side,along.x,along.y,along.z);
    }
  }
  g.userData.road=true;
  /* Crown-to-edge shading: the middle of the road sits brighter than the gutters,
     which is what gives the surface depth on a low camera. */
  try {
    const pos = g.attributes.position, segsN = Math.floor(pos.count / 2);
    const col = new Float32Array(pos.count * 3);
    for (let v = 0; v < pos.count; v++) {
      const i2 = Math.floor(v / 2);
      const dseg = (i2 / Math.max(1, segsN - 1)) * SPAN();
      const c0 = path(dseg, 0);
      const lat = Math.hypot(pos.getX(v) - c0.x, pos.getZ(v) - c0.z);
      const t = Math.min(1, lat / Math.max(1, width));
      const shade = 1.0 - t * 0.34;
      col[v * 3] = shade; col[v * 3 + 1] = shade; col[v * 3 + 2] = shade;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  } catch (err) {}
  const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,map:texture,vertexColors:true,bumpMap:tarmacGrain(),bumpScale:.026,side:THREE.DoubleSide,roughness:(TRACKS[trackIndex].gloss?.roughness ?? (TRACKS[trackIndex].harbor ? .38 : (texture ? ((TRACKS[trackIndex].theme === 'moon' || TRACKS[trackIndex].theme === 'desert') ? .8 : .56) : .88))),metalness:(TRACKS[trackIndex].gloss?.metalness ?? (TRACKS[trackIndex].harbor ? .22 : (texture ? .07 : .03)))}));
  if (texture && texture.userData && texture.userData.p3Road) {
    const rm = p3RoadRoughness();
    rm.wrapS = texture.wrapS; rm.wrapT = texture.wrapT; rm.repeat.copy(texture.repeat); rm.offset.copy(texture.offset);
    mesh.material.roughnessMap = rm;
    mesh.material.needsUpdate = true;
    P3.disposables.push(rm);
  }
  /* The terrain seat pass skips objects flagged on the MESH; flagging the
     geometry alone let the road itself be lifted by the hill, which is why the
     street vanished from under the kart on the descent. */
  mesh.userData.road = true;
  mesh.position.y=y;scene.add(mesh);return mesh;
}

/* A narrow ribbon offset from the centre line: kerbs, lane paint, gutter strips.
   Built from the same path as the road, so it banks and climbs with it. */
function offsetRibbon(lane, halfWidth, color, y, texture, repeats) {
  const pathOff = (d, side) => path(d, lane + side * halfWidth);
  const g = roadGeometry(pathOff, 1, SPAN(), Math.round(220 * (LOW ? .5 : 1)), repeats || 1,
    (d) => hillY(d), (d) => bankAt(d));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
    color, map: texture || null, side: THREE.DoubleSide,
    roughness: .82, metalness: .05
  }));
  mesh.position.y = y;
  scene.add(mesh);
  return mesh;
}
/* Kerb: alternating blocks painted into a strip, so it reads as a kerb from above
   at speed instead of a plain line. */
function kerbTexture() {
  return canvasTexture(64, 64, (c, w, h) => {
    c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d8443c'; c.fillRect(0, 0, w, h / 2);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, h / 2 - 2, w, 2);
  });
}
function laneTexture() {
  const t = canvasTexture(16, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#f6f1dc'; c.fillRect(0, 0, w, h * .55);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* Fine tarmac grain: speckle, not pattern. Used as a bump map so the road catches
   the light unevenly and reads as a surface rather than a flat plate. */
let tarmacGrainTex = null;
function tarmacGrain() {
  if (tarmacGrainTex) return tarmacGrainTex;
  tarmacGrainTex = canvasTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const g = 96 + Math.floor(Math.random() * 64);
      c.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')';
      c.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
  });
  tarmacGrainTex.wrapS = tarmacGrainTex.wrapT = THREE.RepeatWrapping;
  // The bump sampler uses the ribbon UVs (two widths, 26 repeats per lap).
  // Keep stone relief visible at chase-camera distance without subpixel noise.
  tarmacGrainTex.colorSpace = THREE.NoColorSpace;
  tarmacGrainTex.repeat.set(2.2, 9.9);
  return tarmacGrainTex;
}

function asphaltTexture(base) {
  return canvasTexture(512, 512, (c, w, h) => {
    c.fillStyle = base || '#4f6b70';
    c.fillRect(0, 0, w, h);
    for(const x of [125,158,349,382]){
      c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x,190,x+56,350,x,512);
      c.strokeStyle='rgba(9,10,23,.094)';c.lineWidth=8;c.stroke();
    }
    // Lay the grain along travel, with a continuous seam around each lap.
    let seed=7143+trackIndex*123;
    const rand=()=>(seed=seed*16807%2147483647)/2147483647;
    for(let j=0;j<450;j++){
      const x=w*rand(),y=h*rand(),len=8+rand()*105;
      c.fillStyle=j%4?'rgba(6,16,34,.044)':'rgba(214,231,250,.035)';
      const width=.5+rand()*3;
      c.fillRect(x,y,width,len);
      if(y+len>h)c.fillRect(x,y-h,width,len);
    }
    for(const x of [41,471]){
      c.strokeStyle='rgba(8,14,24,.23)';c.lineWidth=1.5;
      c.beginPath();c.moveTo(x,0);
      for(let y=16;y<h;y+=16)c.lineTo(x+rand()*2,y);
      c.lineTo(x,h);c.stroke();
    }
    // Seamless, deterministic aggregate. The long axis covers 46 track units.
    const stone = c.getImageData(0,0,w,h), pixels=stone.data;
    const coarse=[4,8,9,13].includes(trackIndex);
    const fine=[2,5,10,11,12,16].includes(trackIndex);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const j=(y*w+x)*4;
      const grit=(rand()+rand()-1)*(coarse?36:fine?13:22);
      const grain=grit+(rand()>.987?24:0);
      for(let k=0;k<3;k++)pixels[j+k]+=grain;
    }
    c.putImageData(stone,0,0);
    p3AsphaltDetail(c, w, h);
    // UVs run longitudinally along V. Break up the tyre wear with aggregate.
    for (const u of [.28, .72]) {
      const x = w*u;
      const rubber = c.createLinearGradient(x-37,0,x+37,0);
      rubber.addColorStop(0,'rgba(14,20,30,0)');
      rubber.addColorStop(.48,'rgba(14,20,30,.23)');
      rubber.addColorStop(1,'rgba(14,20,30,0)');
      c.fillStyle = rubber;
      c.fillRect(x-37,0,74,h);
    }
    // Fine fissures or expansion joints on constructed surfaces.
    const plates=[10,16].includes(trackIndex);
    for(let k=0;k<5;k++){
      let y=48+96*k;
      c.beginPath();c.moveTo(0,y);
      for(let x=0;x<=512;x+=8){
        if(!plates)y+=(rand()-.5)*10;
        c.lineTo(x,y);
        if(!plates&&x>65+rand()*160)break;
      }
      c.lineWidth=plates?2:1;c.strokeStyle='rgba(4,9,18,.32)';c.stroke();
      c.save();c.translate(0,1.4);c.lineWidth=.8;c.strokeStyle='rgba(205,233,255,.18)';c.stroke();c.restore();
    }
    for(let j=1;j<=420;j++){
      c.fillStyle = j%3 ? 'rgba(10,16,27,.14)' : 'rgba(236,239,243,.09)';
      c.fillRect((j*101+j*j*7)%w,(j*79+j*j*13)%h,1+j%3,2+j%9);
    }
  });
}

function facadeTexture(night=false) {
  return canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = night ? '#394a68' : '#d9d6cb';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      c.fillStyle = `rgba(0,0,0,${.02 + (i % 7) * .006})`;
      c.fillRect((i * 41) % w, (i * 71) % h, 6, 4);
    }
    for (let x = 0; x < 6; x++) {
      for (let y = 0; y < 8; y++) {
        const lit = (x * 5 + y * 7) % (night ? 3 : 6) === 0;
        const px = 10 + x * 40, py = 10 + y * 30;
        c.fillStyle = '#2c4c55';
        c.fillRect(px - 2, py - 2, 34, 24);
        c.fillStyle = lit ? (night ? ['#7eefff','#fbaed0','#ffe6b8'][(x+y)%3] : '#ffe6b8') : (night ? '#18283d' : '#3d6a74');
        c.fillRect(px, py, 30, 20);
        c.fillStyle = 'rgba(255,255,255,.22)';
        c.fillRect(px, py, 30, 3);
      }
    }
  });
}

function gateTexture(index, accent) {
  return canvasTexture(256, 192, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(.35, accent + '66');
    g.addColorStop(.62, accent + '33');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.4)';
    c.lineWidth = 2;
    for (let y = 10; y < h; y += 14) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.fillRect(0, 6, w, 2);
  });
}

function leafTexture(color) {
  return canvasTexture(64, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = color || '#eafff2';
    c.beginPath();
    c.moveTo(32, 6);
    c.bezierCurveTo(54, 20, 54, 42, 32, 58);
    c.bezierCurveTo(10, 42, 10, 20, 32, 6);
    c.fill();
    c.strokeStyle = '#0d2c2a';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(32, 13);
    c.lineTo(32, 51);
    c.stroke();
  });
}

function softShadowTexture() {
  return canvasTexture(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(6,22,20,.85)');
    g.addColorStop(.45, 'rgba(6,22,20,.45)');
    g.addColorStop(.8, 'rgba(6,22,20,.12)');
    g.addColorStop(1, 'rgba(6,22,20,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

function glowSprite(hex, size) {
  const col = new THREE.Color(hex);
  const r = Math.round(col.r * 255), g = Math.round(col.g * 255), b = Math.round(col.b * 255);
  const tex = canvasTexture(64, 64, (c, w, h) => {
    const grd = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, `rgba(${r},${g},${b},.95)`);
    grd.addColorStop(.45, `rgba(${r},${g},${b},.35)`);
    grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = grd;
    c.fillRect(0, 0, w, h);
  });
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  spr.scale.set(size || 2, size || 2, 1);
  return spr;
}

function makeShotMesh(kind) {
  const group = new THREE.Group();
  if (kind === 'shell' || kind === 'green') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(.58, 16, 12), new THREE.MeshStandardMaterial({color: kind === 'green' ? '#26b845' : '#e2372b', emissive: kind === 'green' ? '#5cff7a' : '#ff5a3c', emissiveIntensity: .3, roughness: .32, metalness: .18}));
    body.scale.set(1, .78, 1);
    group.add(body);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.52, .09, 6, 20), new THREE.MeshStandardMaterial({color: '#ffe9cf', roughness: .5}));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -.14;
    group.add(rim);
    for (let i = 0; i < 3; i++) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshStandardMaterial({color: '#ffd9b0', emissive: '#ffb27a', emissiveIntensity: .3}));
      const a = i / 3 * Math.PI * 2;
      stud.position.set(Math.cos(a) * .42, .12, Math.sin(a) * .42);
      group.add(stud);
    }
    const leaf = new THREE.Mesh(new THREE.CircleGeometry(.17, 12), new THREE.MeshBasicMaterial({color: '#f4ffe9', side: THREE.DoubleSide}));
    leaf.position.set(0, .4, 0);
    leaf.rotation.x = -Math.PI / 2;
    group.add(leaf);
    group.add(glowSprite('#ff5a46', 1.8));
  } else if (kind === 'banana') {
    const peel = new THREE.Mesh(new THREE.TorusGeometry(.42, .13, 8, 18, Math.PI * 1.15), new THREE.MeshStandardMaterial({color: '#ffd45e', emissive: '#ffb63d', emissiveIntensity: .25, roughness: .55}));
    peel.rotation.x = Math.PI / 2;
    peel.rotation.z = .4;
    group.add(peel);
    for (let i = 0; i < 3; i++) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(.1, .42, 6), new THREE.MeshStandardMaterial({color: '#e8b53c'}));
      const a = .4 + i * 1.1;
      tip.position.set(Math.cos(a) * .42, .06, Math.sin(a) * .42);
      tip.rotation.z = Math.PI / 2;
      tip.rotation.y = -a;
      group.add(tip);
    }
    group.add(glowSprite('#ffd25a', 1.5));
  } else {
    const can = new THREE.Mesh(new THREE.CapsuleGeometry(.34, .8, 8, 12), new THREE.MeshStandardMaterial({color: '#5be86f', emissive: '#7bff92', emissiveIntensity: .55, roughness: .3, metalness: .25}));
    group.add(can);
    const band = new THREE.Mesh(new THREE.TorusGeometry(.36, .07, 6, 16), new THREE.MeshStandardMaterial({color: '#eaffd0', emissive: '#bdffb0', emissiveIntensity: .4}));
    band.rotation.x = Math.PI / 2;
    group.add(band);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(.14, .18, .18, 8), new THREE.MeshStandardMaterial({color: '#233a2c', metalness: .5, roughness: .4}));
    top.position.y = .68;
    group.add(top);
    group.add(glowSprite('#78ff8c', 1.7));
  }
  /* Shots are read at 70 mph from a chase camera, so each one carries a flat
     halo on the tarmac and is drawn a little larger than life. Without it a
     banana was a speck the player only noticed after they hit it. */
  group.scale.setScalar(1.45);
  const haloColor = kind === 'shell' ? '#ff6a4a' : kind === 'banana' ? '#ffd25a' : '#6bff8f';
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(.8, 1.15, 22),
    new THREE.MeshBasicMaterial({color: haloColor, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false})
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -.52;
  group.add(halo);
  group.userData.halo = halo;
  return group;
}

function chevronTexture() {
  return canvasTexture(128, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      c.strokeStyle = pass ? '#e9fdff' : '#3fe9ff';
      c.lineWidth = pass ? 5 : 15;
      c.shadowColor = pass ? 'rgba(0,0,0,0)' : 'rgba(0,225,255,.95)';
      c.shadowBlur = pass ? 0 : 12;
      for (let i = 0; i < 3; i++) {
        const y = 40 + i * 62;
        c.beginPath();
        c.moveTo(24, y);
        c.lineTo(w / 2, y + 34);
        c.lineTo(w - 24, y);
        c.stroke();
      }
    }
  });
}

function checkeredTexture() {
  /* Fewer, larger checks: the old 16px grid turned into shimmering noise once
     the banner was more than a few car lengths away. */
  return canvasTexture(192, 48, (c, w, h) => {
    const s = 24;
    for (let x = 0; x < w / s; x++) for (let y = 0; y < h / s; y++) {
      c.fillStyle = (x + y) % 2 ? '#0b1a1a' : '#f6f3e2';
      c.fillRect(x * s, y * s, s, s);
    }
  });
}

/* Speed-pad paint: chevrons pointing the way you drive, bright enough to read
   from the chase camera through additive blending. */
function padTexture() {
  /* Four chevrons on a 64px period, each drawn at -1/0/+1 periods of the canvas
     height, so scrolling the texture wraps with no seam. Cyan with a soft glow
     and a white-hot core; the pad material is additive and not tone-mapped. */
  const t = canvasTexture(128, 256, (c, w, h) => {
    c.fillStyle = '#000000';
    c.fillRect(0, 0, w, h);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      c.strokeStyle = pass ? '#eafcff' : '#22d8ff';
      c.lineWidth = pass ? 6 : 17;
      c.shadowColor = pass ? 'rgba(0,0,0,0)' : 'rgba(0,230,255,1)';
      c.shadowBlur = pass ? 0 : 14;
      for (let i = 0; i < 4; i++) for (let wrap = -1; wrap <= 1; wrap++) {
        const y = 232 - i * 64 + wrap * 256;
        c.beginPath();
        c.moveTo(26, y - 38);
        c.lineTo(64, y);
        c.lineTo(102, y - 38);
        c.stroke();
      }
    }
  });
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* Start/finish paint: 20 checks across the road by 3 along it, drawn once for
   the single quad that carries it. Sized so one check is about a metre on the
   tarmac, which is the density the box grid used to approximate. */
function startLineTexture() {
  return canvasTexture(640, 96, (c, w, h) => {
    const s = 32;
    for (let x = 0; x < w / s; x++) for (let y = 0; y < h / s; y++) {
      c.fillStyle = (x + y) % 2 ? '#0b1a1a' : '#f6f3e2';
      c.fillRect(x * s, y * s, s, s);
    }
  });
}

function gateHoloTexture(accent) {
  return canvasTexture(256, 320, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let x = 0; x < w; x += 24) {
      c.fillStyle = x % 48 === 0 ? accent + '40' : 'rgba(255,255,255,.05)';
      c.fillRect(x, 0, 12, h);
    }
    const g = c.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, accent + 'cc');
    g.addColorStop(.5, accent + '26');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.55)';
    c.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const y = 236 - i * 48;
      c.beginPath();
      c.moveTo(w / 2 - 58, y);
      c.lineTo(w / 2, y - 34);
      c.lineTo(w / 2 + 58, y);
      c.stroke();
    }
  });
}

function gateNumberTexture(index, accent) {
  return canvasTexture(128, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(6,22,24,.94)';
    c.beginPath();
    c.arc(w / 2, h / 2, 58, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = accent;
    c.lineWidth = 7;
    c.stroke();
    c.fillStyle = '#f2fff6';
    c.font = 'bold 68px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('0' + (index + 1), w / 2, h / 2 + 4);
  });
}

function arrowBoardTexture(dir, accent) {
  return canvasTexture(256, 128, (c, w, h) => {
    c.fillStyle = '#0a1e1f';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = accent;
    c.lineWidth = 6;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#f4fff6';
    for (let i = 0; i < 3; i++) {
      const x = 46 + i * 64;
      c.beginPath();
      if (dir > 0) {
        c.moveTo(x - 18, 32);
        c.lineTo(x + 14, h / 2);
        c.lineTo(x - 18, h - 32);
      } else {
        c.moveTo(x + 18, 32);
        c.lineTo(x - 14, h / 2);
        c.lineTo(x + 18, h - 32);
      }
      c.closePath();
      c.fill();
    }
  });
}

function gateSignTexture(text, accent) {
  return canvasTexture(768, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0a2320');
    g.addColorStop(.5, '#0f302c');
    g.addColorStop(1, '#081c1b');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = accent;
    c.lineWidth = 6;
    c.strokeRect(5, 5, w - 10, h - 10);
    c.fillStyle = accent;
    for(const flip of [-1,1]){
      c.save();c.translate(flip<0?100:w-100,0);c.scale(flip,1);
      for(const x of [0,29,58]){c.beginPath();c.moveTo(x,23);c.lineTo(x+17,23);c.lineTo(x+2,105);c.lineTo(x-15,105);c.closePath();c.fill()}
      c.restore();
    }
    c.fillStyle = '#f4fff8';
    c.font = 'italic 900 66px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 + 4, 502);
  });
}

// A delivery checkpoint reads as one lit gantry across the road: two pylons, a
// bright drive-through portal over the scoring lane, a floor lane that leads the
// player in, and three lap pips that fill each time the same gate is cleared.
function checkpointGate(index, d, lane, accent) {
  const p = path(d, 0);
  const group = new THREE.Group();
  group.position.set(p.x, 0, p.z);
  group.rotation.y = p.yaw;
  const lx = -lane;
  const shell = mat('#142439', {roughness: .42, metalness: .38});
  const trim = new THREE.MeshStandardMaterial({color: '#eafff6', emissive: accent, emissiveIntensity: 1.3, roughness: .3, metalness: .2});
  const accentPanel = new THREE.MeshBasicMaterial({color: accent, transparent: true, opacity: .9});
  const pips = [];

  for (const side of [-1, 1]) {
    const px = side * 11.9;
    const legShadow = contactShadow(3, 3, 0.4);
    legShadow.position.set(px, 0, 0);
    group.add(legShadow);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.4, .7, 2.4), mat('#123a36', {roughness: .6, metalness: .3}));
    plinth.position.set(px, .35, 0);
    group.add(plinth);
    const column = new THREE.Mesh(new THREE.BoxGeometry(1.2, 7.2, 1.2), shell);
    column.position.set(px, 4.3, 0);
    group.add(column);
    const facePanel = new THREE.Mesh(new THREE.PlaneGeometry(.78, 5.6), accentPanel);
    facePanel.position.set(px - side * .1, 4.5, -.62);
    facePanel.rotation.y = Math.PI;
    group.add(facePanel);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(.2, 7.0, .2), trim);
    strip.position.set(px + side * .68, 4.3, 0);
    group.add(strip);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.8, .5, 1.8), trim);
    cap.position.set(px, 8.15, 0);
    group.add(cap);
    const halo = glowSprite(accent, 6.2);
    halo.position.set(px, 8.2, 0);
    group.add(halo);
    const mount = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.62, .1), mat('#082220', {roughness: .8, transparent: true, opacity: .56}));
    mount.position.set(px, 5.5, -.62);
    group.add(mount);
    const totem = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), new THREE.MeshBasicMaterial({map: gateNumberTexture(index, accent), transparent: true, side: THREE.DoubleSide}));
    totem.position.set(px, 5.5, -.69);
    totem.rotation.y = Math.PI;
    group.add(totem);
  }

  const beam = new THREE.Mesh(new THREE.BoxGeometry(25.6, .95, .95), shell);
  beam.position.set(0, 9.0, 0);
  group.add(beam);
  const underglow = new THREE.Mesh(new THREE.BoxGeometry(25.6, .16, .96), trim);
  underglow.position.set(0, 8.46, 0);
  group.add(underglow);
  for (const dir of [1, -1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 2.45), new THREE.MeshBasicMaterial({map: gateSignTexture('CHECKPOINT 0' + (index + 1), accent), side: THREE.DoubleSide}));
    face.position.set(0, 9.0, dir * .62);
    face.rotation.y = dir > 0 ? 0 : Math.PI;
    group.add(face);
  }

  const portalTop = new THREE.Mesh(new THREE.BoxGeometry(7.6, .34, .34), trim);
  portalTop.position.set(lx, 5.55, 0);
  group.add(portalTop);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(.34, 5.4, .34), trim);
    post.position.set(lx + side * 3.6, 2.8, 0);
    group.add(post);
    const spark = glowSprite(accent, 2.4);
    spark.position.set(lx + side * 3.6, 5.55, 0);
    group.add(spark);
    const pillar = glowSprite(accent, 4.4);
    pillar.scale.set(2.2, 5.4, 1);
    pillar.position.set(lx + side * 3.55, 2.9, .05);
    group.add(pillar);
  }
  const threshold = new THREE.Mesh(new THREE.BoxGeometry(7.4, .14, .7), trim);
  threshold.position.set(lx, .17, 0);
  group.add(threshold);

  const holo = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 5.2), new THREE.MeshBasicMaterial({map: gateHoloTexture(accent), transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending}));
  holo.position.set(lx, 2.8, 0);
  group.add(holo);

  const pad = new THREE.Mesh(new THREE.PlaneGeometry(6.9, 30), new THREE.MeshBasicMaterial({map: chevronTexture(), transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending}));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(lx, .17, -16.5);
  group.add(pad);

  for (const side of [-1, 1]) {
    const guide = new THREE.Mesh(new THREE.PlaneGeometry(.38, 32), new THREE.MeshBasicMaterial({color: accent, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending}));
    guide.rotation.x = -Math.PI / 2;
    guide.position.set(lx + side * 3.45, .16, -17);
    group.add(guide);
  }
  const pool = glowSprite(accent, 9);
  pool.scale.set(8, 8, 1);
  pool.position.set(lx, .4, -1);
  group.add(pool);

  for (let k = 0; k < 3; k++) {
    const pipMat = new THREE.MeshStandardMaterial({color: '#15332f', emissive: accent, emissiveIntensity: .08, roughness: .5});
    const pip = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), pipMat);
    pip.position.set(lx - 1.2 + k * 1.2, 6.02, 0);
    group.add(pip);
    pips.push(pipMat);
  }

  scene.add(group);
  return {group, trim, pips, holo, accent, index, gateDist: d, flash: 0};
}

/* The island is an ellipse (z squashed), so anything placed far off the
   racing line can end up hanging over the sea. Pull it back inside. */
const clampIsle = p => {
  const k = (p.x / 220) ** 2 + (p.z / 172) ** 2;
  if (k > .9) {
    const s = Math.sqrt(.9 / k);
    p.x *= s;
    p.z *= s;
  }
  return p;
};

/* ------------------------------------------------------ coast landmarks */
function buildFerrisWheel() {
  const g = new THREE.Group();
  const wheel = new THREE.Group();
  const R = 16.5;
  const steel = mat('#f7ead0', {roughness: .38, metalness: .35});
  const hot = new THREE.MeshStandardMaterial({color: '#ff6b6b', emissive: '#ff3b2f', emissiveIntensity: .7, roughness: .4});
  const cool = new THREE.MeshStandardMaterial({color: '#6fe6ff', emissive: '#3fc8ff', emissiveIntensity: .7, roughness: .4});
  const gold = new THREE.MeshStandardMaterial({color: '#ffd447', emissive: '#ffb01f', emissiveIntensity: .65, roughness: .4});

  for (const z of [-.7, .7]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, .36, 8, 56), steel);
    rim.position.z = z;
    wheel.add(rim);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(R * .72, .18, 6, 48), steel);
    inner.position.z = z;
    wheel.add(inner);
  }
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, R, 6), steel);
    spoke.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0);
    spoke.rotation.z = a - Math.PI / 2;
    wheel.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.2, 20), steel);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    const cabinMat = [hot, cool, gold][i % 3];
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.1, 2.1), cabinMat);
    cabin.position.set(Math.cos(a) * (R + 1.4), Math.sin(a) * (R + 1.4), 0);
    wheel.add(cabin);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.8, .8, 4), gold);
    roof.position.set(Math.cos(a) * (R + 1.4), Math.sin(a) * (R + 2.8), 0);
    roof.rotation.y = Math.PI / 4;
    wheel.add(roof);
  }
  g.add(wheel);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.65, .95, R * 1.55, 8), steel);
    leg.position.set(s * 5.4, -R * .62, 0);
    leg.rotation.z = s * .33;
    g.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 3.4), mat('#7a6a55', {roughness: .8}));
    foot.position.set(s * 8.6, -R * 1.04, 0);
    g.add(foot);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(23, .8, 10), mat('#8a7660', {roughness: .85}));
  base.position.y = -R * 1.05;
  g.add(base);
  scene.add(g);
  return {group: g, wheel};
}

function buildBlimp() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({color: '#8fd34e', emissive: '#4f9c2c', emissiveIntensity: .25, roughness: .5, metalness: .15});
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), bodyMat);
  body.scale.set(25, 8.5, 8.5);
  g.add(body);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(5.2, 7.2, .5), bodyMat);
    fin.position.set(-20, s * 4.4, 0);
    fin.rotation.z = s * .42;
    g.add(fin);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(4.4, .5, 7.2), bodyMat);
    tail.position.set(-20, 0, s * 3.4);
    tail.rotation.x = s * .38;
    g.add(tail);
  }
  const gondola = new THREE.Mesh(new THREE.BoxGeometry(9, 2.6, 3.2), mat('#20352a', {roughness: .5, metalness: .3}));
  gondola.position.y = -8.6;
  g.add(gondola);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(19, 5.2), signMat('STREET DEALER', '#0f2a1e', '#d8ff4a'));
  banner.position.set(0, .4, 8.52);
  g.add(banner);
  const banner2 = banner.clone();
  banner2.position.z = -8.52;
  banner2.rotation.y = Math.PI;
  g.add(banner2);
  scene.add(g);
  return g;
}

function buildStartGantry() {
  const p = path(3, 0);
  const g = new THREE.Group();
  g.position.set(p.x, 0, p.z);
  g.rotation.y = p.yaw;
  const steel = mat('#d9d2bd', {roughness: .45, metalness: .45});
  const dark = mat('#1b2a21', {roughness: .55, metalness: .25});
  const green = new THREE.MeshStandardMaterial({color: '#c5fa4b', emissive: '#8fe02f', emissiveIntensity: .8, roughness: .35});
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.35, 10.4, 1.35), steel);
    pylon.position.set(side * 12.6, 5.2, 0);
    g.add(pylon);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(2.5, .8, 2.5), dark);
    foot.position.set(side * 12.6, .4, 0);
    g.add(foot);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.8, .22, 1.5), green);
    lamp.position.set(side * 12.6, 10.5, 0);
    g.add(lamp);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(27.2, 2.6, 1.7), dark);
  beam.position.set(0, 9.4, 0);
  g.add(beam);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(27.2, .22, 1.85), green);
  trim.position.set(0, 8.18, 0);
  g.add(trim);
  for (const dir of [1, -1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(24, 2.3), signMat('STREET DEALER  ✳  DELIVERY GP', '#12301f', '#d8ff4a'));
    face.position.set(0, 9.4, dir * .9);
    face.rotation.y = dir > 0 ? 0 : Math.PI;
    g.add(face);
  }
  const checker = new THREE.Mesh(new THREE.BoxGeometry(24, 1.15, .16), [
    new THREE.MeshBasicMaterial({color: '#0b1a1a'}),
    new THREE.MeshBasicMaterial({color: '#0b1a1a'}),
    new THREE.MeshBasicMaterial({color: '#0b1a1a'}),
    new THREE.MeshBasicMaterial({color: '#0b1a1a'}),
    new THREE.MeshBasicMaterial({map: checkeredTexture()}),
    new THREE.MeshBasicMaterial({map: checkeredTexture()}),
  ]);
  checker.position.set(0, 7.55, 0);
  g.add(checker);
  scene.add(g);
  return g;
}


/* --------------------------------------------------------- trackside detail */
/* Signature sections: each circuit gets one stretch that plays differently.
   One instanced batch per prop type keeps the cost at a few draw calls. */
const signs = [];
function addTrackZones() {
  signs.length = 0;
  const zones = TRACK_ZONES[trackIndex] || [];
  for (const z of zones) {
    const len = z.to - z.from;
    const segs = Math.max(4, Math.round(len / 16));
    const strip = [];
    for (let i = 0; i < segs; i++) {
      const p = path(z.from + (i + .5) * len / segs, 0);
      strip.push({x: p.x, y: .065, z: p.z, sx: 18.2, sy: 1, sz: (len / segs) * .96, rot: p.yaw});
    }

    if (z.kind === 'ice') {
      batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({color: '#c8ecff', transparent: true, opacity: .5, roughness: .06, metalness: .15}), strip.map(i => ({...i, rx: -Math.PI / 2})));
      const crystals = [];
      for (let i = 0; i < 10; i++) {
        const p = path(z.from + i * len / 10, i % 2 ? 9.4 : -9.4);
        crystals.push({x: p.x, y: .55, z: p.z, sx: .8, sy: 1.1, sz: .8, rot: p.yaw, color: '#e8f8ff'});
      }
      batch(new THREE.ConeGeometry(1, 1, 5), mat('#ffffff', {emissive: '#cdeeff', emissiveIntensity: .25}), crystals);
      signs.push({at: z.from + 8, label: 'ICE', tint: '#bfe8ff'});
    } else if (z.kind === 'boost') {
      const chev = strip.map(i => ({...i, rx: -Math.PI / 2, sx: 12.0}));
      batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: chevronTexture(), transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}), chev);
      const rails = [];
      for (let i = 0; i < segs * 2; i++) {
        const p = path(z.from + (i / (segs * 2)) * len, i % 2 ? 9.2 : -9.2);
        rails.push({x: p.x, y: .5, z: p.z, sx: .26, sy: 1, sz: 2.2, rot: p.yaw, color: '#b6ff3d'});
      }
      batch(new THREE.BoxGeometry(1, 1, 1), mat('#b6ff3d', {emissive: '#8fe02f', emissiveIntensity: .8}), rails);
      signs.push({at: z.from + 8, label: 'BOOST', tint: '#b6ff3d'});
    } else if (z.kind === 'alley') {
      /* The alley used to be built out of solid slabs along both sides. From the
         chase camera those slabs filled the screen and read as a wall dumped on
         the track, on every circuit that has an alley. The narrow lane limit
         alone makes the section, so the geometry is gone. */
      signs.push({at: z.from + 8, label: 'ALLEY', tint: '#ff5aa8'});
    } else if (z.kind === 'chicane') {
      /* Same story as the alley: the chicane is the weave, not a corridor of
         slabs. */
      signs.push({at: z.from + 8, label: 'CHICANE', tint: '#ffd166'});
    } else if (z.kind === 'wind') {
      const streaks = [];
      for (let i = 0; i < 14; i++) {
        const p = path(z.from + (i / 14) * len, i % 2 ? 8.6 : -8.6);
        streaks.push({x: p.x, y: 1.1 + (i % 3) * .55, z: p.z, sx: 2.4, sy: .1, sz: 7.4, rot: p.yaw, color: '#ffe6c2'});
      }
      batch(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({color: '#ffe6c2', transparent: true, opacity: .32, depthWrite: false}), streaks);
      const socks = [];
      for (let i = 0; i < 3; i++) {
        const p = path(z.from + i * len / 3, i % 2 ? 12 : -12);
        socks.push({x: p.x, y: 4.2, z: p.z, sx: .85, sy: .55, sz: 2.6, rot: p.yaw + .55, color: '#ff9f43'});
      }
      batch(new THREE.ConeGeometry(1, 1, 6), mat('#ff9f43', {emissive: '#ff7a1e', emissiveIntensity: .3}), socks);
      signs.push({at: z.from + 8, label: 'CROSSWIND', tint: '#ffd7a0'});
    } else if (z.kind === 'lunar') {
      /* Regolith sheet over the rock, with boulders hanging at odd heights and
         a LOW GRAVITY board at the mouth. */
      batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({color: '#c9cfe0', transparent: true, opacity: .5, roughness: 1}), strip.map(i => ({...i, rx: -Math.PI / 2})));
      const rocks = [];
      for (let i = 0; i < 12; i++) {
        const p = path(z.from + (i + .5) * len / 12, i % 2 ? 10.6 : -10.6);
        const size = .6 + (i % 4) * .35;
        rocks.push({x: p.x, y: 1.2 + (i % 3) * 1.8, z: p.z, sx: size, sy: size * .8, sz: size, rot: p.yaw + i, color: '#b9c0d4'});
      }
      batch(new THREE.BoxGeometry(1, 1, 1), mat('#b9c0d4', {roughness: .95}), rocks);
      signs.push({at: z.from + 8, label: 'LOW GRAVITY', tint: '#cfd8ff'});
    } else if (z.kind === 'mud') {
      batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({color: '#4a3628', transparent: true, opacity: .85, roughness: 1}), strip.map(i => ({...i, rx: -Math.PI / 2})));
      signs.push({at: z.from + 8, label: 'MUD', tint: '#a9855f'});
    }
  }

  /* roadside marker boards at the mouth of each section */
  const boards = signs.map(s2 => {
    const p = path(s2.at, 11.6);
    return {x: p.x, y: 1.7, z: p.z, sx: 2.4, sy: 1.2, sz: .16, rot: p.yaw, color: s2.tint};
  });
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff', {emissive: '#ffffff', emissiveIntensity: .15}), boards);
  world.zoneSigns = signs;
}

function addTrackDetail(T, flags) {
  const flagsArr = [], posts = [];

  if(T.key!=='belmont'){
  /* Bunting over the start straight: posts either side, flags strung between. */
  for (let d = -26; d <= 86; d += 11) {
    for (const side of [-1, 1]) {
      const p = path(d, side * 13.6);
      posts.push({x: p.x, y: 1.55, z: p.z, sx: .13, sy: 3.1, sz: .13, rot: p.yaw, color: '#e9efe6'});
      for (let k = 1; k < 4; k++) {
        const q = path(d + k * 2.75, side * 13.6);
        flagsArr.push({x: q.x, y: 2.86 - k * .06, z: q.z, sx: .62, sy: .78, sz: .05, rot: q.yaw + Math.PI / 2, color: T.neon[(k + (side > 0 ? 1 : 0)) % T.neon.length]});
      }
    }
  }

  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), posts);
  batch(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({roughness: .8, metalness: .02, side: THREE.DoubleSide}), flagsArr);

  /* Desert: dust motes drifting across the road, and a few heat-haze bands that
     wobble over the tarmac. */
  if (flags.desert) {
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - .5) * 150;
      pos[i * 3 + 1] = Math.random() * 20;
      pos[i * 3 + 2] = (Math.random() - .5) * 150;
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(dg, new THREE.PointsMaterial({color: '#ffd9a8', size: .55, transparent: true, opacity: .45, depthWrite: false}));
    dust.frustumCulled = false;
    scene.add(dust);
    world.dust = {pts: dust, pos, count};

    const bands = [];
    for (let i = 0; i < 14; i++) {
      const p = path(i / 14 * LAP_LENGTH + 30, 0);
      bands.push({x: p.x, y: 1.2, z: p.z, sx: 27, sy: 5.4, sz: 1, rot: p.yaw});
    }
    const hazeTex = canvasTexture(64, 128, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,240,212,0)');
      g.addColorStop(.5, 'rgba(255,248,230,.55)');
      g.addColorStop(1, 'rgba(255,240,212,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    });
    const haze = batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: hazeTex, transparent: true, opacity: .32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false}), bands);
    if (haze) world.haze = {mesh: haze, baseY: 1.2};
  }

  /* Moonshot: regolith dust that hangs and rises. There is no air to settle it,
     so it drifts up and recycles instead of falling. */
  const lunarZone = (TRACK_ZONES[trackIndex] || []).find(z => z.kind === 'lunar');
  if (lunarZone) {
    const count = 240;
    const pos = new Float32Array(count * 3);
    const len = lunarZone.to - lunarZone.from;
    for (let i = 0; i < count; i++) {
      const p = path(lunarZone.from + (i / count) * len, ((i * 37) % 19 - 9));
      pos[i * 3] = p.x + (Math.random() - .5) * 6;
      pos[i * 3 + 1] = Math.random() * 6.5;
      pos[i * 3 + 2] = p.z + (Math.random() - .5) * 6;
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const motes = new THREE.Points(lg, new THREE.PointsMaterial({color: '#dfe4ff', size: .38, transparent: true, opacity: .5, depthWrite: false}));
    motes.frustumCulled = false;
    scene.add(motes);
    world.lunarDust = {pts: motes, pos, count};
  }

  /* Island: a small flock circling the coast. */
  if (flags.isle) {
    const gullTex = canvasTexture(128, 64, (c, w, h) => {
      c.strokeStyle = '#ffffff';
      c.lineWidth = 9;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(10, 46);
      c.quadraticCurveTo(38, 12, 64, 40);
      c.quadraticCurveTo(90, 12, 118, 46);
      c.stroke();
    });
    const flock = [];
    const hub = path(300, 62);
    for (let i = 0; i < 9; i++) flock.push({x: hub.x, y: 14, z: hub.z, sx: 3.2, sy: 1.6, sz: 1, cx: hub.x, cz: hub.z});
    const gulls = batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: gullTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false}), flock);
    if (gulls) world.gulls = {mesh: gulls, items: flock, t: 0};
  }

  }
  /* Skid marks: a fixed pool of dark quads laid down while the kart is sliding.
     Old marks are recycled rather than grown, so it stays one draw call. */
  const SKID_MAX = 220;
  const skidTex = canvasTexture(64,64,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#10132000');g.addColorStop(.18,'#121625');g.addColorStop(.82,'#121625');g.addColorStop(1,'#10132000');
    c.fillStyle=g;
    for(const x of [6,24,42])c.fillRect(x,0,15,h);
  });
  const skidMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:skidTex,transparent:true,depthWrite:false,opacity:.28}),SKID_MAX);
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const skidTint = new THREE.Color(1, 1, 1);
  for (let i = 0; i < SKID_MAX; i++) { skidMesh.setMatrixAt(i, hidden); skidMesh.setColorAt(i, skidTint); }
  if (skidMesh.instanceColor) skidMesh.instanceColor.needsUpdate = true;
  skidMesh.frustumCulled = false;
  skidMesh.instanceMatrix.needsUpdate = true;
  scene.add(skidMesh);
  world.skids = {mesh: skidMesh, cursor: 0, max: SKID_MAX, last: 0, tint: skidTint};

  /* Glowing wheel trails: a fixed, recycled pool of additive streaks laid off the
     rear tyres while drifting or boosting, tinted by what is driving the kart
     (drift tier, mini-turbo tier, nitro cyan, Overdrive gold). Each streak fades
     by darkening its own colour, so it stays one draw call and allocates nothing. */
  const TRAIL_MAX = 160;
  const trailTex = canvasTexture(32, 64, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(.5, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const trailMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: trailTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false}), TRAIL_MAX);
  const trailTint = new THREE.Color(0, 0, 0);
  for (let i = 0; i < TRAIL_MAX; i++) { trailMesh.setMatrixAt(i, hidden); trailMesh.setColorAt(i, trailTint); }
  if (trailMesh.instanceColor) trailMesh.instanceColor.needsUpdate = true;
  trailMesh.frustumCulled = false;
  trailMesh.renderOrder = 5;
  trailMesh.instanceMatrix.needsUpdate = true;
  scene.add(trailMesh);
  world.trails = {mesh: trailMesh, cursor: 0, max: TRAIL_MAX, last: 0, tint: trailTint, hidden,
    life: new Float32Array(TRAIL_MAX), base: new Float32Array(TRAIL_MAX * 3), maxLife: .42, live: false};

  /* Drift sparks: additive points kicked off the rear tyres while a slide is
     holding charge, one colour per tier. One draw call, a fixed pool, recycled —
     a slide costs a buffer upload and nothing else. */
  const SPARK_MAX = 96;
  const sparkTex = canvasTexture(32, 32, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(.35, 'rgba(255,255,255,.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const sparkPos = new Float32Array(SPARK_MAX * 3);
  const sparkCol = new Float32Array(SPARK_MAX * 3);
  const sparkVel = new Float32Array(SPARK_MAX * 3);
  const sparkLife = new Float32Array(SPARK_MAX);
  for (let i = 0; i < SPARK_MAX; i++) sparkPos[i * 3 + 1] = -999;
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparkPts = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    size: .46, map: sparkTex, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, vertexColors: true, sizeAttenuation: true, fog: false
  }));
  sparkPts.frustumCulled = false;
  sparkPts.visible = false;
  scene.add(sparkPts);
  world.sparks = {
    pts: sparkPts, pos: sparkPos, col: sparkCol, vel: sparkVel, life: sparkLife,
    cursor: 0, max: SPARK_MAX, last: 0, prevMini: 0
  };

  /* Snowfall: one Points cloud that follows the player, so it never runs out. */
  if (flags.snow) {
    const count = 700;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - .5) * 120;
      pos[i * 3 + 1] = Math.random() * 46;
      pos[i * 3 + 2] = (Math.random() - .5) * 120;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    /* Pass 2: soft round flakes (one shared sprite) with a faint golden tint. */
    const flake = canvasTexture(32, 32, (c, w, h) => {
      const rg = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      rg.addColorStop(0, 'rgba(255,255,255,1)');
      rg.addColorStop(.45, 'rgba(255,255,255,.7)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg;
      c.fillRect(0, 0, w, h);
    });
    const pts = new THREE.Points(g, new THREE.PointsMaterial({color: '#fff6e6', map: flake, size: .5, sizeAttenuation: true, transparent: true, opacity: .9, depthWrite: false}));
    pts.frustumCulled = false;
    scene.add(pts);
    world.snow = {pts, pos, count};
  }
}


/* ------------------------------------------------------------------ PASS 3
   Whole-game graphics pass (build 20261212e). Visual only: nothing here reads
   or writes physics, timing, AI or lap state. */
const P3 = {disposables: [], envRT: null, composer: null, renderPass: null, bloom: null, w: 0, h: 0, dpr: 0, roll: 0, clouds: null, last: 0, kartMats: new Set(), glossCache: new WeakMap()};

/* Fine aggregate grain plus a double pair of worn rubber tyre tracks along the
   racing line. Deterministic so every rebuild looks identical. */
const P3_TRACKS = [[.37, .045], [.445, .03], [.555, .03], [.63, .045]];
function p3AsphaltDetail(c, w, h) {
  let seed = 1337;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) {
    const v = rnd() < .5 ? 0 : 255;
    c.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (.035 + rnd() * .06).toFixed(3) + ')';
    c.fillRect(rnd() * w, rnd() * h, 1, 1);
  }
  for (const [cy, th] of P3_TRACKS) {
    const g = c.createLinearGradient((cy - th) * w, 0, (cy + th) * w, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(.5, 'rgba(8,8,10,.17)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect((cy - th) * w, 0, th * 2 * w, h);
  }
}
/* Matching roughness map: rough outer asphalt (1.0), smoother polished rubber
   on the tyre tracks (~0.75) so low sun and neon glint along the racing line. */
function p3RoadRoughness() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 256, 256);
  for (const [cy, th] of P3_TRACKS) {
    const g = x.createLinearGradient((cy - th) * 256, 0, (cy + th) * 256, 0);
    g.addColorStop(0, 'rgba(190,190,190,0)');
    g.addColorStop(.5, 'rgba(190,190,190,1)');
    g.addColorStop(1, 'rgba(190,190,190,0)');
    x.fillStyle = g;
    x.fillRect((cy - th) * 256, 0, th * 2 * 256, 256);
  }
  let seed = 4242;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    const v = 200 + Math.floor(rnd() * 55);
    x.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
    x.fillRect(rnd() * 256, rnd() * 256, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return crispTexture(t);
}

function p3DisposeWorld() {
  for (const t of P3.disposables) { try { t.dispose(); } catch (e) {} }
  P3.disposables = [];
  P3.clouds = null;
}

/* Track-tinted PMREM environment: faint sky reflections for every lit surface
   and full-strength reflections on kart paint. Old target disposed on switch. */
function p3SetEnvironment(T) {
  if (!renderer) return;
  const old = P3.envRT;
  try {
    P3.envRT = kartEnvMap(T, true);
    scene.environment = P3.envRT.texture;
    scene.environmentIntensity = T.night ? .14 : .2;
    for (const m of P3.kartMats) { m.envMap = P3.envRT.texture; m.needsUpdate = true; }
  } catch (e) { P3.envRT = old; return; }
  if (old && old !== P3.envRT) old.dispose();
}

function p3Tex(w, h, draw, data) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  return t;
}

/* Grounded contact shadow: a soft pill under the chassis plus four darker
   contact spots measured from the kart's own wheel nodes. */
let P3_PILL = null, P3_SPOT = null;
function p3KartShadow(kart, opacity) {
  if (!P3_PILL) P3_PILL = p3Tex(192, 192, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(1,3,12,.99)');
    g.addColorStop(.46, 'rgba(1,3,12,.92)');
    g.addColorStop(.69, 'rgba(4,7,18,.53)');
    g.addColorStop(.86, 'rgba(6,10,23,.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  if (!P3_SPOT) P3_SPOT = p3Tex(64, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(.45, 'rgba(0,0,0,.6)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  const mat = (map, op) => new THREE.MeshBasicMaterial({map, transparent: true, opacity: op, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
  const group = new THREE.Group();
  let cx = 0, cz = 0, w = 2.7, d = 1.8;
  const spots = [];
  try {
    kart.updateMatrixWorld(true);
    const ws = (kart.userData.wheels || []).map(wh => kart.worldToLocal((wh.roll || wh.steer).getWorldPosition(new THREE.Vector3())));
    if (ws.length >= 4 && ws.every(p => Number.isFinite(p.x) && Number.isFinite(p.z))) {
      const xs = ws.map(p => p.x), zs = ws.map(p => p.z);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
      if (maxX - minX > .3 && maxX - minX < 6 && maxZ - minZ > .3 && maxZ - minZ < 8) {
        cx = (minX + maxX) / 2; cz = (minZ + maxZ) / 2;
        w = (maxX - minX) + .8; d = (maxZ - minZ) + 1.1;
        for (const p of ws) spots.push([p.x, p.z]);
      }
    }
  } catch (e) {}
  const pill = new THREE.Mesh(new THREE.PlaneGeometry(w*1.36, d*1.31), mat(P3_PILL, opacity));
  pill.rotation.x = -Math.PI / 2;
  pill.position.set(cx, .025, cz);
  pill.renderOrder = 1;
  group.add(pill);
  const sGeo = new THREE.PlaneGeometry(.75, .95);
  const sMat = mat(P3_SPOT, Math.min(.7, opacity + .22));
  for (const [x, z] of spots) {
    const sp = new THREE.Mesh(sGeo, sMat);
    sp.rotation.x = -Math.PI / 2;
    sp.position.set(x, .028, z);
    sp.renderOrder = 2;
    group.add(sp);
  }
  return group;
}

/* Glossy clearcoat paint on kart bodywork; tyres, rims and drivers stay matte. */
function p3GlossKart(kart) {
  const env = P3.envRT ? P3.envRT.texture : null;
  const isMatte = o => { for (let n = o; n && n !== kart; n = n.parent) { if (/wheel|tyre|tire|rim|driver|head|hair|skin|flame|exhaust/i.test(n.name || '') || (n.userData && n.userData.isDriver)) return true; } return false; };
  kart.traverse(o => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.isMeshStandardMaterial) return;
    const m = o.material;
    if (m.transparent && m.opacity < .9) return;
    if (isMatte(o)) {
      if (!m.userData.p3Matte) { m.userData.p3Matte = true; m.envMapIntensity = .32; }
      return;
    }
    let pm = P3.glossCache.get(m);
    if (!pm) {
      if (m.userData.p3Gloss || m.isMeshPhysicalMaterial) { pm = m; }
      else {
        pm = new THREE.MeshPhysicalMaterial();
        THREE.MeshStandardMaterial.prototype.copy.call(pm, m);
        pm.defines = {STANDARD: '', PHYSICAL: ''};
        // Several GLBs share one texture across paint, trim and tyres.
        // Keep the highlight narrow in intensity so dark areas retain detail.
        pm.clearcoat = .48;
        pm.clearcoatRoughness = .245;
        pm.specularIntensity = .48;
        pm.envMapIntensity = .57;
        pm.userData = Object.assign({}, m.userData, {p3Gloss: true});
        if (env) pm.envMap = env;
        P3.kartMats.add(pm);
      }
      P3.glossCache.set(m, pm);
    }
    glossHighlights(pm);
    o.material = pm;
  });
}

/* Sky depth: drifting stylised cloud bands and a wide atmospheric halo around
   the sun / moon so every circuit feels open. */
function p3SkyExtras(T, sunPos, cool) {
  const night = !!T.night;
  const cloudTex = p3Tex(1024, 128, (c, w, h) => {
    let seed = 97 + String(T.sky[0] || '').length * 13 + (T.name ? T.name.length : 0);
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let band = 0; band < 3; band++) {
      const y = h * (.34 + band * .2);
      for (let i = 0; i < 26; i++) {
        const x = rnd() * w, rx = 30 + rnd() * 70, ry = 6 + rnd() * 9;
        const a = (night ? .22 : .5) * (1 - band * .22);
        c.save(); c.translate(x, y); c.scale(1, ry / rx);
        const g = c.createRadialGradient(0, 0, 1, 0, 0, rx);
        g.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.beginPath(); c.arc(0, 0, rx, 0, Math.PI * 2); c.fill();
        c.restore();
      }
    }
    // Backlit cloud banks, wrapped across the panorama seam.
    for(let bank=0;bank<7;bank++){
      const cx=rnd()*w,base=55+rnd()*48;
      for(let j=-4;j<=4;j++){
        const r=5+rnd()*6+(4-Math.abs(j))*3;
        const cy=base-r*.48,px=cx+j*11;
        const light=c.createLinearGradient(0,cy-r,0,base+6);
        light.addColorStop(0,night?'#bacaff85':'#fff7dcb8');
        light.addColorStop(.32,night?'#8592c25e':'#fffefa82');
        light.addColorStop(1,'#9ab7df00');c.fillStyle=light;
        for(const dx of [-w,0,w]){
          if(px+dx+2*r<0||px+dx-2*r>w)continue;
          c.beginPath();c.ellipse(px+dx,cy,r*1.5,r,0,0,Math.PI*2);c.fill();
        }
      }
    }
  });
  cloudTex.wrapS = THREE.RepeatWrapping;
  cloudTex.repeat.set(2, 1);
  const tint = new THREE.Color(night ? '#8a9cc8' : '#fff6ee').lerp(new THREE.Color(T.sky[3] || '#ffffff'), night ? .3 : .22);
  const clouds = new THREE.Mesh(new THREE.CylinderGeometry(660, 660, 150, 48, 1, true),
    new THREE.MeshBasicMaterial({map: cloudTex, color: tint, transparent: true, opacity: night ? .55 : .8, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false}));
  clouds.position.y = 120;
  clouds.renderOrder = -1;
  scene.add(clouds);
  P3.clouds = clouds;
  const haloTex = p3Tex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,.55)');
    g.addColorStop(.25, 'rgba(255,255,255,.22)');
    g.addColorStop(.6, 'rgba(255,255,255,.06)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({map: haloTex, color: cool ? '#bcd4ff' : '#ffc98f', transparent: true, opacity: night ? .32 : .42, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false}));
  const sz = cool ? 260 : 340;
  halo.scale.set(sz, sz, 1);
  halo.position.copy(sunPos);
  scene.add(halo);
  P3.disposables.push(cloudTex, haloTex, clouds.geometry, clouds.material, halo.material);
  /* Emissive accents (boost pads, neon trims, chevrons, rings) nudged above
     1.0 so the conservative bloom threshold catches only them. */
  const target = scene;
  setTimeout(() => {
    try {
      target.traverse(o => {
        const m = o.material;
        if (!m || Array.isArray(m) || !m.emissive || m.userData.p3Glow) return;
        if (m.emissiveIntensity > .3 && (m.emissive.r + m.emissive.g + m.emissive.b) > .4) { m.emissiveIntensity = Math.min(2, m.emissiveIntensity * 1.15); m.userData.p3Glow = true; }
      });
    } catch (e) {}
  }, 0);
}

/* Selective bloom: RenderPass -> UnrealBloomPass -> OutputPass (tone mapping +
   sRGB applied once, in OutputPass). Conservative threshold so only emissives,
   flames, neon and the sun glow. Phones skip this full-screen pass. */
function p3InitComposer() {
  if (LOW||innerWidth*innerHeight>3350000) return;
  try {
    const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, {type: THREE.HalfFloatType, samples: 2});
    const composer = new EffectComposer(renderer, rt);
    const rp = new RenderPass(new THREE.Scene(), camera);
    composer.addPass(rp);
    /* Threshold sits in linear HDR above sunlit paint and barriers, so only
       true highlights (emissives, flames, neon, sun) glow and nothing washes out. */
    const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .24, .4, 1.6);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    P3.composer = composer; P3.renderPass = rp; P3.bloom = bloom;
  } catch (e) { P3.composer = null; }
}

function p3Render() {
  pulse.value=jumpReduced.matches?0:performance.now()*.0028;
  const now = performance.now();
  const dt = P3.last ? Math.min(.1, (now - P3.last) / 1000) : 0;
  P3.last = now;
  if (world.animateStage) world.animateStage(now*.001);
  if(karts[0]&&state)world.special?.(state,karts[0],message);
  if(world.life&&karts[0]){
    const clock=state.tick/60, pos=karts[0].position;
    world.sky.position.copy(camera.position);
    world.sky.rotation.y=clock*.0016;
    if(world.wind&&!jumpReduced.matches)world.wind.value=clock;
    if(!jumpReduced.matches)world.districts?.move(clock);
    world.raceArt?.update(state,karts,fpView);
    world.beach?.update(state,karts[0]);
    const quality=qualityLevels[PERF.effects];
    world.life.update(clock,pos,LOW?Math.min(quality.crowd,PERF.effects<2?15:24):quality.crowd);
    world.surface.update(pos,clock,karts,isTouch?Math.min(quality.mirror,PERF.effects<2?12:20):quality.mirror);
  }
  if (world.seaMap) world.seaMap.offset.set((now*.000029)%1,(now*.000012)%1);
  if (P3.clouds) P3.clouds.rotation.y += dt * .006;
  if (!P3.composer || PERF.mode==='performance'||(PERF.mode==='ultra'&&innerWidth*innerHeight*PERF.cap**2>3350000)) { renderer.render(scene, camera); return; }
  // Keep the desktop output format stable during a race. Changing it at
  // speed would recompile materials in the middle of a slow frame.
  if(P3.bloom)P3.bloom.enabled=PERF.effects>=2;
  const dpr = renderer.getPixelRatio();
  if (P3.w !== innerWidth || P3.h !== innerHeight || P3.dpr !== dpr) {
    P3.w = innerWidth; P3.h = innerHeight; P3.dpr = dpr;
    P3.composer.setPixelRatio(dpr);
    P3.composer.setSize(innerWidth, innerHeight);
  }
  P3.renderPass.scene = scene;
  P3.renderPass.camera = camera;
  try { P3.composer.render(dt); } catch (e) { P3.composer = null; renderer.render(scene, camera); }
}

/* Round 23 depth pass (visual only): layered horizon silhouettes per theme
   (skylines with lit windows, peaks with snow caps, mesas, karst, islets),
   rooftop beacons, Tokyo neon boards, a soft low mist ring and a sky accent.
   Everything sits 330+ units out (beyond the land disc), is instanced (2-4
   draw calls), casts no shadows and never touches physics or the road. */
function p4Depth(T) {
  try {
    const th = T.theme || 'island', key = T.key || '';
    if (th === 'sewer' || key === 'cosmic') return;
    const night = !!T.night, D = P3.disposables;
    const fogC = new THREE.Color(trackFog(T));
    let seed = 11 + trackIndex * 977;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const tokyo = key === 'tokyo', rain = th === 'rain';
    const urban = th === 'city' || rain || (th === 'socal');
    const lowrise = th === 'socal';
    const P = {
      snow: {kind: 'peak', cols: ['#5a6c82', '#6c7f96', '#8798ad'], cap: '#f4f9ff', h: [60, 150]},
      volcano: {kind: 'peak', cols: ['#3a2622', '#4a2c26', '#5a3a32'], cap: '#ff6a2a', h: [70, 170], lava: true},
      desert: {kind: 'mesa', cols: ['#b8603c', '#c97a4c', '#d99a6a'], h: [30, 85]},
      farm: {kind: 'hill', cols: ['#6f9a4a', '#86ad62', '#9fb8c8'], h: [24, 70]},
      jungle: {kind: 'karst', cols: ['#1f5a3a', '#2c6e48', '#4f8f6a'], h: [60, 150]},
      moon: {kind: 'peak', cols: ['#4a4e58', '#5a5f6a', '#6c717c'], h: [24, 70]},
      island: {kind: 'islet', cols: ['#3f8f5a', '#5aa070', '#8fb8c0'], h: [18, 60]},
      beach: {kind: 'islet', cols: ['#4f9a5f', '#6aa874', '#9ec2c8'], h: [20, 70]}
    };
    const geoBox = new THREE.BoxGeometry(1, 1, 1), geoCone = new THREE.ConeGeometry(1, 1, 7, 1);
    const geoMesa = new THREE.CylinderGeometry(.82, 1, 1, 7, 1), geoHill = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    D.push(geoBox, geoCone, geoMesa, geoHill);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
    const rings = [{R: 345, n: 44, f: .18}, {R: 445, n: 38, f: .38}, {R: 560, n: 32, f: .58}];
    const place = (inst, list) => {
      list.forEach((o, i) => {
        E.set(0, o.rot, 0); Q.setFromEuler(E);
        V.set(o.x, o.y, o.z); S.set(o.sx, o.sy, o.sz);
        M.compose(V, Q, S); inst.setMatrixAt(i, M);
        if (o.c) inst.setColorAt(i, o.c);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.frustumCulled = false; inst.castShadow = false; inst.receiveShadow = false;
      scene.add(inst);
      return inst;
    };
    const base = T.water ? -.9 : -1.4;
    if (urban) {
      /* Facade + lit-window textures shared by every tower. */
      const win = canvasTexture(64, 128, (c, w, h) => {
        c.fillStyle = '#d4d8dc'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#5c6670';
        for (let y = 4; y < h - 2; y += 8) for (let x = 3; x < w - 2; x += 8) c.fillRect(x, y, 5, 5);
      });
      let ws = 5 + trackIndex;
      const wr = () => ((ws = (ws * 16807) % 2147483647) / 2147483647);
      const lit = canvasTexture(64, 128, (c, w, h) => {
        c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
        for (let y = 4; y < h - 2; y += 8) for (let x = 3; x < w - 2; x += 8) {
          if (wr() < (night ? .42 : .2)) { c.fillStyle = wr() < .8 ? '#ffd9a0' : '#bfe4ff'; c.fillRect(x, y, 5, 5); }
        }
      });
      D.push(win, lit);
      const towerMat = new THREE.MeshLambertMaterial({map: win, emissive: tokyo ? '#ffc6e8' : '#ffe2b0', emissiveMap: lit, emissiveIntensity: night ? .85 : .18});
      D.push(towerMat);
      const towers = [], beacons = [], boards = [];
      const k = tokyo ? 1.3 : lowrise ? .55 : rain ? .95 : 1;
      const tint = new THREE.Color(night ? '#2a3448' : (lowrise ? '#e8d6c0' : '#9aa8b8'));
      rings.forEach((r, li) => {
        for (let i = 0; i < r.n; i++) {
          const a = (i + rnd() * .6) / r.n * Math.PI * 2;
          const R = r.R + (rnd() - .5) * 30;
          const h = (28 + rnd() * (40 + li * 55)) * k * (rnd() < .12 ? 1.6 : 1);
          const w = 14 + rnd() * 16, d = 12 + rnd() * 14;
          const x = Math.cos(a) * R, z = Math.sin(a) * R;
          const col = tint.clone().offsetHSL((rnd() - .5) * .04, 0, (rnd() - .5) * .08).lerp(fogC, r.f);
          towers.push({x, y: base + h / 2, z, sx: w, sy: h, sz: d, rot: -a, c: col});
          if (h > 70 && rnd() < .7) beacons.push({x, y: base + h + 2.2, z, sx: 1.6, sy: 4.4, sz: 1.6, rot: 0});
          if (tokyo && li === 0 && rnd() < .55) {
            const nc = new THREE.Color(rnd() < .5 ? '#ff4fb8' : '#3fe6ff');
            const bh = 8 + rnd() * 10;
            boards.push({x: Math.cos(a) * (R - d / 2 - .6), y: base + h * (.45 + rnd() * .35), z: Math.sin(a) * (R - d / 2 - .6), sx: w * .7, sy: bh, sz: .4, rot: -a + Math.PI / 2, c: nc});
          }
        }
      });
      place(new THREE.InstancedMesh(geoBox, towerMat, towers.length), towers);
      if (beacons.length) {
        const bm = new THREE.MeshBasicMaterial({color: night ? '#ff5a5a' : '#ff7a6a', fog: true});
        D.push(bm);
        place(new THREE.InstancedMesh(geoBox, bm, beacons.length), beacons);
      }
      if (boards.length) {
        const nm = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .82, fog: true});
        D.push(nm);
        place(new THREE.InstancedMesh(geoBox, nm, boards.length), boards);
      }
      /* Sunset Blvd: rolling hills behind the low-rise strip. */
      if (lowrise) {
        const hills = [], hm = new THREE.MeshLambertMaterial({color: '#ffffff', flatShading: true}); D.push(hm);
        for (let i = 0; i < 26; i++) {
          const a = (i + rnd() * .5) / 26 * Math.PI * 2, R = 600 + rnd() * 30, h = 60 + rnd() * 70, w = 90 + rnd() * 70;
          hills.push({x: Math.cos(a) * R, y: base, z: Math.sin(a) * R, sx: w, sy: h, sz: w * .7, rot: -a, c: new THREE.Color('#a68a62').lerp(fogC, .55)});
        }
        place(new THREE.InstancedMesh(geoHill, hm, hills.length), hills);
      }
    } else {
      const pr = P[th] || P.island;
      const geo = pr.kind === 'mesa' ? geoMesa : (pr.kind === 'hill' || pr.kind === 'islet') ? geoHill : geoCone;
      const m = new THREE.MeshLambertMaterial({color: '#ffffff', flatShading: true}); D.push(m);
      const list = [], caps = [];
      rings.forEach((r, li) => {
        const n = pr.kind === 'islet' && li === 0 ? Math.round(r.n * .35) : r.n;
        for (let i = 0; i < n; i++) {
          const a = (i + rnd() * .7) / n * Math.PI * 2;
          const R = r.R + (rnd() - .5) * 40;
          let h = (pr.h[0] + rnd() * (pr.h[1] - pr.h[0])) * [.45, .75, 1][li];
          let w = pr.kind === 'karst' ? h * (.32 + rnd() * .15) : pr.kind === 'mesa' ? 30 + rnd() * 50 : h * (1 + rnd() * .8);
          if (pr.kind === 'islet' || pr.kind === 'hill') w = h * (1.8 + rnd() * 1.4);
          const x = Math.cos(a) * R, z = Math.sin(a) * R;
          const col = new THREE.Color(pr.cols[li]).offsetHSL(0, 0, (rnd() - .5) * .06).lerp(fogC, r.f);
          const dome = geo === geoHill;
          list.push({x, y: dome ? base : base + h / 2, z, sx: w, sy: h, sz: w * (.7 + rnd() * .4), rot: rnd() * 6.28, c: col});
          if (pr.cap && geo === geoCone && h > pr.h[0] * 1.3) {
            const ch = h * (pr.lava ? .12 : .32);
            caps.push({x, y: base + h - ch / 2 + .2, z, sx: w * (ch / h) * 1.04, sy: ch, sz: list[list.length - 1].sz * (ch / h) * 1.04, rot: list[list.length - 1].rot, c: new THREE.Color(pr.cap).lerp(fogC, r.f * (pr.lava ? .3 : .6))});
          }
        }
      });
      const sculpted=[0,3,4,8,9,17,19].includes(trackIndex);
      if(!sculpted)place(new THREE.InstancedMesh(geo, m, list.length), list);
      if (!sculpted&&caps.length) {
        const cm = pr.lava ? new THREE.MeshBasicMaterial({color: '#ffffff'}) : new THREE.MeshLambertMaterial({color: '#ffffff', flatShading: true});
        D.push(cm);
        place(new THREE.InstancedMesh(geoCone, cm, caps.length), caps);
      }
    }
    /* Soft low mist that hides where the silhouettes meet the ground. */
    const mistTex = canvasTexture(8, 128, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,.8)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    const mist = new THREE.Mesh(new THREE.CylinderGeometry(330, 330, rain || th === 'jungle' ? 46 : 30, 40, 1, true),
      new THREE.MeshBasicMaterial({map: mistTex, color: fogC, transparent: true, opacity: rain || th === 'jungle' ? .5 : .34, side: THREE.BackSide, depthWrite: false, fog: false}));
    mist.position.y = (rain || th === 'jungle' ? 23 : 15) + base;
    scene.add(mist);
    D.push(mistTex, mist.geometry, mist.material);
    /* Sky accent: Earth over Moonshot, a lava glow over Caldera. */
    if (th === 'moon' || th === 'volcano') {
      const tex = canvasTexture(128, 128, (c, w, h) => {
        const g = c.createRadialGradient(w * .42, h * .4, 2, w / 2, h / 2, w / 2);
        if (th === 'moon') { g.addColorStop(0, '#bfe6ff'); g.addColorStop(.55, '#3f7fd0'); g.addColorStop(.9, '#1d3f7a'); g.addColorStop(1, 'rgba(29,63,122,0)'); }
        else { g.addColorStop(0, 'rgba(255,150,70,.55)'); g.addColorStop(.5, 'rgba(255,90,40,.18)'); g.addColorStop(1, 'rgba(255,60,20,0)'); }
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        if (th === 'moon') {
          c.save(); c.beginPath(); c.arc(w / 2, h / 2, w * .4, 0, Math.PI * 2); c.clip();
          c.fillStyle = 'rgba(90,190,110,.85)';
          [[44,46,16,10],[70,40,12,9],[62,78,14,12],[86,66,9,12],[40,72,8,6]].forEach(q => { c.beginPath(); c.ellipse(q[0], q[1], q[2], q[3], .4, 0, Math.PI * 2); c.fill(); });
          c.fillStyle = 'rgba(255,255,255,.55)';
          [[50,30,18,5],[80,88,16,4]].forEach(q => { c.beginPath(); c.ellipse(q[0], q[1], q[2], q[3], -.2, 0, Math.PI * 2); c.fill(); });
          const sh2 = c.createRadialGradient(w * .38, h * .36, w * .1, w * .62, h * .6, w * .46);
          sh2.addColorStop(0, 'rgba(0,0,20,0)'); sh2.addColorStop(1, 'rgba(0,0,20,.55)');
          c.fillStyle = sh2; c.fillRect(0, 0, w, h);
          c.restore();
          c.strokeStyle = 'rgba(170,220,255,.45)'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, h / 2, w * .405, 0, Math.PI * 2); c.stroke();
        }
      });
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: false, fog: false}));
      if (th === 'moon') { sp.scale.set(70, 70, 1); sp.position.set(260, 230, 420); }
      else { sp.scale.set(420, 200, 1); sp.position.set(-200, 60, -520); }
      scene.add(sp);
      D.push(tex, sp.material);
    }
  } catch (e) { window.__depthErr = String(e && e.message || e); }
}



/* Round 24: the faceted 8x6 sky "clouds" read as lumpy rocks; swap each for a
   soft camera-facing cloud puff (one instanced quad, one texture). */
function p5SoftClouds(T) {
  try {
    let target = null;
    scene.traverse(o => {
      if (o.isInstancedMesh && o.geometry && o.geometry.type === 'SphereGeometry' && o.material && o.material.color && o.material.color.getHexString() === 'ffe0cd') target = o;
    });
    if (!target) return;
    target.visible = false;
    return; /* Round 24: floating low-poly sky blobs removed; the sky band clouds stay. */
    const night = !!T.night;
    const tex = canvasTexture(256, 128, (c, w, h) => {
      const puff = (x, y, r, a) => {
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,' + a + ')');
        g.addColorStop(.55, 'rgba(255,255,255,' + (a * .55).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      };
      puff(128, 78, 50, .85); puff(92, 84, 38, .8); puff(166, 84, 40, .8); puff(112, 58, 36, .8); puff(146, 60, 34, .75);
      /* soft flat base */
      const g = c.createLinearGradient(0, h * .55, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.85)');
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = g; c.fillRect(0, h * .8, w, h * .2);
      c.globalCompositeOperation = 'source-over';
    });
    const tint = new THREE.Color(night ? '#b9b4d8' : '#ffffff').lerp(new THREE.Color(T.sky[3] || '#ffffff'), .15);
    const m = new THREE.MeshBasicMaterial({map: tex, color: tint, transparent: true, opacity: night ? .55 : .8, depthWrite: false, fog: false});
    const geo = new THREE.PlaneGeometry(1, 1);
    const inst = new THREE.InstancedMesh(geo, m, target.count);
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion();
    const cq = new THREE.Quaternion();
    for (let i = 0; i < target.count; i++) {
      target.getMatrixAt(i, M); M.decompose(P, Q, S);
      const w = Math.max(S.x, S.z) * 2.4;
      inst.setMatrixAt(i, new THREE.Matrix4().compose(P, cq, new THREE.Vector3(w, w * .5, 1)));
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.onBeforeRender = function (renderer, sc, cam) {
      cam.getWorldQuaternion(cq);
      for (let i = 0; i < target.count; i++) {
        target.getMatrixAt(i, M); M.decompose(P, Q, S);
        const w = Math.max(S.x, S.z) * 2.4;
        inst.setMatrixAt(i, new THREE.Matrix4().compose(P, cq, new THREE.Vector3(w, w * .5, 1)));
      }
      inst.instanceMatrix.needsUpdate = true;
    };
    scene.add(inst);
    P3.disposables.push(tex, m, geo);
  } catch (e) { window.__cloudErr = String(e && e.message || e); }
}

/* Round 24: the generic dark blimp read as a pink blob on night circuits.
   Give it a readable lit banner, tail fins and a gondola so it is clearly an
   airship. Visual only. */
function p5BlimpDress() {
  try {
    const b = world.blimp;
    if (!b || b.userData.p5 || b.children.length !== 4) return;
    const hull = b.children[0];
    if (!hull.geometry || hull.geometry.type !== 'SphereGeometry') return;
    b.userData.p5 = true;
    const bodyMat = new THREE.MeshStandardMaterial({color: '#6f8fb5', emissive: '#2a4468', emissiveIntensity: .45, roughness: .55, metalness: .1});
    hull.material = bodyMat;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 1.1, 20, 1, true), new THREE.MeshBasicMaterial({color: '#ff4fb8', transparent: true, opacity: .85}));
    stripe.rotation.z = Math.PI / 2;
    stripe.scale.set(6.4, 14, 7.4);
    b.add(stripe);
    const finMat = new THREE.MeshStandardMaterial({color: '#ffd166', emissive: '#a86a10', emissiveIntensity: .3, roughness: .6});
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(4.5, .5, 6), finMat);
      fin.position.set(-16.5, 0, s * 4.2); fin.rotation.x = s * .35; b.add(fin);
      const fin2 = new THREE.Mesh(new THREE.BoxGeometry(4.5, 6, .5), finMat);
      fin2.position.set(-16.5, s * 3.8, 0); fin2.rotation.z = s * .35; b.add(fin2);
    }
    const tex = canvasTexture(1024, 256, c => {
      c.fillStyle = '#120a24'; c.fillRect(0, 0, 1024, 256);
      c.strokeStyle = '#3fe6ff'; c.lineWidth = 14; c.strokeRect(10, 10, 1004, 236);
      c.shadowColor = '#ff4fb8'; c.shadowBlur = 36;
      c.fillStyle = '#ff7ad0'; c.font = 'bold 128px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('STREET DEALER', 512, 132, 940);
      c.shadowBlur = 0; c.fillStyle = '#ffe6f6'; c.fillText('STREET DEALER', 512, 132, 940);
    });
    const bm = new THREE.MeshBasicMaterial({map: tex, side: THREE.DoubleSide, toneMapped: false});
    for (const s of [-1, 1]) {
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(28, 8.5), bm);
      ban.position.set(0, -.2, s * 7.25); if (s < 0) ban.rotation.y = Math.PI;
      b.add(ban);
    }
    for (let k = -2; k <= 2; k++) { const l2 = new THREE.Mesh(new THREE.SphereGeometry(.55, 8, 6), new THREE.MeshBasicMaterial({color: k % 2 ? '#3fe6ff' : '#ffe27a'})); l2.position.set(k * 4.2, -6.3, 0); b.add(l2); }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.9, 10, 8), new THREE.MeshBasicMaterial({color: '#ff5a5a'}));
    lamp.position.set(19.5, 0, 0); b.add(lamp);
  } catch (e) { window.__blimpErr = String(e && e.message || e); }
}


function buildWorld() {
  const T = TRACKS[trackIndex];
  const belmont=trackIndex===15;
  $('tideCue').hidden=true;
  const theme = T.theme || 'island';
  const cosmicT = T.key === 'cosmic';
  const moon = theme === 'moon' && !cosmicT;
  const sewer = theme === 'sewer';
  const city = theme === 'city' || theme === 'socal', snow = theme === 'snow' || theme === 'volcano', isle = theme === 'island' || theme === 'beach' || theme === 'rain', farm = theme === 'farm', desert = theme === 'desert', jungle = theme === 'jungle';
  const harbor = T.harbor, canyon = T.canyon;
  /* clampIsle exists to stop scenery hanging over the sea, which only matters on
     the island. Applied to the inland circuits it drags the outer blocks toward
     the origin — on the downtown grids that put towers on the tarmac. */
  const fitIsle = p => (isle ? clampIsle(p) : p);
  world = {};
  p3DisposeWorld();
  /* Free everything the old circuit owned that was never registered in
     P3.disposables (meshes, materials, textures). Cached models, the
     turntable and the current grid are kept; buildKarts frees the karts when
     it replaces them. */
  if (scene) { try { gpuStats.world = disposeObject3D(scene, sharedGpu(true)); gpuStats.rebuilds++; } catch (e) {} }
  scene = new THREE.Scene();
  scene.background = new THREE.Color(T.sky[2]);
  p3SetEnvironment(T);
  /* Pass 2: golden-hour key light, crisp cool/warm hemisphere fill and a fog
     tinted to each circuit's palette. Near distance is pulled in a little for
     depth; the far plane is unchanged so the road stays readable. */
  const gold = trackGold(T);
  scene.fog = theme === 'snow' ? new THREE.Fog('#c6e2fa', 76, 585)
    : new THREE.Fog(trackFog(T), T.night ? 185 : 160, T.fogFar * 1.18);
  const skyFill = new THREE.Color(T.hemiA).lerp(new THREE.Color('#d6ecff'), T.night ? 0 : .15);
  const groundFill = new THREE.Color(T.hemiB).lerp(new THREE.Color('#c9a27a'), gold * .25);
  scene.add(new THREE.HemisphereLight(skyFill, groundFill, harbor ? 1.62 : 1.72));
  const sun = new THREE.DirectionalLight(new THREE.Color(T.sun).lerp(P2_GOLD, gold), (harbor ? 3.0 : 3.7) * (1 + gold * .12));
  sun.position.set(-120, 190, -110);
  sun.castShadow = true;
  /* Touch uses static shading and contact decals. */
  const shadowSize=isTouch?512:PERF.mode==='ultra'?2048:1024;
  sun.shadow.mapSize.set(shadowSize,shadowSize);
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  /* PCF blur radius: the modern replacement for the removed soft-shadow type. */
  sun.shadow.radius = 3.5;
  {
    const sc = sun.shadow.camera;
    sc.left = -17; sc.right = 17; sc.top = 17; sc.bottom = -17;
    sc.near = 2; sc.far = 240;
    sc.updateProjectionMatrix();
  }
  scene.add(sun);
  scene.add(sun.target);
  world.sun = sun;
  // Low grazing light separates the silhouette from the road across all themes.
  const edgeLight=new THREE.DirectionalLight(T.night?0x92dfff:0xffebce,T.night?1.07:.78);
  edgeLight.position.set(95,32,-104);
  scene.add(edgeLight);
  const fill = new THREE.DirectionalLight(harbor ? '#5c86d6' : '#a8dcf2', harbor ? 1.44 : 1.07);
  fill.position.set(140, 70, 150);
  scene.add(fill);
  grade(trackIndex,sun,edgeLight,fill,scene);
  const bounce = new THREE.DirectionalLight(T.hemiB, harbor ? .5 : .8);
  bounce.position.set(30, -60, 120);
  scene.add(bounce);
  world.sky=raceSky(trackIndex,canvasTexture,LOW,P3.disposables);
  scene.add(world.sky);
  // Haze band that sits on the horizon: softens the city/sky join and adds
  // the dusty glow the sunset needs instead of a hard cut.
  const hazeTex = canvasTexture(8, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(.35, 'rgba(0,0,0,.18)');
    g.addColorStop(.68, 'rgba(0,0,0,.42)');
    g.addColorStop(.86, 'rgba(0,0,0,.6)');
    g.addColorStop(1, 'rgba(0,0,0,.66)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const haze = new THREE.Mesh(
    new THREE.CylinderGeometry(640, 640, 190, 48, 1, true),
    new THREE.MeshBasicMaterial({map: hazeTex, color: trackFog(T), transparent: true, opacity: .5, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false})
  );
  haze.position.y = 68;
  scene.add(haze);
  if (T.night && !LOW) {
    const starGeo = new THREE.BufferGeometry();
    const pts = [];
    for (let i = 0; i < 460; i++) {
      const a = i / 460 * Math.PI * 2;
      const r = 600 + (i % 5) * 30;
      pts.push(Math.cos(a) * r, 130 + (i % 13) * 42, Math.sin(a) * r);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({color: '#e6f3ff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: .8, fog: false})));
  }
  if (renderer) renderer.toneMappingExposure = T.exposure*([2,5,11,12,16].includes(trackIndex)?.89:1);

  const sunPos = new THREE.Vector3(harbor ? 320 : -330, harbor ? 260 : 120, harbor ? -520 : -400);
  const disc = new THREE.Mesh(new THREE.SphereGeometry(harbor ? 11 : 14, 24, 12), new THREE.MeshBasicMaterial({color: harbor ? '#e8f1ff' : '#ffe4ad', fog: false}));
  disc.position.copy(sunPos);
  if (!cosmicT) scene.add(disc);
  world.sunGlow = sunGlow(sunPos, harbor ? 85 : 130, harbor ? '#cfe3ff' : '#ffd9a8');
  if (!cosmicT) scene.add(world.sunGlow);
  if (!cosmicT) p3SkyExtras(T, sunPos, harbor || T.night);

  const crowd=[],seats=[];
  function addRaceObjects(){
    world.gates = [];
    for (let i = 0; i < 3; i++) {
      const d = 215 + i * 400;
      const lane = Math.floor(d / 400) % 2 === 0 ? -3.5 : 3.5;
      world.gates.push(checkpointGate(i, d, lane, T.neon[i % T.neon.length]));
    }

    world.crates = [];
    const boxVariants = [
      {a: '#2ec6ff', b: '#a86bff'},
      {a: '#ffb52e', b: '#d06bff'},
      {a: '#8dff5e', b: '#12ffd0'}
    ];
    // Faceted rims and enamel faces share the same three cached textures.
    const boxTex = boxVariants.map(v => canvasTexture(256,256,(c)=>{
      c.scale(2,2);
      const rim=c.createLinearGradient(10,0,112,128);
      for(const [t,color] of [[0,'#fff'],[.18,v.a],[.5,'#fff'],[.62,v.b],[1,v.a]])rim.addColorStop(t,color);
      c.fillStyle=rim;c.fillRect(0,0,128,128);
      function plate(inset,cut,fill){
        const a=inset,b=128-a;
        c.beginPath();c.moveTo(a+cut,a);c.lineTo(b-cut,a);c.lineTo(b,a+cut);
        c.lineTo(b,b-cut);c.lineTo(b-cut,b);c.lineTo(a+cut,b);
        c.lineTo(a,b-cut);c.lineTo(a,a+cut);c.closePath();
        c.fillStyle=fill;c.fill();
      }
      plate(4,14,'#090e29');plate(8,13,rim);
      const face=c.createRadialGradient(58,48,8,64,64,74);
      face.addColorStop(0,v.a);face.addColorStop(.64,'#18204a');face.addColorStop(1,'#080a21');
      plate(11,12,face);
      c.save();c.clip();
      c.fillStyle='#ffffff23';c.beginPath();c.moveTo(0,0);c.lineTo(128,0);
      c.lineTo(128,28);c.lineTo(0,78);c.fill();c.restore();
      for(const x of [20,108])for(const y of [20,108]){
        c.fillStyle='#fff';c.fillRect(x-3,y-3,6,6);
      }
      c.font='900 90px Arial';c.textAlign='center';c.textBaseline='middle';
      c.lineJoin='round';c.lineWidth=7;c.strokeStyle='#0c122b';c.strokeText('?',64,69);
      c.fillStyle=v.b;c.fillText('?',64,70);c.fillStyle='#fff';c.fillText('?',64,66);
    }));
    for (let k = 0; k < 8; k++) {
      const d = 160 * k + 74, lane = (k % 3 - 1) * 5, cp = path(d, lane);
      const variant = k % 3;
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), new THREE.MeshStandardMaterial({
        map: boxTex[variant], emissive: '#ffffff', emissiveMap: boxTex[variant], emissiveIntensity: 1.1,
        transparent: true, opacity: .95, roughness: .25, metalness: .15
      }));
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.75, 1.75, 1.75)), new THREE.LineBasicMaterial({color: boxVariants[variant].b, transparent: true, opacity: .95}));
      box.add(edges);
      box.add(glowSprite(boxVariants[variant].a, 6.6));
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.6, 24), new THREE.MeshBasicMaterial({color: boxVariants[variant].b, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false}));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -.95;
      box.add(ring);
      box.position.set(cp.x, 1.5, cp.z);
      scene.add(box);
      /* Crates hover, so their patch is wider and a little stronger than a kart's:
         it has to read from the far end of a straight. */
      const crateShadow = contactShadow(3.4, 3.4, 0.5);
      crateShadow.position.set(cp.x, 0, cp.z);
      scene.add(crateShadow);
      world.crates.push({mesh: box, ring, phase: k * .8, shadow: crateShadow});
    }
    batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), seats);
    // Animated spectators are built with the other trackside activity below.

    const start = path(0);
    const arch = new THREE.Group();
    for (const x of [-11.6, 11.6]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.5, 10.6, 1.5), mat('#14322e'));
      leg.position.set(x, 5.3, 0);
      arch.add(leg);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(.3, 9.6, .3), new THREE.MeshStandardMaterial({color: '#eafff4', emissive: T.neon[0], emissiveIntensity: 1.1}));
      strip.position.set(x - Math.sign(x) * .82, 5.3, .58);
      arch.add(strip);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.1, .5, 2.1), new THREE.MeshStandardMaterial({color: '#d8fff4', emissive: T.neon[0], emissiveIntensity: .8}));
      cap.position.set(x, 10.85, 0);
      arch.add(cap);
    }
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(22.4, 2.4), signMat('START / FINISH', '#0b2622', T.neon[0]));
    banner.position.set(0, 9.5, -.62);
    banner.rotation.y = Math.PI;
    arch.add(banner);
    const bannerBack = new THREE.Mesh(new THREE.PlaneGeometry(22.4, 2.4), signMat('START / FINISH', '#0b2622', T.neon[0]));
    bannerBack.position.set(0, 9.5, .62);
    arch.add(bannerBack);
    const checkBanner = new THREE.Mesh(new THREE.PlaneGeometry(22.4, 1.5), new THREE.MeshBasicMaterial({map: checkeredTexture(), side: THREE.DoubleSide}));
    checkBanner.position.set(0, 7.9, 0);
    arch.add(checkBanner);
    const beamBox = new THREE.Mesh(new THREE.BoxGeometry(24.4, .5, 1.5), mat('#0d2422'));
    beamBox.position.set(0, 8.7, 0);
    arch.add(beamBox);
    arch.position.set(start.x, start.y || 0, start.z);
    arch.rotation.y = start.yaw;
    /* The descent starts under the camera: a full gantry there puts its beam
       across the lens as a grey slab. This level's finish gantry is at the
       other end, so the start arch is skipped here. */
    if (trackIndex !== DOWNTOWN_IDX) scene.add(arch);

    /* Start/finish line: one quad of checkered paint laid into the road surface.
       It used to be sixty small boxes, each 2 cm tall and overlapping the next by
       a hundredth of a unit, so the seams z-fought and the line read as a row of
       raised blocks with the tarmac showing through the gaps. A single quad
       cannot seam against itself, and the polygon offset keeps it off the road. */
    const lineHalf = 10.2, lineDepth = 3.2;
    const la = path(0, -lineHalf), lb = path(0, lineHalf), lc = path(lineDepth, -lineHalf), ld = path(lineDepth, lineHalf);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute([la.x, 0, la.z, lb.x, 0, lb.z, lc.x, 0, lc.z, ld.x, 0, ld.z], 3));
    lineGeo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    lineGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    lineGeo.setIndex([0, 1, 2, 1, 3, 2]);
    const startLine = new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({
      map: startLineTexture(), side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
    }));
    startLine.position.y = .012;
    scene.add(startLine);

    /* Speed pads: a strip every PAD_SPACING units, alternating side of the road,
       so every straight has something to aim at. */
    world.pads = [];
    const padTex = padTexture();
    world.padTex = padTex;
    const patch = (d0, d1, lane, half) => {
      const a = path(d0, lane - half), b = path(d0, lane + half), c = path(d1, lane - half), e = path(d1, lane + half);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([a.x, 0, a.z, b.x, 0, b.z, c.x, 0, c.z, e.x, 0, e.z], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
      g.setIndex([0, 1, 2, 1, 3, 2]);
      return g;
    };
    for (let d = PAD_SPACING; d < SPAN(); d += PAD_SPACING) {
      const idx = Math.floor(d / PAD_SPACING);
      const lane = PAD_LANES[idx % PAD_LANES.length];
      const mesh = new THREE.Mesh(patch(d, d + PAD_DEPTH, lane, PAD_WIDTH), new THREE.MeshBasicMaterial({
        map: padTex, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, toneMapped: false,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6
      }));
      mesh.position.y = .022;
      scene.add(mesh);
      world.pads.push({mesh, d, lane, phase: idx * 1.3});
    }
  }
  if(belmont){
    world.beach=createBeach({scene,path,resources:P3.disposables,low:LOW,texture:canvasTexture,crowd});
    world.road=world.beach.road;
    world.zoneSigns=[];
    addRaceObjects();
    addTrackDetail(T,{});
    p5SoftClouds(T);
  }else{
  /* Continuous kerbs and lane paint for the whole descent: the street has to
     read as a track at 100+ units a second, not as a grey strip. */
  /* District one: Hilltop Heights. Tall, narrow Victorian houses in candy
     colours down both sides of the first stretch, with stoops, bay windows and
     a lamp at each porch, so the opening reads as a real street rather than a
     ribbon of tarmac with blocks beside it. */
  /* District five (Downtown Freefall) and six (Waterfront Finish). */
  /* District one hazards, in the Victorian-residential register: loose gravel
     spilling off the kerb, cars parked half in the lane, and wheelie bins left
     out on collection day. */
  /* District four: Rooftop Rush. Low blocks with rooftop gardens, vents and
     water towers crowd the street, and one long ramp lifts the racer toward the
     roofs before dropping back to the road. */
  /* Cable Car Chaos architecture: stacked volumes with setbacks, a cornice and a
     lit window grid, instead of one raw box per lot. */
  /* District three: Chinatown Drift. Strings of lanterns overhead, painted
     shop signage, canvas market stalls narrowing the road, and a switchback
     section where the street doubles back on itself. */
  /* District two: Cable Car Chaos. Twin trolley rails down the commercial
     stretch, cable cars parked and running on them, and angled construction
     ramps thrown across the road as the district's hazard. */
  /* Ramps for the downtown sprint: a wedge of tarmac over each kicker so the
     airtime has something under the wheels. */
  if (trackIndex === JUMP_TRACK) {
    const rampMat = mat('#2b2f3a', {roughness: .82, metalness: .18});
    const edgeMat = mat('#ff9a5a', {roughness: .6, metalness: .2, emissive: '#ff9a5a', emissiveIntensity: .35});
    JUMP_ATS.forEach((at, n) => {
      const p = routePoint(T.route, at);
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(15, .5, 5.2), rampMat);
      ramp.position.set(p.x, .18, p.z);
      ramp.rotation.y = p.yaw;
      ramp.rotation.x = -.10;
      ramp.receiveShadow = true;
      scene.add(ramp);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(15, .33, .5), edgeMat);
      lip.position.set(p.x + p.dx * 2.5, .36, p.z + p.dz * 2.5);
      lip.rotation.y = p.yaw;
      scene.add(lip);
    });
  }

  if (T.water) {
    const seaMap=world.seaMap=seaTexture(canvasTexture);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), mat(T.water, {map:seaMap,bumpMap:seaMap,bumpScale:.08,roughness:.36,metalness:.22}));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -.72;
    scene.add(sea);
  } else {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), mat(T.floor || '#a86a45', {roughness: .98}));
    floor.rotation.x = -Math.PI / 2;
    if (theme === 'snow') world.snowFloor = floor;
    floor.position.y = -1.2;
    scene.add(floor);
  }
  const island = new THREE.Mesh(new THREE.CylinderGeometry(236, 252, 1.2, 90), mat(T.land));
  island.scale.z = .78;
  island.position.y = -.64;
  scene.add(island);
  const turf = new THREE.Mesh(new THREE.CylinderGeometry(228, 234, 1.1, 80), mat(T.turf));
  turf.scale.z = .78;
  turf.position.y = -.6;
  scene.add(turf);
  if (T.water) {
    const foam = new THREE.Mesh(new THREE.RingGeometry(232, 256, 96), new THREE.MeshBasicMaterial({color: '#d9ece7', transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false}));
    foam.rotation.x = -Math.PI / 2;
    foam.scale.y = .78;
    foam.position.y = -.55;
    scene.add(foam);
  }

  ribbon(15, -.08, T.shoulder);
  const roadTex = asphaltTexture(T.road);
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.userData.p3Road = true;
  roadTex.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),LOW?4:8);
  P3.disposables.push(roadTex);
  world.road=ribbon(10.2,0,'#ffffff',roadTex,26);
  ribbon(10.7, -.03, T.line);

  const stripes = [], curbs = [], rails = [], posts = [], towers = [], windows = [], roofs = [], neon = [];
  const trunks = [], fronds = [], lamps = [], bulbs = [], rocks = [], clouds = [];
  const bunting = [], cords = [], tyres = [], crowns = [], awnings = [], lit = [];
  /* theme prop pools: snow pines and banks, city street furniture, farm
     buildings and crops, island huts and pier planks */
  const pines = [], banks = [], peaks = [], planters = [], bushes = [], benches = [], cars = [];
  const barns = [], silos = [], bales = [], fences = [], crops = [], huts = [], planks = [];
  /* Theme furniture, all instanced and static: snowmen, penguins, icicles, a
     ski-lift line, half-buried barrels, distant skylines and torii gates. */
  const snowMen = [], snowNoses = [], penguins = [], pengBellies = [], pengBeaks = [];
  const icicles = [], pylons = [], chairs = [], cables = [], buried = [];
  const skylineFar = [], skylineLitFar = [], toriiPosts = [], toriiBeams = [];

  for (let i = 0; i < 240; i++) {
    const d = i * 5, p = path(d);
    if (i % 2 === 0) stripes.push({x: p.x, y: .05, z: p.z, sx: .14, sy: .02, sz: 1.5, rot: p.yaw, color: T.line});
    for (const side of [-1, 1]) {
      const c = path(d, side * 10);
      curbs.push({x: c.x, y: .09, z: c.z, sx: .6, sy: .18, sz: 2.4, rot: c.yaw, color: i % 2 ? T.kerbA : T.kerbB});
      if (i % 2 === 0) {
        const r = path(d, side * 14);
        rails.push({x: r.x, y: .85, z: r.z, sx: .22, sy: 1.15, sz: 5.1, rot: r.yaw, color: canyon ? '#6b4a34' : harbor ? '#2a3b52' : '#254d49'});
        posts.push({x: r.x, y: .42, z: r.z, sx: .3, sy: .84, sz: .3, rot: r.yaw, color: '#e9efe6'});
      }
    }
  }

  const towerCount = Math.round(104 * Q);
  const palette = T.buildings;
  if (city) for (let i = 0; i < towerCount; i++) {
    const d = i / towerCount * SPAN();
    const side = i % 3 === 0 ? -1 : 1;
    const h = (harbor ? 18 : 12) + (i * 19 % (harbor ? 74 : 52)), bw = 9 + (i % 3) * 3, bd = 9 + (i % 2) * 3;
    /* Step the block outward until its footprint clears tarmac plus kerb; if the
       block has no room at all (inner grid corners), leave it empty rather than
       parking a tower on the racing line. */
    const need = 12 + Math.hypot(bw, bd) / 2;
    let p = null;
    for (let k = 0; k < 7 && !p; k++) {
      const q = path(d, side * (30 + (i % 4) * 10 + k * 12));
      if (clearOfRoad(q.x, q.z, need)) p = q;
    }
    if (!p) continue;
    const ix = -side * p.nx, iz = -side * p.nz;
    towers.push({x: p.x, y: h / 2 - 1.6, z: p.z, sx: bw, sy: h, sz: bd, rot: p.yaw, color: palette[i % palette.length]});
    roofs.push({x: p.x, y: h - .9, z: p.z, sx: bw * .42, sy: 1.5, sz: bd * .42, rot: p.yaw, color: '#46595f'});
    if (i % 6 === 0) {
      neon.push({x: p.x + ix * (bw / 2 + .2), y: h * .74, z: p.z + iz * (bw / 2 + .2), sx: .18, sy: .34, sz: bd * .8, rot: p.yaw, color: T.neon[i % T.neon.length]});
    }
    if (i % 5 === 0) {
      awnings.push({x: p.x + ix * (bw / 2 + 1.1), y: 3.4, z: p.z + iz * (bw / 2 + 1.1), sx: 2.2, sy: .28, sz: bd * .8, rot: p.yaw, color: T.neon[i % T.neon.length]});
    }
    if (harbor) {
      for (let w2 = 0; w2 < 6; w2++) {
        lit.push({x: p.x + ix * (bw / 2 + .16), y: 4 + w2 * h / 8, z: p.z + iz * (bw / 2 + .16), sx: .16, sy: 1.3, sz: bd * .68, rot: p.yaw, color: T.neon[(i + w2) % T.neon.length]});
      }
    }
  }

  const palmCount = Math.round(30 * Q);
  const mesas = [], cacti = [], containers = [], neonPanels = [];
  if (snow) {
    const alpine = theme === 'snow';
    const pineCount = Math.round((alpine ? 176 : 46) * Q);
    const shade = [], crags = [];
    const shadeAt = (x,z,r,h) => shade.push({x,z,r,h});
    for (let i = 0; i < pineCount; i++) {
      const d = i / pineCount * SPAN();
      const side = i % 2 ? 1 : -1;
      const far = i % 3 === 0;
      const p = fitIsle(path(d, side * (far ? 52 : 19 + (i % 3) * 6)));
      if (alpine && !clearOfRoad(p.x,p.z,16)) continue;
      const h = alpine ? 7 + (i*17%23)*.58 : 7 + (i % 4) * 2.2;
      if (alpine) {
        shadeAt(p.x,p.z,3,h*.56);
        if (i%3 !== 1) for(let j=0;j<3;j++){
          const b = path(d+j*4,side*(18+(i*13%15)+j*2));
          const r = 1.4+(i*7+j*5)%11*.31;
          if (!clearOfRoad(b.x,b.z,14+r)) continue;
          const high = r*(.65+(i%4)*.29);
          const rock = {x:b.x,y:-.36,z:b.z,sx:r,sy:high,sz:r*.87,rot:i+j,color:['#516981','#788fa7','#39536d'][j]};
          crags.push(rock,{...rock,y:high*.53-.36,sx:r*.85,sy:high*.52,sz:r*.74,color:'#e3f2ff'});
          shadeAt(b.x,b.z,r*1.27,high*.48);
        }
      }
      trunks.push({x: p.x, y: h * .28, z: p.z, sx: .34, sy: h * .56, sz: .34, color: '#4a3a2f'});
      for (let k = 0; k < 3; k++) {
        pines.push({x: p.x, y: h * (.42 + k * .23), z: p.z, sx: 2.7 - k * .62, sy: alpine ? h*(.53-k*.06) : 2.5 - k * .3, sz: 2.7 - k * .62, rot: i + k, color: k === 2 ? '#f4fbff' : (i % 2 ? '#2f6b58' : '#356f59')});
      }
    }
    if(alpine)for(let j=0;j<180;j++){
      const a=j*2.39996,r=245+Math.cos(j*13)*38;
      const x=Math.sin(a)*r,z=Math.cos(a)*r*.83,h=9+(j*7%17);
      if(!clearOfRoad(x,z,23))continue;
      const w=h*.24;
      pines.push({x,z,y:h*.43,sx:w,sy:h,sz:w,rot:j,color:j%2?'#205566':'#183f53'});
      pines.push({x,z,y:h*.72,sx:w*.58,sy:h*.55,sz:w*.58,rot:j,color:'#a4cfe4'});
    }
    for (let i = 0; i < 240; i++) {
      const d = i * 5;
      for (const side of [-1, 1]) {
        const c = path(d, side * 12.6);
        banks.push({x: c.x, y: .18, z: c.z, sx: 2.4, sy: .62, sz: 5.1, rot: c.yaw, color: i % 2 ? '#ffffff' : '#eaf4fb'});
      }
    }
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      const r = 300 + (i % 4) * 34;
      const dark = theme === 'volcano';
      peaks.push({x: Math.cos(a) * r, y: 26 + (i % 5) * 16, z: Math.sin(a) * r * .82, sx: 36 + (i % 3) * 20, sy: 64 + (i % 4) * 30, sz: 36, rot: a, color: dark ? (i % 2 ? '#4a3a38' : '#3a2f2e') : moon ? (i % 2 ? '#8d8f96' : '#7a7c84') : (i % 2 ? '#f4fbff' : '#e2f1fa')});
    }
    if (alpine) {
      batch(new THREE.DodecahedronGeometry(1),mat('#ffffff',{flatShading:true}),crags);
      // Project static tree and boulder shade into each receiving surface's UVs.
      for (const [surface,radius,aspect] of [[island,236,.78],[turf,228,.78],[world.snowFloor,800,1]]) {
        if (!surface) continue;
        const map = canvasTexture(LOW ? 512 : 1024,LOW ? 512 : 1024,(ctx,w,h)=>{
          ctx.fillStyle='#fff'; ctx.fillRect(0,0,w,h);
          ctx.translate(w/2,h/2); ctx.scale(w/(radius*2),h/(radius*2*aspect));
          for(const a of shade) {
            ctx.save(); ctx.translate(a.x+a.h*.35,a.z+a.h*.32);
            ctx.rotate(.74); ctx.scale(a.r+a.h*.8,a.r);
            const g=ctx.createRadialGradient(0,0,0,0,0,1);
            g.addColorStop(0,'rgba(65,100,151,.62)');
            g.addColorStop(.56,'rgba(91,128,173,.42)');
            g.addColorStop(1,'rgba(123,160,198,0)');
            ctx.fillStyle=g; ctx.fillRect(-1,-1,2,2); ctx.restore();
          }
        });
        surface.material.map=map;
        P3.disposables.push(map);
      }
      // Anchor the ridges below the valley floor and layer broken snow lines.
      for (const m of peaks) {
        m.sy*=.48;m.y=m.sy*.5-7;
        m.color='#ffffff';
        const clearance = 16 + 1.4*Math.max(m.sx,m.sz);
        for(let j=0;j<12 && !clearOfRoad(m.x,m.z,clearance);j++){
          m.x*=1.08; m.z*=1.08;
        }
      }
    }
    /* Volcano: glowing lava pools ring the caldera. */
    if (theme === 'volcano') {
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2 + .3;
        const r = 170 + (i % 3) * 55;
        const lava = new THREE.Mesh(new THREE.CircleGeometry(14 + (i % 3) * 7, 18), new THREE.MeshBasicMaterial({color: i % 2 ? '#ff6a24' : '#ffa347', transparent: true, opacity: .9}));
        lava.rotation.x = -Math.PI / 2;
        lava.position.set(Math.cos(a) * r, .07, Math.sin(a) * r * .82);
        scene.add(lava);
      }
    }
  }
  if (desert) {
    const mesaCount = Math.round(44 * Q);
    for (let i = 0; i < mesaCount; i++) {
      const d = i / mesaCount * SPAN();
      const side = i % 2 ? 1 : -1;
      const far = i % 3 === 0;
      const p = fitIsle(path(d, side * (far ? 62 : 24 + (i % 3) * 7)));
      const h = 14 + (i * 13 % 44);
      mesas.push({x: p.x, y: h / 2 - 1.4, z: p.z, sx: 11 + (i % 3) * 7, sy: h, sz: 11 + (i % 2) * 6, rot: p.yaw, color: ['#a95f3f', '#b8724a', '#8d4f38', '#c4855a'][i % 4]});
      if (i % 4 === 0) {
        const cp = path(d + 9, side * 14);
        cacti.push({x: cp.x, y: 2.1, z: cp.z, sx: .55, sy: 4.2, sz: .55, color: '#4f8a4a'});
      }
    }
    for (let c = 0; c < 32; c++) {
      const cp = path(c / 32 * SPAN() + 20, c % 2 ? 12.5 : -12.5);
      const ch = 3.4 + (c % 3) * .8;
      cacti.push({x: cp.x, y: ch / 2, z: cp.z, sx: .5, sy: ch, sz: .5, color: '#4f8a4a'});
      cacti.push({x: cp.x + cp.nx * .55, y: ch * .68, z: cp.z + cp.nz * .55, sx: .3, sy: 1.1, sz: .3, rx: Math.PI / 2, color: '#4f8a4a'});
    }
  }
  if (city) {
    const planterCount = Math.round(26 * Q);
    for (let i = 0; i < planterCount; i++) {
      const p = fitIsle(path(i / planterCount * SPAN(), i % 2 ? 17 : -17));
      if (!clearOfRoad(p.x, p.z, 4)) continue; // keep planters/bushes off a branch shortcut and its camera line
      planters.push({x: p.x, y: .55, z: p.z, sx: 2.6, sy: 1.1, sz: 1.5, rot: p.yaw, color: '#8f9bb0'});
      bushes.push({x: p.x, y: 1.5, z: p.z, sx: 1.15, sy: .95, sz: 1.15, rot: p.yaw, color: '#5f9a63'});
      if (i % 3 === 0) benches.push({x: p.x + p.nx * 2.8, y: .55, z: p.z + p.nz * 2.8, sx: 2.2, sy: .22, sz: .6, rot: p.yaw, color: '#c8b48a'});
      if (i % 4 === 1) cars.push({x: p.x + p.nx * (i % 2 ? 5.4 : -5.4), y: .8, z: p.z + p.nz * (i % 2 ? 5.4 : -5.4), sx: 3.6, sy: 1.1, sz: 1.9, rot: p.yaw, color: ['#ff7ab8', '#7ce8ff', '#ffd166', '#b9c8e8'][i % 4]});
    }
  }
  if (isle || theme === 'socal') for (let i = 0; i < palmCount; i++) {
    const p = clampIsle(path(i / palmCount * SPAN(), i % 2 ? 20 : -20)); if (!clearOfRoad(p.x,p.z,15)) continue;
    const height = 8 + (i % 3) * 1.6;
    trunks.push({x: p.x, y: height / 2, z: p.z, sx: .34, sy: height, sz: .34});
    for (let j = 0; j < 6; j++) {
      const a = j / 6 * Math.PI * 2 + i;
      fronds.push({x: p.x + Math.cos(a) * 1.8, y: height + .5, z: p.z + Math.sin(a) * 1.8, rot: -a, rx: -.34, color: j % 2 ? '#4d8358' : '#5f9a63'});
    }
  }

  const lampCount = Math.round(70 * Q);
  if (!snow) for (let i = 0; i < lampCount; i++) {
    // Shoreline clamping can move an otherwise safe fixture back onto the track.
    const p = fitIsle(path(i / lampCount * SPAN(), i % 2 ? 16.5 : -16.5)); if (!clearOfRoad(p.x,p.z,13)) continue;
    lamps.push({x: p.x, y: 3.2, z: p.z, sx: .16, sy: 6.4, sz: .16});
    bulbs.push({x: p.x, y: 6.5, z: p.z, sx: .42, sy: .42, sz: .42});
  }

  const rockCount = Math.round(20 * Q);
  for (let i = 0; i < rockCount; i++) {
    const a = i / rockCount * Math.PI * 2;
    rocks.push({x: Math.cos(a) * 288, y: -.3, z: Math.sin(a) * 252, sx: 4 + (i % 3) * 3, sy: 3.2, sz: 4, rot: i});
  }

  const cloudCount = Math.round(18 * Q);
  for (let i = 0; i < cloudCount; i++) {
    const a = i / cloudCount * Math.PI * 2 + .4;
    clouds.push({x: Math.cos(a) * (320 + (i % 3) * 90), y: 118 + (i % 4) * 14, z: Math.sin(a) * (300 + (i % 4) * 70), sx: 22 + (i % 3) * 9, sy: 5, sz: 12 + (i % 2) * 6});
  }

  // Festival bunting strung across the circuit.
  const buntingColours = ['#c5fa4b', '#e87a5e', '#f7f3e3', '#8fd6ff'];
  if (isle || farm) for (let b = 0; b < 8; b++) {
    const p = path(90 + b * 150, 0);
    const cordYaw = Math.atan2(-p.nz, p.nx);
    for (let s = 0; s < 8; s++) {
      const t0 = s / 8, t1 = (s + 1) / 8;
      const o0 = -10 + t0 * 20, o1 = -10 + t1 * 20;
      const y0 = 8.7 - Math.sin(t0 * Math.PI) * 1.4, y1 = 8.7 - Math.sin(t1 * Math.PI) * 1.4;
      cords.push({x: p.x + p.nx * ((o0 + o1) / 2), y: (y0 + y1) / 2, z: p.z + p.nz * ((o0 + o1) / 2), sx: Math.hypot(o1 - o0, y1 - y0), sy: .07, sz: .07, rot: cordYaw, rz: Math.atan2(y1 - y0, o1 - o0)});
    }
    for (const off of [-10, 10]) {
      posts.push({x: p.x + p.nx * off, y: 4.4, z: p.z + p.nz * off, sx: .2, sy: 8.8, sz: .2, rot: p.yaw, color: '#efe7d4'});
    }
    for (let f = 0; f < 11; f++) {
      const t = f / 10, off = -10 + t * 20, sag = Math.sin(t * Math.PI) * 1.4;
      bunting.push({x: p.x + p.nx * off, y: 8.7 - sag - .45, z: p.z + p.nz * off, sx: .55, sy: .8, sz: .06, rot: p.yaw, color: buntingColours[(f + b) % 4]});
    }
  }

  // Tyre stacks on the corner aprons.
  for (let c = 0; c < 4; c++) {
    const p = path(330 + c * 300, c % 2 ? 9.6 : -9.6);
    for (let s = 0; s < 3; s++) tyres.push({x: p.x, y: .22 + s * .38, z: p.z, rot: p.yaw});
  }

  // Landmark towers with lit crowns on the skyline.
  if (city) for (let l = 0; l < 6; l++) {
    /* Same clearance rule as the blocks: a landmark is wider still, so it backs
       off further instead of standing in the middle of a street. */
    const side = l % 2 ? 1 : -1;
    let p = null;
    for (let k = 0; k < 5 && !p; k++) {
      const q = path(l / 6 * SPAN() + 60, side * (55 + k * 14));
      if (clearOfRoad(q.x, q.z, 12 + Math.hypot(12, 12) / 2)) p = q;
    }
    if (!p) continue;
    const height = 42 + l * 3;
    towers.push({x: p.x, y: height / 2 - 1.6, z: p.z, sx: 12, sy: height, sz: 12, rot: p.yaw, color: T.buildings[l % T.buildings.length]});
    crowns.push({x: p.x, y: height - 1.2, z: p.z, sx: 3.4, sy: 1.2, sz: 3.4, rot: p.yaw, color: T.neon[l % T.neon.length]});
  }

  for (let t = 0; t < 3; t++) {
    const seatsPath = path(24 + t * 11, -30 - t * 4);
    seats.push({x: seatsPath.x, y: .6 + t * 1.2, z: seatsPath.z, sx: 30, sy: 1.2, sz: 5, rot: seatsPath.yaw, color: t % 2 ? '#2c4a4b' : '#35585a'});
    for (let k = 0; k < 26; k++) {
      const c = path(16 + k * 1.1, -28 - t * 4);
      crowd.push({x: c.x, y: 1.7 + t * 1.2, z: c.z, sx: .5, sy: .9, sz: .5, rot: c.yaw, color: ['#ffd166', '#ef8354', '#c5fa4b', '#8fd6ff', '#f7f3e3'][k % 5]});
    }
  }

  const ads = [['GOOD VIBES · FAST DELIVERIES', '#0f3a35', '#c5fa4b'], ['NO SLOW LANE', '#182f2a', '#c5fa4b'], [trackInfo[trackIndex].name.toUpperCase(), '#2a1f3a', '#ffb0c8'], ['EXPRESS', '#0f3a35', '#bff7a0'], ['CLOCK OUT', '#2f2a1c', '#ffd479']];
  ads.forEach((ad, i) => {
    const d = 120 + i * 220;
    const side = i % 2 ? 1 : -1;
    /* Billboards sit above the karts but still read as "over the road" if the
       board hangs across a street, so they get the same test. */
    let p = null;
    for (let k = 0; k < 5 && !p; k++) {
      const q = path(d, side * (27 + k * 9));
      if (clearOfRoad(q.x, q.z, 20)) p = q;
    }
    if (!p) return;   // staircase blocks leave no gap: drop the board, never hang it over the road
    const centre = path(d);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(17, 4.4), signMat(ad[0], ad[1], ad[2]));
    board.position.set(p.x, 10.5, p.z);
    board.lookAt(centre.x, 10.5, centre.z);
    if (!cosmicT) scene.add(board);
    for (const off of [-6, 6]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.4, 10, .4), mat('#2b4744'));
      leg.position.set(p.x + p.nx * off * .35, 5, p.z + p.nz * off * .35);
      if (!cosmicT) scene.add(leg);
    }
  });

  const chevronTex = chevronTexture();
  if (isle || farm) {
    world.startGantry = buildStartGantry();

    if (isle) {
      let fp = clampIsle(path(320, -66));
      if (!clearOfRoad(fp.x,fp.z,32)) fp = path(320,-66);
      const centre = path(320);
      const ferris = buildFerrisWheel();
      ferris.group.position.set(fp.x, 18.2, fp.z);
      ferris.group.lookAt(centre.x, 18.2, centre.z);
      world.ferris = ferris;
    }

    const bp = path(150, -86);
    const blimp = buildBlimp();
    blimp.position.set(bp.x, 62, bp.z);
    blimp.rotation.y = bp.yaw + .42;
    blimp.userData.baseY = 62;
    blimp.visible = false; /* Round 26: blimps removed on every track */
    world.blimp = blimp;
  }


  [2, 5, 8].forEach(k => {
    const d = 160 * k + 74, lane = (k % 3 - 1) * 5, p = path(d, lane);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(6, 7.5), new THREE.MeshBasicMaterial({map: chevronTex, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = -p.yaw;
    pad.position.set(p.x, .07, p.z);
    scene.add(pad);
  });

  // Painted road edges, roadside flags, corner boards and a second grandstand:
  // the circuit now reads as a real venue instead of an empty ribbon.
  const edgeLines = [];
  /* Round 20: Cosmic Skyway keeps only lane paint from the shared kit. */
  if (cosmicT) world.batchKeep = new Set([edgeLines, stripes]);
  for (let i = 0; i < 240; i++) {
    const d = i * 5;
    for (const side of [-1, 1]) {
      const e = path(d, side * 9.45);
      edgeLines.push({x: e.x, y: .05, z: e.z, sx: .16, sy: .02, sz: 4.95, rot: e.yaw, color: T.line});
    }
  }
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), edgeLines);

  const flagPosts = [], flagCloth = [];
  for (let i = 0; i < 40; i++) {
    const d = i / 40 * SPAN() + 16;
    const side = i % 2 ? 1 : -1;
    const p = path(d, side * 12.6);
    flagPosts.push({x: p.x, y: 1.9, z: p.z, sx: .11, sy: 3.8, sz: .11, color: '#31544f'});
    flagCloth.push({x: p.x + p.nx * .55, y: 3.55, z: p.z + p.nz * .55, sx: 1.25, sy: .72, sz: .07, rot: p.yaw, color: T.neon[i % T.neon.length]});
  }
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), flagPosts);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff', {roughness: .9}), flagCloth);

  if (!LOW) {
    for (let t = 0; t < 2; t++) {
      const base = path(660 + t * 26, t % 2 ? 24 : -24);
      seats.push({x: base.x, y: .7 + t * 1.1, z: base.z, sx: 22, sy: 1.2, sz: 4.4, rot: base.yaw, color: t % 2 ? '#2c4a4b' : '#35585a'});
      for (let k = 0; k < 18; k++) {
        const c2 = path(652 + t * 26 + k * 1.1, (t % 2 ? 24 : -24) + 1.4);
        crowd.push({x: c2.x, y: 1.8 + t * 1.1, z: c2.z, sx: .5, sy: .9, sz: .5, rot: c2.yaw, color: ['#ffd166', '#ef8354', '#c5fa4b', '#8fd6ff', '#f7f3e3'][k % 5]});
      }
    }
  }

  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), stripes);
  if(!world.batchKeep || world.batchKeep.has(curbs)){
    // Molded curb grooves and scuffed paint in the existing instanced draw.
    const curbMap=canvasTexture(128,256,(ctx,w,h)=>{
      const edge=ctx.createLinearGradient(0,0,w,0);
      for(const [u,v] of [[0,'#666978'],[.07,'#fff'],[.16,'#d9dce2'],[.84,'#eeeff3'],[.94,'#fff'],[1,'#727685']])edge.addColorStop(u,v);
      ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=32){
        ctx.fillStyle='#181b2d66';ctx.fillRect(0,y,w,4);
        ctx.fillStyle='#fff';ctx.fillRect(0,y+4,w,3);
      }
      ctx.fillStyle='#2324343a';
      for(let i=1;i<210;i++)ctx.fillRect(i*37%w,(i*71+i*i)%h,1+i%4,2+i%9);
    });
    P3.disposables.push(curbMap);
    batch(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({map:curbMap,roughness:.62}),curbs);
  }
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), rails);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), posts);
  const facade=facadeTexture(harbor);
  batch(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({map:facade,emissiveMap:harbor?facade:null,emissive:harbor?'#567ab0':'#000000',emissiveIntensity:harbor?.45:0,color:'#ffffff',roughness:.72,metalness:.1}),towers);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), roofs);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff', {emissive: '#8fe0c8', emissiveIntensity: .45}), neon);
  batch(new THREE.CylinderGeometry(.26, .46, 1, 6), mat('#8a6d4c'), trunks);
  batch(new THREE.PlaneGeometry(4.6, 1.2), mat('#ffffff', {side: THREE.DoubleSide}), fronds);
  batch(new THREE.CylinderGeometry(1, 1, 1, 6), mat('#2c4a4c'), lamps);
  batch(new THREE.SphereGeometry(1, 6, 4), mat('#fff3c0', {emissive: '#ffe6a8', emissiveIntensity: 1.1}), bulbs);
  batch(new THREE.DodecahedronGeometry(1), mat('#7f7f76'), rocks);
  batch(new THREE.SphereGeometry(1, 8, 6), mat('#ffe0cd', {emissive: '#ffcbb0', emissiveIntensity: .3, transparent: true, opacity: .92}), clouds);
  const blobs = [];
  for (let i = 0; i < 3; i++) blobs.push({x: path(215 + i * 400).x, y: .06, z: path(215 + i * 400).z, sx: 8, sy: 1, sz: 8});
  for (let i = 0; i < 5; i++) { const p = path(120 + i * 220, i % 2 ? 27 : -27); blobs.push({x: p.x, y: .06, z: p.z, sx: 12, sy: 1, sz: 6, rot: p.yaw}); }
  for (let i = 0; i < palmCount; i += 2) { const p = clampIsle(path(i / palmCount * SPAN(), i % 2 ? 20 : -20)); if (!clearOfRoad(p.x,p.z,15)) continue; blobs.push({x: p.x, y: .06, z: p.z, sx: 5, sy: 1, sz: 5}); }
  batch(new THREE.CircleGeometry(1, 14), new THREE.MeshBasicMaterial({color: '#0b211f', transparent: true, opacity: .2, depthWrite: false}), blobs.map(b => ({...b, sx: b.sx || 1, sy: 1, sz: b.sz || 1, rx: -Math.PI / 2})));

  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), bunting);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#f2e9d6'), cords);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), awnings);
  batch(new THREE.CylinderGeometry(.55, .55, .34, 10), mat('#1e2f2f'), tyres);
  const strata=strataTexture(canvasTexture);
  batch(new THREE.CylinderGeometry(.82,1,1,8),mat('#ffffff',{map:strata,bumpMap:strata,bumpScale:.15,roughness:1}),mesas);
  batch(new THREE.CylinderGeometry(1, 1, 1, 6), mat('#3f7a44'), cacti);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), containers);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff', {emissive: '#7be0ff', emissiveIntensity: .7}), neonPanels);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff', {emissive: '#ffd9a0', emissiveIntensity: .55}), crowns);
  addRaceObjects();

  const blimp = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), mat('#234f46'));
  hull.scale.set(20, 6, 7);
  blimp.add(hull);
  const gondola = new THREE.Mesh(new THREE.BoxGeometry(7, 2.4, 3), mat('#152a25'));
  gondola.position.y = -6.2;
  blimp.add(gondola);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6, 8), mat('#1a3b34'));
  fin.position.x = -18;
  blimp.add(fin);
  const brand = new THREE.Mesh(new THREE.PlaneGeometry(28, 5), signMat('street dealer'));
  brand.position.set(0, 0, 7.2);
  blimp.add(brand);
  blimp.position.set(20, 70, -70);
  blimp.visible = false; /* Round 26: blimps removed on every track */
  scene.add(blimp);
  world.blimp = blimp;

  const skyline = [], buttes = [];
  if (snow || farm || trackIndex===17 || trackIndex===19) {
    // The continuous range is built after the local weather and fog.
  } else if (isle) {
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * Math.PI * 2;
      const r = 380 + (i % 4) * 40;
      buttes.push({x: Math.cos(a) * r, y: 12 + (i % 4) * 8, z: Math.sin(a) * r * .8, sx: 46 + (i % 3) * 26, sy: 26 + (i % 5) * 12, sz: 46, rot: a, color: i % 2 ? '#4f9a63' : '#3f8a58'});
    }
    batch(new THREE.CylinderGeometry(.35, 1, 1, 9), mat('#ffffff'), buttes);
  } else if (desert) {
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * Math.PI * 2;
      const r = 330 + (i % 5) * 30;
      buttes.push({x: Math.cos(a) * r, y: 18 + (i % 4) * 10, z: Math.sin(a) * r * .8, sx: 26 + (i % 3) * 18, sy: 36 + (i % 5) * 16, sz: 26, rot: a, color: i % 2 ? '#8f4b33' : '#a2593c'});
    }
    batch(new THREE.CylinderGeometry(1, 1.15, 1, 8), mat('#ffffff', {map: strata, roughness: 1}), buttes);
  } else {
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * Math.PI * 2;
      const r = 360 + (i % 4) * 26;
      skyline.push({x: Math.cos(a) * r, y: 9 + (i % 5) * 7, z: Math.sin(a) * r * .85, sx: 14 + (i % 3) * 10, sy: 18 + (i % 6) * 14, sz: 14, rot: a, color: '#b9c8e8'});
    }
    batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), skylineFar);
  }

  if (isle) {
    const fw = new THREE.Group();
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(24, .55, 6, 40), mat('#f2efe2', {emissive: '#ffd9a0', emissiveIntensity: .35}));
    fw.add(wheel);
    const spokes = new THREE.InstancedMesh(new THREE.BoxGeometry(.35, 48, .35), mat('#e7e2d2'), 12);
    const cabs = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 2.4, 3), mat('#ffffff', {emissive: '#ffb37a', emissiveIntensity: .45}), 12);
    const helper = new THREE.Object3D(), cabColor = new THREE.Color();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      helper.position.set(0, 0, 0);
      helper.rotation.set(0, 0, a);
      helper.updateMatrix();
      spokes.setMatrixAt(i, helper.matrix);
      helper.position.set(Math.cos(a) * 24, Math.sin(a) * 24, 0);
      helper.rotation.set(0, 0, 0);
      helper.updateMatrix();
      cabs.setMatrixAt(i, helper.matrix);
      cabs.setColorAt(i, cabColor.set(i % 2 ? '#ffb37a' : '#8fd6ff'));
    }
    spokes.instanceMatrix.needsUpdate = true;
    cabs.instanceMatrix.needsUpdate = true;
    fw.add(spokes, cabs);
    const spot = path(150, 250);
    fw.position.set(spot.x, 34, spot.z);
    fw.rotation.y = spot.yaw + Math.PI / 2;
    scene.add(fw);
    world.wheel = fw;
  }

  if (city && T.night) {
    for (let i = 0; i < 4; i++) {
      const p = path(90 + i * 210, i % 2 ? 120 : -120);
      const crane = new THREE.Group();
      const mast = new THREE.Mesh(new THREE.BoxGeometry(3, 44, 3), mat('#2c3b50', {emissive: '#1b2b44', emissiveIntensity: .4}));
      crane.add(mast);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(46, 2.4, 3), mat('#3a4c63'));
      arm.position.set(18, 20, 0);
      crane.add(arm);
      const light = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), new THREE.MeshStandardMaterial({color: '#ff5f5f', emissive: '#ff3b3b', emissiveIntensity: 1.6}));
      light.position.set(0, 23, 0);
      crane.add(light);
      crane.position.set(p.x, 22, p.z);
      crane.rotation.y = p.yaw;
      scene.add(crane);
    }
  }

  if (!city) {
    for (let i = 0; i < 5; i++) {
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(26 + i * 8, 220), new THREE.MeshBasicMaterial({color: T.sun, transparent: true, opacity: .06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
      ray.position.set(-300 + i * 16, 120, -380);
      ray.rotation.z = .35 + i * .04;
      ray.rotation.y = .3;
      scene.add(ray);
    }
  }

  /* ---- signature landmark
     One structure per theme, big enough to see from most of the lap. It gives
     each circuit an identity and a compass bearing: you always know which end of
     the track you are on. Every one is a handful of primitives in a group, so it
     costs one or two draw calls, and the animated ones spin a single group. */
  try {
    const kind = snow ? 'snow' : isle ? 'isle' : farm ? 'farm' : city ? 'city' : night ? 'night' : jungle ? 'jungle' : moon ? 'moon' : 'desert';
    /* Far enough out that no landmark can fill the camera on a hairpin: the
       lighthouse sat close enough to read as a grey slab across the screen. */
    const spot = path(SPAN() * 0.42, 54);
    const g = new THREE.Group();
    g.position.set(spot.x, 0, spot.z);
    g.rotation.y = spot.yaw;
    const add = (geo, colour, x, y, z, sx, sy, sz, ry) => {
      const m = new THREE.Mesh(geo, mat(colour));
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      if (ry) m.rotation.y = ry;
      m.castShadow = false;
      g.add(m);
      return m;
    };
    const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
    if (kind === 'snow') {
      /* Ski lift: two pylons and a line of chairs hanging over the trees. */
      add(cyl, '#dfe9f2', -7, 9, 0, .5, 18, .5);
      add(cyl, '#dfe9f2', 7, 9, 0, .5, 18, .5);
      add(box, '#c8d6e2', 0, 18, 0, 16, .28, .28);
      for (let i = 0; i < 5; i++) add(box, '#ff6b8a', -6 + i * 3, 15.4, 0, .5, .9, .5);
    } else if (kind === 'isle') {
      /* Lighthouse with a lantern room. */
      add(cyl, '#f6f1e2', 0, 7, 0, 1.9, 14, 1.9);
      add(cyl, '#e0453f', 0, 10.4, 0, 2.0, 2.4, 2.0);
      add(cyl, '#f6f1e2', 0, 14.6, 0, 1.2, 2.2, 1.2);
      add(cyl, '#ffd166', 0, 16.2, 0, 1.5, 1.1, 1.5);
    } else if (kind === 'farm') {
      /* Windmill, sails on their own group so they can turn. */
      add(cyl, '#e8dcc0', 0, 8, 0, 2.1, 16, 2.1);
      add(cyl, '#8f3f30', 0, 16.4, 0, 2.4, 1.1, 2.4);
      const sail = new THREE.Group();
      sail.position.set(0, 15.2, 1.9);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(box, mat('#f4efe0'));
        blade.scale.set(.55, 7.2, .2);
        blade.position.y = 3.6;
        const holder = new THREE.Group();
        holder.rotation.z = i * Math.PI / 2;
        holder.add(blade);
        sail.add(holder);
      }
      g.add(sail);
      g.userData.spin = sail;
    } else if (kind === 'city') {
      /* Ad tower: a slab with a glowing face. */
      add(box, '#25313c', 0, 10, 0, 4.6, 20, 4.6);
      add(box, '#7ce8ff', 0, 14.5, 2.4, 3.6, 8, .25);
      add(box, '#ff5aa8', 0, 14.5, -2.4, 3.6, 8, .25);
    } else if (kind === 'moon') {
      /* Moonshot: a survey rocket on its pad. */
      add(cyl, '#d8dde6', 0, 14, 0, 2.2, 28, 2.2);
      add(cyl, '#ff7a59', 0, 29, 0, 2.4, 3.0, 2.4);
      add(cyl, '#8f96a3', 0, 4, 0, 4.6, 2.2, 4.6);
      add(box, '#7de0a8', 9, 6, 0, 4.8, 2.2, 4.8);
    } else if (kind === 'jungle') {
      /* Canopy Run: a timber watchtower among the trees. */
      add(cyl, '#6b4a2f', 0, 8, 0, 1.6, 16, 1.6);
      add(box, '#8a5f3c', 0, 16.6, 0, 7.2, 1.2, 7.2);
      add(box, '#c8b28a', 0, 18.4, 0, 5.0, 2.4, 5.0);
      add(cyl, '#3f7a3a', 0, 20.4, 0, 3.4, 1.6, 3.4);
    } else if (kind === 'night') {
      /* Floodlight pylon over the grid. */
      add(box, '#333d4f', 0, 11, 0, .7, 22, .7);
      add(box, '#eaf6ff', 0, 22.4, 0, 6.4, 1.4, 1.4);
    } else {
      /* Desert: a mesa arch. */
      add(box, '#b3745a', -6, 6, 0, 4, 12, 5);
      add(box, '#b3745a', 6, 6, 0, 4, 12, 5);
      add(box, '#c88b6a', 0, 12.6, 0, 16, 2.4, 5);
    }
    scene.add(g);
    world.landmark = g;
    if (world.landmarks === undefined) world.landmarks = [];
    world.landmarks.push(g);
  } catch (err) {}

  /* ---- Sump Line: an underground storm drain. Walls both sides, a ceiling
     overhead and glowing toxic pools where the water stands. No sky, no city. */
  if (sewer) {
    /* Drips from the ceiling: slow particles falling to the floor. */
    try {
      const COUNT = 90, dp = new Float32Array(COUNT * 3);
      world.dripSeed = [];
      for (let i = 0; i < COUNT; i++) {
        // Spread even the smallest particle budget around the whole lap.
        const q = path(((i*31)%COUNT / COUNT) * SPAN(), ((i % 5) - 2) * 5.2);
        const y = 2 + (i % 7) * 0.9;
        dp[i * 3] = q.x; dp[i * 3 + 1] = y; dp[i * 3 + 2] = q.z;
        world.dripSeed.push({y0: y, speed: 2.2 + (i % 4) * 0.8});
      }
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.BufferAttribute(dp, 3));
      const rain = new THREE.Points(g2, new THREE.PointsMaterial({color: '#c8ffe0', size: .18, transparent: true, opacity: .75, depthWrite: false}));
      rain.frustumCulled = false;
      scene.add(rain);
      world.drips = {pts: rain, count: COUNT, t: 0};
    } catch (err) {}
    const N = 40;
    for (let i = 0; i < N; i++) {
      const seg = path((i / N) * SPAN() + 6, 0);
      const side = i % 2 ? 1 : -1;
      for (const laneOff of [17, -17]) {
        const w = path((i / N) * SPAN() + 6, laneOff);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 7.2, SPAN() / N * 1.15), mat(i % 3 ? '#3b3a34' : '#332f2a'));
        wall.position.set(w.x, 3.6, w.z);
        wall.rotation.y = w.yaw;
        scene.add(wall);
      }
      if (i % 2 === 0) {
        const roof = new THREE.Mesh(new THREE.BoxGeometry(38, 1.1, SPAN() / N * 1.2), mat('#2b2a26'));
        roof.position.set(seg.x, 8.1, seg.z);
        roof.rotation.y = seg.yaw;
        scene.add(roof);
      }
      /* More graffiti: a panel every other segment on both walls, in the drain's
         four tag colours, so the walls read as painted rather than concrete. */
      if (i % 2 === 1) {
        for (const so of [1, -1]) {
          const g2 = path((i / N) * SPAN() + 6, so * 15.6);
          const art2 = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 3.6), mat(['#ff4fa3', '#5fe0ff', '#b6ff3d', '#ffd166'][(i + so) % 4]));
          art2.position.set(g2.x, 2.4 + (i % 3) * 0.8, g2.z);
          art2.rotation.y = g2.yaw + Math.PI / 2 * (so > 0 ? -1 : 1);
          scene.add(art2);
        }
      }
      if (i % 4 === 1) {
        const g = path((i / N) * SPAN() + 6, side * 15.6);
        const art = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.2), mat(['#ff4fa3', '#5fe0ff', '#b6ff3d', '#ffd166'][i % 4]));
        art.position.set(g.x, 3.4, g.z);
        art.rotation.y = g.yaw + Math.PI / 2 * (side > 0 ? -1 : 1);
        scene.add(art);
      }
      if (i % 3 === 0) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, .22, .5), new THREE.MeshBasicMaterial({color: '#9dffb0', transparent: true, opacity: .85, fog: false}));
        const lp = path((i / N) * SPAN() + 6, 0);
        lamp.position.set(lp.x, 7.3, lp.z);
        lamp.rotation.y = lp.yaw;
        scene.add(lamp);
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, SPAN() / N * 1.1, 6), mat('#4a4a40'));
        const pp = path((i / N) * SPAN() + 6, side * 14.2);
        pipe.position.set(pp.x, 6.4, pp.z);
        pipe.rotation.set(Math.PI / 2, pp.yaw, 0);
        scene.add(pipe);
      }
      /* Standing water: a dark sheet with a faint sheen, so the drain reads wet. */
      if (i % 4 === 0) {
        const wp = path((i / N) * SPAN() + 6, side * 12.0);
        const sheet = new THREE.Mesh(new THREE.CircleGeometry(5.2, 16), mat('#0d1a16'));
        sheet.rotation.x = -Math.PI / 2;
        sheet.position.set(wp.x, 0.035, wp.z);
        scene.add(sheet);
        const sheen = new THREE.Mesh(new THREE.CircleGeometry(3.4, 16), new THREE.MeshBasicMaterial({color: '#9dffb0', transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false}));
        sheen.rotation.x = -Math.PI / 2;
        sheen.position.set(wp.x, 0.045, wp.z);
        scene.add(sheen);
        (world.puddles = world.puddles || []).push({m: sheen, phase: i});
      }
      if (i % 5 === 2) {
        const pool = new THREE.Mesh(new THREE.CircleGeometry(4.4, 12), new THREE.MeshBasicMaterial({color: '#7dff3f', transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false}));
        pool.rotation.x = -Math.PI / 2;
        const t = path((i / N) * SPAN() + 6, side * 12.5);
        pool.position.set(t.x, 0.06, t.z);
        scene.add(pool);
      }
    }
  }

  /* ---- Moonshot: regolith, craters, a survey crew and their ships. The snow
     theme used to dress this level because "moon" counted as snow, which is why
     it looked like Frostbite with the lights off. */
  if (moon) {
    world.moonShips = [];
    /* Five hidden data probes: on the verge, not the racing line, spread round
       the lap. Collected by driving close to one. */
    world.probes = [];
    const PROBE_AT = [[188, 9.6], [404, -9.4], [612, 9.8], [838, -9.6], [1042, 9.5]];
    PROBE_AT.forEach(([d, lane], i) => {
      const c = path(d, lane);
      const g = new THREE.Group();
      g.position.set(c.x, 0, c.z);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 1.7, 6), mat('#b9c0cc'));
      stem.position.y = 0.85; g.add(stem);
      const pod = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), mat('#8ff0ff', {emissive: '#3fd8ff', emissiveIntensity: .8}));
      pod.position.y = 2.0; g.add(pod);
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 16), new THREE.MeshBasicMaterial({color: '#8ff0ff', transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false}));
      halo.position.y = 2.0; g.add(halo);
      scene.add(g);
      world.probes.push({i, d, lane, g, pod, halo});
    });

    /* Craters: a shallow ring of segments, never inside 20 units of the line. */
    for (let i = 0; i < 9; i++) {
      const c = path(i / 9 * SPAN() + 22, i % 2 ? 26 + (i % 3) * 7 : -(26 + (i % 3) * 7));
      const segs = 12;
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 1.6), mat('#9a9da6'));
        rim.position.set(c.x + Math.cos(a) * 6.2, 0.5, c.z + Math.sin(a) * 6.2);
        rim.rotation.y = -a;
        scene.add(rim);
      }
      const floor = new THREE.Mesh(new THREE.CircleGeometry(5.6, 14), mat('#6f727b'));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(c.x, 0.07, c.z);
      scene.add(floor);
    }
    /* Alien survey crew: three of them, tending equipment by the track. */
    for (let i = 0; i < 12; i++) {
      const c = path(i / 12 * SPAN() + 40, (i % 2 ? 1 : -1) * (15 + (i % 4) * 3));
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.0, 4, 8), mat('#7de0a8'));
      body.position.set(c.x, 1.0, c.z);
      scene.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), mat('#9bf7c4'));
      head.position.set(c.x, 2.1, c.z);
      scene.add(head);
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat('#101418'));
      eyeL.position.set(c.x - 0.22, 2.16, c.z + 0.5);
      scene.add(eyeL);
      const eyeR = eyeL.clone(); eyeR.position.x = c.x + 0.22;
      scene.add(eyeR);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5), mat('#cfd3da'));
      mast.position.set(c.x + 1.1, 1.2, c.z + 0.4);
      scene.add(mast);
      const dish = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6, 0, Math.PI), mat('#e8ecf2'));
      dish.position.set(c.x + 1.1, 2.5, c.z + 0.4);
      dish.rotation.z = Math.PI * 0.35;
      scene.add(dish);
    }
    /* Space sky: a fixed star field and three worlds hanging over the horizon.
       They sit far outside the play area, so nothing here can be driven into. */
    try {
      const STAR = 1400, sp = new Float32Array(STAR * 3);
      for (let i = 0; i < STAR; i++) {
        const a = Math.random() * Math.PI * 2, e = Math.acos(Math.min(1, Math.max(-1, Math.random() * 1.1 - 0.05))), r = 760;
        sp[i * 3] = Math.sin(e) * Math.cos(a) * r;
        sp[i * 3 + 1] = Math.cos(e) * r * 0.9 + 120;
        sp[i * 3 + 2] = Math.sin(e) * Math.sin(a) * r;
      }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      const stars = new THREE.Points(bg, new THREE.PointsMaterial({color: '#dfe8ff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: .9, fog: false, depthWrite: false}));
      stars.frustumCulled = false;
      scene.add(stars);

      const worlds = [
        {x: -420, y: 240, z: -560, r: 78, colour: '#c98a6a', ring: true},
        {x: 520, y: 300, z: -380, r: 52, colour: '#6a8fd8', ring: false},
        {x: 120, y: 340, z: -700, r: 34, colour: '#d8c48a', ring: false}
      ];
      world.planets = [];
      for (const w of worlds) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(w.r, 20, 14), new THREE.MeshBasicMaterial({color: w.colour, fog: false}));
        p.position.set(w.x, w.y, w.z);
        scene.add(p);
        if (w.ring) {
          const ring = new THREE.Mesh(new THREE.RingGeometry(w.r * 1.35, w.r * 2.0, 40), new THREE.MeshBasicMaterial({color: '#e8d6b8', transparent: true, opacity: .55, side: THREE.DoubleSide, fog: false}));
          ring.position.copy(p.position);
          ring.rotation.set(1.15, 0.3, 0.2);
          scene.add(ring);
          world.planets.push(p);
        }
      }
    } catch (err) {}

    /* Ships: saucers that hang over the regolith and drift. */
    for (let i = 0; i < 10; i++) {
      const c = path(i / 10 * SPAN() + 90, (i % 2 ? 1 : -1) * (38 + (i % 3) * 12));
      const scale = 0.7 + (i % 3) * 0.45;
      const hulk = new THREE.Mesh(new THREE.SphereGeometry(4.2 * scale, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#b9c0cc'));
      hulk.position.set(c.x, 16 + (i % 4) * 5, c.z);
      hulk.rotation.x = Math.PI;
      scene.add(hulk);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(4.6 * scale, 3.2 * scale, 1.1, 16), mat('#7b8391'));
      rim.position.set(c.x, 15.4 + (i % 4) * 5, c.z);
      scene.add(rim);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.7 * scale, 12, 8), mat('#8ff0ff', {emissive: '#3fd8ff', emissiveIntensity: .5}));
      dome.position.set(c.x, 16.4 + (i % 4) * 5, c.z);
      scene.add(dome);
      world.moonShips.push({g: rim, base: 15.4 + (i % 4) * 5, phase: i * 1.3});
    }
  }
  /* ---- SoCal Shore: boardwalk, skate park, a small carnival and bleached
     stucco buildings. It shares the beach palette with Coral Cay, so without its
     own dressing the two read as the same place. Gated on key + theme so only
     this circuit gets it. */
  if (T.key === 'socal' && theme === 'beach') {
    for (let i = 0; i < 16; i++) {
      const p = path((i / 16) * SPAN() + 12, i % 2 ? 26 : -26);
      /* boardwalk decking */
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.6, .18, 5.4), mat(i % 2 ? '#c9a97a' : '#d8bb8c'));
      plank.position.set(p.x, .12, p.z);
      plank.rotation.y = p.yaw;
      scene.add(plank);
      /* sun-bleached stucco with an awning */
      if (i % 4 === 0) {
        const hut = new THREE.Mesh(new THREE.BoxGeometry(7, 4.6, 6), mat(['#f2e6d0', '#e8d6c0', '#f6e8d8'][i % 3]));
        hut.position.set(p.x + (i % 8 === 0 ? 5 : -5), 2.3, p.z);
        hut.rotation.y = p.yaw;
        scene.add(hut);
        const awn = new THREE.Mesh(new THREE.BoxGeometry(7.4, .3, 2.4), mat(i % 8 === 0 ? '#ff7a59' : '#31d6c4'));
        awn.position.set(p.x + (i % 8 === 0 ? 5 : -5), 3.4, p.z + 3.2);
        awn.rotation.y = p.yaw;
        scene.add(awn);
      }
      /* skate ramps */
      if (i % 5 === 2) {
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 3.2), mat('#b9b2a4'));
        ramp.position.set(p.x, 1.3, p.z);
        ramp.rotation.set(0, p.yaw, 0);
        ramp.rotation.z = 0.42;
        scene.add(ramp);
      }
    }
    /* carnival: a ferris wheel and a striped tent */
    const cw = path(SPAN() * 0.55, 40);
    try {
      const wheel = new THREE.Group();
      wheel.position.set(cw.x, 9, cw.z);
      for (let a = 0; a < 6; a++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(.18, 16, .18), mat('#f6f1e2'));
        spoke.rotation.z = a * Math.PI / 6;
        wheel.add(spoke);
      }
      const rim = new THREE.Mesh(new THREE.TorusGeometry(8, .22, 6, 24), mat('#ff7a59'));
      wheel.add(rim);
      scene.add(wheel);
      world.socalWheel = wheel;
      const tent = new THREE.Mesh(new THREE.ConeGeometry(6, 5, 8), mat('#ff9ec4'));
      const tp = path(SPAN() * 0.55 + 30, 34);
      tent.position.set(tp.x, 2.5, tp.z);
      scene.add(tent);
    } catch (err) {}
  }

  /* ---- coastal dressing: umbrellas, deck chairs, gulls and far islands. The
     ocean levels read as a beach rather than a ring of sand with a horizon. */
  if (isle || theme === 'socal' || theme === 'beach') {
    for (let i = 0; i < 10; i++) {
      const p = path(i / 10 * SPAN() + 40, i % 2 ? 30 : -30);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 3.2, 6), mat('#f4f0e2'));
      pole.position.set(p.x, 1.6, p.z);
      scene.add(pole);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(2.9, 1.1, 8), mat(['#ff7a59', '#31d6c4', '#ffd166', '#ff9ec4'][i % 4]));
      shade.position.set(p.x, 3.4, p.z);
      scene.add(shade);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.2, .18, .9), mat('#ffffff'));
      bed.position.set(p.x + 2.6, .5, p.z + 1.4);
      bed.rotation.y = p.yaw;
      scene.add(bed);
    }
    /* Gulls: a handful of slow circling birds over the water. */
    try {
      world.shoreGulls = [];
      for (let i = 0; i < 6; i++) {
        const base = path((i / 6) * SPAN() + 90, i % 2 ? 70 : -70);
        const bird = new THREE.Group();
        const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, .12, .5), mat('#f7fbff'));
        bird.add(wing);
        bird.position.set(base.x, 22 + i * 3, base.z);
        scene.add(bird);
        world.shoreGulls.push({g: bird, cx: base.x, cz: base.z, r: 14 + i * 3, y: 22 + i * 3, phase: i});
      }
    } catch (err) {}
    /* Far islands on the horizon, beyond the fog line. */
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      const isl = new THREE.Mesh(new THREE.ConeGeometry(70, 26, 6), mat('#2f6b58'));
      isl.position.set(Math.cos(a) * 620, 6, Math.sin(a) * 620);
      scene.add(isl);
    }
  }

  /* ---- theme set dressing: the props that make each level read as its own
     place instead of a recolour of the last one ---- */
  if (farm) {
    for (let i = 0; i < 8; i++) {
      const p = clampIsle(path(i / 8 * SPAN() + 40, i % 2 ? 56 + (i % 3) * 9 : -(56 + (i % 3) * 9))); if (!clearOfRoad(p.x,p.z,16)) continue;
      if (i % 2 === 0) {
        /* The barn body and its wide roof slab were the large red-orange mass
           sitting beside the racing line — from the cockpit it read as a wall
           across the track. Harvest Loop keeps its silos, bales, crops and
           fences; the barns are gone rather than moved, since every position
           within sight of the road still read as a barrier. */
      } else {
        silos.push({x: p.x, y: 7, z: p.z, sx: 3.4, sy: 14, sz: 3.4, rot: p.yaw, color: '#e8dcc0'});
        silos.push({x: p.x, y: 14.4, z: p.z, sx: 3.6, sy: 1.6, sz: 3.6, rot: p.yaw, color: '#b9a06a'});
      }
    }
    for (let i = 0; i < 44; i++) {
      const p = clampIsle(path(i / 44 * SPAN() + 12, i % 2 ? 46 : -46)); if (!clearOfRoad(p.x,p.z,27)) continue;
      crops.push({x: p.x, y: .18, z: p.z, sx: 28, sy: .36, sz: 9, rot: p.yaw + (i % 2 ? .22 : -.22), color: i % 3 ? '#c8b45a' : '#8fbf5a'});
    }
    for (let i = 0; i < 40; i++) {
      const p = path(i / 40 * SPAN() + 24, i % 2 ? 20 : -20);
      bales.push({x: p.x, y: 1, z: p.z, sx: 2.2, sy: 2, sz: 2.2, rot: p.yaw, rx: Math.PI / 2, color: '#e0c46a'});
      if (i % 2) bales.push({x: p.x + 2.5, y: 1, z: p.z, sx: 2.2, sy: 2, sz: 2.2, rot: p.yaw, rx: Math.PI / 2, color: '#d8b95c'});
    }
    for (let i = 0; i < 120; i++) {
      const p = path(i / 120 * SPAN(), i % 2 ? 15.4 : -15.4);
      fences.push({x: p.x, y: .9, z: p.z, sx: .16, sy: 1.8, sz: .16, rot: p.yaw, color: '#c8b48a'});
      if (i % 2 === 0) fences.push({x: p.x, y: 1.35, z: p.z, sx: .1, sy: .16, sz: 3.4, rot: p.yaw, color: '#d8c8a0'});
    }
  }
  if (isle) {
    for (let i = 0; i < 6; i++) {
      const p = clampIsle(path(i / 6 * SPAN() + 60, i % 2 ? 42 : -42)); if (!clearOfRoad(p.x,p.z,17)) continue;
      huts.push({x: p.x, y: 2.2, z: p.z, sx: 6, sy: 4.4, sz: 5, rot: p.yaw, color: '#ffe6c8'});
      huts.push({x: p.x, y: 5.1, z: p.z, sx: 7.2, sy: 1.2, sz: 6.2, rot: p.yaw, color: '#ff7a59'});
    }
    for (let i = 0; i < 14; i++) {
      const p = clampIsle(path(120 + i * 80, i % 2 ? 54 : -54)); if (!clearOfRoad(p.x,p.z,16)) continue;
      planks.push({x: p.x, y: .35, z: p.z, sx: 8, sy: .3, sz: 2.2, rot: p.yaw, color: '#c8a878'});
    }
  }
  /* Beach: parasols and a lifeguard tower along the sand. */
  if (theme === 'beach') {
    for (let i = 0; i < 14; i++) {
      const p = clampIsle(path(i / 14 * SPAN() + 26, i % 2 ? 40 : -40)); if (!clearOfRoad(p.x,p.z,15)) continue;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, 3.4, 6), mat('#f2e6d0'));
      pole.position.set(p.x, 1.7, p.z);
      scene.add(pole);
      const top = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.5, 10), mat(['#ff7a59', '#ffd166', '#31d6c4', '#ff9ec4'][i % 4]));
      top.position.set(p.x, 3.5, p.z);
      scene.add(top);
    }
  }
  /* Jungle: broad canopy trees crowding the road. */
  if (theme === 'jungle') {
    /* Trees were at 30 units and island-clamped, which pulled the biggest ones
       onto the racing line — the tree standing in the middle of the road at the
       start of Canopy Run. They now sit clear at 40, unclamped. */
    /* Understory: fern clumps, fallen logs, boulders and drifting fireflies, so
       the treeline reads as jungle rather than a row of green spheres. */
    for (let i = 0; i < 30; i++) {
      const side = i % 2 ? 1 : -1;
      const p = path(i / 30 * SPAN() + 9, side * (17 + (i % 5) * 5.5));
      if (i % 3 === 0) {
        const fern = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.1, 7), mat(i % 2 ? '#2f6b3a' : '#3f8a48'));
        fern.position.set(p.x, 0.55, p.z);
        fern.rotation.y = i;
        scene.add(fern);
        (world.jungleSway = world.jungleSway || []).push({m: fern, phase: i * 0.7, amp: 0.10});
      } else if (i % 3 === 1) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 5.5, 7), mat('#4a3a2a'));
        log.position.set(p.x, 0.55, p.z);
        log.rotation.set(0, p.yaw + 1.2, Math.PI / 2);
        scene.add(log);
      } else {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), mat('#6b7370'));
        rock.position.set(p.x, 0.5, p.z);
        rock.rotation.set(i, i * 2, 0);
        scene.add(rock);
      }
    }
    world.jungleSway = [];
    /* Dappled sunlight: soft additive shafts leaning through the canopy, and
       pale pools of light on the ground under them. Both sit off the tarmac. */
    for (let i = 0; i < 7; i++) {
      const p = path(i / 7 * SPAN() + 30, i % 2 ? 26 : -26);
      const shaft = new THREE.Mesh(
        new THREE.PlaneGeometry(9, 34),
        new THREE.MeshBasicMaterial({color: '#dfffc4', transparent: true, opacity: .055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide})
      );
      shaft.position.set(p.x, 17, p.z);
      shaft.rotation.set(-0.22, p.yaw + 0.5, 0.12);
      scene.add(shaft);
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(4.6, 12),
        new THREE.MeshBasicMaterial({color: '#eaffd0', transparent: true, opacity: .10, blending: THREE.AdditiveBlending, depthWrite: false})
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(p.x, 0.06, p.z);
      scene.add(pool);
    }
    /* Fireflies: a small drifting point cloud hugging the treeline. */
    try {
      const count = 70, pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const p = path((i / count) * SPAN(), (i % 2 ? 1 : -1) * (15 + (i % 7) * 2.6));
        pos[i * 3] = p.x; pos[i * 3 + 1] = 1.2 + (i % 5) * 0.5; pos[i * 3 + 2] = p.z;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const flies = new THREE.Points(g, new THREE.PointsMaterial({color: '#eaff9e', size: .5, transparent: true, opacity: .85, depthWrite: false}));
      flies.frustumCulled = false;
      scene.add(flies);
      world.fireflies = {pts: flies, base: pos.slice(0)};
    } catch (err) {}
    for (let i = 0; i < 24; i++) {
      const p = path(i / 24 * SPAN() + 14, i % 2 ? 40 : -40);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.5, .85, 9, 7), mat('#4a3a2a'));
      trunk.position.set(p.x, 4.5, p.z);
      scene.add(trunk);
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(5.4, 10, 8), mat(i % 2 ? '#2f6b3a' : '#3a7d42'));
      canopy.position.set(p.x, 10.8, p.z);
      scene.add(canopy);
      (world.jungleSway = world.jungleSway || []).push({m: canopy, phase: i * 0.5, amp: 0.04});
    }
  }
  /* ---- theme props -------------------------------------------------------
     Everything here is static geometry batched into instanced meshes, placed
     off the racing line with the same verge sampling the trees use. No per-frame
     work: the props exist to make each circuit legible at speed, not to animate. */
  if (snow && T.key === 'snow') {
    const men = Math.round(14 * Q);
    for (let i = 0; i < men; i++) {
      const d = (i + 0.5) / men * SPAN();
      const side = i % 2 ? 1 : -1;
      const p = fitIsle(path(d, side * (18 + (i % 3) * 5)));
      const s0 = 0.9 + (i % 3) * 0.15;
      snowMen.push({x: p.x, y: s0 * 0.75, z: p.z, sx: s0 * 1.05, sy: s0 * 0.95, sz: s0 * 1.05, rot: i, color: '#f7fbff'});
      snowMen.push({x: p.x, y: s0 * 1.75, z: p.z, sx: s0 * 0.78, sy: s0 * 0.72, sz: s0 * 0.78, rot: i, color: '#f7fbff'});
      snowMen.push({x: p.x, y: s0 * 2.45, z: p.z, sx: s0 * 0.56, sy: s0 * 0.52, sz: s0 * 0.56, rot: i, color: '#ffffff'});
      snowNoses.push({x: p.x, y: s0 * 2.42, z: p.z, sx: 0.1, sy: 0.34, sz: 0.1, rot: i, rx: Math.PI / 2, color: '#ff8a2b'});
    }
    const peng = Math.round(10 * Q);
    for (let i = 0; i < peng; i++) {
      const d = (i + 0.35) / peng * SPAN();
      const side = i % 2 ? -1 : 1;
      const p = fitIsle(path(d, side * (21 + (i % 4) * 4)));
      const h = 0.85 + (i % 2) * 0.12;
      penguins.push({x: p.x, y: h * 0.85, z: p.z, sx: h * 0.5, sy: h * 0.95, sz: h * 0.5, rot: i * 1.7, color: '#20303c'});
      pengBellies.push({x: p.x, y: h * 0.8, z: p.z + 0.18, sx: h * 0.34, sy: h * 0.7, sz: h * 0.3, rot: i * 1.7, color: '#f2f7fb'});
      pengBeaks.push({x: p.x, y: h * 1.32, z: p.z + 0.34, sx: 0.07, sy: 0.16, sz: 0.07, rot: 0, rx: Math.PI / 2, color: '#ffb038'});
    }
    for (let i = 0; i < 42; i++) {
      const d = i * (SPAN() / 42);
      const side = i % 2 ? 1 : -1;
      const p = path(d, side * 13.6);
      icicles.push({x: p.x, y: 1.35 + (i % 3) * 0.2, z: p.z, sx: 0.16, sy: 0.5 + (i % 4) * 0.16, sz: 0.16, rot: p.yaw, color: '#cdeeff'});
    }
    /* A ski-lift on the far side: pylons, a cable run and empty chairs. */
    const liftCount = 7;
    let prev = null;
    for (let i = 0; i < liftCount; i++) {
      const d = (i + 0.5) / liftCount * SPAN();
      const p = fitIsle(path(d, -46));
      const h = 13;
      pylons.push({x: p.x, y: h / 2, z: p.z, sx: 0.55, sy: h, sz: 0.55, rot: p.yaw, color: '#5d6b72'});
      chairs.push({x: p.x, y: h + 0.15, z: p.z, sx: 2.2, sy: 0.12, sz: 0.5, rot: p.yaw, color: '#2b3a44'});
      if (prev) {
        const mx = (p.x + prev.x) / 2, mz = (p.z + prev.z) / 2;
        const len = Math.hypot(p.x - prev.x, p.z - prev.z);
        cables.push({x: mx, y: h + 0.5, z: mz, sx: len, sy: 0.08, sz: 0.08, rot: Math.atan2(p.x - prev.x, p.z - prev.z), color: '#202a30'});
      }
      prev = p;
    }
    /* Barrels left out in the snow, half buried. */
    for (let i = 0; i < 12; i++) {
      const d = (i + 0.2) / 12 * SPAN();
      const side = i % 2 ? 1 : -1;
      const p = fitIsle(path(d, side * (15 + (i % 3) * 3)));
      buried.push({x: p.x, y: -0.15, z: p.z, sx: 0.6, sy: 1.3, sz: 0.6, rot: i, color: '#8d5a33'});
    }
  }

  if (city && (T.key === 'city' || T.key === 'night')) {
    /* Distant skyline: tall, flat silhouettes well beyond the near blocks, so
       the circuit reads as running through a city rather than past sheds. */
    const n = Math.round(26 * Q);
    for (let i = 0; i < n; i++) {
      const d = (i + 0.5) / n * SPAN();
      const side = i % 2 ? 1 : -1;
      const p = fitIsle(path(d, side * (95 + (i % 4) * 18)));
      const h = 34 + (i * 13 % 46);
      skylineFar.push({x: p.x, y: h / 2 - 2, z: p.z, sx: 10 + (i % 3) * 4, sy: h, sz: 10 + (i % 2) * 5, rot: p.yaw, color: T.key === 'night' ? '#141d26' : '#3d4d55'});
      if (T.key === 'night' && i % 2 === 0) {
        skylineLitFar.push({x: p.x, y: h * 0.62, z: p.z, sx: 8, sy: 1.1, sz: 0.4, rot: p.yaw, color: T.neon[i % T.neon.length]});
      }
    }
  }

  if (T.key === 'tokyo') {
    /* Torii gates down the verge: two posts, a lintel and a cap beam. */
    const n = 8;
    for (let i = 0; i < n; i++) {
      const d = (i + 0.5) / n * SPAN();
      const side = i % 2 ? 1 : -1;
      const p = path(d, side * 13.5);
      const span = 4.6, h = 4.4;
      const ix = p.nx, iz = p.nz;   /* lateral unit vector */
      toriiPosts.push({x: p.x - ix * span / 2, y: h / 2, z: p.z - iz * span / 2, sx: 0.42, sy: h, sz: 0.42, rot: p.yaw, color: '#c2402a'});
      toriiPosts.push({x: p.x + ix * span / 2, y: h / 2, z: p.z + iz * span / 2, sx: 0.42, sy: h, sz: 0.42, rot: p.yaw, color: '#c2402a'});
      toriiBeams.push({x: p.x, y: h - 0.25, z: p.z, sx: span + 1.4, sy: 0.34, sz: 0.5, rot: p.yaw, color: '#c2402a'});
      toriiBeams.push({x: p.x, y: h + 0.35, z: p.z, sx: span + 2.2, sy: 0.26, sz: 0.42, rot: p.yaw, color: '#1d2228'});
    }
  }

  /* Gate arches over the road, in each level's own colours. */
  const archColours = snow ? ['#bfe8ff', '#ffffff'] : isle ? ['#ff7a59', '#25d9c4'] : city ? ['#ffd166', '#7a5cff'] : ['#ffd166', '#e2603f'];
  /* Jungle runs without these: the half-torus arches sit across the road here
     and read as a divider rather than a gate. */
  if (theme !== 'jungle') {
    for (let a = 0; a < 2; a++) {
      const p = path(320 + a * 480, 0);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(10.5, 2.2, 6, 22, Math.PI), mat(archColours[a % 2]));
      arch.position.set(p.x, p.y || 0, p.z);
      arch.rotation.y = p.yaw;
      scene.add(arch);
    }
  }

  batch(new THREE.ConeGeometry(1, 1, 7), mat('#ffffff'), pines);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), banks);
  if (theme === 'snow') {
    const ridge = new THREE.CylinderGeometry(.019,1,1,19,9,true).toNonIndexed();
    const pos = ridge.attributes.position, colors = [];
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),t=pos.getY(i)+.5;
      const a=Math.atan2(z,x);
      const wave=Math.sin(5*a+2*t)*.15+Math.cos(3*a)*.17;
      pos.setXYZ(i,x*(1+wave)+.22*t*t,t-.5+t*(1-t)*wave,z*(1+wave));
      const snowLine=t+wave*.42+.085*Math.sin(a*11+3*t);
      const c=new THREE.Color(snowLine>.64?'#e5f5ff':snowLine>.47?'#91b9df':snowLine>.26?'#527298':'#293f63');
      c.multiplyScalar(.83+.15*Math.cos(7*a+2*t));
      colors.push(c.r,c.g,c.b);
    }
    ridge.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    ridge.computeVertexNormals();
    batch(ridge,mat('#ffffff',{vertexColors:true,flatShading:true,side:THREE.DoubleSide}),peaks);
  } else batch(new THREE.CylinderGeometry(.08, 1, 1, 7), mat('#ffffff'), peaks);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), planters);
  batch(new THREE.SphereGeometry(1, 7, 5), mat('#ffffff'), bushes);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), benches);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), cars);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), barns);
  batch(new THREE.CylinderGeometry(1, 1, 1, 12), mat('#ffffff'), silos);
  batch(new THREE.CylinderGeometry(1, 1, 1, 10), mat('#ffffff'), bales);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), fences);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), crops);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), huts);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), planks);
  batch(new THREE.SphereGeometry(1, 8, 6), mat('#ffffff'), snowMen);
  batch(new THREE.ConeGeometry(1, 1, 6), mat('#ffffff'), snowNoses);
  batch(new THREE.SphereGeometry(1, 7, 6), mat('#ffffff'), penguins);
  batch(new THREE.SphereGeometry(1, 7, 6), mat('#ffffff'), pengBellies);
  batch(new THREE.ConeGeometry(1, 1, 5), mat('#ffffff'), pengBeaks);
  batch(new THREE.ConeGeometry(1, 1, 5), mat('#ffffff'), icicles);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), pylons);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), chairs);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), cables);
  batch(new THREE.CylinderGeometry(1, 1, 1, 10), mat('#ffffff'), buried);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), skyline);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), skylineLitFar);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), toriiPosts);
  batch(new THREE.BoxGeometry(1, 1, 1), mat('#ffffff'), toriiBeams);

  addTrackDetail(T, {snow, city, isle, farm, desert});
  addTrackZones();
  p4Depth(T);
  p5SoftClouds(T);
  p5BlimpDress();
  }

  /* Oil slicks: a small pool of flat decals reused for whatever is on the road. */
  world.oils = [];
  for (let i = 0; i < 4; i++) {
    const slick = new THREE.Mesh(
      new THREE.CircleGeometry(2.5, 22),
      new THREE.MeshStandardMaterial({color: '#0b0d16', roughness: .18, metalness: .55, transparent: true, opacity: .92, depthWrite: false})
    );
    slick.rotation.x = -Math.PI / 2;
    slick.visible = false;
    scene.add(slick);
    world.oils.push(slick);
  }

  /* Dynamite: a bundle of red sticks with a fuse, dropped on the road. */
  world.dynamites = [];
  for (let i = 0; i < 4; i++) {
    const bundle = new THREE.Group();
    const stickMat = new THREE.MeshStandardMaterial({color: '#c9302c', roughness: .55, emissive: '#3a0805', emissiveIntensity: .5});
    const bandMat = new THREE.MeshStandardMaterial({color: '#1a1a1a', roughness: .7});
    for (let k = 0; k < 3; k++) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, 1.05, 8), stickMat);
      stick.rotation.z = Math.PI / 2;
      stick.position.set(0, .18 + k * .02, -.26 + k * .26);
      bundle.add(stick);
    }
    const band = new THREE.Mesh(new THREE.BoxGeometry(.28, .1, .82), bandMat);
    band.position.y = .18;
    bundle.add(band);
    /* The blinking cap is what tells a chasing player it is about to go off. */
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(.16, 10, 8),
      new THREE.MeshBasicMaterial({color: '#ffd166', transparent: true, opacity: .95, depthWrite: false, toneMapped: false})
    );
    cap.position.set(.62, .18, 0);
    bundle.add(cap);
    bundle.userData.cap = cap;
    bundle.visible = false;
    scene.add(bundle);
    world.dynamites.push(bundle);
  }

  /* Round 5 (build j): fire explosion built from camera-facing sprites: white/yellow core, flickering flames that
     billow upward, sparks/embers, and dark smoke puffs that rise and fade. Presentation only. */
  const fxCanvas = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([o, col]) => grd.addColorStop(o, col)); g.fillStyle = grd; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };
  const flameTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 96; const g = c.getContext('2d');
    /* Flame silhouette: rounded base, sides tapering to a tip at the top, soft edges. */
    g.filter = 'blur(3px)';
    const blob = (x, y, r, col) => { const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, col); grd.addColorStop(.6, col.replace(/,[\d.]+\)$/, ',.75)')); grd.addColorStop(1, col.replace(/,[\d.]+\)$/, ',0)')); g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    blob(32, 66, 26, 'rgba(214,40,6,1)'); blob(32, 62, 22, 'rgba(240,80,10,1)');
    blob(32, 50, 16, 'rgba(255,120,16,1)'); blob(32, 38, 10, 'rgba(255,150,24,1)'); blob(32, 28, 6, 'rgba(255,176,40,1)');
    blob(32, 68, 15, 'rgba(255,214,70,1)'); blob(32, 70, 9, 'rgba(255,250,215,1)');
    return new THREE.CanvasTexture(c); })();
  const smokeTex = fxCanvas([[0, 'rgba(255,255,255,.85)'], [.55, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]);
  const sparkTex = fxCanvas([[0, 'rgba(255,255,255,1)'], [.35, 'rgba(255,220,120,.9)'], [1, 'rgba(255,120,20,0)']]);
  const mkSprite = (tex, blend, order) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, opacity: 0, depthWrite: false, blending: blend, fog: false, toneMapped: false}));
    sp.renderOrder = order; sp.frustumCulled = false; sp.visible = false; return sp; };
  world.blasts = [];
  for (let i = 0; i < 4; i++) {
    const grp = new THREE.Group();
    grp.core = mkSprite(flameTex, THREE.AdditiveBlending, 1002); grp.add(grp.core);
    grp.flames = []; for (let j = 0; j < 7; j++) { const f = mkSprite(flameTex, THREE.NormalBlending, 1001); grp.flames.push(f); grp.add(f); }
    grp.sparks = []; for (let j = 0; j < 12; j++) { const f = mkSprite(sparkTex, THREE.AdditiveBlending, 1003); grp.sparks.push(f); grp.add(f); }
    grp.smoke = []; for (let j = 0; j < 4; j++) { const f = mkSprite(smokeTex, THREE.NormalBlending, 1000); grp.smoke.push(f); grp.add(f); }
    grp.visible = false; scene.add(grp); world.blasts.push(grp);
  }


  world.shotPools = {green:[],canister: [], shell: [], banana: []};
  ['green','canister', 'shell', 'banana'].forEach(kind => {
    for (let i = 0; i < 4; i++) {
      const mesh = makeShotMesh(kind);
      mesh.visible = false;
      scene.add(mesh);
      world.shotPools[kind].push(mesh);
    }
  });
  world.rearCast = null;
  world.itemFX=itemFX(scene,canvasTexture);
  world.rearItems = {oil:world.oils[0].clone(), dynamite:world.dynamites[0].clone()};
  for(const kind of ['shell','green','canister','banana']){
    const mesh = makeShotMesh(kind);
    mesh.userData.halo.visible = false;
    world.rearItems[kind] = mesh;
  }
  for(const mesh of Object.values(world.rearItems)){
    mesh.visible = false;
    scene.add(mesh);
  }
  /* Seat the city on the descent. Objects are placed by x/z, so each one takes
     the height of the nearest bit of road — that is what turns a flat grid into
     streets climbing and falling the way they should. */
  world.animateStage = scenery({i:trackIndex,scene,path,clearOfRoad,low:LOW,texture:canvasTexture,resources:P3.disposables});
  const colors=trackIndex===11?['#48dfff','#ff924c']:trackIndex===12?['#ff37a1','#24efff']:T.neon;
  world.life=liveStage({scene,path,index:trackIndex,resources:P3.disposables,low:LOW,clear:clearOfRoad,crowd,colors});
  if(belmont){
    world.life.roadLights.push(...world.beach.lights);
    world.life.mirrorSources.push(...world.beach.mirrorSources);
  }
  world.surface=reflectiveRoad({index:trackIndex,life:world.life,colors,scene,road:world.road,renderer,camera,low:LOW,resources:P3.disposables});
  world.wind=verge({index:trackIndex,path,span:SPAN(),bank:bankAt,resources:P3.disposables,tex:canvasTexture,scene,low:LOW,clearOfRoad,title:trackInfo[trackIndex].name});
  terrain(scene,trackIndex,LOW,P3.disposables);
  const trackside={scene,index:trackIndex,path,clear:clearOfRoad,tex:canvasTexture,resources:P3.disposables,accent:colors[0]};
  raceWalls(trackside);
  skylineLights(trackside);
  world.districts=landmarks(scene,path,trackIndex,clearOfRoad,LOW,P3.disposables);
  world.raceArt=raceDetail({scene,path,anchors:world.districts.anchors,index:trackIndex,colors,low:LOW,resources:P3.disposables,tex:canvasTexture,road:world.road,clearOfRoad});
  if(trackIndex>=16)world.animateStage=wonderWorld(scene,path,trackIndex,clearOfRoad,P3.disposables);
  worldTrack = trackIndex;
  return scene;
}

/* ------------------------------------------------------------------ karts */

/* Each racer drives their own build: the model is re-dyed to that driver's
   colourway, so the kart on the grid is visibly the character you picked. */
function nameplateSprite(spec, isPlayer) {
  const tex = canvasTexture(720, 160, (c, w, h) => {
    const rr = (x, y, ww, hh, rad) => {
      const r = Math.min(rad, hh / 2, ww / 2);
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + ww, y, x + ww, y + hh, r);
      c.arcTo(x + ww, y + hh, x, y + hh, r);
      c.arcTo(x, y + hh, x, y, r);
      c.arcTo(x, y, x + ww, y, r);
      c.closePath();
    };
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(6,20,24,.9)';
    rr(6, 8, w - 12, h - 16, 26);
    c.fill();
    c.strokeStyle = spec.accent;
    c.lineWidth = 5;
    c.stroke();
    c.fillStyle = spec.accent;
    rr(6, 8, 16, h - 16, 8);
    c.fill();
    c.fillStyle = '#f2fbf5';
    c.font = '800 74px "Barlow Condensed", Arial, sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(spec.name.toUpperCase(), 48, h / 2 + 4, 392);
    c.fillStyle = spec.accent;
    rr(w - 176, 34, 138, h - 68, 16);
    c.fill();
    c.fillStyle = '#0c1a12';
    c.font = '800 52px "Barlow Condensed", Arial, sans-serif';
    c.textAlign = 'center';
    c.fillText('#' + spec.number, w - 107, h / 2 + 3);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: false, opacity: isPlayer ? .92 : .8}));
  sprite.scale.set(isPlayer ? 2.35 : 2.4, isPlayer ? .58 : .58, 1);
  sprite.position.set(0, isPlayer ? 3.45 : 2.9, .1);
  return sprite;
}

/* ---------------------------------------------------------- 3D kart models */
/* One textured GLB per driver, built from the driver art and normalised to a
   2 m length with the rear axle on the origin. Scaled here to the size the
   chase camera expects, and cloned per racer so each kart is its own object. */
const KART_MODEL_SCALE = 1.85;
/* Alternate front three-quarter art, shown while a kart is hovered or selected. */
const KART_MODEL_FILES = ['vex', 'trip', 'braidz', 'static', 'nova', 'chrome', 'carbon', 'mint', 'thrust', 'apex', 'buggy', 'saucer', 'frost', 'bong', 'cloudy'];
/* Phones load 1024px-texture copies of the models that ship a 2048px atlas
   (assets/<dir>/m/). Same meshes, materials and UVs; a quarter of the GPU
   memory per model, and at phone size the kart looks the same. */
const MOBILE_GLB = {
  karts: new Set(['apex', 'board', 'bong', 'buggy', 'cloudy', 'frost', 'saucer', 'thrust', 'van']),
  drivers: new Set(['beanie', 'bong', 'cloudy', 'freeze', 'jet', 'jungle', 'mole', 'rook', 'sticker', 'tiger', 'tusk', 'zed'])
};
const modelUrl = (dir, name) => '/assets/' + dir + '/' + (isTouch && MOBILE_GLB[dir].has(name) ? 'm/' : '') + name + '.glb?v=15a';
const gpuStats = {rebuilds: 0, world: null, karts: null, evicted: 0};
const KART_MODELS = new Map();
/* Wheel centres measured off each source mesh, in model space (2 m long):
   rear axle on z = 0, front axle near z = 1.2, radius ~0.3, tread 0.44 wide. */
const WHEEL_DATA = [
  [{x: -.37, y: .31, z: 0, r: .31, w: .46, steer: false}, {x: .36, y: .31, z: 0, r: .31, w: .46, steer: false},
   {x: -.28, y: .31, z: 1.08, r: .31, w: .46, steer: true}, {x: .28, y: .31, z: 1.08, r: .31, w: .46, steer: true}],
  [{x: -.34, y: .31, z: 0, r: .31, w: .46, steer: false}, {x: .34, y: .31, z: 0, r: .31, w: .46, steer: false},
   {x: -.29, y: .29, z: 1.12, r: .29, w: .46, steer: true}, {x: .28, y: .29, z: 1.12, r: .29, w: .46, steer: true}],
  [{x: -.34, y: .30, z: 0, r: .30, w: .46, steer: false}, {x: .34, y: .30, z: 0, r: .30, w: .46, steer: false},
   {x: -.34, y: .31, z: 1.05, r: .31, w: .46, steer: true}, {x: .34, y: .31, z: 1.05, r: .31, w: .46, steer: true}],
  [{x: -.37, y: .31, z: 0, r: .31, w: .46, steer: false}, {x: .37, y: .31, z: 0, r: .31, w: .46, steer: false},
   {x: -.34, y: .31, z: 1.13, r: .31, w: .46, steer: true}, {x: .34, y: .31, z: 1.13, r: .31, w: .46, steer: true}],
  [{x: -.33, y: .31, z: 0, r: .31, w: .46, steer: false}, {x: .33, y: .31, z: 0, r: .31, w: .46, steer: false},
   {x: -.31, y: .31, z: 1.01, r: .31, w: .46, steer: true}, {x: .30, y: .31, z: 1.01, r: .31, w: .46, steer: true}],
  [{x: -.35, y: .31, z: 0, r: .31, w: .46, steer: false}, {x: .35, y: .31, z: 0, r: .31, w: .46, steer: false},
   {x: -.35, y: .31, z: 1.03, r: .30, w: .46, steer: true}, {x: .35, y: .31, z: 1.03, r: .31, w: .46, steer: true}],
  [{x: -.35, y: .31, z: 0, r: .31, w: .46, steer: false}, {x: .35, y: .31, z: 0, r: .31, w: .46, steer: false},
   {x: -.35, y: .31, z: 1.02, r: .31, w: .46, steer: true}, {x: .35, y: .31, z: 1.02, r: .31, w: .46, steer: true}],
  [{x: -.34, y: .31, z: 0, r: .31, w: .46, steer: false}, {x: .34, y: .31, z: 0, r: .31, w: .46, steer: false},
   {x: -.34, y: .31, z: 1.09, r: .31, w: .46, steer: true}, {x: .34, y: .31, z: 1.09, r: .31, w: .46, steer: true}]
];
const TYRE_MAT = new THREE.MeshStandardMaterial({color: '#1b1c1f', roughness: .92, metalness: .04});
const RIM_MAT = new THREE.MeshStandardMaterial({color: '#cfd4da', roughness: .3, metalness: .85});
const SPOKE_MAT = new THREE.MeshStandardMaterial({color: '#8d949c', roughness: .45, metalness: .6});
/* Every driver model is normalised to 1.7 units tall with his feet on y = 0,
   so he drops in at scale 1. */
const DRIVER_IN_KART = 1;

/* Steering-wheel centre measured off each kart-only mesh, in model space. The
   wheel sits high and well forward of the seat pan, so seating the driver by
   the pan first left every driver's hands hanging behind the rim — the kart
   looked empty and he looked perched on top of it. He is placed by his grip
   instead: the point where his hands close on a wheel is pinned to the kart's
   own wheel, which is what makes him read as sitting IN the machine. */
const KART_WHEEL = [
  {y: .589, z: .894}, {y: .496, z: .907}, {y: .580, z: .861}, {y: .529, z: .921},
  /* The hover cars and the buggy have an open cockpit further back than a
     wheeled kart's seat, so the driver sits lower and closer to the tail. */
  {y: .46, z: .98}, {y: .46, z: .98}, {y: .52, z: 1.0}, {y: .5, z: 1.0}
];
/* Grip point (hands) in each driver's own model space. Braidz's model rests his
   arms at his sides rather than out on a wheel, so he has no grip point and is
   seated on the pan instead. */
const DRIVER_GRIP = [{y: .698, z: .395}, {y: .698, z: .395}, null, {y: .698, z: .395},
  null, null, null, null, null, null, null, null, null, null, null];
/* Seat-first placement, rig space, for a driver with no gripping pose. */
const DRIVER_SEAT_ONLY = {y: .13, z: 1.27};

/* Seat per kart, for the two hover cars. The lime car is a closed coupe: a
   full-size driver stands straight through its roof, so he is set on the cabin
   floor and scaled to the glasshouse. The blue car is an open roadster, so its
   driver rides at nearly full size with his shoulders clear of the bodywork.
   Values are in kart space, after KART_MODEL_SCALE. */
const DRIVER_SEAT_BY_KART = {
  8: {y: 0.03, z: 0.95, s: 0.50, eye: 0.98, eyeF: 1.02, yFrac: 0.34, zFrac: 0.50},   // LIME THRUST · closed coupe
  /* The hover bodies sit ~0.8 units clear of the ground, so a seat height tuned
     for a wheeled kart leaves the driver's legs dangling under the shell. Both
     hover seats are lifted by that ride height. */
  9: {y: 0.55, z: 1.00, s: 0.95, yFrac: 0.36, zFrac: 0.46},   // BLUE APEX · hover, sat back and down
  10: {y: 0.05, z: 0.98, s: 0.88, yFrac: 0.40, zFrac: 0.56},  // DUNE RAIL
  11: {y: 0.85, z: 0.95, s: 0.9, yFrac: 0.40, zFrac: 0.50, rotY: Math.PI * 1.5},    // GREEN SAUCER
  12: {y: 0.0, z: 0.9, s: 0.82, yFrac: 0.52, zFrac: 0.60, rotY: Math.PI * 1.5},   // HOVER BIKE · the back-a-bit placement that read best,
  13: {y: 0.02, z: 0.95, s: 0.86, yFrac: 0.42, zFrac: 0.54, rotY: Math.PI}   // GLACIER ICE · open cockpit
                     // so the in-race total matches the garage preview exactly
};

/* Seat data for the bodies whose well does not match the grip-point placement.
   z is depth in kart space (negative = further back), y is lift. */
const SEAT_NUDGE = {
  4: {z: -0.40, y: 0.16},   // KART 05
  5: {z: -0.40, y: 0.16},   // KART 06
  6: {z: -0.58, y: 0.22},   // KART 07: further back and lifted clear of the pan
  7: {z: -0.28, y: 0.12}    // KART 08: sits low and forward of the pan
};

/* Drops the selected driver's own model into the kart, hands on the wheel. */
/* Apply a driver's tuned row to their stored base pose. Idempotent: calling it
   twice gives the same result, so it can be used as a guarantee after the kart
   is built rather than depending on which branch seated the driver. */
function applySeatRow(d, kart, driverIndex, modelIndex) {
  const base = d.userData && d.userData.seatBase;
  if (!base) return false;
  const row = SEAT_FIT[fitKey(driverIndex, modelIndex)] || SEAT_FIT[String(modelIndex)];
  if (!row) return false;
  d.scale.setScalar(base.s * (row.scale || 1));
  const off = seatOffsets(depthIsZ(kart), row.back || 0, row.side || 0);
  d.position.set(base.x + off.x, base.y + (row.up || 0), base.z + off.z);
  d.rotation.y = base.r + (row.turn || 0);
  return true;
}

/* The guarantee: after a kart is assembled, force the row onto its driver. */
/* GRID corrections, measured from ?seatdebug=1 by comparing the race reading with
   the garage reading for the same kart. These two bodies place their driver in a
   different frame on the grid; the numbers below close the gap exactly. */
const GRID_FIX = {};   /* rolled back with the measured seat */
const RING_LOG = new URLSearchParams(location.search).has('ringlog');
const RING_HUD = new URLSearchParams(location.search).has('ringdebug');

/* Measured seating for the bodies whose tuned rows never looked right. Instead of
   replaying stored numbers, size the driver to the hull and stand him in the
   middle of it: centred across and along, feet just above the floor, facing the
   way the kart faces. Deterministic for any kart geometry. */
/* 6 is Smoke: his body rides high enough that he reads as perched on top of the
   kart rather than sitting in it. Put him on the measured rule too — sized to
   the hull, feet just above the floor, centred — which sinks anything modelled
   below the cockpit line inside the bodywork. */
/* Garage uses the stored rows except for Bong. Cloudy's baked row (the one tuned
   by hand and signed off) is what the preview should show; the grid keeps the
   measured rule for all three. */
const MEASURED_SEAT = {};   /* rolled back: rows place every driver */
/* Tiny per-kart vertical trim on the measured seat: Bong sits a hair low. */
const SEAT_LIFT = {};
/* Grid-only measured karts. Smoke sits between the two extremes: his stored row
   perched him on the bodywork, the shared measured rule put him too low, so his
   feet sit at 20% of the hull instead of 6%. */
/* 11 is the saucer: its hull box is unusual enough that the copied row produced
   a non-finite transform, and the safety fallback then gave him scale 1 in the
   wrong place. Computing his seat from the hull avoids both. */
const GRID_MEASURED = {};   /* rolled back */
const SEAT_FEET_FRAC = {};

function seatMeasured(kart, drv, modelIndex) {
  try {
    const kBox = new THREE.Box3();
    for (const c of kart.children) if (!(c.userData && c.userData.isDriver)) kBox.expandByObject(c);
    if (kBox.isEmpty()) return false;
    const hullH = Math.max(0.001, kBox.max.y - kBox.min.y);
    const base = drv.userData.seatBase || {s: drv.scale.x, x: drv.position.x, y: drv.position.y, z: drv.position.z, r: drv.rotation.y};
    drv.scale.setScalar(base.s);
    drv.position.set(base.x, base.y, base.z);
    drv.rotation.set(0, base.r, 0);
    kart.updateMatrixWorld(true);
    let dBox = new THREE.Box3().setFromObject(drv);
    const naturalH = Math.max(0.001, dBox.max.y - dBox.min.y);
    /* A seated driver reads at about half the kart's height above the pan. */
    const target = hullH * 0.85;
    drv.scale.setScalar(base.s * (target / naturalH));
    kart.updateMatrixWorld(true);
    dBox = new THREE.Box3().setFromObject(drv);
    const dc = new THREE.Vector3(); dBox.getCenter(dc);
    const kc = new THREE.Vector3(); kBox.getCenter(kc);
    drv.position.x += kc.x - dc.x;
    drv.position.z += kc.z - dc.z;
    const feetFrac = SEAT_FEET_FRAC[Number(modelIndex)] || 0.06;
    drv.position.y += (kBox.min.y + hullH * feetFrac) - dBox.min.y + (SEAT_LIFT[Number(modelIndex)] || 0);
    kart.updateMatrixWorld(true);
    return true;
  } catch (err) { return false; }
}

/* These two kart models are authored with their nose along X, so they raced
   sideways. Detect it from the geometry — a kart is longer than it is wide — and
   turn the whole assembly so the nose follows the heading. */
/* These two kart bodies are modelled nose-along-+X, which reads as 3 o'clock on
   the road; 12 o'clock is +Z, so a -90 degree yaw puts them right. Bong's driver
   was modelled the same way as his kart, Cloudy's faces +Z already, so only the
   body turns for Cloudy. */
const KART_FACE = {
  /* Measured from the track: both bodies sat at 3 o'clock, and a -90 yaw put
     them at 6, so the quarter turn goes the other way (+90 -> 12). */
  /* Bong's body sits at 6 o'clock with the +90 turn, so it needs a further 180
     to reach 12. Cloudy's is correct at +90 and must not change. */
  /* Bong's body AND driver both sit at 6 o'clock, so each needs a further 180. */
  13: {bodyYaw: Math.PI * 2.5, driverYaw: Math.PI},
  /* Cloudy's driver sits at 3 o'clock, so he needs the same +90. */
  14: {bodyYaw: Math.PI / 2, driverYaw: Math.PI / 2}
};
function faceKartForward(kart, modelIndex, drv) {
  try {
    const cfg = KART_FACE[Number(modelIndex)];
    if (!cfg) return 0;
    let body = null, best = 0;
    for (const c of kart.children) {
      if (c.userData && c.userData.isDriver) continue;
      const b = new THREE.Box3().setFromObject(c);
      if (b.isEmpty()) continue;
      const size = new THREE.Vector3(); b.getSize(size);
      const vol = size.x * size.y * size.z;
      if (vol > best) { best = vol; body = c; }
    }
    if (!body) return 0;
    body.rotation.y += cfg.bodyYaw;
    if (drv && cfg.driverYaw) drv.rotation.y += cfg.driverYaw;
    kart.updateMatrixWorld(true);
    return cfg.bodyYaw;
  } catch (err) { return 0; }
}

/* Vertical-only grid corrections, in kart units. */
const GRID_UP = {7:.155,4:.065,3:.06,12:.09,14:.22};   /* no grid-only offsets: the rows are the seat */

const GRID_Z = {11: 0.08};   /* Zed: across the cockpit along Z — -0.25 pushed him out, so the other way, small */

function forceSeatRow(kart, modelIndex, driverIndex) {
  try {
    let drv = null;
    kart.traverse(o => { if (!drv && o.userData && o.userData.isDriver) drv = o; });
    if (!drv) return false;
    /* The saucer's row resolves differently on the grid than in the preview (its
       depth axis differs), so this one kart gets his saved pose verbatim rather
       than recomputed. Numbers are the garage reading. */
    if (!drv.userData.seatBase) {
      const b = {s: drv.scale.x, x: drv.position.x, y: drv.position.y, z: drv.position.z, r: drv.rotation.y};
      /* A base pose with a NaN in it poisons every later application, and a
         non-finite transform makes the mesh disappear rather than move. */
      const finite = [b.s, b.x, b.y, b.z, b.r].every(Number.isFinite);
      drv.userData.seatBase = finite ? b : {s: 1, x: 0, y: 0.3, z: 0, r: 0};
    }
    if (GRID_MEASURED[Number(modelIndex)]) {
      const done = seatMeasured(kart, drv, modelIndex);
      if (done) { faceKartForward(kart, modelIndex, drv); return true; }
    }
    const ok = applySeatRow(drv, kart, driverIndex, modelIndex);
    if (ok) {
      try {
        kart.updateMatrixWorld(true);
        const kb = new THREE.Box3();
        for (const c of kart.children) {
          if (c.userData && (c.userData.isDriver || c.userData.isShield)) continue;
          kb.expandByObject(c);
        }
        const db = new THREE.Box3().setFromObject(drv);
        if (!kb.isEmpty() && !db.isEmpty()) {
          const kc = new THREE.Vector3(); kb.getCenter(kc);
          const dc = new THREE.Vector3(); db.getCenter(dc);
          /* Both boxes are in WORLD space while drv.position is local to the
             kart. Convert before using the difference, or the offset grows with
             the kart's distance from the origin and the driver flies away. */
          kart.worldToLocal(kc);
          kart.worldToLocal(dc);
          drv.position.x += kc.x - dc.x;
          drv.position.z += kc.z - dc.z;
        }
      } catch (err) {}
    }
    /* Zed reads a touch right and low on the saucer, so he is nudged here and
       only here: the garage keeps the saved pose untouched. */
    if (ok && Number(modelIndex) === 11) {
      drv.position.z += .06;
      drv.position.y += .05;
    }
    /* Grid-only lift. The garage is the saved pose and stays exactly as it is;
       in the race he reads a touch low, so he is raised here and nowhere else. */
    if(ok&&Number(modelIndex)===12&&Number(driverIndex)===12)drv.position.y+=.25;
    if(ok&&Number(modelIndex)===9&&Number(driverIndex)===9){
      drv.position.y+=.115;
      drv.position.z+=.055;drv.position.x+=.385;drv.position.y-=.015;
    }
    if(ok && Number(modelIndex)===0 && Number(driverIndex)===0){
      drv.position.y+=.095;
      drv.position.z+=.23;
    }
    if(ok && Number(modelIndex)===7 && Number(driverIndex)===7)drv.position.z+=.285;
    // Keep Foreign on the cushion and within reach of the wheel on his own kart.
    if(ok && Number(modelIndex)===2 && Number(driverIndex)===2){
      drv.position.y-=.215;
      drv.position.z+=.09;
      drv.rotation.x=.08;
    }
    const gridUp = GRID_UP[Number(modelIndex)];
    if (ok && gridUp) drv.position.y += gridUp;
    if (!Number.isFinite(drv.position.x) || !Number.isFinite(drv.position.y) || !Number.isFinite(drv.position.z)) {
      drv.position.set(0, 0.4, 0);
    }
    const raceTurn = RACE_DRIVER_TURN[Number(modelIndex)];
    if (raceTurn) {
      /* applySeatRow resets the rotation from the base each call, so only a
         driver it did not touch needs the once-only flag. */
      if (ok) drv.rotation.y += raceTurn;
      else if (!drv.userData.raceTurned) { drv.rotation.y += raceTurn; drv.userData.raceTurned = true; }
    }
    const fix = GRID_FIX[Number(modelIndex)];
    if (ok && fix) {
      drv.position.x += fix.x || 0;
      drv.position.y += fix.y || 0;
      drv.position.z += fix.z || 0;
    }
    return ok;
  } catch (err) { return false; }
}

function addDriver(kart, modelIndex, driverIndex, applyFit = true) {
  /* The preview passes the pick as a string out of localStorage, so every
     `modelIndex === 12` test below silently failed there while the table
     lookups still worked — which is why the bike seat corrections never
     reached the garage. Normalise once, at the door. */
  modelIndex = Number(modelIndex);
  const src = driverModel(driverIndex);
  if (!src) return;
  const s = DRIVER_IN_KART;
  const grip = DRIVER_GRIP[driverIndex];
  const wheel = KART_WHEEL[modelIndex] || KART_WHEEL[0];
  const seat = DRIVER_SEAT_BY_KART[modelIndex];
  const d = src.clone(true);
  /* The bike has no cockpit to sit in: the rider has to straddle it. The seat
     rows are fractions of a kart box, which put every driver inside the bike's
     bodywork, so this body is scaled to the machine and set on top of it —
     measured off the two boxes, never from remembered numbers. */
  /* Freeze arrives from an image-to-3D capture with no grip anchor, so the
     generic path left him outside the kart. Seat him off the two boxes instead:
     height matched to the cockpit, feet on the floor, body centred. */
  if (driverIndex === 12 && modelIndex !== 12) {
    const kb = new THREE.Box3();
    for (const c of kart.children) if (!(c.userData && c.userData.isDriver)) kb.expandByObject(c);
    const kh = Math.max(0.001, kb.max.y - kb.min.y);
    const kl = Math.max(0.001, kb.max.z - kb.min.z);
    d.updateMatrixWorld(true);
    const db0 = new THREE.Box3().setFromObject(d);
    const dh = Math.max(0.001, db0.max.y - db0.min.y);
    d.scale.setScalar((kh * 0.90) / dh);
    if (seat) d.rotation.y = seat.rotY || 0;
    d.updateMatrixWorld(true);
    const db = new THREE.Box3().setFromObject(d);
    const c = new THREE.Vector3(); db.getCenter(c);
    d.position.set(-c.x, kb.min.y + kh * 0.09 - db.min.y, kb.min.z + kl * (seat ? (seat.zFrac || 0.54) : 0.54) - c.z);
    d.userData.isDriver = true;
    kart.add(d);
    kart.userData.driver = driverIndex;
    return;
  }

  if (modelIndex === 12) {
    const kb = new THREE.Box3();
    for (const c of kart.children) if (!(c.userData && c.userData.isDriver)) kb.expandByObject(c);
    const kh = Math.max(0.001, kb.max.y - kb.min.y);
    const kl = Math.max(0.001, kb.max.z - kb.min.z);
    d.updateMatrixWorld(true);
    const db0 = new THREE.Box3().setFromObject(d);
    const dh = Math.max(0.001, db0.max.y - db0.min.y);
    /* A rider reads right at a little over the bike's own height. */
    d.scale.setScalar((kh * 1.05) / dh);
    d.rotation.y = Math.PI * 1.5;
    d.updateMatrixWorld(true);
    const db = new THREE.Box3().setFromObject(d);
    const c = new THREE.Vector3(); db.getCenter(c);
    /* Hips over the saddle, a third of the way up the machine, and a hand's
       width back from centre so his knees clear the bars. */
    d.position.set(c.x * -1, kb.min.y + kh * 0.34 - db.min.y, kb.min.z + kl * 0.40 - c.z);
    /* The bike returns from its own branch, so the shared fit block further down
       never ran for it — which is why the rider came out sideways and high on
       track while the garage (which applies the row live) looked right. */
    if (applyFit) {
      const fit = SEAT_FIT[fitKey(driverIndex, modelIndex)] || SEAT_FIT[String(modelIndex)];
      if (fit) {
        d.scale.multiplyScalar(fit.scale);
        d.position.y += fit.up;
        const so = seatOffsets(depthIsZ(kart), fit.back || 0, fit.side || 0);
        d.position.x += so.x;
        d.position.z += so.z;
        d.rotation.y += fit.turn;
      }
      d.rotation.x -= BIKE_LEAN;
      d.position.y -= BIKE_SINK;
    }
    d.userData.isDriver = true;
    kart.add(d);
    kart.userData.driver = driverIndex;
    kart.userData.bikeFit = {kh: +kh.toFixed(3), kl: +kl.toFixed(3), s: +d.scale.x.toFixed(2)};
    return;
  }
  if (seat) {
    /* Anchor-based seating for the four special bodies. Instead of a fixed
       height, the seat anchor is measured from the kart's own body: a hover
       shell riding 0.8 units clear of the ground gets its driver lifted by
       exactly that, and a ground-hugging coupe does not. Same rule for all of
       them, so a new body needs no numbers. */
    try {
      const kb = new THREE.Box3();
      for (const c of kart.children) if (!(c.userData && c.userData.isDriver)) kb.expandByObject(c);
      const kh = Math.max(0.001, kb.max.y - kb.min.y), kl = Math.max(0.001, kb.max.z - kb.min.z);
      d.updateMatrixWorld(true);
      const fb = new THREE.Box3().setFromObject(d);
      const dh = Math.max(0.001, fb.max.y - fb.min.y);
      const closed = modelIndex === 8 && driverIndex === 12;
      d.scale.setScalar(Math.min(seat.s * (closed ? 0.78 : 1), (kh * 0.9) / dh));
      d.updateMatrixWorld(true);
      const fb2 = new THREE.Box3().setFromObject(d);
      const seatY = kb.min.y + kh * (seat.yFrac || 0.42);
      const seatZ = kb.min.z + kl * (seat.zFrac || 0.55);
      d.rotation.y = seat.rotY || 0;
      /* Feet rest on the pan: the model's lowest point lands just above the
         kart's own floor, so nothing hangs under the chassis. */
      d.position.set(seat.xOff || 0, seatY - fb2.min.y, seatZ);
    } catch (err) {
      d.scale.setScalar(seat.s);
      d.position.set(0, seat.y, seat.z);
    }
  } else if (grip) {
    d.scale.setScalar(s);
    d.position.set(0, wheel.y * KART_MODEL_SCALE - grip.y * s, wheel.z * KART_MODEL_SCALE - grip.z * s);
  } else {
    d.scale.setScalar(s);
    d.position.set(0, DRIVER_SEAT_ONLY.y, DRIVER_SEAT_ONLY.z);
    /* A driver with no grip anchor lands on the shared fallback seat — and that
       path used to ignore the tuned row entirely, which is why the two newest
       characters sat at scale 1 and default offsets on the grid while the garage
       showed them placed. Apply the row here too. */
    const fallbackFit = applyFit ? (SEAT_FIT[fitKey(driverIndex, modelIndex)] || null) : null;
    if (fallbackFit) {
      d.scale.multiplyScalar(fallbackFit.scale || 1);
      d.position.y += fallbackFit.up || 0;
      const fb = seatOffsets(depthIsZ(kart), fallbackFit.back || 0, fallbackFit.side || 0);
      d.position.x += fb.x;
      d.position.z += fb.z;
      d.rotation.y += fallbackFit.turn || 0;
    }
  }
  /* Karts 05 and 06 only: their seat well sits further forward and lower than
     the first four, so the driver is moved back on the pan and up. Two numbers,
     two karts, nothing else touched. */
  /* Per-kart seat data, not an if-chain. Every body that needs its own seating
     numbers names them here: depth (negative is back into the well) and lift.
     Adding a kart is one row; nothing else in the file knows about it. */
  const nudge = SEAT_NUDGE[modelIndex];
  if (nudge) {
    /* The offset is scaled by the driver's own height, so a small body moves
       back less than a tall one. A single fixed depth sent the short drivers
       through the seat back while leaving the tall ones where they belong. */
    let k = 1;
    try {
      d.updateMatrixWorld(true);
      const nb = new THREE.Box3().setFromObject(d);
      const dh = nb.max.y - nb.min.y;
      k = Math.max(0.65, Math.min(1.15, dh / 2.0));
    } catch (err) { k = 1; }
    /* Foreign's model carries its bulk behind the shoulders — dreads and the
       seat of his jacket — so a depth offset measured for a normal body puts his
       torso through the seat back. A per-driver factor on the depth only, so his
       height and the other drivers are untouched. */
    /* Depth factor. Keyed kart:driver where only one pair needs it —
       otherwise one driver's correction leaks onto every kart in the table. */
    const kartDriver = {'7:3': 2.2, '7:1': 2.2};   // KART 08 · Puff, Trip
    const perDriver = kartDriver[modelIndex + ':' + driverIndex] || {2: 0.5}[driverIndex] || 1;
    /* Foreign also sits low for the same reason his depth was off: his mass is
       behind and below the shoulder line. He gets a small lift on top. */
    const liftExtra = {2: 0.12, 6: 0.14}[driverIndex] || 0;
    d.position.z += nudge.z * k * perDriver;
    d.position.y += nudge.y + liftExtra;
  }
  /* Sky and Freddy were rebuilt from kart-free seated references, so their legs
     sit lower in the well than the older captures and vanish behind the
     bodywork on the wheeled karts. Lift them clear and ease them back. The
     buggy's cockpit is longer, so there they also read too far forward. */
  const nm = (racers[driverIndex] || {}).name;
  const buggy = modelIndex === 10;
  /* A nudge belongs to the BODY, not to the label: renaming a slot used to lose
     its lift. Resolution lives in driver-nudge.js and is unit tested. */
  const nd = nudgeFor(nm, DRIVER_MODEL_FOR_NAME[nm], buggy);
  if (nd) {
    d.position.y += nd.up;
    d.position.z -= nd.back;
  }
  /* The same fitted row drives the race rig. The turntable passes false, since
     there the panel applies the values live every frame instead. */
  if (applyFit) {
    /* The tuned row is applied at the END of this function, after every branch
       has placed the driver. Applying it here meant a driver on the fallback
       seat had the row written first and then overwritten. */
    if (modelIndex === 12) {
      d.rotation.x -= BIKE_LEAN;
      d.position.y -= BIKE_SINK;
    }
  }
  if (false) {
    /* The hover bike leans its rider into the bars and sets him into the body in
       the garage. The track used to skip both, which is why he sat upright and
       high there. Same numbers on both surfaces now. */
    if (modelIndex === 12) {
      d.rotation.x -= BIKE_LEAN;
      d.position.y -= BIKE_SINK;
    }
  }
  d.userData.isDriver = true;   /* lets a card capture isolate kart from driver */
  kart.add(d);
  /* Remember the pose the row is applied TO, so the row can be re-applied as
     many times as needed without stacking. */
  d.userData.seatBase = {s: d.scale.x, x: d.position.x, y: d.position.y, z: d.position.z, r: d.rotation.y};
  if (applyFit) applySeatRow(d, kart, driverIndex, modelIndex);
  /* Cloudy rides the lowest kart in the game: cut his geometry below the hip so
     the torso sits in the cockpit instead of a full figure standing in a cloud. */
  kart.userData.driver = driverIndex;
}

/* ------------------------------------------------------- wheel extraction */
/* The kart models arrive as one solid mesh. This splits the geometry into the
   four wheels plus the body, triangle by triangle, keeping every vertex, UV
   and normal byte-identical — so the modelled tread and rims stay exactly as
   designed while the wheels become real objects that can roll and steer. */
const KART_PART_CACHE = new Map();
const KART_PART_STATS = [];

function splitKartModel(src, modelIndex) {
  if (KART_PART_CACHE.has(modelIndex)) return KART_PART_CACHE.get(modelIndex);
  let mesh = null;
  src.traverse(o => { if (!mesh && o.isMesh && o.geometry) mesh = o; });
  if (!mesh || !mesh.geometry) return null;
  const geo = mesh.geometry;
  const pos = geo.attributes.position, uv = geo.attributes.uv, nrm = geo.attributes.normal;
  if (!pos) return null;
  const index = geo.index ? geo.index.array : null;
  const tris = (index ? index.length : pos.count) / 3;
  const at = k => (index ? index[k] : k);

  /* The exported karts are quantised (KHR_mesh_quantization): positions live in
     a normalised space and the real size sits on the node. The wheel table is in
     model units, so every vertex is pushed through the mesh matrix first —
     comparing raw attribute values against the table is what broke the geometry
     the first time this ran. */
  src.updateMatrixWorld(true);
  const mtx = mesh.matrixWorld.clone();
  const count = pos.count;
  const world = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mtx);
    world[i * 3] = v.x; world[i * 3 + 1] = v.y; world[i * 3 + 2] = v.z;
  }

  const wheels = (WHEEL_DATA[modelIndex] || WHEEL_DATA[0]).map(w => ({
    cx: w.x, cy: w.y, cz: w.z,
    r: w.r * 1.02, hw: w.w * 0.56, front: w.steer
  }));

  const buckets = [[], [], [], [], []];
  /* Every vertex of a triangle has to sit inside the wheel's own cylinder.
     Testing the centroid alone dragged chassis and seat panels into a wheel,
     and those then orbited the axle across the middle of the kart. */
  for (let t = 0; t < tris; t++) {
    const a = at(t * 3), b = at(t * 3 + 1), c = at(t * 3 + 2);
    let bucket = 4;
    for (let i = 0; i < 4; i++) {
      const w = wheels[i];
      const inside = id => Math.abs(world[id * 3] - w.cx) <= w.hw &&
        Math.hypot(world[id * 3 + 1] - w.cy, world[id * 3 + 2] - w.cz) <= w.r;
      if (inside(a) && inside(b) && inside(c)) { bucket = i; break; }
    }
    buckets[bucket].push(a, b, c);
  }

  /* A split that misses a wheel, or eats the body, leaves a kart with holes:
     check the accounting and hand back null so the caller keeps the solid model. */
  const wheelTris = buckets.slice(0, 4).map(list => list.length / 3);
  const bodyTris = buckets[4].length / 3;
  /* Some karts spend two thirds of their triangles on treads, rims and spokes,
     so the body share is a loose floor; the wheel bounding boxes below are the
     real guard against a box swallowing chassis panels. */
  const sane = wheelTris.every(n => n >= 40) && bodyTris > tris * 0.2 &&
    wheelTris.reduce((a, b) => a + b, 0) + bodyTris === tris;
  KART_PART_STATS[modelIndex] = {tris, wheelTris, bodyTris, sane};
  if (!sane) {
    KART_PART_CACHE.set(modelIndex, null);
    return null;
  }

  const build = (list, centre) => {
    const remap = new Map();
    const np = [], nu = [], nn = [], ni = [];
    for (const old of list) {
      let i = remap.get(old);
      if (i === undefined) {
        i = np.length / 3;
        remap.set(old, i);
        np.push(world[old * 3] - (centre ? centre.cx : 0),
                world[old * 3 + 1] - (centre ? centre.cy : 0),
                world[old * 3 + 2] - (centre ? centre.cz : 0));
        if (uv) nu.push(uv.getX(old), uv.getY(old));
        if (nrm) nn.push(nrm.getX(old), nrm.getY(old), nrm.getZ(old));
      }
      ni.push(i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(np, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(nu, 2));
    if (nrm) g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
    g.setIndex(ni);
    return g;
  };

  const parts = {
    body: build(buckets[4], null),
    material: mesh.material,
    wheels: wheels.map((w, i) => ({
      geo: build(buckets[i], w),
      centre: new THREE.Vector3(w.cx, w.cy, w.cz),
      front: w.front,
      tris: wheelTris[i]
    })),
    bodyTris
  };
  /* Each wheel must look like a wheel: roughly one diameter across, not a slice
     of chassis. Anything outside that band means the boxes are misaligned. */
  const sizes = [];
  const wheelSized = parts.wheels.every(w => {
    w.geo.computeBoundingBox();
    const b = w.geo.boundingBox;
    const dx = b.max.x - b.min.x, dy = b.max.y - b.min.y, dz = b.max.z - b.min.z;
    w.size = [+dx.toFixed(2), +dy.toFixed(2), +dz.toFixed(2)];
    sizes.push(Math.max(dx, dy, dz));
    /* A wheel is a round part: no dimension much larger than its own diameter,
       and nothing sticking out past the tyre. */
    return Math.max(dx, dy, dz) <= 0.78 && Math.max(dy, dz) >= 0.32 && dx <= 0.72;
  }) && sizes.length === 4 &&
    Math.max(...sizes) / Math.min(...sizes) < 1.45;
  if (KART_PART_STATS[modelIndex]) {
    KART_PART_STATS[modelIndex].wheelSized = wheelSized;
    KART_PART_STATS[modelIndex].sizes = parts.wheels.map(w => w.size);
  }
  if (!wheelSized) {
    KART_PART_CACHE.set(modelIndex, null);
    return null;
  }
  KART_PART_CACHE.set(modelIndex, parts);
  return parts;
}

function mountSplitWheels(kart, parts, scale) {
  const wheels = [];
  for (const w of parts.wheels) {
    if (!w.tris) continue;
    const steer = new THREE.Group();
    steer.position.copy(w.centre).multiplyScalar(scale);
    const roll = new THREE.Group();
    steer.add(roll);
    const m = new THREE.Mesh(w.geo, parts.material);
    m.scale.setScalar(scale);
    roll.add(m);
    kart.add(steer);
    wheels.push({steer, roll, front: w.front});
  }
  kart.userData.wheels = wheels;
  kart.userData.spin = (dt, speed, steer) => {
    const roll = Math.min(34, speed * .34) * dt;
    for (const w of wheels) {
      w.roll.rotation.x -= roll;
      if (w.front) w.steer.rotation.y = -steer * .46;
    }
  };
}

function addWheels(kart, modelIndex) {
  const S = KART_MODEL_SCALE;
  const wheels = [];
  for (const w of WHEEL_DATA[modelIndex] || WHEEL_DATA[0]) {
    const steer = new THREE.Group();
    steer.position.set(w.x * S, w.y * S, w.z * S);
    const roll = new THREE.Group();
    steer.add(roll);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(w.r * S * .75, w.r * S * .75, w.w * S * .92, 20), TYRE_MAT);
    tyre.rotation.z = Math.PI / 2;
    roll.add(tyre);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(w.r * S * .58, w.r * S * .58, w.w * S * 1.04, 14), RIM_MAT);
    rim.rotation.z = Math.PI / 2;
    roll.add(rim);
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(w.w * S * 1.02, w.r * S * 1.18, w.r * S * .16), SPOKE_MAT);
      spoke.rotation.x = s * Math.PI / 3;
      roll.add(spoke);
    }
    /* Ground the tyre from its own measured bounds, so the wheel sits exactly
       on the road whatever the geometry reports. */
    tyre.updateMatrix();
    tyre.geometry.computeBoundingBox();
    const tb = tyre.geometry.boundingBox.clone().applyMatrix4(tyre.matrix);
    steer.position.y = -tb.min.y + .02;
    kart.add(steer);
    wheels.push({steer, roll, front: w.steer});
  }
  kart.userData.wheels = wheels;
  kart.userData.spin = (dt, speed, steer) => {
    const roll = Math.min(30, speed * .19) * dt;
    for (const w of wheels) {
      w.roll.rotation.x -= roll;
      if (w.front) w.steer.rotation.y = -steer * .46;
    }
  };
}

/* The hover karts come straight out of image-to-3D, so they carry no wheel
   nodes and no authored scale. Long axis onto Z, about 2.15 m of body, rear of
   the bounding box as the pivot, and the underside on y = 0 — the same frame
   every other kart ships in, so the livery, seat and shadow code all apply. */
/* 12 is the hover bike: same treatment as the other thruster bodies — its GLB
   arrives normalised about the origin, so without the fit it renders at 2 world
   units and sits half-buried in the road. */
const HOVER_MODELS = new Set([8, 9, 10, 11, 12]);
function fitHoverModel(src) {
  const holder = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(src);
  holder.add(inner);
  let box = new THREE.Box3().setFromObject(inner);
  let size = box.getSize(new THREE.Vector3());
  /* Keep turning the mesh a quarter turn until its long axis lies on Z: the
     generator has no fixed facing, so this is measured rather than assumed. */
  for (let turn = 0; turn < 3 && size.x > size.z; turn++) {
    src.rotation.y += Math.PI / 2;
    box = new THREE.Box3().setFromObject(inner);
    size = box.getSize(new THREE.Vector3());
  }
  inner.scale.setScalar(2.15 / Math.max(size.z, 0.001));
  box = new THREE.Box3().setFromObject(inner);
  size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  inner.position.set(-centre.x, -box.min.y, -(box.min.z + size.z * 0.14));
  return holder;
}

async function loadKartModels(index) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const i=index,name=KART_MODEL_FILES[i];
  await new Promise(resolve => {
    loader.load(modelUrl('karts', name), gltf => {
      gltf.scene.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
      if (i === 11) {
        /* The saucer's hull is baked off-centre in its own geometry, so no node
           transform can centre it (measured: 0.002 of screen per 3 units of
           shift). Move the vertices once, at load, so the mesh's origin sits at
           the middle of the hull. */
        gltf.scene.updateMatrixWorld(true);
        const bb = new THREE.Box3().setFromObject(gltf.scene);
        const c = new THREE.Vector3(); bb.getCenter(c);
        gltf.scene.traverse(o => {
          if (o.isMesh && o.geometry) {
            o.geometry.translate(-c.x + SAUCER_SHIFT_X, 0, -c.z);
            o.geometry.computeBoundingSphere();
          }
        });
      }
      if (KART_MODEL_SCALE_BY_KART[i]) {
        const g = new THREE.Group();
        gltf.scene.scale.setScalar(KART_MODEL_SCALE_BY_KART[i]);
        g.add(gltf.scene);
        KART_MODELS.set(i, g);
      } else {
        KART_MODELS.set(i, HOVER_MODELS.has(i) ? fitHoverModel(gltf.scene) : gltf.scene);
      }
      resolve();
    }, undefined, () => resolve());
  });
}

/* ------------------------------------------------------ driver turntable */
/* The garage shows the selected driver as their own 3D model on a slow
   turntable, rendered in a small second canvas above the launch button. */
const DRIVER_MODELS = new Map();
/* Models keyed by file name too, so a lookup never depends on array position. */
const DRIVER_MODEL_BY_FILE = new Map();
function driverModel(i) {
  const nm = (racers[i] || {}).name;
  const file = nm && DRIVER_MODEL_FOR_NAME[nm];
  return (file && DRIVER_MODEL_BY_FILE.get(file)) || DRIVER_MODELS.get(i) || null;
}
let showroom,restoreDriverView=()=>{};
let pit;
let dvRenderer = null, dvScene = null, dvCamera = null, dvCurrent = null, dvAngle = 0, dvFit = null;
/* A selected kart does one scripted 360 on the turntable before settling back
   into the slow idle turn. */
let dvSpinT = 0, dvSpinBase = 0, dvLastTs = 0;
const DV_SPIN_SECONDS = .9;
function spinTurntable() {
  dvSpinBase = dvAngle;
  dvSpinT = 1;
}

/* ------------------------------------------------------------ exhaust puffs */
/* A little pool of soft grey sprites that puff out of the kart's tail when it
   revs on the turntable, so picking a kart feels mechanical rather than a slide
   change. */
const DV_PUFFS = [];
let dvPuffTex = null;

function dvPuffTexture() {
  if (dvPuffTex) return dvPuffTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(236,240,244,.95)');
  g.addColorStop(.45, 'rgba(198,206,214,.42)');
  g.addColorStop(1, 'rgba(176,186,196,0)');
  x.fillStyle = g;
  x.beginPath();
  x.arc(32, 32, 30, 0, Math.PI * 2);
  x.fill();
  dvPuffTex = new THREE.CanvasTexture(c);
  return dvPuffTex;
}

function spawnExhaust(n) {
  if (!dvCurrent || !dvFit) return 0;
  const count = n || 12;
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({map: dvPuffTexture(), transparent: true, opacity: .5, depthWrite: false});
    const s = new THREE.Sprite(mat);
    const spread = (Math.random() - .5) * .18;
    s.position.set(spread, dvFit.yMin + .24 + Math.random() * .14, -dvFit.radius * .8);
    const size = .2 + Math.random() * .16;
    s.scale.setScalar(size);
    s.userData = {
      life: 0,
      max: .5 + Math.random() * .4,
      base: size,
      vx: spread * 2.2,
      vy: .3 + Math.random() * .22,
      vz: -.55 - Math.random() * .35
    };
    dvCurrent.add(s);
    DV_PUFFS.push(s);
  }
  return count;
}

function updateExhaust(dt) {
  for (let i = DV_PUFFS.length - 1; i >= 0; i--) {
    const s = DV_PUFFS[i], u = s.userData;
    u.life += dt;
    const k = u.life / u.max;
    if (k >= 1 || !s.parent) {
      if (s.parent) s.parent.remove(s);
      s.material.dispose();
      DV_PUFFS.splice(i, 1);
      continue;
    }
    s.position.x += u.vx * dt;
    s.position.y += u.vy * dt;
    s.position.z += u.vz * dt;
    u.vy *= .985;
    u.vz *= .97;
    s.scale.setScalar(u.base + k * .55);
    s.material.opacity = .5 * (1 - k) * (1 - k);
  }
}

/* The original four shipped pre-fitted. Everything after them comes straight
   from image-to-3D, so it is measured once: 1.7 units tall, centred on X and Z,
   feet on the floor — the frame the seat offsets already assume. */
function fitDriverModel(src) {
  const holder = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(src);
  holder.add(inner);
  inner.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  inner.scale.setScalar(1.7 / Math.max(size.y, 0.001));
  box = new THREE.Box3().setFromObject(inner);
  const centre = box.getCenter(new THREE.Vector3());
  inner.position.set(-centre.x, -box.min.y, -centre.z);
  return holder;
}

/* Which file belongs to which racer, by name. Position in the list is no longer
   trusted: when Jet left the roster, every index after him shifted and Rook and
   Zed loaded each other's bodies. */
const DRIVER_MODEL_FOR_NAME = {
  Vex: 'vex', Trip: 'trip', Foreign: 'mole', Puff: 'static', Tiger: 'tiger',
  Beanie: 'beanie', Smoke: 'jungle', Jinx: 'sticker', Sky: 'tusk',
  Freddy: 'braidz', Rook: 'rook', Zed: 'zed', Freeze: 'freeze',
  'Dr. Bong': 'bong', Cloudy: 'cloudy'
};
async function loadDriverModels(file) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const name=file;
  await new Promise(resolve => {
    loader.load(modelUrl('drivers', name), gltf => {
      const named = racers.findIndex(r => DRIVER_MODEL_FOR_NAME[r.name] === name);
      const slot = named >= 0 ? named : DRIVER_MODEL_FILES.indexOf(name);
      const model = slot < 4 ? gltf.scene : fitDriverModel(gltf.scene);
      DRIVER_MODELS.set(slot, model);
      DRIVER_MODEL_BY_FILE.set(name, model);
      resolve();
    }, undefined, () => resolve());
  });
  /* QA hook: what each racer will actually show. */
  window.__drvMap = () => racers.map((r, i) => ({name: r.name, file: DRIVER_MODEL_FOR_NAME[r.name], loaded: DRIVER_MODELS.has(i)}));
}

/* Phones: the garage turntable's WebGL context is parked (released) while a
   race runs, so iOS never holds a second context with its own copy of every
   kart and driver texture. It is restored on the same canvas as soon as the
   garage or the podium needs it again; three.js re-uploads on restore. */
let dvParked = false;
function parkDriverView() {
  if (!isTouch || !dvRenderer || dvParked) return;
  try { dvRenderer.forceContextLoss(); dvParked = true; } catch (e) {}
}
function unparkDriverView() {
  if (!dvParked || !dvRenderer) return;
  dvParked = false;
  try { dvRenderer.forceContextRestore(); } catch (e) {}
}
function initDriverView() {
  const canvas = $('driverCanvas');
  if (!canvas || dvRenderer) return;
  dvRenderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true});
  dvRenderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  dvScene = new THREE.Scene();
  dvCamera = new THREE.PerspectiveCamera(30, 1.2, .1, 60);
  dvCamera.position.set(0, 1.05, 4.2);
  dvCamera.lookAt(0, .85, 0);
  dvScene.add(new THREE.HemisphereLight('#ffffff', '#54628a', 2.1));
  const key = new THREE.DirectionalLight('#fff3e0', 2.8); key.position.set(2.4, 4.2, 3.2); dvScene.add(key);
  const rim = new THREE.DirectionalLight('#8fd6ff', 1.6); rim.position.set(-3.2, 2.4, -2.4); dvScene.add(rim);
  const size = () => {
    const w = canvas.clientWidth || 360, h = Math.round(w * (300 / 360));
    dvRenderer.setSize(w, h, false);
    dvCamera.aspect = w / h;
    dvCamera.updateProjectionMatrix();
    refitTurntable();
  };
  restoreDriverView=()=>{dvRenderer.setPixelRatio(Math.min(devicePixelRatio||1,2));size()};
  size();
  window.addEventListener('resize',()=>{if(!showroom?.active)size()});
  paintDriverView(selected);
  const tick = (ts) => {
    requestAnimationFrame(tick);
    if (!dvRenderer||showroom?.active||document.getElementById("filmStage")||$('menu').hidden||!$('loading').hidden||document.hidden) return;
    if (dvParked) { unparkDriverView(); return; }
    const inBay=canvas.parentElement?.id==="bayRig";
    if(inBay&&ts&&dvLastTs&&ts/1000-dvLastTs<.029)return;
    if(!inBay&&pit&&!pit.visible(ts||0))return;
    const nowS = (ts || 0) / 1000;
    pulse.value=jumpReduced.matches?0:nowS*2.8;
    const dt = dvLastTs ? Math.min(.05, Math.max(0, nowS - dvLastTs)) : .016;
    dvLastTs = nowS;
    if (dvSpinT > 0) {
      dvSpinT = Math.max(0, dvSpinT - dt / DV_SPIN_SECONDS);
      const p = 1 - dvSpinT;
      /* ease-in-out so it kicks off, whips round and settles */
      const eased = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      dvAngle = dvSpinBase + eased * Math.PI * 2;
    } else {
      dvAngle += inBay ? (jumpReduced.matches?0:dt*.38) : .01;
    }
    if (dvCurrent) dvCurrent.rotation.y = dvAngle;
    updateExhaust(dt);
    if(pit&&!inBay)pit.draw(dvRenderer,dvScene,dvCamera,dvCurrent,ts||0);
    else dvRenderer.render(dvScene, dvCamera);
  };
  tick();
}

/* The turntable holds the kart and its driver together. It used to be the driver
   model alone on an invisible seat, which left the machine the player was
   choosing out of the frame entirely; both are cloned from the same assets the
   grid uses, livery included, so the preview cannot disagree with the race. */
function finishKartMaterial(source) {
  const m = source.clone();
  if (m.normalScale) m.normalScale.set(.4, .4);
  if ('envMapIntensity' in m) m.envMapIntensity = .44;
  if (m.isMeshStandardMaterial) {
    m.metalness = Math.min(.48,.13+m.metalness*.52);
    m.roughness = Math.min(.59,Math.max(m.roughness*.61,.32));
  }
  return m;
}
function dressKartMesh(o) {
  if (!o.isMesh || !o.material) return;
  o.material = Array.isArray(o.material) ? o.material.map(finishKartMaterial) : finishKartMaterial(o.material);
}
function turntableRig(modelIndex, driverIndex,paint=true) {
  if(modelIndex===15)return ghostRig();
  const rig = new THREE.Group();
  const src = KART_MODELS.get(modelIndex);
  if (!src) {
    const d = driverModel(driverIndex);
    if (d) rig.add(d.clone(true));
    return rig;
  }
  const body = src.clone(true);
  body.scale.setScalar(KART_MODEL_SCALE);
  body.traverse(dressKartMesh);
  body.userData.isKart = true;   /* tagged so a driver-only capture hides the kart, not everything */
  rig.add(body);
  if(paint){applyLivery(body,rig);styleKart(body,modelIndex,careerTotal())}
  /* The thruster bodies arrive centred on their own origin, so half of them sat
     under the turntable floor and the driver was being seated against a buried
     box — which is why he never looked like he was on the bike. Drop them onto
     y = 0 first, then seat. */
  try {
    const bb = new THREE.Box3().setFromObject(body);
    if (bb.min.y < -0.001) body.position.y -= bb.min.y;
  } catch (err) {}
  addDriver(rig, modelIndex, driverIndex, false);
  /* The measured rule has to reach the preview too, or the garage shows the old
     perched seat while the grid shows the corrected one. */
  /* Smoke is grid-only: his garage pose is signed off, so the preview keeps it. */
  try { if (MEASURED_SEAT[Number(modelIndex)]) forceSeatRow(rig, modelIndex, driverIndex); } catch (err) {}
  try { dvFitAxisZ = depthIsZ(rig); } catch (err) { dvFitAxisZ = true; }
  /* A driver that leaves the frame for part of a revolution is being culled:
     the mesh keeps its unscaled bounding sphere, so at some angles the frustum
     test says "off screen" and the character blinks out of the cockpit. */
  try {
    rig.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  } catch (err) {}
  /* Traverse, don't just look at direct children: the driver may be nested under
     the pivot the preview wraps the rig in. */
  if (PREVIEW_DRIVER_ROT[modelIndex] !== undefined) {
    try {
      rig.traverse(o => {
        if (!(o.userData && o.userData.isDriver)) return;
        o.rotation.y = PREVIEW_DRIVER_ROT[modelIndex];
        const lean = PREVIEW_DRIVER_LEAN[modelIndex];
        if (lean) o.rotation.x = -lean;
        const sink = PREVIEW_DRIVER_SINK[modelIndex];
        if (sink) o.position.y -= sink;
      });
    } catch (err) {}
  }
  if(paint)dress(rig,driverIndex);
  return rig;
}

/* Live fit for the hover bike. The rider is a full seated figure and the bike
   has no cockpit, so no fraction of a bounding box lands him right first time.
   This panel moves him in front of the person who can actually see him: four
   sliders, applied live, with the numbers shown so they can be baked in. */
/* Seat fit, per kart, in kart space. Written by the garage fit panel and read
   by the seating code below, so one set of numbers drives both the turntable
   and the race rig. Persisted so a value survives a reload while tuning. */
/* v2: v1 could store a slider's minimum as if it were a tuned value. */
/* v3: the baked table is the source of truth. v2 rows were written by tuning
   sessions against older rigs and silently overrode the build on that device —
   which is why a kart could look right on one phone and wrong on another. */
const SEAT_FIT_KEY = 'sd-seat-fit-v3';
/* Values pasted here ship with the build. Anything the fit panel saves locally
   layers on top, so tuning keeps working after a reload without a rebuild. */
const SEAT_FIT_DEFAULT = {"0":{"scale":0.92,"back":-0.16,"up":0.33,"turn":0},"1":{"scale":1,"back":-0.1,"up":0.04,"turn":0},"2":{"scale":1,"back":-0.1,"up":0,"turn":0},"3":{"scale":0.88,"back":-0.16,"up":0.1,"turn":0},"4":{"scale":0.85,"back":0,"up":0,"turn":0},"5":{"scale":0.92,"back":-0.16,"up":0.04,"turn":0},"6":{"scale":0.93,"back":0.21,"up":0.27,"turn":0},"7":{"scale":1,"back":0,"up":0.1,"turn":0},"9":{"scale":1,"back":0.1,"up":-0.1,"turn":0},"10":{"scale":1,"back":-0.19,"up":-0.16,"turn":0},"11":{"scale":1,"back":0,"up":-0.13,"turn":0},"12":{"scale":0.84,"back":-0.59,"up":0.61,"turn":1.47},"14:14":{"scale":0.88,"back":-0.07,"side":-1.19,"up":0.04,"turn":-1.65},"0:11":{"scale":1,"back":0,"up":-0.13,"turn":0},"0:12":{"scale":0.84,"back":-0.04,"up":0.47,"turn":1.47},"2:12":{"scale":0.84,"back":-0.1,"up":0.47,"turn":1.47},"1:12":{"scale":0.84,"back":-0.24,"up":0.47,"turn":1.47},"3:12":{"scale":0.84,"back":-0.1,"up":0.61,"turn":1.47},"4:12":{"scale":0.84,"back":-0.13,"up":0.61,"turn":1.47},"5:12":{"scale":0.84,"back":-0.59,"up":0.61,"turn":1.47},"6:12":{"scale":0.84,"back":-0.1,"up":0.61,"turn":1.47},"7:12":{"scale":0.84,"back":-0.62,"up":0.61,"turn":1.47},"8:12":{"scale":0.84,"back":-0.47,"up":0.56,"turn":1.47},"9:12":{"scale":0.84,"back":-0.59,"up":0.61,"turn":1.47},"10:12":{"scale":0.84,"back":-0.59,"up":0.61,"turn":1.47},"11:12":{"scale":0.84,"back":-0.59,"up":0.61,"turn":1.47},"11:11":{"scale":1,"back":0,"up":-0.07,"turn":0},"11:10":{"scale":1,"back":-0.19,"up":-0.16,"turn":0},"11:9":{"scale":1,"back":0.1,"up":-0.1,"turn":0},"8:9":{"scale":1,"back":0.16,"up":-0.5,"turn":0},"9:9":{"scale":1,"back":0.01,"up":-0.47,"turn":0},"9:10":{"scale":1,"back":0.01,"up":-0.53,"turn":0},"8:10":{"scale":1,"back":0.04,"up":-0.53,"turn":0},"7:10":{"scale":1,"back":-0.19,"up":-0.16,"turn":0},"6:10":{"scale":1,"back":-0.19,"up":-0.16,"turn":0},"0:10":{"scale":1,"back":-0.19,"up":-0.16,"turn":0},"0:0":{"scale":0.92,"back":-0.16,"up":0.04,"turn":0},"1:0":{"scale":0.92,"back":-0.16,"up":-0.02,"turn":0},"2:0":{"scale":0.92,"back":-0.16,"up":0.33,"turn":0},"3:0":{"scale":0.92,"back":-0.16,"up":0.18,"turn":0},"4:0":{"scale":0.92,"back":-0.16,"up":0.33,"turn":0},"5:0":{"scale":0.92,"back":-0.16,"up":0.33,"turn":0},"6:0":{"scale":0.92,"back":-0.16,"up":0.33,"turn":0},"7:0":{"scale":0.92,"back":-0.16,"up":0.33,"turn":0},"8:0":{"scale":0.92,"back":0.07,"up":-0.19,"turn":0},"8:1":{"scale":1,"back":0.1,"up":-0.39,"turn":0},"8:2":{"scale":1,"back":-0.04,"up":-0.27,"turn":0},"8:3":{"scale":0.88,"back":0.18,"up":-0.24,"turn":0},"8:4":{"scale":0.85,"back":0.07,"up":-0.19,"turn":0},"8:5":{"scale":0.92,"back":-0.02,"up":-0.19,"turn":0},"8:6":{"scale":0.93,"back":0.41,"up":-0.13,"turn":0},"8:7":{"scale":1,"back":0.1,"up":-0.16,"turn":0},"8:8":{"scale":1.11,"back":-0.02,"up":-0.24,"turn":0},"8:11":{"scale":1,"back":0.1,"up":-0.47,"turn":0},"9:11":{"scale":1,"back":0,"up":-0.44,"turn":0},"9:8":{"scale":1,"back":0,"up":-0.3,"turn":0},"9:7":{"scale":1,"back":0.18,"up":-0.24,"turn":0.21},"9:6":{"scale":0.93,"back":0.44,"up":-0.1,"turn":0},"9:5":{"scale":0.92,"back":-0.02,"up":-0.13,"turn":0},"9:4":{"scale":0.85,"back":0.13,"up":-0.27,"turn":0},"9:3":{"scale":0.88,"back":0.16,"up":-0.3,"turn":0},"9:2":{"scale":1,"back":0.07,"up":-0.27,"turn":0},"9:1":{"scale":1,"back":0.07,"up":-0.39,"turn":0},"9:0":{"scale":0.92,"back":-0.02,"up":-0.19,"turn":0},"10:0":{"scale":0.92,"back":-0.16,"up":0.33,"turn":0},"12:11":{"scale":1,"back":0.04,"up":0.24,"turn":0.21},"12:0":{"scale":1.17,"back":-0.33,"up":0.18,"turn":0},"0:13":{"scale":0.85,"back":0.13,"up":-0.39,"turn":1.59},"1:13":{"scale":0.84,"back":0.18,"up":-0.44,"turn":1.83},"2:13":{"scale":0.92,"back":0.16,"up":-0.59,"turn":1.59},"3:13":{"scale":0.68,"back":0.1,"up":-0.27,"turn":1.65},"4:13":{"scale":0.77,"back":0.01,"up":-0.39,"turn":1.77},"5:13":{"scale":0.76,"back":0.04,"up":-0.3,"turn":1.65},"6:13":{"scale":0.83,"back":-0.1,"up":-0.33,"turn":1.77},"7:13":{"scale":0.73,"back":0,"up":-0.33,"turn":1.71},"8:13":{"scale":0.91,"back":0.13,"up":-0.79,"turn":1.47},"9:13":{"scale":0.85,"back":0.16,"up":-0.76,"turn":1.77},"10:13":{"scale":0.8,"back":0.21,"up":-0.44,"turn":1.95},"11:13":{"scale":0.88,"back":0.27,"up":-0.47,"turn":1.89},"12:13":{"scale":0.85,"back":0.27,"up":0.1,"turn":1.47},"12:12":{"scale":0.83,"back":0.07,"up":-0.36,"turn":1.41},"12:10":{"scale":0.81,"back":-0.19,"up":0.38,"turn":0},"12:9":{"scale":0.97,"back":0.1,"up":0.18,"turn":0},"12:7":{"scale":1,"back":-0.02,"up":0.3,"turn":0},"12:6":{"scale":0.88,"back":-0.3,"up":0.33,"turn":0},"12:5":{"scale":0.92,"back":-0.53,"up":0.21,"turn":0},"12:4":{"scale":0.85,"back":-0.47,"up":0,"turn":0},"12:3":{"scale":1.35,"back":-0.27,"up":0.1,"turn":0},"12:2":{"scale":1.07,"back":-0.1,"up":0.18,"turn":0},"12:1":{"scale":0.93,"back":-0.1,"up":0.04,"turn":0},"11:6":{"scale":1.16,"back":0.21,"up":0.24,"turn":0},"11:5":{"scale":0.92,"back":-0.16,"up":0.04,"turn":0},"11:4":{"scale":0.85,"back":0,"up":0,"turn":0},"11:2":{"scale":1,"back":-0.1,"up":0,"turn":0},"0:6":{"scale":0.93,"back":0.21,"up":0.27,"turn":0},"2:6":{"scale":0.93,"back":0.21,"up":0.27,"turn":0},"13:13":{"scale":1,"back":-0.07,"up":-0.47,"turn":1.65},"10:10":{"scale":1,"back":-0.19,"up":-0.16,"turn":0},"7:7":{"scale":1,"back":0,"up":0.1,"turn":0}};
let SEAT_FIT = {};
/* A fit link carries the whole table in the hash, so a tuning session can be
   handed over without anyone retyping numbers. */
try {
  const h = decodeURIComponent((location.hash || '').replace(/^#/, ''));
  if (h) {
    const parsed = JSON.parse(h);
    if (parsed && typeof parsed === 'object') SEAT_FIT = Object.assign(SEAT_FIT, parsed);
  }
} catch (err) {}
try {
  SEAT_FIT = Object.assign({}, SEAT_FIT_DEFAULT, JSON.parse(localStorage.getItem(SEAT_FIT_KEY) || '{}') || {});
} catch (err) { SEAT_FIT = Object.assign({}, SEAT_FIT_DEFAULT); }
/* A fit belongs to one driver on one vehicle: Vex on the bike and Trip on the
   bike are different poses, so the row key is `driver:kart`. A bare kart key is
   still read as a fallback for rows written before this. */
function fitKey(driver, kart) {
  return (driver === null || driver === undefined) ? String(Number(kart)) : Number(driver) + ':' + Number(kart);
}
function fitFor(kart, driver = selected) {
  const key = fitKey(driver, kart);
  if (!SEAT_FIT[key]) {
    /* Rows written before the pair key existed are per kart; treat them as the
       first driver's, so nothing tuned earlier is lost when the key changes. */
    const legacy = SEAT_FIT[String(Number(kart))];
    SEAT_FIT[key] = legacy ? {...legacy} : {scale: 1, back: 0, up: 0, turn: 0, side: 0};
  }
  return SEAT_FIT[key];
}
function saveSeatFit() {
  try { localStorage.setItem(SEAT_FIT_KEY, JSON.stringify(SEAT_FIT)); } catch (err) {}
}
let dvDriverNode = null;
/* Which local axis runs nose-to-tail, decided once when the rig is built.
   Measuring it per frame from the spinning pivot's WORLD box flips Z to X and
   back every half revolution, which is what makes a driver with a non-zero seat
   offset slide in and out of the cockpit as the turntable turns. */
let dvFitAxisZ = true;
/* Which kart the current turntable rig belongs to. The fit is applied from THIS
   row, not from whatever is selected right now: during a selection change the
   rig and the pick are briefly different, and reading the pick threw one
   vehicle's tuned numbers onto another's model. */
let dvFitKart = -1, dvFitDriver = -1;

/* Which local axis runs nose-to-tail for this body. Karts face +Z, but the
   hover bodies and the ice kart are wider than they are long in model space, so
   their depth is X — writing BACK into Z slid them sideways. */
/* BACK runs along the kart's fore/aft axis; SIDE runs across it. On bodies whose
   depth is X those two swap, so mapping both by hand made BACK and SIDE move the
   driver along the same axis — which reads as "both sliders do the same thing".
   One helper decides both, from the same cached axis. */
function seatOffsets(axisZ, back, side) {
  return axisZ ? {x: side, z: back} : {x: back, z: side};
}

function depthIsZ(kart) {
  try {
    const b = new THREE.Box3();
    for (const c of kart.children) if (!(c.userData && c.userData.isDriver)) b.expandByObject(c);
    const sx = b.max.x - b.min.x, sz = b.max.z - b.min.z;
    return sz >= sx;
  } catch (err) { return true; }
}

function applyBikeFit() {
  const n = dvDriverNode;
  /* Karts on the measured rule own their seat: re-applying the stored row here
     would put back the perched position the rule just corrected. */
  if (MEASURED_SEAT[Number(dvFitKart)]) return;
  if (!n) return;
  if (dvFitKart !== Number(kartPick)) return;   /* rig is stale, it will be rebuilt */
  const f = fitFor(dvFitKart, dvFitDriver);
  if (!n.userData.fitBase) {
    n.userData.fitBase = {s: n.scale.x, x: n.position.x, y: n.position.y, z: n.position.z, r: n.rotation.y};
  }
  const b = n.userData.fitBase;
  n.scale.setScalar(b.s * f.scale);
  const alongZ = dvFitAxisZ;
  const so = seatOffsets(alongZ, f.back || 0, f.side || 0);
  n.position.set(b.x + so.x, b.y + f.up, b.z + so.z);
  n.rotation.y = b.r + f.turn;
}

/* What the panel could not show before: where the driver actually sits relative
   to the bodywork. HEAD is the gap from the driver's top to the kart's top,
   FEET from his lowest point to the kart's floor — the two numbers that decide
   whether he reads as seated or buried. */
function seatReadout() {
  try {
    const dv = window.__dv;
    if (!dv || !dv.rig || !dv.driver) return '';
    dv.rig.updateMatrixWorld(true);
    let hull = null;
    dv.rig.traverse(o => { if (!hull && o.userData && o.userData.isKart) hull = o; });
    if (!hull) dv.rig.traverse(o => { if (!hull && o.isMesh) hull = o; });
    if (!hull) return '';
    const boxOf = (root) => {
      const b = new THREE.Box3();
      let any = false;
      root.traverse(o => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
        const p = o.geometry.attributes.position, e = o.matrixWorld.elements;
        for (let k = 0; k < p.count; k += 29) {
          b.expandByPoint(new THREE.Vector3(p.getX(k), p.getY(k), p.getZ(k)).applyMatrix4(o.matrixWorld));
          any = true;
        }
      });
      return any ? b : null;
    };
    const kb = boxOf(hull), db = boxOf(dv.driver);
    if (!kb || !db) return '';
    const f = v => (v >= 0 ? '+' : '') + v.toFixed(2);
    return 'HEAD ' + f(db.max.y - kb.max.y) + ' FEET ' + f(db.min.y - kb.min.y);
  } catch (err) { return ''; }
}

function syncFitPanel() {
  const panel = document.getElementById('fitPanel');
  if (!panel) return;
  const f = fitFor(kartPick, selected);
  panel.querySelectorAll('input[data-fit-key]').forEach(input => {
    const key = input.dataset.fitKey;
    input.value = String(f[key]);
    const out = document.getElementById(input.id + 'o');
    if (out) out.textContent = Number(f[key]).toFixed(2);
  });
  const idx = Number(kartPick);
  const cap = document.getElementById('fitKart');
  const rowOut = document.getElementById('fitRowOut');
  if (rowOut) {
    /* One row, on screen, no clipboard involved: screenshot or read it off. */
    const key = fitKey(selected, kartPick);
    const r = fitFor(kartPick, selected);
    rowOut.textContent = key + ' ' + JSON.stringify({scale: r.scale, back: r.back, side: r.side || 0, up: r.up, turn: r.turn});
  }
  if (cap) {
    cap.textContent = ((racers[selected] || {}).name || 'DRIVER').toUpperCase() + ' · ' + (KART_LABELS[idx] || 'KART')
      + (seatReadout() ? '  ' + seatReadout() : '');
  }
  const copyBtn = document.getElementById('fitCopy');
  if (copyBtn) copyBtn.textContent = 'COPY ALL (' + Object.keys(SEAT_FIT).length + ' rows)';
  const rows = document.getElementById('fitRows');
  if (rows) {
    /* Every vehicle owns its own row: this shows which ones have been tuned, so
       it is obvious that a change here cannot touch another kart. */
    rows.textContent = KART_LABELS.map((lab, k) => {
      const r = SEAT_FIT[fitKey(selected, k)];
      const tuned = r && (r.scale !== 1 || r.back !== 0 || r.up !== 0 || r.turn !== 0);
      return (k === idx ? '[' + k + ']' : k) + (tuned ? '*' : '');
    }).join(' ');
  }
}

function buildFitPanel(fitForce) {
  /* Hidden from players: the panel only mounts with ?fit=1, so a normal load
     shows the garage with no seat tooling in the way. */
  /* Players cannot open this: the ADJUST SEAT button is gone from the shell and
     the panel now needs BOTH ?fit=1 and ?dev=1, so a guessed URL does nothing.
     The baked table is the only thing that seats a driver. */
  const devQuery = /[?&]fit=1/.test(location.search) && /[?&]dev=1/.test(location.search);
  if (!fitForce && !devQuery) return;
  if (document.getElementById('fitPanel')) return;
  const el = document.createElement('div');
  el.id = 'fitPanel';
  const row = (id, label, min, max, step) =>
    '<label for="' + id + '" style="display:flex;align-items:center;gap:6px;margin:3px 0">'
    + '<span style="width:52px">' + label + '</span>'
    + '<input id="' + id + '" type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="0" style="flex:1">'
    + '<output id="' + id + 'o" style="width:44px;text-align:right">0</output></label>';
  el.innerHTML = '<b id="fitToggle" style="letter-spacing:2px;color:#ffd166;cursor:pointer">SEAT FIT ▾</b><span id="fitKart" style="float:right;color:#9fe3c8;font-size:9px"></span>'
    + '<div id="fitRows" style="font-size:8px;color:#8aa0ae;margin:2px 0 4px"></div>'
    + row('fitScale', 'SCALE', 0.4, 1.8, 0.01)
    + row('fitBack', 'BACK', -1.5, 1.5, 0.01)
    + row('fitSide', 'SIDE', -1.5, 1.5, 0.01)
    + row('fitUp', 'UP', -1.5, 1.5, 0.01)
    + row('fitTurn', 'TURN', -3.15, 3.15, 0.01)
    + '<div id="fitRowOut" style="margin-top:6px;padding:5px;background:#000a;border:1px solid #2c3a44;border-radius:6px;font:10px/1.35 ui-monospace,monospace;color:#9fe3c8;word-break:break-all">—</div>'
    + '<button id="fitCopy" style="margin-top:5px;width:100%">COPY ALL KARTS</button>'
    + '<button id="fitCopyTuned" style="margin-top:3px;width:100%">COPY TUNED ONLY</button>'
    + '<button id="fitReset" style="margin-top:3px;width:100%">RESET THIS ROW</button>'
    + '<button id="fitLink" style="margin-top:3px;width:100%">COPY LINK</button>'
    + '<button id="fitSaveAll" style="margin-top:3px;width:100%;background:#2f7d4f;color:#eafff4">SAVE ALL</button>'
    + '<div id="fitOut" style="font-size:9px;color:#9fe3c8;margin-top:3px;word-break:break-all"></div>';
  el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;width:250px;padding:8px 9px;border-radius:10px;'
    + "background:#0b1116f2;border:1px solid #ffffff2a;color:#e9f2f6;font:600 10px/1.3 'Barlow Condensed',sans-serif";
  document.body.appendChild(el);
  const bind = (id, key) => {
    const input = document.getElementById(id), out = document.getElementById(id + 'o');
    const sync = () => {
      const f = fitFor(kartPick, selected);
      f[key] = Number(input.value);
      out.textContent = Number(input.value).toFixed(2);
      saveSeatFit();
      applyBikeFit();
    };
    input.dataset.fitKey = key;
    /* Seed from the stored row before the first sync, or the slider's own
       minimum gets written back as if it were a tuned value. */
    input.value = String(fitFor(kartPick, selected)[key]);
    input.addEventListener('input', sync);
    sync();
  };
  const tg = document.getElementById('fitToggle');
  if (tg) tg.onclick = () => {
    const body = document.getElementById('fitBody');
    if (!body) return;
    const hidden = body.style.display === 'none';
    body.style.display = hidden ? '' : 'none';
    tg.textContent = hidden ? 'SEAT FIT \u25be' : 'SEAT FIT \u25b8';
  };
  bind('fitScale', 'scale'); bind('fitBack', 'back'); bind('fitUp', 'up'); bind('fitTurn', 'turn'); bind('fitSide', 'side');
  document.getElementById('fitReset').onclick = () => {
    SEAT_FIT[fitKey(selected, kartPick)] = {scale: 1, back: 0, up: 0, turn: 0, side: 0};
    saveSeatFit();
    syncFitPanel();
    applyBikeFit();
  };
  document.getElementById('fitSaveAll').onclick = () => {
    saveSeatFit();
    const txt = JSON.stringify(SEAT_FIT);
    const out = document.getElementById('fitOut');
    if (out) out.textContent = 'SAVED · ' + Object.keys(SEAT_FIT).length + ' rows · ' + txt;
    navigator.clipboard && navigator.clipboard.writeText(txt).catch(() => {});
    const bb = document.getElementById('fitSaveAll');
    if (bb) { bb.textContent = 'SAVED'; setTimeout(() => { bb.textContent = 'SAVE ALL'; }, 1600); }
    console.log('[seat-fit saved]', txt);
  };
  document.getElementById('fitLink').onclick = () => {
    const url = location.origin + location.pathname + '?fit=1#' + encodeURIComponent(JSON.stringify(SEAT_FIT));
    document.getElementById('fitOut').textContent = url;
    navigator.clipboard && navigator.clipboard.writeText(url).catch(() => {});
    console.log(url);
  };
  const tunedBtn = document.getElementById('fitCopyTuned');
  if (tunedBtn) tunedBtn.onclick = () => {
    /* 102 rows is unreadable on a phone. This exports only the rows that differ
       from stock, so the output is a handful of lines you can actually read. */
    const out = {};
    for (const [k, v] of Object.entries(SEAT_FIT)) {
      if (v.scale === 1 && v.back === 0 && v.up === 0 && v.turn === 0 && (v.side || 0) === 0) continue;
      out[k] = v;
    }
    const txt = JSON.stringify(out);
    const box = document.getElementById('fitOut');
    if (box) box.textContent = txt;
    navigator.clipboard && navigator.clipboard.writeText(txt).catch(() => {});
    console.log(txt);
  };
  document.getElementById('fitCopy').onclick = () => {
    const txt = JSON.stringify(SEAT_FIT);
    document.getElementById('fitOut').textContent = txt;
    navigator.clipboard && navigator.clipboard.writeText(txt).catch(() => {});
    console.log(txt);
  };
}

/* Frame the camera to whatever is on the turntable. The rig spins, and a kart
   is long and low, so the fit is solved against the worst case of the turn: a
   box of the footprint's diagonal swept through every angle, at the rig's top
   and bottom. The camera then never clips a nose or a rear wheel mid-rotation. */
function refitTurntable() {
  if (!dvCamera || !dvFit) return;
  const {radius, yMin, yMax, lift} = dvFit;
  const corners = [];
  for (const y of [yMin, yMax]) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    corners.push(new THREE.Vector3(sx * radius, y, sz * radius));
  }
  const tmp = new THREE.Vector3();
  const fits = d => {
    dvCamera.position.set(0, lift, d);
    dvCamera.lookAt(0, 0, 0);
    dvCamera.updateMatrixWorld(true);
    for (const p of corners) {
      /* Copy per test: project() writes through the vector it is given, and the
         corners have to survive every step of the search. */
      const v = tmp.copy(p).project(dvCamera);
      if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) return false;
      if (Math.abs(v.x) > .97 || Math.abs(v.y) > .97) return false;
    }
    return true;
  };
  let lo = 1.2, hi = 40;
  if (!fits(hi)) { fits(hi); return; }
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid; else lo = mid;
  }
  fits(hi);
}


function warmNeighbors(index){
 clearTimeout(garageTimer);
 if(navigator.connection?.saveData)return;
 const targets=[];
 for(const step of [1,-1]){
   for(let n=1;n<racers.length;n++){
    const id=(Number(index)+step*n+racers.length)%racers.length;
    if(driverUnlocked(id)){targets.push(id);break}
   }
 }
 const warm=async()=>{
   if(!targets.length||running||counting||document.hidden||$('menu').hidden||!$('loading').hidden||Number(selected)!==Number(index))return;
   const id=targets.shift();
   await prepareModels([{driver:id,kart:KART_FOR_DRIVER[id]??id}]);
   if(targets.length&&Number(selected)===Number(index))garageTimer=setTimeout(warm,160)
 };
 garageTimer=setTimeout(warm,280);
}
function paintDriverView(i,attempted=false) {
  const ticket=++viewRequest;
  if($('bayRig'))$('bayRig').style.setProperty('--pendingPilot','url(/assets/story/actor'+(ghostPick?15:Number(i))+'.webp)');
  if(ghostPick&&!ghostModel){
    $('driverCanvas')?.classList.add('warmingModel');
    loadGhost().then(()=>{if(ghostPick)paintDriverView(selected,true)}).catch(()=>{});
    return;
  }
  if(!attempted&&dvScene&&!ghostPick)warmNeighbors(i);
  if(!dvScene&&$('driverCanvas'))$('driverCanvas').classList.add('warmingModel');
  garageKit(Number(kartPick),careerTotal(),()=>paintDriverView(selected));
  if(!attempted&&dvScene&&!ghostPick&&(!driverModel(i)||!KART_MODELS.has(Number(kartPick)))){
    const kart=kartPick;
    $('driverCanvas').classList.add('warmingModel');
    prepareModels([{driver:i,kart}]).then(()=>{
      if(ticket===viewRequest&&Number(selected)===Number(i)&&kartPick===kart)paintDriverView(i,true);
    });
    return;
  }
  $('driverCanvas').classList.remove('warmingModel');
  const name = ghostPick ? 'GHOST 00' : ((racers[i] || {}).name || 'DRIVER').toUpperCase();
  if ($('driverViewName')) {
    $('driverViewName').textContent = KART_LABELS[kartPick] ? `${name} · ${KART_LABELS[kartPick]}` : name;
  }
  if (!dvScene) return;
  if (dvCurrent) { dvScene.remove(dvCurrent); dvCurrent = null; }
  dvDriverNode = null;
  dvFitKart = Number(kartPick);
  dvFitDriver = Number(i);
  syncFitPanel();
  const rig = ghostPick ? turntableRig(15, 15) : turntableRig(kartPick, i);
  rig.traverse(o => { if (!dvDriverNode && o.userData && o.userData.isDriver) dvDriverNode = o; });
  applyBikeFit();
  buildFitPanel();
  if (!rig.children.length) { dvFit = null; return; }
  /* Centre the rig on its own bounding box, then spin a pivot around that, so
     the kart turns on the spot instead of orbiting the camera. */
  const box = new THREE.Box3().setFromObject(rig);
  const centre = new THREE.Vector3();
  box.getCenter(centre);
  rig.position.sub(centre);
  const size = new THREE.Vector3();
  box.getSize(size);
  /* The swept footprint of the spin, in pivot space: half the box diagonal
     across (the widest the kart ever gets mid-turn), top and bottom of the rig
     up. */
  /* The bike is long and thin, so the swept-diagonal fit pushes the camera far
     back and it reads as a tiny model on a big turntable. Frame this one
     tighter; every other kart keeps the solved fit. */
  const frameTight = Number(kartPick) === 12 ? 0.92 : 1;
  dvFit = {
    radius: Math.hypot(size.x, size.z) * .5 * frameTight,
    yMin: (box.min.y - centre.y) * frameTight,
    yMax: (box.max.y - centre.y) * frameTight,
    lift: Math.max(.15, size.y * .18)
  };
  const pivot = new THREE.Group();
  pivot.add(rig);
  /* Contact shadow shaped to the kart's footprint (not a circle around its
     length), so it reads as a shadow and never spills past the frame. */
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 32),
    new THREE.MeshBasicMaterial({color: '#000000', transparent: true, opacity: .34, depthWrite: false})
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(size.x * .52, size.z * .52, 1);
  shadow.position.y = box.min.y - centre.y + .02;
  pivot.add(shadow);
  dvScene.add(pivot);
  dvCurrent = pivot;
  window.__dv = {rig, pivot, driver: dvDriverNode, scene: dvScene};
  refitTurntable();
}

let ghostModel;
const ghostSpec={name:'Ghost 00',accent:'#52f4ff',number:'00',look:LOOKS[0]};
function loadGhost(){
 if(ghostModel)return Promise.resolve();
 return fetchModel('nightfall',async()=>{
   const gltf=await new GLTFLoader().loadAsync('/assets/story/ghost.glb');
   ghostModel=gltf.scene;
 })
}
/* Modest Ghost 00 upgrade: lift the dark cape/suit and kart panels so they read
   under race lighting the way they do on the brighter garage/podium stage, and
   give the cyan trim a slightly stronger glow. Materials are cloned once. */
const ghostMats=new Map();
function dressGhost(m){
 if(!m||!m.isMeshStandardMaterial)return m;
 if(ghostMats.has(m))return ghostMats.get(m);
 const c=m.clone(),n=m.name;
 if(n==='Rubber'){c.color.lerp(new THREE.Color('#1b2740'),.55);c.roughness=Math.min(c.roughness,.5);c.metalness=Math.max(c.metalness,.12)}
 else if(n==='Obsidian'||n==='Gunmetal'||n==='Onyx'){c.color.lerp(new THREE.Color('#243454'),.35);c.envMapIntensity=Math.max(c.envMapIntensity||1,1.1)}
 else if(n==='Plasma'||n==='Ion'){c.emissiveIntensity=(c.emissiveIntensity||1)*1.25}
 ghostMats.set(m,c);return c
}
/* The Ghost cape is modelled swept to one side (model -X, screen right from
   behind). Shift its trailing part back over the centre line so it hangs
   straight behind him; the part at his shoulders stays attached. */
function straightenGhostCape(body){
 body.traverse(o=>{
  if(!o.isMesh||!o.geometry)return;
  o.geometry.computeBoundingBox();
  const bb=o.geometry.boundingBox;
  if(!(bb.min.x<-1.2&&bb.min.z<-1.5&&bb.max.y>1.3&&bb.min.y>0.5))return;
  const g=o.geometry=o.geometry.clone(),pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
   const z=pos.getZ(i);
   if(z>=-.5)continue;
   const t=Math.min(1,(-.5-z)/.3),e=t*t*(3-2*t);
   const cx=Math.max(-1.1,Math.min(0,.8*z+.12));
   pos.setX(i,pos.getX(i)-cx*e);
  }
  pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 });
}
function ghostRig(){
 const rig=new THREE.Group(),body=ghostModel.clone(true);
 body.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(dressGhost):dressGhost(o.material)});
 straightenGhostCape(body);
 body.scale.setScalar(.88);body.position.z=1.03;rig.add(body);
 const wheels=['fl','fr','rl','rr'].map(key=>({roll:body.getObjectByName('wheel_'+key),front:key[0]==='f'}));
 rig.userData.wheels=wheels;rig.userData.model=15;
 rig.userData.spin=(dt,speed,steer=0)=>{
   for(const w of wheels){w.roll.rotation.x+=speed*dt/.46;if(w.front)w.roll.rotation.y=steer*.23}
 };
 return rig
}
function makeKart(spec, isPlayer, modelIndex, driverIndex) {
  if(modelIndex===15){
    const kart=ghostRig(),plate=nameplateSprite(ghostSpec,isPlayer);
    plate.position.y=3;plate.visible=!isPlayer;
    if(!isPlayer)kart.add(plate);
    Object.assign(kart.userData,{spec:ghostSpec,plate});
    scene.add(kart);return kart
  }
  const src = KART_MODELS.get(modelIndex);
  let kart;
  if (src) {
    /* The garage karts are the textured 3D models built from the driver art:
       one GLB per kart, pivot on the rear axle, front facing +Z, empty seat. */
    kart = new THREE.Group();
    /* The models ship with the wheels already cut out: a body node plus four
       pivot/wheel node pairs. Nothing is surgically split at runtime, so the kart
       can only ever render exactly as authored. */
    const body = src.clone(true);
    body.scale.setScalar(KART_MODEL_SCALE);
    body.traverse(dressKartMesh);
    // Skip rigid opponent meshes outside the camera. Animated rigs and the
    // player's model keep their authored visibility.
    if(!isPlayer)body.traverse(o=>{
      if(o.isMesh&&!o.isSkinnedMesh&&!o.morphTargetInfluences)o.frustumCulled=true;
    });
    kart.add(body);
    /* A fitted livery repaints the body and adds its under-glow. */
    kart.userData.paintBody=body;
    if(isPlayer){applyLivery(body,kart);kart.customBody=body}
    const wheels = [];
    for (const name of ['wheel_rl', 'wheel_rr', 'wheel_fl', 'wheel_fr']) {
      const roll = body.getObjectByName(name);
      if (!roll) continue;
      const pivot = roll.parent && /_pivot$/.test(roll.parent.name) ? roll.parent : null;
      wheels.push({roll, steer: pivot, front: name === 'wheel_fl' || name === 'wheel_fr'});
    }
    if (wheels.length) {
      kart.userData.wheels = wheels;
      kart.userData.spin = (dt, speed, steer) => {
        /* The models face +Z, so rolling forward is a POSITIVE rotation about X:
           the top of the tyre travels forward. Positive steer is to the right,
           and the lane axis is a quarter turn clockwise of +Z, so a right turn
           is a NEGATIVE Y rotation — the same sign the kart's nose uses. The
           other sign points the wheels out of the corner the kart is sliding
           into, which reads as steering from the rear. */
        const amount = Math.min(26, speed * .3) * dt;
        for (const w of wheels) {
          w.roll.rotation.x += amount;
          if (w.front && w.steer) w.steer.rotation.y = -steer * .46;
        }
      };
    }
    // The separate wheel and chassis decals already follow this kart.
    /* The garage grounds the bike's hull on its own bounding box before seating
       the rider; the track did not, so the same seat fractions resolved against
       a different box and he sat somewhere else. Ground it here too, for the
       bike only. */
    /* Ground EVERY race body on its own bounding box, exactly like the garage.
       Doing this only for the bike left the others sitting at their authored
       height, so a driver placed by the garage's numbers stood above the kart. */
    try {
      const bb = new THREE.Box3().setFromObject(body);
      if (bb.min.y < -0.001) body.position.y -= bb.min.y;
    } catch (err) {}
    /* Rival drivers are the single largest per-frame cost on a weak phone: five
       extra character meshes for machines you only see while passing them. On a
       low-power device the rivals race bare — the kart and its nameplate still
       say who they are — and the player keeps their driver. */
    /* Rival drivers are drawn again on every device. Culling them on low-power
       phones saved frame time but left the field looking like empty karts, which
       reads as a bug rather than a setting. */
    addDriver(kart, modelIndex, driverIndex);
    /* The garage is the source of truth for how a driver sits. The race kart
       built the same numbers against a body facing the opposite way, so a tuned
       'side' and 'turn' put some drivers beside or across their machine on
       track while the garage looked right. Copy the garage's LOCAL driver
       transform onto the race driver, so the two views cannot disagree. */
    try {
      /* Copy the garage's kart body AND driver, so the pair races exactly as it
         is previewed. Extracted to grid-seat.js and covered by a test. */
      const ref = turntableRig(modelIndex, driverIndex,false);
      const copied = copySeatFromRig(ref, kart);
      /* The garage pose IS the seat. Applying the row again after this double
         shifted anyone with a non-zero offset — which is what kept the grid out
         of step with the saved position. */
      /* The reference rig carries the BASE pose; its row is applied later during
         paint. So the copy gives the right base, and the row must still be
         applied on top — once. Record the copied pose as the base to apply to. */
      if (copied && copied.driver) {
        let d2 = null;
        kart.traverse(o => { if (!d2 && o.userData && o.userData.isDriver) d2 = o; });
        if (d2) d2.userData.seatBase = {s: d2.scale.x, x: d2.position.x, y: d2.position.y, z: d2.position.z, r: d2.rotation.y};
      }
      kart.userData.seatedByCopy = false;
      if (copied.driver) kart.userData.driver = driverIndex;
    } catch (err) {}
    kart.userData.model = modelIndex;
    if (!kart.userData.seatedByCopy) forceSeatRow(kart, modelIndex, driverIndex);
  } else {
    kart = buildKartModel(spec.look, isPlayer);
    /* Use the garage preview as the source of truth for the seated pose. The
       preview rig is built at rotation zero with the driver placed by the same
       code the garage shows, so copying its LOCAL transform onto the race driver
       reproduces exactly the pose that looks right — whatever kart it lands in,
       and whatever heading the race gives the vehicle. */
    /* Centre the shell on the group origin. A model whose pivot sits off its own
       centre draws off to one side of the road while every other kart sits
       middle-of-frame — the saucer's left drift. */
    try {
      let body = null;
      kart.traverse(o => { if (!body && o.userData && o.userData.isKart) body = o; });
      if (body) {
        const bb = new THREE.Box3().setFromObject(body);
        const c = new THREE.Vector3(); bb.getCenter(c);
        body.position.x -= c.x;
        body.position.z -= c.z;
        const sh = KART_BODY_SHIFT[isPlayer ? kartPick : kart.userData.model];
        if (sh) { body.position.x += sh.x; body.position.z += sh.z; }
      }
    } catch (err) {}
    /* This block used to hide the seated driver and add a SECOND copy lifted
       from a fresh garage rig. Two drivers, one hidden: the visible one and the
       measured one could disagree, and the hidden one kept the fallback seat.
       Each kart now carries exactly one driver, placed by copySeatFromRig. */

  }
  kart.userData.spec = spec;
  const plate = nameplateSprite(spec, isPlayer);
  plate.position.y = src ? 3.4 : plate.position.y;
  /* Your own kart never carries a nameplate. Hiding it per-frame was not
     enough — a branch could turn it back on, and a floating face above the seat
     reads as a rear-view mirror showing you the driver. Rivals keep theirs. */
  if (!isPlayer) kart.add(plate);
  kart.userData.plate = plate;
  plate.visible = !isPlayer;
  scene.add(kart);
  return kart;
}

/* ---------------------------------------------------------- contact shadows
   A soft dark ellipse laid flat on the road under each object. Rivals, crates
   and gate legs get one; the player kart also casts into a small real shadow
   map, so its decal is only a backing plate. */
let CONTACT_TEX = null;
let kartShadows = [];
function contactTexture() {
  return canvasTexture(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,.85)');
    g.addColorStop(.52, 'rgba(0,0,0,.44)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}
function contactShadow(w, d, opacity) {
  if (!CONTACT_TEX) CONTACT_TEX = contactTexture();
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({
    map: CONTACT_TEX, transparent: true, opacity: opacity === undefined ? .45 : opacity,
    depthWrite: false, toneMapped: false
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = .035;
  mesh.renderOrder = 1;
  group.add(mesh);
  return group;
}

/* GPU resources that outlive a circuit or a grid: the cached GLB models, the
   garage turntable, Ghost's banked materials and (optionally) the current karts. */
function sharedGpu(withKarts) {
  const roots = [...KART_MODELS.values(), ...DRIVER_MODELS.values(), ...DRIVER_MODEL_BY_FILE.values(), ghostModel, dvScene, ...ghostMats.values()];
  if (withKarts) roots.push(...karts, ...kartShadows);
  const keep = collectGpu(roots);
  for (const m of [...keep]) { const pm = m && m.isMaterial && P3.glossCache.get(m); if (pm) collectGpu(pm, keep); }
  if (CONTACT_TEX) keep.add(CONTACT_TEX);
  if (dvPuffTex) keep.add(dvPuffTex);
  return keep;
}
/* Phones keep only the models the current grid and the garage pick use; the
   rest are dropped from the cache and their GPU memory freed. A later pick
   reloads them (prepareModels already handles a missing model). */
function trimModelCaches() {
  if (!isTouch) return;
  try {
    const fileFor = i => DRIVER_MODEL_FOR_NAME[racers[i]?.name] || DRIVER_MODEL_FILES[i];
    const keepK = new Set([Number(kartPick)]), keepD = new Set([fileFor(Number(selected))]);
    for (const k of karts) { const r = k.userData.roster; if (r) { keepK.add(Number(r.kart)); keepD.add(fileFor(Number(r.driver))); } }
    const live = collectGpu([scene, dvScene, ghostModel]);
    const drop = [];
    for (const [k, m] of KART_MODELS) if (!keepK.has(Number(k))) { KART_MODELS.delete(k); drop.push(m); }
    for (const [f, m] of DRIVER_MODEL_BY_FILE) if (!keepD.has(f)) {
      DRIVER_MODEL_BY_FILE.delete(f);
      for (const [slot, v] of DRIVER_MODELS) if (v === m) DRIVER_MODELS.delete(slot);
      drop.push(m);
    }
    const keep = collectGpu([...KART_MODELS.values(), ...DRIVER_MODEL_BY_FILE.values(), ...DRIVER_MODELS.values()], live);
    for (const m of drop) disposeObject3D(m, keep);
    gpuStats.evicted += drop.length;
  } catch (e) {}
}
function buildKarts() {
  karts[0]?.userData.lamps?.dispose();
  karts.forEach(k => scene.remove(k));
  kartShadows.forEach(sh => scene.remove(sh));
  /* Every race clones each kart material (finishKartMaterial, gloss coat);
     free the previous grid's copies instead of leaving them on the GPU. */
  if (karts.length || kartShadows.length) {
    try {
      const keep = sharedGpu(false), freed = {geometries: 0, materials: 0, textures: 0};
      for (const o of [...karts, ...kartShadows]) {
        const n = disposeObject3D(o, keep, m => P3.kartMats.delete(m));
        for (const k in n) freed[k] += n[k];
      }
      gpuStats.karts = freed;
    } catch (e) {}
  }
  kartShadows = [];
  karts = [];
  /* The player races the kart picked in the garage; the three rivals take the
     remaining models, so no two karts on the grid are the same. */
  const everyKart = [...Array(KART_KEYS.length).keys()];
  const order = [kartPick, ...everyKart.filter(i => i !== kartPick)];
  /* Drivers are spread the same way: the player keeps the one they picked and
     the rivals take the other three, so nobody shares a driver. */
  /* The grid is sized from the roster, not a hardcoded four: every rival in
     strings.json gets a kart, a driver and a shadow. */
  const RIVAL_COUNT = rivalsInfo.length;
  const rivalDrivers = [...Array(racers.length).keys()].filter(i => i !== selected).slice(0, RIVAL_COUNT);
  if(racingGhost())order[0]=15;

  if (online?.active) online.room.peers.forEach((p,j)=>{order[j+1]=p.kart;rivalDrivers[j]=p.driver;});
  for (let i = 0; i < RIVAL_COUNT + 1; i++) {
    const spec = i === 0 ? driverSpec(selected) : rivalSpec(i - 1);
    const kart = makeKart(spec, i === 0, order[i], i === 0 ? selected : rivalDrivers[i - 1]);
    kart.userData.roster={driver:Number(i===0?selected:rivalDrivers[i-1]),kart:Number(order[i])};
    /* Guarantee a drawable driver on every kart, whichever build path produced
       it: a single NaN component removes the mesh from the frame entirely. */
    try {
      let drv = null;
      kart.traverse(o => { if (!drv && o.userData && o.userData.isDriver) drv = o; });
      kart.userData.driverNodes=[];
      kart.traverse(o=>{if(o.userData.isDriver)kart.userData.driverNodes.push(o)});
      if (drv) {
        /* The row is the seat, so it is applied here for every kart no matter
           which build path produced it. */
        try { forceSeatRow(kart, order[i], i === 0 ? selected : rivalDrivers[i - 1]); } catch (e) {}
        const p = drv.position;
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) p.set(0, DRIVER_SEAT_ONLY.y, DRIVER_SEAT_ONLY.z);
        if (!Number.isFinite(drv.scale.x) || drv.scale.x <= 0) drv.scale.setScalar(DRIVER_IN_KART);
        drv.visible = true;
      }
    } catch (err) {}
    const shadow = p3KartShadow(kart, i === 0 ? (isTouch ? .76 : .53) : .58);
    try { if(order[i]!==15)p3GlossKart(kart); } catch (e) {}
    if(kart.userData.paintBody){
      kart.userData.surfaceKit=styleKart(kart.userData.paintBody,Number(order[i]),careerTotal(),i!==0);
      delete kart.userData.paintBody;
    }
    if(i===0){
      dress(kart,selected);
      kart.userData.lamps=fitLamps(kart,Number(order[i]),canvasTexture);
    }
    if(Number(order[i])===11&&kart.customBody){
      const box=new THREE.Box3().setFromObject(kart.customBody);
      const c=box.getCenter(new THREE.Vector3()),span=box.getSize(new THREE.Vector3());
      kart.userData.jets=[-1,1].map(side=>new THREE.Vector3(c.x+span.x*.36,box.min.y+.24,c.z+side*span.z*.21));
      kart.userData.jetTip=new THREE.Vector3();
    }
    kart.userData.contact = shadow;
    // Favor texture detail on the player's kart and driver at oblique angles.
    if(i===0){
      const detail=Math.min(PERF.mode==='ultra'?(isTouch?8:16):(isTouch?6:8),renderer.capabilities.getMaxAnisotropy());
      kart.traverse(o=>{
        if(!o.isMesh)return;
        for(const m of [o.material].flat()){
          const map=m?.map;
          if(map&&map.anisotropy<detail){map.anisotropy=detail;map.needsUpdate=true}
        }
      });
    }
    karts.push(kart);
    kartShadows.push(shadow);
    scene.add(shadow);
  }
}

/* ------------------------------------------------------------- renderer/io */

const fovBase = () => (camera && camera.aspect < 1 ? 62 : 52);

/* Adaptive resolution. A fixed dpr cannot suit every phone: the same scene that
   runs at 60 on one drops frames on another, and dropped frames read as choppy
   steering rather than low quality. Sample the frame rate and trade pixels for
   smoothness — down when the frame budget is blown, back up when there is room. */

/* ?fps=1 puts the frame rate and the live resolution ratio on screen, so a
   device that only exists in someone's hand can still report numbers. */
let fpsEl = null, fpsAcc = 0, fpsFrames = 0;
function fpsMeter(dt) {
  if (!/[?&]fps=1/.test(location.search)) return;
  if (!fpsEl) {
    fpsEl = document.createElement('div');
    fpsEl.id = 'fpsMeter';
    fpsEl.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;font:600 11px/1.4 ui-monospace,monospace;color:#9fe3c8;background:#000a;padding:4px 7px;border-radius:6px';
    document.body.appendChild(fpsEl);
  }
  fpsAcc += dt; fpsFrames++;
  if (fpsAcc < 0.5) return;
  const fps = Math.round(fpsFrames / fpsAcc);
  fpsEl.textContent = fps + ' FPS · x' + (renderer ? renderer.getPixelRatio().toFixed(2) : '?');
  fpsAcc = 0; fpsFrames = 0;
}
/* Phones keep one drawing-buffer size while driving: growing the canvas
   mid-race reallocates it (and its MSAA buffer) and reads as a steering hitch.
   Headroom earned in a race is banked and used from the next start instead.
   Dropping a level when frames are genuinely slow still applies at once. */
let touchLevel = (() => { const raw = localStorage.getItem('sd-touch-lvl'), v = Number(raw); return raw !== null && Number.isFinite(v) ? Math.max(0, Math.min(3, v)) : 1; })();
function perfAdjust(dt) {
  if (!renderer || state.phase !== 'racing') return;
  const before = PERF.level;
  adapt(PERF,dt,pixelRatio,isTouch,PERF.cap);
  if (isTouch && PERF.mode === 'auto' && PERF.level !== before) {
    touchLevel = PERF.level;
    try { localStorage.setItem('sd-touch-lvl', String(touchLevel)); } catch (e) {}
  }
  const next = raceRatio();
  if (Math.abs(next - pixelRatio) > .001) {
    if (isTouch && next > pixelRatio) return;
    pixelRatio = next;
    renderer.setPixelRatio(next);
  }
}

function onResize() {
  if (!renderer) return;
  const canvas=renderer.domElement;
  if(canvas.width===Math.floor(innerWidth*pixelRatio)&&canvas.height===Math.floor(innerHeight*pixelRatio))return;
  configureGraphics(ctl.graphics,true);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = fovBase();
  camera.updateProjectionMatrix();
}

let r6InitPromise = null;
function init() {
  if (loaded) return Promise.resolve();
  if (!r6InitPromise) r6InitPromise = initImpl().catch(e => { r6InitPromise = null; throw e; });
  return r6InitPromise;
}
async function initImpl() {
  if (loaded) return;
  renderer = new THREE.WebGLRenderer({canvas: $('world'), antialias: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !isTouch;
  /* three r187 removed PCFSoftShadowMap (it silently downgrades to PCF and
     warns), so softness comes from the light's shadow radius instead. */
  renderer.toneMappingExposure = 1.05;
  camera = new THREE.PerspectiveCamera(fovBase(), innerWidth / innerHeight, .1, 1000);
  p3InitComposer();
  buildWorld();
  setKartEnvironment(kartEnvMap());
  if (new URLSearchParams(location.search).has('debug')) window.__hd = {renderer, scene, camera, karts: () => karts, look: i => buildKartModel(LOOKS[i], true, true), LOOKS};
  $('loadStatus').textContent = S.ready;

  loaded = true;
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 220));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
  requestAnimationFrame(loop);
}

$('start').onclick = async () => {
  /* No lock check here: returning before init() meant the world was never
     built and the race ran into a black canvas. Locking is enforced where the
     circuit is chosen, and again at the career sheet's race button. */
  if (counting || !$('loading').hidden) return;
  showroom?.close();
  /* Prove the gesture to the audio stack here, before any await: the race cue
     starts after init resolves, which is no longer inside the tap. */
  primeAudio();
  /* The cue itself waits for the lights to go out, but the file loads now so the
     start is instant. */
  prefetchMusic(trackIndex);
  const photo='snow island city farm desert night beach socal jungle volcano cosmic rain tokyo sewer shore belmont lab404 yeti losangeles clover'.split(' ')[trackIndex];
  $('loading').style.setProperty('--trackArt','url(/assets/courses/'+photo+'.jpg)');
  const gridDriver=racingGhost()?15:Number(selected);
  $('gridPilot').src='/assets/story/actor'+gridDriver+'.webp';
  $('gridName').textContent=trackInfo[trackIndex].name;
  $('gridLabel').textContent='CIRCUIT '+String(trackIndex+1).padStart(2,'0')+'   /   '+(racingGhost()?ghostSpec.name:racers[selected].name);
  $('loading').hidden = false;
  $('loadStatus').textContent = S.pending;
  const roomAtStart=online?.active?online.room:null;
  try {
    // Let the loading panel paint before assembling meshes or compiling programs.
    await new Promise(requestAnimationFrame);
    $('loadStatus').textContent='LOADING RACERS';
    const models=roomAtStart?prepareModels(roomAtStart.data.seats):Promise.all([prepareSolo(),racingGhost()?loadGhost():null]);
    await Promise.all([init(),models]);
    if(roomAtStart&&online.room!==roomAtStart){$('loading').hidden=true;return}
    if (worldTrack !== trackIndex) buildWorld();
    buildKarts();
    trimModelCaches();
    parkDriverView();
  } catch (e) {
    $('loading').hidden = true;
    clearResults();
    $('modalKicker').textContent = 'COULD NOT START';
    $('modalTitle').textContent = 'CHECK YOUR ENGINE.';
    $('modalBody').textContent = 'The 3D game could not load. Enable WebGL/hardware acceleration and reload.\n' + e.message;
    $('resume').textContent = 'CLOSE';
    $('modal').hidden = false;
    console.error(e);
    return;
  }
  $('loadStatus').textContent = 'PREPARING THE GRID';
  state = setup(['you']);
  clearRearCast();world.itemFX?.reset();
  fireQueuedUntil = 0; fireMarked = false; LAP_TRACE.length = 0;
  action({type: 'select', track: trackIndex, driver: selected, kart: kartPick, tune: kartTune(kartPick), difficulty: difficultySel});
  // Display the actual starting coordinates throughout the countdown.
  const lineup=roomAtStart?.data?.self || applyAction(state,'you',{type:'start'});
  state.distance=lineup.distance;state.lane=lineup.lane;
  state.rivals=roomAtStart?roomAtStart.peers.map(q=>q.d):lineup.rivals;
  state.rivalLane=roomAtStart?roomAtStart.peers.map(q=>q.l):lineup.rivalLane;
  running=false;
  topSpeed = 0;
  smoothSteer = 0;
  smoothThrottle = 0;
  stepFrom = null;
  camReady = false;
  lookSmooth.set(0, 0, 0);
  $('menu').hidden=true;
  // The first visible grid frame and the first race frame use the same camera,
  // targets and shader programs. No warm-up ticks enter the race or its trace.
  try {
    camera.fov=fovBase();camera.updateProjectionMatrix();
    acc=0;last=0;priorSpeed=bodyPitch=bodyYaw=bodyRoll=camLagSide=0;
    configureGraphics(ctl.graphics,true);
    if(isTouch&&ctl.graphics==='auto'){
      /* Start at the banked level (default 1, the menu's own size) so the race
         never has to grow the canvas mid-drive; effects still warm up from 0. */
      PERF.level=Math.min(PERF.ceiling,touchLevel);PERF.effects=0;pixelRatio=raceRatio();
      if(Math.abs(renderer.getPixelRatio()-pixelRatio)>.001)renderer.setPixelRatio(pixelRatio);
    }
    await new Promise(requestAnimationFrame);
    if(renderer.compileAsync&&!world.prepared)await renderer.compileAsync(scene,camera);
    loop(performance.now(),true);
    world.prepared=true;
    await new Promise(requestAnimationFrame);
  } catch(err){
    console.error(err);
    $('loading').hidden=true;
    garage();
    message('COULD NOT PREPARE RACE');
    return;
  }
  $('loading').hidden=true;
  if(roomAtStart&&roomAtStart!==online.room){garage();return}
  introAt=performance.now();$('sdHeat').hidden=true;
  running=true;counting=true;last=0;acc=0;
  // Invalidate pending menu decodes and stop both audio paths before 3.
  stopAudio(0);
  clearSoundPrompt();
  $('hud').hidden = false;
  $('countdown').hidden = false;
  if (isTouch) {
    $('swipehint').classList.add('show');
    setTimeout(() => $('swipehint').classList.remove('show'), 5200);
  }
  let n = 0;
  lastLap = 1; lastPos=0; raceUI.reset();
  lapSplits = []; lapMarkT = 0;splits.reset();
  dailyRun = dailyMode ? {key: dailyDateKey(), track: trackIndex} : null;
  lastResultCard = null;
  paintDailyBadge();
  lastScore = 0;
  /* Race Again: wipe the item slot so nothing from the last race lingers. */
  r6Roulette.last = null; r6Roulette.until = 0; lastItem = null;
  try {
    const si = $('slotIcon');
    if (si) { si.removeAttribute('src'); si.dataset.pickup=''; si.style.opacity = 0; }
    $('slotName').textContent = S.emptyItem;
    $('slot0').classList.remove('filled', 'r6-rolling', 'pop', 'blocked');
    $('slot0').style.setProperty('--item', '#5e7a6b');
    R4.lastItem = null;
  } catch (err) {}
  $('countdown').textContent = S.countdown[0];
  countSound(n);
  cdPunch();
  try { fxCountdownBegin(); } catch (err) {}
  let interval;
  const advanceLights = () => {
    if (!counting || !running) { clearInterval(interval); return; }
    n++;
    if (n < 4) { $('countdown').textContent = S.countdown[n]; cdPunch(); }
    if (n === 3) {
      /* The downtown boulevard is a single run, not a race of laps. */
      /* The HUD reads the selected circuit; the world was built for whatever was
         selected last. If those disagree, the player races yesterday's city with
         today's label — which is exactly how Downtown Drop appeared flat while
         its HUD said 7% down. Rebuild here, at the last possible moment. */
      if (loaded && worldTrack !== trackIndex) {
        try { buildWorld(); buildKarts(); } catch (err) {}
      }
      if (trackIndex === DOWNTOWN_IDX) action({type: 'sprint', track: trackIndex, kart: kartPick});
      else { let launch = 0; try { launch = fxLaunchAtGo(); } catch (err) {} action(launch ? {type: 'start', launch} : {type: 'start'}); }
      if(online?.active) syncGrid(online.room,true);
      last=0;acc=0;stepFrom=null;
      countSound(n);
      engineStart();
      /* The green light is where the race cue starts. */
      playTrack('race');
    } else if (n < 3) countSound(n);
    if (n >= 4) {
      clearInterval(interval);
      counting = false;
      $('countdown').hidden = true;
    }
  };
  if (online?.active) online.countdown(i=>{if(i)advanceLights()});
  else interval=setInterval(advanceLights,850);
};

/* ------------------------------------------------------- lap records
   A lap is only worth storing if it can be re-driven: every input is recorded
   as it is applied, and the whole trace is submitted with the time. The server
   replays it through the same rules module and rejects a mismatch. */
const LAP_TRACE = [];
let lapTraceTrack = -1;

function recordInput(steer, throttle, brake, drift, boost) {
  const fired = fireMarked || 0;
  fireMarked = 0;
  if (LAP_TRACE.length > 60 * 900) return;
  LAP_TRACE.push([+steer.toFixed(3), +throttle.toFixed(3), brake ? 1 : 0, drift ? 1 : 0, boost ? 1 : 0, fired]);
}

async function submitLap(timeSeconds) {
  if (DEBUG_ITEM||episode?.ghost) return null;
  try {
    const ident = window.__identity;
    if (!ident) return null;
    if (!ident.code || !ident.code()) { try { await ident.issue(); } catch (e) {} }
    const token = ident.code && ident.code();
    if (!token) return null;
    const payload = { launch: (state && state.launch) || 0,
      token,
      track: Number(trackIndex),
      kart: Number(kartPick),
      tune: kartTune(kartPick),
      time: +timeSeconds.toFixed(3),
      nick: (ident.get ? ident.get().nick : 'PLAYER') || 'PLAYER',
      difficulty: Number.isInteger(state.difficulty) ? state.difficulty : 1,
      trace: LAP_TRACE
    };
    const res = await fetch('/api/laps/submit', {
      method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(payload)
    });
    const out = res.ok ? await res.json() : null;
    /* The daily event shares the same trace: submit there too when the race
       happens to be today's circuit, in any kart. The day is the same Los Angeles date
       the title-screen card uses (daily.js), and the server derives the same circuit. */
    const today = dailyRun ? dailyRun.key : dailyDateKey();
    if (payload.track === dailyTrackIndex(today, DAILY_TRACK_COUNT)) {
      fetch('/api/daily/submit', {
        method: 'POST', headers: {'content-type': 'application/json'},
        body: JSON.stringify({ token, day: today, track: payload.track, kart: payload.kart, tune: payload.tune, difficulty: payload.difficulty, time: payload.time, nick: payload.nick, trace: payload.trace, launch: payload.launch || 0 })
      }).catch(() => {});
    }
    return out;
  } catch (err) { return null; }
}

function ordinalSuffix(n) {
  const v = Math.abs(Math.floor(Number(n) || 0)) % 100;
  if (v >= 11 && v <= 13) return 'TH';
  return ({1: 'ST', 2: 'ND', 3: 'RD'})[v % 10] || 'TH';
}

/* Per-lap splits for the Race Complete card. A one-lap sprint (or a run whose
   splits are incomplete) shows nothing extra: the finish time already says it. */
function lapTimesTile(totalTime) {
  const laps = trackIndex === DOWNTOWN_IDX ? 1 : 3;
  if (laps < 2 || lapSplits.length !== laps - 1) return '';
  const times = [...lapSplits, totalTime - lapMarkT];
  if (times.some(x => !Number.isFinite(x) || x <= 0)) return '';
  const fastest = Math.min(...times);
  const body = times.map((x, i) => 'L' + (i + 1) + ' ' + format(x) + (x === fastest ? ' ★' : '')).join(' · ');
  return '<div class="result-stat" style="grid-column:1/-1"><small>LAP TIMES · ★ FASTEST</small><b>' + body + '</b></div>';
}

// Run the solo finish camera after recording the final simulation tick.
// Server races never delay their grid, and the lap trace stays immutable.
let finishShot=null;
function photoFinish(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!karts[0]||DEBUG_ITEM){finish();return}
 engineStop();
 const flag=$('photoFinish');
 const rank=state.position||state.rivals.length+1;
 $('podiumRank').textContent=rank+ordinalSuffix(rank);
 $('podiumDriver').textContent=racingGhost()?ghostSpec.name:racers[selected].name;
 $('podiumTime').textContent=format(state.tick/60);
 $('podiumTrack').textContent=trackInfo[trackIndex].name;
 flag.hidden=false;$('hud').hidden=true;
 clearRearCast();world.itemFX?.reset();
 const shot=finishShot={at:performance.now(),prev:0,done:false};
 shot.end=()=>{
   if(shot.done||shot!==finishShot)return;
   shot.done=true;finishShot=null;
   clearTimeout(shot.timer);flag.hidden=true;flag.onclick=null;finish();
 };
 flag.onclick=shot.end;
 shot.timer=setTimeout(shot.end,1850);
}
function showFinish(now){
 const shot=finishShot;
 const t=clamp((now-shot.at)/1700,0,1);
 if(t>=1||!running){shot.end();return}
 const forward=Math.max(32,state.speed)*.23;
 for(let i=0;i<karts.length;i++){
    const k=karts[i],d=i?state.rivals[i-1]:state.distance,l=i?state.rivalLane[i-1]:state.lane;
    if(!Number.isFinite(d)||!Number.isFinite(l))continue;
    const q=path(d+t*forward,l);
    k.position.set(q.x,q.y+.02,q.z);
    k.rotation.set(0,q.yaw+(KART_YAW[k.userData.roster?.kart??k.userData.model]||0),0);
    const shadow=kartShadows[i];
    if(shadow){shadow.position.set(q.x,q.y+.035,q.z);shadow.rotation.set(0,k.rotation.y,0);shadow.scale.setScalar(1)}
    k.userData.spin?.(Math.max(0,t-shot.prev)*.24,state.speed,0);
 }
 shot.prev=t;
 const at=path(state.distance+forward*t,state.lane);
 // Preserve the driving orientation while the camera eases from three-quarter to side.
 const ease=t*t*(3-2*t);
 const side=(state.lane>0?-1:1)*(3.75+1.45*ease);
 const gap=6.8-3.6*ease;
 const id=Number(selected);
 const lead=[.65,.4,.42,.35,.33,.25,.48,.62,.52,.94,.36,.22,.52,.4,.36][id]??.36;
 const eye=[1.24,1.29,1.43,1.23,1.26,1.23,1.55,1.32,1.13,1.24,1.58,1.38,1.4,1.37,1.52][id]??1.3;
 const wide=[8,9,10,12].includes(id);
 const height=id===10?1.84:id===8?2.67:2.1;
 camera.position.set(at.x+at.nx*side+at.dx*gap,at.y+height+.48*ease+.32*Math.sin(Math.PI*t),at.z+at.nz*side+at.dz*gap);
 camera.lookAt(at.x+at.dx*lead,at.y+eye,at.z+at.dz*lead);
 const portrait=id===8?42:wide?55:51;
 camera.fov=THREE.MathUtils.lerp(36,portrait,clamp((1.1-camera.aspect)/.56,0,1))+2*(1-ease);
 camera.updateProjectionMatrix();
 react(now,t);
}
function finish() {
  engineStop();
  finishSound();
  /* The menu cue comes back once the stinger has landed, unless the player has
     already gone back to the garage. */
  setTimeout(() => { if (state.phase === 'finished') playTrack('menu'); }, 4600);
  const time = state.tick / 60;
  const spec = racingGhost()?ghostSpec:driverSpec(selected);
  const speedAvg = state.distance / Math.max(time, .1);
  /* One grid, one truth: the rivals are ranked by distance and the player is
     slotted in at the place the simulation awarded. The badge, the headline, the
     "of N" and the table row therefore always agree, for any field size. */
  const rivalRows = state.rivals
    .map((d, i) => ({...karts[i+1]?.userData.roster,name: rivalsInfo[i].name, d, color: rivalsInfo[i].color}))
    .sort((a, b) => b.d - a.d);
  const pos = Math.min(rivalRows.length + 1, Math.max(1, state.position || rivalRows.length + 1));
  const board = rivalRows.slice();
  board.splice(pos - 1, 0, {driver:racingGhost()?15:selected,kart:racingGhost()?15:kartPick,name: spec.name, d: state.distance, color: spec.accent, you: true});
  const place = board.findIndex(r => r.you) + 1;
  const suffix = ordinalSuffix(place);
  playJingle(place >= 4 ? 'lose' : 'win');
  const cups=()=>medals(trackInfo.map((_,i)=>i).filter(i=>career.stars[i]?.place));
  const oldCups=cups(),newWin=!career.stars[trackIndex]?.place&&place===1;
  const rated = careerRate(trackIndex, place, time, state);
  const old = Number(storage.get('wc-best') || 0);
  const isBest = !old || time < old;
  if (isBest) storage.set('wc-best', String(time));
  const leaderD = Math.max(...board.map(r => r.d));
  const gapTo = d => ((leaderD - d) / Math.max(speedAvg, 1)).toFixed(2);
  /* Daily Challenge + share card bookkeeping. */
  const lapsTotal = trackIndex === DOWNTOWN_IDX ? 1 : 3;
  const lapList = lapSplits.length === lapsTotal - 1 ? [...lapSplits, time - lapMarkT].filter(v => Number.isFinite(v) && v > 0) : [];
  const bestLapT = lapList.length ? Math.min(...lapList) : null;
  let dailyNewBest = false, dailyBestRec = null;
  if (dailyRun) {
    try {
      const dk = dailyStorageKey(dailyRun.key);
      let prev = parseDailyBest(storage.get(dk));
      if (prev && prev.track !== null && prev.track !== dailyRun.track) prev = null;
      dailyNewBest = isNewDailyBest(prev, time);
      dailyBestRec = mergeDailyBest(prev, {time, lap: bestLapT, driver: spec.name, track: trackIndex, score: state.score || 0, place});
      if (dailyBestRec) storage.set(dk, JSON.stringify(dailyBestRec));
    } catch (err) {}
  }
  lastResultCard = {daily: !!dailyRun, dateLabel: dailyRun ? dailyBadgeDate(dailyRun.key) : '', track: trackInfo[trackIndex].name,
    driver: spec.name, driverNumber: spec.number, accent: spec.accent, portrait: racingGhost()?"/assets/story/actor15.webp":(racers[selected] || {}).card || (racers[selected] || {}).image || '',
    place, time, bestLap: bestLapT, score: state.score || 0, newBest: dailyNewBest};

  $('modalKicker').textContent = (dailyRun ? 'DAILY CHALLENGE · ' : '') + trackInfo[trackIndex].name.toUpperCase() + ' / FINAL CLASSIFICATION';
  $('modalTitle').textContent = 'RACE COMPLETE.';
  $('modalBody').hidden = true;
  $('modalCard').classList.add('as-results');
  const results = $('results');
  results.hidden = false;
  results.dataset.place = String(place);
  $('resultPlace').textContent = place + suffix;
  $('resultPlaceLabel').textContent = 'PLACE';
  $('resultHeadline').textContent = place === 1 ? 'YOU TOOK THE CHECKERED FLAG.' : place === 2 ? 'SO CLOSE TO THE WIN.' : place === 3 ? 'ON THE PODIUM.' : 'SHIFT WRAPPED.';
  $('resultSub').textContent = `${spec.name} · ${trackInfo[trackIndex].name} · ${place}${suffix.toLowerCase()} of ${board.length} · ${format(time)}` + (isBest ? ' · NEW PERSONAL BEST' : ' · BEST ' + format(old));
  $('resultStats').innerHTML = [
    ['SCORE', (state.score || 0).toLocaleString('en-US')],
    ['BEST COMBO', 'x' + (state.bestCombo || 1).toFixed(1)],
    ['FINISH TIME', format(time)],
    ['TOP SPEED', Math.round(topSpeed * 1.45) + ' MPH'],
    ['GATES', state.deliveries],
    ['CRATES HIT', state.pickups],
    ['RIVALS HIT', state.hits || 0],
    [place === 1 ? 'WIN MARGIN' : 'TO WINNER', place === 1 ? '+' + Math.max(0, (state.distance - (board[1] ? board[1].d : leaderD)) / Math.max(speedAvg, 1)).toFixed(2) + 's' : '-' + gapTo(state.distance) + 's']
  ].map(([k, v]) => `<div class="result-stat"><small>${k}</small><b>${v}</b></div>`).join('')
    + lapTimesTile(time)
    + (dailyRun && dailyBestRec ? '<div class="result-stat daily-best-stat" style="grid-column:1/-1"><small>DAILY CHALLENGE · ' + dailyBadgeDate(dailyRun.key) + '</small><b>' + (dailyNewBest ? 'NEW DAILY BEST · ' : 'TODAY\'S BEST · ') + format(dailyBestRec.time) + '</b></div>' : '');
  $('resultBoard').innerHTML = board.map((r, i) =>
    `<li class="${r.you ? 'you' : ''}"><strong>P${i + 1}</strong><i style="background:${r.color}"></i><span>${r.name}${r.you ? ' · YOU' : ''}</span><em>${i === 0 ? 'LEADER' : '+' + gapTo(r.d) + 's'}</em></li>`
  ).join('');
  $('resume').textContent = 'RACE AGAIN';
  $('restart').textContent = 'BACK TO THE GARAGE';
  paintCareerResult(rated);
  $('modal').hidden = false;
  $('modalCard').scrollTop=0;
  $('results').scrollTop=0;
  const earned=DEBUG_ITEM?0:tour.reward(place,selected);
  showroom.render($('soloStage'),board.slice(0,3),true,earned);
  const prizes=(rated?.unlocked||[]).map(u=>u.label);
  if(newWin)prizes.push(trackInfo[trackIndex].name+' trophy');
  prizes.push(...cups().filter(c=>!oldCups.includes(c)));
  if(!DEBUG_ITEM&&!online?.active)prizes.push(...awardRace(racingGhost()?15:selected,trackIndex,{...state,position:place}));
  progress($('resultStats'),earned,tour.read(),prizes);
  splits.results(trackIndex,time,DEBUG_ITEM);

  keys.clear();
  resetDrag();
}

function clearResults() {

  showroom?.close();
  $('modalBody').hidden = false;
  $('results').hidden = true;
  $('modalCard').classList.remove('as-results');
}

/* -------------------------------------------------------------------- HUD */

const map = $('minimap').getContext('2d');
let mapFit;
function mapPt(d){
  if(mapFit?.track!==trackIndex){
    const pts=Array.from({length:160},(_,i)=>path(i*7.5));
    const x=pts.map(p=>p.x),z=pts.map(p=>p.z);
    const x0=Math.min(...x),x1=Math.max(...x),z0=Math.min(...z),z1=Math.max(...z);
    mapFit={track:trackIndex,x:(x0+x1)/2,z:(z0+z1)/2,k:Math.min(172/(x1-x0),132/(z1-z0))};
  }
  const p=path(d),f=mapFit;
  return [100+(p.x-f.x)*f.k,80+(p.z-f.z)*f.k];
}

function mapTrace(map) {
  map.beginPath();
  for (let i = 0; i <= 100; i++) {
    const [x, y] = mapPt(i * 12);
    if (i) map.lineTo(x, y); else map.moveTo(x, y);
  }
  map.closePath();
}

// Keep the route, finish stripe and gate glows on a transparent layer.
let mapBackground=null, mapCircuit=-1;
function drawCourseMap(map) {
  map.lineJoin = 'round';
  map.lineCap = 'round';

  // black casing + white lane + soft inner tone: reads at a glance over any sky
  mapTrace(map);
  map.strokeStyle = 'rgba(2,10,8,.9)';
  map.lineWidth = 14;
  map.stroke();
  map.strokeStyle = 'rgba(255,255,255,.94)';
  map.lineWidth = 7.6;
  map.stroke();
  map.strokeStyle = 'rgba(120,190,170,.5)';
  map.lineWidth = 3.2;
  map.stroke();

  // finish line: checkered bar across the road
  const [fx, fy] = mapPt(0);
  const [tx, ty] = mapPt(10);
  map.save();
  map.translate(fx, fy);
  map.rotate(Math.atan2(ty - fy, tx - fx) + Math.PI / 2);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    map.fillStyle = (r + c) % 2 ? '#0a1512' : '#ffffff';
    map.fillRect(-4.5 + c * 3, -1.7 + r * 1.7, 3, 1.7);
  }
  map.restore();

  // checkpoints: glowing cyan gates
  for (let i = 0; i < 3; i++) {
    const [gx, gy] = mapPt(215 + i * 400);
    map.beginPath();
    map.arc(gx, gy, 4.4, 0, Math.PI * 2);
    map.fillStyle = 'rgba(6,20,18,.85)';
    map.fill();
    map.lineWidth = 1.7;
    map.strokeStyle = '#3fe3ff';
    map.shadowColor = '#3fe3ff';
    map.shadowBlur = 7;
    map.stroke();
    map.shadowBlur = 0;
  }

}
function drawMap(){
  if(mapCircuit!==trackIndex){
    const layer=document.createElement('canvas');
    layer.width=200;layer.height=160;
    drawCourseMap(layer.getContext('2d'));
    mapBackground=layer;
    mapCircuit=trackIndex;
  }
  map.clearRect(0,0,200,160);
  map.drawImage(mapBackground,0,0);
  // rivals first, the player on top with a glowing halo
  state.rivals.forEach((d, i) => {
    const [x, y] = mapPt(d);
    map.beginPath();
    map.arc(x, y, 5.1, 0, Math.PI * 2);
    map.shadowColor=rivalsInfo[i].color;map.shadowBlur=8;
    map.fillStyle = rivalsInfo[i].color;
    map.fill();map.shadowBlur=0;
    map.lineWidth = 1.4;
    map.strokeStyle = 'rgba(4,14,11,.9)';
    map.stroke();
  });

  const [px, py] = mapPt(state.distance);
  const halo = map.createRadialGradient(px, py, 0, px, py, 13);
  halo.addColorStop(0, 'rgba(182,255,61,.55)');
  halo.addColorStop(1, 'rgba(182,255,61,0)');
  map.beginPath();
  map.arc(px, py, 13, 0, Math.PI * 2);
  map.fillStyle = halo;
  map.fill();
  map.beginPath();
  map.arc(px, py, 7.6, 0, Math.PI * 2);
  map.fillStyle = '#c4ff46';
  map.fill();
  map.lineWidth = 2;
  map.strokeStyle = '#08310f';
  map.stroke();
  map.beginPath();
  map.arc(px, py, 2.1, 0, Math.PI * 2);
  map.fillStyle = '#ffffff';
  map.fill();
}

const splits=splitClock(storage);
const raceUI=installRaceUI({itemIcon,beep});
const dial = $('dial').getContext('2d');
// The number stays clear of the arc even at triple-digit speeds.
let lastBand=-1;
function drawDial() {
  const count=20;
  const lit=Math.min(count,Math.max(0,Math.round(state.speed*count/132)));
  if(lit===lastBand)return;
  lastBand=lit;
  dial.clearRect(0,0,320,168);
  dial.lineWidth=14;
  dial.lineCap='butt';
  const step=Math.PI/count;
  for(let i=0;i<count;i++){
    const start=Math.PI+i*step;
    dial.beginPath();
    dial.arc(160,157,133,start+.016,start+step-.016);
    dial.strokeStyle=i>=lit?'#39475b':i>=18?'#ff7857':i>=15?'#ffda54':'#c5fa4b';
    dial.stroke();
  }
}

function hud(now) {
  const heatEl=$('sdHeat'),charge=state.heat||0,fire=state.heatTime||0;
  heatEl.hidden=!!online?.active||state.phase!=='racing';
  if(!heatEl.hidden){
    const label=fire?'HEAT  '+(fire/60).toFixed(1)+'s':charge===100?(isTouch?'HEAT • PUSH UP':'HEAT • SPACE'):'STREET HEAT  '+charge+'%';
    if(heatEl.textContent!==label)heatEl.textContent=label;
    heatEl.style.setProperty('--charge',(fire?fire/1.5:charge)+'%');
    heatEl.classList.toggle('hot',!!fire||charge===100);
  }
  const progress=Math.min(100,state.distance/(LAP_LENGTH*3)*100);
  $('raceProgress').style.width=progress+'%';
  $('raceProgress').parentElement.setAttribute('aria-valuenow',String(Math.round(progress)));
  $('rank').textContent = state.position;
  $('rankSuffix').textContent = ordinalSuffix(state.position);
  if (state.position !== lastPos) {
    if(state.phase==="racing"&&state.position<lastPos)passAt=performance.now();
    const plate = $('posPlate');
    plate.dataset.place=String(state.position);
    if (plate && lastPos) {
      plate.classList.remove('bump');
      void plate.offsetWidth;
      plate.classList.add('bump');
    }
    lastPos = state.position;
  }
  paintDescentGauge(state.distance);
  const lapCount = state.laps || (trackIndex === DOWNTOWN_IDX ? 1 : 3);
  if ($('lapTotal')) $('lapTotal').textContent = String(lapCount);
  $('lapNow').textContent = String(Math.min(lapCount, Math.floor(state.distance / LAP_LENGTH) + 1));
  $('speed').textContent = Math.round(state.speed * 1.45);
  $('turbo').style.width = state.turbo + '%';
  /* Drift meter: the charge bar sits above the turbo bar. While a slide is held
     it fills in the tier colour; while the burst is paying out it reads full, so
     the payout is legible without a second element. */
  const driftMeter = $('driftMeter');
  if (driftMeter) {
    const charge = Math.max(0, Math.min(100, state.drift || 0));
    const tier = state.driftTier || 0;
    const burst = (state.mini || 0) > 0 ? Math.min(3, Math.max(1, state.miniTier || 1)) : 0;
    /* Visible from the first moment of the slide, in blue, so the player learns
       the charge exists before the first notch rather than after it. */
    const charging = charge > 2;
    driftMeter.classList.toggle('on', charging || burst > 0);
    driftMeter.dataset.tier = String(charging ? (tier || 1) : burst);
    const fill = $('driftFill');
    if (fill) fill.style.width = (charging ? charge : burst > 0 ? 100 : 0) + '%';
  }
  $('deliveries').textContent = String(state.deliveries).padStart(2, '0');
  const scoreNow = state.score || 0;
  $('score').textContent = scoreNow.toLocaleString('en-US');
  const comboNow = state.combo || 1;
  $('combo').textContent = 'x' + comboNow.toFixed(1);
  if ($('scorebox')) $('scorebox').classList.toggle('hot', comboNow > 1.05);
  if (scoreNow > lastScore && $('scorePop')) {
    const pop = $('scorePop');
    pop.textContent = '+' + (scoreNow - lastScore);
    pop.classList.remove('show');
    void pop.offsetWidth;
    pop.classList.add('show');
  }
  lastScore = scoreNow;
  $('clock').textContent = format(state.tick / 60);
  $('trackName').textContent = trackInfo[trackIndex].name.toUpperCase();
  $('event').textContent = now < eventUntil ? eventText : state.boosting ? S.boost : state.drift > 35 ? S.drift : '';

  /* Fall back rather than blanking the slot: an item kind missing from the
     strings table used to leave the box empty while the weapon was usable —
     the player had a shell in hand and no way to see it. */
  const held = state.item
    ? (itemInfo[state.item] || {name: String(state.item).toUpperCase(), color: '#ffd166'})
    : null;
  /* An armed shield takes the slot when there is no crate in hand: it is the
     one piece of state the player has to remember mid-corner. */
  /* A crate in hand is not the only armed state. Bullet Barry, Overdrive, the
     smoke screen and an armed shield all consume the crate and keep working:
     emptying the slot then hid a weapon the player was actively using. */
  const activeState = !held
    ? ((state.barry || 0) > 0 ? 'barry'
      : (state.star || 0) > 0 ? 'star'
      : (state.smoke || 0) > 0 ? 'smoke'
      : (state.shield || 0) > 0 ? 'shield'
      : null)
    : null;
  const activeInfo = activeState ? (itemInfo[activeState] || {name: activeState.toUpperCase(), color: '#ffd166'}) : null;
  const icon = $('slotIcon');
  /* Round 6: MK64 roulette - a fresh crate spins through the item icons for
     ~0.75 s before it lands on what you actually got. */
  const nowMs = performance.now();
  if (state.item && state.item !== r6Roulette.last) r6Roulette.until = nowMs + (matchMedia('(prefers-reduced-motion: reduce)').matches?0:750);
  r6Roulette.last = state.item || null;
  let shownItem = held ? state.item : activeState;
  icon.style.opacity = held || activeState ? 1 : 0;
  /* An armed effect is not a held item. Showing the same name in the same box
     made an armed shield look like it was still in hand — press fire, nothing
     happens, and it reads as the weapon being unusable. */
  $('slotName').textContent = held ? held.name
    : activeState === 'shield' ? 'SHIELD · ' + Math.ceil((state.shieldTicks || 0) / 60) + 's'
    : activeInfo ? activeInfo.name + ' · ACTIVE'
    : S.emptyItem;
  $('slot0').style.setProperty('--item', held ? held.color : activeInfo ? activeInfo.color : '#5e7a6b');
  $('slot0').classList.toggle('filled', !!held || !!activeState);
  const r6Rolling = !!held && nowMs < r6Roulette.until;
  $('slot0').classList.toggle('r6-rolling', r6Rolling);
  if (r6Rolling) {
    const kinds = Object.keys(itemInfo);
    const k = kinds[Math.floor(nowMs / 70) % kinds.length];
    shownItem = k; icon.style.opacity = 1;
    $('slotName').textContent = '? ? ?';
    $('slot0').style.setProperty('--item', (itemInfo[k] || {}).color || '#ffd166');
  }
  if (icon.dataset.pickup !== (shownItem || '')) {
    icon.dataset.pickup=shownItem || '';
    if(shownItem) icon.src=itemIcon(shownItem);
    else icon.removeAttribute('src');
  }
  if (held !== lastItem) {
    lastItem = held;
    const slot = $('slot0');
    if (slot && held) {
      slot.classList.remove('pop');
      void slot.offsetWidth;
      slot.classList.add('pop');
    }
  }
  $('slot0').classList.toggle('blocked', (state.shieldFlash || 0) > 0);
  $('fire').classList.toggle('ready', !!held && !((state.fireCd || 0) > 0));
  $('fire').classList.toggle('spent', !held && !!activeState);
  raceUI.update(state,now,r6Rolling,state.item||activeState);
  $('cp').textContent = `${(Math.floor(state.distance / 400) % 3) + 1} / 3`;

  const order = [
    {name: racingGhost()?ghostSpec.name:racers[selected].name, d: state.distance, you: true, color: racingGhost()?ghostSpec.accent:driverSpec(selected).accent},
    ...state.rivals.map((d, i) => ({name: rivalsInfo[i].name, d, color: rivalsInfo[i].color, stunned: state.rivalStun[i] > 0}))
  ].sort((a, b) => b.d - a.d);
  const orderKey = order.map(r => r.name + (r.you ? '+' : '') + (r.stunned ? '!' : '')).join('|');
  if (orderKey !== lastOrderKey) {
    lastOrderKey = orderKey;
    /* Rows are built once and updated in place. Rebuilding them with innerHTML on every
       change restarted the fade-in animation, so the board sat half-transparent (blank-
       looking) whenever positions or stun flags changed often. */
    const box = $('standings');
    if (box.children.length !== order.length) box.innerHTML = order.map(() => '<div class="hx-row"><b class="p"></b><i class="av"></i><span></span></div>').join('');
    order.forEach((r, i) => {
      const row = box.children[i];
      row.className = 'hx-row' + (r.you ? ' you' : '') + (r.stunned ? ' stunned' : '');
      row.style.setProperty('--c', r.color);
      row.children[0].textContent = String(i + 1);
      row.children[1].textContent = (r.name || '?').trim().slice(0, 1);
      row.children[2].textContent = r.you ? r.name + ' · YOU' : r.name;
    });
  }
  drawMap();
  drawDial();
}

/* A crate you drive through pops, vanishes for a beat and then regenerates, so
   the pickup reads as taken instead of as a box you somehow phased through. */
function popCrate() {
  if (!world.crates || !world.crates.length) return;
  let target = null, best = Infinity;
  for (const c of world.crates) {
    if (c.regenAt) continue;
    const d = c.mesh.position.distanceToSquared(camera.position);
    if (d < best) { best = d; target = c; }
  }
  if (!target) return;
  target.mesh.visible = false;
  target.mesh.scale.setScalar(.01);
  target.regenAt = performance.now() + 1000;
  target.popAt = 0;
}

/* The countdown numeral is replayed for every digit; a CSS animation only
   restarts when the element is re-created, so the clock is nudged here. */
function cdPunch() {
  const el = $('countdown');
  if (!el) return;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
}

/* ------------------------------------------------------------------- loop */

let playerShadowCd = 0;
const camPos = new THREE.Vector3(), lookAtPoint = new THREE.Vector3(), lookSmooth = new THREE.Vector3();
const STEP = 1 / 60;
let stepFrom = null, camReady = false, lastZoneKind = null, lunarNow = false;
/* Snapshot taken right before each physics step: rendering interpolates
   between it and the live state, so motion stays continuous even when the
   display refresh and the 60 Hz simulation disagree. */
const snapshot = s => ({air:s.air||0,distance: s.distance, lane: s.lane, rivals: s.rivals.slice(), rivalLane: s.rivalLane ? s.rivalLane.slice() : null});


/* ------------------------------------------------------- drift tyre smoke
   An N64 racer sold a drift with two things: the kart leaning, and the rear
   tyres throwing smoke. This is one recycled particle bank, cheap enough to
   run every frame: soft grey puffs, emitted from the rear corners, denser and
   bigger as the charge climbs through the three tiers. */
let driftSmoke = null;
let camLagSide = 0;
function updateDriftSmoke(dt, now, k, sceneObj) {
  if (!k || !sceneObj) return;
  if (!driftSmoke||driftSmoke.scene!==sceneObj) {
    const max=48,geo=new THREE.BufferGeometry();
    const pos=new Float32Array(max*3).fill(-999),col=new Float32Array(max*4);
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.BufferAttribute(col,4));
    const map=canvasTexture(64,64,c=>{
      const soft=c.createRadialGradient(32,32,0,32,32,31);
      soft.addColorStop(0,'#ffffffda');soft.addColorStop(.45,'#ffffff62');soft.addColorStop(1,'#ffffff00');
      c.fillStyle=soft;c.fillRect(0,0,64,64)
    });
    const mat=new THREE.PointsMaterial({map,size:1.12,vertexColors:true,transparent:true,depthWrite:false});
    const pts=new THREE.Points(geo,mat);pts.frustumCulled=false;sceneObj.add(pts);
    driftSmoke={scene:sceneObj,geo,pos,col,max,life:new Float32Array(max),vel:new Float32Array(max*3),last:0,cursor:0,pts}
  }
  const s=driftSmoke;
  if(jumpReduced.matches||state.phase!=='racing'){s.pts.visible=false;s.life.fill(0);s.col.fill(0);return}
  let active=false;
  for(let i=0;i<s.max;i++){
    if(s.life[i]<=0)continue;
    const f=s.life[i]=Math.max(0,s.life[i]-dt);
    for(let j=3*i;j<3*i+3;j++)s.pos[j]+=dt*s.vel[j];
    s.col[4*i+3]=.25*(f/.38)**2;
    active=true
  }
  const sliding=state.drift>2||state.offroad||state.spin>0;
  if(sliding&&!state.air&&!k.userData.jumpPitch&&state.speed>19&&now-s.last>42){
    s.last=now;active=true;
    const yaw=k.rotation.y-(KART_YAW[kartPick]||0),fx=Math.sin(yaw),fz=Math.cos(yaw);
    const cold=trackIndex===0||trackIndex===17,earth=state.offroad&&!cold;
    for(const side of [-1,1]){
      const i=s.cursor++%s.max,j=i*3;
      s.pos[j]=k.position.x-fx*1.27+fz*side*.88;
      s.pos[j+1]=k.position.y+.15;
      s.pos[j+2]=k.position.z-fz*1.27-fx*side*.88;
      s.vel[j]=fx*state.speed*.35+fz*side*.75;
      s.vel[j+1]=.65+.5*Math.random();
      s.vel[j+2]=fz*state.speed*.35-fx*side*.75;
      s.life[i]=.38;
      s.col[4*i]=earth?.73:.67;s.col[4*i+1]=earth?.53:.76;s.col[4*i+2]=earth?.32:cold?1:.82;s.col[4*i+3]=.24
    }
  }
  s.pts.visible=active;
  if(active){s.geo.attributes.position.needsUpdate=true;s.geo.attributes.color.needsUpdate=true}
}

function weatherCount(pts,total){
  const count=Math.ceil(total*qualityLevels[PERF.effects].particles);
  if(pts.geometry.drawRange.count!==count)pts.geometry.setDrawRange(0,count);
  return count;
}
function loop(now,preparing=false) {
  if (!preparing) requestAnimationFrame(loop);
  if (!preparing && (!running || (document.hidden && !online?.active) || (state.phase==='finished'&&showroom?.active))) { last=now; return; }
  if(finishShot&&!preparing){showFinish(now);return}
  const dt = Math.min((now - (last || now)) / 1000, .1);
  try { perfAdjust(dt); } catch (err) {}
  try { fpsMeter(dt); } catch (err) {}
  last = now;

  if (state.phase === 'racing') {
    /* Announce the signature section when you enter it. */
    const zoneNow = zoneAt(trackIndex, state.distance);
    const zoneKind = zoneNow ? zoneNow.kind : null;
    lunarNow = zoneKind === 'lunar';
    if (zoneKind !== lastZoneKind) {
      lastZoneKind = zoneKind;
      if (zoneKind) message({ice: 'ICE · SLIPPERY', boost: 'BOOST CHANNEL', alley: 'NARROW ALLEY', mud: 'MUD · SLOW', chicane: 'CHICANE · WEAVE', wind: 'CROSSWIND · HOLD LINE', lunar: 'LOW GRAVITY · FLOAT IT'}[zoneKind] || '');
    }
    const kSteer = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    /* Round 4: Down / S is a real brake on desktop (and still the drop-behind modifier with F). */
    const keyBrake = keys.has('ArrowDown') || keys.has('KeyS');
    const kThrottle = keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0;
    const flick = performance.now() < drag.until ? drag.pending : 0;
    const steerGoal = kSteer || (drag.active ? drag.steer : flick);
    /* Auto-throttle, Mario-Kart-Tour style: on a touch screen the kart drives
       itself unless the player brakes, so the thumb only steers and fires. */
    const throttleGoal = kThrottle || (drag.active ? drag.throttle : (isTouch ? 1 : 0));
    /* Input easing is time-based, not frame-based, so a 144 Hz screen does not
       steer twice as fast as a 60 Hz one. Softer easing builds into a turn so
       the kart leans instead of snapping — but flicking back the other way, or
       letting go, has to answer the thumb immediately, so those two directions
       ease faster. */
    const reversing = steerGoal * smoothSteer < 0;
    const steerRate = reversing ? 60 : steerGoal === 0 ? 38 : isTouch ? 34 : 28;
    smoothSteer += (steerGoal - smoothSteer) * (1 - Math.exp(-dt * steerRate));
    smoothThrottle += (throttleGoal - smoothThrottle) * (1 - Math.exp(-dt * 9));

    /* With auto-throttle on, the kart cruises so a thumb can concentrate on
       steering. Switched off, it only pulls while the player is actually asking
       it to, and coasts down to a roll when the hands are off. In DRAG mode the
       brake is the downward slide, which is the only throttle axis that control
       has — and the one the help card has always promised. */
    const idle = !drag.active && keys.size === 0;
    const padBrake = ctl.steerMode !== 'stick' && drag.active && drag.brake;
    /* A thumb does not travel in a straight line: steering through a corner
       pulls the finger down as well as sideways, and the old -.25 threshold read
       that drift as a brake, which is why the kart died mid-corner. The brake
       now needs a deep, deliberate pull past three quarters of the throw. */
    /* No brake from the throttle axis at all. Pulling a thumb back is how you
       hold a line, not how you stop, and every threshold we tried still caught a
       normal slide and killed the drive. Braking now exists only as an explicit
       input (the PULL BACK = BRAKE setting). */
    const brake = padBrake || keyBrake;
    /* With the throttle off and no hands on the glass the kart coasts — it used
       to be treated as braking, so simply lifting your thumb at speed stopped
       you. */
    const coasting = !ctl.autoThrottle && idle && !brake;
    const throttle = brake ? .55 : coasting ? .72 : ctl.steerMode === 'drag' ? 1 : .58 + Math.max(0, smoothThrottle) * .34;
    engineLoad = throttle;
    /* Boost is a burst you ask for, not something the pad does on its own: only
       at the very top of the throttle throw, pointing straight, and only while
       the turbo bar lasts. */
    /* Drag steering has no throttle axis, so turbo is a gesture: flick up while
       holding. Same bar, same cost as the stick's top throw. */
    const surgeGesture = ctl.steerMode !== 'stick' && drag.active && drag.surge;
    const boostKey = keys.has('Space') || (!brake && surgeGesture) || (smoothThrottle > .95 && Math.abs(smoothSteer) < .45);
    const drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || (Math.abs(smoothSteer) > (isTouch && drag.active ? (state.drift > 0 ? .76 : .87) : .95) && state.speed > 38);

    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard++ < 6) {
      /* The trace starts empty before the first drive of the race. It used to be
         cleared at tick 1, which threw away the first input and made every
         server replay come up one tick short (HTTP 422). */
      if (state.tick === 0) { LAP_TRACE.length = 0; lapTraceTrack = Number(trackIndex); }
      if (drag.active && drag.steer !== 0) drag.sampled = true;
      drag.pending = 0;
      pumpFireQueue();
      stepFrom = snapshot(state);
      const before = state;
      /* Drive with exactly the values the trace records (3 decimals). Driving the raw
         float and recording a rounded copy let the server replay drift a tick on some
         tracks and reject a fair lap. */
      if (!state.tick) lateral = bodyYaw = bodyRoll = bodyPitch = priorSpeed = 0;
      lateral = traction(lateral, smoothSteer, state.speed, drift, zoneKind === 'ice', state.air > 0);
      const qSteer = +lateral.toFixed(3) || 0, qThrottle = +throttle.toFixed(3) || 0;
      if (online?.active) {
        online.controls({steer:qSteer,brake,drift,boost:boostKey,throttle:qThrottle});
        predictGrid(qSteer);
      } else action({type: 'drive', steer: qSteer, brake, drift, boost: boostKey, throttle: qThrottle});
      if(!online?.active)splits.sample(state);
      recordInput(qSteer, qThrottle, brake, drift, boostKey);
      if (DEBUG_ITEM) {
        if (state.tick === 1 && !state.item) { state = {...state, item: DEBUG_ITEM, fireCd: 0}; message('DEBUG ITEM · ' + DEBUG_ITEM.toUpperCase() + ' · LAPS NOT SAVED'); }
        else if (state.pickups > before.pickups && state.item && state.item !== DEBUG_ITEM) state = {...state, item: DEBUG_ITEM};
      }
      if(!!state.heatTime!==!!before.heatTime)applyMood();
      if(state.heatTime>0&&!before.heatTime){boostSound();fxText('STREET HEAT','#ff7928',850);boostFx=1}
      if (state.draftBoost>0&&!before.draftBoost)boostFx=Math.max(boostFx,.38);
      if ((state.blastCount || 0) > (before.blastCount || 0)) boomSound();
      if ((state.dynamites || []).filter(d => d.owner > 0).length > (before.dynamites || []).filter(d => d.owner > 0).length) {
        beep(880, .12, 'square', .06); message('DYNAMITE INCOMING · MOVE!');
      }
      if (state.speed > topSpeed) topSpeed = state.speed;
      if (state.deliveries > before.deliveries) {
        const gi = Math.floor(state.distance / 400) % 3;
        if (world.gates && world.gates[gi]) world.gates[gi].flash = 1;
        gateSound();
        cpFlash();
        message('CHECKPOINT ' + ((Math.floor(state.distance / 400) % 3) + 1) + '/3 · +20 TURBO');
      }
      else if (state.pickups > before.pickups) {
        popCrate();
        pickupSound();
        message(state.item === 'dynamite'
          ? 'DYNAMITE READY · ' + (isTouch ? touchItemHint() + ' TO THROW' : 'F TO THROW')
          : (S.items[state.item] || S.items.canister).name + ' READY · ' + (isTouch ? touchItemHint() : 'F TO FIRE'));
      }
      else if ((state.blastHit || 0) > (before.blastHit || 0)) {
        crashSound(true);
        message('DYNAMITE! BLOWN OFF THE ROAD');
        if (navigator.vibrate && isTouch) navigator.vibrate([60, 40, 90]);
      }
      else if (state.hits > before.hits) {
        hitRivalSound();
        message('DIRECT HIT!');
      }
      else if ((state.bumps || 0) > (before.bumps || 0)) {
        bumpSound();
      }
      else if ((state.padHits || 0) > (before.padHits || 0)) {
        boostSound();
        message('SPEED PAD · +TURBO');
      }
      else if ((state.oilHits || 0) > (before.oilHits || 0)) {
        hitRivalSound();
        message('OIL SLICK · RIVAL SPINS OUT');
      }
      else if ((state.shieldFlash || 0) > (before.shieldFlash || 0)) {
        beep(1640, .18, 'triangle', .07);
        message('SHIELD TOOK THE HIT');
      }
      else if ((state.incoming || 0) > (before.incoming || 0)) {
        beep(1320, .09, 'square', .05);
        message('INCOMING · HOLD YOUR LINE');
      }
      else if (state.hit > before.hit) {
        crashSound(state.hit > 40);
        message(S.hit);
      }
      else if ((state.spin || 0) > (before.spin || 0)) {
        crashSound(true);
        message('PEELED! HOLD ON');
        if (navigator.vibrate && isTouch) navigator.vibrate(45);
      }
      else if ((state.star || 0) > (before.star || 0)) {
        boostSound();
        beep(1568, .16, 'triangle', .06);
        message('OVERDRIVE!');
        if (navigator.vibrate && isTouch) navigator.vibrate(35);
      }
      if(!online?.active){
        const cut=trackFeatures(trackIndex).shortcut;
        const mark=cut.from-111;
        if(before.distance%1200<mark&&state.distance%1200>=mark)
          message(cut.branch?(cut.side>0?'SHORTCUT  ›  RIGHT':'LEFT  ‹  SHORTCUT'):cut.side>0?'BOOST CUT  ›  RIGHT':'LEFT  ‹  BOOST CUT');
        if(state.cutTicks>before.cutTicks&&(!before.cutTicks||before.distance%1200<cut.from)){
          message('SHORTCUT  ✓');
          beep(1108,.11,'sine',.055)
        }
      }
      if (state.boosting && !before.boosting) boostSound();
      const lapCap = trackIndex === DOWNTOWN_IDX ? 1 : 3;
      const lapNow = Math.min(lapCap, Math.floor(state.distance / LAP_LENGTH) + 1);
      if (lapNow !== lastLap) {
        if (lapNow > lastLap) { const tLap = state.tick / 60; lapSplits.push(tLap - lapMarkT); lapMarkT = tLap; }
        lastLap = lapNow;
        if (lapNow > 1) gateSound();
        /* Final lap: the cue speeds up and the extra percussion drops in. */
        musicSetIntensity(lapNow >= lapCap);
      }
      musicSetPlace(state.position);
      acc -= STEP;
      if (state.phase === 'finished') {
        acc = 0;
        if(online?.active) break;
        submitLap(state.tick / 60);
        photoFinish();
        return;
      }
    }
    if (acc > STEP) acc = STEP;
  } else {
    acc = 0;
  }

  /* Sub-step interpolation: the simulation ticks at 60 Hz, the screen does not,
     so the drawn position is always between the last two ticks. */
  const alpha = state.phase === 'racing' && stepFrom ? clamp(acc / STEP, 0, 1) : 1;
  const mix = (a, b) => a + (b - a) * alpha;
  const dDraw = stepFrom ? mix(stepFrom.distance, state.distance) : state.distance;
  const laneDraw = stepFrom ? mix(stepFrom.lane, state.lane) : state.lane;
  /* Nose angle: grip turns the front in by about twenty degrees; a drift holds
     it much further round so the rear steps out, and the angle ramps with the
     drift charge, so the first moment of a slide is mild and a held drift ends
     up properly sideways. */
  const driftingNow = state.drift > 12 || (Math.abs(smoothSteer) > .6 && state.speed > 30);
  /* Less front-end bite on grip, more slide when the rear is loose: the kart
     turns because it rotates, not because the nose is dragged round. */
  const gripAngle = .26;
  const driftAngle = .60 + clamp(state.drift / 100, 0, 1) * .38;
  const slipYaw = (smoothSteer - lateral) * .12;
  const yawGoal = clamp(smoothSteer * (driftingNow ? driftAngle : gripAngle) + slipYaw, -1, 1);
  bodyYaw += (yawGoal - bodyYaw) * (1 - Math.exp(-dt * (driftingNow ? 15 : 22)));
  const noseAngle = bodyYaw;
  const accel = clamp((state.speed - priorSpeed) / Math.max(.01, dt) / 85, -1, 1);
  priorSpeed = state.speed;
  bodyPitch += ((state.air ? 0 : accel * .038) - bodyPitch) * (1 - Math.exp(-dt * 10));
  const p = path(dDraw, laneDraw);
  const extrapolation=online?.active?Math.min(10,online.room.frames+online.room.latency*.06):0;
  // Bridge the few frames between a predicted crossing and its server snapshot.
  const renderAir=(left,d,lane,last,speed)=>{
    if(left>0)return Math.max(.01,left-extrapolation);
    if(!(d>last&&speed>0))return 0;
    for(const r of trackFeatures(trackIndex).ramps){
      const line=Math.floor(d/LAP_LENGTH)*LAP_LENGTH+r.d;
      if(last<line&&line<=d&&Math.abs(lane-r.lane)<r.w)
        return clamp(AIR_TICKS-(d-line)*60/speed,0,AIR_TICKS);
    }
    return 0;
  };
  const flight=online?.active?renderAir(state.air,dDraw,laneDraw,online.room.data.self?.distance,state.speed):
    stepFrom?.air>0?mix(stepFrom.air,state.air||0):state.air||0;
  const jump=rideRamp(trackIndex,dDraw,laneDraw,flight);

  if (karts[0] && karts[0].userData.plate) karts[0].userData.plate.visible = false;
  karts.forEach((k, i) => {
    let q = p, motion=jump, runningDistance=dDraw, runningLane=laneDraw;
    if (i) {
      const j = i - 1;
      const from = stepFrom && stepFrom.rivals[j] !== undefined ? stepFrom.rivals[j] : state.rivals[j];
      const rd = mix(from, state.rivals[j]);
      // Fade the badge at our shoulder before it passes through the camera.
      const badge=k.userData.plate;
      if(badge){
        const gap=rd-dDraw;
        badge.visible=gap>1;
        badge.material.opacity=clamp((gap-1)/5,0,1);
      }
      /* Rivals are shoved off their line when karts touch, so the drawn lane
         comes from the rules rather than a constant. */
      const laneFrom = stepFrom && stepFrom.rivalLane ? stepFrom.rivalLane[j] : (state.rivalLane ? state.rivalLane[j] : [-4, 1, 5][j]);
      const laneTo = state.rivalLane ? state.rivalLane[j] : [-4, 1, 5][j];
      const rl=mix(laneFrom,laneTo)+(online?.active?0:Math.sin(state.tick/100+i));
      runningDistance=rd;runningLane=rl;
      q=path(rd,rl);
      const peer=online?.active?online.room.peers[j]:null;
      const remote=peer?renderAir(peer.air,rd,rl,peer.d,peer.v):
        rivalFlight(k.userData.rampFlight??={},trackIndex,state.tick,rd,rl);
      motion=rideRamp(trackIndex,rd,rl,remote);

    }
    /* Low gravity lifts the whole grid off the road and lets it hang: a slow
       float on top of the normal engine jitter. */
    const float = lunarNow ? Math.sin(now / 620 + i * 1.7) * .1 : 0;
    const lift = (i ? Math.sin(state.tick / 26 + i) * .012 : 0) + float;
    k.position.set(q.x,.02+lift+motion.y+(q.y||0),q.z);
    k.rotation.x=i?0:bodyPitch;
    k.userData.jumpPitch=motion.pitch;
    k.userData.jumpHeading=q.yaw;
    if(!i){
      jumpStep(state,motion,k,flight);
      k.position.y+=AIRF.hop;
    }
    if (i) {
      const rs = (state.rivalSpin && state.rivalSpin[i - 1]) || 0;
      k.rotation.y = q.yaw + (KART_YAW[k.userData.model ?? -1] || 0) + (rs > 0 ? (1 - rs / 34) * Math.PI * 2 : 0);
      /* Rivals lean the way they are moving: the lane they came from against
         the lane they are in is the sideways velocity, so the body rolls into
         the change instead of sliding through corners bolt upright. */
      /* Both lanes are read here, in this block: `laneFrom` above is scoped to a
         different if, and reaching for it threw a ReferenceError every frame,
         which killed the render loop and left a black track with a 0 km/h dial. */
      const j = i - 1;
      const prevLane = stepFrom && stepFrom.rivalLane && stepFrom.rivalLane[j] !== undefined
        ? stepFrom.rivalLane[j]
        : (state.rivalLane ? state.rivalLane[j] : 1);
      const nowLane = state.rivalLane ? state.rivalLane[j] : 1;
      const roll = Math.max(-1, Math.min(1, (nowLane - prevLane) * 2.2));
      k.rotation.z = -roll * 0.14;
    } else {
      /* The kart slides sideways in this model, so the nose has to be rotated
         the same way the slide goes. Keeping it on the tangent while it crossed
         the lane made corners read as if the rear wheels were doing the
         steering. The lane axis is a quarter turn clockwise of the tangent, so
         steering right subtracts from the yaw, and a drift holds the nose
         further round than grip does. */
      const ps = state.spin || 0;
      k.rotation.y = q.yaw - noseAngle + (KART_YAW[k.userData.model ?? -1] || 0) + (ps > 0 ? (1 - ps / 34) * Math.PI * 2 : 0);
      /* Arcade roll: the body leans harder the faster it is going, and a held
         drift adds a deliberate extra bank on top, so the kart looks like it is
         committing to the corner rather than being dragged through it. */
      const spdN = Math.min(1, Math.max(0, state.speed / 85));
      const drifting = (state.driftTier || 0) > 0;
      const bank = drifting ? 0.16 : 0.10;
      const rollGoal = (noseAngle * .55 + lateral * .45) * (bank + .075 * spdN) * spdN;
      bodyRoll += (rollGoal - bodyRoll) * (1 - Math.exp(-dt * 11));
      k.rotation.z = bodyRoll;
    }
    /* Apply the shell correction here, every frame, for the player's kart. Doing
       it at build time had no effect — the hover model's body node is created
       later than the code that measured it. */
    if (i === 0) {
      const sh = KART_BODY_SHIFT[Number(kartPick)];
      let body = k.userData.shiftBody;
      if (!body) {
        /* Prefer the tagged body; fall back to the first non-driver child, since
           the hover models were never tagged as karts — which is why the shift
           had no effect at all. */
        k.traverse(o => { if (!body && o.userData && o.userData.isKart) body = o; });
        if (!body) body = k.children.find(c => !(c.userData && c.userData.isDriver)) || null;
        k.userData.shiftBody = body;
      }
      if (body) {
        if (body.userData.baseX === undefined) body.userData.baseX = body.position.x;
        /* The shell node is scaled down by the hover fit, so a shift in its local
           space is hundreds of times smaller in world units — which is why 0.35
           and 0.73 produced nearly identical screenshots. Divide by its scale to
           move it in kart space. */
        const sc = Math.max(0.0001, Math.abs(body.scale.x || 1));
        body.position.x = body.userData.baseX + (sh ? sh.x / sc : 0);
      }
    }
    /* Draw the player's saucer offset across the road. This moves the whole
       vehicle — hull and driver together — without touching its logic position
       on the racing line, and it is race-only: the garage preview never runs
       this loop. */
    if (i === 0 && !racingGhost() && Number(kartPick) === 11) {
      const off = 1.80;   /* two notches right of 0.90 */
      k.position.x += p.nx * off;
      k.position.z += p.nz * off;
    }
    /* Re-apply the driver nudge every frame. A one-time offset at build time was
       being overwritten by the seat/clone path, which is why larger and larger
       values produced no visible change. */
    if (i === 0 && !racingGhost() && Number(kartPick) === 11) {
      let drv = k.userData.offDriver;
      if (!drv) {
        k.traverse(o => { if (!drv && o.userData && o.userData.isDriver) drv = o; });
        k.userData.offDriver = drv;
      }
      /* Zed on the saucer: RACE_DRIVER_OFF[11] is a seat row with no x, so the
         sum below came out NaN every frame and the finite-guard snapped him to
         the shared fallback seat. That is why no tuned value ever reached him
         in the race. He gets his own finite trim, in kart units, on top of the
         garage pose. Every other driver keeps the old path untouched. */
      if (drv && Number(selected) === 11) {
        if (drv.userData.basePos === undefined) drv.userData.basePos = drv.position.clone();
        const t = ZED_SAUCER_TRIM;
        drv.position.set(drv.userData.basePos.x + t.x, drv.userData.basePos.y + t.y, drv.userData.basePos.z + t.z);
      }
      const o2 = Number(selected) === 11 ? null : RACE_DRIVER_OFF[11];
      if (drv && o2) {
        if (drv.userData.basePos === undefined) drv.userData.basePos = drv.position.clone();
        /* The driver node is scaled by the hover fit, so a nudge in local units is
           almost nothing on screen: +1.05 of x moved the projected position by
           0.004. Divide by the node scale so the value means screen-relevant
           distance, as was needed for the hull. */
        const dsc = Math.max(0.0001, Math.abs(drv.scale.x || 1));
        drv.position.set(
          drv.userData.basePos.x + o2.x / dsc,
          drv.userData.basePos.y + o2.y,
          drv.userData.basePos.z + o2.z / dsc
        );
      }
    }
    const kit=k.userData.surfaceKit;
    if(kit){
      kit.turn.value=-(runningDistance/kit.radius)%(Math.PI*2);
      world.raceArt?.illuminate(kit.light.value,runningDistance,runningLane);
    }
    k.userData.lamps?.update(state.braking);
    const cs = k.userData.contact;
    if (cs) {
      const ramp=motion.deck>0;
      cs.position.set(k.position.x,(q.y||0)+(ramp?motion.y+.028:0),k.position.z);
      cs.rotation.set(ramp?motion.pitch:0,ramp?q.yaw:k.rotation.y,0,'YXZ');
      const height=ramp?0:motion.y;
      cs.scale.setScalar(1 + height * .055);
      for (const part of cs.children) {
        const m=part.material;
        if (m.userData.baseOpacity === undefined) m.userData.baseOpacity=m.opacity;
        m.opacity=m.userData.baseOpacity / (1 + height * (part.renderOrder === 2 ? 3 : .55));
      }
    }
    if (k.userData.spin) {
      const spd = i ? Math.max(40, state.speed * .92) : state.speed;
      const st = i ? Math.sin(state.tick / 60 + i) * .2 : smoothSteer;
      k.userData.spin(dt, spd, st);
    }
  });

  /* One shadow map, aimed at the player. Only the player's meshes cast into it
     and the frustum is 34 units wide, so the pass is cheap; the flags are
     re-applied now and then because the kart model can arrive after the start. */
  if (world.sun && karts[0]) {
    if (!isTouch && playerShadowCd-- <= 0) {
      playerShadowCd = 60;
      karts[0].traverse(o => { if (o.isMesh) o.castShadow = true; });
      if (world.road) world.road.receiveShadow = true;
    }
    const lead = karts[0].position;
    world.sun.position.set(lead.x - 58, 50, lead.z - 38);
    world.sun.target.position.set(lead.x, 0, lead.z);
    world.sun.target.updateMatrixWorld();
  }

  if (world.lunarDust) {
    const d = world.lunarDust, p = d.pos;
    for (let i=0,n=weatherCount(d.pts,d.count); i<n; i++) {
      p[i * 3 + 1] += dt * (0.3 + (i % 5) * 0.07);
      p[i * 3] += dt * 0.14 * Math.sin(now / 1900 + i);
      if (p[i * 3 + 1] > 7) p[i * 3 + 1] = 0;
    }
    d.pts.geometry.attributes.position.needsUpdate = true;
  }

  if (world.dust) {
    const d = world.dust, p = d.pos;
    const kx = karts[0] ? karts[0].position.x : 0, kz = karts[0] ? karts[0].position.z : 0;
    d.pts.position.set(kx, 0, kz);
    for (let i=0,n=weatherCount(d.pts,d.count); i<n; i++) {
      p[i * 3] += dt * (5 + (i % 5));
      p[i * 3 + 1] += Math.sin(now / 700 + i) * dt * .8;
      if (p[i * 3] > 75) p[i * 3] -= 150;
      if (p[i * 3 + 1] > 20) p[i * 3 + 1] = 0;
      else if (p[i * 3 + 1] < 0) p[i * 3 + 1] = 20;
    }
    d.pts.geometry.attributes.position.needsUpdate = true;
  }
  if (world.haze) {
    world.haze.mesh.position.y = Math.sin(now / 640) * .18;
    world.haze.mesh.material.opacity = .26 + Math.sin(now / 480) * .07;
  }
  if (world.gulls) {
    const g = world.gulls;
    g.t += dt;
    for (let i = 0; i < g.items.length; i++) {
      const it = g.items[i];
      const a = g.t * (.22 + i * .012) + i * 1.7;
      const r = 24 + (i % 4) * 7;
      tmpObj.position.set(it.cx + Math.cos(a) * r, 13 + (i % 3) * 4 + Math.sin(a * 2) * .9, it.cz + Math.sin(a) * r);
      tmpObj.rotation.set(0, -a + Math.PI / 2, Math.sin(a * 6 + i) * .22);
      tmpObj.scale.set(3.2, 1.5 + Math.sin(g.t * 7 + i) * .35, 1);
      tmpObj.updateMatrix();
      g.mesh.setMatrixAt(i, tmpObj.matrix);
    }
    g.mesh.instanceMatrix.needsUpdate = true;
  }
  if (world.skids && karts[0] && state.phase === 'racing') {
    const s = world.skids;
    /* A chunky N64 mark that grows with the slide: tier one is a narrow light
       scuff, tier three is a wide, near-black pair of bars laid down twice as
       often. Marks come from the rear corners, where the tyres actually are. */
    const tier = Math.min(3, Math.max(0, state.driftTier || 0));
    const sliding = state.drift > 2 && state.speed>20 && !state.offroad;
    const gap = 24;
    if (!state.air && !jump.deck && sliding && now - s.last > gap) {
      s.last = now;
      const k = karts[0], yaw = k.rotation.y-(KART_YAW[kartPick]||0);
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      tmpObj.rotation.order = 'YXZ';
      for (const side of [-1, 1]) {
        const off = side * .88;
        tmpObj.position.set(k.position.x + rx * off - fx * 1.27, k.position.y+.045, k.position.z + rz * off - fz * 1.27);
        tmpObj.rotation.set(-Math.PI / 2, yaw, 0);
        const w = .29 + .035 * Math.max(0, tier - 1);
        const len = Math.min(4.5,state.speed*.043);
        tmpObj.scale.set(w, len, 1);
        tmpObj.updateMatrix();
        s.mesh.setMatrixAt(s.cursor, tmpObj.matrix);
        /* Darker tint reads as a heavier, more opaque mark on the tarmac. */
        const shade = tier >= 3 ? .38 : tier === 2 ? .58 : tier === 1 ? .78 : .62;
        s.mesh.setColorAt(s.cursor, s.tint.setScalar(shade));
        s.cursor = (s.cursor + 1) % s.max;
      }
      s.mesh.instanceMatrix.needsUpdate = true;
      if (s.mesh.instanceColor) s.mesh.instanceColor.needsUpdate = true;
    }
  }
  try { updateDriftSmoke(dt, now, karts[0], scene); } catch (err) {}
  try { boostJuice(dt, now, preparing); } catch (err) {}
  /* Overdrive presentation: gold banner with a countdown, a pulsing screen
     edge, and a warm light on the player's kart. */
  const starLeft = state.star || 0;
  const barryLeft = state.barry || 0;
  const furyLeft = Math.max(starLeft, barryLeft);
  if ($('overdrive')) {
    $('overdrive').hidden = furyLeft <= 0;
    if (furyLeft > 0) {
      $('overdriveTime').textContent = (furyLeft / 60).toFixed(1);
      const label = $('overdrive').querySelector('b');
      if (label) label.textContent = barryLeft > 0 ? 'BULLET BARRY' : 'OVERDRIVE';
    }
  }
  document.body.classList.toggle('overdrive', furyLeft > 0);
  if (karts[0]) {
    const me = karts[0];
    if (!me.userData.starLight) {
      const lamp = new THREE.PointLight('#ffd166', 0, 16, 2);
      lamp.position.set(0, 1.2, 0);
      me.add(lamp);
      me.userData.starLight = lamp;
    }
    me.userData.starLight.intensity = furyLeft > 0 ? 16 + Math.sin(now / 80) * 6 : 0;
    if (me.userData.starLight.color) me.userData.starLight.color.set(barryLeft > 0 ? '#ff7a1e' : '#ffd166');
  }
  /* Drift charge: sparks build on the rear tyres while a slide is holding, then
     the release throws a fistful off both of them. */
  if (world.sparks) {
    const w = world.sparks, k = karts[0];
    if (k) {
      const charge = state.phase === 'racing' ? (state.drift || 0) : 0;
      /* Sparks from the first moment of the slide, blue, so the charge is felt
         before the first tier lands. */
      const tier = Math.max(1, Math.min(3, state.driftTier || 1));
      const yaw = k.rotation.y;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      if (charge > 2 && now - w.last > (tier >= 3 ? 14 : tier === 2 ? 26 : 44)) {
        w.last = now;
        for (const side of [-1, 1]) {
          sparkAt(w,
            k.position.x + rx * side * .72 - fx * .5, k.position.y+.14, k.position.z + rz * side * .72 - fz * .5,
            rx * side * (.5 + Math.random() * .8) - fx * (1.1 + Math.random()),
            1.1 + Math.random() * 1.5,
            rz * side * (.5 + Math.random() * .8) - fz * (1.1 + Math.random()), tier);
        }
      }
      /* Overdrive lays a gold trail off both rear corners. */
      if (((state.star || 0) > 0 || (state.barry || 0) > 0) && now - (w.starLast || 0) > 26) {
        w.starLast = now;
        for (const side of [-1, 1]) {
          sparkAt(w,
            k.position.x + rx * side * .68 - fx * .55, .16, k.position.z + rz * side * .68 - fz * .55,
            rx * side * (.6 + Math.random()) - fx * (.9 + Math.random()),
            1.3 + Math.random() * 1.6,
            rz * side * (.6 + Math.random()) - fz * (.9 + Math.random()), 4);
        }
      }
      const mini = state.mini || 0;
      if (mini > 0 && w.prevMini === 0) {
        const bt = Math.min(3, Math.max(1, state.miniTier || 1));
        driftBurstSound(bt);
        for (const side of [-1, 1]) {
          for (let i = 0; i < 4 + bt * 3; i++) {
            sparkAt(w,
              k.position.x + rx * side * .62 - fx * .5, .16, k.position.z + rz * side * .62 - fz * .5,
              rx * side * (1 + Math.random() * 2.2) - fx * (2 + Math.random() * 3.2),
              1.4 + Math.random() * 2.4,
              rz * side * (1 + Math.random() * 2.2) - fz * (2 + Math.random() * 3.2), bt);
          }
        }
      }
      w.prevMini = mini;
    }
    /* Integrate. Additive blending makes brightness the opacity, so each particle
       fades by darkening itself and no per-point alpha is needed. */
    let alive = 0;
    for (let i = 0; i < w.max; i++) {
      if (w.life[i] <= 0) continue;
      w.life[i] -= dt;
      if (w.life[i] <= 0) { w.pos[i * 3 + 1] = -999; continue; }
      w.pos[i * 3] += w.vel[i * 3] * dt;
      w.pos[i * 3 + 1] += w.vel[i * 3 + 1] * dt;
      w.pos[i * 3 + 2] += w.vel[i * 3 + 2] * dt;
      w.vel[i * 3 + 1] -= 6 * dt;
      const f = Math.max(0, 1 - dt * 2.6);
      w.col[i * 3] *= f; w.col[i * 3 + 1] *= f; w.col[i * 3 + 2] *= f;
      alive++;
    }
    w.pts.visible = alive > 0;
    if (alive > 0) {
      w.pts.geometry.attributes.position.needsUpdate = true;
      w.pts.geometry.attributes.color.needsUpdate = true;
    }
  }
  if (world.snow) {
    const s = world.snow, p = s.pos;
    const kx = karts[0] ? karts[0].position.x : 0, kz = karts[0] ? karts[0].position.z : 0;
    s.pts.position.set(kx, 0, kz);
    for (let i=0,n=weatherCount(s.pts,s.count); i<n; i++) {
      p[i * 3 + 1] -= dt * (4.5 + (i % 6));
      p[i * 3] += dt * 1.5 * Math.sin(now / 900 + i);
      if (p[i * 3 + 1] < 0) p[i * 3 + 1] = 46;
      if (p[i * 3] > 60) p[i * 3] -= 120;
      else if (p[i * 3] < -60) p[i * 3] += 120;
    }
    s.pts.geometry.attributes.position.needsUpdate = true;
  }
  if (world.ferris) world.ferris.wheel.rotation.z += dt * .16;
  if (world.socalWheel) world.socalWheel.rotation.z += dt * .35;
  /* Both effects are decorative: if either throws, the frame must still draw.
     A blank track is a far worse outcome than a missing puddle. */
  try {
    if (world.drips && world.dripSeed) {
      const d = world.drips, pos = d.pts.geometry.attributes.position;
      d.t += dt;
      for (let i=0,n=weatherCount(d.pts,d.count);i<n;i++) {
        const seed = world.dripSeed[i];
        if (!seed) continue;
        const fall = (d.t * seed.speed + i * 0.37) % 6;
        pos.array[i * 3 + 1] = Math.max(0.05, seed.y0 - fall);
      }
      pos.needsUpdate = true;
    }
    if (world.puddles) {
      for (const pu of world.puddles) {
        if (pu && pu.m && pu.m.material) pu.m.material.opacity = 0.12 + Math.sin(now / 900 + pu.phase) * 0.06;
      }
    }
  } catch (err) {}
  if (world.shoreGulls) {
    for (const gl of world.shoreGulls) {
      const a = now / 4000 + gl.phase;
      gl.g.position.set(gl.cx + Math.cos(a) * gl.r, gl.y + Math.sin(a * 3) * 0.6, gl.cz + Math.sin(a) * gl.r);
      gl.g.rotation.y = -a;
    }
  }
  if (world.probes && state.phase === 'racing' && trackIndex === 10) {
    for (const pr of world.probes) {
      if (pr.g.visible === false) continue;
      pr.pod.rotation.y += dt * 1.6;
      pr.halo.rotation.z += dt * 0.9;
      if (career.probes.includes(pr.i)) { pr.g.visible = false; continue; }
      /* Near the verge is enough: 6 units along the lap and 3.2 across. */
      if (Math.abs(state.distance - pr.d) < 6 && Math.abs(state.lane - pr.lane) < 3.2) {
        pr.g.visible = false;
        career.probes.push(pr.i);
        saveCareer();
        const got = career.probes.length;
        if (got >= world.probes.length && !career.probeReward) {
          career.probeReward = true;
          saveCareer();
          message('ALL PROBES FOUND · MOON DUST PAINT UNLOCKED');
          beep(880, .18, 'triangle', .05);
        } else {
          message(`DATA PROBE ${got} / ${world.probes.length}`);
          beep(720, .09, 'square', .04);
        }
      }
    }
  }
  if (world.moonShips) {
    for (const sh of world.moonShips) {
      sh.g.position.y = (sh.base || 15.4) + Math.sin(now / 900 + sh.phase) * 1.1;
      sh.g.rotation.y += dt * 0.25;
    }
  }
  /* Smoke Screen: a cloud that travels with the kart while the boost burns.
     Sprites, not geometry — cheap, additive and always facing the camera. */
  if (state && state.smoke > 0 && karts[0]) {
    if (!world.smokePuffs) {
      world.smokePuffs = [];
      const tex = dvPuffTexture();
      for (let i = 0; i < 14; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, color: '#e7edf2', transparent: true, opacity: 0, depthWrite: false}));
        sp.scale.setScalar(2.6 + (i % 3) * .7);
        scene.add(sp);
        world.smokePuffs.push({sp, seed: i * 1.7});
      }
    }
    const k = karts[0];
    for (const p of world.smokePuffs) {
      const t = now * .9 + p.seed;
      p.sp.position.set(
        k.position.x + Math.sin(t) * (1.6 + (p.seed % 2)) + Math.cos(t * 1.7) * .6,
        k.position.y + .7 + Math.cos(t * 1.3) * .5,
        k.position.z + Math.cos(t * .8) * (1.6 + (p.seed % 2)) + Math.sin(t * 1.9) * .6
      );
      p.sp.material.opacity = .30 + .18 * Math.abs(Math.sin(t * .9));
    }
  } else if (world.smokePuffs) {
    for (const p of world.smokePuffs) p.sp.material.opacity = 0;
  }

  if (world.ddCars && world.ddCars.length) {
    /* Cable cars run their own block of the street, looping between the district
       ends, so the traffic is predictable and never crosses into another
       district's scenery. */
    const nowMs = now * 1000;
    const dtc = Math.min(0.05, Math.max(0, (nowMs - (world.ddCarT || nowMs)) / 1000));
    world.ddCarT = nowMs;
    const lo = DISTRICTS[1].from * SPAN(), hi = DISTRICTS[1].to * SPAN();
    for (const c of world.ddCars) {
      c.d += c.dir * 24 * dtc;
      if (c.d > hi) c.d = lo; else if (c.d < lo) c.d = hi;
      const p = path(c.d, c.side);
      c.mesh.position.set(p.x, hillY(c.d), p.z);
      c.mesh.rotation.y = p.yaw + (c.dir > 0 ? 0 : Math.PI);
    }
  }
  if (world.jungleSway) {
    /* Foliage sways rather than stands: a slow per-prop roll, one phase each. */
    for (const f of world.jungleSway) f.m.rotation.z = Math.sin(now / 1400 + f.phase) * f.amp;
  }
  if (world.fireflies) {
    const f = world.fireflies, p = f.pts.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const b = f.base;
      p.array[i * 3] = b[i * 3] + Math.sin(now / 1100 + i) * 1.8;
      p.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(now / 700 + i * 1.7) * 0.5;
      p.array[i * 3 + 2] = b[i * 3 + 2] + Math.cos(now / 1300 + i * 0.9) * 1.8;
    }
    p.needsUpdate = true;
  }
  if (world.landmarks) for (const lm of world.landmarks) {
    const sail = lm && lm.userData && lm.userData.spin;
    if (sail) sail.rotation.z += dt * .55;
  }
  if (world.blimp) world.blimp.position.y = world.blimp.userData.baseY + Math.sin(now / 2800) * 1.5;

  if (fpView) {
    /* Driver's eye line: the camera rides the player's kart at head height, so
       the seated hands and the steering wheel fill the lower part of the frame. */
    const me = karts[0];
    /* The seat camera sits inside the driver's head. Leaving the model visible
       meant the view was filled by the inside of their face — which players
       understandably read as a mirror showing the front of the driver. The
       model is hidden only in this view, and only for your own kart. */
    if (me) {
      for (const kid of me.children) if (kid.userData && kid.userData.isDriver) kid.visible = false;
    }
    const yaw = me ? me.rotation.y : p.yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const bx = me ? me.position.x : p.x, by = (me ? me.position.y : .02), bz = me ? me.position.z : p.z;
    /* The eye point rides the seat table rather than a shared constant: a closed
       coupe seats its driver low and small, the roadster puts his eyes at the
       rim, and the buggy sits him up inside the cage. The camera goes wherever
       that body's driver actually is, so none of them look over the bonnet. */
    const seat = me && me.userData.model !== undefined ? DRIVER_SEAT_BY_KART[me.userData.model] : null;
    const eyeH = seat ? (seat.eye !== undefined ? seat.eye : seat.y + 1.7 * seat.s * 0.86) : EYE_HEIGHT;
    const eyeF = seat ? (seat.eyeF !== undefined ? seat.eyeF : seat.z + 0.14) : EYE_FORWARD;
    camPos.set(bx + fx * eyeF, by + eyeH, bz + fz * eyeF);
    camera.position.copy(camPos);
    camReady = true;
    lookAtPoint.set(bx + fx * 26, by + eyeH - 9, bz + fz * 26);
    if (online?.active || lookSmooth.lengthSq() < .001 || lookSmooth.distanceToSquared(lookAtPoint)>625) lookSmooth.copy(lookAtPoint);
    lookSmooth.lerp(lookAtPoint, 1 - Math.exp(-dt * 9));
    camera.lookAt(lookSmooth);
    camera.rotateZ(-smoothSteer * .055);
    if (me && me.userData.plate) me.userData.plate.visible = false;
  } else {
    /* Locked to the kart. The old rig lerped its position toward the chase
       point, which left it further and further behind the faster you drove —
       at full speed the driver shrank to a speck. Mounted rigidly it keeps the
       same close-up frame at every speed. */
    /* Speed pulls the rig back and lifts it a touch, and the lateral offset
       lags behind the steering so the camera swings into a corner rather than
       snapping round with the kart. The distance stays tied to speed instead of
       trailing, which is what used to shrink the driver to a speck on a long
       straight. */
    const spd = Math.min(1, Math.max(0, (state.speed || 0) / 90));
    const back = CAM_BACK + 1.8 * spd + (CAM_EXTRA_BACK[Number(kartPick)] || 0) + .95 * boostFx + .72 * AIRF.kick;
    camLagSide += (smoothSteer * 1.15 - camLagSide) * (1 - Math.exp(-dt * 5.5));
    const sideOff = CAM_SIDE + camLagSide;
    camPos.set(p.x - p.dx * back + p.nx * sideOff, (p.y || 0) + CAM_HEIGHT + .2 * spd + AIRF.cam, p.z - p.dz * back + p.nz * sideOff);
    camera.position.copy(camPos);
    camReady = true;
    const lookFwd = CAM_LOOK + 3.6 * spd;
    lookAtPoint.set(p.x + p.dx * lookFwd + p.nx * camLagSide * 3.2, (p.y || 0) + CAM_LOOK_Y + AIRF.y * .7, p.z + p.dz * lookFwd + p.nz * camLagSide * 3.2);
    // Lead the apex gently. Limit the shift on hairpins and landings.
    const apex=path(dDraw+lookFwd*1.55,laneDraw);
    const lead=clamp((apex.x-p.x)*p.nx+(apex.z-p.z)*p.nz,-5,5)*.32*spd;
    lookAtPoint.x+=p.nx*lead;
    lookAtPoint.z+=p.nz*lead;
    lookAtPoint.y+=clamp(apex.y-p.y,-2,2)*.22*spd;
    if (online?.active || lookSmooth.lengthSq() < .001 || lookSmooth.distanceToSquared(lookAtPoint)>625) lookSmooth.copy(lookAtPoint);
    lookSmooth.lerp(lookAtPoint, 1 - Math.exp(-dt * 12));
    camera.lookAt(lookSmooth);
    if(counting&&!jumpReduced.matches&&!online?.active){
      const u=clamp((now-introAt)/1750,0,1),pan=1-u*u*(3-2*u);
      const dolly=pan*(5.4+1.25*Math.sin(Math.PI*u));
      camera.position.x+=p.nx*dolly+p.dx*pan*2.2;
      camera.position.z+=p.nz*dolly+p.dz*pan*2.2;
      camera.position.y+=pan*3.6;
      camera.lookAt(lookAtPoint.clone().lerp(new THREE.Vector3(p.x,p.y+1.2,p.z),pan));
    }
    camera.rotateZ(-smoothSteer * .034 * (.5 + state.speed / 140));
    /* The plate above your own kart is gone: a floating face above the seat was
       being mistaken for a mirror. Back in the chase rig, the driver is shown. */
    if (karts[0] && karts[0].userData.plate) karts[0].userData.plate.visible = false;
    /* Every kart's driver stays visible in the chase rig. A single hidden or
       non-finite driver reads as an empty kart, which looks like a broken game
       rather than a detail. */
    for (const k of karts) {
      if (!k) continue;
      for(const o of k.userData.driverNodes||[]){
        if (o.userData.isDriver) {
          o.visible = true;
          const p = o.position;
          if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) p.set(0, DRIVER_SEAT_ONLY.y, DRIVER_SEAT_ONLY.z);
        }
      }
    }
  }
  /* Peel hit: a short camera shake so the spin is felt, not just seen. */
  if ((state.spin || 0) > 0) {
    const amp = (state.spin / 34) * .3;
    camera.position.x += Math.sin(now * .07) * amp;
    camera.position.y += Math.cos(now * .11) * amp * .6;
    camera.rotateZ(Math.sin(now * .06) * amp * .16);
  }
  /* Round 6: mini-turbo release punches the FOV (bigger per tier) and the
     lens snaps out fast; off-road rattles the camera. */
  const miniPunch = (state.mini || 0) > 0 ? 3 + 2.5 * Math.min(3, Math.max(1, state.miniTier || 1)) : 0;
  /* Pass 3: +6 deg at top speed, up to +11 deg with boost. */
  const fovTarget = fovBase() + (fpView ? 16 : 0) + Math.min(6, state.speed / 18) + 5 * boostFx + miniPunch + (jumpReduced.matches?0:3.2 * AIRF.kick + (state.drift?1.35:0) + Math.min(1.6,Math.max(0,state.speed-50)*.045));
  camera.fov += (fovTarget - camera.fov) * (1 - Math.exp(-dt * (miniPunch > camera.fov - fovBase() ? 14 : 4)));
  if (state.offroad && state.phase === 'racing') {
    camera.position.y += Math.sin(now * .09) * .07;
    camera.position.x += Math.sin(now * .131) * .05;
  }
  // The directional recovery sign replaces the old generic warning.
  camera.updateProjectionMatrix();
  /* Pass 3: damped camera lean into turns and drifts (1.5 deg, 3.2 deg drifting). */
  {
    const racing = state.phase === 'racing' && !fpView;
    const lean = racing ? Math.max(-1, Math.min(1, smoothSteer)) * ((state.drift || 0) > 0 ? 3.2 : 1.5) * Math.min(1, state.speed / 60) : 0;
    P3.roll += (lean * Math.PI / 180 - P3.roll) * (1 - Math.exp(-dt * 4.5));
    if (Math.abs(P3.roll) > 1e-4) camera.rotateZ(-P3.roll);
  }
  /* The engine is audible from the green light: `counting` lingers after GO, and
     gating on it muted the motor through the launch. */
  engineUpdate(state.speed, state.boosting, Math.abs(smoothSteer) > .45 && state.speed > 32, state.phase === 'racing', engineLoad);

  if (world.shotPools) {
    Object.values(world.shotPools).forEach(pool => pool.forEach(m => { m.visible = false; }));
    state.shots.forEach((shot, i) => {
      const pool = world.shotPools[shot.kind==='homing'?'shell':shot.kind] || world.shotPools.canister;
      const m = pool[i % pool.length];
      const sp = path(shot.d, shot.lane);
      /* A peel lies on the tarmac where it was tossed; thrown weapons fly at
         kart height so they read against the road. */
      const restY = shot.kind === 'banana' ? .42 : 1.15 + Math.sin(now / 90 + i) * .1;
      m.position.set(sp.x, restY, sp.z);
      m.rotation.y = sp.yaw + now / 240;
      if (m.userData.halo) m.userData.halo.material.opacity = .34 + Math.sin(now / 190 + i) * .18;
      m.visible = true;
    });
  }
  if (world.oils) {
    world.oils.forEach(m => { m.visible = false; });
    (state.oils || []).forEach((o, i) => {
      const m = world.oils[i % world.oils.length];
      if (!m) return;
      const spot = path(o.d, o.lane);
      m.position.set(spot.x, .035, spot.z);
      m.rotation.z = spot.yaw;
      /* Fade out over the last two seconds of its life. */
      m.material.opacity = Math.min(.92, Math.max(0, o.ttl / 110));
      m.visible = true;
    });
  }
  if (world.dynamites) {
    world.dynamites.forEach(m => { m.visible = false; });
    (state.dynamites || []).forEach((dyn, i) => {
      const m = world.dynamites[i % world.dynamites.length];
      if (!m) return;
      const spot = path(dyn.d, dyn.lane);
      /* A thrown charge arcs up and tumbles while it is still moving, then lies on the road. */
      const fly = Math.min(1, Math.max(0, (dyn.spd || 0) / 230));
      m.position.set(spot.x, .1 + Math.sin(fly * Math.PI * .5) * 2.4, spot.z);
      m.rotation.set(0, spot.yaw, fly > .02 ? now / 70 : 0);
      m.scale.setScalar(1.7);
      m.visible = true;
      /* Faster blink as the fuse runs down: this is the warning. */
      if (m.userData.cap) {
        const rate = dyn.fuse < 30 ? 40 : 90;
        m.userData.cap.material.opacity = (Math.sin(now / rate) > 0) ? .95 : .18;
        m.userData.cap.scale.setScalar(dyn.fuse < 30 ? 1.25 : 1);
      }
    });
  }
  if (world.blasts) {
    world.blasts.forEach(m => { m.visible = false; });
    (state.explosions || []).forEach((ex, i) => {
      const m = world.blasts[i % world.blasts.length];
      if (!m || !m.core) return;
      const spot = path(ex.d, ex.lane);
      const age = Math.min(1, Math.max(0, 1 - Math.max(0, ex.ttl) / 26));
      const sec = now / 1000;
      m.position.set(spot.x, spot.y || 0, spot.z);
      m.visible = true;
      const all = [m.core, ...m.flames, ...m.sparks, ...m.smoke];
      all.forEach(x => { x.visible = false; });
      /* Core flash: bright white/yellow, big at the start, gone by ~45% of the blast. */
      if (age < .45) {
        const k = age / .45;
        m.core.visible = true;
        m.core.position.set(0, 1.5 + k * .6, 0);
        const cs = 2.6 + k * 1.6 + Math.sin(sec * 40 + i) * .15;
        m.core.scale.set(cs, cs, 1);
        m.core.material.color.set(k < .4 ? '#fffbe6' : '#ffd45a');
        m.core.material.opacity = 1 - k * k;
      }
      /* Flames: orange -> red, flicker, billow upward and outward, fade out by ~80%. */
      m.flames.forEach((f, j) => {
        if (age > .8) return;
        const k = age / .8;
        const a = j / 7 * Math.PI * 2 + i * 1.3;
        const spread = .35 + k * 1.5;
        const flick = Math.sin(sec * 28 + j * 2.1 + i);
        f.visible = true;
        f.position.set(Math.cos(a) * spread * (j ? 1 : .2), .9 + k * 3.2 + (j % 3) * .35 + flick * .12, Math.sin(a) * spread * (j ? 1 : .2));
        const fs = (2.6 - k * .6) * (1 + flick * .14) * (j ? 1 : 1.2);
        f.scale.set(fs * .8, fs * 1.35, 1);
        f.material.color.set(k < .35 ? '#ffffff' : k < .7 ? '#ffd9b0' : '#ff9a80');
        f.material.rotation = flick * .35;
        f.material.opacity = Math.min(1, 1 - k * k * k);
        f.center.set(.5, .32);
      });
      /* Sparks / embers: shoot out and up, fall back, flicker, fade. */
      m.sparks.forEach((p, j) => {
        if (age > .75) return;
        const k = age / .75;
        const a = j / 12 * Math.PI * 2 + i * .7 + (j % 2) * .25;
        const sp = 4.5 + (j % 4) * 1.6;
        p.visible = (Math.sin(sec * 45 + j * 3.3) > -.6);
        p.position.set(Math.cos(a) * sp * k, 1.2 + (5 + (j % 3) * 1.5) * k - 6 * k * k, Math.sin(a) * sp * k);
        const ps = .55 * (1 - k * .5);
        p.scale.set(ps, ps, 1);
        p.material.color.set(k < .5 ? '#fff1a8' : '#ff8a2a');
        p.material.opacity = 1 - k;
      });
      /* Smoke: dark puffs that appear after the flash, rise, grow and fade. */
      m.smoke.forEach((q, j) => {
        if (age < .35) return;
        const k = (age - .35) / .65;
        const a = j / 4 * Math.PI * 2 + i;
        q.visible = true;
        q.position.set(Math.cos(a) * (.4 + k * .9), 2.4 + k * 3.4 + j * .3, Math.sin(a) * (.4 + k * .9));
        const qs = 1.8 + k * 2.2;
        q.scale.set(qs, qs, 1);
        q.material.color.set(j % 2 ? '#2b2624' : '#3a3330');
        q.material.opacity = .75 * Math.sin(Math.PI * Math.min(1, k)) * (1 - k * .3);
      });
    });
  }
  /* Deflector shield used to be a translucent sphere around the kart. Seen from
     behind it read as a bubble over the driver's head with their face showing
     through it — players thought it was a mirror. It is now a flat ring on the
     ground under the kart: unmistakably a shield, and nothing sits between the
     camera and the driver. */

/* A shield ring drawn as a flat gradient annulus rather than a torus. A torus has
   a hard silhouette that reads as a stripe painted over the vehicle; a radial
   gradient fades in from the inner edge and out past the outer edge, so where the
   ring crosses the saucer's hull it looks like light, not paint. Additive
   blending means the transparent surround simply adds nothing. */
/* Shield fit, measured ONCE per kart in the kart's own frame (position,
   rotation and scale zeroed while measuring), from the hull only: no driver, no
   shield, no lights, no flat ground decals. A world-space box of a turning kart
   changes size and centre with its heading, and including the ring in its own
   measurement made it run away. */
function shieldHullFit(k) {
  const ud = k.userData;
  if (ud.shieldFit) return ud.shieldFit;
  const p = k.position.clone(), q = k.quaternion.clone(), sc = k.scale.clone();
  let fit = null;
  try {
    k.position.set(0, 0, 0); k.quaternion.identity(); k.scale.set(1, 1, 1);
    k.updateMatrixWorld(true);
    const box = new THREE.Box3(), one = new THREE.Box3(), sz = new THREE.Vector3();
    for (const c of k.children) {
      const cu = c.userData || {};
      if (cu.isDriver || cu.isShield || c.isLight) continue;
      one.makeEmpty(); one.expandByObject(c);
      if (one.isEmpty()) continue;
      one.getSize(sz);
      if (sz.y < 0.05) continue;   /* contact shadow / decal, not hull */
      box.union(one);
    }
    if (!box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3()); box.getSize(sz);
      const r = Math.max(sz.x, sz.z) / 2;
      fit = {x: c.x, y: c.y, z: c.z, r,
        ringY: box.min.y + sz.y * 0.35,
        ringR: r + 0.35,
        haloR: Math.max(r, sz.y * 0.75) + 0.30};
    }
  } catch (err) {}
  k.position.copy(p); k.quaternion.copy(q); k.scale.copy(sc); k.updateMatrixWorld(true);
  const ok = fit && [fit.x, fit.y, fit.z, fit.r].every(Number.isFinite) && fit.r > 0.2 && fit.r < 20;
  if (ok) ud.shieldFit = fit;
  return ok ? fit : {x: 0, y: .6, z: 0, r: 1.2, ringY: .45, ringR: 1.55, haloR: 1.6};
}
let SHIELD_RING_TEX = null;
function shieldRingTexture() {
  if (SHIELD_RING_TEX) return SHIELD_RING_TEX;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 60, 128, 128, 126);
  g.addColorStop(0, '#000000');
  g.addColorStop(.42, '#0a1418');
  g.addColorStop(.62, '#7fd8ef');
  g.addColorStop(.78, '#ffffff');
  g.addColorStop(.9, '#2f6d80');
  g.addColorStop(1, '#000000');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  SHIELD_RING_TEX = new THREE.CanvasTexture(c);
  SHIELD_RING_TEX.needsUpdate = true;
  return SHIELD_RING_TEX;
}
const RING_TUNE = new URLSearchParams(location.search).has('ringtune');

  /* Every kart on the grid gets the same deflector bubble: the player's follows
     state.shield, each rival's follows state.rivalShield[i - 1]. */
  for (let ki = 0; ki < karts.length; ki++) {
    const k = karts[ki];
    if (!k) continue;
    if (!k.userData.bubble) {
      const bubble = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 2.2),
        /* Core ring: it respects depth, so the hull occludes it and the crossing
           reads as the ring passing behind the bodywork. */
        new THREE.MeshBasicMaterial({map: shieldRingTexture(), color: '#9fe6ff', transparent: true, opacity: .30, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false, toneMapped: false})
      );
      bubble.rotation.x = -Math.PI / 2;
      /* Centre the ring on the hull itself. Some bodies (the saucer) are not
         centred on the kart origin, so a ring at 0/0 sat off to one side. */
      /* Tagged so no hull measurement ever includes the ring itself. Untagged,
         the ring was inside its own hull box: every frame the box grew by the
         ring, the centre walked off the kart (20+ units on the saucer) and the
         armed shield drew off-screen, which read as the weapon not working. */
      bubble.userData.isShield = true;
      const fit0 = shieldHullFit(k);
      bubble.position.set(fit0.x, fit0.ringY, fit0.z);
      /* Drawn after the track and the kart, and never frustum-culled: the ring
         hugs the hull, so its bounding sphere can slip outside the frustum on a
         tight camera and vanish for a frame or two. */
      /* Drawn last and without a depth test: an active shield has to be visible
         over the road and over the kart's own bodywork, not hidden inside it. */
      bubble.renderOrder = 999;
      bubble.frustumCulled = false;
      bubble.visible = false;
      k.add(bubble);
      k.userData.bubble = bubble;
      /* A wider, much fainter ring that ignores depth. The core ring can be
         swallowed by the hull; this one cannot, and at 14% opacity it reads as
         glow rather than a line drawn across the vehicle. */
      try {
        const ghost = new THREE.Mesh(
          /* Same texture, scaled out: a 6% wider ring at low opacity, so the two
             read as one soft glow with a brighter core rather than two edges. */
          new THREE.PlaneGeometry(2.2 * 1.06, 2.2 * 1.06),
          new THREE.MeshBasicMaterial({map: shieldRingTexture(), color: '#d8f6ff', transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false, toneMapped: false})
        );
        ghost.renderOrder = 1000;
        ghost.frustumCulled = false;
        ghost.visible = false;
        /* The glow is a camera-facing circle around the whole vehicle, so it is
           a true circle on screen from any chase angle; its centre is clear, so
           the driver's face is never tinted. */
        ghost.userData.isShield = true;
        k.add(ghost);
        k.userData.bubbleGhost = ghost;
        if (RING_TUNE && ki === 0) ringTunePanel(bubble, ghost);
      } catch (err) {}
    }
    try {
      const fit = shieldHullFit(k);
      const bub = k.userData.bubble;
      bub.position.set(fit.x, fit.ringY, fit.z);
      /* Ring radius follows the hull: just outside its widest point. The bright
         band of the texture sits at ~0.96 of the plane's unit scale. */
      k.userData.shieldScale = fit.ringR / 0.96;
      bub.scale.setScalar(k.userData.shieldScale);
      const gh = k.userData.bubbleGhost;
      if (gh) {
        gh.position.set(fit.x, fit.y, fit.z);
        gh.scale.setScalar(fit.haloR / (0.96 * 1.06));
        /* Face the camera: kart-local rotation = inverse(kart world) * camera. */
        k.getWorldQuaternion(gh.quaternion).invert().multiply(camera.quaternion);
      }
      {
        /* ?ringlog=1 — proves whether an active ring is off-screen rather than
           culled or mis-ordered: prints the kart and the ring in world space,
           their separation, and where the ring lands in the camera's clip space. */
        if (ki === 0 && (RING_LOG || RING_HUD)) {
          const wp = new THREE.Vector3();
          bub.getWorldPosition(wp);
          const sp = wp.clone().project(camera);
          const info = {
            kartWorld: [+k.position.x.toFixed(2), +k.position.z.toFixed(2)],
            ringWorld: [+wp.x.toFixed(2), +wp.y.toFixed(2), +wp.z.toFixed(2)],
            gap: +wp.distanceTo(k.position).toFixed(2),
            visible: bub.visible,
            radius: +bub.scale.x.toFixed(2),
            ndc: [+sp.x.toFixed(2), +sp.y.toFixed(2), +sp.z.toFixed(2)],
            onScreen: Math.abs(sp.x) < 1.2 && Math.abs(sp.y) < 1.2 && sp.z < 1
          };
          if (RING_LOG) console.log('[ring]', JSON.stringify(info));
          if (RING_HUD) ringHudUpdate(info, bub);
        }
      }
    } catch (err) {}
    const armed = ki === 0 ? (state.shield || 0) > 0 : ((state.rivalShield || [])[ki - 1] || 0) > 0;
    const flash = ki === 0 ? (state.shieldFlash || 0) : 0;
    const bubble = k.userData.bubble;
    bubble.visible = armed || flash > 0;
    if (k.userData.bubbleGhost) k.userData.bubbleGhost.visible = bubble.visible;
    /* Two different things share this ring: an armed shield that is still
       protecting, and the half-second burst where one just ate a hit. They used
       to look identical, which read as the HUD lying when the slot had already
       moved on to the next item. The burst is white and brighter. */
    const burst = flash > 0 && !armed;
    try {
      bubble.material.color.set(burst ? '#ffffff' : '#9fe6ff');
      bubble.material.opacity = burst ? .85 : .30;
      if (k.userData.bubbleGhost) k.userData.bubbleGhost.material.opacity = burst ? .3 : .16;
    } catch (err) {}
    if (bubble.visible) {
      bubble.material.opacity = armed ? .55 + Math.sin(now / 260) * .12 : .9 * (flash / 22);
      bubble.scale.setScalar((k.userData.shieldScale || 1) * (1 + (flash / 22) * .3));
      if (k.userData.bubbleGhost) k.userData.bubbleGhost.material.opacity = armed ? .30 + Math.sin(now / 260) * .08 : .5 * (flash / 22);
    }
  }
  if (world.crates) {
    /* No weapon crates on the grid: they used to float past the driver's head
       during the countdown and hide them. They appear the moment the flag drops
       — not a beat later, when the GO! numeral finally clears. */
    const cratesLive = preparing || state.phase === 'racing';
    world.crates.forEach(c => {
      c.mesh.visible = cratesLive;
      if (c.shadow) c.shadow.visible = cratesLive;
      if (!cratesLive) return;
      if (c.regenAt) {
        if (now < c.regenAt) { c.mesh.visible = false; if (c.shadow) c.shadow.visible = false; return; }
        c.regenAt = 0;
        c.popAt = now;
      }
      const pulse = (now / 1450 + c.phase) % 1;
      c.ring.scale.setScalar(.8 + .6*pulse);
      c.ring.material.opacity = .65 * (1-pulse*pulse);
      c.mesh.rotation.y = now*.0011 + c.phase;
      c.mesh.rotation.x = Math.sin(now / 900 + c.phase) * .12;
      c.mesh.position.y = 1.55 + Math.sin(now / 380 + c.phase) * .24;
      if (c.popAt) {
        const t = Math.min(1, (now - c.popAt) / 300);
        c.mesh.scale.setScalar(.35 + .65 * t * (2 - t));
        if (t >= 1) c.popAt = 0;
      }
    });
  }
  if (world.pads) world.pads.forEach(p => { p.mesh.material.opacity = .66 + Math.sin(now / 240 + p.phase) * .2; });
  /* Pass 2: chevrons stream forward along the pad (the texture is 64px-periodic, so it loops cleanly). */
  if (world.padTex) world.padTex.offset.y = -((now / 900) % 1) * .25;
  if (world.curtains) world.curtains.forEach((cur, i) => { cur.material.opacity = .38 + Math.sin(now / 460 + i) * .16; });
  if (world.gates) {
    const local = state.distance % LAP_LENGTH, gateClock = now / 1000;
    const nextGate = local < 210 ? 0 : local < 610 ? 1 : local < 1010 ? 2 : 0;
    world.gates.forEach((g, i) => {
      g.flash = Math.max(0, g.flash - .04);
      const focus = i === nextGate ? 1 : 0;
      const beat = .5 + .5 * Math.sin(gateClock * 3.2 + i * 1.7);
      const power = .5 + beat * .4 + focus * .85 + g.flash * 1.8;
      g.trim.emissiveIntensity = power;
      if (g.holo) {
        g.holo.material.opacity = .2 + beat * .1 + focus * .14 + g.flash * .35;
        g.holo.rotation.z = Math.sin(gateClock * .8 + i) * .015;
      }
      const passes = Math.max(0, Math.min(3, Math.floor((state.distance - g.gateDist) / LAP_LENGTH) + 1));
      g.pips.forEach((m, k) => { m.emissiveIntensity = k < passes ? 1.7 : .08; });
      g.group.scale.setScalar(1 + g.flash * .015);
    });
  }
  if (world.wheel) world.wheel.rotation.z += .0025;

  const t = now / 1000;
  if (world.blimp) {
    world.blimp.position.y = 70 + Math.sin(t * .5) * 2.2;
    world.blimp.rotation.y = Math.sin(t * .18) * .25;
  }

  try { r4Frame(now); } catch (err) { window.__r4err = String((err && err.stack) || err).slice(0, 400); }
  try { fxFrame(now, FX.lastNow ? (now - FX.lastNow) / 1000 : .016); FX.lastNow = now; } catch (err) { window.__fxerr = String((err && err.stack) || err).slice(0, 400); }
  /* Round 6: MK64 hop - a quick bounce of the player's kart when a drift starts. */
  const r6dNow = (state.drift || 0) > 0 && state.phase === 'racing';
  if (r6dNow && !r6Hop.was) r6Hop.at = performance.now();
  r6Hop.was = r6dNow;
  const r6ht = (performance.now() - r6Hop.at) / 240;
  const r6hop = !jump.deck && !flight && r6ht >= 0 && r6ht < 1 ? Math.sin(Math.PI * r6ht) * .55 : 0;
  if (karts[0] && r6hop) karts[0].position.y += r6hop;
  // Pitch around the track normal even for models with a sideways pivot.
  for(const k of karts)if(k.userData.jumpPitch){
    (k.userData.preJump??=new THREE.Euler()).copy(k.rotation);
    const a=k.userData.jumpHeading;
    k.rotateOnWorldAxis(jumpAxis.set(Math.cos(a),0,-Math.sin(a)),k.userData.jumpPitch);
  }
  drawRearCast(now);
  world.itemFX?.update(karts[0],state,now,qualityLevels[PERF.effects].particles,camera);
  react(now);
  for(const k of karts)if(k.userData.jumpPitch)k.rotation.copy(k.userData.preJump);
  if (karts[0] && r6hop) karts[0].position.y -= r6hop;
  if(karts[0]&&FX.airRot){karts[0].rotation.y-=FX.airRot;FX.airRot=0}
  if(!preparing&&(++uiTick%3===0||state.phase==='racing'&&state.tick<3||state.position!==lastPos))hud(now);

  frameCount++;
  if (now - frameStart >= 1000) {
    fps = frameCount * 1000 / (now - frameStart);
    frameStart = now;
    frameCount = 0;
  }
  if (/[?&]debug(=1|&|$)/.test(location.search)) {
    $('dev').hidden = false;
    $('dev').textContent = `FPS ${fps.toFixed(0)} | draws ${renderer.info.render.calls} | dpr ${pixelRatio.toFixed(2)} | speed ${state.speed.toFixed(1)} | sfx ${SFX.ctx ? SFX.ctx.state : 'none'} ${engineSound.on ? 'engine on' : 'engine off'}`;
  }
}

/* A cached client is indistinguishable from a build that changed nothing: the
   player keeps seeing last week's game while the code on the server is new. Ask
   for the page once, compare the bundle it points at with the one running, and
   reload if they differ. */
(async () => {
  try {
    const res = await fetch('/?probe=' + Date.now(), {cache: 'no-store'});
    const html = await res.text();
    const m = html.match(/client\.js\?v=([a-z0-9]+)/);
    const mine = (document.querySelector('script[src*="client.js"]') || {}).src || '';
    if (m && m[1] && mine && !mine.includes(m[1])) {
      const u = new URL(location.href);
      u.searchParams.set('cb', m[1]);
      location.replace(u.toString());
    }
  } catch (err) {}
})();

/* A stale service worker or Cache Storage will happily serve last week's game
   forever, and no server-side deploy can reach past it. Clear both on boot. */
(() => {
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
    }
    if (window.caches && caches.keys) {
      caches.keys().then(ks => ks.forEach(k => caches.delete(k))).catch(() => {});
    }
  } catch (err) {}
})();

/* A visible build stamp. When a player reports "nothing changed", the first
   question is which bundle they are actually running — this answers it without
   a console. */
(() => {
  try {
    const src = (document.querySelector('script[src*="client.js"]') || {}).src || '';
    const v = (src.match(/v=([a-z0-9]+)/) || [])[1] || 'dev';
    const el = document.createElement('div');
    el.id = 'buildStamp';
    el.textContent = v;
    el.style.cssText = 'position:fixed;left:50%;bottom:2px;transform:translateX(-50%);z-index:60;'
      + 'font:600 8px/1 ui-monospace,monospace;color:#ffffff55;letter-spacing:1px;pointer-events:none';
    document.body.appendChild(el);
  } catch (err) {}
})();

(() => {
  try {
    const b = document.getElementById('fitOpen');
    if (b) b.onclick = () => { if (typeof buildFitPanel === 'function') buildFitPanel(true); };
  } catch (err) {}
})();


/* ?ringdebug=1 — a small panel with the ring's live numbers. Gap near 0 with
   onScreen YES means the ring is being drawn where it should be and any fault is
   in the material; a large gap or onScreen NO means it is drawn elsewhere. Also
   prints the ring's own bounding box, scaled, so "too small to see" is visible
   at a glance. */
let ringHudEl = null;
function ringHudUpdate(info, bubble) {
  try {
    if (!ringHudEl) {
      ringHudEl = document.createElement('div');
      ringHudEl.id = 'ringHud';
      ringHudEl.style.cssText = 'position:fixed;left:10px;bottom:96px;z-index:99999;background:#08130fee;border:1px solid #ffffff33;border-radius:8px;padding:7px 9px;font:600 10px/1.45 ui-monospace,Menlo,monospace;color:#bdefff;letter-spacing:.4px;pointer-events:none;white-space:pre';
      document.body.appendChild(ringHudEl);
    }
    let w = 0, d = 0;
    try {
      if (bubble.geometry && !bubble.geometry.boundingBox) bubble.geometry.computeBoundingBox();
      const size = new THREE.Vector3();
      bubble.geometry.boundingBox.getSize(size);
      w = size.x * bubble.scale.x;
      d = size.z * bubble.scale.z;
    } catch (err) {}
    ringHudEl.textContent = [
      'RING DEBUG  (20261209h)',
      'gap      ' + info.gap.toFixed(2),
      'onScreen ' + (info.onScreen ? 'YES' : 'NO') + '   ndc ' + info.ndc[0].toFixed(2) + ', ' + info.ndc[1].toFixed(2),
      'radius   ' + info.radius.toFixed(2),
      'visible  ' + (info.visible ? 'YES' : 'NO'),
      'bbox     ' + w.toFixed(2) + ' x ' + d.toFixed(2)
    ].join('\n');
  } catch (err) {}
}


/* ?ringtune=1 — three sliders for the two properties that actually decide whether
   an overlapping ring looks like light or like paint: the core's opacity and the
   ghost's opacity, plus the ghost's radius offset. Values are readable through
   window.__ringTune() so a tuned pair can be baked in as defaults. */
function ringTunePanel(core, ghost) {
  try {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;right:10px;bottom:96px;z-index:99999;background:#08130fee;border:1px solid #ffffff33;border-radius:8px;padding:8px 10px;font:600 10px/1.5 ui-monospace,Menlo,monospace;color:#bdefff;display:grid;gap:4px';
    const mk = (label, min, max, step, get, set) => {
      const row = document.createElement('label');
      row.style.cssText = 'display:grid;grid-template-columns:78px 110px;align-items:center;gap:6px';
      const name = document.createElement('span');
      name.textContent = label;
      const out = document.createElement('input');
      out.type = 'range'; out.min = min; out.max = max; out.step = step; out.value = get();
      out.style.cssText = 'width:110px';
      out.oninput = () => set(Number(out.value));
      row.append(name, out);
      box.append(row);
    };
    mk('CORE OP', 0, 1, .01, () => core.material.opacity, v => { core.material.opacity = v; });
    mk('GHOST OP', 0, .4, .01, () => ghost.material.opacity, v => { ghost.material.opacity = v; });
    mk('GHOST SZ', 1, 1.25, .01, () => ghost.userData.k || 1.06, v => { ghost.userData.k = v; ghost.scale.setScalar(v / 1.06); });
    document.body.append(box);
    window.__ringTune = () => ({coreOpacity: core.material.opacity, ghostOpacity: ghost.material.opacity, ghostSize: ghost.userData.k || 1.06});
  } catch (err) {}
}

window.__ringInfo = () => {
  try {
    const k = (window.__hd && window.__hd.karts ? window.__hd.karts()[0] : (typeof karts !== 'undefined' ? karts[0] : null));
    const b = k && k.userData && k.userData.bubble;
    if (!b) return {ring: 'not created'};
    const wp = new THREE.Vector3(); b.getWorldPosition(wp);
    const sp = wp.clone().project(camera);
    return {kartWorld: [+k.position.x.toFixed(2), +k.position.z.toFixed(2)], ringWorld: [+wp.x.toFixed(2), +wp.y.toFixed(2), +wp.z.toFixed(2)], gap: +wp.distanceTo(k.position).toFixed(2), visible: b.visible, radius: +b.scale.x.toFixed(2), renderOrder: b.renderOrder, culled: b.frustumCulled, ndc: [+sp.x.toFixed(2), +sp.y.toFixed(2), +sp.z.toFixed(2)]};
  } catch (e) { return {err: e.message}; }
};
/* QA: GPU resource counts for the race renderer and the cache sizes. */
window.__gpu = () => ({
  memory: renderer ? {...renderer.info.memory} : null,
  programs: renderer?.info.programs?.length ?? null,
  dvMemory: dvRenderer && !dvParked ? {...dvRenderer.info.memory} : null,
  dvParked, kartModels: KART_MODELS.size, driverModels: DRIVER_MODEL_BY_FILE.size,
  kartMats: P3.kartMats.size, pixelRatio: renderer?.getPixelRatio(), touchLevel, ...gpuStats
});
window.__game = {
  getState: () => JSON.parse(JSON.stringify(state)),
  /* Weapon artwork is reachable from the console so a sheet can be rendered
     without starting a race. */
  itemIcon,
  /* Card art from the game's own renderer: the turntable already frames a kart
     and its driver exactly the way the garage does, so a card is one render of
     it rather than a separate illustration. */
  /* Self-healing capture. The turntable renderer is created lazily in
     initDriverView after the GLB models land, so a batch fired too early used
     to return null and produce four empty cards in a row. Build the renderer
     and the rig here instead of hoping the caller waited long enough. */
  cardReady: () => !!(dvRenderer && dvCurrent),
  cardInit: (driverIndex) => {
    try {
      if (!dvRenderer && typeof initDriverView === 'function') initDriverView();
      if (dvRenderer && !dvCurrent && typeof paintDriverView === 'function') paintDriverView(driverIndex || 0);
    } catch (err) {}
    return !!(dvRenderer && dvCurrent);
  },
  cardShot: (modelIndex, driverIndex, w, h, type, quality, only) => {
    try {
      if (!dvRenderer && typeof initDriverView === 'function') initDriverView();
      if (dvRenderer && !dvCurrent && typeof paintDriverView === 'function') paintDriverView(driverIndex || 0);
    } catch (err) {}
    if (!dvRenderer) return null;
    if (!dvCurrent) return null;   // rig not built yet: caller should retry
    const cw = w || 640, ch = h || 360;
    const prevW = dvRenderer.domElement.width, prevH = dvRenderer.domElement.height;
    const prevAspect = dvCamera.aspect;
    /* Capture at 1 device pixel per CSS pixel: with the page's own pixel ratio
       left in place the backing store came back 1.25x oversized, so every card
       exported at 900x506 instead of the 720x405 the cards are designed for. */
    const prevRatio = dvRenderer.getPixelRatio();
    dvRenderer.setPixelRatio(1);
    dvRenderer.setSize(cw, ch, false);
    dvCamera.aspect = cw / ch;
    dvCamera.updateProjectionMatrix();
    /* `only` isolates the subject: 'kart' hides the driver, 'driver' hides the
       kart. Driver cards must show the character alone and kart cards the
       machine alone — a shared rig shot put a head in every kart card.

       A driver on its own has nothing under it, so for 'driver' the camera
       dollies in and drops to the character's chest: without that the figure
       sits high in a 16:9 frame with empty space beneath it and reads as
       floating. */
    const camBefore = dvCamera.position.clone();
    /* The original driver cards are white-background portraits of the rig, so
       every capture is taken on white rather than the garage's dark backdrop. */
    let clearBefore = null;
    try { clearBefore = { c: dvRenderer.getClearColor(new THREE.Color()), a: dvRenderer.getClearAlpha() }; } catch (err) {}
    if (clearBefore) dvRenderer.setClearColor('#ffffff', 1);
    let rigBefore = null;
    if (only === 'driver') {
      /* The turntable spins, so a capture could catch the back of the head —
         which reads as "can't see him". Face the rig at the camera for the
         shot, and frame the head rather than the chest. */
      if (dvCurrent) { rigBefore = dvCurrent.rotation.y; dvCurrent.rotation.y = Math.PI; }
      dvCamera.position.set(0, 1.25, 2.1);
      dvCamera.lookAt(0, 1.05, 0);
    }
    const restore = [];
    if (only === 'kart' && dvCurrent) { rigBefore = dvCurrent.rotation.y; dvCurrent.rotation.y = Math.PI; }
    if (only && dvCurrent) {
      dvCurrent.children.forEach(child => {
        /* Hide by inclusion, never by exclusion: an earlier version hid every
           child that was not the driver, which in this rig is the kart AND the
           driver (it is nested), producing thirteen identical blank frames. */
        const isDriver = child.userData && child.userData.isDriver;
        const isKart = child.userData && child.userData.isKart;
        const hide = (only === 'kart' && isDriver) || (only === 'driver' && isKart);
        if (hide) { restore.push([child, child.visible]); child.visible = false; }
      });
    }
    dvRenderer.render(dvScene, dvCamera);
    const url = dvRenderer.domElement.toDataURL(type || 'image/png', quality);
    restore.forEach(([o, v]) => { o.visible = v; });
    if (dvCurrent && rigBefore !== null) { dvCurrent.rotation.y = rigBefore; rigBefore = null; }
    if (only === 'driver') dvCamera.position.copy(camBefore);
    dvRenderer.setPixelRatio(prevRatio);
    dvRenderer.setSize(prevW / (prevRatio || 1), prevH / (prevRatio || 1), false);
    dvCamera.aspect = prevAspect;
    dvCamera.updateProjectionMatrix();
    return url;
  },
  command: action,
  route(actions) { for (const a of actions) action(a); return state; },
  getMetrics: () => ({fps,drawCalls:renderer&&renderer.info.render.calls,splitStats:KART_PART_STATS,skidMarks:world.skids?world.skids.cursor:0,wheelSpin:karts.map(k=>(k.userData.wheels&&k.userData.wheels[0])?+k.userData.wheels[0].roll.rotation.x.toFixed(2):null),webgl:!!renderer,dpr:pixelRatio,roadTextured:!!world.road?.material.map,roadUVs:world.road?.geometry.attributes.uv.count,worldTrack,kartModels:KART_MODELS.size,kartModelIds:karts.map(k=>k.userData.model ?? -1),kartWheels:karts.map(k=>(k.userData.wheels||[]).length)}),
  getView: () => camera ? {pos: camera.position.toArray().map(n => +n.toFixed(2)), fov: +camera.fov.toFixed(1), near: camera.near, far: camera.far, fp: fpView, canvas: [renderer.domElement.width, renderer.domElement.height], karts: karts.map(k => k.position.toArray().map(n => +n.toFixed(2)))} : null,
  getAudio: () => ({on: audio.on, track: audio.track, url: audio.url, playing: musicPlaying(), rate: audio.src?.playbackRate.value ?? audio.el?.playbackRate, volume: musicUser, intensity: audio.intensity, place: audio.place, buffer: !!audio.src, element: audio.el ? {paused: audio.el.paused, time: +audio.el.currentTime.toFixed(2), src: (audio.el.currentSrc || audio.el.src || '').split('/').pop()} : null, engine: engineSound.on}),
  getDrift: () => ({tier: state.driftTier || 0, charge: +(state.drift || 0).toFixed(1), mini: state.mini || 0, miniTier: state.miniTier || 0, sparks: world.sparks ? world.sparks.life.reduce((n, l) => n + (l > 0 ? 1 : 0), 0) : -1, hudTier: ($('driftMeter') || {}).dataset ? $('driftMeter').dataset.tier : null, hudFill: ($('driftFill') || {}).style ? $('driftFill').style.width : null}),
  /* Seating audit: for each seated body, the head height of every driver model
     against that body's roofline. Negative clearance means a head pokes out. */
  worldAudit: () => {
    if (!world || !world.road) return null;
    const g = world.road.geometry, pos = g.attributes.position;
    let minY = Infinity, maxY = -Infinity;
    for (let i = 1; i < pos.count; i += 3) { const y = pos.getY(i); if (y < minY) minY = y; if (y > maxY) maxY = y; }
    return {
      track: trackIndex, key: (TRACKS[trackIndex] || {}).key,
      roadY: [+minY.toFixed(1), +maxY.toFixed(1)],
      hillAtStart: +hillY(0).toFixed(1),
      hillAtEnd: +hillY(SPAN() * .999).toFixed(1),
      sceneChildren: scene.children.length,
      cableCars: (world.ddCars || []).length,
      highProps: scene.children.filter(c => c.position.y > 4).length,
      roadMeshY: world.road ? +world.road.position.y.toFixed(2) : null,
      span: SPAN()
    };
  },
  raceFit: () => {
    const k = karts && karts[0];
    if (!k) return null;
    let drv = null;
    k.traverse(o => { if (!drv && o.userData && o.userData.isDriver) drv = o; });
    if (!drv) return null;
    const kb = new THREE.Box3();
    k.traverse(o => { if (o.isMesh && !(o.userData && o.userData.isDriver) && !o.isMesh) return; });
    for (const c of k.children) {
      if (c === drv || (c.userData && c.userData.isDriver)) continue;
      if (c.isMesh && c.material && c.material.transparent && c.material.opacity < .3) continue;  /* contact shadow */
      kb.expandByObject(c);
    }
    const db = new THREE.Box3().setFromObject(drv);
    const f = n => +n.toFixed(3);
    return {
      kart: {y: [f(kb.min.y), f(kb.max.y)], z: [f(kb.min.z), f(kb.max.z)]},
      driver: {y: [f(db.min.y), f(db.max.y)], z: [f(db.min.z), f(db.max.z)]},
      rotY: f(drv.rotation.y), rotX: f(drv.rotation.x), scale: f(drv.scale.x),
      pos: [f(drv.position.x), f(drv.position.y), f(drv.position.z)]
    };
  },
  bikeFit: () => {
    if (!dvCurrent) return null;
    let drv = null;
    dvCurrent.traverse(o => { if (!drv && o.userData && o.userData.isDriver) drv = o; });
    if (!drv) return null;
    const kb = new THREE.Box3();
    let kartNode = null;
    dvCurrent.traverse(o => { if (!kartNode && o.userData && o.userData.isKart) kartNode = o; });
    if (!kartNode) return null;
    kb.setFromObject(kartNode);
    const db = new THREE.Box3().setFromObject(drv);
    const f = n => +n.toFixed(3);
    return {
      kart: {y: [f(kb.min.y), f(kb.max.y)], z: [f(kb.min.z), f(kb.max.z)], x: [f(kb.min.x), f(kb.max.x)]},
      driver: {y: [f(db.min.y), f(db.max.y)], z: [f(db.min.z), f(db.max.z)], x: [f(db.min.x), f(db.max.x)]},
      rotY: f(drv.rotation.y)
    };
  },
  seatCheck: () => {
    const out = [];
    for (const mi of Object.keys(DRIVER_SEAT_BY_KART).map(Number)) {
      const body = KART_MODELS.get(mi);
      if (!body) continue;
      const bb = new THREE.Box3().setFromObject(body);
      const roof = +(bb.max.y * KART_MODEL_SCALE).toFixed(2);
      const seat = DRIVER_SEAT_BY_KART[mi];
      DRIVER_MODEL_FILES.forEach((name, di) => {
        const dm = driverModel(di);
        if (!dm) return;
        const db = new THREE.Box3().setFromObject(dm);
        const h = (db.max.y - db.min.y) * seat.s;
        const feet = seat.y + db.min.y * seat.s;
        out.push({kart: KART_KEYS[mi], driver: name, head: +(feet + h).toFixed(2), roof, clear: +(roof - (feet + h)).toFixed(2)});
      });
    }
    return out;
  },
  getDriverView: () => {
    const out = {models: DRIVER_MODELS.size, current: !!dvCurrent, angle: +dvAngle.toFixed(2), spin: +dvSpinT.toFixed(2), puffs: DV_PUFFS.length, label: ($('driverViewName') || {}).textContent, kartPick, lit: !!dvFit};
    /* Where the turntable rig sits in the frame: the preview is only doing its
       job if the whole kart-and-driver box lands inside the canvas. The shadow
       is excluded — it is a decal on the floor, not part of the subject. */
    if (dvCurrent && dvCamera) {
      const rig = dvCurrent.children[0];
      const b = new THREE.Box3().setFromObject(rig);
      const c = b.getCenter(new THREE.Vector3());
      const s = b.getSize(new THREE.Vector3());
      out.rig = {size: s.toArray().map(n => +n.toFixed(2))};
      out.camera = {pos: dvCamera.position.toArray().map(n => +n.toFixed(2)), fov: dvCamera.fov, aspect: +dvCamera.aspect.toFixed(3)};
      const xs = [], ys = [];
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        const v = new THREE.Vector3(x, y, z).project(dvCamera);
        if (Number.isFinite(v.x)) xs.push(+v.x.toFixed(2));
        if (Number.isFinite(v.y)) ys.push(+v.y.toFixed(2));
      }
      out.ndc = {x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)]};
    }
    return out;
  },
  get ready() { return loaded; },
  debugKarts: () => karts.map(k => {
    const model = k.children[0];
    const mb = new THREE.Box3().setFromObject(model);
    const out = {name: k.userData.spec?.name, model: {min: mb.min.toArray().map(n => +n.toFixed(2)), max: mb.max.toArray().map(n => +n.toFixed(2))}, parts: []};
    k.children.forEach(c => {
      if (!c.isGroup || c === model) return;
      const b = new THREE.Box3().setFromObject(c);
      out.parts.push({y: +c.position.y.toFixed(2), z: +c.position.z.toFixed(2), min: b.min.toArray().map(n => +n.toFixed(2)), max: b.max.toArray().map(n => +n.toFixed(2))});
    });
    return out;
  })
};

/* ======================================================================
   DAILY TRACK CHALLENGE + SHAREABLE RESULT CARD (build 20261212d)
   ====================================================================== */
function dailyToday() {
  const key = dailyDateKey();
  const track = dailyTrackIndex(key, DAILY_TRACK_COUNT);
  const best = parseDailyBest(storage.get(dailyStorageKey(key)));
  /* A time stored for a different circuit (roster changed) is not today's time. */
  return {key, track, name: trackInfo[track].name, best: best && best.track !== null && best.track !== track ? null : best};
}
function paintDailyCard() {
  const el = $('dailyCard');
  if (!el) return;
  const d = dailyToday();
  $('dailyDate').textContent = dailyBadgeDate(d.key);
  $('dailyTrack').textContent = d.name.toUpperCase();
  $('dailyBest').textContent = d.best
    ? 'YOUR BEST TODAY ' + format(d.best.time) + (d.best.lap ? ' · BEST LAP ' + format(d.best.lap) : '') + ' · ' + String(d.best.driver).toUpperCase()
    : 'NO TIME YET · BE THE FIRST TODAY';
  el.dataset.track = String(d.track);
  el.classList.toggle('has-best', !!d.best);
}
function paintDailyBadge() {
  const b = $('dailyBadge');
  if (b) b.hidden = !dailyRun;
}
function launchDaily() {
  if (counting || running) return;
  const d = dailyToday();
  if (!dailyMode) dailyPrevTrack = trackIndex;
  selectTrack(d.track, true);
  dailyMode = true;
  $('start').click();
}
function exitDaily() {
  if (!dailyMode) return;
  dailyMode = false;
  /* Back to whatever the player had picked — today's circuit may still be locked for them. */
  if (dailyPrevTrack >= 0 && dailyPrevTrack !== trackIndex && circuitUnlocked(dailyPrevTrack)) selectTrack(dailyPrevTrack);
  dailyPrevTrack = -1;
}
if ($('dailyCard')) $('dailyCard').onclick = launchDaily;
paintDailyCard();
document.addEventListener('visibilitychange', () => { if (!document.hidden && !running) paintDailyCard(); });

function loadCardImage(src, ms) {
  return new Promise(res => {
    if (!src) return res(null);
    const img = new Image();
    const t = setTimeout(() => res(null), ms || 2500);
    img.onload = () => { clearTimeout(t); res(img); };
    img.onerror = () => { clearTimeout(t); res(null); };
    img.src = src;
  });
}
async function renderResultCard(data) {
  try { await Promise.all([document.fonts.load('800 90px "Barlow Condensed"'), document.fonts.load('700 24px "Barlow Condensed"'), document.fonts.load('600 25px "DM Sans"')]); } catch (err) {}
  const [portrait, mark] = await Promise.all([loadCardImage(data.portrait), loadCardImage('/assets/brand/wordmark.png')]);
  const canvas = document.createElement('canvas');
  drawResultCard(canvas, data, {portrait, mark});
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  return {canvas, blob};
}
function saveCardBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (err) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta); ta.focus(); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (err) { return false; }
}
async function nativeShareCard(blob, name, data, caption) {
  const file = new File([blob], name, {type: 'image/png'});
  if (!(navigator.share && navigator.canShare && navigator.canShare({files: [file]}))) return 'unsupported';
  try {
    await navigator.share({files: [file], title: 'Street Dealer · ' + data.track, text: caption + ' ' + SHARE_URL});
    return 'shared';
  } catch (err) {
    return err && err.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
let shareBusy = false;
async function openShareCard(data) {
  if (!data || shareBusy) return;
  shareBusy = true;
  const btn = $('shareResult');
  if (btn) btn.classList.add('busy');
  try {
    const {blob} = await renderResultCard(data);
    const name = cardFileName(data);
    const caption = buildCaption(data);
    const full = caption + '\n' + SHARE_URL;
    const url = URL.createObjectURL(blob);
    const old = document.getElementById('shareCardModal');
    if (old) old.remove();
    const wrap = document.createElement('div');
    wrap.id = 'shareCardModal';
    wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-label', 'Share result card');
    wrap.innerHTML = '<div class="scm-card"><div class="scm-head"><b>YOUR RESULT CARD</b><button class="scm-x" id="scmClose" aria-label="Close">✕</button></div>'
      + '<img class="scm-img" alt="Street Dealer result card" width="1200" height="630">'
      + '<p class="scm-cap"></p>'
      + '<div class="scm-actions"><button id="scmSave" class="scm-btn gold">SAVE IMAGE</button><button id="scmCopy" class="scm-btn">COPY LINK</button>'
      + (navigator.share ? '<button id="scmShare" class="scm-btn">SHARE ↗</button>' : '') + '</div>'
      + '<div class="scm-toast" id="scmToast" aria-live="polite"></div></div>';
    document.body.appendChild(wrap);
    wrap.querySelector('.scm-img').src = url;
    wrap.querySelector('.scm-cap').textContent = caption;
    const toast = t => { const el = document.getElementById('scmToast'); if (el) el.textContent = t; };
    const close = () => { wrap.remove(); URL.revokeObjectURL(url); document.removeEventListener('keydown', onKey, true); };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
    $('scmClose').onclick = close;
    $('scmSave').onclick = () => { saveCardBlob(blob, name); toast('IMAGE SAVED'); };
    $('scmCopy').onclick = async () => { toast((await copyText(full)) ? 'CAPTION + LINK COPIED' : 'COPY FAILED · LONG-PRESS THE CAPTION'); };
    if ($('scmShare')) $('scmShare').onclick = async () => { const r = await nativeShareCard(blob, name, data, caption); toast(r === 'shared' ? 'SHARED' : r === 'cancelled' ? '' : 'SHARING UNAVAILABLE · USE SAVE IMAGE'); };
    /* Native sheet first (phones: posts the PNG itself); otherwise save the PNG and copy caption + link. */
    const r = await nativeShareCard(blob, name, data, caption);
    if (r === 'shared') toast('SHARED');
    else if (r !== 'cancelled') {
      saveCardBlob(blob, name);
      const ok = await copyText(full);
      toast('IMAGE SAVED' + (ok ? ' · CAPTION + LINK COPIED' : ''));
    }
  } catch (err) {
    console.warn('share card failed', err);
  } finally {
    shareBusy = false;
    if (btn) btn.classList.remove('busy');
  }
}
if ($('shareResult')) $('shareResult').onclick = () => openShareCard(lastResultCard);
/* QA hooks: render the card for a finished race, or for sample data. */
window.__sdDaily = {today: dailyToday, launch: launchDaily, openShare: d => openShareCard(d || lastResultCard), last: () => lastResultCard, isDaily: () => !!dailyRun};

/* A shared Daily link (/?daily=1) opens straight into today's challenge. */
if (new URLSearchParams(location.search).has('daily')) setTimeout(() => launchDaily(), 700);

/* QA convenience: /?race=1&driver=2&track=0 jumps straight onto the grid. */
const qs = new URLSearchParams(location.search);
if(qs.get('course')==='belmont'&&!qs.has('daily')&&!qs.has('room'))selectTrack(15);
if (qs.has('race')) {
  setTimeout(() => {
    const t = qs.get('track'), d = qs.get('driver');
    if (t !== null) document.querySelector(`[data-track="${t}"]`)?.click();
    if (d !== null) document.querySelector(`[data-driver="${d}"]`)?.click();
    document.getElementById('start')?.click();
  }, 500);
}

// Each file has one in-flight request. A failed load can retry on the next selection.
const modelJobs=new Map();
function fetchModel(key,load){
  if(!modelJobs.has(key))modelJobs.set(key,load().finally(()=>modelJobs.delete(key)));
  return modelJobs.get(key);
}
function prepareModels(seats){
  const jobs=[];
  for(const seat of seats){
    const k=Number(seat.kart),i=Number(seat.driver);
    if(k===15){jobs.push(loadGhost());continue}
    const f=DRIVER_MODEL_FOR_NAME[racers[i]?.name]||DRIVER_MODEL_FILES[i];
    if(KART_MODEL_FILES[k]&&!KART_MODELS.has(k))jobs.push(fetchModel('k'+k,()=>loadKartModels(k)));
    if(f&&!DRIVER_MODEL_BY_FILE.has(f))jobs.push(fetchModel('d'+f,()=>loadDriverModels(f)));
  }
  return Promise.all(jobs);
}
function prepareSolo(){
  const others=KART_KEYS.map((_,i)=>i).filter(i=>i!==Number(kartPick));
  return prepareModels([{kart:kartPick,driver:selected},...racers.map((_,i)=>i)
    .filter(i=>i!==Number(selected)).slice(0,S.rivals.length).map((driver,j)=>({driver,kart:others[j]}))]);
}
$('gridPilot').src='/assets/story/actor'+Number(selected)+'.webp';
prepareModels([{kart:kartPick,driver:selected}]).then(()=>{
  initDriverView();
  if(!navigator.connection?.saveData&&!running&&!counting)
    (window.requestIdleCallback||((fn)=>setTimeout(fn,500)))(()=>{if(!running&&!counting&&!online?.room)prepareSolo().then(()=>{
      // Warm static shaders in idle time on devices with memory headroom.
      if(!window.requestIdleCallback||navigator.deviceMemory<6)return;
      requestIdleCallback(async()=>{
        if(loaded||running||counting||online?.room||document.hidden||!$('loading').hidden||document.querySelector('dialog[open]'))return;
        try{await init();await renderer.compileAsync?.(scene,camera)}catch{}
      })
    })});
});


/* ------------------------------------------------------------- identity
   Anonymous, device-independent identity. The token is the credential: it is
   minted by the Worker, signed, and stored locally. Carrying it to another
   device (the recovery code) restores the same id, so progress and — later —
   leaderboard standing survive a phone upgrade without an account. */
(function identityBoot() {
  const KEY = 'sd-id.v1';
  const read = () => {
    try { return JSON.parse(storage.get(KEY) || 'null'); } catch (err) { return null; }
  };
  const write = (v) => { try { storage.set(KEY, JSON.stringify(v)); } catch (err) {} };
  let me = read();
  if (!me || !me.token || !me.id) { me = { id: '', token: '', nick: 'PLAYER' }; }

  const api = async (path, payload) => {
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload || {})
      });
      return res.ok ? await res.json() : null;
    } catch (err) { return null; }
  };

  const tag = () => (me.id ? '#' + me.id.slice(0, 6).toUpperCase() : 'OFFLINE');
  let bar = null;
  const paint = () => {
    if (!bar) return;
    const line = bar.querySelector('b');
    if (line) line.textContent = `${me.nick || 'PLAYER'} ${tag()}`;
  };

  async function issue() {
    const out = await api('/api/identity/issue');
    if (!out || !out.id || !out.token) return;
    me = { id: out.id, token: out.token, nick: me.nick || 'PLAYER' };
    write(me); paint();window.dispatchEvent(new Event('sd-identity'));
  }

  async function restore(code) {
    const out = await api('/api/identity/recover', { token: code.trim() });
    if (!out || !out.ok) return false;
    if(out.id!==me.id){
      if(!await switchSave(out.id,code.trim()))return false;
      write({id:out.id,token:code.trim(),nick:'PLAYER'});location.reload();return true
    }
    me = { id: out.id, token: code.trim(), nick: 'PLAYER' };
    write(me); paint();window.dispatchEvent(new Event('sd-identity'));
    return true;
  }

  window.__identity = {
    get: () => ({ id: me.id, nick: me.nick, tag: tag() }),
    code: () => me.token,
    setNick: (n) => { me.nick = String(n || '').slice(0, 16) || 'PLAYER'; write(me); paint(); },
    restore,
    issue
  };

  const mount = () => {
    if (bar || !document.querySelector('.garage')) return;
    bar = document.createElement('div');
    bar.id = 'idBar';
    bar.style.cssText = 'display:flex;align-items:center;gap:8px;margin:8px 0 2px;font:700 9px/1 "Barlow Condensed",sans-serif;letter-spacing:1.6px;color:#9fb0c2';
    bar.innerHTML = '<b style="color:#c5fa4b"></b>'
      + '<button type="button" id="idNick" style="pointer-events:auto;background:#0e1820cc;border:1px solid #ffffff26;border-radius:999px;color:#dfe9ee;font:700 9px/1 "Barlow Condensed",sans-serif;letter-spacing:1.4px;padding:5px 9px">NICKNAME</button>'
      + '<button type="button" id="idCode" style="pointer-events:auto;background:#0e1820cc;border:1px solid #ffffff26;border-radius:999px;color:#dfe9ee;font:700 9px/1 "Barlow Condensed",sans-serif;letter-spacing:1.4px;padding:5px 9px">RECOVERY CODE</button>';
    const garage = document.querySelector('.garage');
    garage.insertBefore(bar, garage.querySelector('.launch-row'));
    paint();
    bar.querySelector('#idNick').onclick = () => { $('sdProfile').click(); $('editRacer').click(); };
    bar.querySelector('#idCode').onclick = async () => {
      const entered = prompt('Your recovery code — keep it. Paste someone else\'s code here to move to this device.', me.token || '');
      if (entered === null) return;
      if (entered.trim() === me.token) return;
      if (await restore(entered)) { message('IDENTITY RESTORED'); beep(720, .09, 'triangle', .035); }
      else { message('THAT CODE IS NOT VALID'); beep(196, .16, 'square', .045); }
    };
  };

  if (!me.token) issue().then(mount); else mount();
  addEventListener('load', () => setTimeout(mount, 400));
})();

/* ------------------------------------------------------- season / shifts
   Two things live here: the NEXT SHIFT that starts a harder career without
   taking the garage away, and the completion screen that fires when the base
   board is full. */
function paintSeasonActions() {
  const next = $('careerNext');
  if (!next || !next.parentElement) return;
  let box = $('seasonActions');
  if (!box) {
    box = document.createElement('div');
    box.id = 'seasonActions';
    box.style.cssText = 'margin-top:10px;display:grid;gap:6px';
    next.parentElement.insertBefore(box, next.nextSibling);
  }
  /* Completion is the whole board, golds included: the three base objectives
     alone are 45/60, which used to raise the LEGEND screen before the player had
     actually finished. */
  const done = careerTotal() >= CAREER_CEILING;
  box.innerHTML = done
    ? `<button id="shiftBtn" class="primary" style="width:100%;justify-content:center">NEXT SHIFT · CAREER ${(career.shift || 0) + 2}</button>`
      + `<button id="wipeBtn" class="secondary" style="width:100%">START OVER FROM SCRATCH</button>`
    : '';
  const sb = $('shiftBtn'); if (sb) sb.onclick = () => nextShift();
  const wb = $('wipeBtn'); if (wb) wb.onclick = () => wipeCareer();
  maybeCongrats();
}

/* A completed base board is worth a screen, not a line of text. */
function maybeCongrats() {
  /* The full board, golds included. careerBase() is 45 at most, so testing it
     against "every circuit times three" fired LEGEND with 15 gold stars still
     unearned. */
  const done = careerTotal() >= CAREER_CEILING;
  const stamp = 'complete' + (career.shift || 0);
  if (!done || career.seen[stamp]) return;
  career.seen[stamp] = 1;
  saveCareer();
  showCongrats();
}

function showCongrats() {
  if (document.getElementById('seasonOverlay')) return;
  const shift = (career.shift || 0) + 1;
  const wrap = document.createElement('div');
  wrap.id = 'seasonOverlay';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:220;background:#05080ce8;backdrop-filter:blur(8px);display:grid;place-items:center;padding:20px';
  /* Real numbers, not a vague congratulations: everything the player collected
     across the whole career, in one grid. */
  /* Counted, not remembered. The old version added a hard-coded +2 and divided by
     12, so the screen read "14/12 KARTS" once the roster grew. */
  const kartsOwned = KART_KEYS.filter((_, i) => kartUnlocked(i)).length;
  const driversOwned = racers.filter((_, i) => driverUnlocked(i)).length;
  const paints = LIVERIES.filter((_, i) => liveryUnlocked(i)).length;
  const stat = (v, label) => `<div style="background:#0a141d;border:1px solid #ffffff14;border-radius:10px;padding:8px 6px">
      <b style="display:block;font:900 20px/1 'Barlow Condensed',sans-serif;color:#ffd53e">${v}</b>
      <span style="display:block;margin-top:3px;font:700 8px/1.2 'Barlow Condensed',sans-serif;letter-spacing:1.2px;color:#8fb0b8">${label}</span></div>`;
  wrap.innerHTML = `<div style="max-width:440px;width:100%;background:#0d1620;border:2px solid #ffd53e66;border-radius:18px;padding:20px;text-align:center;font-family:'DM Sans',sans-serif;color:#eaf3f6">
    <div style="font:800 10px/1 'Barlow Condensed',sans-serif;letter-spacing:3px;color:#c5fa4b">THE DISPATCH · CLOSED</div>
    <h2 style="font:900 46px/0.95 'Barlow Condensed',sans-serif;color:#ffd53e;-webkit-text-stroke:3px #0a0e13;paint-order:stroke fill;margin:8px 0 4px">LEGEND</h2>
    <p style="font-size:12px;line-height:1.5;color:#b9c9d4;margin:0 0 14px">Every circuit cleared. Nothing left on the board.</p>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:12px">
      ${stat(careerTotal() + '/' + CAREER_CEILING, 'STARS')}
      ${stat(careerGoldCount() + '/' + CAREER.length, 'GOLD TIMES')}
      ${stat(kartsOwned + '/' + KART_KEYS.length, 'KARTS')}
      ${stat(driversOwned + '/' + racers.length, 'DRIVERS')}
      ${stat(paints + '/' + LIVERIES.length, 'PAINT JOBS')}
      ${stat((career.probes || []).length + '/5', 'PROBES')}
    </div>
    <p style="font-size:12px;line-height:1.6;color:#b9c9d4;margin:0 0 14px">
      Shift ${shift + 1} tightens every clock by <b style="color:#fff">5%</b> and keeps the whole garage,
      the drivers and every paint job.</p>
    <button id="congratsShift" class="primary" style="width:100%;justify-content:center">START SHIFT ${shift + 1}</button>
    <button id="congratsStay" class="secondary" style="width:100%;margin-top:8px">KEEP RACING THIS SHIFT</button>
    <button id="congratsWipe" class="secondary" style="width:100%;margin-top:8px">START OVER FROM SCRATCH</button>
  </div>`;
  document.body.appendChild(wrap);
  $('congratsShift').onclick = () => { wrap.remove(); nextShift(); };
  $('congratsStay').onclick = () => wrap.remove();
  $('congratsWipe').onclick = () => { wrap.remove(); wipeCareer(); };
  beep(880, .18, 'triangle', .05);
}

/* A shift keeps everything you own and takes only the star board. The `seen`
   flags are what hold the garage, so unlocks never re-lock. */
function nextShift() {
  if (careerTotal() < CAREER_CEILING) return;
  career.shift = (career.shift || 0) + 1;
  for (const k of Object.keys(career.stars)) delete career.stars[k];
  saveCareer();
  paintCareerBadge();
  try { renderTracks(); paintStageStars(); } catch (err) {}
  try { renderCareer(); } catch (err) {}
  try { renderDrivers(); } catch (err) {}
  try { renderKartGrid(); } catch (err) {}
  message('SHIFT ' + ((career.shift || 0) + 1) + ' · CLOCKS TIGHTENED');
  beep(660, .2, 'triangle', .05);
}

function wipeCareer() {
  if (!confirm('Start over from scratch? Stars, shifts and tuning go. Karts, liveries and your identity stay.')) return;
  try {
    storage.set(CAREER_KEY, JSON.stringify({ stars: {}, livery: -1, paintSelected: false, seen: {}, shift: 0 }));
    storage.set('sd-tune', '{}');
  } catch (err) {}
  location.reload();
}

/* ------------------------------------------------------- daily challenge board
   The global half of the daily event: today's locked track and kart, and the
   ten fastest verified runs on it. Everything on this panel comes from the
   Worker — the client never decides who is on the board or what today is. */
(function dailyBoard() {
  const fmt = (t) => {
    const m = Math.floor(t / 60), s = (t % 60);
    return `${m}:${s.toFixed(2).padStart(5, '0')}`;
  };
  let busy = false;

  async function open() {
    if (busy) return;
    busy = true;
    let data = null;
    try {
      const res = await fetch('/api/daily/board', { cache: 'no-store' });
      if (res.ok) data = await res.json();
    } catch (err) { data = null; }
    busy = false;

    const old = document.getElementById('dailyBoard');
    if (old) old.remove();

    /* A raw ISO day reads like a database key, so spell it: TUE 25 NOV. */
    const prettyDay = (day) => {
      try {
        const d = new Date(day + 'T00:00:00Z');
        if (isNaN(d.getTime())) return String(day || '');
        return d.toLocaleDateString('en-GB', {weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'}).toUpperCase();
      } catch (err) { return String(day || ''); }
    };
    const trackName = data && trackInfo[data.track] ? trackInfo[data.track].name : '—';
    const kartName = data && KART_LABELS[data.kart] ? KART_LABELS[data.kart] : 'ANY KART';
    const rows = (data && data.board) || [];
    const list = rows.length
      ? rows.slice(0, 10).map((r, i) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;background:${i === 0 ? '#ffd53e18' : '#0e1820'};border:1px solid ${i === 0 ? '#ffd53e55' : '#ffffff14'}">
          <b style="font:800 16px/1 'Barlow Condensed',sans-serif;color:${i === 0 ? '#ffd53e' : '#8fb0b8'};width:20px">${i + 1}</b>
          <span style="flex:1;font:700 13px/1 'DM Sans',sans-serif;color:#eaf3f6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${(r.nick || ('#' + String(r.player || '').slice(0, 6).toUpperCase())).replace(/[<>&]/g, '')}</span>
          <b style="font:800 15px/1 'Barlow Condensed',sans-serif;color:#c5fa4b;letter-spacing:.5px">${fmt(Number(r.time) || 0)}</b>
        </div>`).join('')
      : `<div style="padding:16px;text-align:center;border:1px dashed #ffffff26;border-radius:12px;color:#9fb0c2;font:700 11px/1.5 'DM Sans',sans-serif;letter-spacing:1px">NO VERIFIED RUNS YET TODAY.<br>BE THE FIRST ON THE BOARD.</div>`;

    const wrap = document.createElement('div');
    wrap.id = 'dailyBoard';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:215;background:#05080ce8;backdrop-filter:blur(8px);display:grid;place-items:center;padding:16px';
    wrap.innerHTML = `<div style="width:100%;max-width:420px;background:#0d1620;border:2px solid #c5fa4b55;border-radius:18px;padding:16px;font-family:'DM Sans',sans-serif;color:#eaf3f6">
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px">
        <div style="font:800 10px/1 'Barlow Condensed',sans-serif;letter-spacing:3px;color:#c5fa4b">DAILY BOARD</div>
        <div style="font:700 10px/1 'Barlow Condensed',sans-serif;letter-spacing:1.6px;color:#8fb0b8">${data ? prettyDay(data.day) : 'OFFLINE'}</div>
      </div>
      <div style="margin:8px 0 10px;font:800 22px/1.1 'Barlow Condensed',sans-serif;letter-spacing:.5px;color:#fff">${trackName}</div>
      <div style="display:flex;gap:6px;margin-bottom:12px">
        <span style="font:700 9px/1 'Barlow Condensed',sans-serif;letter-spacing:1.4px;color:#9fb0c2;background:#141f2b;border:1px solid #ffffff1f;border-radius:999px;padding:5px 9px">${data && KART_LABELS[data.kart] ? 'KART · ' : ''}${kartName}</span>
        <span style="font:700 9px/1 'Barlow Condensed',sans-serif;letter-spacing:1.4px;color:#9fb0c2;background:#141f2b;border:1px solid #ffffff1f;border-radius:999px;padding:5px 9px">3 LAPS · VERIFIED</span>
      </div>
      <div style="display:grid;gap:6px;max-height:46vh;overflow:auto">${list}</div>
      <div style="display:flex;gap:8px;margin-top:12px">
        <button id="dailyRefresh" class="primary" style="flex:1;justify-content:center">REFRESH</button>
        <button id="dailyClose" class="secondary" style="flex:1">CLOSE</button>
      </div>
      <div style="margin-top:8px;font:700 8px/1.4 'Barlow Condensed',sans-serif;letter-spacing:1.2px;color:#6f8592;text-align:center">${data ? 'RESETS MIDNIGHT PT · TIMES RE-SIMULATED BEFORE THEY COUNT' : 'COULD NOT REACH THE BOARD — TRY AGAIN'}</div>
    </div>`;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
    const close = document.getElementById('dailyClose'); if (close) close.onclick = () => wrap.remove();
    const refresh = document.getElementById('dailyRefresh'); if (refresh) refresh.onclick = () => { wrap.remove(); open(); };
  }

  const mount = () => {
    const garage = document.querySelector('.garage');
    if (!garage || document.getElementById('dailyBtn')) return;
    const bar = document.getElementById('idBar');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'dailyBtn';
    btn.innerHTML = '<i style="display:inline-block;width:6px;height:6px;border-radius:50%;background:#12201a;margin-right:6px;vertical-align:1px"></i>DAILY BOARD';
    btn.style.cssText = 'pointer-events:auto;background:#c5fa4b;border:0;border-radius:999px;color:#12201a;font:800 11px/1 "Barlow Condensed",sans-serif;letter-spacing:1.4px;padding:9px 14px;box-shadow:0 0 0 2px #c5fa4b44,0 6px 18px #00000090';
    /* Floating chip: the garage has canvases and panels that can sit over a
       flowed button, and a menu shortcut nobody can press is not a shortcut. */
    btn.style.position = 'fixed';
    btn.style.left = '12px';
    btn.style.bottom = '12px';
    btn.style.zIndex = '60';
    btn.style.boxShadow = '0 4px 14px #00000080';
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); open(); });
    const dcard = document.getElementById('dailyCard');
    if (dcard && dcard.parentElement) {
      /* In the flow, right under the Daily Challenge card: nothing can sit under it. */
      btn.style.position = 'relative'; btn.style.left = 'auto'; btn.style.bottom = 'auto';
      btn.style.display = 'block'; btn.style.margin = '8px 2px 0 auto'; btn.style.zIndex = '2';
      dcard.insertAdjacentElement('afterend', btn);
    } else if (bar && bar.parentElement === garage) garage.insertBefore(btn, bar.nextSibling);
    else garage.insertBefore(btn, garage.querySelector('.launch-row'));
  };

  window.__daily = { open };

  /* ---- global lap leaderboard -------------------------------------------
     Top twenty verified laps for the circuit on the stage row, plus your own
     rank when you have a record on it. Records are submitted automatically at
     the end of a race, so this panel only reads. */
  /* Share funnel beacon. Fire-and-forget: a failed count must never stop a
     player from sharing, so nothing here is awaited. */
  function trackShare(kind) {
    try {
      fetch('/api/share/event', {
        method: 'POST', headers: {'content-type': 'application/json'},
        body: JSON.stringify({kind}), keepalive: true
      }).catch(() => {});
    } catch (err) {}
  }

  /* Result cards in two shapes: 1080x1350 for a feed post and 1080x1920 for
     stories. Same drawing, laid out from the height, so the tall one breathes
     rather than stretching. Shared through the native sheet when the browser
     supports it, downloaded otherwise. */
  function loadAvatar() {
    return new Promise((resolve) => {
      try {
        const r = (racers[selected] || {});
        const src = r.card || r.image;
        if (!src) return resolve(null);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      } catch (err) { resolve(null); }
    });
  }

  function drawLapCard(rank, time, trackName, name, rows, W, H, avatar) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#0b1418'); grad.addColorStop(1, '#11262a');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#c5fa4b'; g.lineWidth = 10; g.strokeRect(28, 28, W - 56, H - 56);

    const tall = H > W * 1.5;
    const y = (a, b) => Math.round(tall ? H * a : H * b);

    g.fillStyle = '#c5fa4b';
    g.font = '800 44px "Barlow Condensed", Arial, sans-serif';
    g.fillText('STREET DEALER', 72, y(0.075, 0.095));
    g.fillStyle = '#8aa0ae';
    g.font = '600 28px "Barlow Condensed", Arial, sans-serif';
    g.fillText('LAP LEADERBOARD', 72, y(0.105, 0.13));

    /* The player's own character, so a shared card is recognisably theirs. */
    if (avatar) {
      try {
        const R = tall ? 96 : 84;
        const cx = W - 72 - R, cy = y(0.155, 0.19);
        g.save();
        g.beginPath();
        g.arc(cx, cy, R, 0, Math.PI * 2);
        g.closePath();
        g.clip();
        g.drawImage(avatar, cx - R, cy - R, R * 2, R * 2);
        g.restore();
        g.strokeStyle = '#c5fa4b';
        g.lineWidth = 6;
        g.beginPath();
        g.arc(cx, cy, R, 0, Math.PI * 2);
        g.stroke();
        /* The player's name under their face, with their finishing place beside
           it. Truncation is by code point, so an emoji is never cut in half. */
        const glyphs = Array.from(name);
        const shown = glyphs.length > 12 ? glyphs.slice(0, 11).join('') + '…' : name;
        const fs = tall ? 30 : 26;
        g.font = '700 ' + fs + 'px "DM Sans", Arial, sans-serif';
        g.textAlign = 'left';
        const nameW = Math.min(g.measureText(shown).width, R * 2.4);
        const badgeR = tall ? 20 : 17;
        const total = badgeR * 2 + 10 + nameW;
        let x0 = cx - total / 2;
        const yBase = cy + R + (tall ? 40 : 34);
        /* 1st gold, 2nd silver, 3rd bronze — the same ladder as the HUD place. */
        const badgeFill = rank === 1 ? '#ffd166' : rank === 2 ? '#d7dee6' : rank === 3 ? '#e2a06a' : '#2b3a44';
        g.fillStyle = badgeFill;
        g.beginPath();
        g.arc(x0 + badgeR, yBase - fs * 0.35, badgeR, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#0b1418';
        g.font = '800 ' + Math.round(badgeR * 1.15) + 'px "Barlow Condensed", Arial, sans-serif';
        g.textAlign = 'center';
        g.fillText(String(rank), x0 + badgeR, yBase - fs * 0.35 + badgeR * 0.4);
        g.textAlign = 'left';
        g.fillStyle = '#dfeee4';
        g.font = '700 ' + fs + 'px "DM Sans", Arial, sans-serif';
        g.fillText(shown, x0 + badgeR * 2 + 10, yBase);
        g.textAlign = 'left';
      } catch (err) {}
    }

    g.fillStyle = '#ffffff';
    g.font = '800 92px "Barlow Condensed", Arial, sans-serif';
    g.fillText(Array.from(name).slice(0, 14).join(''), 72, y(0.20, 0.235));

    g.fillStyle = '#ffd166';
    g.font = '700 40px "Barlow Condensed", Arial, sans-serif';
    g.fillText(trackName, 72, y(0.235, 0.28));

    g.fillStyle = '#c5fa4b';
    g.font = '900 200px "Barlow Condensed", Arial, sans-serif';
    g.fillText(Number(time).toFixed(2), 64, y(0.41, 0.46));
    g.fillStyle = '#8aa0ae';
    g.font = '700 46px "Barlow Condensed", Arial, sans-serif';
    g.fillText('BEST LAP (SECONDS)', 72, y(0.45, 0.50));

    g.fillStyle = '#ffffff';
    g.font = '900 150px "Barlow Condensed", Arial, sans-serif';
    g.fillText('#' + rank, 72, y(0.60, 0.65));
    g.fillStyle = '#8aa0ae';
    g.font = '700 40px "Barlow Condensed", Arial, sans-serif';
    g.fillText('GLOBAL RANK', 72, y(0.635, 0.695));

    g.font = '600 34px "DM Sans", Arial, sans-serif';
    (rows || []).slice(0, 3).forEach((r, i) => {
      g.fillStyle = i === 0 ? '#ffd166' : '#9fb0c2';
      g.fillText((i + 1) + '. ' + String(r.nick || 'PLAYER').slice(0, 12) + '   ' + Number(r.time).toFixed(2) + 's',
        72, y(0.76, 0.79) + i * 52);
    });

    g.fillStyle = '#5e7a6b';
    g.font = '600 26px "DM Sans", Arial, sans-serif';
    g.fillText('ce-kart.higgsfield.app', 72, H - 70);
    return c;
  }

  function cardName(trackName, rank, tall) {
    return 'street-dealer-' + trackName.toLowerCase().replace(/[^a-z0-9]+/g, '-')
      + '-rank-' + rank + (tall ? '-story' : '') + '.png';
  }

  window.__lapCard = async (tall) => {
    const data = window.__lapShareData;
    if (!data || !data.mine) return null;
    const trackName = ((trackInfo[data.track] || {}).name || 'CIRCUIT').toUpperCase();
    const name = ((window.__identity && window.__identity.get && window.__identity.get().nick) || 'PLAYER').toUpperCase();
    const avatar = await loadAvatar();
    const canvas = drawLapCard(data.mine.rank, data.mine.time, trackName, name, data.rows, 1080, tall ? 1920 : 1350, avatar);
    return canvas.toDataURL('image/png');
  };
  /* QA: is anything actually drawn inside the avatar circle? Samples a grid of
     pixels and reports colour variance — an empty circle is flat background. */
  window.__lapAvatarCheck = async (tall) => {
    const data = window.__lapShareData;
    const trackName = ((trackInfo[data.track] || {}).name || 'CIRCUIT').toUpperCase();
    const name = ((window.__identity && window.__identity.get && window.__identity.get().nick) || 'PLAYER').toUpperCase();
    const avatar = await loadAvatar();
    const W = 1080, H = tall ? 1920 : 1350;
    const canvas = drawLapCard(data.mine.rank, data.mine.time, trackName, name, data.rows, W, H, avatar);
    const g = canvas.getContext('2d', {willReadFrequently: true});
    const R = tall ? 96 : 84;
    const cx = W - 72 - R, cy = Math.round(tall ? H * 0.155 : H * 0.19);
    const img = g.getImageData(cx - R * 0.6, cy - R * 0.6, R * 1.2, R * 1.2).data;
    let min = 255, max = 0;
    for (let i = 0; i < img.length; i += 4) {
      const v = (img[i] + img[i + 1] + img[i + 2]) / 3;
      if (v < min) min = v; if (v > max) max = v;
    }
    return {loaded: !!avatar, spread: max - min, cx, cy, R};
  };

  async function shareLapCard(tall) {
    const data = window.__lapShareData;
    if (!data || !data.mine) return;
    const trackName = ((trackInfo[data.track] || {}).name || 'CIRCUIT').toUpperCase();
    const name = ((window.__identity && window.__identity.get && window.__identity.get().nick) || 'PLAYER').toUpperCase();
    const W = 1080, H = tall ? 1920 : 1350;
    const avatar = await loadAvatar();
    const canvas = drawLapCard(data.mine.rank, data.mine.time, trackName, name, data.rows, W, H, avatar);
    const file = await new Promise(res => canvas.toBlob(res, 'image/png'));
    const filename = cardName(trackName, data.mine.rank, tall);

    /* Native sheet first: on a phone that is the difference between "saved a
       file" and "posted it". Files are not shareable everywhere, so fall back
       to a download when canShare says no. */
    try {
      if (file && navigator.canShare && navigator.canShare({files: [new File([file], filename, {type: 'image/png'})]})) {
        const shareFile = new File([file], filename, {type: 'image/png'});
        trackShare('share_native_attempt');
        await navigator.share({
          files: [shareFile],
          title: 'Street Dealer — ' + trackName,
          text: 'Rank #' + data.mine.rank + ' on ' + trackName + ' — ' + Number(data.mine.time).toFixed(2) + 's'
        });
        trackShare('share_native_ok');
        return;
      }
    } catch (err) {
      /* AbortError is the player closing the sheet — the funnel needs that
         separately from "the browser cannot share files at all". */
      trackShare(err && err.name === 'AbortError' ? 'share_cancelled' : 'share_native_failed');
      if (err && err.name === 'AbortError') return;
    }

    trackShare('share_fallback_download');
    const a = document.createElement('a');
    a.download = filename;
    a.href = canvas.toDataURL('image/png');
    document.body.appendChild(a); a.click(); a.remove();
  }

  async function openLaps() {
    const old = document.getElementById('lapBoard');
    if (old) old.remove();
    const wrap = document.createElement('div');
    wrap.id = 'lapBoard';
    wrap.style.cssText = 'position:fixed;inset:6% 5% auto 5%;z-index:70;background:#0b1418f2;border:1px solid #2c3a44;border-radius:14px;padding:14px;color:#e7eef2;font:600 12px/1.45 "DM Sans",sans-serif;max-height:82vh;overflow:auto';
    wrap.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'
      + '<b style="letter-spacing:2px;color:#ffd166">LEADERBOARD</b>'
      + '<span id="lapBoardTrack" style="color:#9fe3c8;font-size:11px"></span></div>'
      + '<div id="lapBoardBody" style="color:#9fb0c2">LOADING…</div>'
      + '<div style="display:flex;gap:8px;margin-top:10px">'
      + '<button id="lapShare" class="primary" style="flex:1;justify-content:center">SHARE 9:16</button>'
      + '<button id="lapSave" class="secondary" style="flex:1;justify-content:center">SAVE 4:5</button>'
      + '<button id="lapRefresh" class="primary" style="flex:1;justify-content:center">REFRESH</button>'
      + '<button id="lapClose" class="secondary" style="flex:1">CLOSE</button></div>';
    document.body.appendChild(wrap);
    document.getElementById('lapClose').onclick = () => wrap.remove();
    document.getElementById('lapShare').onclick = () => { trackShare('share_tapped'); shareLapCard(true); };
    document.getElementById('lapSave').onclick = () => { trackShare('share_tapped'); shareLapCard(false); };

    document.getElementById('lapRefresh').onclick = () => { wrap.remove(); openLaps(); };

    const trackName = (trackInfo[trackIndex] || {}).name || 'CIRCUIT';
    document.getElementById('lapBoardTrack').textContent = trackName.toUpperCase();
    const body = document.getElementById('lapBoardBody');
    try {
      const token = window.__identity && window.__identity.code ? window.__identity.code() : '';
      const res = await fetch('/api/laps/board?track=' + trackIndex + (token ? '&token=' + encodeURIComponent(token) : ''), {cache: 'no-store'});
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const out = await res.json();
      const rows = out.board || [];
      const mine = out.me;
      window.__lapShareData = {track: out.track, rows, mine};
      /* No record on this circuit means no card to share: make that visible
         rather than leaving a button that silently does nothing. */
      const shareBtn = document.getElementById('lapShare');
      const saveBtn = document.getElementById('lapSave');
      for (const b of [shareBtn, saveBtn]) {
        if (!b) continue;
        b.disabled = !mine;
        b.style.opacity = mine ? '1' : '.38';
        b.style.pointerEvents = mine ? 'auto' : 'none';
        b.title = mine ? '' : 'Finish a race on this circuit first';
      }
      /* Once per panel open, not once per button. */
      if (!mine) trackShare('share_disabled_shown');
      body.innerHTML = (mine
        ? '<div style="margin-bottom:8px;color:#c5fa4b">YOUR BEST · ' + mine.time.toFixed(2) + 's · RANK ' + mine.rank + '</div>'
        : '<div style="margin-bottom:8px;color:#8aa0ae">NO RECORD YET — FINISH A RACE ON THIS CIRCUIT</div>')
        + (rows.length
          ? rows.map((r, i) => '<div style="display:flex;justify-content:space-between;padding:3px 0;border-top:1px solid #ffffff14">'
              + '<span>' + String(i + 1).padStart(2, '0') + ' · ' + (r.nick || 'PLAYER') + '</span>'
              + '<b>' + Number(r.time).toFixed(2) + 's</b></div>').join('')
          : '<div>NO TIMES YET</div>');
    } catch (err) {
      body.textContent = 'LEADERBOARD UNAVAILABLE (' + err.message + ')';
    }
  }
  window.__laps = { open: openLaps };

  const mountLaps = () => {
    if (!document.querySelector('.garage') || document.getElementById('lapBtn')) return;
    const host = document.querySelector('.launch-row') || document.querySelector('.garage');
    if (!host) return;
    const btn = document.createElement('button');
    btn.id = 'lapBtn';
    btn.type = 'button';
    btn.className = 'career-launch';
    btn.style.cssText = 'margin-top:6px';
    btn.innerHTML = '<span>CIRCUIT TIMES</span>';
    btn.onclick = openLaps;
    host.appendChild(btn);
  };
  document.addEventListener('click', () => setTimeout(mountLaps, 60));
  setTimeout(mountLaps, 800);
  addEventListener('load', () => setTimeout(mount, 600));
  if (document.readyState === 'complete') setTimeout(mount, 600);
})();

/* ---------------------------------------------------------- load skeletons
   Cards start as shimmer blocks and clear the moment their bitmap arrives.
   The turntable canvas does the same until the first frame is drawn. */
(function skeletons() {
  const DECORATED = 'data-skel';
  function decorate() {
    document.querySelectorAll('#drivers img, #karts img').forEach(img => {
      if (img.getAttribute(DECORATED)) return;
      img.setAttribute(DECORATED, '1');
      if (!img.complete || !img.naturalWidth) {
        img.classList.add('skel');
        const clear = () => img.classList.remove('skel');
        img.addEventListener('load', clear, { once: true });
        img.addEventListener('error', clear, { once: true });
      }
    });
    /* Deliberately no scrollIntoView here. Re-centring the active card on a
       600 ms timer is what snapped the row back to the first character while
       the player was swiping it. */
  }
  let ticks = 0;
  const timer = setInterval(() => {
    decorate();
    if (document.getElementById('driverCanvas')) {
      const c = document.getElementById('driverCanvas');
      if (!c.classList.contains('painted') && window.__game && window.__game.getDriverView) {
        const dv = window.__game.getDriverView();
        if (dv && dv.current) c.classList.add('painted');
      }
    }
    if (++ticks > 20) clearInterval(timer);
  }, 600);
  addEventListener('load', () => { decorate(); setTimeout(decorate, 400); });
})();

function paintDriverBio() {
  const host = $('driverViewName');
  if (!host || !host.parentElement) return;
  let line = document.getElementById('driverBio');
  if (!line) {
    line = document.createElement('div');
    line.id = 'driverBio';
    line.style.cssText = 'font:700 8px/1.4 "Barlow Condensed",sans-serif;letter-spacing:1.2px;color:#8fb0b8;margin-top:2px;text-align:center';
    host.parentElement.appendChild(line);
  }
  const r = racers[selected] || {};
  const st = r.stats;
  line.textContent = r.bio ? r.bio + (st ? `  ·  PACE ${st.pace}  CORNER ${st.cornering}  BOOST ${st.boost}  WEIGHT ${st.weight}` : '') : '';
}
try { paintDriverBio(); } catch (err) {}
addEventListener('load', () => setTimeout(() => { try { paintDriverBio(); } catch (err) {} }, 800));

/* Difficulty switch: easy, normal, hard. It moves the whole rival curve, not
   just the top speed, so a hard race stays hard on the last circuit too. */
(function difficultyToggle() {
  const names = ['EASY', 'NORMAL', 'HARD'];
  const mount = () => {
    const garage = document.querySelector('.garage');
    if (!garage || document.getElementById('diffBar')) return;
    const wrap = document.createElement('div');
    wrap.id = 'diffBar';
    wrap.style.cssText = 'display:flex;gap:6px;align-items:center;margin:6px 0 2px;font:700 9px/1 "Barlow Condensed",sans-serif;letter-spacing:1.4px;color:#9fb0c2';
    wrap.innerHTML = names.map((n, i) => `<button type="button" data-diff="${i}" style="pointer-events:auto;background:${i === difficultySel ? '#c5fa4b' : '#0e1820cc'};border:1px solid ${i === difficultySel ? '#c5fa4b' : '#ffffff26'};border-radius:999px;color:${i === difficultySel ? '#12201a' : '#dfe9ee'};font:800 9px/1 "Barlow Condensed",sans-serif;letter-spacing:1.4px;padding:5px 9px">${n}</button>`).join('');
    garage.insertBefore(wrap, garage.querySelector('.launch-row'));
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-diff]');
      if (!b) return;
      difficultySel = Number(b.dataset.diff);
      try { storage.set('sd-diff', String(difficultySel)); } catch (err) {}
      action({ type: 'select', track: trackIndex, driver: selected, kart: kartPick, tune: kartTune(kartPick), difficulty: difficultySel });
      beep(660, .06, 'square', .03);
      wrap.remove();
      mount();
    });
  };
  addEventListener('load', () => setTimeout(mount, 900));
})();

/* Drag to inspect: the garage previews already spin on their own, but a player
   should be able to grab the turntable and turn a machine to any angle. The
   drag adds to the same angle the idle spin uses, so it never fights it. */
(function dragRotatePreview() {
  let attached = false;
  const attach = () => {
    const c = document.getElementById('driverCanvas');
    if (!c || attached) return;
    attached = true;
    c.style.touchAction = 'none';
    c.style.cursor = 'grab';
    let down = false, lastX = 0;
    const start = (e) => { down = true; lastX = e.clientX; c.style.cursor = 'grabbing'; try { c.setPointerCapture(e.pointerId); } catch (err) {} };
    const move = (e) => {
      if (!down) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      try { dvAngle += dx * 0.012; } catch (err) {}
    };
    const end = () => { down = false; c.style.cursor = 'grab'; };
    c.addEventListener('pointerdown', start);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', end);
  };
  addEventListener('load', () => setTimeout(attach, 700));
  const t = setInterval(() => { attach(); if (attached) clearInterval(t); }, 600);
})();


/* ------------------------------------------------- unlocking, announced
   An unlock nobody notices is not an unlock. Every time the career saves, the
   set of open drivers, karts and circuits is compared with the set from last
   time; anything newly open gets a banner. The first run records a silent
   baseline so a fresh player is not told everything is already theirs. */
let sdUnlockBusy = false;
function sdCount(kind) {
  if (kind === 'c') { try { return CAREER.length; } catch (e) { return 0; } }
  const n = document.querySelectorAll(kind === 'd' ? '[data-driver]' : '[data-kart]').length;
  if (n) return n;
  try { return kind === 'd' ? racers.length : karts.length; } catch (e) { return 0; }
}
function sdOpen(kind, i) {
  try {
    if (kind === 'd') return driverUnlocked(i);
    if (kind === 'k') return kartUnlocked(i);
    return circuitUnlocked(i);
  } catch (e) { return false; }
}
function sdLabel(kind, i) {
  const el = document.querySelector((kind === 'd' ? '[data-driver="' : '[data-kart="') + i + '"] .name');
  if (el && el.textContent.trim()) return el.textContent.trim().toUpperCase();
  if (kind === 'c') {
    try {
      const c = CAREER[i];
      const t = c && (c.name || c.title || c.label);
      if (t) return String(t).toUpperCase();
    } catch (e) {}
    return 'CIRCUIT ' + (i + 1);
  }
  return (kind === 'd' ? 'DRIVER ' : 'KART ') + (i + 1);
}
function sdOpenList() {
  const out = [];
  ['d', 'k', 'c'].forEach(kind => {
    const n = sdCount(kind);
    for (let i = 0; i < n; i++) if (sdOpen(kind, i)) out.push(kind + i);
  });
  return out;
}
function sdBanner(kind, i) {
  let host = document.getElementById('sd-unlocks');
  if (!host) {
    host = document.createElement('div');
    host.id = 'sd-unlocks';
    host.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none';
    document.body.appendChild(host);
  }
  const what = kind === 'd' ? 'DRIVER' : kind === 'k' ? 'KART' : 'CIRCUIT';
  const el = document.createElement('div');
  el.textContent = what + ' UNLOCKED · ' + sdLabel(kind, i);
  el.style.cssText = 'font:800 12px/1 "Barlow Condensed",Impact,sans-serif;letter-spacing:1.6px;color:#0b1218;background:#c5fa4b;border-radius:8px;padding:10px 14px;box-shadow:0 8px 24px #0008;opacity:0;transform:translateY(-6px);transition:opacity .22s,transform .22s';
  host.appendChild(el);
  requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = 'none'; });
  setTimeout(() => {
    el.style.opacity = '0'; el.style.transform = 'translateY(-6px)';
    setTimeout(() => el.remove(), 260);
  }, 3600);
}
function notifyUnlocks() {
  if (sdUnlockBusy) return;
  sdUnlockBusy = true;
  try {
    const now = sdOpenList();
    if (!Array.isArray(career.unlockSeen)) {
      career.unlockSeen = now;                       /* silent baseline */
      try { storage.set(CAREER_KEY, JSON.stringify(career)); } catch (e) {}
      return;
    }
    const seen = new Set(career.unlockSeen);
    const fresh = now.filter(t => !seen.has(t));
    career.unlockSeen = now;
    try { storage.set(CAREER_KEY, JSON.stringify(career)); } catch (e) {}
    fresh.forEach((t, n) => setTimeout(() => sdBanner(t[0], Number(t.slice(1))), n * 450));
  } finally {
    sdUnlockBusy = false;
  }
}

/* ---------------------------------------------------------- 3D watchdog
   A black screen with a live HUD means one thing: the WebGL context never came
   up, or it was lost and never restored. That is what an iPhone does when the
   tab is backgrounded mid-race, and there was no handler for it, so the race
   carried on rendering into nothing. Say what happened, and recover where the
   browser allows it. */
(function webglWatchdog() {
  const note = (text, tone) => {
    let el = document.getElementById('gfxNote');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gfxNote';
      el.style.cssText = 'position:fixed;inset:auto 0 22% 0;margin:0 auto;max-width:340px;z-index:9500;text-align:center;padding:14px 16px;border-radius:14px;background:#0b1620f2;border:1px solid #ffd16666;color:#eaf3f6;font:700 12px/1.5 "DM Sans",system-ui,sans-serif;letter-spacing:.3px;box-shadow:0 12px 32px #000a';
      document.body.appendChild(el);
    }
    el.innerHTML = text;
    el.dataset.tone = tone || 'warn';
    el.style.display = 'block';
    return el;
  };
  const hide = () => { const el = document.getElementById('gfxNote'); if (el) el.style.display = 'none'; };

  /* Context loss: stop the default panic, tell the player, then try to rebuild. */
  /* Only the race canvas matters here: the garage turntable is parked on
     purpose during races. A lost context is restored in place (three.js
     re-uploads everything); the page reloads only if the browser has not
     handed the context back after a generous grace period. */
  let reloadTimer = 0;
  document.addEventListener('webglcontextlost', (e) => {
    if (!e.target || e.target.id !== 'world') return;
    e.preventDefault();
    note('THE TRACK LOST ITS GRAPHICS.<br><small style="color:#9fb3bd">Rebuilding — this takes a second.</small>');
    try { if (!online?.active && state.phase === 'racing') pause(); } catch (err) {}
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
      try { if (renderer && !renderer.getContext().isContextLost()) { hide(); return; } } catch (err) {}
      location.reload();
    }, 9000);
  }, true);
  document.addEventListener('webglcontextrestored', (e) => {
    if (!e.target || e.target.id !== 'world') return;
    clearTimeout(reloadTimer);
    /* Render-target contents (sky reflections) do not survive a loss. */
    try { p3SetEnvironment(TRACKS[trackIndex]); } catch (err) {}
    try { setKartEnvironment(kartEnvMap()); } catch (err) {}
    hide();
  }, true);

  /* Never leave a player racing into a void: if no live context exists shortly
     after a race starts, stop the run and explain. */
  const check = () => {
    try {
      const m = window.__game && window.__game.getMetrics ? window.__game.getMetrics() : null;
      const phase = window.__game && window.__game.state ? window.__game.state.phase : null;
      const racing = phase === 'racing' || phase === 'countdown' || phase === 'ready';
      if (m && !m.webgl && racing) {
        note('3D COULD NOT START ON THIS DEVICE.<br><small style="color:#9fb3bd">Close other tabs, then reload. On iPhone, Low Power Mode and Private Browsing can block it.</small>');
        try { if (window.__game.pause) window.__game.pause(); } catch (err) {}
        window.__gameDeadGfx = true;
      }
    } catch (err) {}
  };
  addEventListener('load', () => setTimeout(check, 2500));
  setInterval(check, 5000);
})();


/* ------------------------------------------------------- red object audit
   Temporary tool: list every reddish mesh near the player so a stray wall can
   be identified by its own numbers instead of guesswork. */
window.__auditRed = (radius) => {
  try {
    if (!scene || !karts[0]) return {error: 'no scene'};
    const kp = karts[0].position, out = [];
    scene.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const c = m && m.color;
      if (!c) return;
      if (!(c.r > .40 && c.r > c.g * 1.5 && c.r > c.b * 1.5)) return;
      const d = Math.hypot(o.position.x - kp.x, o.position.z - kp.z);
      if (d > (radius || 45)) return;
      out.push({hex: '#' + c.getHexString(), d: +d.toFixed(1),
        pos: [+o.position.x.toFixed(1), +o.position.y.toFixed(1), +o.position.z.toFixed(1)],
        scl: [+o.scale.x.toFixed(1), +o.scale.y.toFixed(1), +o.scale.z.toFixed(1)],
        rot: +o.rotation.y.toFixed(2), name: o.name || ''});
    });
    out.sort((a, b) => a.d - b.d);
    return {count: out.length, kart: [+kp.x.toFixed(1), +kp.z.toFixed(1)], items: out.slice(0, 14)};
  } catch (err) { return {error: String(err && err.message)}; }
};

/* ------------------------------------------------------ minimap name tips
   With the overhead nameplates gone from your own kart, the minimap is the way
   to read who is where. Hovering a dot (or tapping one on a phone) names it:
   driver and number, so a coloured blob becomes a person. */
(function minimapTips() {
  const canvas = $('minimap');
  if (!canvas) return;
  const tip = document.createElement('div');
  tip.id = 'mapTip';
  tip.style.cssText = 'position:fixed;z-index:9400;display:none;pointer-events:none;padding:5px 8px;border-radius:7px;background:#0b1620f2;border:1px solid #c5fa4b88;color:#eaf3f6;font:800 10px/1.2 "Barlow Condensed",system-ui,sans-serif;letter-spacing:1px;box-shadow:0 6px 18px #000a;white-space:nowrap';
  document.body.appendChild(tip);

  const dotAt = (e) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const sx = canvas.width / r.width, sy = canvas.height / r.height;
    const px = (e.clientX - r.left) * sx, py = (e.clientY - r.top) * sy;
    const near = [];
    try {
      const me = [mapPt(state.distance), racers[selected].name, driverSpec(selected).number, true];
      near.push(me);
      for (let i = 0; i < state.rivals.length; i++) {
        const spec = rivalSpec(i);
        near.push([mapPt(state.rivals[i]), spec.name, spec.number, false]);
      }
    } catch (err) { return null; }
    let best = null, bestD = 9 * sx;
    for (const item of near) {
      const d = Math.hypot(px - item[0][0], py - item[0][1]);
      if (d < bestD) { bestD = d; best = item; }
    }
    return best;
  };

  const show = (item, e) => {
    if (!item) { tip.style.display = 'none'; return; }
    tip.textContent = item[1].toUpperCase() + ' · #' + item[2] + (item[3] ? ' · YOU' : '');
    tip.style.display = 'block';
    const x = Math.min(innerWidth - 8, Math.max(8, e.clientX));
    const y = Math.max(8, e.clientY - 34);
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
    tip.style.transform = 'translateX(-50%)';
  };
  const hide = () => { tip.style.display = 'none'; };

  canvas.addEventListener('pointermove', (e) => show(dotAt(e), e));
  canvas.addEventListener('pointerdown', (e) => show(dotAt(e), e));
  canvas.addEventListener('pointerleave', hide);
  canvas.addEventListener('pointercancel', hide);
  addEventListener('scroll', hide, {passive: true});
})();


/* Seat audit: renders each driver into a given kart off-screen and reports how
   the driver sits relative to the cockpit. Used to check that every driver is
   consistent before shipping a seat change. */
window.__seatAudit = (modelIndex) => {
  try {
    const out = [];
    const names = racers.map(r => r.name);
    for (let i = 0; i < names.length; i++) {
      const rig = turntableRig(modelIndex, i);
      if (!rig.children.length) continue;
      let kartBox = new THREE.Box3(), drvBox = new THREE.Box3(), kart = false, drv = false;
      rig.traverse(o => {
        if (o.userData && o.userData.isKart) { kartBox.expandByObject(o); kart = true; }
        if (o.userData && o.userData.isDriver) { drvBox.expandByObject(o); drv = true; }
      });
      if (!kart || !drv) continue;
      const kartH = kartBox.max.y - kartBox.min.y;
      const drvObj = (() => { let o = null; rig.traverse(c => { if (!o && c.userData && c.userData.isDriver) o = c; }); return o; })();
      let handGap = null, handLift = null;
      const kh = kartBox.max.y - kartBox.min.y, kl = kartBox.max.z - kartBox.min.z;
      const rimY = kartBox.min.y + kh * 0.26, rimZ = kartBox.min.z + kl * 0.62;
      if (drv) {
        /* Same proxy the seating rule uses: hands at 56% of height on the front
           face. Measuring every driver the same way is the point — the old
           audit could only read the three drivers that had grip points. */
        const fh = drvBox.max.y - drvBox.min.y, fd = drvBox.max.z - drvBox.min.z;
        const handY = drvBox.min.y + fh * 0.43;
        const handZ = drvBox.min.z + fd * 0.88;
        handGap = +(rimZ - handZ).toFixed(3);
        handLift = +(handY - rimY).toFixed(3);
      }
      out.push({
        name: names[i],
        headAboveRim: +((drvBox.max.y - kartBox.max.y) / kartH).toFixed(3),
        shoulderRatio: +((drvBox.max.y - drvBox.min.y) / kartH).toFixed(3),
        feetBelowFloor: +(drvBox.min.y - kartBox.min.y).toFixed(3),
        seatDepth: +((drvBox.min.z - kartBox.min.z) / Math.max(.001, kartBox.max.z - kartBox.min.z)).toFixed(3),
        handGap, handLift
      });
    }
    return {model: modelIndex, drivers: out};
  } catch (err) { return {error: String(err && err.message)}; }
};

/* --------------------------------------------------------- finish safety net
   A race that ends must always hand control back. Two new circuits froze on the
   results path, and a frozen screen with no error shown is worse than a plain
   fallback: this catches anything thrown after the flag drops and returns to the
   garage, printing the reason so it can be fixed properly. */
(function finishSafetyNet() {
  const recover = (reason) => {
    try {
      if (!window.__game) return;
      const st = window.__game.state || null;
      if (st && st.phase === 'finished') {
        const load = document.getElementById('loading');
        if (load) load.hidden = true;
        try { message('RESULTS ERROR · BACK TO GARAGE'); } catch (err) {}
        try { document.getElementById('menu') && (document.getElementById('menu').hidden = false); } catch (err) {}
        console.error('[street-dealer] finish path failed:', reason);
      }
    } catch (err) {}
  };
  window.addEventListener('error', (e) => recover(e && (e.message || e.error)));
  window.addEventListener('unhandledrejection', (e) => recover(e && e.reason));
})();


/* Where is the player's kart on screen? Projects its world position through the
   camera and reports a 0..1 fraction, so an off-centre vehicle can be measured
   instead of judged by eye. */
window.__kartScreen = () => {
  try {
    const k = karts[0];
    if (!k || !camera) return null;
    const v = new THREE.Vector3();
    k.getWorldPosition(v);
    const p = v.clone().project(camera);
    const box = new THREE.Box3().setFromObject(k);
    const c = new THREE.Vector3(); box.getCenter(c); c.project(camera);
    return {
      kartX: +(((p.x + 1) / 2).toFixed(3)),
      bodyX: +(((c.x + 1) / 2).toFixed(3)),
      kartY: +(((p.y + 1) / 2).toFixed(3)),
      camX: +camera.position.x.toFixed(2),
      kartPos: [+k.position.x.toFixed(2), +k.position.z.toFixed(2)],
      driverX: (function () {
        var d = null;
        k.traverse(function (o) { if (!d && o.userData && o.userData.isDriver) d = o; });
        if (!d) return null;
        var v2 = new THREE.Vector3(); d.getWorldPosition(v2);
        var p2 = v2.clone().project(camera);
        return +(((p2.x + 1) / 2).toFixed(3));
      })(),
      driverOff: RACE_DRIVER_OFF[11] || null
    };
  } catch (e) { return {error: String(e && e.message)}; }
};


/* Pin the two corner readouts to the bottom edge inline. The stylesheet rules
   were out-specified by the HUD's own media queries, so the panels kept their
   old height on a phone. Inline styles win that fight. */
(function pinHudCorners() {
  const apply = () => {
    const z = (el, bottom) => { if (el) { el.style.setProperty('bottom', bottom, 'important'); el.style.setProperty('top', 'auto', 'important'); } };
    /* Pin the panels themselves, fixed to the viewport edge. Their parent is a
       static wrapper, so setting bottom on it did nothing — the panels have to
       carry the positioning. */
    const pin = (el, side, value) => {
      if (!el) return;
      el.style.setProperty('position', 'fixed', 'important');
      const badge=document.getElementById('hf-watermark');
      const clearance=badge ? Math.ceil(innerHeight-badge.getBoundingClientRect().top)+10 : 2;
      const lift=side==='right' || innerWidth<355;
      el.style.setProperty('bottom',lift?'max('+clearance+'px, env(safe-area-inset-bottom, 0px))':'max(2px, env(safe-area-inset-bottom, 0px))','important');
      el.style.setProperty('top', 'auto', 'important');
      el.style.setProperty(side, value, 'important');
    };
    /* The race HUD uses hx- prefixed classes; the older names I targeted did not
       exist, which is why none of the previous HUD edits did anything. */
    /* FIRE clearance: the pod that shares the fire button's corner slides inboard
       by the button's footprint (86px * size * the .88 HUD scale + margins), so the
       two never overlap at any size, side or orientation. */
    /* No FIRE button (default since 20261211d): both pods stay in their normal corners. */
    const fl = ctl.fireSide === 'left', gap = ctl.showFire ? (28 + 76 * (Number(ctl.fireScale) || 1)) + 'px' : '10px';
    pin(document.querySelector('.hx-score'), 'left', fl ? gap : '10px');
    pin(document.querySelector('.hx-speed'), 'right', fl ? '10px' : gap);
    /* Round 4g2: this inline hide (re-applied every 4 s) beat every stylesheet, so the mobile fire
       button never showed. Desktop stays hidden; touch gets the 92px button. */
    const fire = document.querySelector('.hx-fire');
    if (fire) { if (matchMedia('(pointer:coarse)').matches) fire.style.removeProperty('display'); else fire.style.setProperty('display', 'none', 'important'); }
  };
  addEventListener('load', () => { apply(); setTimeout(apply, 900); setTimeout(apply, 2500); });
  setInterval(apply, 4000);
  addEventListener('resize',apply);
  window.visualViewport?.addEventListener('resize',apply);
  apply();
  window.__pinHud = apply;
})();


/* Which way is "back"? Report the driver's WORLD offset from the kart,
   decomposed along the kart's own forward and right axes. Positive depth means
   he sits forward of the kart's origin; negative means behind it. */
window.__seatBasis = () => {
  try {
    const k = karts[0];
    if (!k) return null;
    let d = null;
    k.traverse(o => { if (!d && o.userData && o.userData.isDriver) d = o; });
    if (!d) return {error: 'no driver'};
    const kw = new THREE.Vector3(); k.getWorldPosition(kw);
    const dw = new THREE.Vector3(); d.getWorldPosition(dw);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(k.getWorldQuaternion(new THREE.Quaternion()));
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(k.getWorldQuaternion(new THREE.Quaternion()));
    const rel = dw.clone().sub(kw);
    return {
      depth: +rel.dot(fwd).toFixed(3),      // + = forward of kart origin
      lateral: +rel.dot(right).toFixed(3),  // + = right of kart origin
      localPos: [+d.position.x.toFixed(3), +d.position.y.toFixed(3), +d.position.z.toFixed(3)],
      offset: RACE_DRIVER_OFF[11] || null
    };
  } catch (e) { return {error: String(e && e.message)}; }
};


/* Swap in the front three-quarter render while a kart is hovered or chosen. */
(function frontCardSwap() {
  const grid = $('karts');
  if (!grid) return;
  const front = (btn) => {
    if (!btn || !btn.dataset || !btn.dataset.front) return;
    btn.dataset.rear = btn.dataset.rear || btn.style.getPropertyValue('--art');
    btn.style.setProperty('--art', `url('${btn.dataset.front}')`);
  };
  const rear = (btn) => {
    if (!btn || !btn.dataset || !btn.dataset.rear || btn.classList.contains('active')) return;
    btn.style.setProperty('--art', btn.dataset.rear);
  };
  grid.addEventListener('pointerover', (e) => front(e.target.closest('[data-kart]')));
  grid.addEventListener('pointerout', (e) => rear(e.target.closest('[data-kart]')));
  grid.addEventListener('click', (e) => front(e.target.closest('[data-kart]')));
  grid.addEventListener('focusin', (e) => front(e.target.closest('[data-kart]')));
})();


/* QA: build the GRID rig for a kart without starting a race, so garage and grid
   can be compared with the same numbers. This is how mismatches get found
   instead of guessed at. */
window.__probeRace = (i) => {
  try {
    const k = makeKart(driverSpec(Number(i)), true, Number(i), Number(i));
    k.updateMatrixWorld(true);
    const box = (root) => {
      const b = {minY: 1e9, maxY: -1e9};
      root.traverse(o => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
        const p = o.geometry.attributes.position, e = o.matrixWorld.elements;
        for (let n = 0; n < p.count; n += 13) {
          const x = p.getX(n), y = p.getY(n), z = p.getZ(n);
          const wy = e[1]*x + e[5]*y + e[9]*z + e[13];
          if (wy < b.minY) b.minY = wy; if (wy > b.maxY) b.maxY = wy;
        }
      });
      return b;
    };
    let body = null, drv = null;
    k.children.forEach(c => { if (!body && !(c.userData && c.userData.isDriver)) body = c; });
    k.traverse(o => { if (!drv && o.userData && o.userData.isDriver) drv = o; });
    if (!body || !drv) return {err: 'missing nodes'};
    const kb = box(body), db = box(drv);
    const out = {
      kartH: +(kb.maxY - kb.minY).toFixed(2), drvH: +(db.maxY - db.minY).toFixed(2),
      head: +(db.maxY - kb.maxY).toFixed(2), feet: +(db.minY - kb.minY).toFixed(2),
      bodyScaleX: +body.scale.x.toFixed(3), drvScaleX: +drv.scale.x.toFixed(3),
      local: drv.position.toArray().map(n => +n.toFixed(2))
    };
    try { scene.remove(k); } catch (e) {}
    return out;
  } catch (e) { return {err: String(e && e.message)}; }
};


/* QA: measure the player's driver against their kart DURING a race, so the grid
   can be compared with the garage in the same numbers. */
window.__raceSeat = () => {
  try {
    const k = (typeof karts !== 'undefined' && karts && karts[0]) || null;
    if (!k) return {err: 'no kart'};
    k.updateMatrixWorld(true);
    const box = (root) => {
      const b = {minY: 1e9, maxY: -1e9};
      root.traverse(o => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
        const p = o.geometry.attributes.position, e = o.matrixWorld.elements;
        for (let n = 0; n < p.count; n += 13) {
          const x = p.getX(n), y = p.getY(n), z = p.getZ(n);
          const wy = e[1]*x + e[5]*y + e[9]*z + e[13];
          if (wy < b.minY) b.minY = wy; if (wy > b.maxY) b.maxY = wy;
        }
      });
      return b;
    };
    let body = null, drv = null;
    k.children.forEach(c => { if (!body && !(c.userData && c.userData.isDriver)) body = c; });
    k.traverse(o => { if (!drv && o.userData && o.userData.isDriver) drv = o; });
    if (!body || !drv) return {err: 'missing nodes'};
    const kb = box(body), db = box(drv);
    return {kartH: +(kb.maxY - kb.minY).toFixed(2), head: +(db.maxY - kb.maxY).toFixed(2),
            feet: +(db.minY - kb.minY).toFixed(2), local: drv.position.toArray().map(n => +n.toFixed(2)),
            driverScale: +drv.scale.x.toFixed(3), visible: drv.visible};
  } catch (e) { return {err: String(e && e.message)}; }
};


/* ?seatdebug=1 puts the race seating on screen: which kart is being driven, the
   row the build holds for it, and where the driver actually ended up. One
   screenshot then answers what several rebuilds could not. */
if (/[?&]seatdebug=1/.test(location.search)) {
  const box = document.createElement('div');
  box.id = 'seatDebug';
  box.style.cssText = 'position:fixed;left:6px;top:120px;z-index:99;font:600 10px/1.4 ui-monospace,monospace;color:#ffd166;background:#000c;padding:5px 7px;border-radius:6px;max-width:60vw;word-break:break-all';
  document.body.appendChild(box);
  setInterval(() => {
    try {
      const k = (typeof karts !== 'undefined' && karts && karts[0]) || null;
      if (!k) { box.textContent = 'no kart'; return; }
      const model = k.userData && k.userData.model !== undefined ? k.userData.model : '?';
      const row = SEAT_FIT[fitKey(selected, model)] || SEAT_FIT[String(model)] || null;
      const seat = typeof window.__raceSeat === 'function' ? window.__raceSeat() : null;
      box.textContent = 'model ' + model + ' drv ' + selected
        + ' grip ' + (DRIVER_GRIP[selected] ? 'yes' : 'NO')
        + ' row ' + (row ? JSON.stringify(row) : 'none')
        + ' seal ' + (seat && seat.local ? JSON.stringify(seat.local) : '?')
        + ' scale ' + (seat ? seat.driverScale : '?')
        + ' head ' + (seat ? seat.head : '?') + ' feet ' + (seat ? seat.feet : '?');
    } catch (err) { box.textContent = 'err ' + err.message; }
  }, 500);
}


/* QA: draw-call and instance totals for the live frame, used by the prop-pass
   budget audit. Reads the renderer's own counters, so it measures what the GPU
   is actually asked to draw rather than what the code believes it built. */
window.__renderStats = () => {
  try {
    const info = renderer && renderer.info ? renderer.info.render : null;
    let instancedMeshes = 0, instances = 0, instancedTris = 0;
    scene.traverse(o => {
      if (!o.isInstancedMesh) return;
      instancedMeshes++;
      instances += o.count;
      const g = o.geometry;
      const per = g && g.index ? g.index.count / 3 : (g && g.attributes && g.attributes.position ? g.attributes.position.count / 3 : 0);
      instancedTris += per * o.count;
    });
    return {
      calls: info ? info.calls : null,
      triangles: info ? info.triangles : null,
      instancedMeshes, instances, instancedTris: Math.round(instancedTris),
      pixelRatio: renderer ? +renderer.getPixelRatio().toFixed(2) : null
    };
  } catch (e) { return {err: String(e && e.message)}; }
};


/* QA: what the career math actually sees, for checking the completion screen. */
window.__careerState = () => ({
  base: careerBase(), gold: careerGoldCount(), total: careerTotal(), ceiling: CAREER_CEILING,
  shift: career.shift || 0,
  sample: [0, 14].map(i => ({i, row: career.stars[i] || null, gold: careerGold(i)}))
});


/* ------------------------------------------------------- round 4 HUD + FX
   Incoming-throw warning (with sound), item icons over rivals, shockwave ring and
   debris on explosions, first-time weapon tips (localStorage), mobile THROW/DROP
   toggle + bigger fire button, cooldown ring on the item slot. Presentation only:
   nothing here changes the rules state, so lap replays are unaffected. */
const _r4tmp = new THREE.Vector3();
const R4 = {el: null, warn: null, icons: [], tip: null, tipUntil: 0, cd: null, cdMax: 1, prevCd: 0, threats: 0, lastItem: null, rings: [], debris: [], drop: null, v: null};
const R4_TIPS = {
  canister: 'Lob it ahead at the kart in front.', shell: 'Homes along the road and stuns the first kart it hits.',
  banana: 'Best dropped behind you: chasers spin out.', nitro: 'Instant speed burst.', shield: 'Blocks the next hit, including dynamite.',
  oil: 'Always drops behind: karts slide off line.', star: 'Overdrive: invincible and faster for a few seconds.', barry: 'Big hit on the race leader.',
  homing: 'Locks on to the kart ahead.', shock: 'Stuns every rival near you.', smoke: 'Smoke screen and a short boost.',
  dynamite: 'Throw it ahead: it blows on the first kart it touches. Drop it behind for chasers.'
};
function r4Seen() { try { return JSON.parse(localStorage.getItem('sd_tips_seen_v1') || '[]'); } catch (e) { return []; } }
function r4Setup() {
  if (R4.el) return;
  const css = document.createElement('style');
  css.textContent = `
#r4{position:fixed;inset:0;pointer-events:none;z-index:40}
#r4 .r4-ico{position:absolute;transform:translate(-50%,-100%);min-width:52px;height:52px;padding:0 6px;border-radius:15px;background:rgba(8,10,18,.92);border:3px solid var(--c);color:var(--c);font:900 32px/46px system-ui,sans-serif;text-align:center;box-shadow:0 0 16px var(--c),0 3px 10px #000a;display:none}
@media (max-width:520px){#r4 .r4-ico{min-width:40px;height:40px;font-size:25px;line-height:34px}}
#r4 .r4-ico:after{content:'';position:absolute;left:50%;bottom:-7px;margin-left:-5px;border:5px solid transparent;border-top-color:var(--c)}
#r4 .r4-warn{position:absolute;left:50%;top:104px;transform:translateX(-50%);padding:3px 8px;border-radius:999px;background:rgba(210,18,32,.9);color:#fff;font:800 11px system-ui,sans-serif;letter-spacing:.04em;display:none;animation:r4p .3s infinite alternate;box-shadow:0 0 8px rgba(255,32,48,.7);white-space:nowrap}
#r4 .r4-warn i{font-style:normal;font-size:11px;margin-right:4px}
#r4 .r4-arrow{position:absolute;left:50%;top:124px;transform:translateX(-50%);color:#ff3040;font:900 13px system-ui;text-shadow:0 0 5px #ff2030;display:none;animation:r4p .3s infinite alternate}
@keyframes r4p{from{opacity:.6}to{opacity:1}}
#r4 .r4-tip{position:absolute;left:50%;top:13%;transform:translateX(-50%);width:min(520px,88vw);padding:10px 16px;border-radius:14px;background:rgba(12,14,24,.92);border:2px solid var(--c,#c5fa4b);color:#fff;font:700 15px/1.35 system-ui,sans-serif;text-align:center;display:none}
#r4 .r4-tip b{color:var(--c,#c5fa4b);display:block;font-size:18px;letter-spacing:.08em;margin-bottom:2px}
#r4 .r4-tip small{display:block;opacity:.75;margin-top:4px;font-size:12px;letter-spacing:.05em}
/* Build 20261212f: on phones the incoming-shell warning and the first-pickup weapon tip are
   small, tight chips instead of a wide card, so they never crowd the track or the HUD. */
@media (max-width:520px),(pointer:coarse){
  #r4 .r4-warn{top:98px;padding:1px 6px;font-size:9px;line-height:14px;letter-spacing:.03em;max-width:60vw;overflow:hidden;text-overflow:ellipsis;box-shadow:0 0 6px rgba(255,32,48,.6)}
  #r4 .r4-warn i{font-size:9px;margin-right:3px}
  #r4 .r4-arrow{top:114px;font-size:10px}
  #r4 .r4-tip{top:128px;left:8px;transform:none;width:min(200px,calc(100vw - 150px));padding:4px 8px;text-align:left;border-width:1.5px;border-radius:9px;font:600 10px/1.25 system-ui,sans-serif}
  #r4 .r4-tip b{font-size:10.5px;letter-spacing:.06em;margin-bottom:1px}
  #r4 .r4-tip small{margin-top:2px;font-size:8px;letter-spacing:.03em}
}
#slot0{position:relative}
/* Round 4g: own stacking context so the ring can sit above the slot background (it was painted behind it). */
#slot0{position:relative;isolation:isolate}
#slot0 .r4-cd{position:absolute;inset:-9px;border-radius:50%;pointer-events:none;z-index:3;background:conic-gradient(#ffe14d var(--a,0deg),rgba(0,0,0,.78) 0);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 9px),#000 calc(100% - 8px));mask:radial-gradient(farthest-side,transparent calc(100% - 9px),#000 calc(100% - 8px));display:none;filter:drop-shadow(0 0 6px #ffd166)}
#r4drop{display:none}
@media (pointer:coarse){
  /* career.css hides .hx-fire with !important on every device; on touch the fire button is wanted. */
  html:not(.nofire) #hud .hx-fire{display:flex!important;width:92px!important;height:92px!important}
  #hud #r4drop{display:block;position:absolute;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 252px);width:92px;pointer-events:auto;padding:9px 0;border-radius:14px;border:2px solid rgba(255,255,255,.85);background:rgba(10,12,20,.8);color:#fff;font:900 13px system-ui,sans-serif;letter-spacing:.08em;text-align:center}
  #hud #r4drop.on{background:#ff6a3d;border-color:#ffd166}
}`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'r4';
  el.innerHTML = '<div class="r4-warn"></div><div class="r4-arrow"></div><div class="r4-tip"></div>' + '<div class="r4-ico"></div>'.repeat(8);
  document.body.appendChild(el);
  R4.el = el; R4.warn = el.querySelector('.r4-warn'); R4.arrow = el.querySelector('.r4-arrow'); R4.tip = el.querySelector('.r4-tip');
  R4.icons = [...el.querySelectorAll('.r4-ico')];
  const slot = $('slot0');
  if (slot) { R4.cd = document.createElement('i'); R4.cd.className = 'r4-cd'; slot.appendChild(R4.cd); }
  const hudEl = $('hud');
  if (hudEl) {
    const b = document.createElement('button'); b.id = 'r4drop'; b.type = 'button'; b.textContent = 'THROW ▲';
    const flip = e => { e.preventDefault(); e.stopPropagation(); setDropMode(!dropMode); };
    b.addEventListener('pointerdown', flip); b.addEventListener('touchstart', e => e.stopPropagation(), {passive: true});
    hudEl.appendChild(b); R4.drop = b;
  }
  R4.v = new THREE.Vector3();
  /* Round 4g: brighter, thicker ring with normal blending so it reads on the snow and road. */
  const ringMat = () => new THREE.MeshBasicMaterial({color: '#fff1b8', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false});
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(.66, 1, 64), ringMat());
    r.renderOrder = 1003; r.frustumCulled = false; r.visible = false; scene.add(r); R4.rings.push(r);
    const parts = [];
    for (let j = 0; j < 12; j++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(.35, .35, .35), new THREE.MeshBasicMaterial({color: j % 3 ? '#4a3a2e' : '#ff9a3c', fog: false, toneMapped: false}));
      p.frustumCulled = false; p.visible = false; scene.add(p); parts.push(p);
    }
    R4.debris.push(parts);
  }
}
function r4Threats(s) {
  const out = [];
  if ((s.incoming || 0) > 0) out.push({kind: 'shell', side: 0, gap: 40});
  (s.shots || []).forEach(sh => {
    if (!sh.rival || !(sh.spd > 0)) return;
    const gap = s.distance - sh.d;
    if (gap > 0 && gap < 130) out.push({kind: sh.kind || 'shell', side: sh.lane - s.lane, gap});
  });
  (s.dynamites || []).forEach(d => {
    if (!(d.owner > 0)) return;
    const gap = s.distance - d.d;
    if (Math.abs(gap) < 90) out.push({kind: 'dynamite', side: d.lane - s.lane, gap: Math.abs(gap)});
  });
  return out.sort((a, b) => a.gap - b.gap);
}
function r4Frame(now) {
  R4.n = (R4.n || 0) + 1;
  if (!scene || !camera) return;
  r4Setup();
  const s = state;
  const racing = s && s.phase === 'racing';
  const hudOn = racing && $('hud') && !$('hud').hidden;
  R4.el.hidden=!hudOn;
  /* Warning marker + sound */
  const th = racing ? r4Threats(s) : [];
  if (th.length) {
    const t = th[0], it = (S.items || {})[t.kind] || {name: t.kind.toUpperCase(), glyph: '!'};
    R4.warn.innerHTML = '<i>⚠</i>' + (matchMedia('(max-width:520px),(pointer:coarse)').matches ? '' : 'INCOMING ') + it.name + ' · ' + Math.round(t.gap) + 'm';
    R4.warn.style.display = 'block';
    R4.arrow.textContent = t.side < -1 ? '◀ ▼' : t.side > 1 ? '▼ ▶' : '▼';
    R4.arrow.style.display = 'block';
    if (th.length > R4.threats) { try { beep(620, .08, 'sawtooth', .05); beep(940, .1, 'sawtooth', .05, .09); } catch (e) {} }
  } else { R4.warn.style.display = 'none'; R4.arrow.style.display = 'none'; }
  R4.threats = th.length;
  /* Rival item icons */
  const W = innerWidth, H = innerHeight;
  R4.icons.forEach((ic, i) => {
    const held = racing && s.rivalItem ? s.rivalItem[i] : '';
    /* Rivals usually fire the moment they pick up, so also flash what they just used for 1.5 s. */
    R4.prevRiv = R4.prevRiv || [];
    R4.flash = R4.flash || [];
    if (R4.prevRiv[i] && !held) R4.flash[i] = {k: R4.prevRiv[i], until: now + 1500};
    R4.prevRiv[i] = held;
    const kind = held || (R4.flash[i] && now < R4.flash[i].until ? R4.flash[i].k : '');
    ic.style.opacity = held ? '1' : '.7';
    const it = kind && (S.items || {})[kind];
    const gap = racing ? (s.rivals[i] - s.distance) : 0;
    if (!hudOn || !it || gap < -15 || gap > 220) { ic.style.display = 'none'; return; }
    /* Anchor on top of the rival kart's body (excluding its floating nameplate); fall back to the track path. */
    const km = karts[i + 1];
    let anchored = false;
    if (km && km.visible) {
      const pl = km.userData.plate; const par = pl && pl.parent; if (par) par.remove(pl);
      try { const bb = (R4.bb || (R4.bb = new THREE.Box3())).setFromObject(km); if (!bb.isEmpty()) { const c = bb.getCenter(new THREE.Vector3()); R4.v.set(c.x, bb.max.y, c.z); anchored = true; } } catch (e) {}
      if (par) par.add(pl);
    }
    if (!anchored) { const p = path(s.rivals[i], (s.rivalLane || [])[i] || 0); R4.v.set(p.x, (p.y || 0) + 2.4, p.z); }
    const cz = R4.v.clone().applyMatrix4(camera.matrixWorldInverse).z;
    R4.v.project(camera);
    if (cz > -4 || R4.v.z > 1 || Math.abs(R4.v.x) > 1.05 || Math.abs(R4.v.y) > 1.05) { ic.style.display = 'none'; return; }
    ic.style.display = 'block';
    ic.style.left = ((R4.v.x + 1) / 2 * W) + 'px'; ic.style.top = (((1 - R4.v.y) / 2 * H) - 8) + 'px';
    ic.style.setProperty('--c', it.color || '#fff');
    if (ic.textContent !== it.glyph) ic.textContent = it.glyph || '?';
  });
  /* Shockwave ring + debris */
  R4.rings.forEach(r => { r.visible = false; });
  R4.debris.forEach(ps => ps.forEach(p => { p.visible = false; }));
  (racing ? (s.explosions || []) : []).forEach((ex, i) => {
    if (i >= R4.rings.length) return;
    const spot = path(ex.d, ex.lane), y0 = spot.y || 0;
    const age = Math.min(1, Math.max(0, 1 - Math.max(0, ex.ttl) / 26));
    const r = R4.rings[i];
    /* Round 4i: neat upright shockwave standing on the road at the blast. Starts about one kart wide (radius 2.3),
       grows to ~2.6 kart widths (radius 5.8) in 0.4 s (24 ticks) and fades out. Depth-tested, so karts in front of
       the blast hide it. Not drawn at all for a blast on or near the player's own kart, or within 8 units of the
       camera (the fireball and screen shake cover player hits). Screen-size clamp: the ring never spans more than
       ~30% of the screen height, so it can't cover the player's kart. */
    const t = Math.min(1, Math.max(0, (26 - Math.max(0, ex.ttl)) / 24));
    r.quaternion.copy(camera.quaternion);
    const camD = camera.position.distanceTo(_r4tmp.set(spot.x, y0 + 1.5, spot.z));
    const pk = path(s.distance, s.lane || 0);
    const nearPlayer = Math.hypot(spot.x - pk.x, spot.z - pk.z) < 7;
    let radius = 2.3 + t * 3.5;
    const maxR = 0.30 * camD * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    radius = Math.min(radius, maxR);
    r.scale.setScalar(radius);
    r.position.set(spot.x, y0 + radius * 0.95, spot.z);
    r.material.depthTest = true;
    r.material.opacity = 1 - t * t * t;
    r.material.color.set(t < .35 ? '#fffbe6' : '#ff7a12');
    r.visible = !nearPlayer && camD > 8 && t < 1;
    R4.debris[i].forEach((p, j) => {
      const a = j / 12 * Math.PI * 2 + i, sp = 7 + (j % 4) * 2.2;
      p.position.set(spot.x + Math.cos(a) * sp * age, y0 + .4 + 9 * age - 10 * age * age, spot.z + Math.sin(a) * sp * age);
      p.rotation.set(age * 9 + j, age * 7, 0);
      /* Round 4i: keep debris small so they don't read as giant blocks next to the ring. */
      p.scale.setScalar(0.55);
      p.visible = age < .95 && camera.position.distanceTo(p.position) > 4;
      if (!r.visible) p.visible = false;
    });
  });
  /* First-time weapon tips */
  const item = racing ? s.item : null;
  if (item && item !== R4.lastItem) {
    const seen = r4Seen();
    if (!seen.includes(item) && R4_TIPS[item]) {
      const it = (S.items || {})[item] || {name: item.toUpperCase(), color: '#c5fa4b'};
      R4.tip.style.setProperty('--c', it.color || '#c5fa4b');
      R4.tip.innerHTML = '<b>NEW: ' + it.name + '</b>' + R4_TIPS[item] + '<small>' + (isDirectionalItem(item)
        ? (isTouch ? touchItemHint() + ' TO THROW' : 'F = THROW AHEAD · HOLD S / ↓ + F = DROP BEHIND')
        : (isTouch ? touchItemHint() + ' TO USE' : 'PRESS F TO USE')) + '</small>';
      R4.tip.style.display = 'block'; R4.tipUntil = now + 4200;
      seen.push(item); try { localStorage.setItem('sd_tips_seen_v1', JSON.stringify(seen)); } catch (e) {}
    }
  }
  R4.lastItem = item;
  if (R4.tipUntil && (now > R4.tipUntil || !racing)) { R4.tip.style.display = 'none'; R4.tipUntil = 0; }
  /* Cooldown ring on the item slot */
  if (R4.cd) {
    const cdv = racing ? (s.fireCd || 0) : 0;
    if (cdv > R4.prevCd) R4.cdMax = Math.max(1, cdv);
    R4.prevCd = cdv;
    if (cdv > 0) { R4.cd.style.display = 'block'; R4.cd.style.setProperty('--a', Math.round((1 - cdv / R4.cdMax) * 360) + 'deg'); }
    else R4.cd.style.display = 'none';
  }
  /* The switch only exists while the held item can go either way; anything else clears it. */
  const dirItem = !!(racing && s.item && isDirectionalItem(s.item));
  if (!dirItem && dropMode) setDropMode(false);
  if (R4.drop) R4.drop.style.visibility = hudOn && dirItem ? 'visible' : 'hidden';
}
/* QA only (?item= mode, laps not saved): make rival i hold an item for 90 ticks. */
window.__r4rival = (i, k) => { if (!DEBUG_ITEM || !state.rivalItem) return false; state = {...state, rivalItem: state.rivalItem.map((x, j) => j === i ? k : x), rivalCd: state.rivalCd.map((x, j) => j === i ? Math.max(x, 90) : x)}; return true; };
window.__r4 = () => ({n: R4.n, fireCd: state && state.fireCd, phase: state && state.phase, threats: R4.threats, warn: R4.warn && R4.warn.style.display, icons: R4.icons.filter(i => i.style.display === 'block').length, tip: R4.tip && R4.tip.style.display, dropMode, cd: R4.cd && R4.cd.style.display});


/* ------------------------------------------------------------------ Round 19
   Level overhaul presentation: ramps, chevron pads, shortcut strips, signature
   hazards, cosmic skyway dressing, track atmosphere, fireworks, HUD flashes and
   the countdown rocket-start timing. Purely visual: the rules live in logic.js. */
const FX = {track: -1, world: null, group: null, haz: [], crystals: [], chev: [], atmo: null, atmoKind: '', bursts: [], flash: null, prev: null, lapFw: -1, finFw: false, chevTex: null};
const FXL = {pressAt: null, timer: 0, ptr: 0};
addEventListener('pointerdown', () => { FXL.ptr++; }, true);
addEventListener('pointerup', () => { FXL.ptr = Math.max(0, FXL.ptr - 1); }, true);
addEventListener('pointercancel', () => { FXL.ptr = Math.max(0, FXL.ptr - 1); }, true);
function fxThrottleHeld() {
  return keys.has('ArrowUp') || keys.has('arrowup') || keys.has('w') || keys.has('W') || keys.has('KeyW') || FXL.ptr > 0;
}
function fxCountdownBegin() {
  FXL.pressAt = null;
  clearInterval(FXL.timer);
  FXL.timer = setInterval(() => {
    const h = fxThrottleHeld(), t = performance.now();
    if (h && FXL.pressAt === null) FXL.pressAt = t;
    if (!h) FXL.pressAt = null;
  }, 16);
  fxText(isTouch ? 'TOUCH & HOLD AT 1 TO BOOST' : 'HOLD \u25B2 ON "1" = ROCKET START', '#ffd166', 1700, true);
}
function fxLaunchAtGo() {
  clearInterval(FXL.timer);
  const held = fxThrottleHeld();
  const ms = FXL.pressAt === null ? NaN : FXL.pressAt - performance.now();
  return launchFromCountdown(ms, held);
}
function fxText(txt, color, dur, small) {
  if (!FX.flash) {
    const css = document.createElement('style');
    css.textContent = '#fxflash{position:fixed;left:50%;top:24%;transform:translateX(-50%);z-index:60;pointer-events:none;font:900 italic 44px/1 system-ui,sans-serif;letter-spacing:.06em;color:#fff;text-shadow:0 0 14px var(--c),0 3px 0 rgba(0,0,0,.6);white-space:nowrap;opacity:0;transition:opacity .15s}' +
      '#fxflash.on{opacity:1;animation:fxpop .35s ease-out}#fxflash.sm{font-size:20px;top:30%}' +
      '@keyframes fxpop{from{transform:translateX(-50%) scale(1.5)}to{transform:translateX(-50%) scale(1)}}' +
      '@media (max-width:520px),(pointer:coarse){#fxflash{font-size:24px;top:20%}#fxflash.sm{font-size:12px;top:26%}}';
    document.head.appendChild(css);
    FX.flash = document.createElement('div');
    FX.flash.id = 'fxflash';
    document.body.appendChild(FX.flash);
  }
  const el = FX.flash;
  el.textContent = txt;
  el.style.setProperty('--c', color || '#ffd166');
  el.classList.toggle('sm', !!small);
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(FX.flashT);
  FX.flashT = setTimeout(() => el.classList.remove('on'), dur || 1100);
}
function fxAtmoKind(T) {
  const k = (T.key || '') + ' ' + (T.theme || '');
  if (/cosmic/.test(k)) return 'stars';
  if (/frost|snow|ice|alpine/.test(k)) return 'snow';
  if (/rain|tokyo/.test(k)) return 'rain';
  if (/canyon|caldera|volcano|desert|redrock|dusk/.test(k)) return 'embers';
  return '';
}
/* Real branch shortcut: a narrow path ribbon off the inside of a bend, with
   themed edges (ice-cave arches on Frostbite, neon alley walls in the city) and
   an obvious entry. Few meshes, merged ribbon geometry: cheap on phones. */
const BRANCH_STYLE = {
  'ice cave': {floor: '#a9dcf2', a: '#ffffff', b: '#ffffff', cover: 'arch', col: '#d9f3ff', pat: 'ice', prop: 'crystal'},
  'alley': {floor: '#5a3f86', a: '#ff3fb4', b: '#31f0ff', cover: 'wall', col: '#ff3fb4', pat: 'lines', prop: 'bin'},
  'reef boardwalk': {floor: '#c89a6a', a: '#25d9c4', b: '#25d9c4', cover: 'post', col: '#25d9c4', pat: 'planks', prop: 'buoy'},
  'orchard lane': {floor: '#8a6a43', a: '#f5d76e', b: '#f5d76e', cover: 'post', col: '#d94a3a', pat: 'ruts', prop: 'apple'},
  'slot canyon': {floor: '#b4643c', a: '#ffb36b', b: '#ffb36b', cover: 'wall', col: '#ffb36b', pat: 'rock', prop: 'rock'},
  'neon alley': {floor: '#3b2f6e', a: '#7d5cff', b: '#31f0ff', cover: 'wall', col: '#7d5cff', pat: 'lines', prop: 'bin'},
  'palm trail': {floor: '#f0d9a0', a: '#25d9c4', b: '#25d9c4', cover: 'post', col: '#ff8a5c', pat: 'sand', prop: 'palm'},
  'service alley': {floor: '#5b4a5e', a: '#ff8a3d', b: '#ffd166', cover: 'wall', col: '#ff8a3d', pat: 'lines', prop: 'bin'},
  'vine tunnel': {floor: '#6b8f3a', a: '#d8ff4a', b: '#d8ff4a', cover: 'arch', col: '#3f7a2a', pat: 'leaves', prop: 'vine'},
  'lava tube': {floor: '#3a2a26', a: '#ff5a1f', b: '#ff5a1f', cover: 'arch', col: '#6a2c1a', pat: 'rock', prop: 'ember'},
  'crater trench': {floor: '#8c8fa6', a: '#7dfcff', b: '#c77dff', cover: 'post', col: '#7dfcff', pat: 'dust', prop: 'beacon'},
  'flooded underpass': {floor: '#3d5e74', a: '#7dd3ff', b: '#7dd3ff', cover: 'arch', col: '#5d6f80', pat: 'wet', prop: 'lamp'},
  'lantern alley': {floor: '#3a2440', a: '#ff4a5a', b: '#ffd166', cover: 'post', col: '#ff4a5a', pat: 'lines', prop: 'lantern'},
  'drain pipe': {floor: '#3c5a3a', a: '#6bff8a', b: '#6bff8a', cover: 'arch', col: '#56705a', pat: 'wet', prop: 'valve'},
  'boardwalk': {floor: '#b98a5a', a: '#ffd166', b: '#25d9c4', cover: 'post', col: '#ffd166', pat: 'planks', prop: 'umbrella'},
  'sandbar': {floor: '#e8d4a0', a: '#74ffd6', b: '#74ffd6', cover: 'post', col: '#ff6b5c', pat: 'sand', prop: 'flag'},
  'service corridor': {floor: '#2a3a3a', a: '#52f4ff', b: '#52f4ff', cover: 'wall', col: '#52f4ff', pat: 'panels', prop: 'crate'},
  'snow trail': {floor: '#e9f4fb', a: '#7ce8ff', b: '#7ce8ff', cover: 'post', col: '#e0453f', pat: 'snow', prop: 'marker'},
  'back alley': {floor: '#4a3a3a', a: '#ffb000', b: '#ffb000', cover: 'wall', col: '#ffb000', pat: 'lines', prop: 'bin'},
  'farm track': {floor: '#8a6a43', a: '#9be15d', b: '#9be15d', cover: 'post', col: '#ffffff', pat: 'ruts', prop: 'hay'},
};
/* Real branch shortcut: a narrow path ribbon off the inside of a bend, with
   themed cover (arches, walls or posts), glowing edges and an obvious entry.
   One ribbon mesh, two lines and a handful of boxes: cheap on phones. */
const branchTexCache = {};
function branchSurfaceTex(theme, st) {
  if (branchTexCache[theme]) return branchTexCache[theme];
  const t = canvasTexture(128, 128, (c, w, h) => {
    c.fillStyle = st.floor; c.fillRect(0, 0, w, h);
    const pat = st.pat || 'lines';
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    if (pat === 'planks') {
      c.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 3);
      c.fillStyle = 'rgba(255,255,255,.10)'; for (let y = 4; y < h; y += 16) c.fillRect(0, y, w, 2);
    } else if (pat === 'ruts') {
      c.fillStyle = 'rgba(40,25,10,.45)'; c.fillRect(26, 0, 14, h); c.fillRect(88, 0, 14, h);
      c.fillStyle = 'rgba(255,230,170,.18)'; for (let i = 0; i < 40; i++) c.fillRect(rnd() * w, rnd() * h, 3, 3);
    } else if (pat === 'rock' || pat === 'dust') {
      for (let i = 0; i < 70; i++) { c.fillStyle = rnd() > .5 ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(rnd() * w, rnd() * h, 2 + rnd() * 5, 0, 7); c.fill(); }
    } else if (pat === 'lines') {
      c.fillStyle = st.a; c.fillRect(10, 0, 5, h); c.fillStyle = st.b; c.fillRect(w - 15, 0, 5, h);
      c.fillStyle = 'rgba(255,255,255,.55)'; for (let y = 0; y < h; y += 32) c.fillRect(w / 2 - 3, y + 6, 6, 18);
    } else if (pat === 'sand' || pat === 'snow') {
      c.fillStyle = pat === 'snow' ? 'rgba(120,170,210,.35)' : 'rgba(150,110,50,.30)';
      for (let y = 8; y < h; y += 22) { c.beginPath(); c.ellipse(40 + (y % 44), y, 9, 5, .3, 0, 7); c.fill(); c.beginPath(); c.ellipse(84 - (y % 44), y + 10, 9, 5, -.3, 0, 7); c.fill(); }
    } else if (pat === 'leaves') {
      for (let i = 0; i < 50; i++) { c.fillStyle = rnd() > .5 ? 'rgba(200,255,90,.35)' : 'rgba(20,60,20,.35)'; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 5, 2.5, rnd() * 3, 0, 7); c.fill(); }
    } else if (pat === 'ice') {
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2;
      for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(rnd() * w, rnd() * h); c.lineTo(rnd() * w, rnd() * h); c.stroke(); }
    } else if (pat === 'wet') {
      c.fillStyle = 'rgba(160,230,255,.22)'; for (let y = 0; y < h; y += 20) c.fillRect(0, y, w, 6);
    } else if (pat === 'panels') {
      c.strokeStyle = 'rgba(82,244,255,.45)'; c.lineWidth = 3; for (let y = 0; y < h; y += 32) c.strokeRect(8, y + 4, w - 16, 24);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (branchTexCache[theme] = t);
}
function fxBranchProp(g, b, st, d) {
  const c = branchCenter(b, d), lane = c + b.side * (b.half + 2.2), kind = st.prop;
  const grp = new THREE.Group();
  const M = (col) => new THREE.MeshBasicMaterial({color: col, toneMapped: false});
  const add = (geo, col, x, y, z) => { const m = new THREE.Mesh(geo, M(col)); m.position.set(x, y, z); grp.add(m); return m; };
  if (kind === 'palm') {
    add(new THREE.CylinderGeometry(.25, .4, 5, 6), '#8a5a2b', 0, 2.5, 0);
    for (let i = 0; i < 5; i++) { const leaf = add(new THREE.BoxGeometry(.5, .12, 2.6), '#2fa34a', 0, 5, 0); leaf.rotation.y = i * 1.26; leaf.rotation.x = .35; leaf.translateZ(1.2); }
  } else if (kind === 'buoy') {
    add(new THREE.CylinderGeometry(.7, .9, 1.6, 8), '#ff5a3c', 0, .8, 0); add(new THREE.CylinderGeometry(.72, .72, .4, 8), '#ffffff', 0, .9, 0);
  } else if (kind === 'apple') {
    add(new THREE.CylinderGeometry(.3, .4, 2.2, 6), '#6b4423', 0, 1.1, 0); add(new THREE.SphereGeometry(1.5, 8, 6), '#4f9a34', 0, 3, 0);
    add(new THREE.SphereGeometry(.28, 6, 5), '#e23b2f', .9, 2.8, .8);
  } else if (kind === 'rock') {
    add(new THREE.DodecahedronGeometry(1.3, 0), st.col, 0, .9, 0);
  } else if (kind === 'bin') {
    add(new THREE.BoxGeometry(1.3, 1.7, 1.1), '#2f6f4f', 0, .85, 0); add(new THREE.BoxGeometry(1.45, .2, 1.25), st.col, 0, 1.75, 0);
  } else if (kind === 'vine') {
    add(new THREE.SphereGeometry(1.1, 7, 5), '#3f7a2a', 0, 1, 0); add(new THREE.SphereGeometry(.7, 6, 5), '#6fbf3a', .6, 1.8, .3);
  } else if (kind === 'ember') {
    add(new THREE.ConeGeometry(.8, 2.2, 6), '#3a2420', 0, 1.1, 0); add(new THREE.SphereGeometry(.45, 6, 5), '#ff7a1f', 0, 2.4, 0);
  } else if (kind === 'beacon' || kind === 'lamp') {
    add(new THREE.CylinderGeometry(.15, .2, 3.6, 6), '#2a2f3a', 0, 1.8, 0); add(new THREE.SphereGeometry(.5, 7, 6), kind === 'lamp' ? '#bfe8ff' : st.col, 0, 3.8, 0);
  } else if (kind === 'lantern') {
    add(new THREE.CylinderGeometry(.12, .12, 3.2, 6), '#1b1b1b', 0, 1.6, 0); add(new THREE.CylinderGeometry(.55, .55, 1.1, 8), '#ff4a5a', 0, 3.4, 0);
  } else if (kind === 'valve') {
    add(new THREE.CylinderGeometry(.5, .5, 1.4, 8), '#56705a', 0, .7, 0); const wh = add(new THREE.TorusGeometry(.7, .12, 6, 12), '#ff5a3c', 0, 1.6, 0); wh.rotation.x = Math.PI / 2;
  } else if (kind === 'umbrella') {
    add(new THREE.CylinderGeometry(.08, .08, 3, 6), '#eeeeee', 0, 1.5, 0); add(new THREE.ConeGeometry(1.8, .8, 8), '#ff5a5a', 0, 3.2, 0);
  } else if (kind === 'flag') {
    add(new THREE.CylinderGeometry(.08, .08, 3.4, 6), '#ffffff', 0, 1.7, 0); add(new THREE.BoxGeometry(1.3, .7, .05), '#ff6b5c', .65, 3, 0);
  } else if (kind === 'crate') {
    add(new THREE.BoxGeometry(1.5, 1.5, 1.5), '#3d5a5a', 0, .75, 0); add(new THREE.BoxGeometry(1.55, .18, 1.55), st.col, 0, 1.1, 0);
  } else if (kind === 'marker') {
    add(new THREE.CylinderGeometry(.12, .12, 2.6, 6), '#e0453f', 0, 1.3, 0); add(new THREE.BoxGeometry(.5, .5, .5), '#ffffff', 0, 2.7, 0);
  } else if (kind === 'hay') {
    const hy = add(new THREE.CylinderGeometry(1, 1, 1.4, 10), '#e0c060', 0, 1, 0); hy.rotation.z = Math.PI / 2;
  } else if (kind === 'crystal') {
    add(new THREE.ConeGeometry(.6, 2.4, 5), '#bff0ff', 0, 1.2, 0);
  }
  fxPlace(grp, d, lane, 0); g.add(grp);
}
function fxBranch(g, b, ctex) {
  const st = BRANCH_STYLE[b.theme] || BRANCH_STYLE.alley, step = 3, lift = st.cover === 'arch' && st.floor === '#a9dcf2' ? .05 : .2;
  const verts = [], idx = [], edgeL = [], edgeR = [];
  let k = 0;
  for (let d = b.from; d <= b.to + 0.01; d += step) {
    const c = branchCenter(b, d);
    const u = (d - b.from) / (b.to - b.from), mouth = Math.max(0, 1 - Math.min(u, 1 - u) / .18);
    const inner = c - b.side * (b.half + mouth * 4), outer = c + b.side * b.half;
    const pi = path(d, inner), po = path(d, outer);
    verts.push(pi.x, (pi.y || 0) + lift, pi.z, po.x, (po.y || 0) + lift, po.z);
    if (k) idx.push(2*k-2, 2*k-1, 2*k, 2*k-1, 2*k+1, 2*k);
    edgeL.push(pi); edgeR.push(po); k++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const uvs = [];
  for (let i = 0; i < k; i++) uvs.push(0, i / 6, 1, i / 6);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: branchSurfaceTex(b.theme, st), side: THREE.DoubleSide, toneMapped: false})));
  // Raised curbs along both edges, one merged mesh.
  {
    const cv = [], ci = [];
    for (const pts of [edgeL, edgeR]) {
      const base = cv.length / 3;
      pts.forEach((p, i) => { cv.push(p.x, (p.y || 0) + .02, p.z, p.x, (p.y || 0) + .55, p.z); if (i) { const j = base + 2*i; ci.push(j-2, j-1, j, j-1, j+1, j); } });
    }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cv, 3)); cg.setIndex(ci);
    g.add(new THREE.Mesh(cg, new THREE.MeshBasicMaterial({color: st.a, side: THREE.DoubleSide, toneMapped: false})));
  }
  const kerb = (pts, col) => {
    const v = [];
    pts.forEach(p => v.push(p.x, (p.y || 0) + lift + .06, p.z));
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.add(new THREE.Line(lg, new THREE.LineBasicMaterial({color: col, toneMapped: false})));
  };
  kerb(edgeL, st.a); kerb(edgeR, st.b);
  const mat = new THREE.MeshBasicMaterial({color: st.col, toneMapped: false});
  const span = b.to - b.from;
  for (let i = 1; i < 8; i++) {
    const d = b.from + span * (.16 + i * .1);
    if (d > b.to - span * .14) break;
    const c = branchCenter(b, d);
    if (st.cover === 'arch') {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(b.half + 1.2, .55, 6, 14, Math.PI), mat);
      fxPlace(arch, d, c, 0); g.add(arch);
    } else if (st.cover === 'wall') {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(.6, .8, span / 9), new THREE.MeshBasicMaterial({color: i % 2 ? '#1d1a2b' : '#262040', toneMapped: false}));
      fxPlace(wall, d, c + b.side * (b.half + 1.6), .4); g.add(wall);
      const neon = new THREE.Mesh(new THREE.BoxGeometry(.15, .25, span / 9), mat);
      fxPlace(neon, d, c + b.side * (b.half + 1.25), .7); g.add(neon);
    } else {
      for (const sgn of [1, -1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(.35, 2.2, .35), mat);
        fxPlace(post, d, c + sgn * b.side * (b.half + .5), 1.1); g.add(post);
      }
    }
  }
  for (const f of [.3, .55, .8]) fxBranchProp(g, b, st, b.from + span * f);
  for (let j = 0; j < 5; j++) {
    const fan = new THREE.Group(), arrow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 6),
      new THREE.MeshBasicMaterial({map: ctex, color: 0xfff04a, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}));
    arrow.rotation.x = -Math.PI / 2; arrow.position.y = .11; fan.add(arrow);
    fxPlace(fan, b.from - 46 + j * 11, b.side * (3 + j * 1.9), 0); fan.rotation.y -= b.side * .35; g.add(fan);
  }
  const post = new THREE.Group();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.4), new THREE.MeshBasicMaterial({map: shortcutBoardTex(), side: THREE.DoubleSide, toneMapped: false}));
  board.position.y = 5.2; board.rotation.y = Math.PI; post.add(board);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(.3, 5, .3), new THREE.MeshBasicMaterial({color: '#1b2230', toneMapped: false}));
  pole.position.y = 2.5; post.add(pole);
  fxPlace(post, b.from + 26, branchCenter(b, b.from + 26) + b.side * (b.half + 3.2), 0); g.add(post);
}
let shortcutBoardMap = null;
function shortcutBoardTex() {
  if (shortcutBoardMap) return shortcutBoardMap;
  return (shortcutBoardMap = canvasTexture(512, 160, (c, w, h) => {
    c.fillStyle = '#10131c'; c.fillRect(0, 0, w, h);
    c.lineWidth = 12; c.strokeStyle = '#ffe600'; c.strokeRect(8, 8, w - 16, h - 16);
    c.font = '900 78px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = '#10131c';
    // Draw each letter with spacing so the R keeps a clear leg at small sizes.
    const letters = 'SHORTCUT', gap = 8;
    const widths = [...letters].map(ch => c.measureText(ch).width);
    let x = (w - widths.reduce((a, b) => a + b, 0) - gap * (letters.length - 1)) / 2;
    c.textAlign = 'left';
    [...letters].forEach((ch, i) => { c.fillStyle = '#ffe600'; c.fillText(ch, x, h / 2 + 4); x += widths[i] + gap; });
  }));
}
function fxChevTex() {
  if (FX.chevTex) return FX.chevTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(0,0,0,0)'; x.fillRect(0, 0, 64, 128);
  x.strokeStyle = '#ffffff'; x.lineWidth = 12; x.lineCap = 'round';
  for (let i = 0; i < 2; i++) { const y = 20 + i * 64; x.beginPath(); x.moveTo(8, y + 34); x.lineTo(32, y + 6); x.lineTo(56, y + 34); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1.5);
  return (FX.chevTex = t);
}
function fxPlace(o, d, lane, lift) {
  const p = path(d, lane);
  o.position.set(p.x, (p.y || 0) + (lift || 0), p.z);
  o.rotation.order = 'YXZ';
  o.rotation.y = p.yaw;
  return p;
}
function fxDispose(g) {
  if (!g) return;
  g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map && m.map !== FX.chevTex) m.map.dispose(); m.dispose(); }); });
  if (g.parent) g.parent.remove(g);
}
function fxBuild() {
  fxDispose(FX.group);
  FX.haz = []; FX.crystals = []; FX.chev = [];
  FX.track = trackIndex; FX.world = world;
  const T = TRACKS[trackIndex] || TRACKS[0];
  const feat = trackFeatures(trackIndex);
  const g = new THREE.Group(); g.name = 'fx-level';world.special=events(g,path,trackIndex,world,jumpReduced.matches);
  const cosmic = false;
  const accent = (T.neon && T.neon[0]) || '#ffd166', accent2 = (T.neon && T.neon[1]) || '#ffffff';
  FX.sweep=buildJumps(g,feat.ramps,path,accent,accent2,jumpReduced.matches,trackIndex===15);
  /* Chevron pads on the risky outside lines. */
  const ctex = fxChevTex();
  feat.chevrons.forEach(c => {
    const m = new THREE.MeshBasicMaterial({map: ctex, color: cosmic ? '#9b5cff' : '#31f0ff', transparent: true, opacity: .95, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending});
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(CHEV_WIDTH * 2, CHEV_DEPTH), m);
    const holder = new THREE.Group();
    pad.rotation.x = -Math.PI / 2; pad.position.y = .07;
    holder.add(pad);
    fxPlace(holder, c.d + CHEV_DEPTH / 2, c.lane, 0);
    g.add(holder); FX.chev.push(m);
  });
  // An amber approach fan leads toward the entry, distinct from cyan speed pads.
  const entry=feat.shortcut, shore=trackIndex===15;
  if(BRANCHES[trackIndex])fxBranch(g,BRANCHES[trackIndex],ctex);
  else for(let leg=0;leg<(trackIndex===DOWNTOWN_IDX?3:1);leg++){
    for(let j=0;j<4;j++){
      const fan=new THREE.Group(),arrow=new THREE.Mesh(new THREE.PlaneGeometry(2.7,5.5),
        new THREE.MeshBasicMaterial({map:ctex,color:shore?0x9dffe6:0xfff04a,transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending}));
      arrow.rotation.x=-Math.PI/2;arrow.position.y=.11;fan.add(arrow);
      fxPlace(fan,leg*1200+entry.from-42+j*11,entry.side*(shore?2+j*1.15:4+j*1.9),0);
      g.add(fan)
    }
  }
  /* Boost shortcut: a dashed glowing strip on the inside verge. */
  if(trackIndex!==15&&!BRANCHES[trackIndex]){
  const sc = feat.shortcut;
  for (let d = sc.from; d <= sc.to; d += 7) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(3, 4), new THREE.MeshBasicMaterial({color: '#ffe14d', transparent: true, opacity: .55, depthWrite: false, toneMapped: false}));
    const h = new THREE.Group(); strip.rotation.x = -Math.PI / 2; strip.position.y = .06; h.add(strip);
    fxPlace(h, d, sc.side * 11.9, 0); g.add(h);
  }
  const sign = new THREE.Mesh(new THREE.ConeGeometry(.9, 2.2, 4), new THREE.MeshBasicMaterial({color: '#ffe14d', toneMapped: false}));
  fxPlace(sign, sc.from - 6, sc.side * 12.5, 3.2); sign.rotation.x = Math.PI / 2; g.add(sign);
  // Brighter exit arrows lead back onto the road at the end of the strip.
  for (let j = 0; j < 3; j++) {
    const out = new THREE.Group(), arrow = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.5), new THREE.MeshBasicMaterial({map: ctex, color: 0xfff04a, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}));
    arrow.rotation.x = -Math.PI / 2; arrow.position.y = .11; out.add(arrow);
    fxPlace(out, sc.to - 4 + j * 9, sc.side * (11.9 - j * 2.6), 0); g.add(out);
  }
  }
  // A "SHORTCUT" board at the start of every strip (Belmont's tide cut included). One shared texture, two draws.
  if(!BRANCHES[trackIndex]){
    const sc = feat.shortcut, post = new THREE.Group();
    const board = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.2), new THREE.MeshBasicMaterial({map: shortcutBoardTex(), side: THREE.DoubleSide, toneMapped: false}));
    board.position.y = 4.6; board.rotation.y = Math.PI; post.add(board);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(.28, 4.2, .28), new THREE.MeshBasicMaterial({color: '#1b2230', toneMapped: false}));
    pole.position.y = 2.1; post.add(pole);
    fxPlace(post, sc.from - 3, sc.side * (trackIndex === 15 ? 12.4 : 14.6), 0); g.add(post);
  }
  /* Signature hazards. */
  feat.hazards.forEach((hz, i) => {
    let mesh;
    const k = hz.kind;
    if (k === 'ring') { mesh = new THREE.Mesh(new THREE.TorusGeometry(2.6, .3, 12, 48), new THREE.MeshBasicMaterial({color: '#7dfcff', toneMapped: false})); mesh.add(new THREE.Mesh(new THREE.TorusGeometry(2.6, .9, 8, 40), new THREE.MeshBasicMaterial({color: '#c77dff', transparent: true, opacity: .25, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}))); }
    else if (isSlideHazard(k)) {
      const col = k === 'ice' ? '#bff4ff' : k === 'sludge' ? '#7ac83c' : '#5fa8d8';
      mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshStandardMaterial({color: col, roughness: .05, metalness: .3, transparent: true, opacity: .7, emissive: col, emissiveIntensity: .25}));
      mesh.rotation.x = -Math.PI / 2; mesh.scale.set(hz.w, hz.len / 2, 1);
    } else if (k === 'drone') {
      mesh = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, .7, 3.2), new THREE.MeshStandardMaterial({color: '#20202c', emissive: accent, emissiveIntensity: .9}));
      mesh.add(body);
      for (const [px, pz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.7, .1, 6, 16), new THREE.MeshBasicMaterial({color: accent2, toneMapped: false})); r.rotation.x = Math.PI / 2; r.position.set(px, .3, pz); mesh.add(r); }
    } else if (k === 'barrier') mesh = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, 1), new THREE.MeshStandardMaterial({color: '#ff7a1a', emissive: '#ff5a00', emissiveIntensity: .5}));
    else if (k === 'crab') mesh = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8), new THREE.MeshStandardMaterial({color: '#ff4d3a', roughness: .5}));
    else if (k === 'bale' || k === 'log') { mesh = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 3, 14), new THREE.MeshStandardMaterial({color: k === 'bale' ? '#d8b04a' : '#7a4a26', roughness: .9})); mesh.rotation.z = Math.PI / 2; }
    else if (k === 'asteroid' || k === 'meteor') mesh = fxAsteroidMesh(1.9, k === 'asteroid' ? '#ff7ad9' : '#ff8a3c', i + 3);
    else mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8, 0), new THREE.MeshStandardMaterial({color: '#9a5a3a', flatShading: true, roughness: .95}));
    const holder = new THREE.Group(); holder.add(mesh);
    g.add(holder);
    FX.haz.push({hz, i, holder, mesh});
  });
  FX.rocks = []; FX.planet = null;
  if (cosmic) fxCosmic(g, T);
  scene.add(g);
  FX.group = g;
  fxAtmo(T);
  document.body.classList.toggle('trk-cosmic', cosmic);
  try { drawMap(); } catch (err) {}
}
function cosmicPurge(n) {
  /* Everything the shared world kit adds after the pads is city/moon dressing:
     hide it. Before that, drop the ground slabs so the road floats in space. */
  const pads = new Set((world.pads || []).map(p => p.mesh));
  scene.children.slice(n).forEach(o => { if (!o.isLight && o !== world.road && !pads.has(o)) o.visible = false; });
  scene.children.slice(0, n).forEach(o => {
    if (o.isLight || o === world.road || pads.has(o) || !o.isMesh || o.isInstancedMesh) return;
    const g = o.geometry; if (!g || /Sphere/.test(g.type)) return;
    if (o.material && o.material.side === THREE.BackSide) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const r = g.boundingSphere && Number.isFinite(g.boundingSphere.radius) ? g.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) : 0;
    if (r > 200) o.visible = false;
  });
  scene.background = new THREE.Color('#05020f');
  if (scene.fog) { scene.fog.color.set('#0a0520'); scene.fog.near = 260; scene.fog.far = 1500; }
}
function fxAtmo(T) {
  if (FX.atmo) { FX.atmo.geometry.dispose(); FX.atmo.material.dispose(); if (FX.atmo.parent) FX.atmo.parent.remove(FX.atmo); FX.atmo = null; }
  const kind = fxAtmoKind(T); FX.atmoKind = kind;
  if (!kind) return;
  const N = kind === 'stars' ? (LOW ? 220 : 600) : (LOW ? 260 : 800);
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 140; pos[i * 3 + 1] = Math.random() * 60; pos[i * 3 + 2] = (Math.random() - .5) * 140; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const color = {snow: '#ffffff', rain: '#9fdcff', embers: '#ffae4a', stars: '#fff3c8'}[kind];
  const size = {snow: .5, rain: .32, embers: .35, stars: .45}[kind];
  const mat = new THREE.PointsMaterial({color, size, transparent: true, opacity: kind === 'rain' ? .55 : .85, depthWrite: false, blending: kind === 'snow' ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: false});
  FX.atmo = new THREE.Points(geo, mat); FX.atmo.frustumCulled = false;
  scene.add(FX.atmo);
}
function fxBurst(x, y, z, count, speed, life, hue) {
  const N = count;
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), sp = speed * (.5 + Math.random() * .5);
    vel[i * 3] = Math.sin(ph) * Math.cos(th) * sp; vel[i * 3 + 1] = Math.cos(ph) * sp; vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    c.setHSL(hue === undefined ? Math.random() : (hue + Math.random() * .12) % 1, 1, .6);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({size: .7, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}));
  pts.frustumCulled = false;
  scene.add(pts);
  FX.bursts.push({pts, vel, t0: performance.now(), life});
  while (FX.bursts.length > 10) { const b = FX.bursts.shift(); scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); }
}
function fxFireworks() {
  const k = karts[0]; if (!k) return;
  const p = path(state.distance + 40, 0);
  for (let i = 0; i < (LOW ? 3 : 6); i++) setTimeout(() => { try { fxBurst(p.x + (Math.random() - .5) * 30, (p.y || 0) + 14 + Math.random() * 10, p.z + (Math.random() - .5) * 30, LOW ? 70 : 140, 16, 1700); } catch (e) {} }, i * 220);
}
// The simulation decides whether the kart cleared the edge. Use its tick
// clock for recoil, airborne readout and the camera, including during pauses.
const jumpReduced=matchMedia('(prefers-reduced-motion: reduce)');
const jumpAxis=new THREE.Vector3();
const AIRF={y:0,cam:0,was:0,landTick:-1000,hop:0,kick:0};
const cue=$('jumpCue');
function jumpTurn(s){
  if(!s.trick||!s.air||s.trickTick===undefined||jumpReduced.matches)return 0;
  const elapsed=s.tick-s.trickTick;
  const duration=Math.min(22,elapsed+s.air);
  if(duration<10)return 0;
  const u=clamp(elapsed/duration,0,1);
  return u*u*(3-2*u)*Math.PI*2;
}
function jumpStep(s,motion,player,remaining){
  const live=s.phase==='racing', reduced=jumpReduced.matches;
  if(!live&&s.phase!=='paused'){
    Object.assign(AIRF,{y:0,cam:0,was:0,landTick:-1000,hop:0,kick:0});
    cue.hidden=true;
    return;
  }
  if(live&&AIRF.was>0&&remaining<=0){
    AIRF.landTick=s.tick;
    if(player&&!reduced){
      const pos=player.position;
      fxBurst(pos.x,.18,pos.z,LOW?15:28,6,310,s.landBoost?.47:.08);
      boostFx=Math.max(boostFx||0,.24);
      if(isTouch&&navigator.vibrate)navigator.vibrate(14);
    }
  }
  AIRF.was=remaining;
  const age=(s.tick-AIRF.landTick)/60;
  const sprung=!reduced&&age>=0&&age<.38;
  AIRF.hop=sprung?.135*Math.sin(age*16)**2*Math.exp(-4*age):0;
  const settle=sprung?-.24*Math.sin(age*19)*Math.exp(-8*age):0;
  AIRF.y=motion.y+AIRF.hop;
  AIRF.cam=AIRF.y*(reduced?.9:.74)+settle;
  AIRF.kick=reduced?0:remaining>0?Math.sin((.14+.86*motion.air)*Math.PI):motion.deck*.42;
  const locked=remaining>0||motion.deck>0;
  const landed=age>=0&&age<.52;
  cue.hidden=!live||(!locked&&!landed&&!motion.approach);
  if(cue.hidden)return;
  const air=remaining>0,boost=landed&&s.landBoost>0;
  const label=air?(s.trick?'TRICK':'AIR TIME'):landed?(boost?'LANDING BOOST':'AIR TIME'):locked?'LAUNCH':'JUMP AHEAD';
  const value=(air||landed&&!boost)?((air?motion.air:1)*AIR_TICKS/60).toFixed(2)+' S':'';
  const color=boost||air&&s.trick?'#cbff51':landed||air?'#57ebff':'#ffce53';
  const fill=air?motion.air:landed?1-age/.52:motion.approach;
  if(cue.children[1].textContent!==label)cue.children[1].textContent=label;
  if(cue.children[2].textContent!==value)cue.children[2].textContent=value;
  cue.style.setProperty('--ink',color);
  cue.lastElementChild.style.transform='scaleX('+fill+')';
}
function fxFrame(now, dt) {
  if (!scene || !camera || !loaded) return;
  if (FX.track !== trackIndex || FX.world !== world || (FX.group && !FX.group.parent)) fxBuild();
  const s = state, racing = s.phase === 'racing';
  const tick = s.tick || 0;
  FX.sweep?.(tick);
  FX.haz.forEach(h => {
    const lane = h.hz.amp ? hazardLane(trackIndex, h.i, tick) : h.hz.lane;
    fxPlace(h.holder, h.hz.d, lane, 0);
    const k = h.hz.kind;
    if (k === 'ring') { h.mesh.position.y = 2.8; h.mesh.rotation.y = 0; h.mesh.rotation.z = now / 600; }
    else if (isSlideHazard(k)) { h.holder.position.y += .06; }
    else if (k === 'drone') h.mesh.position.y = 2.2 + Math.sin(now / 300 + h.i) * .4;
    else if (k === 'asteroid' || k === 'meteor') { h.mesh.position.y = 2 + Math.sin(now / 400 + h.i) * .6; h.mesh.rotation.x = now / 500; h.mesh.rotation.y = now / 700; }
    else if (k === 'bale' || k === 'log' || k === 'boulder') { h.mesh.position.y = 1.4; h.mesh.rotation.x = -tick / 8; }
    else h.mesh.position.y = 1;
  });
  (FX.rocks || []).forEach(r => { r.rotation.x = now * r.userData.spin + r.userData.ph; r.rotation.y = now * r.userData.spin * .7; });
  if (FX.planet) FX.planet.rotation.y = now / 60000;
  FX.crystals.forEach(c => { c.position.y = c.userData.y0 + Math.sin(now / 900 + c.userData.ph) * 1.5; c.rotation.y = now / 1400 + c.userData.ph; });
  if (FX.chevTex) FX.chevTex.offset.y = -(now / 700) % 1;
  if (FX.atmo) {
    const a = FX.atmo, pa = a.geometry.attributes.position, arr = pa.array, k = FX.atmoKind;
    a.position.set(camera.position.x, camera.position.y - 20, camera.position.z);
    const f = Math.min(.05, dt || .016);
    for(let i=0,n=weatherCount(a,pa.count)*3;i<n;i+=3){
      if (k === 'snow') { arr[i + 1] -= 6 * f; arr[i] += Math.sin(now / 900 + i) * .02; }
      else if (k === 'rain') arr[i + 1] -= 60 * f;
      else if (k === 'embers') { arr[i + 1] += 3 * f; arr[i] += Math.sin(now / 700 + i) * .03; }
      else arr[i + 1] -= .6 * f;
      if (arr[i + 1] < 0) arr[i + 1] += 60; else if (arr[i + 1] > 60) arr[i + 1] -= 60;
    }
    pa.needsUpdate = true;
    if (k === 'stars') a.material.opacity = .6 + Math.sin(now / 300) * .25;
  }
  for (let j = FX.bursts.length - 1; j >= 0; j--) {
    const b = FX.bursts[j], age = (now - b.t0) / b.life;
    if (age >= 1) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); FX.bursts.splice(j, 1); continue; }
    const arr = b.pts.geometry.attributes.position.array, f = Math.min(.05, dt || .016);
    for (let i = 0; i < arr.length; i += 3) { b.vel[i + 1] -= 9 * f; arr[i] += b.vel[i] * f; arr[i + 1] += b.vel[i + 1] * f; arr[i + 2] += b.vel[i + 2] * f; }
    b.pts.geometry.attributes.position.needsUpdate = true;
    b.pts.material.opacity = 1 - age * age;
  }
  const k0=karts[0];
  FX.airRot=jumpTurn(s);
  if(k0&&FX.airRot)k0.rotation.y+=FX.airRot;
  /* Event flashes from state transitions. */
  const p = FX.prev || {};
  if (racing) {
    if ((s.rocket || 0) > 0 && !(p.rocket > 0) && s.tick <= 2) { fxText('ROCKET START!', '#ff8a3c', 1300); try { boostFx = 1; boostSound(); } catch (e) {} if (k0) fxBurst(k0.position.x, k0.position.y + .8, k0.position.z, LOW ? 40 : 80, 7, 700, .06); }
    if ((s.bog || 0) > 0 && !(p.bog > 0) && s.tick <= 2) fxText('WHEELSPIN!', '#ff4d4d', 900, true);
    if(k0&&!jumpReduced.matches&&PERF.effects>0){
      const launch=s.jumps>p.jumps,land=s.landings>p.landings,release=s.mini>p.mini+1;
      if(land||launch||release){
        const v=k0.position;
        fxBurst(v.x,v.y+.17,v.z,LOW?7:15,land?5:3,land?285:210,release?.49:land?.08:.54);
      }
    }
    if ((s.jumps||0)>(p.jumps||0)) {
      noiseBurst(.39,'bandpass',420,4100,.22);
      sweep(145,740,.32,'triangle',.14);
    }
    if ((s.tricks || 0) > (p.tricks || 0)) {
      noiseBurst(.22,'highpass',2700,800,.072);
      [659,988,1318].forEach((note,i)=>beep(note,.22,'sine',.12,i*.056));
      if (k0&&!jumpReduced.matches) fxBurst(k0.position.x, k0.position.y + .8, k0.position.z, LOW ? 18 : 38, 6, 420,.46); }
    if ((s.landings || 0) > (p.landings || 0)) { try { boostFx = 1; boostSound(); } catch (e) {} }
    if ((s.chevHits || 0) > (p.chevHits || 0)) { try { boostFx = Math.max(boostFx || 0, .7); boostSound(); } catch (e) {} }
    if ((s.ringHits || 0) > (p.ringHits || 0)) fxText('COSMIC RING!', '#7dfcff', 900, true);
    if ((s.hazardHits || 0) > (p.hazardHits || 0)) {
      const kk = HAZARD_KIND[trackIndex] || '';
      fxText(isSlideHazard(kk) ? 'SLIDE!' : 'HAZARD!', '#ff6a3d', 700, true);
    }
    const lapNo = Math.floor((s.distance || 0) / LAP_LENGTH);
    if ((s.laps || 3) === 3 && lapNo === 2 && FX.lapFw !== 2 && (p.distance || 0) < 2 * LAP_LENGTH) { FX.lapFw = 2; fxFireworks(); }
    FX.finFw = false;
  } else if (s.phase === 'finished' && !FX.finFw && p.phase === 'racing') { FX.finFw = true; fxFireworks(); }
  if (s.phase === 'ready') FX.lapFw = -1;
  FX.prev = {jumps:s.jumps,rocket: s.rocket, bog: s.bog, tricks: s.tricks, landings: s.landings, chevHits: s.chevHits, ringHits: s.ringHits, hazardHits: s.hazardHits, distance: s.distance, phase: s.phase};
}
window.__fx = () => ({track: FX.track, haz: FX.haz.length, atmo: FX.atmoKind, bursts: FX.bursts.length, air: state.air, tricks: state.tricks, chevHits: state.chevHits, rocket: state.rocket, launch: state.launch});


/* ------------------------------------------------------------------ Round 20
   Level 16 complete graphics + UI overhaul: purpose-built cosmic scenery (no
   city kit), prismatic road, curved neon rails, nebula sky, gas giant, star
   gates, crystal islands, veined asteroids, and a glass/iridescent HUD skin. */
(function cosmicCss() {
  const css = document.createElement('style');
  css.textContent = [
    'body.trk-cosmic #hud .hx-pos,body.trk-cosmic #hud .hx-lap,body.trk-cosmic #hud .hx-map,body.trk-cosmic #hud .hx-speed,body.trk-cosmic #hud .hx-score,body.trk-cosmic #hud .hx-cp,body.trk-cosmic #hud .hx-items{background:linear-gradient(135deg,rgba(30,12,70,.62),rgba(8,20,48,.55))!important;border:1.5px solid rgba(199,125,255,.75)!important;border-radius:16px!important;box-shadow:0 0 0 1px rgba(125,252,255,.25) inset,0 0 16px rgba(199,125,255,.45),0 0 28px rgba(125,252,255,.18)!important;-webkit-backdrop-filter:blur(8px) saturate(1.4);backdrop-filter:blur(8px) saturate(1.4)}',
    'body.trk-cosmic #hud .hx-map{animation:cosmicRim 6s linear infinite}',
    '@keyframes cosmicRim{0%{border-color:#c77dff}25%{border-color:#7dfcff}50%{border-color:#ff7ad9}75%{border-color:#ffd166}100%{border-color:#c77dff}}',
    'body.trk-cosmic #hud .hx-pos-num,body.trk-cosmic #hud .hx-lap-digits{background:linear-gradient(90deg,#ffd166,#ff7ad9,#c77dff,#7dfcff);-webkit-background-clip:text;background-clip:text;color:transparent!important;-webkit-text-fill-color:transparent;filter:drop-shadow(0 0 6px rgba(199,125,255,.7))}',
    'body.trk-cosmic #countdown{background:linear-gradient(180deg,#fff,#ffd166 30%,#ff7ad9 60%,#7dfcff);-webkit-background-clip:text;background-clip:text;color:transparent!important;-webkit-text-fill-color:transparent;filter:drop-shadow(0 0 18px rgba(199,125,255,.95)) drop-shadow(0 4px 0 rgba(20,0,60,.8))}',
  ].join('\n');
  document.head.appendChild(css);
})();
function fxGlowTex(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, inner); gr.addColorStop(.35, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function fxNebulaTex(seed, cols) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 34; i++) {
    const cx = 60 + rnd() * 392, cy = 50 + rnd() * 156, rad = 30 + rnd() * 90;
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    const col = cols[i % cols.length];
    gr.addColorStop(0, col + '55'); gr.addColorStop(1, col + '00');
    x.fillStyle = gr; x.fillRect(0, 0, 512, 256);
  }
  const fade = x.createRadialGradient(256, 128, 40, 256, 128, 250);
  x.globalCompositeOperation = 'destination-in';
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = fade; x.fillRect(0, 0, 512, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function fxPlanetTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  const bands = ['#2a0f5e', '#5a2aa8', '#8f4ad8', '#ff7ad9', '#ffb86b', '#c77dff', '#3a1a8a', '#7dfcff', '#5a2aa8', '#2a0f5e'];
  for (let y = 0; y < 256; y++) {
    const f = y / 256 * (bands.length - 1), i = Math.floor(f);
    const a = new THREE.Color(bands[i]), b = new THREE.Color(bands[Math.min(bands.length - 1, i + 1)]);
    a.lerp(b, f - i);
    x.fillStyle = '#' + a.getHexString(); x.fillRect(0, y, 512, 1);
  }
  x.globalAlpha = .18;
  for (let i = 0; i < 60; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#1a0638'; x.fillRect(0, (i * 37) % 256, 512, 1 + (i % 3)); }
  x.globalAlpha = .5; x.fillStyle = '#ff9ad8';
  x.beginPath(); x.ellipse(340, 150, 34, 14, 0, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function fxRingTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  for (let r = 256; r > 150; r -= 2) {
    const k = (256 - r) / 106;
    const a = (Math.sin(r * .9) * .3 + .55) * (1 - Math.abs(k - .5) * 1.4);
    x.strokeStyle = 'hsla(' + Math.round(280 + k * 120) + ',90%,75%,' + Math.max(0, a).toFixed(3) + ')';
    x.lineWidth = 2; x.beginPath(); x.arc(256, 256, r, 0, Math.PI * 2); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function fxAsteroidMesh(r, vein, seed) {
  const geo = new THREE.IcosahedronGeometry(r, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.78 + (((Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1 + 1) % 1) * 0.42;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .86, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: '#2b2738', roughness: .38, metalness: .85, flatShading: true, emissive: '#120a22', emissiveIntensity: .6}));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 18), new THREE.LineBasicMaterial({color: vein, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, toneMapped: false}));
  m.add(edges);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(r * .32, 0), new THREE.MeshBasicMaterial({color: vein, toneMapped: false}));
  core.position.set(r * .62, r * .2, 0); core.scale.y = 1.8; m.add(core);
  return m;
}
function fxCrystalCluster(seed, big) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.DodecahedronGeometry(big ? 4.2 : 3, 0), new THREE.MeshStandardMaterial({color: '#1c1830', roughness: .5, metalness: .7, flatShading: true}));
  base.scale.y = .55; g.add(base);
  const n = 4 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const am = (seed + i) % 2 === 0;
    const col = am ? '#b06bff' : '#29ffa0';
    const h = (big ? 7 : 5) * (0.6 + ((seed * 7 + i * 3) % 5) / 6);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(.9 + (i % 2) * .4, h, 6), new THREE.MeshStandardMaterial({color: col, emissive: col, emissiveIntensity: 1.1, roughness: .08, metalness: .2, transparent: true, opacity: .88, flatShading: true}));
    const a = i / n * Math.PI * 2;
    sp.position.set(Math.cos(a) * 1.4, 1.2 + h / 2, Math.sin(a) * 1.4);
    sp.rotation.set(Math.cos(a) * .35, 0, -Math.sin(a) * .35);
    g.add(sp);
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: fxGlowTex('rgba(200,140,255,.9)', 'rgba(41,255,160,.25)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  glow.scale.set(14, 14, 1); glow.position.y = 4; if (big) g.add(glow);
  return g;
}
function fxCosmic(g, T) {
  const lo = LOW;
  /* Nebula / aurora layers in the sky. */
  const nebCols = [['#8a3cff', '#22d3ff', '#ff3fa4'], ['#ffc94a', '#ff3fa4', '#8a3cff'], ['#00ffc8', '#3a7bff', '#c77dff'], ['#ff7ad9', '#ffd166', '#7dfcff']];
  for (let i = 0; i < (lo ? 3 : 5); i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: fxNebulaTex(i + 3, nebCols[i % 4]), transparent: true, opacity: .34, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
    const a = i / (lo ? 3 : 5) * Math.PI * 2 + .3;
    sp.position.set(Math.cos(a) * 640, 230 + (i % 3) * 60, Math.sin(a) * 640);
    sp.scale.set(560, 260, 1);
    sp.renderOrder = -5;
    g.add(sp);
  }
  /* Layered starfield: a dense faint layer and a sparse coloured bright layer. */
  for (const [N, size, sat] of [[lo ? 900 : 2200, 1.4, .15], [lo ? 160 : 380, 2.8, .7]]) {
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), cc = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const a = (i * 2.399963) % (Math.PI * 2), u = ((i * 0.618034) % 1) * 1.6 - .6, e = Math.acos(Math.max(-1, Math.min(1, u)));
      const r = 680 + (i % 7) * 6;
      pos[i * 3] = Math.sin(e) * Math.cos(a) * r; pos[i * 3 + 1] = Math.cos(e) * r * .85 + 60; pos[i * 3 + 2] = Math.sin(e) * Math.sin(a) * r;
      cc.setHSL((i * .137) % 1, sat, .85); col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({size, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .95, depthWrite: false, fog: false, toneMapped: false}));
    pts.frustumCulled = false; g.add(pts);
  }
  /* Ringed gas giant + luminous moon. */
  const planet = new THREE.Mesh(new THREE.SphereGeometry(78, 48, 32), new THREE.MeshStandardMaterial({map: fxPlanetTex(), emissiveMap: fxPlanetTex(), emissive: '#ffffff', emissiveIntensity: .55, roughness: .7, fog: false}));
  planet.position.set(430, 210, -470); planet.rotation.z = .35;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({map: fxGlowTex('rgba(199,125,255,.55)', 'rgba(255,122,217,.18)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  halo.scale.set(330, 330, 1); halo.position.copy(planet.position); halo.renderOrder = -4; g.add(halo);
  const ring = new THREE.Mesh(new THREE.RingGeometry(100, 160, 96), new THREE.MeshBasicMaterial({map: fxRingTex(), transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false}));
  ring.rotation.x = 1.25; ring.rotation.y = .25; planet.add(ring);
  g.add(planet); FX.planet = planet;
  const moon2 = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), new THREE.MeshStandardMaterial({color: '#bff8ff', emissive: '#3fd8ff', emissiveIntensity: .7, roughness: .9, fog: false}));
  moon2.position.set(-470, 170, 380); g.add(moon2);
  const mh = new THREE.Sprite(new THREE.SpriteMaterial({map: fxGlowTex('rgba(125,252,255,.7)', 'rgba(60,140,255,.2)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
  mh.scale.set(120, 120, 1); mh.position.copy(moon2.position); g.add(mh);
  /* Prismatic glass road: rainbow lanes plus a soft shimmer layer. */
  const segs = lo ? 220 : 400, across = 9;
  const pos = new Float32Array((segs + 1) * across * 3), col = new Float32Array((segs + 1) * across * 3), idx = [];
  const c = new THREE.Color();
  for (let s = 0; s <= segs; s++) {
    const d = s / segs * LAP_LENGTH;
    for (let a = 0; a < across; a++) {
      const k = a / (across - 1), lane = -10.3 + k * 20.6;
      const p = path(d, lane), o = (s * across + a) * 3;
      pos[o] = p.x; pos[o + 1] = (p.y || 0) + .05; pos[o + 2] = p.z;
      c.setHSL((k * .78 + d / LAP_LENGTH * 3) % 1, 1, .55);
      const edge = Math.min(k, 1 - k) < .08 ? 1.35 : 1;
      col[o] = c.r * edge; col[o + 1] = c.g * edge; col[o + 2] = c.b * edge;
      if (s < segs && a < across - 1) { const i0 = s * across + a; idx.push(i0, i0 + across, i0 + 1, i0 + 1, i0 + across, i0 + across + 1); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const road = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false}));
  road.renderOrder = 2; g.add(road);
  /* Glass underside so the road reads as a floating slab from any angle. */
  const under = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: '#6a3cff', transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false}));
  under.position.y = -1.1; g.add(under);
  /* Curved neon energy rails: one smooth tube per side, colour-cycling. */
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i < (lo ? 140 : 260); i++) { const p = path(i / (lo ? 140 : 260) * LAP_LENGTH, side * 10.9); pts.push(new THREE.Vector3(p.x, (p.y || 0) + .7, p.z)); }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const tube = new THREE.TubeGeometry(curve, lo ? 260 : 520, .2, 6, true);
    const tc = new Float32Array(tube.attributes.position.count * 3);
    const per = 7;
    for (let i = 0; i < tube.attributes.position.count; i++) { c.setHSL((Math.floor(i / per) / (lo ? 261 : 521) * 3) % 1, 1, .6); tc[i * 3] = c.r; tc[i * 3 + 1] = c.g; tc[i * 3 + 2] = c.b; }
    tube.setAttribute('color', new THREE.BufferAttribute(tc, 3));
    g.add(new THREE.Mesh(tube, new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false})));
    const glowTube = new THREE.Mesh(new THREE.TubeGeometry(curve, lo ? 40 : 360, .55, 6, true), new THREE.MeshBasicMaterial({color: '#c77dff', transparent: true, opacity: .18, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}));
    if (!lo) g.add(glowTube);
  }
  /* Star-gate arches over key stretches. */
  [40, 250, 520, 860, 1110].forEach((d, i) => {
    const gate = new THREE.Group();
    const hue = i / 5;
    const outer = new THREE.Mesh(new THREE.TorusGeometry(13.6, .55, 10, 64, Math.PI), new THREE.MeshBasicMaterial({color: new THREE.Color().setHSL(hue, 1, .6), toneMapped: false}));
    const inner = new THREE.Mesh(new THREE.TorusGeometry(12.4, .18, 8, 64, Math.PI), new THREE.MeshBasicMaterial({color: new THREE.Color().setHSL((hue + .3) % 1, 1, .7), toneMapped: false}));
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(13.6, 1.6, 8, 48, Math.PI), new THREE.MeshBasicMaterial({color: new THREE.Color().setHSL(hue, 1, .55), transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}));
    gate.add(outer, inner, halo2);
    for (const sx of [-1, 1]) {
      const pyl = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), new THREE.MeshStandardMaterial({color: '#1c1830', emissive: new THREE.Color().setHSL(hue, 1, .5), emissiveIntensity: 1, metalness: .8, roughness: .3, flatShading: true}));
      pyl.scale.y = 1.8; pyl.position.set(sx * 13.6, .8, 0); gate.add(pyl);
    }
    fxPlace(gate, d, 0, 0);
    g.add(gate);
  });
  /* Floating crystal islands. */
  for (let i = 0; i < (lo ? 10 : 22); i++) {
    const cl = fxCrystalCluster(i, i % 3 === 0);
    const d = (i * 557 + 90) % LAP_LENGTH, side = i % 2 ? 1 : -1, off = 24 + (i * 23) % 46;
    const p = path(d, side * off);
    cl.position.set(p.x, -4 + (i * 11) % 22, p.z); cl.rotation.y = i;
    cl.userData.y0 = cl.position.y; cl.userData.ph = i;
    g.add(cl); FX.crystals.push(cl);
  }
  /* Dark faceted asteroids with glowing crystal veins. */
  FX.rocks = [];
  for (let i = 0; i < (lo ? 10 : 24); i++) {
    const r = 2.5 + (i % 5) * 1.6;
    const m = fxAsteroidMesh(r, i % 3 === 0 ? '#ff7ad9' : i % 3 === 1 ? '#7dfcff' : '#29ffa0', i);
    const d = (i * 389 + 30) % LAP_LENGTH, side = i % 2 ? -1 : 1, off = 50 + (i * 31) % 110;
    const p = path(d, side * off);
    m.position.set(p.x, 8 + (i * 17) % 60, p.z);
    m.userData.spin = .0002 + (i % 4) * .00015; m.userData.ph = i;
    g.add(m); FX.rocks.push(m);
  }
}

/* Round 20: global HUD polish for every circuit - crisp glass cards tinted by
   the circuit accent, sharper numerals, a framed minimap. Phones keep the
   compact layout; only surfaces and borders change. */
(function hudPolishCss() {
  const css = document.createElement('style');
  css.textContent = [
    '#hud .hx-pos,#hud .hx-lap,#hud .hx-map,#hud .hx-speed,#hud .hx-score{border:1px solid color-mix(in srgb,var(--course,#c5fa4b) 55%,transparent)!important;box-shadow:0 0 0 1px rgba(255,255,255,.06) inset,0 6px 18px rgba(0,0,0,.35),0 0 12px color-mix(in srgb,var(--course,#c5fa4b) 28%,transparent)!important;-webkit-backdrop-filter:blur(6px) saturate(1.25);backdrop-filter:blur(6px) saturate(1.25)}',
    '#hud .hx-pos-num,#hud .hx-lap-digits,#hud .hx-speed-read{text-shadow:0 2px 0 rgba(0,0,0,.55),0 0 10px color-mix(in srgb,var(--course,#c5fa4b) 45%,transparent)}',
    '#hud .hx-map #minimap{image-rendering:auto;filter:drop-shadow(0 0 4px color-mix(in srgb,var(--course,#c5fa4b) 60%,transparent))}',
    '#countdown{text-shadow:0 0 18px color-mix(in srgb,var(--course,#ffd166) 70%,transparent),0 5px 0 rgba(0,0,0,.55)}'
  ].join('\n');
  document.head.appendChild(css);
})();

// Only inputs leave this client. Between snapshots extrapolate briefly, then
// reconcile toward the same authoritative distance and lane on every device.
function syncGrid(r,force=false){
  if (!force && state.phase!=='racing')return;
  const own=r.data.self;
  if(!own)return;
  const near=(a,b)=>force||!Number.isFinite(a)||Math.abs(a-b)>14?b:a+(b-a)*.52;
  const ahead=Math.min(.12,r.latency/1000);
  const list=r.peers;
  const last=state;
  state={...own,phase:'racing',distance:near(last.distance,own.distance+own.speed*ahead),
    lane:near(last.lane,own.lane),shots:r.data.shots.map(o=>({...o})),
    rivals:list.map((s,j)=>near(last.rivals[j],s.d+(s.time?0:s.v*ahead))),
    rivalLane:list.map((s,j)=>near(last.rivalLane[j],s.l)),
    rivalSpin:list.map(s=>s.spin),rivalStun:list.map(s=>s.spin),rivalItem:list.map(s=>s.item),
    rivalShield:list.map(s=>s.shield)};
  if(!force && own.pickups>last.pickups){popCrate();pickupSound();}
  if(!force && own.deliveries>last.deliveries){gateSound();cpFlash();}
  if(!force && own.spin>last.spin) crashSound(true);
  r.frames=0;
  if(force)stepFrom=null;
}
function predictGrid(steer){
  const r=online.room;
  if(++r.frames>12)return;
  state.distance=Math.min(3600,state.distance+state.speed/60);
  state.lane=clamp(state.lane+steer*.102,-10,10);
  state.tick++;
  r.peers.forEach((p,j)=>{if(!p.time)state.rivals[j]=Math.min(3600,state.rivals[j]+p.v/60)});
  for(const shot of state.shots)shot.d+=shot.spd/60;
}
showroom=showcase({
  rig:turntableRig,renderer:()=>dvRenderer,
  ready:async seats=>{await prepareModels(seats);unparkDriverView();if(!dvRenderer)initDriverView()},
  restore:()=>restoreDriverView()
});
online=privateRace({
  racers,
  hideStage:()=>showroom.close(),
  lineup(r,d){
    const lobby=d.phase==='lobby',ended=d.phase==='results';
    if(!lobby&&!ended){showroom.close();return}
    if(lobby){r.paid=false;r.xp=0;$('netRoom').querySelector('.xpGain')?.remove()}
    const positions=d.seats.map((s,i)=>({...s,you:i===d.index}));
    if(ended){
      positions.sort((a,b)=>a.rank-b.rank);
      if(!r.paid){
        r.paid=true;const me=d.seats[d.index];awardOnline(me,d.seats);
        r.xp=me.time?tour.reward(me.rank,me.driver):0;
        if(me.time)finishSound();
        progress($('netRoom'),r.xp,tour.read());
      }
    }
    showroom.render($('netStage'),lobby?positions:positions.slice(0,3),ended,r.xp);
  },
  pick:()=>({name:driverSpec(selected).name,driver:selected,kart:kartPick,track:trackIndex}),
  track:i=>trackInfo[i].name,prime:primeAudio,
  async prepare(track,seats){
    exitDaily();selectTrack(track,true);
    // Warm the predicted CPU seats as well as the humans while the lobby is open.
    const grid=seats.slice();
    while(grid.length<6){
      let driver=grid.length;
      while(grid.some(p=>p.driver===driver))driver=(driver+1)%15;
      grid.push({driver,kart:driver});
    }
    await Promise.all([init(),prepareModels(grid)]);
    if(worldTrack!==track)buildWorld();
    if(renderer.compileAsync&&world.prepared!==true){
      if(FX.world!==world)fxBuild();
      try{await renderer.compileAsync(scene,camera);world.prepared=true}catch{}
    }
  },
  start(r){
    rivalsInfo=r.peers.map(p=>({name:p.name,color:driverSpec(p.driver).accent}));
    r.frames=0;
    $('start').click();
  },
  sync:syncGrid,
  stop(){garage();rivalsInfo=S.rivals;},
  reset(track){
    rivalsInfo=S.rivals;
    if(running||counting)garage();
    if(track!==trackIndex)selectTrack(track,true);
    if(new URLSearchParams(location.search).has('room'))history.replaceState(null,'',location.pathname);
  }
});

installCloud();
const tour=installTour({
 quickRace:online.quickRace,
 tracks:trackInfo,config:TRACKS,accents:COURSE_ACCENTS,storage,racers,
 pick:()=>Number(selected),open:driverUnlocked,select:selectDriver,spin:spinTurntable,
 track:()=>trackIndex,stars:()=>({stars:careerTotal(),gold:careerGoldCount(),rank:careerRank(),
 trophies:trackInfo.map((_,i)=>i).filter(i=>career.stars[i]?.place)})
});

installBay({ghost:()=>{exitDaily();episode={ghost:true,old:trackIndex};$('start').click()},refresh:()=>paintDriverView(selected),tracks:trackInfo,racers,driver:()=>Number(selected),kart:()=>Number(kartPick),canDrive:driverUnlocked,select:selectDriver,resize:()=>{warmNeighbors(selected);if(!dvCurrent){$('driverCanvas').classList.add('warmingModel');$('bayRig').style.setProperty('--pendingPilot','url(/assets/story/actor'+Number(selected)+'.webp)')}restoreDriverView?.();if(dvRenderer&&dvCurrent)dvRenderer.render(dvScene,dvCamera)},angle:()=>{dvAngle=-.55;dvSpinT=0},current:()=>trackIndex,open:circuitUnlocked,need:circuitRequirement,max:CAREER_CEILING,gold:careerGold,total:careerTotal,stars:careerStars,place:i=>career.stars[i]?.place?1:career.stars[i]?.podium||4,race:i=>{exitDaily();selectTrack(i);$("start").click()}});
coursePicker({tracks:trackInfo,accents:COURSE_ACCENTS,current:()=>trackIndex,pick:i=>selectTrack(i),
  open:circuitUnlocked,need:circuitRequirement,stars:careerStars,driver:()=>driverSpec(selected).name});

pit=pitlane({
 index:()=>trackIndex,name:()=>trackInfo[trackIndex].name,
 prepare:async()=>{
   await init();
   if(worldTrack!==trackIndex)buildWorld();
   if(FX.world!==world)fxBuild();
   for(const k of karts)k.visible=false;
   return {renderer,scene,world,path,fx:FX};
 }
});
