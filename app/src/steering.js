// Map a thumb to normalized steering. All distances are CSS pixels.
export function steeringRange(width, height, sensitivity, stick = false) {
  const shortest = Math.min(width, height);
  const full = stick ? 44 : Math.max(28, Math.min(40, Math.round(shortest * .077)));
  // Sensitivity changes the travel, so even the lowest setting can fully turn.
  return full / Math.max(.6, Math.min(1.5, sensitivity));
}

export function startSteering(input, x) {
  input.center = x;
  input.lock = 0;
  input.peak = x;
  input.full = 0;
}

export function moveSteering(input, x, width, range, stick = false) {
  // Keep a small fixed neutral zone for aiming. Near a screen edge compress
  // only the short side so a left-handed player can still get full left.
  const dead = stick ? 5 : 3;
  if (input.lock) {
    const back = input.lock * (input.peak - x);
    if (back <= 0) {
      input.peak = x;
      return input.lock;
    }
    // After full lock, ignore overtravel. Unwind from the thumb's farthest
    // point, even if the thumb slid well beyond the original steering range.
    const overshoot = Math.max(0, Math.abs(input.peak - input.center) - input.full);
    const minReturn = stick ? input.full : Math.min(input.full, Math.max(12, range * .56));
    const release = Math.max(minReturn, input.full - overshoot * .6);
    if (back < release) {
      return input.lock * Math.min(1, (release - back) / (release - 2));
    }
    input.center = input.peak - input.lock * release;
    input.lock = 0;
  }
  const dx = x - input.center;
  const distance = Math.abs(dx);
  if (distance <= dead) return 0;
  const dir = Math.sign(dx);
  const space = dir < 0 ? input.center : width - input.center;
  const full = Math.min(range, Math.max(dead + 5, space - 9));
  if (distance >= full) {
    input.lock = dir;
    input.peak = x;
    input.full = full;
    return dir;
  }
  return dir * Math.pow((distance - dead) / (full - dead), .82);
}
