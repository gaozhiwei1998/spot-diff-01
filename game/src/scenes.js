// The three hand-drawn scenes. Each painter receives the same local
// 598x548 stage twice: once plain (left picture) and once with `alt`
// set (right picture), where every listed difference flips exactly one
// detail. Keeping both pictures on one painter is what guarantees the
// twins stay identical everywhere else.

export const SCENE_W = 598;
export const SCENE_H = 548;

// ---- small shape helpers shared by every scene --------------------------

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function disc(g, x, y, r, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function blob(g, x, y, rx, ry, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

function poly(g, pts, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fill();
}

function stroke(g, pts, color, width, cap = 'round') {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = cap;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke();
}

function skyGrad(g, stops, h = SCENE_H) {
  const grad = g.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, SCENE_W, h);
}

function cloud(g, x, y, s, fill = 'rgba(255,255,255,0.92)') {
  blob(g, x, y, 34 * s, 15 * s, fill);
  blob(g, x - 26 * s, y + 5 * s, 24 * s, 12 * s, fill);
  blob(g, x + 27 * s, y + 5 * s, 26 * s, 12 * s, fill);
  blob(g, x + 2 * s, y - 9 * s, 24 * s, 14 * s, fill);
}

function gull(g, x, y, s, color = '#33506b') {
  stroke(g, [[x - 13 * s, y], [x - 4 * s, y - 6 * s], [x, y]], color, 2.4 * s);
  stroke(g, [[x, y], [x + 5 * s, y - 6 * s], [x + 14 * s, y - 1 * s]], color, 2.4 * s);
}

function star(g, x, y, r, fill) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([x + Math.cos(a) * rad, y + Math.sin(a) * rad]);
  }
  poly(g, pts, fill);
}

function cat(g, x, y, s, fur, belly) {
  blob(g, x, y, 26 * s, 15 * s, fur);                       // body
  disc(g, x - 24 * s, y - 13 * s, 13 * s, fur);             // head
  poly(g, [[x - 35 * s, y - 20 * s], [x - 33 * s, y - 34 * s], [x - 24 * s, y - 24 * s]], fur);
  poly(g, [[x - 20 * s, y - 24 * s], [x - 13 * s, y - 35 * s], [x - 11 * s, y - 20 * s]], fur);
  blob(g, x - 2 * s, y + 5 * s, 17 * s, 9 * s, belly);      // pale chest patch
  stroke(g, [[x + 24 * s, y - 2 * s], [x + 40 * s, y - 14 * s], [x + 38 * s, y - 30 * s]], fur, 7 * s);
  disc(g, x - 28 * s, y - 14 * s, 2 * s, '#22283a');        // eyes
  disc(g, x - 19 * s, y - 14 * s, 2 * s, '#22283a');
  poly(g, [[x - 25 * s, y - 8 * s], [x - 21 * s, y - 8 * s], [x - 23 * s, y - 5 * s]], '#e88ca0');
  stroke(g, [[x - 14 * s, y + 12 * s], [x - 14 * s, y + 20 * s]], fur, 6 * s);
  stroke(g, [[x + 14 * s, y + 12 * s], [x + 14 * s, y + 20 * s]], fur, 6 * s);
}

function crate(g, x, y, w, h, wood, edge) {
  g.fillStyle = wood;
  g.fillRect(x, y, w, h);
  g.strokeStyle = edge;
  g.lineWidth = 3;
  g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  stroke(g, [[x, y], [x + w, y + h]], edge, 2.5);
  stroke(g, [[x + w, y], [x, y + h]], edge, 2.5);
}

function lampPost(g, x, y, h, lit) {
  stroke(g, [[x, y], [x, y - h]], '#2e3448', 6);
  stroke(g, [[x - 14, y], [x + 14, y]], '#2e3448', 7);
  if (lit) {
    const glow = g.createRadialGradient(x, y - h - 12, 2, x, y - h - 12, 42);
    glow.addColorStop(0, 'rgba(255,214,140,0.75)');
    glow.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = glow;
    g.fillRect(x - 44, y - h - 56, 88, 88);
  }
  poly(g, [[x - 13, y - h - 24], [x + 13, y - h - 24], [x + 8, y - h], [x - 8, y - h]], lit ? '#ffd98c' : '#8b93a8');
  poly(g, [[x - 16, y - h - 24], [x + 16, y - h - 24], [x, y - h - 38]], '#2e3448');
}

function clockFace(g, x, y, r, hourAngle, minuteAngle) {
  disc(g, x, y, r + 4, '#7a4a2b');
  disc(g, x, y, r, '#fff6e3');
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    disc(g, x + Math.sin(a) * (r - 6), y - Math.cos(a) * (r - 6), i % 3 === 0 ? 2.6 : 1.5, '#7a4a2b');
  }
  stroke(g, [[x, y], [x + Math.sin(hourAngle) * r * 0.52, y - Math.cos(hourAngle) * r * 0.52]], '#33304a', 4.5);
  stroke(g, [[x, y], [x + Math.sin(minuteAngle) * r * 0.78, y - Math.cos(minuteAngle) * r * 0.78]], '#33304a', 3);
  disc(g, x, y, 3.4, '#c94f4f');
}

