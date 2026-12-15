// Twinlight Twins — a spot-the-difference game in one module.
//
// Design notes (the why, not the what):
//
// One painter per scene, painted twice.
//   Each scene is a function that draws the whole picture from
//   scratch on a canvas. It takes one boolean: is this the second
//   twin? Where the twins disagree, the painter branches on that
//   boolean — a stripe changes colour, a gull is simply not drawn,
//   the moon thins. Painting both twins from the same code is what
//   guarantees the pictures agree everywhere else: there is no
//   second copy of the scene to drift out of sync, so every
//   difference on screen is one the diff list below declares, and
//   every declared difference is really on screen. That invariant
//   is the whole game; a difference a player can see but the list
//   does not know about would feel like cheating, and a listed
//   difference nobody can see would feel like a bug.
//
// Differences are data, not pixels.
//   A diff is { id, x, y, r, label } in normalised coordinates
//   (x and y are fractions of the canvas, r is a click radius in
//   canvas pixels). Clicks are tested against the list, never
//   against image data, so a generous radius can forgive a click
//   a few pixels off the lighthouse stripe without forgiving a
//   click on the sea. Labels exist so the game can say what you
//   found ("the lighthouse changed its stripes"), which turns a
//   bare ring into a small reward and teaches the eye what kind
//   of thing to hunt for next.
//
// Found rings are drawn on both twins.
//   When a difference is found, a numbered ring appears at the
//   same spot on both pictures. Ringing only the clicked twin
//   would leave the player unsure the game agreed about the other
//   one; ringing both closes the loop and makes progress visible
//   at a glance, which matters when the counter says three left.
//
// The clock, streaks and hints.
//   Two minutes a scene is long enough to be relaxing and short
//   enough that the last difference has tension. A wrong click
//   costs five seconds rather than points, because time is the
//   resource the player is already watching. Consecutive finds
//   without a miss build a streak that pays bonus points, which
//   rewards scanning carefully over clicking hopefully. Three
//   hints per scene pulse a ring around a still-hidden difference
//   for a moment — enough to rescue a stuck eye, not enough to
//   play the game for you, and hinted finds pay half points.
//
// Sound is synthesised, never loaded.
//   The game must play offline from static files, so there are no
//   audio assets: three short WebAudio tones (a rising chirp for
//   a find, a low buzz for a miss, a little arpeggio for a solved
//   scene) cover every event. The context is created on the first
//   user gesture, as browsers require, and M or the button mutes.
//
// Keyboard play is a first-class path.
//   Arrow keys move a reticle on the active twin, Tab switches
//   twin, Space clicks the reticle. The reticle is drawn only
//   after the first arrow key, so mouse players never see it.
//   Every button also has a key (H, P, R, M), and the overlay's
//   button is reachable with Enter, so a whole game can be played
//   without touching the mouse.
//
// Screenshot mode.
//   Query parameters (?scene=1&found=3&play=1) preset a scene with
//   some differences already found. That is how the hand-in
//   screenshots are taken: real renders of this exact code in the
//   states a player actually sees, not mock-ups.

const W = 880;
const H = 660;
const SCENE_SECONDS = 120;
const MISS_COST = 5;
const HINTS_PER_SCENE = 3;

// ----------------------------------------------------------------
// Tiny drawing helpers. Coordinates are canvas pixels; painters
// think in fractions of W and H and convert with X() and Y() so a
// scene description stays readable at any canvas size.
// ----------------------------------------------------------------
const X = (f) => f * W;
const Y = (f) => f * H;

function rect(g, x, y, w, h, colour) {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
}
function rrect(g, x, y, w, h, r, colour) {
  g.fillStyle = colour;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}
function circle(g, x, y, r, colour) {
  g.fillStyle = colour;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}
function ellipse(g, x, y, rx, ry, colour, rot = 0) {
  g.fillStyle = colour;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fill();
}
function tri(g, x1, y1, x2, y2, x3, y3, colour) {
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.lineTo(x3, y3);
  g.closePath();
  g.fill();
}
function line(g, x1, y1, x2, y2, colour, width = 3) {
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}
function skyGradient(g, stops) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  for (const [at, colour] of stops) grad.addColorStop(at, colour);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
}
function cloud(g, x, y, s, colour) {
  ellipse(g, x, y, 52 * s, 20 * s, colour);
  ellipse(g, x - 34 * s, y + 6 * s, 34 * s, 15 * s, colour);
  ellipse(g, x + 36 * s, y + 6 * s, 36 * s, 16 * s, colour);
  ellipse(g, x + 2 * s, y - 13 * s, 32 * s, 18 * s, colour);
}
function gull(g, x, y, s, colour) {
  g.strokeStyle = colour;
  g.lineWidth = 3.4 * s;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(x - 13 * s, y, 13 * s, Math.PI * 1.15, Math.PI * 1.95);
  g.stroke();
  g.beginPath();
  g.arc(x + 13 * s, y, 13 * s, Math.PI * 1.05, Math.PI * 1.85);
  g.stroke();
}
function leaf(g, x, y, len, angle, colour) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  ellipse(g, len / 2, 0, len / 2, len / 5.2, colour);
  line(g, 2, 0, len - 3, 0, 'rgba(0,0,0,0.18)', 2);
  g.restore();
}
function star(g, x, y, r, colour) {
  g.fillStyle = colour;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
}

