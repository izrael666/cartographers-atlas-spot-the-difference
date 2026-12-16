// plate-painter.js — draws one atlas plate onto a canvas.
//
// A plate is a flat list of elements. The original draws every element as
// written; the copy merges each difference's "alt" over its element (or drops
// the element when alt is null, or adds an element that only the copy has).
// Because both pictures come from the same element list, the two panels can
// never drift apart anywhere except exactly at the planted differences.

export const PLATE_W = 640;
export const PLATE_H = 480;

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function rect(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function tri(ctx, x1, y1, x2, y2, x3, y3, fill) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2, stroke, width) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

// A soft vertical wash for sky, sea or sand, with an optional second band.
function wash(ctx, el) {
  const grad = ctx.createLinearGradient(0, el.y, 0, el.y + el.h);
  grad.addColorStop(0, el.c);
  grad.addColorStop(1, el.c2 || el.c);
  ctx.fillStyle = grad;
  ctx.fillRect(el.x, el.y, el.w, el.h);
}

// Rolling ground: a smooth hill silhouette from a few control heights.
function hills(ctx, el) {
  ctx.beginPath();
  ctx.moveTo(el.x, PLATE_H);
  const pts = el.pts;
  ctx.lineTo(el.x, pts[0]);
  for (let i = 1; i < pts.length; i++) {
    const px = el.x + (el.w / (pts.length - 1)) * i;
    const prevX = el.x + (el.w / (pts.length - 1)) * (i - 1);
    const midX = (prevX + px) / 2;
    ctx.quadraticCurveTo(prevX, pts[i - 1], midX, (pts[i - 1] + pts[i]) / 2);
    if (i === pts.length - 1) ctx.lineTo(px, pts[i]);
  }
  ctx.lineTo(el.x + el.w, PLATE_H);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
}