// ---- scene 1: Harbour Morning -------------------------------------------

function paintHarbour(g, alt, t) {
  skyGrad(g, [[0, '#8fd0f2'], [0.45, '#cdeffb'], [0.62, '#ffe9c4']], 340);
  // Difference: the right-hand sun hides behind a fat cloud.
  disc(g, 502, 72, 44, 'rgba(255,214,110,0.35)');
  disc(g, 502, 72, 31, '#ffd66e');
  disc(g, 502, 72, 25, '#ffe79a');
  if (alt) cloud(g, 500, 78, 1.25);
  cloud(g, 128, 64, 1.0);
  cloud(g, 322, 44, 0.8, 'rgba(255,255,255,0.85)');
  cloud(g, 238, 108, 0.65, 'rgba(255,255,255,0.8)');
  gull(g, 180, 128, 1);
  gull(g, 214, 146, 0.8);
  gull(g, 402, 116, 0.9);
  if (!alt) gull(g, 438, 140, 0.75); // Difference: one gull short on the right.

  // Far headland and the lighthouse on its rock.
  poly(g, [[0, 300], [90, 238], [190, 282], [250, 300]], '#7fae8e');
  poly(g, [[0, 316], [120, 268], [230, 306], [280, 316]], '#679a77');
  poly(g, [[30, 348], [52, 306], [104, 306], [124, 348]], '#8a8fa3');
  const stripe = alt ? '#2e8f86' : '#d9534f'; // Difference: lighthouse bands change colour.
  for (let i = 0; i < 4; i++) {
    const y0 = 306 - i * 34;
    const w0 = 21 - i * 2.4;
    poly(g, [[78 - w0, y0], [78 + w0, y0], [78 + w0 - 2.4, y0 - 34], [78 - w0 + 2.4, y0 - 34]],
      i % 2 === 0 ? '#fdf6ec' : stripe);
  }
  g.fillStyle = '#33304a';
  g.fillRect(60, 164, 36, 10);
  g.fillRect(66, 140, 24, 24);
  disc(g, 78, 152, 8, '#ffe79a');
  poly(g, [[58, 140], [98, 140], [78, 118]], '#c94f4f');
  rr(g, 71, 282, 14, 24, 6); g.fillStyle = '#5b4636'; g.fill();
  disc(g, 78, 232, 6, '#bfe3f2');

  // Sea with a slow shimmer, then the quay in front.
  const sea = g.createLinearGradient(0, 300, 0, 470);
  sea.addColorStop(0, '#4aa3c7');
  sea.addColorStop(1, '#2b7ba8');
  g.fillStyle = sea;
  g.fillRect(0, 300, SCENE_W, 176);
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.lineWidth = 2.4;
  for (let i = 0; i < 26; i++) {
    const y = 318 + (i % 6) * 24 + Math.sin(t * 1.4 + i) * 1.6;
    const x = ((i * 83) % 560) + 8;
    g.beginPath();
    g.arc(x, y, 13, Math.PI * 1.12, Math.PI * 1.88);
    g.stroke();
  }
  blob(g, 502, 330, 30, 6, 'rgba(255,214,110,0.45)');
  blob(g, 498, 356, 22, 5, 'rgba(255,214,110,0.35)');

  // The big sailboat: emblem on the mainsail is a difference.
  const bob = Math.sin(t * 1.6) * 2.5;
  stroke(g, [[292, 398 + bob], [292, 238 + bob]], '#6b4a2f', 6);
  poly(g, [[298, 248 + bob], [298, 386 + bob], [366, 386 + bob]], '#fff8ea');
  poly(g, [[286, 262 + bob], [286, 386 + bob], [228, 386 + bob]], '#ffe3b3');
  if (alt) {
    disc(g, 322, 322 + bob, 15, '#5b6ee1');
    disc(g, 330, 316 + bob, 12, '#fff8ea'); // crescent moon
  } else {
    star(g, 322, 322 + bob, 17, '#e2703a');
  }
  poly(g, [[292, 238 + bob], [326, 248 + bob], [292, 260 + bob]], '#e2703a');
  poly(g, [[214, 396 + bob], [378, 396 + bob], [348, 434 + bob], [244, 434 + bob]], '#b5542f');
  g.fillStyle = '#8f3f22';
  g.fillRect(214, 396 + bob, 164, 9);
  disc(g, 268, 416 + bob, 7, '#ffe9c4');
  disc(g, 300, 416 + bob, 7, '#ffe9c4');
  disc(g, 332, 416 + bob, 7, '#ffe9c4');
  blob(g, 296, 446 + bob, 92, 7, 'rgba(255,255,255,0.35)');

  // Little rowboat and buoy on the left.
  poly(g, [[118, 420], [196, 420], [178, 444], [134, 444]], '#3f7d6b');
  g.fillStyle = '#2f5f51'; g.fillRect(118, 420, 78, 7);
  stroke(g, [[150, 420], [128, 398]], '#6b4a2f', 5);
  disc(g, 158, 408, 9, '#f2c14e');
  poly(g, [[428, 436], [448, 436], [443, 416], [433, 416]], '#d9534f');
  g.fillStyle = '#fff6e3'; g.fillRect(430, 424, 16, 6);
  disc(g, 438, 412, 5, '#ffd66e');

  // Quay, cafe front and its awning on the right.
  g.fillStyle = '#cbb59a';
  g.fillRect(0, 468, SCENE_W, 80);
  g.fillStyle = '#b89f80';
  for (let x = 0; x < SCENE_W; x += 74) g.fillRect(x, 468, 3, 80);
  g.fillRect(0, 468, SCENE_W, 6);
  g.fillStyle = '#fdf1dc';
  g.fillRect(408, 236, 190, 236);
  poly(g, [[398, 240], [608, 240], [560, 196], [446, 196]], '#b5542f');
  for (let i = 0; i < 6; i++) stroke(g, [[420 + i * 30, 238], [458 + i * 17, 200]], 'rgba(0,0,0,0.14)', 3);
  // Cafe clock: the hands tell a different time on the right.
  clockFace(g, 503, 262, 21, alt ? 4.2 : 2.6, alt ? 0.4 : 5.5);
  rr(g, 428, 300, 52, 64, 6); g.fillStyle = '#9fd4e8'; g.fill();
  rr(g, 528, 300, 52, 64, 6); g.fillStyle = '#9fd4e8'; g.fill();
  stroke(g, [[454, 300], [454, 364]], '#7a4a2b', 4);
  stroke(g, [[554, 300], [554, 364]], '#7a4a2b', 4);
  g.strokeStyle = '#7a4a2b'; g.lineWidth = 5;
  g.strokeRect(428, 300, 52, 64);
  g.strokeRect(528, 300, 52, 64);
  // Flower boxes under both cafe windows.
  for (const wx of [424, 524]) {
    g.fillStyle = '#7a4a2b';
    g.fillRect(wx, 366, 60, 12);
    for (let i = 0; i < 5; i++) {
      disc(g, wx + 8 + i * 12, 362, 6, '#4e9a51');
      disc(g, wx + 8 + i * 12, 358, 4.4, '#e25563');
    }
  }
  // Striped awning over the door: colourway is a difference.
  const awnA = alt ? '#2e8f86' : '#d9534f';
  for (let i = 0; i < 8; i++) {
    poly(g, [[420 + i * 21, 398], [441 + i * 21, 398], [437 + i * 21, 428], [416 + i * 21, 428]],
      i % 2 === 0 ? awnA : '#fff6e3');
    stroke(g, [[416 + i * 21, 428], [437 + i * 21, 428]], 'rgba(90,50,30,0.55)', 2.4);
  }
  rr(g, 484, 404, 44, 68, 8); g.fillStyle = '#5b7a99'; g.fill();
  disc(g, 506, 424, 13, '#bfe3f2');
  disc(g, 520, 442, 3.4, '#ffd66e');
  // Cafe tables, crates, lamp and the harbour cat.
  for (const tx of [446, 556]) {
    blob(g, tx, 478, 26, 7, '#fff6e3');
    stroke(g, [[tx, 478], [tx, 502]], '#7a4a2b', 5);
    disc(g, tx - 8, 470, 5, '#c94f4f');
    disc(g, tx + 10, 471, 4, '#f2c14e');
  }
  crate(g, 96, 486, 52, 44, '#c99a63', '#9a6f3f');
  crate(g, 140, 500, 44, 34, '#b98a52', '#8a6234');
  disc(g, 116, 482, 10, '#e2703a');
  disc(g, 134, 480, 9, '#f2c14e');
  lampPost(g, 356, 534, 92, false);
  // Difference: the cat sits on the quay only in the left picture.
  if (!alt) cat(g, 262, 500, 1.05, '#e8913a', '#fff1dc');
  else blob(g, 262, 522, 34, 6, 'rgba(0,0,0,0.12)');
  // Bunting from lamp to cafe roof.
  stroke(g, [[356, 448], [440, 472], [520, 446]], 'rgba(51,48,74,0.55)', 2);
  const bunt = ['#e25563', '#f2c14e', '#4e9a51', '#5b6ee1', '#e2703a', '#f2a7c3'];
  for (let i = 0; i < 6; i++) {
    const bx = 372 + i * 27;
    const by = 456 + Math.sin(i * 0.9) * 7;
    poly(g, [[bx, by], [bx + 16, by + 2], [bx + 8, by + 18]], bunt[i]);
  }
}