// ----------------------------------------------------------------
// Scene 1 — Harbour at first light.
// ----------------------------------------------------------------
function paintHarbour(g, alt) {
  skyGradient(g, [[0, '#8ec9e8'], [0.45, '#f7d9a8'], [0.62, '#f9c784'], [1, '#f9c784']]);
  // Sun: full and golden on the first twin, smaller and pale on
  // the second — a difference of degree, the sneakiest kind.
  if (!alt) {
    circle(g, X(0.80), Y(0.20), 46, '#ffd166');
    circle(g, X(0.80), Y(0.20), 58, 'rgba(255,209,102,0.35)');
  } else {
    circle(g, X(0.80), Y(0.20), 30, '#f2e3b3');
    circle(g, X(0.80), Y(0.20), 40, 'rgba(242,227,179,0.35)');
  }
  cloud(g, X(0.30), Y(0.13), 1.0, 'rgba(255,250,240,0.92)');
  // The second twin grows an extra cloud near the sun.
  if (alt) cloud(g, X(0.60), Y(0.10), 0.8, 'rgba(255,250,240,0.92)');
  cloud(g, X(0.55), Y(0.24), 0.65, 'rgba(255,244,224,0.85)');
  // Gulls: three on the first twin, the middle one missing on
  // the second.
  gull(g, X(0.36), Y(0.20), 1.0, '#33526b');
  if (!alt) gull(g, X(0.45), Y(0.15), 0.8, '#33526b');
  gull(g, X(0.66), Y(0.30), 0.9, '#33526b');
  // Distant headland.
  g.fillStyle = '#7fa6a3';
  g.beginPath();
  g.moveTo(X(0.52), Y(0.58));
  g.quadraticCurveTo(X(0.72), Y(0.40), X(1.0), Y(0.52));
  g.lineTo(X(1.0), Y(0.62));
  g.lineTo(X(0.52), Y(0.62));
  g.closePath();
  g.fill();
  // Sea.
  const sea = g.createLinearGradient(0, Y(0.60), 0, H);
  sea.addColorStop(0, '#3d8fa8');
  sea.addColorStop(1, '#1f5f7a');
  g.fillStyle = sea;
  g.fillRect(0, Y(0.60), W, Y(0.40));
  // Sun path glittering on the water.
  g.fillStyle = 'rgba(255,209,102,0.5)';
  for (let i = 0; i < 9; i++) {
    const wRow = 26 + i * 13;
    rrect(g, X(0.80) - wRow / 2 + (i % 3 - 1) * 12, Y(0.635) + i * Y(0.038), wRow, 5, 3, 'rgba(255,209,102,0.5)');
  }
  // Wave flecks.
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 3;
  g.lineCap = 'round';
  const flecks = [[0.08, 0.70], [0.24, 0.78], [0.40, 0.70], [0.62, 0.84], [0.18, 0.90], [0.46, 0.92], [0.72, 0.72], [0.92, 0.90]];
  for (const [fx, fy] of flecks) {
    g.beginPath();
    g.arc(X(fx), Y(fy), 16, Math.PI * 1.1, Math.PI * 1.7);
    g.stroke();
  }
  // Rocky point and lighthouse, left.
  ellipse(g, X(0.15), Y(0.66), X(0.17), Y(0.07), '#5b6b73');
  ellipse(g, X(0.10), Y(0.63), X(0.10), Y(0.05), '#6d7f88');
  const lx = X(0.155);
  // Tower: tapered, striped. The stripes are red on the first
  // twin and teal on the second.
  const stripe = alt ? '#1f8a8a' : '#d64541';
  for (let i = 0; i < 4; i++) {
    const topY = Y(0.30) + i * Y(0.085);
    const wTop = 34 - i * 2;
    const wBot = 36 - i * 2;
    g.fillStyle = i % 2 === 0 ? '#fdf6e9' : stripe;
    g.beginPath();
    g.moveTo(lx - wTop, topY);
    g.lineTo(lx + wTop, topY);
    g.lineTo(lx + wBot, topY + Y(0.085));
    g.lineTo(lx - wBot, topY + Y(0.085));
    g.closePath();
    g.fill();
  }
  rect(g, lx - 30, Y(0.265), 60, 12, '#33526b');
  rect(g, lx - 20, Y(0.215), 40, Y(0.05), '#ffe9a8');
  line(g, lx - 20, Y(0.215), lx - 20, Y(0.265), '#33526b', 4);
  line(g, lx + 20, Y(0.215), lx + 20, Y(0.265), '#33526b', 4);
  tri(g, lx - 28, Y(0.215), lx + 28, Y(0.215), lx, Y(0.165), '#33526b');
  circle(g, lx, Y(0.158), 6, '#33526b');
  // Lamp beam, faint in the dawn.
  g.fillStyle = 'rgba(255,233,168,0.30)';
  g.beginPath();
  g.moveTo(lx + 18, Y(0.24));
  g.lineTo(X(0.52), Y(0.16));
  g.lineTo(X(0.52), Y(0.30));
  g.closePath();
  g.fill();
  // Keeper's cottage beside the lighthouse. Its window glows on
  // the first twin and is dark on the second.
  rect(g, X(0.255), Y(0.565), X(0.105), Y(0.095), '#fdf6e9');
  tri(g, X(0.245), Y(0.565), X(0.370), Y(0.565), X(0.307), Y(0.505), '#b5542f');
  rect(g, X(0.295), Y(0.605), X(0.026), Y(0.055), '#7a4a2b');
  rect(g, X(0.268), Y(0.585), X(0.024), Y(0.032), alt ? '#33526b' : '#ffd166');
  rect(g, X(0.330), Y(0.585), X(0.024), Y(0.032), '#ffd166');
  // Fishing boat, centre. Sail white, then orange; flag blue,
  // then green.
  const bx = X(0.53);
  const by = Y(0.72);
  line(g, bx, by - Y(0.20), bx, by, '#6b4a2f', 6);
  tri(g, bx + 6, by - Y(0.195), bx + 6, by - Y(0.02), bx + X(0.105), by - Y(0.02), alt ? '#f08c3c' : '#fdf6e9');
  tri(g, bx - 6, by - Y(0.17), bx - 6, by - Y(0.02), bx - X(0.075), by - Y(0.02), '#f3e2c2');
  tri(g, bx, by - Y(0.20), bx + X(0.045), by - Y(0.185), bx, by - Y(0.165), alt ? '#3f9e4d' : '#2f6fb2');
  g.fillStyle = '#a63d2f';
  g.beginPath();
  g.moveTo(bx - X(0.105), by);
  g.lineTo(bx + X(0.115), by);
  g.lineTo(bx + X(0.085), by + Y(0.055));
  g.lineTo(bx - X(0.075), by + Y(0.055));
  g.closePath();
  g.fill();
  rect(g, bx - X(0.105), by - 7, X(0.22), 9, '#7a4a2b');
  ellipse(g, bx, by + Y(0.075), X(0.10), 8, 'rgba(255,255,255,0.35)');
  // Buoy, right: red with a white band, then plain yellow.
  const ux = X(0.865);
  const uy = Y(0.80);
  tri(g, ux - 26, uy + 26, ux + 26, uy + 26, ux, uy - 34, alt ? '#f2c230' : '#d64541');
  if (!alt) rect(g, ux - 15, uy - 2, 30, 11, '#fdf6e9');
  circle(g, ux, uy - 40, 8, alt ? '#f2c230' : '#d64541');
  ellipse(g, ux, uy + 34, 40, 8, 'rgba(255,255,255,0.4)');
  // Foreground rocks, bottom left.
  ellipse(g, X(0.04), Y(0.99), X(0.13), Y(0.09), '#46545c');
  ellipse(g, X(0.16), Y(1.0), X(0.10), Y(0.07), '#55666f');
}