function sun(ctx, el) {
  const glow = ctx.createRadialGradient(el.x, el.y, el.s * 0.4, el.x, el.y, el.s * 2.4);
  glow.addColorStop(0, 'rgba(255,214,120,0.55)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(el.x - el.s * 2.4, el.y - el.s * 2.4, el.s * 4.8, el.s * 4.8);
  circle(ctx, el.x, el.y, el.s, el.c);
  circle(ctx, el.x, el.y, el.s * 0.78, el.c2 || '#ffe9a8');
}

function moon(ctx, el) {
  circle(ctx, el.x, el.y, el.s, el.c);
  circle(ctx, el.x + el.s * 0.45, el.y - el.s * 0.25, el.s * 0.82, el.sky || '#1d2b4a');
  circle(ctx, el.x - el.s * 0.3, el.y + el.s * 0.2, el.s * 0.12, 'rgba(0,0,0,0.12)');
  circle(ctx, el.x - el.s * 0.05, el.y - el.s * 0.45, el.s * 0.09, 'rgba(0,0,0,0.12)');
}

function cloud(ctx, el) {
  const s = el.s;
  ellipse(ctx, el.x, el.y, s * 1.5, s * 0.62, el.c);
  ellipse(ctx, el.x - s * 0.8, el.y + s * 0.18, s * 0.95, s * 0.5, el.c);
  ellipse(ctx, el.x + s * 0.85, el.y + s * 0.15, s * 1.0, s * 0.52, el.c);
  ellipse(ctx, el.x + s * 0.1, el.y - s * 0.42, s * 0.9, s * 0.55, el.c);
}

function star(ctx, el) {
  const s = el.s;
  ctx.beginPath();
  ctx.moveTo(el.x, el.y - s);
  ctx.quadraticCurveTo(el.x, el.y, el.x + s, el.y);
  ctx.quadraticCurveTo(el.x, el.y, el.x, el.y + s);
  ctx.quadraticCurveTo(el.x, el.y, el.x - s, el.y);
  ctx.quadraticCurveTo(el.x, el.y, el.x, el.y - s);
  ctx.fillStyle = el.c;
  ctx.fill();
}

function bird(ctx, el) {
  const s = el.s;
  ctx.beginPath();
  ctx.moveTo(el.x - s, el.y);
  ctx.quadraticCurveTo(el.x - s * 0.4, el.y - s * 0.7, el.x, el.y);
  ctx.quadraticCurveTo(el.x + s * 0.4, el.y - s * 0.7, el.x + s, el.y);
  ctx.strokeStyle = el.c;
  ctx.lineWidth = Math.max(2, s * 0.16);
  ctx.lineCap = 'round';
  ctx.stroke();
}

function mountain(ctx, el) {
  tri(ctx, el.x - el.w / 2, el.y, el.x, el.y - el.h, el.x + el.w / 2, el.y, el.c);
  tri(ctx, el.x, el.y - el.h, el.x + el.w / 2, el.y, el.x + el.w * 0.08, el.y, el.c2 || 'rgba(0,0,0,0.14)');
  if (el.snow) {
    const t = 0.3;
    const lx = el.x - (el.w / 2) * t;
    const rx = el.x + (el.w / 2) * t;
    const y = el.y - el.h * (1 - t);
    ctx.beginPath();
    ctx.moveTo(el.x, el.y - el.h);
    ctx.lineTo(rx, y);
    ctx.lineTo(el.x + el.w * 0.08, y + el.h * 0.05);
    ctx.lineTo(el.x - el.w * 0.04, y - el.h * 0.03);
    ctx.lineTo(lx, y);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

function pine(ctx, el) {
  const s = el.s;
  rect(ctx, el.x - s * 0.09, el.y - s * 0.35, s * 0.18, s * 0.35, '#6d4a17');
  tri(ctx, el.x - s * 0.62, el.y - s * 0.25, el.x, el.y - s * 1.15, el.x + s * 0.62, el.y - s * 0.25, el.c);
  tri(ctx, el.x - s * 0.5, el.y - s * 0.75, el.x, el.y - s * 1.55, el.x + s * 0.5, el.y - s * 0.75, el.c);
  tri(ctx, el.x - s * 0.36, el.y - s * 1.2, el.x, el.y - s * 1.95, el.x + s * 0.36, el.y - s * 1.2, el.c2 || el.c);
}

function leafTree(ctx, el) {
  const s = el.s;
  ctx.beginPath();
  ctx.moveTo(el.x - s * 0.12, el.y);
  ctx.quadraticCurveTo(el.x - s * 0.05, el.y - s * 0.8, el.x - s * 0.35, el.y - s * 1.15);
  ctx.lineTo(el.x - s * 0.18, el.y - s * 1.2);
  ctx.quadraticCurveTo(el.x, el.y - s * 0.85, el.x + s * 0.3, el.y - s * 1.25);
  ctx.lineTo(el.x + s * 0.45, el.y - s * 1.18);
  ctx.quadraticCurveTo(el.x + s * 0.1, el.y - s * 0.7, el.x + s * 0.12, el.y);
  ctx.closePath();
  ctx.fillStyle = '#6d4a17';
  ctx.fill();
  circle(ctx, el.x, el.y - s * 1.55, s * 0.72, el.c);
  circle(ctx, el.x - s * 0.55, el.y - s * 1.25, s * 0.5, el.c);
  circle(ctx, el.x + s * 0.55, el.y - s * 1.3, s * 0.52, el.c2 || el.c);
  circle(ctx, el.x + s * 0.1, el.y - s * 1.95, s * 0.48, el.c2 || el.c);
  if (el.fruit) {
    const spots = [[-0.4, -1.5], [0.3, -1.7], [0.05, -1.25], [-0.15, -1.85], [0.55, -1.35]];
    for (const [dx, dy] of spots) circle(ctx, el.x + dx * s, el.y + dy * s, s * 0.09, el.fruit);
  }
}

function house(ctx, el) {
  const w = el.w, h = el.h;
  rect(ctx, el.x - w / 2, el.y - h, w, h, el.c);
  tri(ctx, el.x - w * 0.62, el.y - h, el.x, el.y - h - w * 0.52, el.x + w * 0.62, el.y - h, el.roof || '#b3402a');
  rect(ctx, el.x - w * 0.11, el.y - h * 0.52, w * 0.22, h * 0.52, el.door || '#5d3a14');
  circle(ctx, el.x + w * 0.06, el.y - h * 0.26, 2.4, '#e8c96a');
  const win = el.win || '#ffe9a8';
  rect(ctx, el.x - w * 0.38, el.y - h * 0.78, w * 0.2, h * 0.24, win);
  rect(ctx, el.x + w * 0.18, el.y - h * 0.78, w * 0.2, h * 0.24, win);
  line(ctx, el.x - w * 0.28, el.y - h * 0.78, el.x - w * 0.28, el.y - h * 0.54, '#5d3a14', 2);
  line(ctx, el.x + w * 0.28, el.y - h * 0.78, el.x + w * 0.28, el.y - h * 0.54, '#5d3a14', 2);
  if (el.chimney) {
    rect(ctx, el.x + w * 0.24, el.y - h - w * 0.44, w * 0.14, w * 0.34, '#8a6a4a');
    circle(ctx, el.x + w * 0.31, el.y - h - w * 0.56, w * 0.09, 'rgba(255,255,255,0.75)');
    circle(ctx, el.x + w * 0.38, el.y - h - w * 0.72, w * 0.12, 'rgba(255,255,255,0.55)');
  }
}

function tower(ctx, el) {
  const w = el.w, h = el.h;
  rect(ctx, el.x - w / 2, el.y - h, w, h, el.c);
  rect(ctx, el.x - w * 0.62, el.y - h - 10, w * 1.24, 12, el.roof || '#7c5416');
  for (let i = -1; i <= 1; i++) rect(ctx, el.x + i * w * 0.38 - 5, el.y - h - 22, 10, 14, el.c);
  if (el.clock) {
    circle(ctx, el.x, el.y - h + 34, w * 0.3, '#fff8e6');
    ctx.beginPath();
    ctx.arc(el.x, el.y - h + 34, w * 0.3, 0, Math.PI * 2);
    ctx.strokeStyle = '#5d3a14';
    ctx.lineWidth = 3;
    ctx.stroke();
    const a1 = ((el.hour || 10) % 12) * Math.PI / 6 - Math.PI / 2;
    const a2 = ((el.minute || 10) % 60) * Math.PI / 30 - Math.PI / 2;
    line(ctx, el.x, el.y - h + 34, el.x + Math.cos(a1) * w * 0.17, el.y - h + 34 + Math.sin(a1) * w * 0.17, '#2b2118', 3.5);
    line(ctx, el.x, el.y - h + 34, el.x + Math.cos(a2) * w * 0.24, el.y - h + 34 + Math.sin(a2) * w * 0.24, '#2b2118', 2.5);
  }
  const rows = el.rows || 3;
  for (let r = 0; r < rows; r++) {
    rect(ctx, el.x - 7, el.y - h + 62 + r * 34, 14, 20, el.win || '#ffe9a8');
  }
  rect(ctx, el.x - 10, el.y - 34, 20, 34, el.door || '#5d3a14');
}

const PAINTERS = {
  wash, hills, sun, moon, cloud, star, bird, mountain,
  pine, tree: leafTree, house, tower,
};

export function drawElement(ctx, el) {
  const painter = PAINTERS[el.kind];
  if (painter) painter(ctx, el);
}

// Resolve the element list for one side of a plate.
export function elementsFor(plate, side) {
  if (side === 'left') return plate.elements;
  const byId = new Map(plate.diffs.map((d) => [d.id, d]));
  const out = [];
  for (const el of plate.elements) {
    const diff = el.id ? byId.get(el.id) : undefined;
    if (!diff) { out.push(el); continue; }
    if (diff.alt === null) continue;               // vanished in the copy
    out.push({ ...el, ...diff.alt });              // altered in the copy
  }
  for (const diff of plate.diffs) {
    if (diff.add) out.push(diff.add);              // only the copy has it
  }
  return out;
}

export function drawPlate(ctx, plate, side) {
  ctx.clearRect(0, 0, PLATE_W, PLATE_H);
  for (const el of elementsFor(plate, side)) drawElement(ctx, el);
  // A whisper of paper grain and a vignette, identical on both sides.
  const vg = ctx.createRadialGradient(320, 240, 260, 320, 240, 460);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(43,28,10,0.16)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, PLATE_W, PLATE_H);
}

// ---- Second sitting: harbour, desert and festival furniture ---------------

function lighthouse(ctx, el) {
  const w = el.w, h = el.h;
  const stripes = el.stripes || 4;
  for (let i = 0; i < stripes; i++) {
    const yTop = el.y - h + (h / stripes) * i;
    const taperTop = 1 - 0.22 * (1 - i / stripes);
    const taperBot = 1 - 0.22 * (1 - (i + 1) / stripes);
    ctx.beginPath();
    ctx.moveTo(el.x - (w / 2) * taperBot, yTop + h / stripes);
    ctx.lineTo(el.x - (w / 2) * taperTop, yTop);
    ctx.lineTo(el.x + (w / 2) * taperTop, yTop);
    ctx.lineTo(el.x + (w / 2) * taperBot, yTop + h / stripes);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? el.c : (el.c2 || '#fff8e6');
    ctx.fill();
  }
  rect(ctx, el.x - w * 0.42, el.y - h - 12, w * 0.84, 12, '#2b2118');
  rect(ctx, el.x - w * 0.26, el.y - h - 38, w * 0.52, 26, '#ffe9a8');
  tri(ctx, el.x - w * 0.36, el.y - h - 38, el.x, el.y - h - 62, el.x + w * 0.36, el.y - h - 38, el.roof || '#b3402a');
  if (el.beam) {
    const grad = ctx.createLinearGradient(el.x, el.y - h - 25, el.x + el.beam, el.y - h - 25);
    grad.addColorStop(0, 'rgba(255,233,168,0.65)');
    grad.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.beginPath();
    ctx.moveTo(el.x, el.y - h - 25);
    ctx.lineTo(el.x + el.beam, el.y - h - 78);
    ctx.lineTo(el.x + el.beam, el.y - h + 30);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }
  rect(ctx, el.x - 8, el.y - 30, 16, 30, '#5d3a14');
}

function boat(ctx, el) {
  const s = el.s;
  ctx.beginPath();
  ctx.moveTo(el.x - s, el.y);
  ctx.lineTo(el.x + s, el.y);
  ctx.lineTo(el.x + s * 0.68, el.y + s * 0.42);
  ctx.lineTo(el.x - s * 0.68, el.y + s * 0.42);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
  rect(ctx, el.x - s, el.y - 5, s * 2, 6, el.c2 || '#5d3a14');
  line(ctx, el.x, el.y, el.x, el.y - s * 1.7, '#5d3a14', 4);
  tri(ctx, el.x + 4, el.y - s * 1.65, el.x + 4, el.y - s * 0.12, el.x + s * 0.78, el.y - s * 0.12, el.sail || '#fff8e6');
  tri(ctx, el.x - 4, el.y - s * 1.5, el.x - 4, el.y - s * 0.12, el.x - s * 0.6, el.y - s * 0.12, el.sail2 || '#f3e5c3');
  if (el.flag) tri(ctx, el.x, el.y - s * 1.7, el.x, el.y - s * 1.42, el.x + s * 0.42, el.y - s * 1.56, el.flag);
  ellipse(ctx, el.x, el.y + s * 0.55, s * 1.05, s * 0.12, 'rgba(255,255,255,0.35)');
}

function wave(ctx, el) {
  ctx.beginPath();
  ctx.moveTo(el.x - el.w / 2, el.y);
  ctx.quadraticCurveTo(el.x - el.w / 4, el.y - el.s, el.x, el.y);
  ctx.quadraticCurveTo(el.x + el.w / 4, el.y + el.s, el.x + el.w / 2, el.y);
  ctx.strokeStyle = el.c;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function rock(ctx, el) {
  ctx.beginPath();
  ctx.moveTo(el.x - el.w / 2, el.y);
  ctx.lineTo(el.x - el.w * 0.28, el.y - el.h * 0.75);
  ctx.lineTo(el.x + el.w * 0.05, el.y - el.h);
  ctx.lineTo(el.x + el.w * 0.38, el.y - el.h * 0.55);
  ctx.lineTo(el.x + el.w / 2, el.y);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
  tri(ctx, el.x + el.w * 0.05, el.y - el.h, el.x + el.w * 0.38, el.y - el.h * 0.55, el.x + el.w / 2, el.y, 'rgba(0,0,0,0.15)');
}

function cactus(ctx, el) {
  const s = el.s;
  ctx.fillStyle = el.c;
  const arm = (x, y, w, h) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, w / 2);
    ctx.fill();
  };
  arm(el.x - s * 0.16, el.y - s * 1.9, s * 0.32, s * 1.9);
  arm(el.x - s * 0.62, el.y - s * 1.35, s * 0.24, s * 0.62);
  arm(el.x - s * 0.62, el.y - s * 0.95, s * 0.5, s * 0.24);
  arm(el.x + s * 0.38, el.y - s * 1.6, s * 0.24, s * 0.7);
  arm(el.x + s * 0.1, el.y - s * 1.12, s * 0.52, s * 0.24);
  if (el.flower) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      circle(ctx, el.x + Math.cos(a) * s * 0.13, el.y - s * 1.98 + Math.sin(a) * s * 0.13, s * 0.11, el.flower);
    }
    circle(ctx, el.x, el.y - s * 1.98, s * 0.09, '#ffe9a8');
  }
}

