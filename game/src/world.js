// Balap Becak Turbo — race state: car physics, AI rivals, jamu turbo,
// potholes, crossing chickens, laps and positions.
import { CAR, COLORS, PICKUPS, RACE, ROAD } from './config.js';
import { buildTrack, nearestOnTrack, pointAhead } from './track.js';
import { makeRng } from './random.js';

const NAMES = ['Kamu', 'Bang Dul', 'Mbak Sari', 'Pakde Slamet'];
const GRID_LATERAL = [-26, 26, -26, 26];

export function createWorld(seed) {
  const track = buildTrack();
  const rng = makeRng(seed);
  const start = pointAhead(track, 0, 0);
  const racers = [];
  for (let i = 0; i < RACE.racers; i += 1) {
    const back = 60 + Math.floor(i / 2) * 70;
    const lat = GRID_LATERAL[i];
    const a = start.angle + Math.PI;
    const x = start.x + Math.cos(a) * back + Math.cos(start.angle + Math.PI / 2) * lat;
    const y = start.y + Math.sin(a) * back + Math.sin(start.angle + Math.PI / 2) * lat;
    racers.push({
      name: NAMES[i], color: i === 0 ? COLORS.player : COLORS.rivals[i - 1],
      x, y, angle: start.angle, speed: 0, lap: 1, along: 0, prevAlong: 0,
      hint: 0, passedHalf: false, turbo: 0, spin: 0, shake: 0,
      finished: false, finishTime: 0, aiOffset: (rng() - 0.5) * 44,
      aiSpeed: 0.86 + rng() * 0.12, potholeCool: 0, isPlayer: i === 0,
    });
  }
  // Seed each racer's progress from its grid spot (just behind the line):
  // without this, `along` starts at 0 while the car sits near the end of
  // the loop, and the first crossing would wrongly count a lap.
  for (const r of racers) {
    const near = nearestOnTrack(track, r.x, r.y, 0);
    r.along = near.along;
    r.prevAlong = near.along;
    r.hint = near.index;
  }
  const pickups = [];
  const jamuSpots = [0.08, 0.22, 0.38, 0.55, 0.68, 0.86];
  for (const f of jamuSpots) {
    const p = pointAhead(track, f * track.length, 0);
    const lat = (rng() - 0.5) * 56;
    pickups.push({ kind: 'jamu', x: p.x + Math.cos(p.angle + Math.PI / 2) * lat, y: p.y + Math.sin(p.angle + Math.PI / 2) * lat, active: true, timer: 0 });
  }
  for (let i = 0; i < PICKUPS.pothole; i += 1) {
    const f = rng();
    const p = pointAhead(track, f * track.length, 0);
    const lat = (rng() - 0.5) * 70;
    pickups.push({ kind: 'pothole', x: p.x + Math.cos(p.angle + Math.PI / 2) * lat, y: p.y + Math.sin(p.angle + Math.PI / 2) * lat, active: true, timer: 0 });
  }
  const chickens = [];
  for (let i = 0; i < PICKUPS.chicken; i += 1) {
    const f = rng();
    const p = pointAhead(track, f * track.length, 0);
    chickens.push({ x: p.x + (rng() - 0.5) * 200, y: p.y + (rng() - 0.5) * 200, angle: rng() * Math.PI * 2, speed: 34 + rng() * 20, turnIn: 1 + rng() * 2, flee: 0 });
  }
  return {
    track, rng, racers, pickups, chickens,
    time: 0, over: false, winner: null,
    events: [], // { kind: 'jamu' | 'pothole' | 'chicken' | 'lap' | 'finish', at }
  };
}

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function stepRacer(world, r, input, dt) {
  const { track } = world;
  let throttle = 0, brake = false, steer = 0;
  if (r.spin > 0) {
    r.spin -= dt;
  } else if (r.isPlayer && input) {
    throttle = input.up ? 1 : 0;
    brake = input.down;
    steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    if (input.down && r.speed < 5) throttle = -0.5; // reverse
  } else if (!r.isPlayer) {
    // AI: chase a point ahead on the centreline, at its own lateral offset.
    const look = pointAhead(track, r.along + 150, 0);
    const tx = look.x + Math.cos(look.angle + Math.PI / 2) * r.aiOffset;
    const ty = look.y + Math.sin(look.angle + Math.PI / 2) * r.aiOffset;
    const want = Math.atan2(ty - r.y, tx - r.x);
    const d = angDiff(want, r.angle);
    steer = Math.max(-1, Math.min(1, d * 2.2));
    throttle = 1;
    if (Math.abs(d) > 0.9) throttle = 0.35; // slow for a sharp turn
  }
  const maxSpeed = (r.turbo > 0 ? CAR.turboMaxSpeed : CAR.maxSpeed) * (r.isPlayer ? 1 : r.aiSpeed);
  if (throttle > 0) r.speed += CAR.accel * throttle * dt;
  if (throttle < 0) r.speed += CAR.accel * throttle * dt * 0.6;
  if (brake) r.speed -= CAR.brake * dt;
  r.speed -= r.speed * CAR.drag * dt;
  if (r.turbo > 0) r.turbo -= dt;
  const near = nearestOnTrack(track, r.x, r.y, r.hint);
  r.hint = near.index;
  const offroad = Math.abs(near.lateral) > ROAD.halfWidth;
  if (offroad) {
    r.speed -= r.speed * CAR.offroadDrag * dt;
    if (r.speed > CAR.offroadMaxSpeed) r.speed = Math.max(CAR.offroadMaxSpeed, r.speed - 260 * dt);
    if (Math.abs(near.lateral) > ROAD.halfWidth + 42) {
      // Shoved back onto the road shoulder, speed cut.
      const push = near.lateral > 0 ? -1 : 1;
      r.x += Math.cos(near.angle + Math.PI / 2) * push * 26;
      r.y += Math.sin(near.angle + Math.PI / 2) * push * 26;
      r.speed *= 0.6;
    }
  }
  if (r.speed > maxSpeed) r.speed = maxSpeed;
  if (r.speed < -CAR.reverseMax) r.speed = -CAR.reverseMax;
  const spd = Math.abs(r.speed);
  r.angle += steer * CAR.steer * dt * Math.min(1, spd / 120) * (r.speed < 0 ? -1 : 1);
  r.x += Math.cos(r.angle) * r.speed * dt;
  r.y += Math.sin(r.angle) * r.speed * dt;
  // Lap tracking: a wrap past the start line counts only after mid-track,
  // and mid-track only counts when actually driven past (not from the grid).
  r.prevAlong = r.along;
  r.along = near.along;
  if (r.prevAlong < track.length * 0.5 && r.along >= track.length * 0.5) r.passedHalf = true;
  if (r.prevAlong > track.length * 0.75 && r.along < track.length * 0.25 && r.passedHalf) {
    r.lap += 1;
    r.passedHalf = false;
    if (r.isPlayer) world.events.push({ kind: 'lap', at: world.time, lap: r.lap });
    if (r.lap > RACE.laps && !r.finished) {
      r.finished = true;
      r.finishTime = world.time;
      if (r.isPlayer) {
        world.events.push({ kind: 'finish', at: world.time });
        world.over = true;
        world.winner = r;
      }
    }
  }
  if (r.shake > 0) r.shake -= dt;
  if (r.potholeCool > 0) r.potholeCool -= dt;
}