// ----------------------------------------------------------------
// Scene 2 — The botanist's glasshouse.
// ----------------------------------------------------------------
function paintGlasshouse(g, alt) {
  skyGradient(g, [[0, '#dff3e4'], [0.7, '#f4ecd2'], [1, '#e8dcc0']]);
  // Glass panes: mullions and a soft diagonal sheen.
  g.strokeStyle = 'rgba(90,130,110,0.45)';
  g.lineWidth = 5;
  for (let i = 0; i <= 4; i++) line(g, X(i / 4), 0, X(i / 4), Y(0.78), 'rgba(90,130,110,0.45)', 5);
  for (let i = 0; i <= 3; i++) line(g, 0, Y(i * 0.26), W, Y(i * 0.26), 'rgba(90,130,110,0.45)', 5);
  g.fillStyle = 'rgba(255,255,255,0.20)';
  g.beginPath();
  g.moveTo(X(0.08), 0);
  g.lineTo(X(0.34), 0);
  g.lineTo(X(0.10), Y(0.78));
  g.lineTo(0, Y(0.78));
  g.lineTo(0, Y(0.30));
  g.closePath();
  g.fill();
  // Arched roof line.
  g.strokeStyle = 'rgba(70,110,90,0.8)';
  g.lineWidth = 9;
  g.beginPath();
  g.arc(X(0.5), Y(0.86), X(0.52), Math.PI * 1.12, Math.PI * 1.88);
  g.stroke();
  // Hanging lamp: lit amber, then dark.
  line(g, X(0.50), 0, X(0.50), Y(0.13), '#5b6b5e', 4);
  tri(g, X(0.455), Y(0.20), X(0.545), Y(0.20), X(0.50), Y(0.125), '#2f6f5e');
  circle(g, X(0.50), Y(0.215), 15, alt ? '#9db3a4' : '#ffd166');
  if (!alt) circle(g, X(0.50), Y(0.215), 30, 'rgba(255,209,102,0.35)');
  // Butterfly: present on the first twin, gone on the second.
  if (!alt) {
    const fx = X(0.70);
    const fy = Y(0.22);
    ellipse(g, fx - 15, fy - 8, 16, 10, '#b388eb', -0.6);
    ellipse(g, fx + 15, fy - 8, 16, 10, '#b388eb', 0.6);
    ellipse(g, fx - 12, fy + 9, 12, 8, '#8e6cc8', 0.5);
    ellipse(g, fx + 12, fy + 9, 12, 8, '#8e6cc8', -0.5);
    ellipse(g, fx, fy, 4, 14, '#3c2f55');
  }
  // Floor boards.
  rect(g, 0, Y(0.78), W, Y(0.22), '#b08954');
  g.strokeStyle = 'rgba(90,60,30,0.5)';
  for (let i = 0; i < 6; i++) line(g, 0, Y(0.78) + i * Y(0.04), W, Y(0.78) + i * Y(0.04), 'rgba(90,60,30,0.5)', 3);
  // Potting bench across the middle.
  rect(g, X(0.06), Y(0.66), X(0.88), 16, '#7a5a38');
  rect(g, X(0.09), Y(0.685), 14, Y(0.13), '#65492c');
  rect(g, X(0.89), Y(0.685), 14, Y(0.13), '#65492c');
  // Sunflower, far left: in full bloom, then just leaves — the
  // bloom is the difference.
  const sx = X(0.14);
  line(g, sx, Y(0.66), sx, Y(0.30), '#3f7d3a', 8);
  leaf(g, sx, Y(0.52), 74, -0.5, '#4c9950');
  leaf(g, sx, Y(0.44), 66, Math.PI + 0.5, '#57a75c');
  if (!alt) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ellipse(g, sx + Math.cos(a) * 40, Y(0.255) + Math.sin(a) * 40, 24, 11, '#f6b73c', a);
    }
    circle(g, sx, Y(0.255), 30, '#7a4a21');
    circle(g, sx - 9, Y(0.245), 4, '#5d3717');
    circle(g, sx + 10, Y(0.265), 4, '#5d3717');
    circle(g, sx + 2, Y(0.235), 4, '#5d3717');
  } else {
    leaf(g, sx, Y(0.32), 58, -1.1, '#4c9950');
    leaf(g, sx, Y(0.32), 58, Math.PI + 1.1, '#57a75c');
    circle(g, sx, Y(0.29), 13, '#7fae56');
  }
  // Terracotta pot for the sunflower; its band is plain, then
  // striped.
  tri(g, sx - 34, Y(0.66), sx + 34, Y(0.66), sx + 26, Y(0.56), '#c1663e');
  tri(g, sx - 34, Y(0.66), sx - 26, Y(0.56), sx + 26, Y(0.56), '#c1663e');
  rect(g, sx - 38, Y(0.545), 76, 16, '#a8542f');
  if (alt) {
    rect(g, sx - 30, Y(0.60), 60, 7, '#f4ecd2');
    rect(g, sx - 27, Y(0.625), 54, 7, '#f4ecd2');
  }
  // Tomato plant, centre-left: ripe red fruit, then green.
  const tx = X(0.36);
  line(g, tx, Y(0.66), tx, Y(0.34), '#3f7d3a', 6);
  leaf(g, tx, Y(0.46), 62, -0.35, '#4c9950');
  leaf(g, tx, Y(0.40), 58, Math.PI + 0.4, '#57a75c');
  leaf(g, tx, Y(0.56), 54, -0.8, '#57a75c');
  const fruit = alt ? '#8fbf5a' : '#d64541';
  circle(g, tx - 26, Y(0.50), 16, fruit);
  circle(g, tx + 24, Y(0.44), 15, fruit);
  circle(g, tx + 6, Y(0.585), 14, fruit);
  circle(g, tx - 31, Y(0.49), 5, 'rgba(255,255,255,0.55)');
  tri(g, tx - 30, Y(0.66), tx + 30, Y(0.66), tx + 23, Y(0.575), '#8a6d4b');
  tri(g, tx - 30, Y(0.66), tx - 23, Y(0.575), tx + 23, Y(0.575), '#8a6d4b');
  rect(g, tx - 34, Y(0.562), 68, 14, '#755c3e');
  // Seedling tray, centre.
  rect(g, X(0.47), Y(0.615), X(0.16), Y(0.045), '#5b4a35');
  for (let i = 0; i < 4; i++) {
    const px = X(0.495) + i * X(0.04);
    line(g, px, Y(0.615), px, Y(0.575), '#4c9950', 4);
    leaf(g, px, Y(0.575), 26, -0.7, '#67b96c');
    leaf(g, px, Y(0.575), 26, Math.PI + 0.7, '#57a75c');
  }
  // Watering can, centre-right: teal, then red.
  const wx = X(0.705);
  const wy = Y(0.66);
  const can = alt ? '#c0392b' : '#1f8a8a';
  rrect(g, wx - 42, wy - 62, 84, 62, 12, can);
  tri(g, wx - 42, wy - 48, wx - 88, wy - 78, wx - 80, wy - 60, can);
  circle(g, wx - 90, wy - 80, 11, can);
  g.strokeStyle = can;
  g.lineWidth = 9;
  g.beginPath();
  g.arc(wx + 8, wy - 62, 34, Math.PI, Math.PI * 2);
  g.stroke();
  line(g, wx + 42, wy - 52, wx + 66, wy - 30, can, 10);
  // Tall fern, right.
  const fx2 = X(0.875);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.34;
    leaf(g, fx2, Y(0.58), 118 - Math.abs(i - 3) * 12, a, i % 2 ? '#4c9950' : '#3f8a46');
  }
  tri(g, fx2 - 36, Y(0.66), fx2 + 36, Y(0.66), fx2 + 28, Y(0.56), '#46617a');
  tri(g, fx2 - 36, Y(0.66), fx2 - 28, Y(0.56), fx2 + 28, Y(0.56), '#46617a');
  rect(g, fx2 - 40, Y(0.545), 80, 16, '#38506a');
  // Little sign on the bench: a flower, then a leaf.
  const gx = X(0.585);
  line(g, gx, Y(0.66), gx, Y(0.545), '#7a5a38', 6);
  rrect(g, gx - 34, Y(0.455), 68, Y(0.09), 8, '#fdf6e9');
  g.strokeStyle = '#b08954';
  g.lineWidth = 3;
  g.strokeRect(gx - 34, Y(0.455), 68, Y(0.09));
  if (!alt) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      circle(g, gx + Math.cos(a) * 13, Y(0.50) + Math.sin(a) * 13, 9, '#e87ea1');
    }
    circle(g, gx, Y(0.50), 8, '#ffd166');
  } else {
    leaf(g, gx - 16, Y(0.525), 42, -0.9, '#4c9950');
  }
  // Cat asleep under the bench: present, then gone.
  if (!alt) {
    const cx = X(0.30);
    const cy = Y(0.86);
    ellipse(g, cx, cy, 58, 26, '#e8a15c');
    circle(g, cx + 52, cy - 12, 22, '#e8a15c');
    tri(g, cx + 38, cy - 28, cx + 48, cy - 44, cx + 52, cy - 26, '#e8a15c');
    tri(g, cx + 56, cy - 30, cx + 68, cy - 42, cx + 70, cy - 24, '#e8a15c');
    g.strokeStyle = '#c47f3e';
    g.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(cx - 24 + i * 22, cy - 8, 14, Math.PI * 1.15, Math.PI * 1.75);
      g.stroke();
    }
    g.strokeStyle = '#e8a15c';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(cx - 58, cy + 6, 26, Math.PI * 0.4, Math.PI * 1.25);
    g.stroke();
    line(g, cx + 44, cy - 12, cx + 56, cy - 12, '#8a5a2b', 3);
  }
  // Sacks and a spare pot on the floor, right.
  ellipse(g, X(0.66), Y(0.88), 52, 34, '#cbb27f');
  ellipse(g, X(0.74), Y(0.90), 44, 28, '#b89a63');
  tri(g, X(0.845), Y(0.92), X(0.915), Y(0.92), X(0.90), Y(0.845), '#c1663e');
  tri(g, X(0.845), Y(0.92), X(0.86), Y(0.845), X(0.90), Y(0.845), '#c1663e');
}