function tent(ctx, el) {
  const w = el.w, h = el.h;
  tri(ctx, el.x - w / 2, el.y, el.x, el.y - h, el.x + w / 2, el.y, el.c);
  tri(ctx, el.x, el.y - h, el.x + w / 2, el.y, el.x + w * 0.1, el.y, el.c2 || 'rgba(0,0,0,0.13)');
  tri(ctx, el.x - w * 0.16, el.y, el.x, el.y - h * 0.52, el.x + w * 0.16, el.y, el.door || '#3a2a16');
  line(ctx, el.x, el.y - h, el.x, el.y - h - 18, '#5d3a14', 3);
  if (el.flag) tri(ctx, el.x, el.y - h - 18, el.x, el.y - h - 4, el.x + 24, el.y - h - 11, el.flag);
}

function camel(ctx, el) {
  const s = el.s;
  ellipse(ctx, el.x, el.y - s * 0.72, s * 0.85, s * 0.42, el.c);
  ellipse(ctx, el.x - s * 0.28, el.y - s * 1.12, s * 0.34, s * 0.3, el.c);
  ellipse(ctx, el.x + s * 0.3, el.y - s * 1.1, s * 0.3, s * 0.27, el.c);
  ctx.beginPath();
  ctx.moveTo(el.x + s * 0.62, el.y - s * 0.95);
  ctx.quadraticCurveTo(el.x + s * 1.05, el.y - s * 1.25, el.x + s * 1.08, el.y - s * 1.72);
  ctx.lineTo(el.x + s * 0.86, el.y - s * 1.78);
  ctx.quadraticCurveTo(el.x + s * 0.8, el.y - s * 1.3, el.x + s * 0.42, el.y - s * 1.05);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
  ellipse(ctx, el.x + s * 1.12, el.y - s * 1.78, s * 0.24, s * 0.15, el.c);
  circle(ctx, el.x + s * 1.06, el.y - s * 1.84, s * 0.045, '#2b2118');
  for (const dx of [-0.55, -0.3, 0.38, 0.6]) {
    line(ctx, el.x + dx * s, el.y - s * 0.45, el.x + dx * s, el.y, el.c, s * 0.13);
  }
  if (el.blanket) {
    ctx.beginPath();
    ctx.roundRect(el.x - s * 0.42, el.y - s * 1.28, s * 0.84, s * 0.5, 6);
    ctx.fillStyle = el.blanket;
    ctx.fill();
    rect(ctx, el.x - s * 0.42, el.y - s * 0.92, s * 0.84, s * 0.1, el.c2 || '#ffe9a8');
  }
  line(ctx, el.x - s * 0.85, el.y - s * 0.85, el.x - s * 1.0, el.y - s * 0.3, el.c, s * 0.09);
}

