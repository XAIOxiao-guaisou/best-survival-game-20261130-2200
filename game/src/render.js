// Emberfall Vale — everything the eye sees: the vale, its creatures, the night light, the HUD.
// One job: draw a game state onto a canvas, nothing else.
import { TILE, WORLD_TILES, daylightAt, isNight, phaseName, ITEM_ORDER, ITEM_LABELS, RECIPES, RECIPE_ORDER, FOODS } from './config.js';
import { T_FOREST, T_GRASS, T_ROCK, T_SAND, T_WATER, tileVariant } from './world.js';

let lightCanvas = null;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.62)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 150, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) { rr(ctx, x + 2, y + 2, Math.max(6, (w - 4) * frac), h - 4, (h - 4) / 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, h, h / 2);
  ctx.stroke();
  if (icon) icon(ctx, x + 11, y + h / 2);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 24, y + h / 2 + 0.5);
}

function heartIcon(ctx, x, y) {
  ctx.fillStyle = '#ff5d6c';
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.bezierCurveTo(x - 7, y - 3, x - 3, y - 8, x, y - 4);
  ctx.bezierCurveTo(x + 3, y - 8, x + 7, y - 3, x, y + 4);
  ctx.fill();
}
function drumIcon(ctx, x, y) {
  ctx.fillStyle = '#ffb35c';
  ctx.beginPath(); ctx.arc(x, y - 1, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f3e3c2'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + 7, y + 7); ctx.stroke();
}
function flameIcon(ctx, x, y) {
  ctx.fillStyle = '#ff9d2e';
  ctx.beginPath();
  ctx.moveTo(x, y + 6);
  ctx.bezierCurveTo(x - 6, y, x - 2, y - 4, x, y - 8);
  ctx.bezierCurveTo(x + 2, y - 4, x + 6, y, x, y + 6);
  ctx.fill();
}

function tileColor(kind, v) {
  if (kind === T_WATER) return v > 0.5 ? '#3d6d8c' : '#35617f';
  if (kind === T_SAND) return v > 0.5 ? '#c9b183' : '#c2a878';
  if (kind === T_FOREST) return v > 0.5 ? '#456b37' : '#3e6334';
  if (kind === T_ROCK) return v > 0.5 ? '#7e7a71' : '#767268';
  return v > 0.66 ? '#5f8c4b' : v > 0.33 ? '#588446' : '#527e42';
}

function drawTerrain(ctx, state, cam, view) {
  const { world } = state;
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(WORLD_TILES - 1, Math.ceil((cam.x + view.w) / TILE));
  const y1 = Math.min(WORLD_TILES - 1, Math.ceil((cam.y + view.h) / TILE));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const kind = world.tiles[ty * WORLD_TILES + tx];
      const v = tileVariant(tx, ty);
      ctx.fillStyle = tileColor(kind, v);
      ctx.fillRect(tx * TILE, ty * TILE, TILE + 1, TILE + 1);
      if (kind === T_WATER) {
        ctx.strokeStyle = 'rgba(140, 200, 230, 0.35)';
        ctx.lineWidth = 1.5;
        const wob = Math.sin(state.elapsed * 1.4 + tx * 1.7 + ty) * 3;
        ctx.beginPath();
        ctx.moveTo(tx * TILE + 8, ty * TILE + 20 + wob);
        ctx.lineTo(tx * TILE + 32, ty * TILE + 20 + wob);
        ctx.stroke();
      } else if (kind === T_GRASS || kind === T_FOREST) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
        ctx.fillRect(tx * TILE + 6 + v * 20, ty * TILE + 8 + v * 18, 2, 7);
        ctx.fillRect(tx * TILE + 26 - v * 12, ty * TILE + 22, 2, 6);
      }
    }
  }
}