// ----------------------------------------------------------------
// Scene 3 — Night market lane.
// ----------------------------------------------------------------
function paintNightMarket(g, alt) {
  skyGradient(g, [[0, '#1d2447'], [0.55, '#33356b'], [1, '#4a3a6b']]);
  // Stars.
  const stars = [[0.06, 0.08], [0.18, 0.16], [0.30, 0.06], [0.44, 0.12], [0.58, 0.07], [0.68, 0.18], [0.38, 0.22], [0.92, 0.24], [0.12, 0.28]];
  for (const [sx, sy] of stars) star(g, X(sx), Y(sy), 7, 'rgba(255,244,200,0.9)');
  // Moon: full, then a crescent.
  circle(g, X(0.845), Y(0.14), 38, '#f7ead0');
  circle(g, X(0.83), Y(0.125), 7, '#e3d3ae');
  circle(g, X(0.865), Y(0.165), 5, '#e3d3ae');
  if (alt) circle(g, X(0.872), Y(0.125), 34, '#262b52');
  // Rooftops silhouette.
  g.fillStyle = '#232a4d';
  g.beginPath();
  g.moveTo(0, Y(0.42));
  g.lineTo(X(0.16), Y(0.42));
  g.lineTo(X(0.22), Y(0.33));
  g.lineTo(X(0.34), Y(0.42));
  g.lineTo(X(0.55), Y(0.42));
  g.lineTo(X(0.62), Y(0.34));
  g.lineTo(X(0.74), Y(0.42));
  g.lineTo(W, Y(0.42));
  g.lineTo(W, Y(0.50));
  g.lineTo(0, Y(0.50));
  g.closePath();
  g.fill();
  // Lit windows in the rooftops, peeking over the stalls.
  rect(g, X(0.07), Y(0.45), 20, 26, '#ffd166');
  rect(g, X(0.27), Y(0.45), 20, 26, '#ffd166');
  rect(g, X(0.66), Y(0.45), 20, 26, '#ffd166');
  rect(g, X(0.90), Y(0.45), 20, 26, '#ffb35c');
  // String lights across the lane; one bulb is out on the second
  // twin.
  g.strokeStyle = 'rgba(20,20,40,0.85)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(X(0.02), Y(0.30));
  g.quadraticCurveTo(X(0.50), Y(0.44), X(0.98), Y(0.28));
  g.stroke();
  const bulbColours = ['#ffd166', '#ff8fa3', '#8ec9e8', '#a7e8a0', '#ffb35c'];
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const bx = X(0.02) + t * X(0.96);
    const by = Y(0.30) + Math.sin(t * Math.PI) * Y(0.085) - t * Y(0.02) + 12;
    if (alt && i === 7) {
      circle(g, bx, by, 8, '#4a4f75');
    } else {
      circle(g, bx, by, 10, bulbColours[i % bulbColours.length]);
      circle(g, bx, by, 18, 'rgba(255,209,102,0.22)');
    }
  }
  // Lane floor with lantern light pools.
  rect(g, 0, Y(0.82), W, Y(0.18), '#2c2a4a');
  ellipse(g, X(0.25), Y(0.90), X(0.20), Y(0.05), 'rgba(255,179,92,0.20)');
  ellipse(g, X(0.75), Y(0.90), X(0.20), Y(0.05), 'rgba(255,143,163,0.18)');
  // Left stall: striped awning (red/cream, then teal/cream),
  // crates of oranges, a hanging lantern that changes colour.
  const stall = (cx, awningA, lanternColour) => {
    rect(g, cx - X(0.16), Y(0.62), X(0.32), Y(0.20), '#5d4630');
    rect(g, cx - X(0.16), Y(0.62), X(0.32), 14, '#7a5a38');
    line(g, cx - X(0.15), Y(0.82), cx - X(0.15), Y(0.47), '#4a3826', 8);
    line(g, cx + X(0.15), Y(0.82), cx + X(0.15), Y(0.47), '#4a3826', 8);
    for (let i = 0; i < 6; i++) {
      const x0 = cx - X(0.185) + i * X(0.0617);
      g.fillStyle = i % 2 === 0 ? awningA : '#fdf6e9';
      g.beginPath();
      g.moveTo(x0, Y(0.535));
      g.lineTo(x0 + X(0.0617), Y(0.535));
      g.lineTo(cx + (x0 + X(0.0617) - cx) * 0.82, Y(0.445));
      g.lineTo(cx + (x0 - cx) * 0.82, Y(0.445));
      g.closePath();
      g.fill();
      circle(g, x0 + X(0.0308), Y(0.538), 13, i % 2 === 0 ? awningA : '#fdf6e9');
    }
    // Lantern under the awning.
    line(g, cx, Y(0.535), cx, Y(0.565), '#2c2a4a', 3);
    ellipse(g, cx, Y(0.60), 24, 30, lanternColour);
    ellipse(g, cx, Y(0.60), 40, 44, 'rgba(255,179,92,0.20)');
    line(g, cx - 24, Y(0.60), cx + 24, Y(0.60), 'rgba(0,0,0,0.22)', 3);
    rect(g, cx - 10, Y(0.565), 20, 7, '#8a5a2b');
    rect(g, cx - 10, Y(0.632), 20, 7, '#8a5a2b');
  };
  stall(X(0.235), alt ? '#1f8a8a' : '#d64541', alt ? '#b388eb' : '#e4572e');
  stall(X(0.765), '#7a4fa3', '#ffb35c');
  // Oranges on the left counter; apples on the right.
  for (let i = 0; i < 5; i++) circle(g, X(0.125) + i * 34, Y(0.605), 15, '#f08c3c');
  for (let i = 0; i < 4; i++) circle(g, X(0.145) + i * 34, Y(0.572), 15, '#f6a04d');
  for (let i = 0; i < 5; i++) circle(g, X(0.655) + i * 34, Y(0.605), 15, '#d64541');
  for (let i = 0; i < 4; i++) circle(g, X(0.675) + i * 34, Y(0.572), 15, '#e4574e');
  // Steam over a noodle pot between the stalls: three swirls,
  // then two.
  rect(g, X(0.455), Y(0.70), X(0.09), Y(0.10), '#39406e');
  ellipse(g, X(0.50), Y(0.70), X(0.045), 12, '#59619c');
  g.strokeStyle = 'rgba(240,244,255,0.8)';
  g.lineWidth = 5;
  const swirls = alt ? [0.475, 0.525] : [0.465, 0.50, 0.535];
  for (const sx of swirls) {
    g.beginPath();
    g.moveTo(X(sx), Y(0.68));
    g.bezierCurveTo(X(sx - 0.018), Y(0.63), X(sx + 0.018), Y(0.60), X(sx), Y(0.545));
    g.stroke();
  }
  // Sign board over the lane: a round moon sign, then a star.
  line(g, X(0.50), Y(0.30), X(0.50), Y(0.345), '#2c2a4a', 4);
  rrect(g, X(0.44), Y(0.345), X(0.12), Y(0.105), 12, '#fdf6e9');
  if (!alt) {
    circle(g, X(0.50), Y(0.397), 24, '#f2c230');
    circle(g, X(0.512), Y(0.388), 20, '#fdf6e9');
  } else {
    star(g, X(0.50), Y(0.397), 27, '#f2c230');
  }
  // Umbrella leaning on the right stall: pink, then blue.
  const ux = X(0.945);
  g.fillStyle = alt ? '#4a90d9' : '#e87ea1';
  g.beginPath();
  g.arc(ux, Y(0.72), 52, Math.PI, Math.PI * 2);
  g.closePath();
  g.fill();
  line(g, ux, Y(0.72), ux - 14, Y(0.90), '#d8d8e8', 5);
  // Cat on a crate, bottom left: tail up, then tail down — a
  // silhouette difference.
  rect(g, X(0.045), Y(0.845), X(0.11), Y(0.085), '#6b4a2f');
  line(g, X(0.045), Y(0.887), X(0.155), Y(0.887), '#54391f', 4);
  const cx = X(0.10);
  ellipse(g, cx, Y(0.815), 34, 24, '#20263f');
  circle(g, cx + 30, Y(0.785), 18, '#20263f');
  tri(g, cx + 18, Y(0.772), cx + 26, Y(0.745), cx + 32, Y(0.770), '#20263f');
  tri(g, cx + 34, Y(0.770), cx + 44, Y(0.748), cx + 46, Y(0.775), '#20263f');
  circle(g, cx + 36, Y(0.785), 3.4, '#ffd166');
  g.strokeStyle = '#20263f';
  g.lineWidth = 9;
  g.beginPath();
  if (!alt) g.arc(cx - 38, Y(0.775), 24, Math.PI * 0.9, Math.PI * 1.9);
  else g.arc(cx - 30, Y(0.835), 26, Math.PI * 0.15, Math.PI * 0.95);
  g.stroke();
  // Bunting flags on the right stall pole: the middle flag
  // changes from gold to green.
  line(g, X(0.615), Y(0.47), X(0.615), Y(0.82), '#4a3826', 6);
  const flags = ['#e4572e', alt ? '#3f9e4d' : '#f2c230', '#4a90d9'];
  flags.forEach((colour, i) => {
    tri(g, X(0.615), Y(0.50) + i * Y(0.07), X(0.615), Y(0.545) + i * Y(0.07), X(0.665), Y(0.522) + i * Y(0.07), colour);
  });
}