function palm(ctx, el) {
  const s = el.s;
  ctx.beginPath();
  ctx.moveTo(el.x - s * 0.1, el.y);
  ctx.quadraticCurveTo(el.x + s * 0.25, el.y - s * 1.1, el.x + s * 0.55, el.y - s * 1.9);
  ctx.lineTo(el.x + s * 0.75, el.y - s * 1.88);
  ctx.quadraticCurveTo(el.x + s * 0.45, el.y - s * 1.05, el.x + s * 0.14, el.y);
  ctx.closePath();
  ctx.fillStyle = '#8a6a4a';
  ctx.fill();
  const topX = el.x + s * 0.65, topY = el.y - s * 1.92;
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.08 + i * 0.17);
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(a) * s * 0.85, topY - Math.sin(a) * s * 0.55 - s * 0.2,
      topX + Math.cos(a) * s * 1.25, topY - Math.sin(a) * s * 0.3 + s * 0.35,
    );
    ctx.strokeStyle = el.c;
    ctx.lineWidth = s * 0.11;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  if (el.nuts) {
    circle(ctx, topX - s * 0.14, topY + s * 0.16, s * 0.13, '#6d4a17');
    circle(ctx, topX + s * 0.12, topY + s * 0.2, s * 0.13, '#6d4a17');
    circle(ctx, topX, topY + s * 0.3, s * 0.12, '#7c5416');
  }
}