function stepPickups(world, dt) {
  for (const p of world.pickups) {
    if (!p.active) {
      p.timer -= dt;
      if (p.timer <= 0) p.active = true;
      continue;
    }
    if (p.kind !== 'jamu') continue;
    for (const r of world.racers) {
      if (r.finished) continue;
      const dx = r.x - p.x, dy = r.y - p.y;
      if (dx * dx + dy * dy < 34 * 34) {
        r.turbo = CAR.turboSeconds;
        p.active = false; p.timer = 8;
        if (r.isPlayer) world.events.push({ kind: 'jamu', at: world.time });
        break;
      }
    }
  }
  // Potholes: slow + shake, one hit per second per racer.
  for (const p of world.pickups) {
    if (p.kind !== 'pothole') continue;
    for (const r of world.racers) {
      if (r.potholeCool > 0 || r.finished) continue;
      const dx = r.x - p.x, dy = r.y - p.y;
      if (dx * dx + dy * dy < 26 * 26) {
        r.speed *= 0.55;
        r.shake = 0.35;
        r.potholeCool = 1;
        if (r.isPlayer) world.events.push({ kind: 'pothole', at: world.time });
      }
    }
  }
}

function stepChickens(world, dt) {
  const { rng } = world;
  for (const c of world.chickens) {
    c.turnIn -= dt;
    if (c.turnIn <= 0) { c.angle += (rng() - 0.5) * 2.2; c.turnIn = 1 + rng() * 2; }
    if (c.flee > 0) c.flee -= dt;
    const sp = c.flee > 0 ? c.speed * 3.2 : c.speed;
    c.x += Math.cos(c.angle) * sp * dt;
    c.y += Math.sin(c.angle) * sp * dt;
    if (c.x < 60) { c.x = 60; c.angle = Math.PI - c.angle; }
    if (c.x > 2340) { c.x = 2340; c.angle = Math.PI - c.angle; }
    if (c.y < 60) { c.y = 60; c.angle = -c.angle; }
    if (c.y > 1500) { c.y = 1500; c.angle = -c.angle; }
    for (const r of world.racers) {
      if (r.finished || r.spin > 0) continue;
      const dx = r.x - c.x, dy = r.y - c.y;
      if (dx * dx + dy * dy < 30 * 30) {
        r.spin = 0.8;
        r.speed *= 0.4;
        c.flee = 1.2;
        c.angle = Math.atan2(-dy, -dx) + (rng() - 0.5);
        if (r.isPlayer) world.events.push({ kind: 'chicken', at: world.time });
      }
    }
  }
}

function collideRacers(world) {
  const rs = world.racers;
  for (let i = 0; i < rs.length; i += 1) {
    for (let j = i + 1; j < rs.length; j += 1) {
      const a = rs[i], b = rs[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 44 * 44 && d2 > 0.01) {
        const d = Math.sqrt(d2), push = (44 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.92; b.speed = avg * 0.92;
      }
    }
  }
}

export function stepWorld(world, input, dt) {
  world.time += dt;
  for (const r of world.racers) stepRacer(world, r, r.isPlayer ? input : null, dt);
  stepPickups(world, dt);
  stepChickens(world, dt);
  collideRacers(world);
}

/** Rank 1..4 by progress (finished racers first, by finish time). */
export function positions(world) {
  const L = world.track.length;
  // Total progress: on lap 1, an `along` past mid-track means the car is
  // still on the grid behind the line, so it counts as negative progress.
  const progress = (r) => {
    const p = (r.lap - 1) * L + r.along;
    return r.lap === 1 && r.along > L * 0.5 ? r.along - L : p;
  };
  const score = (r) => (r.finished ? 1e9 - r.finishTime * 1000 : progress(r));
  return [...world.racers].sort((a, b) => score(b) - score(a));
}

export function playerOf(world) {
  return world.racers[0];
}
