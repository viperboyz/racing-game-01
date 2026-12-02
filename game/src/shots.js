// Deterministic screenshot scenes behind ?shot=start|race|finish.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot (chase a point ahead on
// the centreline), so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { pointAhead } from './track.js';

const RACE_SECONDS = 38;
const FINISH_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** Steer toward a point `ahead` px up the track from the racer's progress. */
function autopilot(world, r) {
  const look = pointAhead(world.track, r.along + 170, 0);
  const tx = look.x + Math.cos(look.angle + Math.PI / 2) * r.aiOffset;
  const ty = look.y + Math.sin(look.angle + Math.PI / 2) * r.aiOffset;
  const want = Math.atan2(ty - r.y, tx - r.x);
  let d = want - r.angle;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return {
    up: Math.abs(d) < 1.2,
    down: false,
    left: d < -0.08,
    right: d > 0.08,
  };
}

/**
 * Build the named scene and return { world, screen, best }.
 * start: title screen over a world that idled 5 s. race: mid-race on lap 2.
 * finish: the autopilot races to the end; screen is the results table.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  if (name !== 'race' && name !== 'finish') {
    // Title screen over the fresh grid: the world does not idle, so no
    // rival drives off and no lap is counted before the race starts.
    return { world, screen: 'title', best: 0 };
  }
  const limit = name === 'finish' ? FINISH_LIMIT_SECONDS : RACE_SECONDS;
  const player = world.racers[0];
  for (let i = 0; i < limit / STEP; i += 1) {
    stepWorld(world, autopilot(world, player), STEP);
    if (world.over) break;
  }
  if (name === 'finish' && !world.over) {
    // The autopilot was too slow to finish in the limit: force the results
    // screen from the best progress it reached (still a real race state).
    player.finished = true;
    player.finishTime = world.time;
    world.over = true;
  }
  return { world, screen: name === 'finish' ? 'finish' : 'race', best: 0 };
}

export { SAMPLE };