// ----------------------------------------------------------------
// The scene catalogue. Diff coordinates were chosen to sit on the
// feature each painter branches on; radii are generous where the
// feature is large (a sail) and tighter where neighbours crowd.
// ----------------------------------------------------------------
const SCENES = [
  {
    name: 'Harbour at first light',
    paint: paintHarbour,
    diffs: [
      { id: 'stripes', x: 0.155, y: 0.45, r: 62, label: 'the lighthouse changed its stripes' },
      { id: 'sun', x: 0.80, y: 0.20, r: 58, label: 'the sun shrank and paled' },
      { id: 'cloud', x: 0.60, y: 0.10, r: 56, label: 'an extra cloud drifted in' },
      { id: 'gull', x: 0.45, y: 0.15, r: 46, label: 'a gull flew away' },
      { id: 'window', x: 0.280, y: 0.601, r: 40, label: "the cottage window went dark" },
      { id: 'sail', x: 0.565, y: 0.635, r: 58, label: 'the big sail turned orange' },
      { id: 'flag', x: 0.548, y: 0.535, r: 40, label: 'the boat flag changed colour' },
      { id: 'buoy', x: 0.865, y: 0.79, r: 52, label: 'the buoy lost its band' },
    ],
  },
  {
    name: "The botanist's glasshouse",
    paint: paintGlasshouse,
    diffs: [
      { id: 'bloom', x: 0.14, y: 0.255, r: 62, label: 'the sunflower lost its bloom' },
      { id: 'pot', x: 0.14, y: 0.61, r: 48, label: 'the sunflower pot gained stripes' },
      { id: 'tomatoes', x: 0.36, y: 0.50, r: 56, label: 'the tomatoes went green' },
      { id: 'lamp', x: 0.50, y: 0.20, r: 50, label: 'the hanging lamp went out' },
      { id: 'sign', x: 0.585, y: 0.50, r: 48, label: 'the sign flower became a leaf' },
      { id: 'butterfly', x: 0.70, y: 0.22, r: 50, label: 'the butterfly fluttered off' },
      { id: 'can', x: 0.705, y: 0.615, r: 58, label: 'the watering can turned red' },
      { id: 'cat', x: 0.315, y: 0.855, r: 66, label: 'the cat woke and wandered off' },
    ],
  },
  {
    name: 'Night market lane',
    paint: paintNightMarket,
    diffs: [
      { id: 'moon', x: 0.845, y: 0.14, r: 56, label: 'the moon thinned to a crescent' },
      { id: 'bulb', x: 0.692, y: 0.373, r: 44, label: 'one string bulb went out' },
      { id: 'cattail', x: 0.062, y: 0.79, r: 48, label: "the crate cat's tail drooped" },
      { id: 'sign', x: 0.50, y: 0.397, r: 50, label: 'the sign moon became a star' },
      { id: 'awning', x: 0.16, y: 0.49, r: 58, label: 'the left awning turned teal' },
      { id: 'lantern', x: 0.235, y: 0.60, r: 50, label: 'the left lantern turned purple' },
      { id: 'steam', x: 0.50, y: 0.61, r: 48, label: 'a steam swirl vanished' },
      { id: 'umbrella', x: 0.945, y: 0.695, r: 54, label: 'the umbrella turned blue' },
      { id: 'flag', x: 0.635, y: 0.592, r: 42, label: 'the middle bunting flag changed' },
    ],
  },
];

