// Everything that draws the picture. The screen and the download both call
// these functions with the same numbers, so they always match.

import { FORMATS, metrics, cellRect, mulberry32 } from './layout.js';

export const FONT = 'Outfit';

export const COLOURS = ['#E9E9E6', '#F4F4F2', '#141414', '#E4FF3A', '#F3E97C', '#F2A23C', '#5F7D8E', '#B9A48F'];
export const BOX_COLOURS = ['#141414', '#F4F4F2', '#E4FF3A', '#F3E97C', '#F2A23C', '#5F7D8E'];

export const GRADIENTS = [
  { name: 'Lime glow', type: 'radial', stops: [[0, '#F6FFC2'], [0.42, '#E4FF3A'], [0.66, '#D9F02C'], [1, '#F2A23C']] },
  { name: 'Graphite', type: 'linear', angle: 160, stops: [[0, '#2E2E2E'], [1, '#0A0A0A']] },
  { name: 'Sand', type: 'linear', angle: 160, stops: [[0, '#F6F0E6'], [1, '#D2B89F']] },
  { name: 'Mist', type: 'linear', angle: 160, stops: [[0, '#F1F4F5'], [1, '#93AAB6']] },
  { name: 'Ember', type: 'linear', angle: 160, stops: [[0, '#FFE6C7'], [1, '#EE8F2E']] },
  { name: 'Dusk', type: 'linear', angle: 165, stops: [[0, '#34304A'], [1, '#E3A27A']] },
];

// ---------- colour helpers ----------

export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function inkFor(hex) {
  return luminance(hex) > 0.36 ? '#141414' : '#F4F4F2';
}

// ---------- shapes ----------

export function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

export function tileRadius(radius, r) {
  return Math.max(0, Math.min(radius, r.w / 2, r.h / 2));
}

// ---------- background ----------

let noiseTile = null;
function getNoise() {
  if (noiseTile) return noiseTile;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const rng = mulberry32(7);
  // Neutral speckle: light and dark grains with random strength, so it
  // reads on any colour without shifting it.
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rng() < 0.5 ? 0 : 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = Math.round(rng() ** 1.6 * 255);
  }
  g.putImageData(img, 0, 0);
  noiseTile = c;
  return c;
}

