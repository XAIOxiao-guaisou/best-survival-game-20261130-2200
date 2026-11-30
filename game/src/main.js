// Emberfall Vale — boot and the frame loop.
// One job: own the canvas, run the sim, and hand shots their single frame.
import { VIEW_H, VIEW_W } from './config.js';
import { createGame, stepGame } from './sim.js';
import { cameraFor, renderGame } from './render.js';
import { createInput } from './input.js';
import { initAudio, playEvent, toggleMute } from './audio.js';
import { stageShot } from './shots.js';
import { RECIPE_ORDER, ITEM_ORDER, FOODS } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 7;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
  return scale;
}

if (shotName) {
  // One staged frame, then still: the screenshot tool reads __shotReady.
  const state = stageShot(shotName, seed);
  const scale = fitCanvas();
  const cam = cameraFor(state, { w: VIEW_W, h: VIEW_H });
  renderGame(ctx, state, { w: VIEW_W, h: VIEW_H }, cam);
  document.title = `Emberfall Vale — ${shotName}`;
  window.__shotReady = true;
} else {
  let state = createGame(seed);
  let scale = fitCanvas();
  window.addEventListener('resize', () => { scale = fitCanvas(); });
  const input = createInput(canvas);
  let last = performance.now();
  let paused = false;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const cam = cameraFor(state, { w: VIEW_W, h: VIEW_H });
    const intent = input.read(cam, scale);

    if (intent.mute) toggleMute();
    if (intent.restart && (state.screen === 'over' || state.screen === 'win')) {
      state = createGame(seed);
    }
    if (intent.pause && state.screen === 'play') paused = !paused;

    if (state.screen === 'title' && intent.clicked) {
      state.screen = 'play';
      initAudio();
    } else if (state.screen === 'play' && !paused) {
      if (intent.craftToggle) state.craftOpen = !state.craftOpen;
      if (intent.craftKey !== null && state.craftOpen) {
        const id = RECIPE_ORDER[intent.craftKey - 1];
        if (id) stepGame(state, { craft: id }, 0);
      } else if (intent.eatKey !== null && !state.craftOpen) {
        const item = ITEM_ORDER[intent.eatKey - 1];
        if (item && FOODS[item]) stepGame(state, { eat: item }, 0);
      }
      // Crafting panel clicks.
      if (intent.clicked && state.craftOpen) {
        const x = intent.clickX;
        const y = intent.clickY;
        const px = VIEW_W - 360 - 16;
        const py = 96;
        if (x > px && x < px + 360 && y > py + 40 && y < py + 40 + RECIPE_ORDER.length * 52) {
          const idx = Math.floor((y - py - 40) / 52);
          const id = RECIPE_ORDER[idx];
          if (id) stepGame(state, { craft: id }, 0);
          intent.attack = false;
          intent.place = null;
        }
      }
      // Clicks inside the hotbar eat.
      if (intent.clicked && !state.craftOpen) {
        const slot = 52;
        const gap = 6;
        const total = ITEM_ORDER.length * slot + (ITEM_ORDER.length - 1) * gap;
        const hx = (VIEW_W - total) / 2;
        const hy = VIEW_H - slot - 16;
        if (intent.clickY > hy && intent.clickY < hy + slot && intent.clickX > hx - 10 && intent.clickX < hx + total + 10) {
          const idx = Math.floor((intent.clickX - hx) / (slot + gap));
          const item = ITEM_ORDER[idx];
          if (item && FOODS[item]) stepGame(state, { eat: item }, 0);
          intent.attack = false;
          intent.place = null;
        }
      }
      if (intent.place && state.placeMode) {
        stepGame(state, { place: intent.place }, 0);
        intent.attack = false;
      }
      stepGame(state, intent, dt);
      for (const e of state.events) playEvent(e);
    } else if (state.screen === 'play' && paused) {
      // Frozen frame; still draw.
    }
    renderGame(ctx, state, { w: VIEW_W, h: VIEW_H }, cam);
    if (paused && state.screen === 'play') {
      ctx.fillStyle = 'rgba(6, 10, 24, 0.5)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 40px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('Paused — press P to return to the vale', VIEW_W / 2, VIEW_H / 2);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
