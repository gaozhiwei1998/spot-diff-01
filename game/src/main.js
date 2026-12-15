// Twinlight Twins — a spot-the-difference game in three hand-drawn scenes.
// Two near-identical pictures sit side by side; click (or steer the
// reticle with the arrow keys and press Space) wherever they disagree.
// Wrong clicks cost five seconds, hints are scarce, and the clock is
// always ticking, so a careful eye beats a fast mouse.

import { LEVELS, SCENE_W, SCENE_H } from './scenes.js';
import { playFound, playMiss, playHint, playWin, playClick, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const W = 1280;
const H = 720;
const PANEL_Y = 112;
const PANELS = [
  { x: 28, y: PANEL_Y, alt: false, name: 'ORIGINAL' },
  { x: W - 28 - SCENE_W, y: PANEL_Y, alt: true, name: 'THE TWIN' },
];

// ---- game state -----------------------------------------------------------

const game = {
  mode: 'title', // title | playing | paused | complete | timeup | victory
  levelIndex: 0,
  found: new Set(),
  foundAt: new Map(),
  score: 0,
  combo: 0,
  bestCombo: 0,
  mistakes: 0,
  hintsLeft: 3,
  hintIndex: -1,
  hintUntil: 0,
  timeLeft: LEVELS[0].seconds,
  levelScore: 0,
  toast: '',
  toastUntil: 0,
  ripples: [],
  confetti: [],
  reticle: { x: 300, y: 360, shown: false },
  hover: null,
  buttons: [],
  startedAt: 0,
};

function level() { return LEVELS[game.levelIndex]; }
function remaining() { return level().diffs.length - game.found.size; }

function announce(text) { statusEl.textContent = text; }

function startLevel(index, keepScore) {
  game.levelIndex = index;
  game.found = new Set();
  game.foundAt = new Map();
  game.combo = 0;
  game.mistakes = 0;
  game.hintsLeft = 3;
  game.hintIndex = -1;
  game.timeLeft = level().seconds;
  game.levelScore = 0;
  game.ripples = [];
  game.confetti = [];
  if (!keepScore) game.score = 0;
  game.mode = 'playing';
  game.startedAt = performance.now();
  announce(`${level().title}. Find ${level().diffs.length} differences.`);
}

function toast(text, seconds = 2.4) {
  game.toast = text;
  game.toastUntil = performance.now() / 1000 + seconds;
}

// ---- scoring and clicks ---------------------------------------------------

function registerFind(index, panel, now) {
  game.found.add(index);
  game.foundAt.set(index, now);
  game.combo += 1;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  const gained = 150 + (game.combo - 1) * 25;
  game.score += gained;
  game.levelScore += gained;
  if (game.hintIndex === index) game.hintIndex = -1;
  playFound(game.combo);
  const d = level().diffs[index];
  toast(`Found: ${d.label}  +${gained}${game.combo > 1 ? `  ·  streak ×${game.combo}` : ''}`);
  announce(`Found ${d.label}. ${remaining()} remaining.`);
  game.ripples.push({ x: panel.x + d.x, y: panel.y + d.y, at: now, good: true });
  if (remaining() === 0) finishLevel(now);
}

function registerMiss(x, y, now) {
  game.combo = 0;
  game.mistakes += 1;
  game.timeLeft = Math.max(0, game.timeLeft - 5);
  game.score = Math.max(0, game.score - 40);
  playMiss();
  toast('Not a difference — five seconds gone.');
  game.ripples.push({ x, y, at: now, good: false });
  if (game.timeLeft <= 0) timeUp();
}

function finishLevel(now) {
  const bonus = Math.ceil(game.timeLeft) * 5;
  game.score += bonus;
  game.levelScore += bonus;
  game.mode = game.levelIndex === LEVELS.length - 1 ? 'victory' : 'complete';
  playWin();
  for (let i = 0; i < 130; i++) {
    game.confetti.push({
      x: 140 + Math.random() * (W - 280),
      y: -20 - Math.random() * 180,
      vx: (Math.random() - 0.5) * 60,
      vy: 90 + Math.random() * 130,
      size: 5 + Math.random() * 7,
      spin: Math.random() * Math.PI,
      color: ['#ffd66e', '#e25563', '#4ecdc4', '#8a7fd6', '#f2a7c3'][i % 5],
    });
  }
  announce(`${level().title} complete. Time bonus ${bonus}.`);
}

function timeUp() {
  game.mode = 'timeup';
  playMiss();
  announce(`Time up. ${remaining()} differences were still hiding.`);
}

function useHint(now) {
  if (game.mode !== 'playing') return;
  if (game.hintsLeft <= 0) { toast('No hints left in this scene.'); return; }
  const unfound = level().diffs.map((d, i) => i).filter((i) => !game.found.has(i));
  if (!unfound.length) return;
  game.hintIndex = unfound[Math.floor(Math.random() * unfound.length)];
  game.hintUntil = now + 2.8;
  game.hintsLeft -= 1;
  game.score = Math.max(0, game.score - 50);
  playHint();
  toast(`Hint: watch the pulsing ring. ${game.hintsLeft} hint${game.hintsLeft === 1 ? '' : 's'} left.`);
}

// One click, wherever it lands: buttons first, then the two pictures.
function handleClick(x, y) {
  const now = performance.now() / 1000;
  for (const b of game.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      playClick();
      b.action();
      return;
    }
  }
  if (game.mode !== 'playing') return;
  for (const panel of PANELS) {
    const lx = x - panel.x;
    const ly = y - panel.y;
    if (lx < 0 || ly < 0 || lx > SCENE_W || ly > SCENE_H) continue;
    let best = -1;
    let bestDist = Infinity;
    level().diffs.forEach((d, i) => {
      if (game.found.has(i)) return;
      const dist = Math.hypot(lx - d.x, ly - d.y);
      if (dist <= d.r + 12 && dist < bestDist) { best = i; bestDist = dist; }
    });
    if (best >= 0) registerFind(best, panel, now);
    else registerMiss(x, y, now);
    return;
  }
}

