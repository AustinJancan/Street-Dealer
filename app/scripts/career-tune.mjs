import {setup, applyAction, viewFor} from '../src/logic.js';

function race(track, policy) {
  let s = setup(['you']);
  s = applyAction(s, 'you', {type: 'select', track, driver: 0});
  s = applyAction(s, 'you', {type: 'start'});
  let guard = 0;
  while (s.phase !== 'finished' && guard++ < 60 * 600) {
    s = applyAction(s, 'you', policy(s, guard));
  }
  return {time: s.tick / 60, deliveries: s.deliveries, pickups: s.pickups, position: s.position, score: s.score};
}

/* A tidy line: hold the centre, full throttle, drift through the corners. */
const clean = (s) => ({
  type: 'drive',
  steer: Math.max(-1, Math.min(1, -s.lane / 6)),
  throttle: 1, brake: false, drift: Math.abs(s.lane) > 2.5, boost: false
});

/* A scrappy line: wander a little, sometimes brake, so the target is not set
   from a perfect run. */
const scrappy = (s, i) => ({
  type: 'drive',
  steer: Math.sin(i / 40) * 0.8,
  throttle: i % 90 < 70 ? 1 : 0.4, brake: i % 90 >= 70, drift: false, boost: false
});

for (let t = 0; t < 6; t++) {
  const a = race(t, clean);
  const b = race(t, scrappy);
  console.log(`track ${t}: clean ${a.time.toFixed(1)}s pos ${a.position} gates ${a.deliveries} crates ${a.pickups} score ${a.score} | scrappy ${b.time.toFixed(1)}s pos ${b.position} gates ${b.deliveries} crates ${b.pickups}`);
}
