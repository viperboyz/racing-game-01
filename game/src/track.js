// The kampung circuit: a closed Catmull-Rom loop sampled into a centreline,
// with progress lookup (nearest sample) and off-track tests for the physics.
import { TRACK_POINTS } from './config.js';
import { makeRng, pick } from './random.js';
import { COLORS } from './config.js';

const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  // Cumulative distance along the loop; length = total.
  const dist = [0];
  for (let i = 1; i <= samples.length; i += 1) {
    const a = samples[i - 1], b = samples[i % samples.length];
    dist.push(dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = dist[samples.length];
  // Decorations placed off the road, seeded so every run looks the same.
  const rng = makeRng(20261203);
  const houses = [], trees = [];
  for (let i = 0; i < 46; i += 1) {
    const s = Math.floor(rng() * samples.length);
    const [x, y] = samples[s];
    const side = rng() < 0.5 ? -1 : 1;
    const off = 110 + rng() * 260;
    const ang = Math.atan2(samples[(s + 1) % samples.length][1] - y, samples[(s + 1) % samples.length][0] - x) + (side * Math.PI) / 2;
    const hx = x + Math.cos(ang) * off, hy = y + Math.sin(ang) * off;
    if (hx < 40 || hy < 40 || hx > 2320 || hy > 1560) continue;
    if (rng() < 0.45) houses.push({ x: hx, y: hy, w: 46 + rng() * 30, h: 36 + rng() * 22, color: pick(rng, COLORS.house), roof: pick(rng, COLORS.roof), rot: 0 });
    else trees.push({ x: hx, y: hy, r: 12 + rng() * 10 });
  }
  return { samples, dist, length, houses, trees };
}

/** Nearest centreline sample to (x, y): returns { index, dist, along, lateral }. */
export function nearestOnTrack(track, x, y, hintIndex) {
  const { samples, dist, length } = track;
  const n = samples.length;
  // Search a window around the hint first (cars move little per step); fall back to full scan.
  let best = -1, bestD2 = Infinity;
  const window = 60;
  const scan = (from, to) => {
    for (let i = from; i < to; i += 1) {
      const idx = ((i % n) + n) % n;
      const dx = samples[idx][0] - x, dy = samples[idx][1] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = idx; }
    }
  };
  if (hintIndex !== undefined) scan(hintIndex - window, hintIndex + window);
  if (best < 0 || bestD2 > 90 * 90) scan(0, n);
  const a = samples[best], b = samples[(best + 1) % n];
  const abx = b[0] - a[0], aby = b[1] - a[1];
  const segLen2 = abx * abx + aby * aby;
  let t = segLen2 === 0 ? 0 : ((x - a[0]) * abx + (y - a[1]) * aby) / segLen2;
  t = Math.max(0, Math.min(1, t));
  const along = (dist[best] + t * Math.hypot(abx, aby)) % length;
  const px = a[0] + abx * t, py = a[1] + aby * t;
  const nx = x - px, ny = y - py;
  const roadAng = Math.atan2(aby, abx);
  const lateral = nx * Math.cos(roadAng + Math.PI / 2) + ny * Math.sin(roadAng + Math.PI / 2);
  return { index: best, dist: Math.hypot(nx, ny), along, lateral, angle: roadAng };
}

/** Point on the centreline `ahead` px past `along`, plus its heading. */
export function pointAhead(track, along, ahead) {
  const { samples, dist, length } = track;
  const target = (along + ahead) % length;
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (dist[mid] < target) lo = mid + 1; else hi = mid;
  }
  const i = Math.max(0, lo - 1);
  const a = samples[i], b = samples[(i + 1) % samples.length];
  return { x: a[0], y: a[1], angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}