// ---- scene 2: The Botanist's Window --------------------------------------

function pottedPlant(g, x, y, s, pot, leaf, bloom) {
  poly(g, [[x - 17 * s, y], [x + 17 * s, y], [x + 12 * s, y + 26 * s], [x - 12 * s, y + 26 * s]], pot);
  g.fillStyle = 'rgba(0,0,0,0.16)';
  g.fillRect(x - 17 * s, y, 34 * s, 6 * s);
  for (let i = -2; i <= 2; i++) {
    const tipX = x + i * 13 * s;
    const tipY = y - (30 - Math.abs(i) * 5) * s;
    stroke(g, [[x, y + 2 * s], [tipX, tipY]], leaf, 3.4 * s);
    blob(g, tipX, tipY, 9 * s, 5.5 * s, leaf);
  }
  if (bloom) {
    for (const [bx, by] of [[-14, -34], [2, -42], [15, -30]]) {
      for (let p = 0; p < 5; p++) {
        const a = (p * Math.PI * 2) / 5;
        disc(g, x + bx * s + Math.cos(a) * 5 * s, y + by * s + Math.sin(a) * 5 * s, 4.4 * s, bloom);
      }
      disc(g, x + bx * s, y + by * s, 3.2 * s, '#ffe79a');
    }
  }
}

