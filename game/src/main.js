// Balap Becak Turbo — game loop: title, countdown, race, finish.
// ?shot=start|race|finish stages a deterministic screenshot scene instead
// of the interactive game; ?seed=N picks the world seed (default 1).
import { STEP, VIEW } from './config.js';
import { createWorld, playerOf, stepWorld } from './world.js';
import { drawGame } from './render.js';
import { makeRenderer } from './render.js';
import { makeInput } from './input.js';
import { makeSound } from './sound.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const renderer = makeRenderer(canvas);
const input = makeInput(canvas);
const sound = makeSound();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;

let world = createWorld(seed);
let screen = 'title'; // title | countdown | race | finish
let countdownLeft = 0;
let countdownShown = '';
let lastCountSecond = -1;

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function startRace() {
  world = createWorld(seed);
  screen = 'countdown';
  countdownLeft = 3.999;
  lastCountSecond = -1;
  sound.unlock();
  setStatus('Balapan dimulai! Tiga putaran mengelilingi Sirkuit Kampung.');
}

function step(dt) {
  if (input.consumeMute()) sound.setMuted(!sound.muted);
  if (screen === 'title') {
    if (input.consumeConfirm()) { startRace(); return; }
    stepWorld(world, { up: false, down: false, left: false, right: false }, dt);
    return;
  }
  if (screen === 'countdown') {
    countdownLeft -= dt;
    const n = Math.ceil(countdownLeft);
    const label = countdownLeft <= 0 ? 'GO!' : String(n);
    if (n !== lastCountSecond) {
      lastCountSecond = n;
      sound.count(countdownLeft <= 0);
    }
    countdownShown = label;
    if (countdownLeft <= 0) {
      screen = 'race';
      setStatus('GO! Gas!');
    }
    return;
  }
  if (screen === 'race') {
    stepWorld(world, input, dt);
    const player = playerOf(world);
    sound.engine(Math.min(1, Math.abs(player.speed) / 430));
    for (const e of world.events.splice(0)) {
      if (e.kind === 'jamu') sound.jamu();
      if (e.kind === 'pothole') sound.pothole();
      if (e.kind === 'chicken') sound.chicken();
      if (e.kind === 'lap') { sound.lap(); setStatus(`Putaran ${e.lap} dari 3!`); }
      if (e.kind === 'finish') { sound.finish(); sound.engineOff(); setStatus(`Finish! Waktu ${world.time.toFixed(1)} detik.`); }
    }
    if (world.over) screen = 'finish';
    return;
  }
  if (screen === 'finish') {
    sound.engineOff();
    if (input.consumeConfirm()) {
      world = createWorld(seed);
      screen = 'title';
      setStatus('Balap Becak Turbo. Tekan Enter untuk mulai.');
    }
  }
}

// Screenshot mode: stage the scene once, draw it, stop.
const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, seed);
  world = staged.world;
  screen = staged.screen;
  drawGame(renderer, world, screen, '');
  setStatus(`Balap Becak Turbo — adegan ${shot}.`);
} else {
  setStatus('Balap Becak Turbo. Tekan Enter untuk mulai.');
  let acc = 0, last = performance.now();
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) { step(STEP); acc -= STEP; }
    drawGame(renderer, world, screen, screen === 'countdown' ? countdownShown : '');
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // Keep the canvas the size of the window.
  const resize = () => {
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
  };
  window.addEventListener('resize', resize);
}
