// Tiny synthesised sound kit: every noise is an oscillator, so the game
// ships no audio files and stays silent until the first real click.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'sine', gain = 0.12) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t0 = ac.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// A found difference chimes higher the longer the streak runs.
export function playFound(combo) {
  const base = 660 * Math.pow(1.059, Math.min(combo, 8));
  tone(base, 0, 0.22, 'sine', 0.14);
  tone(base * 1.5, 0.07, 0.3, 'sine', 0.1);
}

export function playMiss() {
  tone(196, 0, 0.2, 'triangle', 0.12);
  tone(147, 0.05, 0.26, 'triangle', 0.1);
}

export function playHint() {
  tone(880, 0, 0.16, 'sine', 0.08);
  tone(1175, 0.12, 0.24, 'sine', 0.08);
}

export function playWin() {
  [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.42, 'sine', 0.12));
}

export function playClick() { tone(440, 0, 0.08, 'triangle', 0.06); }