function drawNode(ctx, state, e, kind) {
  const t = state.elapsed;
  if (kind === 'tree') {
    ctx.fillStyle = '#5a3d26';
    ctx.fillRect(e.x - 4, e.y - 2, 8, 16);
    const sway = Math.sin(t * 1.1 + e.variant * 9) * 2;
    ctx.fillStyle = '#2f5c2a';
    ctx.beginPath(); ctx.arc(e.x + sway, e.y - 16, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3c7034';
    ctx.beginPath(); ctx.arc(e.x - 8 + sway, e.y - 24, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.x + 9 + sway, e.y - 25, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4c8a3e';
    ctx.beginPath(); ctx.arc(e.x + sway, e.y - 30, 8, 0, Math.PI * 2); ctx.fill();
    if (e.hp < 3) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${e.hp}/3`, e.x, e.y - 44);
    }
  } else if (kind === 'rock') {
    ctx.fillStyle = '#8a857a';
    ctx.beginPath();
    ctx.moveTo(e.x - 18, e.y + 8); ctx.lineTo(e.x - 12, e.y - 12); ctx.lineTo(e.x + 6, e.y - 16);
    ctx.lineTo(e.x + 18, e.y + 2); ctx.lineTo(e.x + 10, e.y + 10); ctx.lineTo(e.x - 10, e.y + 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a39d90';
    ctx.beginPath(); ctx.moveTo(e.x - 12, e.y - 12); ctx.lineTo(e.x + 6, e.y - 16); ctx.lineTo(e.x + 2, e.y - 4); ctx.lineTo(e.x - 8, e.y - 2); ctx.closePath(); ctx.fill();
    if (e.hp < 3) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${e.hp}/3`, e.x, e.y - 22);
    }
  } else if (kind === 'bush') {
    ctx.fillStyle = '#2c5426';
    ctx.beginPath(); ctx.arc(e.x - 9, e.y + 2, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.x + 9, e.y + 2, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.x, e.y - 6, 12, 0, Math.PI * 2); ctx.fill();
    if (e.hp > 0) {
      ctx.fillStyle = '#ff5d4d';
      for (const [dx, dy] of [[-7, -4], [6, -8], [2, 2], [-2, -10]]) {
        ctx.beginPath(); ctx.arc(e.x + dx, e.y + dy, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (kind === 'tuft') {
    ctx.strokeStyle = '#7fb35a';
    ctx.lineWidth = 2;
    for (const dx of [-6, 0, 6]) {
      ctx.beginPath(); ctx.moveTo(e.x + dx, e.y + 6); ctx.quadraticCurveTo(e.x + dx + 2, e.y - 4, e.x + dx + 4, e.y - 8); ctx.stroke();
    }
  } else if (kind === 'shroom') {
    const glow = isNight(state.time) ? 0.55 + 0.35 * Math.sin(t * 3 + e.variant * 10) : 0;
    if (glow > 0) {
      const g = ctx.createRadialGradient(e.x, e.y - 8, 2, e.x, e.y - 8, 26);
      g.addColorStop(0, `rgba(90, 230, 255, ${glow})`);
      g.addColorStop(1, 'rgba(90, 230, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(e.x, e.y - 8, 26, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#e8e0c8';
    ctx.fillRect(e.x - 2, e.y - 8, 4, 10);
    ctx.fillStyle = '#37c8e8';
    ctx.beginPath(); ctx.arc(e.x, e.y - 8, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#dff8ff';
    ctx.beginPath(); ctx.arc(e.x - 3, e.y - 11, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.x + 3, e.y - 12, 1.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBuilding(ctx, state, b) {
  const t = state.elapsed;
  const flick = Math.sin(t * 9 + b.flicker * 20) * 0.5 + Math.sin(t * 23 + b.flicker * 40) * 0.5;
  if (b.kind === 'campfire') {
    ctx.fillStyle = '#6f6a60';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * 17, b.y + Math.sin(a) * 12, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#4a2f1c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(b.x - 12, b.y + 4); ctx.lineTo(b.x + 12, b.y - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.x - 11, b.y - 3); ctx.lineTo(b.x + 11, b.y + 5); ctx.stroke();
    const h = 20 + flick * 3;
    ctx.fillStyle = '#ff7a1e';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 8 - h);
    ctx.quadraticCurveTo(b.x + 10, b.y - 6, b.x + 4, b.y + 4);
    ctx.quadraticCurveTo(b.x, b.y + 8, b.x - 4, b.y + 4);
    ctx.quadraticCurveTo(b.x - 10, b.y - 6, b.x, b.y - 8 - h);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 4 - h * 0.55);
    ctx.quadraticCurveTo(b.x + 5, b.y - 2, b.x, b.y + 4);
    ctx.quadraticCurveTo(b.x - 5, b.y - 2, b.x, b.y - 4 - h * 0.55);
    ctx.fill();
    if (b.hp < b.maxHp) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${Math.ceil(b.hp)}/${b.maxHp}`, b.x, b.y - 34);
    }
  } else if (b.kind === 'torch') {
    ctx.strokeStyle = '#4a2f1c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(b.x, b.y + 10); ctx.lineTo(b.x, b.y - 12); ctx.stroke();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath(); ctx.arc(b.x, b.y - 16 + flick, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(b.x, b.y - 16 + flick, 3.5, 0, Math.PI * 2); ctx.fill();
  } else if (b.kind === 'wall') {
    ctx.fillStyle = '#6d4a26';
    rr(ctx, b.x - 26, b.y - 10, 52, 12, 6); ctx.fill();
    ctx.fillStyle = '#7d5730';
    rr(ctx, b.x - 26, b.y + 2, 52, 10, 5); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(b.x - 26, b.y + 2, 52, 2);
    if (b.hp < b.maxHp) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${Math.ceil(b.hp)}/${b.maxHp}`, b.x, b.y - 18);
    }
  } else if (b.kind === 'spikes') {
    ctx.fillStyle = '#c9c2b2';
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.moveTo(b.x + dx - 6, b.y + 8); ctx.lineTo(b.x + dx, b.y - 12); ctx.lineTo(b.x + dx + 6, b.y + 8);
      ctx.closePath(); ctx.fill();
    }
  } else if (b.kind === 'shelter') {
    ctx.fillStyle = '#8a6a3c';
    ctx.beginPath();
    ctx.moveTo(b.x - 30, b.y + 14); ctx.lineTo(b.x, b.y - 26); ctx.lineTo(b.x + 30, b.y + 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6d4f2a';
    ctx.beginPath();
    ctx.moveTo(b.x - 12, b.y + 14); ctx.lineTo(b.x, b.y - 8); ctx.lineTo(b.x + 12, b.y + 14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4a2f1c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(b.x - 30, b.y + 14); ctx.lineTo(b.x, b.y - 26); ctx.lineTo(b.x + 30, b.y + 14); ctx.stroke();
  }
}

function drawWolf(ctx, state, w) {
  const run = Math.sin(w.walkPhase) * 3;
  const hurt = w.hitT > 0;
  ctx.save();
  ctx.translate(w.x, w.y);
  if (hurt) ctx.globalAlpha = 0.6;
  ctx.fillStyle = w.alpha ? '#2c2f3a' : '#3a3f4a';
  // tail, legs, body, head, ears
  ctx.beginPath(); ctx.moveTo(-16, -4); ctx.quadraticCurveTo(-26, -10 - run, -24, 2); ctx.quadraticCurveTo(-18, 2, -14, 2); ctx.fill();
  ctx.fillRect(-12, 4, 5, 10 + run);
  ctx.fillRect(6, 4, 5, 10 - run);
  ctx.beginPath(); ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(16, -6, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(11, -12); ctx.lineTo(13, -19); ctx.lineTo(16, -12); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(17, -12); ctx.lineTo(20, -19); ctx.lineTo(22, -12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = w.alpha || w.lungeT > 0 ? '#ff3b30' : '#ffb02e';
  ctx.beginPath(); ctx.arc(18, -8, 2.2, 0, Math.PI * 2); ctx.fill();
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-16, -28, 32, 4);
    ctx.fillStyle = '#ff5d6c';
    ctx.fillRect(-16, -28, 32 * (w.hp / w.maxHp), 4);
  }
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const t = state.elapsed;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(t * 2) * 0.8;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 14, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // cloak
  ctx.fillStyle = p.hurtT > 0 && Math.floor(t * 20) % 2 === 0 ? '#a33' : '#2e6f6a';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(12, -8, 13, 12);
  ctx.quadraticCurveTo(0, 17, -13, 12);
  ctx.quadraticCurveTo(-12, -8, 0, -18);
  ctx.fill();
  // hood + face
  ctx.fillStyle = '#245954';
  ctx.beginPath(); ctx.arc(0, -14, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f3d9a8';
  ctx.beginPath(); ctx.arc(p.facing * 3, -13, 4.5, 0, Math.PI * 2); ctx.fill();
  // lantern glow at night
  if (isNight(state.time)) {
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
    g.addColorStop(0, 'rgba(255, 210, 110, 0.5)');
    g.addColorStop(1, 'rgba(255, 210, 110, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.facing * 12, 2, 26, 0, Math.PI * 2); ctx.fill();
  }
  // tool: hatchet or spear, swung toward the aim
  const aimA = Math.atan2(p.aimY - p.y, p.aimX - p.x);
  const swingA = p.swingT > 0 ? aimA + (1 - p.swingT / 0.28) * 1.6 - 0.8 : aimA;
  ctx.save();
  ctx.translate(p.facing * 10, 0);
  ctx.rotate(swingA);
  if (p.spear) {
    ctx.strokeStyle = '#8a6a3c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(30, 0); ctx.stroke();
    ctx.fillStyle = '#d8d2c2';
    ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(38, -4); ctx.lineTo(38, 4); ctx.closePath(); ctx.fill();
  } else {
    ctx.strokeStyle = '#6d4a26'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, 0); ctx.stroke();
    ctx.fillStyle = '#b9bec8';
    ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(24, 0); ctx.lineTo(16, 6); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.restore();
  if (p.eatT > 0) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('nom…', p.x, p.y - 30);
  }
}

function drawParticles(ctx, state, cam, view) {
  for (const pt of state.particles) {
    if (pt.x < cam.x - 20 || pt.x > cam.x + view.w + 20 || pt.y < cam.y - 20 || pt.y > cam.y + view.h + 20) continue;
    const a = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    if (pt.kind === 'ember') {
      ctx.fillStyle = `rgba(255, ${140 + Math.floor(60 * a)}, 40, ${0.75 * a})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'firefly') {
      ctx.fillStyle = `rgba(190, 255, 120, ${0.8 * a})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 2, 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'leaf') {
      ctx.fillStyle = `rgba(120, 180, 80, ${a})`;
      ctx.fillRect(pt.x, pt.y, 4, 3);
    } else if (pt.kind === 'chip') {
      ctx.fillStyle = `rgba(160, 140, 110, ${a})`;
      ctx.fillRect(pt.x, pt.y, 3, 3);
    } else if (pt.kind === 'hit') {
      ctx.fillStyle = `rgba(255, 90, 70, ${a})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = `rgba(220, 220, 220, ${a * 0.7})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }
}

function drawWeather(ctx, state, cam, view) {
  const rain = state.weather.rain;
  if (rain <= 0.02) return;
  ctx.strokeStyle = `rgba(170, 200, 230, ${0.35 * rain})`;
  ctx.lineWidth = 1.5;
  const t = state.elapsed;
  for (let i = 0; i < 60; i += 1) {
    const x = cam.x + ((i * 173 + t * 340) % (view.w + 40)) - 20;
    const y = cam.y + ((i * 97 + t * 520) % (view.h + 40)) - 20;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); ctx.stroke();
  }
}

function drawLighting(ctx, state, cam, view) {
  const light = daylightAt(state.time);
  const dark = (1 - light) * 0.82;
  if (dark <= 0.02 && !isNight(state.time)) return;
  if (!lightCanvas) lightCanvas = document.createElement('canvas');
  if (lightCanvas.width !== view.w || lightCanvas.height !== view.h) {
    lightCanvas.width = view.w;
    lightCanvas.height = view.h;
  }
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, view.w, view.h);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(7, 10, 28, ${dark})`;
  lctx.fillRect(0, 0, view.w, view.h);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => {
    const sx = x - cam.x;
    const sy = y - cam.y;
    if (sx < -r || sx > view.w + r || sy < -r || sy > view.h + r) return;
    const g = lctx.createRadialGradient(sx, sy, 8, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.6)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath(); lctx.arc(sx, sy, r, 0, Math.PI * 2); lctx.fill();
  };
  for (const b of state.world.buildings) {
    if (b.kind === 'campfire') hole(b.x, b.y, 200);
    if (b.kind === 'torch') hole(b.x, b.y, 115);
  }
  hole(state.player.x, state.player.y, 95);
  for (const e of state.world.shrooms) {
    if (e.hp > 0) hole(e.x, e.y, 26);
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // Warm tint around fires, drawn additively over the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of state.world.buildings) {
    if (b.kind !== 'campfire' && b.kind !== 'torch') continue;
    const r = b.kind === 'campfire' ? 150 : 80;
    const sx = b.x - cam.x;
    const sy = b.y - cam.y;
    const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, r);
    g.addColorStop(0, 'rgba(255, 150, 50, 0.16)');
    g.addColorStop(1, 'rgba(255, 150, 50, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Cold vignette when freezing, red vignette when hurt.
  const p = state.player;
  if (p.warmth < 25) {
    const g = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.3, view.w / 2, view.h / 2, view.h * 0.75);
    g.addColorStop(0, 'rgba(120,180,255,0)');
    g.addColorStop(1, `rgba(120,180,255,${0.35 * (1 - p.warmth / 25)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (p.hp < 30 || p.hurtT > 0) {
    const a = p.hurtT > 0 ? 0.3 : 0.22 * (1 - p.hp / 30);
    const g = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.3, view.w / 2, view.h / 2, view.h * 0.75);
    g.addColorStop(0, 'rgba(255,40,40,0)');
    g.addColorStop(1, `rgba(255,40,40,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
  }
}

function itemIcon(ctx, item, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'wood') {
    ctx.fillStyle = '#6d4a26'; ctx.fillRect(-8, -3, 16, 6);
    ctx.fillStyle = '#8a5f30'; ctx.beginPath(); ctx.arc(8, 0, 3, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'stone') {
    ctx.fillStyle = '#9a948a';
    ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(-4, -6); ctx.lineTo(6, -5); ctx.lineTo(8, 4); ctx.closePath(); ctx.fill();
  } else if (item === 'fiber') {
    ctx.strokeStyle = '#8fce62'; ctx.lineWidth = 2;
    for (const dx of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(dx, 6); ctx.lineTo(dx + 2, -6); ctx.stroke(); }
  } else if (item === 'berry') {
    ctx.fillStyle = '#ff5d4d';
    ctx.beginPath(); ctx.arc(-3, 1, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -2, 4, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'shroom') {
    ctx.fillStyle = '#37c8e8';
    ctx.beginPath(); ctx.arc(0, -2, 6, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e8e0c8'; ctx.fillRect(-2, -2, 4, 8);
  } else if (item === 'rawMeat') {
    ctx.fillStyle = '#d96a5f';
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 5, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f3e3c2'; ctx.fillRect(6, -6, 5, 2);
  } else if (item === 'cookedMeat') {
    ctx.fillStyle = '#a85a30';
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 5, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f3e3c2'; ctx.fillRect(6, -6, 5, 2); ctx.fillRect(7, 4, 5, 2);
  } else if (item === 'spear') {
    ctx.strokeStyle = '#8a6a3c'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(7, -5); ctx.stroke();
    ctx.fillStyle = '#d8d2c2';
    ctx.beginPath(); ctx.moveTo(7, -5); ctx.lineTo(11, -8); ctx.lineTo(10, -2); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawHUD(ctx, state, view) {
  const p = state.player;
  // Top-left: vitals.
  panel(ctx, 16, 14, 250, 108);
  bar(ctx, 28, 26, 226, 18, p.hp / p.maxHp, '#e5484d', `Health  ${Math.ceil(p.hp)}`, heartIcon);
  bar(ctx, 28, 50, 226, 18, p.hunger / 100, '#ff9d2e', `Hunger  ${Math.ceil(p.hunger)}`, drumIcon);
  bar(ctx, 28, 74, 226, 18, p.warmth / 100, '#4db2ff', `Warmth  ${Math.ceil(p.warmth)}`, flameIcon);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Day ${state.day} — ${phaseName(state.time)}`, 28, 138 - 22 + 22);
  // Day dial: sun and moon on a ring.
  const cx = 292;
  const cy = 66;
  ctx.strokeStyle = 'rgba(255, 233, 168, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
  const ang = state.time * Math.PI * 2 - Math.PI / 2;
  const sx = cx + Math.cos(ang) * 24;
  const sy = cy + Math.sin(ang) * 24;
  ctx.fillStyle = isNight(state.time) ? '#e8ecff' : '#ffd23e';
  ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isNight(state.time) ? 'Night' : 'Day', cx, cy + 42);

  // Top-right: objective and score.
  panel(ctx, view.w - 296, 14, 280, 66);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Survive 5 nights in the vale', view.w - 282, 38);
  ctx.fillStyle = '#fff';
  ctx.font = '13px sans-serif';
  const obj = state.day >= 5 ? 'Last night — hold on until dawn!' : `Wolves come at dusk. ${5 - state.day + 1} nights to go.`;
  ctx.fillText(obj, view.w - 282, 58);
  ctx.fillText(`Score  ${scoreText(state)}`, view.w - 282, 74 - 2);

  // Bottom: hotbar.
  const slot = 52;
  const gap = 6;
  const total = ITEM_ORDER.length * slot + (ITEM_ORDER.length - 1) * gap;
  let hx = (view.w - total) / 2;
  const hy = view.h - slot - 16;
  ctx.fillStyle = 'rgba(8, 14, 10, 0.55)';
  rr(ctx, hx - 10, hy - 8, total + 20, slot + 16, 10);
  ctx.fill();
  ITEM_ORDER.forEach((item, i) => {
    const x = hx + i * (slot + gap);
    const selected = item === 'spear' ? p.spear : false;
    ctx.fillStyle = selected ? 'rgba(255, 210, 110, 0.35)' : 'rgba(255,255,255,0.08)';
    rr(ctx, x, hy, slot, slot, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd26e' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 2 : 1;
    rr(ctx, x, hy, slot, slot, 8);
    ctx.stroke();
    itemIcon(ctx, item, x + slot / 2, hy + 22);
    const count = item === 'spear' ? (p.spear ? 1 : 0) : p.inv[item];
    ctx.fillStyle = count > 0 ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(count), x + slot - 6, hy + slot - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 1), x + 5, hy + 12);
  });

  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Click chop / fight · E gather & cook · C craft', 16, view.h - 20);

  // Toast and message lines.
  if (state.toastT > 0) {
    ctx.fillStyle = 'rgba(8, 14, 10, 0.7)';
    ctx.font = 'bold 15px sans-serif';
    const tw = ctx.measureText(state.toast).width;
    rr(ctx, (view.w - tw) / 2 - 14, 132, tw + 28, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, view.w / 2, 152);
  } else if (state.messageT > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, view.w / 2, 148);
  }

  // Crafting panel.
  if (state.craftOpen) drawCraftPanel(ctx, state, view);
  // Place-mode hint.
  if (state.placeMode) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Click the ground to place the ${state.placeMode} — right-click to cancel`, view.w / 2, view.h - 84);
  }
}

function scoreText(state) {
  const s = state.stats;
  return String((state.day - 1) * 100 + s.kills * 20 + s.gathered + s.built * 15 + Math.floor(state.elapsed / 60));
}

function drawCraftPanel(ctx, state, view) {
  const w = 360;
  const h = 46 + RECIPE_ORDER.length * 52;
  const x = view.w - w - 16;
  const y = 96;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Craft — what the vale provides', x + 16, y + 28);
  RECIPE_ORDER.forEach((id, i) => {
    const r = RECIPES[id];
    const ry = y + 40 + i * 52;
    const p = state.player;
    const afford = Object.entries(r.cost).every(([item, n]) => (p.inv[item] ?? 0) >= n);
    const owned = id === 'spear' && p.spear;
    ctx.fillStyle = afford && !owned ? 'rgba(255, 210, 110, 0.14)' : 'rgba(255,255,255,0.05)';
    rr(ctx, x + 10, ry, w - 20, 46, 8);
    ctx.fill();
    ctx.fillStyle = afford ? '#fff' : 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`${i + 1}. ${r.name}${owned ? ' — forged' : ''}`, x + 20, ry + 19);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '12px sans-serif';
    const cost = Object.entries(r.cost).map(([item, n]) => `${n} ${ITEM_LABELS[item]}`).join(' + ');
    ctx.fillText(`${cost}   —  ${r.blurb}`, x + 20, ry + 36);
  });
}

function drawTitle(ctx, state, view) {
  ctx.fillStyle = 'rgba(6, 10, 24, 0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.fillStyle = '#ffd26e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERFALL VALE', view.w / 2, 240);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('Five nights. One small fire. A vale that wants you gone.', view.w / 2, 282);
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  ctx.fillText('Gather wood and stone by day. Raise a campfire before dusk.', view.w / 2, 330);
  ctx.fillText('Eat emberberries, roast wolf-meat, and keep the gloomwolves out of the light.', view.w / 2, 356);
  ctx.fillStyle = '#ffd26e';
  ctx.font = 'bold 20px sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(state.elapsed * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('— Click to begin —', view.w / 2, 420);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px sans-serif';
  ctx.fillText('WASD move · Click chop / fight · E gather & cook · C craft · 1–8 eat · M mute', view.w / 2, 470);
}

function drawEnd(ctx, state, view, won) {
  ctx.fillStyle = won ? 'rgba(10, 30, 16, 0.72)' : 'rgba(24, 8, 10, 0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.fillStyle = won ? '#b8ff9d' : '#ff8d7a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(won ? 'THE VALE ENDURES' : 'THE VALE CLAIMS YOU', view.w / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText(
    won ? 'Five nights survived — dawn breaks, and Ash is still standing.' : `Ash fell on day ${state.day}. The embers keep falling without you.`,
    view.w / 2, 296,
  );
  ctx.font = '16px sans-serif';
  ctx.fillText(`Score ${scoreText(state)}  ·  Days ${state.day}  ·  Wolves felled ${state.stats.kills}  ·  Gathered ${state.stats.gathered}  ·  Built ${state.stats.built}`, view.w / 2, 340);
  ctx.fillStyle = '#ffd26e';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Press R to play again', view.w / 2, 400);
}

// The one entry point: draw the whole frame.
export function renderGame(ctx, state, view, cam) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.sin(state.elapsed * 47) * 4) * state.shake, (Math.cos(state.elapsed * 39) * 4) * state.shake);
  }
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawTerrain(ctx, state, cam, view);
  const drawables = [];
  for (const e of state.world.trees) if (e.hp > 0) drawables.push({ y: e.y, fn: () => drawNode(ctx, state, e, 'tree') });
  for (const e of state.world.rocks) if (e.hp > 0) drawables.push({ y: e.y, fn: () => drawNode(ctx, state, e, 'rock') });
  for (const e of state.world.bushes) drawables.push({ y: e.y, fn: () => drawNode(ctx, state, e, 'bush') });
  for (const e of state.world.tufts) if (e.hp > 0) drawables.push({ y: e.y, fn: () => drawNode(ctx, state, e, 'tuft') });
  for (const e of state.world.shrooms) if (e.hp > 0) drawables.push({ y: e.y, fn: () => drawNode(ctx, state, e, 'shroom') });
  for (const b of state.world.buildings) drawables.push({ y: b.y, fn: () => drawBuilding(ctx, state, b) });
  for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, state, w) });
  drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawParticles(ctx, state, cam, view);
  ctx.restore();
  drawWeather(ctx, state, cam, view);
  drawLighting(ctx, state, cam, view);
  ctx.restore();

  if (state.screen === 'play') {
    drawHUD(ctx, state, view);
    if (state.coverTitle) {
      ctx.fillStyle = 'rgba(6, 10, 24, 0.45)';
      ctx.fillRect(0, 0, view.w, 120);
      ctx.fillStyle = '#ffd26e';
      ctx.font = 'bold 54px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('EMBERFALL VALE', view.w / 2, 68);
      ctx.fillStyle = '#fff';
      ctx.font = 'italic 19px Georgia, serif';
      ctx.fillText('Gather by day. Burn bright by night. Survive five nights.', view.w / 2, 100);
    }
  } else if (state.screen === 'title') {
    drawHUD(ctx, state, view);
    drawTitle(ctx, state, view);
  } else if (state.screen === 'over') {
    drawHUD(ctx, state, view);
    drawEnd(ctx, state, view, false);
  } else if (state.screen === 'win') {
    drawHUD(ctx, state, view);
    drawEnd(ctx, state, view, true);
  }
}

export function cameraFor(state, view) {
  const p = state.player;
  const x = Math.max(0, Math.min(WORLD_TILES * TILE - view.w, p.x - view.w / 2));
  const y = Math.max(0, Math.min(WORLD_TILES * TILE - view.h, p.y - view.h / 2));
  return { x, y };
}