function balloon(ctx, el) {
  const s = el.s;
  ellipse(ctx, el.x, el.y, s * 0.78, s, el.c);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(el.x, el.y, s * 0.78, s, 0, 0, Math.PI * 2);
  ctx.clip();
  rect(ctx, el.x - s * 0.26, el.y - s, s * 0.52, s * 2, el.c2 || '#fff8e6');
  rect(ctx, el.x - s * 0.78, el.y - s * 0.18, s * 1.56, s * 0.3, el.c3 || 'rgba(0,0,0,0.12)');
  ctx.restore();
  line(ctx, el.x - s * 0.4, el.y + s * 0.85, el.x - s * 0.22, el.y + s * 1.35, '#5d3a14', 2);
  line(ctx, el.x + s * 0.4, el.y + s * 0.85, el.x + s * 0.22, el.y + s * 1.35, '#5d3a14', 2);
  ctx.beginPath();
  ctx.roundRect(el.x - s * 0.3, el.y + s * 1.35, s * 0.6, s * 0.45, 4);
  ctx.fillStyle = '#8a5a2b';
  ctx.fill();
}

function lantern(ctx, el) {
  const s = el.s;
  line(ctx, el.x, el.y - s * 1.5, el.x, el.y - s * 0.62, 'rgba(43,33,24,0.6)', 2);
  const glow = ctx.createRadialGradient(el.x, el.y, 2, el.x, el.y, s * 1.9);
  glow.addColorStop(0, 'rgba(255,196,86,0.5)');
  glow.addColorStop(1, 'rgba(255,196,86,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(el.x - s * 1.9, el.y - s * 1.9, s * 3.8, s * 3.8);
  ellipse(ctx, el.x, el.y, s * 0.62, s * 0.78, el.c);
  ellipse(ctx, el.x, el.y, s * 0.34, s * 0.78, el.c2 || 'rgba(255,255,255,0.35)');
  rect(ctx, el.x - s * 0.3, el.y - s * 0.88, s * 0.6, s * 0.16, '#5d3a14');
  rect(ctx, el.x - s * 0.3, el.y + s * 0.72, s * 0.6, s * 0.16, '#5d3a14');
  line(ctx, el.x, el.y + s * 0.88, el.x, el.y + s * 1.25, el.c, 3);
}

function flower(ctx, el) {
  const s = el.s;
  line(ctx, el.x, el.y, el.x, el.y - s * 1.4, '#3f7a3a', 3);
  ellipse(ctx, el.x - s * 0.32, el.y - s * 0.7, s * 0.34, s * 0.15, '#4c8a44');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    circle(ctx, el.x + Math.cos(a) * s * 0.42, el.y - s * 1.55 + Math.sin(a) * s * 0.42, s * 0.34, el.c);
  }
  circle(ctx, el.x, el.y - s * 1.55, s * 0.3, el.c2 || '#ffe9a8');
}