function fillGradient(ctx, W, H, grad) {
  if (grad.type === 'radial') {
    // An ellipse anchored in the top-left corner, 120% × 140% of the frame.
    const rx = W * 1.2;
    const ry = H * 1.4;
    ctx.save();
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    for (const [o, c] of grad.stops) g.addColorStop(o, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H * (rx / ry));
    ctx.restore();
    return;
  }
  const a = (grad.angle * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const len = Math.abs(W * dx) + Math.abs(H * dy);
  const cx = W / 2;
  const cy = H / 2;
  const g = ctx.createLinearGradient(cx - (dx * len) / 2, cy - (dy * len) / 2, cx + (dx * len) / 2, cy + (dy * len) / 2);
  for (const [o, c] of grad.stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

export function drawBackground(ctx, W, H, bg) {
  if (bg.kind === 'gradient') {
    fillGradient(ctx, W, H, GRADIENTS[bg.gradient] || GRADIENTS[0]);
    return;
  }
  ctx.fillStyle = bg.colour;
  ctx.fillRect(0, 0, W, H);
  if (bg.kind === 'grain') {
    const pattern = ctx.createPattern(getNoise(), 'repeat');
    if (pattern.setTransform) pattern.setTransform(new DOMMatrix().scale(1.5));
    ctx.save();
    ctx.globalAlpha = luminance(bg.colour) > 0.4 ? 0.17 : 0.22;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

// ---------- text boxes ----------

let measureCtx = null;
function mctx() {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  return measureCtx;
}

function font(weight, size) {
  return `${weight} ${size}px ${FONT}, sans-serif`;
}

function wrap(ctx, text, maxW) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (ctx.measureText(w).width > maxW) return null;
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxW) line = next;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function boxPad(w, h) {
  return Math.max(18, Math.min(64, Math.min(w, h) * 0.1));
}

const TITLE_LH = 1.06;

export function fitTitle(text, w, h) {
  const ctx = mctx();
  const pad = boxPad(w, h);
  const availW = w - pad * 2;
  const availH = h - pad * 2;
  let size = Math.min(availH, 168);
  while (size > 12) {
    ctx.font = font(400, size);
    const lines = wrap(ctx, text, availW);
    if (lines && lines.length * size * TITLE_LH <= availH) return { size, lines, pad };
    size *= 0.94;
  }
  ctx.font = font(400, 12);
  return { size: 12, lines: wrap(ctx, text, availW) || [text], pad };
}

function fitWidth(ctx, text, weight, maxW) {
  ctx.font = font(weight, 100);
  const w = ctx.measureText(text).width || 1;
  return (100 * maxW) / w;
}

export function fitNumber(value, label, w, h) {
  const ctx = mctx();
  const pad = boxPad(w, h);
  const availW = w - pad * 2;
  const availH = h - pad * 2;
  let labelSize = 0;
  if (label) labelSize = Math.max(14, Math.min(Math.min(w, h) * 0.085, 52, fitWidth(ctx, label, 400, availW)));
  const room = availH - (label ? labelSize * 1.5 : 0);
  const numSize = Math.max(16, Math.min(fitWidth(ctx, value, 300, availW), room / 0.78));
  return { pad, labelSize, numSize };
}

// Draws the words of a text box. The caller has already filled the box.
// ctx is in box coordinates: (0,0) is the top-left of the box.
export function drawTextBox(ctx, data, w, h, { placeholder = false } = {}) {
  const ink = inkFor(data.colour);
  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  if (data.kind === 'title') {
    let text = data.text.trim();
    if (!text) {
      if (!placeholder) return;
      text = 'Add a title';
      ctx.globalAlpha = 0.4;
    }
    const { size, lines, pad } = fitTitle(text, w, h);
    ctx.font = font(400, size);
    ctx.textBaseline = 'alphabetic';
    lines.forEach((line, i) => {
      ctx.fillText(line, pad, pad + size * 0.86 + i * size * TITLE_LH);
    });
    ctx.globalAlpha = 1;
    return;
  }
  const value = String(data.value);
  const label = data.label.trim();
  const { pad, labelSize, numSize } = fitNumber(value, label, w, h);
  ctx.textBaseline = 'alphabetic';
  const labelBase = h - pad - labelSize * 0.2;
  if (label) {
    ctx.font = font(400, labelSize);
    ctx.globalAlpha = 0.72;
    ctx.fillText(label, pad, labelBase);
    ctx.globalAlpha = 1;
  }
  ctx.font = font(300, numSize);
  const numBase = label ? labelBase - labelSize * 1.45 : h - pad;
  ctx.fillText(value, pad - numSize * 0.04, numBase);
}

// ---------- pictures ----------

export function sourceSize(src) {
  return {
    w: src.videoWidth || src.naturalWidth || src.width,
    h: src.videoHeight || src.naturalHeight || src.height,
  };
}

// Fill r with src, cropped to cover. zoom > 1 crops further in; px/py
// (−1…1) pan within the spare room.
export function drawCover(ctx, src, r, zoom = 1, px = 0, py = 0) {
  const { w: iw, h: ih } = sourceSize(src);
  if (!iw || !ih) return;
  const s = Math.max(r.w / iw, r.h / ih) * zoom;
  const sw = r.w / s;
  const sh = r.h / s;
  const sx = (iw - sw) / 2 + ((iw - sw) / 2) * px;
  const sy = (ih - sh) / 2 + ((ih - sh) / 2) * py;
  ctx.drawImage(src, sx, sy, sw, sh, r.x, r.y, r.w, r.h);
}

export const isText = (id) => id === 'title' || id === 'number';

// list: [{ id, r, alpha?, dy?, s?, zoom?, px?, py? }] in drawing order.
export function drawBoxes(ctx, list, sources, boxes, radius) {
  for (const b of list) {
    if (b.alpha === 0) continue;
    const r = b.r;
    ctx.save();
    if (b.alpha != null && b.alpha < 1) ctx.globalAlpha = b.alpha;
    if (b.dy || (b.s && b.s !== 1)) {
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      ctx.translate(cx, cy + (b.dy || 0));
      ctx.scale(b.s || 1, b.s || 1);
      ctx.translate(-cx, -cy);
    }
    roundRectPath(ctx, r.x, r.y, r.w, r.h, tileRadius(radius, r));
    ctx.clip();
    if (isText(b.id)) {
      const data = boxes[b.id];
      ctx.fillStyle = data.colour;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.translate(r.x, r.y);
      drawTextBox(ctx, data, r.w, r.h);
    } else {
      const src = sources.get(b.id);
      if (src) drawCover(ctx, src, r, b.zoom || 1, b.px || 0, b.py || 0);
    }
    ctx.restore();
  }
}

export function staticList(state) {
  const F = FORMATS[state.format];
  const L = state.layout;
  if (!L) return [];
  const m = metrics(L, F.w, F.h, state.gap);
  return L.cells.map((c) => ({ id: c.id, r: cellRect(c, m) }));
}

// boxes: { title: {...}, number: {...} } data for the text boxes.
export function drawPicture(ctx, state, sources, boxes) {
  const F = FORMATS[state.format];
  drawBackground(ctx, F.w, F.h, state.bg);
  drawBoxes(ctx, staticList(state), sources, boxes, state.radius);
}

export async function exportBlob(state, images, boxes, scale) {
  const F = FORMATS[state.format];
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(F.w * scale);
  canvas.height = Math.round(F.h * scale);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(scale, scale);
  drawPicture(ctx, state, images, boxes);
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png');
  });
}
