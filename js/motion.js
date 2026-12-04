// Motion for the exported video. frameAt(t) returns the boxes to draw at
// time t (seconds). The on-screen preview and the recorder both use it.

import { FORMATS, metrics, cellRect } from './layout.js';
import { isText } from './render.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (p) => 1 - (1 - p) ** 3;
const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const lerp = (a, b, p) => a + (b - a) * p;
const lerpRect = (a, b, p) => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p) });

const GLIDE = 0.8;

// layouts: [current, ...others] — others are used by the shuffle loop.
export function planMotion(state, layouts) {
  const F = FORMATS[state.format];
  const mo = state.motion;
  const T = mo.length;
  const rects = layouts.map((L) => {
    const m = metrics(L, F.w, F.h, state.gap);
    return new Map(L.cells.map((c) => [c.id, cellRect(c, m)]));
  });
  const first = rects[0];
  // Reading order for the build in: top to bottom, then left to right.
  const order = layouts[0].cells
    .slice()
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((c) => c.id);
  const n = order.length;
  const stagger = Math.min(0.08, 1.1 / Math.max(1, n));
  const buildEnd = mo.build ? (n - 1) * stagger + 0.5 : 0;

  // Shuffle loop: current → A → B → current, transitions spread over the clip.
  const seq = mo.shuffle && rects.length > 1 ? [...rects, first] : [first];
  const steps = seq.length - 1;
  const span = Math.max(0.1, T - buildEnd - 0.4);
  const ends = [];
  for (let k = 1; k <= steps; k++) ends.push(buildEnd + 0.2 + (span * k) / steps);

  function rectAt(id, t) {
    if (!steps) return first.get(id);
    for (let k = 0; k < steps; k++) {
      const end = ends[k];
      const start = end - GLIDE;
      if (t < start) return seq[k].get(id);
      if (t <= end) return lerpRect(seq[k].get(id), seq[k + 1].get(id), easeInOut(clamp01((t - start) / GLIDE)));
    }
    return seq[steps].get(id);
  }

  return function frameAt(t) {
    return order.map((id, i) => {
      const box = { id, r: rectAt(id, t) };
      if (mo.build) {
        const p = easeOut(clamp01((t - i * stagger) / 0.5));
        box.alpha = p;
        box.dy = (1 - p) * 28;
        box.s = 0.96 + 0.04 * p;
      }
      if (mo.zoom && !isText(id)) {
        const p = clamp01(t / T);
        const inward = i % 2 === 0;
        box.zoom = inward ? 1 + 0.08 * p : 1.08 - 0.08 * p;
        box.px = (inward ? 0.35 : -0.35) * p;
        box.py = (i % 3 === 0 ? -0.25 : 0.25) * p;
      }
      return box;
    });
  };
}

export function pickVideoType() {
  if (!window.MediaRecorder) return null;
  const types = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  return types.find((t) => MediaRecorder.isTypeSupported(t)) || null;
}