function mushroom(ctx, el) {
  const s = el.s;
  ctx.beginPath();
  ctx.roundRect(el.x - s * 0.22, el.y - s * 0.75, s * 0.44, s * 0.75, s * 0.18);
  ctx.fillStyle = '#f3e5c3';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(el.x, el.y - s * 0.72, s * 0.85, s * 0.55, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
  circle(ctx, el.x - s * 0.35, el.y - s * 0.95, s * 0.13, '#fff8e6');
  circle(ctx, el.x + s * 0.2, el.y - s * 1.08, s * 0.1, '#fff8e6');
  circle(ctx, el.x + s * 0.48, el.y - s * 0.82, s * 0.09, '#fff8e6');
}

function arch(ctx, el) {
  const w = el.w, h = el.h;
  ctx.beginPath();
  ctx.moveTo(el.x - w / 2, el.y);
  ctx.lineTo(el.x - w / 2, el.y - h + w / 2);
  ctx.arc(el.x, el.y - h + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(el.x + w / 2, el.y);
  ctx.lineTo(el.x + w * 0.28, el.y);
  ctx.lineTo(el.x + w * 0.28, el.y - h + w / 2);
  ctx.arc(el.x, el.y - h + w / 2, w * 0.28, 0, Math.PI, true);
  ctx.lineTo(el.x - w * 0.28, el.y);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
  if (el.vine) {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      circle(ctx, el.x + Math.cos(a) * w * 0.44, el.y - h + w / 2 + Math.sin(a) * w * 0.44, 9, el.vine);
    }
  }
}

function dome(ctx, el) {
  const w = el.w, h = el.h;
  rect(ctx, el.x - w / 2, el.y - h * 0.45, w, h * 0.45, el.c2 || '#e8d3a2');
  ctx.beginPath();
  ctx.ellipse(el.x, el.y - h * 0.45, w / 2, h * 0.55, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
  line(ctx, el.x, el.y - h, el.x, el.y - h - 20, '#7c5416', 3);
  circle(ctx, el.x, el.y - h - 24, 6, el.c3 || '#e8c96a');
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.roundRect(el.x + i * w * 0.3 - 8, el.y - h * 0.36, 16, h * 0.3, 8);
    ctx.fillStyle = el.win || '#ffe9a8';
    ctx.fill();
  }
}

function bridge(ctx, el) {
  const w = el.w;
  ctx.beginPath();
  ctx.moveTo(el.x - w / 2, el.y);
  ctx.quadraticCurveTo(el.x, el.y - el.h * 2, el.x + w / 2, el.y);
  ctx.lineTo(el.x + w / 2, el.y + 14);
  ctx.quadraticCurveTo(el.x, el.y - el.h * 2 + 16, el.x - w / 2, el.y + 14);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
  const posts = el.posts || 7;
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1);
    const px = el.x - w / 2 + w * t;
    const py = el.y - Math.sin(t * Math.PI) * el.h * 1.55;
    line(ctx, px, py, px, py - 22, el.c2 || '#5d3a14', 4);
    if (el.lamps) circle(ctx, px, py - 28, 6, '#ffe9a8');
  }
}

function windmill(ctx, el) {
  const w = el.w, h = el.h;
  ctx.beginPath();
  ctx.moveTo(el.x - w / 2, el.y);
  ctx.lineTo(el.x - w * 0.3, el.y - h);
  ctx.lineTo(el.x + w * 0.3, el.y - h);
  ctx.lineTo(el.x + w / 2, el.y);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
  tri(ctx, el.x - w * 0.42, el.y - h, el.x, el.y - h - w * 0.5, el.x + w * 0.42, el.y - h, el.roof || '#8a5a2b');
  rect(ctx, el.x - 9, el.y - 36, 18, 36, '#5d3a14');
  rect(ctx, el.x - 8, el.y - h + 26, 16, 20, el.win || '#ffe9a8');
  const hubX = el.x, hubY = el.y - h - w * 0.18;
  const blades = el.blades || 4;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + (el.angle || 0.4);
    const tipX = hubX + Math.cos(a) * el.s;
    const tipY = hubY + Math.sin(a) * el.s;
    line(ctx, hubX, hubY, tipX, tipY, '#5d3a14', 4);
    const px = Math.cos(a + Math.PI / 2) * 13;
    const py = Math.sin(a + Math.PI / 2) * 13;
    ctx.beginPath();
    ctx.moveTo(hubX + Math.cos(a) * el.s * 0.35, hubY + Math.sin(a) * el.s * 0.35);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX + px, tipY + py);
    ctx.lineTo(hubX + Math.cos(a) * el.s * 0.35 + px, hubY + Math.sin(a) * el.s * 0.35 + py);
    ctx.closePath();
    ctx.fillStyle = el.sail || '#fff8e6';
    ctx.fill();
  }
  circle(ctx, hubX, hubY, 7, '#7c5416');
}