// ----------------------------------------------------------------
// Sound: three synthesised tones, no assets.
// ----------------------------------------------------------------
const Sound = {
  ctx: null,
  muted: false,
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(freq, at, dur, type = 'sine', gain = 0.16) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  },
  found(streak) {
    const base = 660 + Math.min(streak, 6) * 60;
    this.tone(base, 0, 0.14);
    this.tone(base * 1.5, 0.09, 0.18);
  },
  miss() {
    this.tone(170, 0, 0.22, 'triangle', 0.18);
    this.tone(128, 0.05, 0.24, 'triangle', 0.14);
  },
  solved() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.11, 0.26));
  },
  hint() {
    this.tone(1180, 0, 0.12, 'sine', 0.10);
    this.tone(1180, 0.18, 0.12, 'sine', 0.10);
  },
};

// ----------------------------------------------------------------
// Game state and flow.
// ----------------------------------------------------------------
const els = {};
for (const id of ['cvLeft', 'cvRight', 'figLeft', 'figRight', 'leftNum', 'clockNum',
  'clockStat', 'scoreNum', 'sceneName', 'hintBtn', 'hintNum', 'pauseBtn',
  'restartBtn', 'soundBtn', 'message', 'overlay', 'ovTitle', 'ovText', 'ovButton']) {
  els[id] = document.getElementById(id);
}
const ctxLeft = els.cvLeft.getContext('2d');
const ctxRight = els.cvRight.getContext('2d');

const game = {
  sceneIndex: 0,
  found: new Set(),
  foundOrder: [],
  hinted: new Set(),
  hintsLeft: HINTS_PER_SCENE,
  secondsLeft: SCENE_SECONDS,
  score: 0,
  streak: 0,
  playing: false,
  paused: false,
  hintPulse: null, // { diff, until }
  missMarks: [],   // { x, y, side, until }
  reticle: { side: 0, x: 0.5, y: 0.5, shown: false },
  timer: null,
};