function butterfly(g, x, y, s, wing, t) {
  const flap = 0.55 + Math.abs(Math.sin(t * 7 + x)) * 0.45;
  blob(g, x - 11 * s * flap, y - 4 * s, 11 * s * flap, 8 * s, wing);
  blob(g, x + 11 * s * flap, y - 4 * s, 11 * s * flap, 8 * s, wing);
  blob(g, x - 8 * s * flap, y + 6 * s, 8 * s * flap, 6 * s, wing);
  blob(g, x + 8 * s * flap, y + 6 * s, 8 * s * flap, 6 * s, wing);
  stroke(g, [[x, y - 9 * s], [x, y + 11 * s]], '#33304a', 3.4 * s);
  disc(g, x, y - 11 * s, 3.4 * s, '#33304a');
}

function paintGreenhouse(g, alt, t) {
  skyGrad(g, [[0, '#f7e8c8'], [0.6, '#f3ddba'], [1, '#e8cda3']]);
  // Arched glasshouse windows with a garden beyond.
  for (let i = 0; i < 3; i++) {
    const wx = 36 + i * 188;
    g.save();
    g.beginPath();
    g.moveTo(wx, 330);
    g.lineTo(wx, 130);
    g.arc(wx + 78, 130, 78, Math.PI, 0);
    g.lineTo(wx + 156, 330);
    g.closePath();
    g.clip();
    const glass = g.createLinearGradient(0, 40, 0, 330);
    glass.addColorStop(0, '#bfe6f5');
    glass.addColorStop(0.7, '#dff3e2');
    glass.addColorStop(1, '#a8d5a2');
    g.fillStyle = glass;
    g.fillRect(wx, 40, 156, 300);
    blob(g, wx + 30, 318, 70, 34, '#7cb87a');
    blob(g, wx + 128, 326, 66, 30, '#679a66');
    disc(g, wx + 118, 96, 20, 'rgba(255,231,154,0.9)');
    cloud(g, wx + 52, 108, 0.55, 'rgba(255,255,255,0.9)');
    for (let f = 0; f < 7; f++) disc(g, wx + 18 + f * 20, 300 + (f % 3) * 12, 4.5, ['#e25563', '#f2c14e', '#f2a7c3'][f % 3]);
    g.restore();
    g.strokeStyle = '#6b7f5e';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(wx, 330);
    g.lineTo(wx, 130);
    g.arc(wx + 78, 130, 78, Math.PI, 0);
    g.lineTo(wx + 156, 330);
    g.stroke();
    stroke(g, [[wx + 78, 54], [wx + 78, 330]], '#6b7f5e', 4);
    stroke(g, [[wx, 196], [wx + 156, 196]], '#6b7f5e', 4);
    stroke(g, [[wx, 268], [wx + 156, 268]], '#6b7f5e', 4);
  }
  // Hanging planters from the rafters; the middle lamp is a difference.
  for (const hx of [118, 478]) {
    stroke(g, [[hx, 0], [hx, 66]], '#7a5c3e', 3);
    pottedPlant(g, hx, 92, 0.9, '#b5542f', '#4e9a51', hx === 118 ? '#f2a7c3' : null);
  }
  stroke(g, [[299, 0], [299, 58]], '#33304a', 3.5);
  if (!alt) {
    const glow = g.createRadialGradient(299, 84, 2, 299, 84, 58);
    glow.addColorStop(0, 'rgba(255,214,140,0.8)');
    glow.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = glow;
    g.fillRect(238, 24, 122, 122);
  }
  poly(g, [[272, 86], [326, 86], [310, 56], [288, 56]], '#2e6f6a');
  disc(g, 299, 90, 10, alt ? '#9aa3b5' : '#ffe79a'); // Difference: lamp lit / dark.

  // Floor boards and a woven rug.
  g.fillStyle = '#c99a63';
  g.fillRect(0, 452, SCENE_W, 96);
  g.fillStyle = 'rgba(122,74,43,0.35)';
  for (let x = 0; x < SCENE_W; x += 64) g.fillRect(x, 452, 3, 96);
  blob(g, 299, 510, 190, 30, '#a84e5e');
  blob(g, 299, 510, 162, 23, '#c96a72');
  blob(g, 299, 510, 128, 16, '#e0a458');

  // Long potting bench with shelves of plants.
  g.fillStyle = '#8a6234';
  g.fillRect(28, 372, 542, 14);
  g.fillStyle = '#75522c';
  g.fillRect(44, 386, 14, 72);
  g.fillRect(540, 386, 14, 72);
  g.fillRect(28, 428, 542, 10);
  // Difference: the geranium blooms violet instead of red on the right.
  pottedPlant(g, 84, 330, 1.15, '#b5542f', '#3f8a4c', alt ? '#8a7fd6' : '#e25563');
  pottedPlant(g, 168, 338, 0.95, '#2e6f6a', '#57a05a', null);
  // Difference: the tall sunflower loses its bloom on the right.
  stroke(g, [[248, 372], [248, 268]], '#3f8a4c', 5);
  blob(g, 230, 322, 17, 8, '#57a05a');
  blob(g, 266, 300, 17, 8, '#57a05a');
  poly(g, [[230, 372], [266, 372], [258, 402], [238, 402]], '#7a4a2b');
  if (!alt) {
    for (let p = 0; p < 12; p++) {
      const a = (p * Math.PI) / 6;
      blob(g, 248 + Math.cos(a) * 24, 246 + Math.sin(a) * 24, 11, 6, '#f2c14e');
    }
    disc(g, 248, 246, 17, '#7a4a2b');
    disc(g, 242, 240, 2.4, '#5b3620');
    disc(g, 254, 252, 2.4, '#5b3620');
  } else {
    blob(g, 248, 252, 15, 11, '#57a05a');
  }
  pottedPlant(g, 340, 334, 1.05, '#e0a458', '#3f8a4c', '#8a7fd6');
  pottedPlant(g, 424, 342, 0.9, '#a84e5e', '#6db56d', null);
  pottedPlant(g, 512, 328, 1.1, '#5b7a99', '#3f8a4c', '#f2a7c3');
  // Seed packets, spray bottle and stacked books on the bench.
  for (let i = 0; i < 3; i++) {
    g.fillStyle = ['#e25563', '#f2c14e', '#4e9a51'][i];
    g.fillRect(116 + i * 17, 344 - i * 3, 15, 27);
    disc(g, 123 + i * 17, 354 - i * 3, 4.5, '#fff6e3');
  }
  // Difference: the watering can changes colour.
  const can = alt ? '#e2703a' : '#2e8f86';
  blob(g, 388, 352, 24, 19, can);
  stroke(g, [[368, 346], [342, 326]], can, 8);
  disc(g, 340, 324, 7, can);
  stroke(g, [[406, 338], [424, 330], [420, 356]], can, 6);
  g.fillStyle = can;
  g.fillRect(378, 326, 20, 10);
  // Difference: top book of the stack swaps colour.
  const bookCols = ['#5b6ee1', '#a84e5e', alt ? '#2e8f86' : '#f2c14e'];
  bookCols.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(452 + i * 4, 356 - i * 13, 56 - i * 7, 12);
    g.fillStyle = 'rgba(255,246,227,0.85)';
    g.fillRect(456 + i * 4, 359 - i * 13, 40 - i * 7, 3);
  });
  // Under-bench: crates, sacks, boots and a sleeping frog on a cushion.
  crate(g, 70, 446, 62, 48, '#c99a63', '#9a6f3f');
  disc(g, 88, 442, 10, '#e25563');
  disc(g, 108, 440, 10, '#f2c14e');
  blob(g, 196, 478, 34, 24, '#d9c39a');
  blob(g, 196, 458, 24, 10, '#c9ad7e');
  for (const bx of [262, 292]) {
    poly(g, [[bx, 500], [bx + 20, 500], [bx + 20, 462], [bx + 4, 462], [bx + 4, 486], [bx - 8, 494]], '#4e7a51');
  }
  blob(g, 470, 494, 52, 16, '#8a7fd6');
  blob(g, 470, 488, 44, 13, '#a79be0');
  // Difference: the frog naps here only in the left picture.
  if (!alt) {
    blob(g, 470, 472, 26, 15, '#57a05a');
    disc(g, 452, 460, 8, '#57a05a');
    disc(g, 488, 460, 8, '#57a05a');
    disc(g, 452, 459, 3.4, '#22283a');
    disc(g, 488, 459, 3.4, '#22283a');
    blob(g, 470, 480, 16, 8, '#dff3d8');
    stroke(g, [[458, 472], [482, 472]], '#3f8a4c', 3);
  }
  // Butterflies: one extra flutters on the right.
  butterfly(g, 150, 190, 1, '#f2a7c3', t);
  butterfly(g, 452, 168, 0.9, '#8a7fd6', t + 2);
  if (alt) butterfly(g, 330, 150, 0.85, '#f2c14e', t + 4);
  // Wall clock and a framed pressed-flower picture.
  clockFace(g, 544, 108, 24, alt ? 5.6 : 1.1, alt ? 2.2 : 3.8); // Difference: time.
  rr(g, 36, 84, 58, 74, 4); g.fillStyle = '#7a4a2b'; g.fill();
  rr(g, 42, 90, 46, 62, 3); g.fillStyle = '#fdf6ec'; g.fill();
  stroke(g, [[65, 146], [65, 112]], '#4e9a51', 3.5);
  for (let p = 0; p < 6; p++) {
    const a = (p * Math.PI) / 3;
    disc(g, 65 + Math.cos(a) * 10, 104 + Math.sin(a) * 10, 7, '#e25563');
  }
  disc(g, 65, 104, 5.5, '#ffe79a');
}