function telescope(ctx, el) {
  const s = el.s;
  line(ctx, el.x, el.y - s * 0.9, el.x - s * 0.55, el.y, '#5d3a14', 5);
  line(ctx, el.x, el.y - s * 0.9, el.x + s * 0.55, el.y, '#5d3a14', 5);
  line(ctx, el.x, el.y - s * 0.9, el.x, el.y, '#5d3a14', 5);
  ctx.save();
  ctx.translate(el.x, el.y - s * 1.05);
  ctx.rotate(el.angle ?? -0.6);
  ctx.beginPath();
  ctx.roundRect(-s * 0.85, -s * 0.17, s * 1.7, s * 0.34, s * 0.16);
  ctx.fillStyle = el.c;
  ctx.fill();
  rect(ctx, s * 0.62, -s * 0.21, s * 0.2, s * 0.42, el.c2 || '#e8c96a');
  rect(ctx, -s * 0.95, -s * 0.11, s * 0.16, s * 0.22, '#2b2118');
  ctx.restore();
}

function igloo(ctx, el) {
  const w = el.w, h = el.h;
  ctx.beginPath();
  ctx.ellipse(el.x, el.y, w / 2, h, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,160,190,0.55)';
  ctx.lineWidth = 2;
  for (const t of [0.35, 0.62, 0.85]) {
    ctx.beginPath();
    ctx.ellipse(el.x, el.y, (w / 2) * t, h * t, 0, Math.PI, 0);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.roundRect(el.x - 17, el.y - 42, 34, 42, 16);
  ctx.fillStyle = el.door || '#31556e';
  ctx.fill();
}

function snowman(ctx, el) {
  const s = el.s;
  circle(ctx, el.x, el.y - s * 0.55, s * 0.62, '#ffffff');
  circle(ctx, el.x, el.y - s * 1.45, s * 0.45, '#ffffff');
  circle(ctx, el.x, el.y - s * 2.15, s * 0.33, '#ffffff');
  circle(ctx, el.x - s * 0.11, el.y - s * 2.24, 3, '#2b2118');
  circle(ctx, el.x + s * 0.11, el.y - s * 2.24, 3, '#2b2118');
  tri(ctx, el.x, el.y - s * 2.14, el.x + s * 0.42, el.y - s * 2.06, el.x, el.y - s * 2.02, '#e07b2a');
  if (el.scarf) {
    rect(ctx, el.x - s * 0.34, el.y - s * 1.92, s * 0.68, s * 0.18, el.scarf);
    rect(ctx, el.x + s * 0.14, el.y - s * 1.92, s * 0.18, s * 0.55, el.scarf);
  }
  if (el.hat) {
    rect(ctx, el.x - s * 0.42, el.y - s * 2.48, s * 0.84, s * 0.09, '#2b2118');
    rect(ctx, el.x - s * 0.26, el.y - s * 2.92, s * 0.52, s * 0.46, '#2b2118');
  }
  line(ctx, el.x - s * 0.4, el.y - s * 1.6, el.x - s * 0.95, el.y - s * 2.0, '#6d4a17', 4);
  line(ctx, el.x + s * 0.4, el.y - s * 1.6, el.x + s * 0.95, el.y - s * 1.25, '#6d4a17', 4);
  circle(ctx, el.x, el.y - s * 1.5, 3.5, '#2b2118');
  circle(ctx, el.x, el.y - s * 1.3, 3.5, '#2b2118');
}

function coral(ctx, el) {
  const s = el.s;
  ctx.strokeStyle = el.c;
  ctx.lineCap = 'round';
  const branch = (x, y, len, angle, width, depth) => {
    const nx = x + Math.cos(angle) * len;
    const ny = y + Math.sin(angle) * len;
    line(ctx, x, y, nx, ny, el.c, width);
    circle(ctx, nx, ny, width * 0.62, el.c2 || el.c);
    if (depth === 0) return;
    branch(nx, ny, len * 0.72, angle - 0.45, width * 0.75, depth - 1);
    branch(nx, ny, len * 0.72, angle + 0.4, width * 0.75, depth - 1);
  };
  branch(el.x, el.y, s * 0.62, -Math.PI / 2, 9, 3);
}

function fish(ctx, el) {
  const s = el.s;
  const dir = el.dir || 1;
  ellipse(ctx, el.x, el.y, s, s * 0.48, el.c);
  tri(ctx, el.x - dir * s * 0.85, el.y, el.x - dir * s * 1.45, el.y - s * 0.55, el.x - dir * s * 1.45, el.y + s * 0.55, el.c2 || el.c);
  tri(ctx, el.x - dir * s * 0.1, el.y - s * 0.42, el.x + dir * s * 0.3, el.y - s * 0.85, el.x + dir * s * 0.45, el.y - s * 0.35, el.c2 || el.c);
  circle(ctx, el.x + dir * s * 0.55, el.y - s * 0.1, s * 0.11, '#ffffff');
  circle(ctx, el.x + dir * s * 0.58, el.y - s * 0.1, s * 0.06, '#2b2118');
  if (el.stripe) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(el.x, el.y, s, s * 0.48, 0, 0, Math.PI * 2);
    ctx.clip();
    rect(ctx, el.x - s * 0.12, el.y - s * 0.5, s * 0.24, s, el.stripe);
    ctx.restore();
  }
}