function scene() {
  return SCENES[game.sceneIndex];
}
function remaining() {
  return scene().diffs.filter((d) => !game.found.has(d.id));
}
function say(text) {
  els.message.textContent = text;
}
function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawSide(g, alt) {
  scene().paint(g, alt);
  // Numbered rings for everything found so far, on both twins.
  game.foundOrder.forEach((id, i) => {
    const d = scene().diffs.find((v) => v.id === id);
    const x = X(d.x);
    const y = Y(d.y);
    g.strokeStyle = '#ffd166';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(x, y, Math.max(30, d.r * 0.72), 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(20,26,51,0.85)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, Math.max(30, d.r * 0.72) + 4, 0, Math.PI * 2);
    g.stroke();
    circle(g, x + Math.max(30, d.r * 0.72) * 0.72, y - Math.max(30, d.r * 0.72) * 0.72, 15, '#ffd166');
    g.fillStyle = '#141a33';
    g.font = 'bold 17px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(i + 1), x + Math.max(30, d.r * 0.72) * 0.72, y - Math.max(30, d.r * 0.72) * 0.72 + 1);
  });
  // A pulsing hint ring while a hint is active.
  if (game.hintPulse && performance.now() < game.hintPulse.until) {
    const d = game.hintPulse.diff;
    const phase = (performance.now() % 600) / 600;
    g.strokeStyle = `rgba(255,143,163,${1 - phase * 0.7})`;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(X(d.x), Y(d.y), 34 + phase * 30, 0, Math.PI * 2);
    g.stroke();
  }
  // Brief red crosses where wrong clicks landed, this side only.
  const now = performance.now();
  for (const m of game.missMarks) {
    if (m.side !== (alt ? 1 : 0) || now > m.until) continue;
    line(g, X(m.x) - 16, Y(m.y) - 16, X(m.x) + 16, Y(m.y) + 16, '#ff5d73', 6);
    line(g, X(m.x) + 16, Y(m.y) - 16, X(m.x) - 16, Y(m.y) + 16, '#ff5d73', 6);
  }
  // Keyboard reticle, only once the player has used the arrows.
  const r = game.reticle;
  if (r.shown && r.side === (alt ? 1 : 0) && game.playing) {
    const x = X(r.x);
    const y = Y(r.y);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y, 22, 0, Math.PI * 2);
    g.stroke();
    line(g, x - 32, y, x - 12, y, '#ffffff', 3);
    line(g, x + 12, y, x + 32, y, '#ffffff', 3);
    line(g, x, y - 32, x, y - 12, '#ffffff', 3);
    line(g, x, y + 12, x, y + 32, '#ffffff', 3);
    circle(g, x, y, 3.5, '#ffd166');
  }
}
function draw() {
  drawSide(ctxLeft, false);
  drawSide(ctxRight, true);
  els.figLeft.classList.toggle('active', game.reticle.shown && game.reticle.side === 0);
  els.figRight.classList.toggle('active', game.reticle.shown && game.reticle.side === 1);
}
function refreshHud() {
  els.leftNum.textContent = String(remaining().length);
  els.clockNum.textContent = fmtClock(game.secondsLeft);
  els.clockStat.classList.toggle('warn', game.secondsLeft <= 20 && game.playing);
  els.scoreNum.textContent = String(game.score);
  els.hintNum.textContent = String(game.hintsLeft);
  els.hintBtn.disabled = !game.playing || game.hintsLeft <= 0 || remaining().length === 0;
  els.sceneName.textContent = `${scene().name} · scene ${game.sceneIndex + 1} of ${SCENES.length}`;
  els.pauseBtn.textContent = game.paused ? 'Resume' : 'Pause';
}

