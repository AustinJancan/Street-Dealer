// Fixed 60 Hz lateral response. Record the resulting steering input so server
// validation and older replays keep using the same drive rules.
export function traction(prev, steer, speed, drifting, ice, air) {
  const slip = Math.min(1, speed / 70);
  const chase = air ? .10 : ice ? .15 : drifting ? .23 : .48;
  const response = prev * steer < 0 && !air ? .55 : 1 - (1 - chase) * slip;
  const next = prev + (steer - prev) * response;
  return Math.abs(next) < .0005 ? 0 : next;
}

// The simulation stays at 60 Hz. These profiles only govern rendering.
// Tier 0 is reserved for busy frames, even for a manually chosen profile.
export const qualityLevels = [
  {mirror:10,crowd:12,particles:.35},
  {mirror:15,crowd:20,particles:.6},
  {mirror:30,crowd:30,particles:.82},
  {mirror:60,crowd:60,particles:1}
];

export function renderPlan(mode,touch,width,height,density) {
  const ceiling=mode==='performance'?1:mode==='ultra'?3:2;
  const level=mode==='auto'&&touch?1:ceiling;
  const maxPixels=(touch?[0,460000,960000,3600000]:[0,1500000,2600000,8294400])[ceiling];
  const cap=Math.max(touch ? .85 : 1,Math.min(!touch&&mode==='ultra'?Math.max(density||1,2):density||1,
    (touch?[0,1,1.2,3]:[0,1,1.35,3])[ceiling],
    Math.sqrt(maxPixels/Math.max(1,width*height))));
  return {mode,cap,ceiling,level,effects:level,frames:0,acc:0,late:0,streak:0,recovery:10};
}

export function sceneRatio(level,touch,cap){
  return Math.min(cap,(touch?[.85,1,1.2,3]:[1,1,1.35,3])[level]);
}

// One bad window cuts decorative work immediately. Only resize the drawing
// buffer if slow frames persist. Require sustained headroom before moving up.
export function adapt(m,dt,ratio,touch,cap) {
  if(dt<=0||!Number.isFinite(dt))return ratio;
  m.acc+=Math.min(.1,dt);
  m.frames++;
  if(dt>.023)m.late=(m.late||0)+1;
  if(m.acc<.55)return ratio;
  const fps=m.frames/m.acc, missed=(m.late||0)/m.frames;
  m.frames=m.acc=m.late=0;
  m.ceiling??=3;
  m.level??=m.ceiling;
  m.effects??=m.level;
  m.recovery??=10;
  const slow=fps<53||missed>.13;
  const stable=fps>57&&missed<.04;
  m.streak=slow?Math.min(0,m.streak)-1:stable?Math.max(0,m.streak)+1:0;
  if(m.streak===-1)m.effects=Math.max(0,m.level-1);
  if(m.streak<=-2){
    m.streak=0;
    if(m.level===0)return ratio;
    m.effects=--m.level;
    m.recovery=Math.min(28,m.recovery+3);
  }else if(m.streak>=m.recovery){
    m.streak=0;
    if(m.effects<m.level){m.effects=m.level;return ratio}
    if(m.level===m.ceiling)return ratio;
    m.effects=++m.level;
  }else return ratio;
  return sceneRatio(m.level,touch,cap);
}