function turtle(ctx, el) {
  const s = el.s;
  ellipse(ctx, el.x, el.y, s, s * 0.62, el.c);
  ellipse(ctx, el.x, el.y - s * 0.12, s * 0.78, s * 0.5, el.c2 || '#5d8a4a');
  circle(ctx, el.x + s * 1.12, el.y - s * 0.1, s * 0.3, '#7ba05b');
  circle(ctx, el.x + s * 1.2, el.y - s * 0.18, 3, '#2b2118');
  ellipse(ctx, el.x - s * 0.62, el.y + s * 0.55, s * 0.42, s * 0.18, '#7ba05b');
  ellipse(ctx, el.x + s * 0.55, el.y + s * 0.58, s * 0.42, s * 0.18, '#7ba05b');
  for (const [dx, dy] of [[-0.4, -0.25], [0.05, -0.4], [0.45, -0.2], [-0.1, 0.02]]) {
    ctx.beginPath();
    ctx.arc(el.x + dx * s, el.y + dy * s, s * 0.2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(43,60,30,0.5)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

function bookshelf(ctx, el) {
  const w = el.w, h = el.h;
  rect(ctx, el.x - w / 2, el.y - h, w, h, el.c);
  const shelves = el.shelves || 4;
  const palette = ['#b3402a', '#14555a', '#b07d2b', '#5d7a3a', '#6a4a8a', '#c96a2b', '#31556e'];
  for (let sIdx = 0; sIdx < shelves; sIdx++) {
    const shelfY = el.y - (h / shelves) * sIdx;
    rect(ctx, el.x - w / 2, shelfY - 6, w, 6, '#5d3a14');
    let bx = el.x - w / 2 + 8;
    let i = 0;
    while (bx < el.x + w / 2 - 16) {
      const bw = 11 + ((sIdx * 7 + i * 5) % 9);
      const bh = h / shelves - 16 - ((sIdx * 3 + i * 7) % 12);
      const missing = el.gapShelf === sIdx && i === (el.gapIndex ?? 3);
      if (!missing) rect(ctx, bx, shelfY - 6 - bh, bw, bh, palette[(sIdx * 3 + i) % palette.length]);
      bx += bw + 3;
      i++;
    }
  }
}

function cat(ctx, el) {
  const s = el.s;
  ellipse(ctx, el.x, el.y - s * 0.42, s * 0.62, s * 0.45, el.c);
  circle(ctx, el.x + s * 0.52, el.y - s * 0.95, s * 0.4, el.c);
  tri(ctx, el.x + s * 0.22, el.y - s * 1.22, el.x + s * 0.34, el.y - s * 1.58, el.x + s * 0.52, el.y - s * 1.28, el.c);
  tri(ctx, el.x + s * 0.58, el.y - s * 1.3, el.x + s * 0.8, el.y - s * 1.56, el.x + s * 0.86, el.y - s * 1.18, el.c);
  circle(ctx, el.x + s * 0.42, el.y - s * 0.98, 3, '#2b2118');
  circle(ctx, el.x + s * 0.66, el.y - s * 0.98, 3, '#2b2118');
  ctx.beginPath();
  ctx.moveTo(el.x - s * 0.58, el.y - s * 0.5);
  ctx.quadraticCurveTo(el.x - s * 1.15, el.y - s * 0.9, el.x - s * 0.95, el.y - s * 1.45);
  ctx.strokeStyle = el.c;
  ctx.lineWidth = s * 0.16;
  ctx.lineCap = 'round';
  ctx.stroke();
  if (el.collar) rect(ctx, el.x + s * 0.28, el.y - s * 0.72, s * 0.5, s * 0.14, el.collar);
}

function kite(ctx, el) {
  const s = el.s;
  ctx.beginPath();
  ctx.moveTo(el.x, el.y - s);
  ctx.lineTo(el.x + s * 0.68, el.y);
  ctx.lineTo(el.x, el.y + s * 1.15);
  ctx.lineTo(el.x - s * 0.68, el.y);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
  tri(ctx, el.x, el.y - s, el.x + s * 0.68, el.y, el.x, el.y, el.c2 || '#ffe9a8');
  tri(ctx, el.x, el.y, el.x, el.y + s * 1.15, el.x - s * 0.68, el.y, el.c2 || '#ffe9a8');
  ctx.beginPath();
  ctx.moveTo(el.x, el.y + s * 1.15);
  ctx.quadraticCurveTo(el.x - s * 0.7, el.y + s * 1.9, el.x + s * 0.2, el.y + s * 2.6);
  ctx.strokeStyle = 'rgba(43,33,24,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    const bx = el.x + Math.sin(t * 5) * s * 0.35;
    const by = el.y + s * (1.15 + t * 1.45);
    tri(ctx, bx - 9, by, bx + 9, by, bx, by + 11, i % 2 ? el.c : (el.c2 || '#ffe9a8'));
  }
}

Object.assign(PAINTERS, {
  lighthouse, boat, wave, rock, cactus, tent, camel, palm, balloon,
  lantern, flower, mushroom, arch, dome, bridge, windmill, telescope,
  igloo, snowman, coral, fish, turtle, bookshelf, cat, kite,
});