function startScene(index, keepScore) {
  game.sceneIndex = index;
  game.found = new Set();
  game.foundOrder = [];
  game.hinted = new Set();
  game.hintsLeft = HINTS_PER_SCENE;
  game.secondsLeft = SCENE_SECONDS;
  game.streak = 0;
  game.paused = false;
  game.hintPulse = null;
  game.missMarks = [];
  if (!keepScore) game.score = 0;
  game.playing = true;
  els.overlay.hidden = true;
  say(`${scene().diffs.length} differences are hiding in this scene.`);
  refreshHud();
  draw();
}
function stopTimer() {
  if (game.timer) clearInterval(game.timer);
  game.timer = null;
}
function startTimer() {
  stopTimer();
  let last = performance.now();
  game.timer = setInterval(() => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    if (!game.playing || game.paused) return;
    game.secondsLeft -= dt;
    if (game.secondsLeft <= 0) {
      game.secondsLeft = 0;
      refreshHud();
      timeUp();
      return;
    }
    refreshHud();
    // Redraw while a hint pulses or miss marks fade.
    if (game.hintPulse || game.missMarks.length) draw();
  }, 100);
}
function showOverlay(title, text, button, onClick) {
  els.ovTitle.textContent = title;
  els.ovText.innerHTML = text;
  els.ovButton.textContent = button;
  els.overlay.hidden = false;
  els.ovButton.onclick = () => {
    Sound.ensure();
    onClick();
  };
  els.ovButton.focus();
}
function sceneSolved() {
  game.playing = false;
  const timeBonus = Math.ceil(game.secondsLeft) * 5;
  game.score += timeBonus;
  Sound.solved();
  refreshHud();
  draw();
  const last = game.sceneIndex === SCENES.length - 1;
  showOverlay(
    last ? 'All three scenes solved' : 'Scene solved',
    `<span class="big">Every difference found, with ${fmtClock(game.secondsLeft)} to spare ` +
      `(+${timeBonus} time bonus).</span><br>Score so far: ${game.score}.` +
      (last ? '<br>The twins agree at last — or do they? Play again and beat your score.' : ''),
    last ? 'Play again' : 'Next scene',
    () => startScene(last ? 0 : game.sceneIndex + 1, !last),
  );
}
function timeUp() {
  game.playing = false;
  Sound.miss();
  const left = remaining();
  // Reveal what was hiding, ringed, so the player learns the eye.
  for (const d of left) {
    game.found.add(d.id);
    game.foundOrder.push(d.id);
  }
  draw();
  refreshHud();
  showOverlay(
    'Time up',
    `<span class="big">${left.length} difference${left.length === 1 ? '' : 's'} stayed hidden</span> — ` +
      `now ringed on both twins so you can see where they were.<br>Score so far: ${game.score}.`,
    'Try this scene again',
    () => startScene(game.sceneIndex, true),
  );
}
function guess(side, fx, fy) {
  if (!game.playing || game.paused) return;
  Sound.ensure();
  // Nearest unfound difference whose radius covers the click.
  let best = null;
  let bestDist = Infinity;
  for (const d of remaining()) {
    const dist = Math.hypot(X(fx) - X(d.x), Y(fy) - Y(d.y));
    if (dist <= d.r && dist < bestDist) {
      best = d;
      bestDist = dist;
    }
  }
  if (best) {
    game.found.add(best.id);
    game.foundOrder.push(best.id);
    game.streak += 1;
    const hinted = game.hinted.has(best.id);
    const points = (hinted ? 50 : 100) + Math.min(game.streak - 1, 5) * 20;
    game.score += points;
    Sound.found(game.streak);
    say(`Found it — ${best.label}. +${points}${game.streak > 1 ? ` · streak ×${game.streak}` : ''}`);
    refreshHud();
    draw();
    if (remaining().length === 0) sceneSolved();
  } else {
    // Clicking an already-found ring is not a miss; anything
    // else costs five seconds and breaks the streak.
    const already = scene().diffs.some(
      (d) => game.found.has(d.id) && Math.hypot(X(fx) - X(d.x), Y(fy) - Y(d.y)) <= d.r,
    );
    if (already) {
      say('That one is already ringed — the twins still hide more.');
      return;
    }
    game.streak = 0;
    game.secondsLeft = Math.max(0, game.secondsLeft - MISS_COST);
    game.missMarks.push({ x: fx, y: fy, side, until: performance.now() + 700 });
    Sound.miss();
    say(`Not a difference — the twins agree there. −${MISS_COST} seconds.`);
    refreshHud();
    draw();
    if (game.secondsLeft <= 0) timeUp();
  }
}
function useHint() {
  if (!game.playing || game.paused || game.hintsLeft <= 0) return;
  const left = remaining();
  if (!left.length) return;
  Sound.ensure();
  const d = left[Math.floor(Math.random() * left.length)];
  game.hintsLeft -= 1;
  game.hinted.add(d.id);
  game.hintPulse = { diff: d, until: performance.now() + 2400 };
  Sound.hint();
  say('A pink ring pulses around one hiding difference…');
  refreshHud();
  draw();
}
function togglePause() {
  if (!game.playing) return;
  game.paused = !game.paused;
  say(game.paused ? 'Paused. The twins wait.' : 'Back to spotting.');
  refreshHud();
  draw();
}
function toggleSound() {
  Sound.muted = !Sound.muted;
  els.soundBtn.textContent = Sound.muted ? 'Sound off' : 'Sound on';
}

// Pointer input on either twin.
function canvasPoint(canvas, event) {
  const box = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - box.left) / box.width,
    y: (event.clientY - box.top) / box.height,
  };
}
els.cvLeft.addEventListener('pointerdown', (e) => {
  const p = canvasPoint(els.cvLeft, e);
  guess(0, p.x, p.y);
});
els.cvRight.addEventListener('pointerdown', (e) => {
  const p = canvasPoint(els.cvRight, e);
  guess(1, p.x, p.y);
});
els.hintBtn.addEventListener('click', useHint);
els.pauseBtn.addEventListener('click', togglePause);
els.restartBtn.addEventListener('click', () => {
  if (game.playing || !els.overlay.hidden) startScene(game.sceneIndex, true);
});
els.soundBtn.addEventListener('click', toggleSound);

// Keyboard play.
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  const r = game.reticle;
  const step = e.shiftKey ? 0.012 : 0.04;
  if (key === 'arrowleft' || key === 'arrowright' || key === 'arrowup' || key === 'arrowdown') {
    e.preventDefault();
    r.shown = true;
    if (key === 'arrowleft') r.x = Math.max(0.01, r.x - step);
    if (key === 'arrowright') r.x = Math.min(0.99, r.x + step);
    if (key === 'arrowup') r.y = Math.max(0.01, r.y - step);
    if (key === 'arrowdown') r.y = Math.min(0.99, r.y + step);
    draw();
  } else if (key === 'tab') {
    e.preventDefault();
    r.shown = true;
    r.side = r.side === 0 ? 1 : 0;
    draw();
  } else if (key === ' ' || key === 'enter') {
    if (!els.overlay.hidden) return; // let the overlay button take it
    e.preventDefault();
    guess(r.side, r.x, r.y);
  } else if (key === 'h') useHint();
  else if (key === 'p') togglePause();
  else if (key === 'r') startScene(game.sceneIndex, true);
  else if (key === 'm') toggleSound();
});

// ----------------------------------------------------------------
// Boot. Default: cover overlay over the harbour, clock stopped.
// Screenshot parameters preset a scene mid-game instead.
// ----------------------------------------------------------------
const params = new URLSearchParams(location.search);
const startIndex = Math.min(SCENES.length - 1, Math.max(0, Number(params.get('scene') || 0)));
game.sceneIndex = startIndex;
game.secondsLeft = SCENE_SECONDS;
refreshHud();
draw();
startTimer();
if (params.get('play') === '1' || params.has('found')) {
  startScene(startIndex, false);
  const preFound = Math.min(scene().diffs.length, Math.max(0, Number(params.get('found') || 0)));
  for (let i = 0; i < preFound; i++) {
    game.found.add(scene().diffs[i].id);
    game.foundOrder.push(scene().diffs[i].id);
  }
  game.score = preFound * 120;
  game.streak = preFound;
  game.secondsLeft = SCENE_SECONDS - preFound * 11;
  if (preFound > 0) say(`Found it — ${scene().diffs[preFound - 1].label}.`);
  refreshHud();
  draw();
} else {
  showOverlay(
    'Twinlight Twins',
    'Three painted scenes, each shown twice. Seven to nine details quietly ' +
      'disagree between the twins. Click a disagreement on either picture ' +
      'before the clock runs out. Streaks pay bonus points, a wrong click ' +
      'costs five seconds, and three hints per scene rescue a stuck eye.',
    'Start spotting',
    () => startScene(0, false),
  );
}