// ---- scene 3: Night Market Lane ------------------------------------------

function lantern(g, x, y, s, color, lit, t) {
  if (lit) {
    const glow = g.createRadialGradient(x, y, 2, x, y, 46 * s);
    glow.addColorStop(0, 'rgba(255,205,120,0.55)');
    glow.addColorStop(1, 'rgba(255,205,120,0)');
    g.fillStyle = glow;
    g.fillRect(x - 48 * s, y - 48 * s, 96 * s, 96 * s);
  }
  blob(g, x, y, 17 * s, 21 * s, color);
  g.strokeStyle = 'rgba(90,40,30,0.45)';
  g.lineWidth = 1.6 * s;
  for (const k of [-0.6, -0.3, 0, 0.3, 0.6]) {
    g.beginPath();
    g.ellipse(x, y, Math.abs(17 * k) * s + 0.1, 21 * s, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = '#7a4a2b';
  g.fillRect(x - 8 * s, y - 25 * s, 16 * s, 5 * s);
  g.fillRect(x - 8 * s, y + 20 * s, 16 * s, 5 * s);
  stroke(g, [[x, y + 25 * s], [x + Math.sin(t * 2 + x) * 2, y + 40 * s]], '#c94f4f', 2.4 * s);
}

function stall(g, x, y, w, roofA, roofB, body) {
  g.fillStyle = body;
  g.fillRect(x, y, w, 150);
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(x, y, w, 10);
  for (let i = 0; i < 6; i++) {
    poly(g, [[x - 12 + i * ((w + 24) / 6), y - 6], [x - 12 + (i + 1) * ((w + 24) / 6), y - 6],
      [x + 6 + (i + 1) * ((w - 12) / 6), y - 52], [x + 6 + i * ((w - 12) / 6), y - 52]],
      i % 2 === 0 ? roofA : roofB);
  }
  stroke(g, [[x + 4, y], [x + 4, y + 150]], '#5b4636', 7);
  stroke(g, [[x + w - 4, y], [x + w - 4, y + 150]], '#5b4636', 7);
  g.fillStyle = '#8a6234';
  g.fillRect(x - 6, y + 92, w + 12, 12);
}

function paintNightMarket(g, alt, t) {
  skyGrad(g, [[0, '#1d1b45'], [0.5, '#35306e'], [0.78, '#6b4a7a']], 400);
  // Stars, one of which is a difference (bright star, upper left).
  for (let i = 0; i < 70; i++) {
    const sx = ((i * 2654435761) >>> 8) % 590 + 4;
    const sy = ((i * 40503 + 12345) >>> 4) % 205 + 8;
    disc(g, sx, sy, (i % 3) * 0.7 + 0.9, `rgba(255,246,220,${0.45 + (i % 4) * 0.14})`);
  }
  if (!alt) star(g, 92, 62, 13, '#ffe79a');
  else disc(g, 92, 62, 3, 'rgba(255,246,220,0.8)');
  // Difference: full moon on the left, crescent on the right.
  disc(g, 508, 74, 40, 'rgba(255,240,200,0.22)');
  disc(g, 508, 74, 27, '#f7ead0');
  disc(g, 498, 64, 6, '#e3d2ae');
  disc(g, 518, 84, 5, '#e3d2ae');
  if (alt) disc(g, 524, 66, 23, '#2a2760');
  cloud(g, 210, 84, 0.9, 'rgba(70,64,120,0.85)');
  cloud(g, 380, 130, 0.7, 'rgba(70,64,120,0.75)');
  // Rooftops behind the lane.
  poly(g, [[0, 300], [0, 208], [86, 168], [172, 208], [172, 300]], '#2c2852');
  poly(g, [[150, 300], [150, 228], [250, 188], [350, 228], [350, 300]], '#332e5c');
  poly(g, [[330, 300], [330, 214], [452, 172], [574, 214], [598, 200], [598, 300]], '#2c2852');
  for (const [wx, wy] of [[48, 232], [104, 248], [214, 240], [286, 252], [404, 236], [500, 248], [548, 228]]) {
    rr(g, wx, wy, 22, 30, 3); g.fillStyle = '#ffd98c'; g.fill();
    stroke(g, [[wx + 11, wy], [wx + 11, wy + 30]], '#8a6a3e', 3);
  }
  // Difference: one rooftop window goes dark on the right.
  rr(g, 150, 216, 22, 30, 3); g.fillStyle = alt ? '#3a3666' : '#ffd98c'; g.fill();
  stroke(g, [[161, 216], [161, 246]], '#8a6a3e', 3);

  // String lights sagging across the lane; one bulb is a difference.
  for (const [y0, sag] of [[150, 44], [196, 38]]) {
    g.strokeStyle = 'rgba(20,18,44,0.8)';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(-6, y0);
    g.quadraticCurveTo(299, y0 + sag * 2, 604, y0 - 8);
    g.stroke();
    for (let i = 1; i < 12; i++) {
      const u = i / 12;
      const bx = -6 + u * 610;
      const by = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * (y0 + sag * 2) + u * u * (y0 - 8);
      const dark = alt && y0 === 150 && i === 8;
      if (!dark) disc(g, bx, by + 9, 9, 'rgba(255,205,120,0.35)');
      disc(g, bx, by + 9, 4.6, dark ? '#5a5680' : ['#ffd98c', '#f2a7c3', '#9fd4e8'][i % 3]);
      stroke(g, [[bx, by], [bx, by + 5]], '#14122c', 2.4);
    }
  }

  // Cobblestone lane.
  g.fillStyle = '#4a4470';
  g.fillRect(0, 452, SCENE_W, 96);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 9; i++) {
      blob(g, 34 + i * 68 + (row % 2) * 30, 476 + row * 28, 30, 12, row % 2 ? '#554e7e' : '#5f578a');
    }
  }
  blob(g, 299, 520, 240, 16, 'rgba(255,205,120,0.13)');

  // Left stall: dumpling steamer stack (height is a difference).
  stall(g, 26, 318, 168, '#c94f4f', '#f2e3c8', '#6b4a5e');
  lantern(g, 52, 292, 0.85, '#e25563', true, t);
  lantern(g, 168, 292, 0.85, '#f2c14e', true, t + 1);
  const tiers = alt ? 3 : 4;
  for (let i = 0; i < tiers; i++) {
    const ty = 404 - i * 17;
    blob(g, 76, ty, 34, 10, '#d9b078');
    g.fillStyle = '#c49a5c';
    g.fillRect(42, ty - 8, 68, 10);
    blob(g, 76, ty - 8, 34, 8, '#e8c48c');
  }
  blob(g, 76, 404 - tiers * 17, 30, 9, '#e8c48c');
  for (let s = 0; s < 3; s++) {
    const sx = 60 + s * 16;
    const sy = 404 - tiers * 17 - 22 - Math.sin(t * 2.4 + s * 2) * 3;
    blob(g, sx, sy, 7, 11, 'rgba(255,255,255,0.4)');
  }
  for (let i = 0; i < 4; i++) {
    disc(g, 140 + (i % 2) * 26, 396 - Math.floor(i / 2) * 20, 12, '#f7ead0');
    disc(g, 140 + (i % 2) * 26, 396 - Math.floor(i / 2) * 20, 5, '#e0a458');
  }
  // Hanging sign with a painted fish; the fish flips colour.
  rr(g, 84, 238, 56, 40, 6); g.fillStyle = '#fdf1dc'; g.fill();
  g.strokeStyle = '#7a4a2b'; g.lineWidth = 4; g.strokeRect(84, 238, 56, 40);
  blob(g, 112, 258, 17, 9, alt ? '#5b6ee1' : '#e2703a');
  poly(g, [[128, 258], [140, 248], [140, 268]], alt ? '#5b6ee1' : '#e2703a');
  disc(g, 100, 255, 2.6, '#22283a');

  // Middle stall: fruit pyramids and a striped umbrella.
  stall(g, 222, 330, 154, '#2e6f6a', '#f2e3c8', '#5e4a6b');
  lantern(g, 246, 306, 0.8, '#f2a7c3', true, t + 2);
  lantern(g, 352, 306, 0.8, alt ? '#9fd4e8' : '#e25563', true, t + 3); // Difference: lantern colour.
  const fruits = [['#e2703a', 258], ['#e25563', 306], ['#f2c14e', 350]];
  for (const [color, fx] of fruits) {
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 3 - row; i++) {
        disc(g, fx + i * 19 - (2 - row) * 9, 412 - row * 16, 10, color);
        disc(g, fx + i * 19 - (2 - row) * 9 - 3, 408 - row * 16, 3, 'rgba(255,255,255,0.45)');
      }
    }
    crate(g, fx - 30, 420, 62, 26, '#a87c4c', '#7a5a34');
  }
  // Difference: the parasol over the fruit stall gains/loses its spots.
  stroke(g, [[299, 330], [299, 258]], '#5b4636', 5);
  for (let i = 0; i < 6; i++) {
    const a0 = Math.PI + (i * Math.PI) / 6;
    const a1 = Math.PI + ((i + 1) * Math.PI) / 6;
    poly(g, [[299, 262], [299 + Math.cos(a0) * 84, 262 + Math.sin(a0) * 40],
      [299 + Math.cos(a1) * 84, 262 + Math.sin(a1) * 40]], i % 2 === 0 ? '#e25563' : '#fdf1dc');
  }
  if (!alt) {
    for (const [dx, dy] of [[-52, -16], [-18, -30], [22, -28], [56, -12], [0, -12]]) {
      disc(g, 299 + dx, 262 + dy, 6, '#f2c14e');
    }
  }
  disc(g, 299, 254, 6, '#f2c14e');

  // Right stall: toy drums, masks and paper fans.
  stall(g, 404, 318, 168, '#5b6ee1', '#f2e3c8', '#6b5a4a');
  lantern(g, 430, 292, 0.85, '#f2c14e', true, t + 4);
  lantern(g, 546, 292, 0.85, '#e25563', true, t + 5);
  for (const [dx, dc] of [[448, '#c94f4f'], [500, '#2e8f86']]) {
    blob(g, dx, 398, 26, 10, '#f7ead0');
    g.fillStyle = dc;
    g.fillRect(dx - 26, 398, 52, 30);
    blob(g, dx, 428, 26, 9, dc);
    stroke(g, [[dx - 26, 404], [dx + 26, 422]], 'rgba(255,246,227,0.7)', 3);
    stroke(g, [[dx + 26, 404], [dx - 26, 422]], 'rgba(255,246,227,0.7)', 3);
  }
  // Difference: a third small drum appears on the right.
  if (alt) {
    blob(g, 474, 446, 20, 8, '#f7ead0');
    g.fillStyle = '#e0a458';
    g.fillRect(454, 446, 40, 22);
    blob(g, 474, 468, 20, 7, '#e0a458');
  }
  for (let i = 0; i < 3; i++) {
    const mx = 440 + i * 48;
    blob(g, mx, 352, 17, 21, ['#f2a7c3', '#9fd4e8', '#f2c14e'][i]);
    disc(g, mx - 6, 348, 3, '#33304a');
    disc(g, mx + 6, 348, 3, '#33304a');
    g.strokeStyle = '#33304a';
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(mx, 356, 7, Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();
    disc(g, mx - 11, 356, 3.6, 'rgba(226,85,99,0.65)');
    disc(g, mx + 11, 356, 3.6, 'rgba(226,85,99,0.65)');
  }
  // The market cat watches from a crate, scarf and all.
  crate(g, 176, 496, 58, 42, '#a87c4c', '#7a5a34');
  cat(g, 206, 474, 0.95, '#9a92c4', '#efeaff');
  stroke(g, [[182, 460], [196, 452]], '#e25563', 8);
  lampPost(g, 572, 540, 108, true);
  // Paper boat in a puddle, lower middle.
  blob(g, 320, 522, 44, 9, 'rgba(159,212,232,0.4)');
  poly(g, [[298, 518], [342, 518], [330, 528], [308, 528]], '#fdf1dc');
  poly(g, [[320, 518], [320, 500], [334, 518]], '#f2e3c8');
}