// ---- drawing --------------------------------------------------------------

function roundRectPath(x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function drawPanel(panel, t, now) {
  g.save();
  roundRectPath(panel.x, panel.y, SCENE_W, SCENE_H, 16);
  g.clip();
  g.translate(panel.x, panel.y);
  level().paint(g, panel.alt, t);
  g.restore();

  // Found markers: a ring and a numbered badge on BOTH pictures, so the
  // pair always agrees about what has been spotted.
  level().diffs.forEach((d, i) => {
    const cx = panel.x + d.x;
    const cy = panel.y + d.y;
    if (game.found.has(i)) {
      const age = Math.min(1, (now - (game.foundAt.get(i) ?? now)) * 3);
      const ringR = (d.r * 0.82 + 6) * (0.6 + 0.4 * age) + Math.sin(age * Math.PI) * 7;
      g.strokeStyle = '#ffcf4d';
      g.lineWidth = 4.5;
      g.beginPath(); g.arc(cx, cy, ringR, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(90,50,10,0.85)';
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(cx, cy, ringR + 3.4, 0, Math.PI * 2); g.stroke();
      const bx = cx + ringR * 0.72;
      const by = cy - ringR * 0.72;
      g.fillStyle = '#ffcf4d';
      g.beginPath(); g.arc(bx, by, 12, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#7a4a10'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#4a2c05';
      g.font = 'bold 13px Georgia, serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i + 1), bx, by + 0.5);
    } else if (game.mode === 'timeup') {
      // After the clock dies the hiding places reveal themselves.
      g.strokeStyle = 'rgba(255,120,120,0.95)';
      g.lineWidth = 3.5;
      g.setLineDash([8, 6]);
      g.beginPath(); g.arc(cx, cy, d.r * 0.82 + 6, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    }
  });

  // Hint pulse.
  if (game.hintIndex >= 0 && now < game.hintUntil && !game.found.has(game.hintIndex)) {
    const d = level().diffs[game.hintIndex];
    const pulse = 30 + Math.sin(now * 9) * 9;
    g.strokeStyle = 'rgba(78,205,196,0.95)';
    g.lineWidth = 4;
    g.beginPath(); g.arc(panel.x + d.x, panel.y + d.y, pulse, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(78,205,196,0.4)';
    g.beginPath(); g.arc(panel.x + d.x, panel.y + d.y, pulse + 13, 0, Math.PI * 2); g.stroke();
  }

  // Frame and name chip.
  roundRectPath(panel.x, panel.y, SCENE_W, SCENE_H, 16);
  g.strokeStyle = 'rgba(255,209,140,0.55)';
  g.lineWidth = 2.5;
  g.stroke();
  g.fillStyle = 'rgba(20,16,43,0.78)';
  roundRectPath(panel.x + 12, panel.y + 12, panel.alt ? 92 : 104, 26, 13);
  g.fill();
  g.fillStyle = '#ffd98c';
  g.font = 'bold 13px Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(panel.name, panel.x + 12 + (panel.alt ? 46 : 52), panel.y + 26);
}

function drawButton(x, y, w, h, label, action, opts = {}) {
  game.buttons.push({ x, y, w, h, action });
  roundRectPath(x, y, w, h, h / 2);
  g.fillStyle = opts.primary ? '#ffcf4d' : 'rgba(255,246,227,0.13)';
  g.fill();
  g.strokeStyle = opts.primary ? '#c98f1b' : 'rgba(255,217,140,0.6)';
  g.lineWidth = 1.8;
  g.stroke();
  g.fillStyle = opts.primary ? '#4a2c05' : '#fdf1dc';
  g.font = `bold ${opts.font ?? 16}px Georgia, serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, x + w / 2, y + h / 2 + 1);
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawHud(now) {
  game.buttons = [];
  // Title block, top left.
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#ffd98c';
  g.font = 'bold 27px Georgia, serif';
  g.fillText('Twinlight Twins', 30, 42);
  g.fillStyle = 'rgba(253,241,220,0.82)';
  g.font = '15px Georgia, serif';
  g.fillText(level().place, 30, 66);
  g.font = 'italic 14px Georgia, serif';
  g.fillStyle = 'rgba(253,241,220,0.6)';
  g.fillText('click where the twins disagree', 30, 88);

  // The counter the whole game hangs on: how many are left, big and centre.
  const left = remaining();
  g.textAlign = 'center';
  g.fillStyle = '#fdf1dc';
  g.font = 'bold 44px Georgia, serif';
  g.fillText(game.mode === 'complete' || game.mode === 'victory' ? 'ALL FOUND!' : `${left} LEFT`, W / 2, 52);
  // Progress dots, one per difference.
  const total = level().diffs.length;
  const dotGap = 26;
  const dotStart = W / 2 - ((total - 1) * dotGap) / 2;
  for (let i = 0; i < total; i++) {
    const dx = dotStart + i * dotGap;
    g.beginPath(); g.arc(dx, 76, 8.5, 0, Math.PI * 2);
    if (game.found.has(i)) { g.fillStyle = '#ffcf4d'; g.fill(); }
    else { g.strokeStyle = 'rgba(253,241,220,0.55)'; g.lineWidth = 2; g.stroke(); }
    if (game.found.has(i)) {
      g.fillStyle = '#4a2c05';
      g.font = 'bold 10px Georgia, serif';
      g.textBaseline = 'middle';
      g.fillText(String(i + 1), dx, 76.5);
      g.textBaseline = 'alphabetic';
    }
  }

  // Clock, score and the small controls, top right.
  const urgent = game.timeLeft <= 30 && game.mode === 'playing';
  g.textAlign = 'right';
  g.fillStyle = urgent && Math.floor(now * 2) % 2 === 0 ? '#ff8a8a' : '#fdf1dc';
  g.font = 'bold 34px Georgia, serif';
  g.fillText(formatClock(game.timeLeft), W - 30, 48);
  g.font = '15px Georgia, serif';
  g.fillStyle = 'rgba(253,241,220,0.85)';
  g.fillText(`score ${game.score}   ·   streak ×${game.combo}`, W - 30, 72);
  // Time bar under the clock.
  const frac = Math.max(0, game.timeLeft / level().seconds);
  roundRectPath(W - 230, 82, 200, 9, 4.5);
  g.fillStyle = 'rgba(255,246,227,0.16)'; g.fill();
  if (frac > 0) {
    roundRectPath(W - 230, 82, 200 * frac, 9, 4.5);
    g.fillStyle = urgent ? '#ff8a8a' : '#4ecdc4'; g.fill();
  }
  if (game.mode === 'playing' || game.mode === 'paused') {
    drawButton(872, 14, 118, 34, `Hint ×${game.hintsLeft}`, () => useHint(performance.now() / 1000), { font: 15 });
    drawButton(872, 54, 56, 30, game.mode === 'paused' ? '▶' : '❚❚', togglePause, { font: 13 });
    drawButton(934, 54, 56, 30, isMuted() ? 'muted' : 'sound', () => setMuted(!isMuted()), { font: 13 });
  }
}

function togglePause() {
  if (game.mode === 'playing') game.mode = 'paused';
  else if (game.mode === 'paused') game.mode = 'playing';
}

function drawFooter(now) {
  g.textAlign = 'center';
  if (now < game.toastUntil && game.toast) {
    g.fillStyle = '#ffd98c';
    g.font = 'bold 19px Georgia, serif';
    g.fillText(game.toast, W / 2, H - 26);
  } else {
    g.fillStyle = 'rgba(253,241,220,0.62)';
    g.font = '14.5px Georgia, serif';
    g.fillText('click a difference on either picture  ·  H hint  ·  P pause  ·  R restart scene  ·  M sound  ·  arrows + Space steer the reticle', W / 2, H - 26);
  }
}

function drawOverlayCard(title, lines, buttons) {
  g.fillStyle = 'rgba(11,8,32,0.62)';
  g.fillRect(0, 0, W, H);
  const cw = 620;
  const ch = 150 + lines.length * 30 + buttons.length * 58;
  const cx = (W - cw) / 2;
  const cy = (H - ch) / 2;
  roundRectPath(cx, cy, cw, ch, 22);
  const grad = g.createLinearGradient(0, cy, 0, cy + ch);
  grad.addColorStop(0, '#2e2760');
  grad.addColorStop(1, '#1d1845');
  g.fillStyle = grad; g.fill();
  g.strokeStyle = 'rgba(255,209,140,0.7)';
  g.lineWidth = 2.5; g.stroke();
  g.textAlign = 'center';
  g.fillStyle = '#ffd98c';
  g.font = 'bold 40px Georgia, serif';
  g.fillText(title, W / 2, cy + 62);
  g.fillStyle = 'rgba(253,241,220,0.92)';
  g.font = '18px Georgia, serif';
  lines.forEach((line, i) => g.fillText(line, W / 2, cy + 104 + i * 30));
  buttons.forEach((b, i) => {
    drawButton(W / 2 - 170, cy + ch - 24 - (buttons.length - i) * 58, 340, 46, b.label, b.action,
      { primary: i === 0, font: 18 });
  });
}

function drawTitle() {
  drawOverlayCard('Twinlight Twins', [
    'Two pictures, almost twins. Seven to nine details disagree.',
    'Click each disagreement on either picture before the clock dies.',
    'Streaks pay extra. Wrong clicks cost five seconds. Three hints a scene.',
    '',
    'Scene 1 · Harbour Morning      Scene 2 · The Botanist’s Window',
    'Scene 3 · Night Market Lane',
  ], [
    { label: '▶  Start — Harbour Morning', action: () => startLevel(0, false) },
    { label: 'Scene 2 · The Botanist’s Window', action: () => startLevel(1, false) },
    { label: 'Scene 3 · Night Market Lane', action: () => startLevel(2, false) },
  ]);
}

function drawEndCards() {
  const mins = formatClock(level().seconds - game.timeLeft);
  if (game.mode === 'complete') {
    drawOverlayCard(`${level().title} — solved!`, [
      `All ${level().diffs.length} differences found in ${mins}, with ${formatClock(game.timeLeft)} to spare.`,
      `Scene score ${game.levelScore}  ·  best streak ×${game.bestCombo}  ·  ${game.mistakes} wrong click${game.mistakes === 1 ? '' : 's'}`,
      `Running total: ${game.score}`,
    ], [
      { label: `▶  Next: ${LEVELS[game.levelIndex + 1].title}`, action: () => startLevel(game.levelIndex + 1, true) },
      { label: 'Replay this scene', action: () => startLevel(game.levelIndex, false) },
    ]);
  } else if (game.mode === 'victory') {
    drawOverlayCard('Every twin unmasked!', [
      `Night Market Lane solved in ${mins}. All three scenes complete.`,
      `Final score ${game.score}  ·  best streak ×${game.bestCombo}`,
      'Sharp eyes. The twins never stood a chance.',
    ], [
      { label: '▶  Play again from the harbour', action: () => startLevel(0, false) },
      { label: 'Replay the Night Market', action: () => startLevel(2, false) },
    ]);
  } else if (game.mode === 'timeup') {
    drawOverlayCard('The clock wins this round', [
      `${remaining()} difference${remaining() === 1 ? '' : 's'} stayed hidden — they are ringed in red now.`,
      `Score ${game.score}  ·  ${game.mistakes} wrong clicks`,
    ], [
      { label: '↻  Try this scene again', action: () => startLevel(game.levelIndex, false) },
      { label: 'Back to the title', action: () => { game.mode = 'title'; } },
    ]);
  } else if (game.mode === 'paused') {
    drawOverlayCard('Paused', [
      `${remaining()} left in ${level().title} · ${formatClock(game.timeLeft)} on the clock`,
    ], [
      { label: '▶  Keep looking', action: togglePause },
      { label: 'Restart this scene', action: () => startLevel(game.levelIndex, false) },
    ]);
  }
}

function drawRipplesAndConfetti(now, dt) {
  game.ripples = game.ripples.filter((r) => now - r.at < 0.7);
  for (const r of game.ripples) {
    const age = (now - r.at) / 0.7;
    g.strokeStyle = r.good ? `rgba(255,207,77,${1 - age})` : `rgba(255,110,110,${1 - age})`;
    g.lineWidth = 3.5;
    g.beginPath(); g.arc(r.x, r.y, 10 + age * 34, 0, Math.PI * 2); g.stroke();
    if (!r.good) {
      const s = 9;
      g.beginPath();
      g.moveTo(r.x - s, r.y - s); g.lineTo(r.x + s, r.y + s);
      g.moveTo(r.x + s, r.y - s); g.lineTo(r.x - s, r.y + s);
      g.stroke();
    }
  }
  for (const c of game.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.spin += dt * 6;
    g.save();
    g.translate(c.x, c.y);
    g.rotate(c.spin);
    g.fillStyle = c.color;
    g.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    g.restore();
  }
  game.confetti = game.confetti.filter((c) => c.y < H + 30);
}

function drawReticle() {
  if (!game.reticle.shown || game.mode !== 'playing') return;
  const { x, y } = game.reticle;
  g.strokeStyle = '#4ecdc4';
  g.lineWidth = 2.6;
  g.beginPath(); g.arc(x, y, 17, 0, Math.PI * 2); g.stroke();
  g.beginPath();
  g.moveTo(x - 26, y); g.lineTo(x - 9, y);
  g.moveTo(x + 9, y); g.lineTo(x + 26, y);
  g.moveTo(x, y - 26); g.lineTo(x, y - 9);
  g.moveTo(x, y + 9); g.lineTo(x, y + 26);
  g.stroke();
  g.fillStyle = '#4ecdc4';
  g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill();
}

// ---- main loop ------------------------------------------------------------

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  const now = stamp / 1000;
  if (game.mode === 'playing' && !shotMode) {
    game.timeLeft -= dt;
    if (game.timeLeft <= 0) { game.timeLeft = 0; timeUp(); }
  }
  // Backdrop wash.
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#241d52');
  bg.addColorStop(1, '#14102b');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  drawHud(now);
  for (const panel of PANELS) drawPanel(panel, now, now);
  drawRipplesAndConfetti(now, dt);
  drawReticle();
  drawFooter(now);
  if (game.mode === 'title') drawTitle();
  else if (game.mode !== 'playing') drawEndCards();
  requestAnimationFrame(frame);
}

// ---- input ----------------------------------------------------------------

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  const { x, y } = toGameCoords(event);
  game.reticle.shown = false;
  handleClick(x, y);
});
canvas.addEventListener('pointermove', (event) => { game.hover = toGameCoords(event); });

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  const step = event.shiftKey ? 52 : 18;
  if (key.startsWith('arrow')) {
    event.preventDefault();
    game.reticle.shown = true;
    if (key === 'arrowleft') game.reticle.x -= step;
    if (key === 'arrowright') game.reticle.x += step;
    if (key === 'arrowup') game.reticle.y -= step;
    if (key === 'arrowdown') game.reticle.y += step;
    game.reticle.x = Math.max(10, Math.min(W - 10, game.reticle.x));
    game.reticle.y = Math.max(10, Math.min(H - 10, game.reticle.y));
  } else if (key === ' ' || key === 'enter') {
    event.preventDefault();
    if (game.mode === 'playing' && game.reticle.shown) handleClick(game.reticle.x, game.reticle.y);
    else if (game.mode === 'title') startLevel(0, false);
    else if (game.mode === 'complete') startLevel(game.levelIndex + 1, true);
    else if (game.mode === 'victory' || game.mode === 'timeup') startLevel(game.levelIndex, false);
    else if (game.mode === 'paused') togglePause();
  } else if (key === 'h') useHint(performance.now() / 1000);
  else if (key === 'p' || key === 'escape') togglePause();
  else if (key === 'm') setMuted(!isMuted());
  else if (key === 'r' && game.mode !== 'title') startLevel(game.levelIndex, false);
  else if (['1', '2', '3'].includes(key) && game.mode === 'title') startLevel(Number(key) - 1, false);
});

// Fit the 1280x720 stage into whatever window it is given.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---- screenshot staging ---------------------------------------------------
// ?shot=cover|greenhouse|market|win poses a real mid-game moment (timer
// frozen) so the entry screenshots are honest renders of this code.

const shotMode = new URLSearchParams(location.search).get('shot');
function stageShot(name) {
  const now = performance.now() / 1000;
  if (name === 'cover') {
    startLevel(0, false);
    game.score = 475; game.combo = 3; game.bestCombo = 3;
    game.timeLeft = 132;
    [2, 3, 5].forEach((i) => { game.found.add(i); game.foundAt.set(i, now - 2); });
    toast('Found: awning colourway  +200  ·  streak ×3', 999);
  } else if (name === 'greenhouse') {
    startLevel(1, false);
    game.score = 890; game.combo = 2; game.bestCombo = 4; game.hintsLeft = 2;
    game.timeLeft = 154;
    [0, 2, 4, 6].forEach((i) => { game.found.add(i); game.foundAt.set(i, now - 2); });
    game.hintIndex = 3; game.hintUntil = now + 999;
    toast('Hint: watch the pulsing ring. 2 hints left.', 999);
  } else if (name === 'market') {
    startLevel(2, false);
    game.score = 1425; game.combo = 5; game.bestCombo = 5;
    game.timeLeft = 187;
    [1, 4, 5, 6, 7].forEach((i) => { game.found.add(i); game.foundAt.set(i, now - 2); });
    toast('Found: lantern colour  +250  ·  streak ×5', 999);
  } else if (name === 'win') {
    startLevel(0, false);
    game.score = 1150; game.combo = 7; game.bestCombo = 7; game.mistakes = 1;
    game.timeLeft = 74;
    level().diffs.forEach((d, i) => { game.found.add(i); game.foundAt.set(i, now - 2); });
    game.mode = 'complete';
    game.levelScore = 1150;
  }
}
if (shotMode) stageShot(shotMode);

// A small handle for automated play-testing; harmless in normal play.
window.Twinlight = {
  state: () => ({
    mode: game.mode,
    level: game.levelIndex,
    found: [...game.found],
    remaining: remaining(),
    score: game.score,
    mistakes: game.mistakes,
    timeLeft: Math.round(game.timeLeft),
  }),
  diffScreenPos: (i, side = 0) => ({
    x: PANELS[side].x + level().diffs[i].x,
    y: PANELS[side].y + level().diffs[i].y,
  }),
  start: (i) => startLevel(i, false),
};

requestAnimationFrame(frame);