// ---- level table ----------------------------------------------------------
// x/y are scene-local centres; r is the click radius that counts as a hit.

export const LEVELS = [
  {
    id: 'harbour',
    title: 'Harbour Morning',
    place: 'Level 1 · the quay at first light',
    seconds: 180,
    paint: paintHarbour,
    diffs: [
      { x: 502, y: 74, r: 42, label: 'the sun behind a cloud' },
      { x: 438, y: 140, r: 30, label: 'a missing gull' },
      { x: 78, y: 238, r: 40, label: 'lighthouse stripes' },
      { x: 322, y: 322, r: 36, label: 'star or crescent on the sail' },
      { x: 503, y: 262, r: 32, label: 'the cafe clock' },
      { x: 503, y: 412, r: 44, label: 'awning colourway' },
      { x: 262, y: 492, r: 44, label: 'the harbour cat' },
    ],
  },
  {
    id: 'greenhouse',
    title: "The Botanist's Window",
    place: 'Level 2 · inside the glasshouse',
    seconds: 210,
    paint: paintGreenhouse,
    diffs: [
      { x: 299, y: 76, r: 36, label: 'the hanging lamp' },
      { x: 544, y: 108, r: 34, label: 'the wall clock' },
      { x: 248, y: 246, r: 42, label: 'the sunflower bloom' },
      { x: 330, y: 150, r: 34, label: 'an extra butterfly' },
      { x: 382, y: 346, r: 42, label: 'watering-can colour' },
      { x: 476, y: 336, r: 40, label: 'the top book' },
      { x: 470, y: 468, r: 46, label: 'the napping frog' },
      { x: 84, y: 316, r: 44, label: 'the red geranium' },
    ],
  },
  {
    id: 'market',
    title: 'Night Market Lane',
    place: 'Level 3 · lanterns after dark',
    seconds: 240,
    paint: paintNightMarket,
    diffs: [
      { x: 92, y: 62, r: 34, label: 'the bright star' },
      { x: 508, y: 74, r: 42, label: 'full moon or crescent' },
      { x: 161, y: 231, r: 32, label: 'a dark rooftop window' },
      { x: 416, y: 196, r: 34, label: 'a dead string-light bulb' },
      { x: 112, y: 258, r: 40, label: 'the fish sign' },
      { x: 76, y: 372, r: 46, label: 'steamer tiers' },
      { x: 299, y: 244, r: 52, label: 'parasol spots' },
      { x: 352, y: 306, r: 36, label: 'lantern colour' },
      { x: 474, y: 452, r: 40, label: 'a third small drum' },
    ],
  },
];
