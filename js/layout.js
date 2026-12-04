// Bento layout engine. Pure maths: no DOM, no canvas.
//
// A layout is a set of boxes that exactly tile a grid of cells. Layouts are
// made on a coarse grid (split again and again into two, on cell lines) and
// then refined ×3, so a box edge can later be moved in thirds of a cell.

export const FORMATS = {
  '1:1': { w: 1080, h: 1080, name: 'Square post' },
  '4:5': { w: 1080, h: 1350, name: 'Portrait post' },
  '9:16': { w: 1080, h: 1920, name: 'Story' },
  '16:9': { w: 1920, h: 1080, name: 'Slide' },
};

export const EXPORT_SCALE = 2;
export const FINE = 3;
export const MIN_BOX = 60; // smallest box side in design pixels when resizing

export const PRESETS = [
  { id: 'fit', name: 'Made to fit' },
  { id: 'hero', name: 'Hero' },
  { id: 'columns', name: 'Columns' },
  { id: 'rows', name: 'Rows' },
  { id: 'even', name: 'Even' },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed() {
  return (Math.random() * 2 ** 32) >>> 0;
}

// Columns and rows for n boxes in a W×H frame, about 2.4 cells per box.
export function gridFor(n, W, H) {
  const A = W / H;
  const T = Math.max(n * 2.4, 4);
  let cols = Math.max(2, Math.round(Math.sqrt(T * A)));
  let rows = Math.max(2, Math.round(T / cols));
  while (cols * rows < n) {
    if (cols / rows < A) cols++;
    else rows++;
  }
  return { cols, rows };
}

// Pixel geometry of a grid. The outer margin equals the gap.
export function metrics(grid, W, H, gap) {
  const pad = gap;
  const cw = (W - 2 * pad - (grid.cols - 1) * gap) / grid.cols;
  const ch = (H - 2 * pad - (grid.rows - 1) * gap) / grid.rows;
  return { pad, cw, ch, gap };
}

export function cellRect(c, m) {
  return {
    x: m.pad + c.x * (m.cw + m.gap),
    y: m.pad + c.y * (m.ch + m.gap),
    w: Math.max(1, c.w * m.cw + (c.w - 1) * m.gap),
    h: Math.max(1, c.h * m.ch + (c.h - 1) * m.gap),
  };
}

// Smallest span (in cells) that keeps a box at least MIN_BOX pixels.
export function minSpans(L, W, H, gap) {
  const m = metrics(L, W, H, gap);
  return {
    x: Math.max(1, Math.ceil((MIN_BOX + gap) / (m.cw + gap))),
    y: Math.max(1, Math.ceil((MIN_BOX + gap) / (m.ch + gap))),
  };
}

export function signature(cells) {
  return cells
    .slice()
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((c) => `${c.id}:${c.x},${c.y},${c.w},${c.h}`)
    .join('|');
}

// ---------- making layouts ----------

function shuffled(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickWeighted(opts, rng) {
  let total = 0;
  for (const o of opts) total += o.weight;
  let r = rng() * total;
  for (const o of opts) {
    r -= o.weight;
    if (r <= 0) return o;
  }
  return opts[opts.length - 1];
}

// rule(rect) returns the directions allowed for the next cut, or null for any.
function build(rect, items, rng, m, out, rule) {
  if (items.length === 1) {
    out.push({ id: items[0].id, x: rect.x, y: rect.y, w: rect.w, h: rect.h });
    return;
  }
  const k = items.length;
  const pxW = rect.w * m.cw + (rect.w - 1) * m.gap;
  const pxH = rect.h * m.ch + (rect.h - 1) * m.gap;
  const allowed = rule ? rule(rect) : null;
  let opts = [];
  for (const dir of ['v', 'h']) {
    if (allowed && !allowed.includes(dir)) continue;
    const len = dir === 'v' ? rect.w : rect.h;
    const other = dir === 'v' ? rect.h : rect.w;
    const dirWeight = (dir === 'v') === pxW >= pxH ? 2.2 : 1;
    for (let L = 1; L < len; L++) {
      const lo = Math.max(1, k - (len - L) * other);
      const hi = Math.min(k - 1, L * other);
      if (lo > hi) continue;
      const mid = 1 - Math.abs(L / len - 0.5);
      opts.push({ dir, L, lo, hi, len, weight: dirWeight * (0.4 + mid) });
    }
  }
  if (!opts.length && allowed) return build(rect, items, rng, m, out, null);
  const o = pickWeighted(opts, rng);
  let a = Math.round((k * o.L) / o.len);
  if (rng() < 0.5) a += rng() < 0.5 ? -1 : 1;
  a = Math.min(o.hi, Math.max(o.lo, a));
  const order = shuffled(items, rng);
  const A = order.slice(0, a);
  const B = order.slice(a);
  if (o.dir === 'v') {
    build({ x: rect.x, y: rect.y, w: o.L, h: rect.h }, A, rng, m, out, rule);
    build({ x: rect.x + o.L, y: rect.y, w: rect.w - o.L, h: rect.h }, B, rng, m, out, rule);
  } else {
    build({ x: rect.x, y: rect.y, w: rect.w, h: o.L }, A, rng, m, out, rule);
    build({ x: rect.x, y: rect.y + o.L, w: rect.w, h: rect.h - o.L }, B, rng, m, out, rule);
  }
}

function score(cells, byId, m, W, H) {
  let totalWeight = 0;
  for (const c of cells) totalWeight += byId[c.id].weight;
  const area = W * H;
  let cost = 0;
  for (const c of cells) {
    const it = byId[c.id];
    const r = cellRect(c, m);
    const e = Math.log(r.w / r.h / it.aspect);
    cost += e * e * it.fit;
    const ideal = (area * it.weight) / totalWeight;
    const s = Math.log((r.w * r.h) / ideal);
    cost += 0.3 * s * s;
  }
  return cost;
}

function search({ grid, items, W, H, gap, rng, trials, avoid, rule, pre = [], region, byId }) {
  const m = metrics(grid, W, H, gap);
  const seen = new Map();
  for (let t = 0; t < trials; t++) {
    const cells = pre.slice();
    build(region || { x: 0, y: 0, w: grid.cols, h: grid.rows }, items, rng, m, cells, rule);
    const sig = signature(cells);
    if (seen.has(sig)) continue;
    seen.set(sig, { cells, sig, cost: score(cells, byId, m, W, H) });
  }
  return [...seen.values()].sort((a, b) => a.cost - b.cost);
}

function refine(grid, cells) {
  return {
    cols: grid.cols * FINE,
    rows: grid.rows * FINE,
    cells: cells.map((c) => ({ id: c.id, x: c.x * FINE, y: c.y * FINE, w: c.w * FINE, h: c.h * FINE })),
  };
}

function gcd(a, b) {
  return b ? gcd(b, a % b) : a;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// items: [{ id, aspect, weight, fit }], in library order.
// options.avoid: signature to skip (the layout on screen now)
// options.pickFrom: choose at random among this many of the best layouts
export function makeLayout(items, format, gap, preset = 'fit', { seed = randomSeed(), avoid = null, pickFrom = 1 } = {}) {
  if (!items.length) return null;
  const { w: W, h: H } = FORMATS[format];
  const A = W / H;
  const n = items.length;
  const byId = Object.fromEntries(items.map((it) => [it.id, it]));
  const rng = mulberry32(seed);
  const trials = Math.round(Math.min(900, Math.max(180, 5000 / n)));
  let grid;
  let ranked;

  if (preset === 'even') {
    let c = Math.max(1, Math.round(Math.sqrt(n * A)));
    let r = Math.ceil(n / c);
    while (c > 1 && (c - 1) * r >= n) c--;
    const last = n - c * (r - 1);
    const cols = (c * last) / gcd(c, last);
    grid = { cols, rows: r };
    ranked = [];
    for (let t = 0; t < 40; t++) {
      const order = t === 0 && !avoid ? items : shuffled(items, rng);
      const cells = order.map((it, i) => {
        const row = Math.floor(i / c);
        const inLast = row === r - 1;
        const span = inLast ? cols / last : cols / c;
        const col = inLast ? i - c * (r - 1) : i % c;
        return { id: it.id, x: col * span, y: row, w: span, h: 1 };
      });
      const sig = signature(cells);
      if (!ranked.some((x) => x.sig === sig)) ranked.push({ cells, sig, cost: 0 });
    }
  } else if (preset === 'columns' || preset === 'rows') {
    const cols = preset === 'columns';
    const k = clamp(Math.round(Math.sqrt(cols ? n * A : n / A)), 2, Math.min(5, n));
    const per = Math.ceil(n / k) * 3;
    grid = cols ? { cols: k, rows: per } : { cols: per, rows: k };
    const rule = cols ? (r) => (r.w > 1 ? ['v'] : ['h']) : (r) => (r.h > 1 ? ['h'] : ['v']);
    ranked = search({ grid, items, W, H, gap, rng, trials, rule, byId });
  } else if (preset === 'hero' && n > 1) {
    grid = gridFor(n + 3, W, H);
    const [hero, ...rest] = items;
    const heroItem = { ...hero, weight: 4.5, fit: 0.6 };
    const byIdH = { ...byId, [hero.id]: heroItem };
    const wide = W >= H;
    const len = wide ? grid.cols : grid.rows;
    const other = wide ? grid.rows : grid.cols;
    const maxHero = len - Math.ceil(rest.length / other);
    const heroLen = clamp(Math.round(len * 0.6), 1, Math.max(1, maxHero));
    ranked = [];
    for (const first of [true, false]) {
      const start = first ? 0 : len - heroLen;
      const heroCell = wide
        ? { id: hero.id, x: start, y: 0, w: heroLen, h: grid.rows }
        : { id: hero.id, x: 0, y: start, w: grid.cols, h: heroLen };
      const region = wide
        ? { x: first ? heroLen : 0, y: 0, w: len - heroLen, h: grid.rows }
        : { x: 0, y: first ? heroLen : 0, w: grid.cols, h: len - heroLen };
      ranked.push(...search({ grid, items: rest, W, H, gap, rng, trials: Math.round(trials / 2), pre: [heroCell], region, byId: byIdH }));
    }
    ranked.sort((a, b) => a.cost - b.cost);
  } else {
    grid = gridFor(n, W, H);
    ranked = search({ grid, items, W, H, gap, rng, trials, byId });
  }

  if (avoid) {
    // The avoid signature is in fine units; compare refined signatures.
    ranked = ranked.filter((x) => signature(refine(grid, x.cells).cells) !== avoid);
  }
  if (!ranked.length) return null;
  const pool = ranked.slice(0, Math.max(1, pickFrom));
  const chosen = pool[Math.floor(rng() * pool.length)];
  const fine = refine(grid, chosen.cells);
  return { format, preset, cols: fine.cols, rows: fine.rows, cells: fine.cells, sig: signature(fine.cells) };
}

// ---------- editing a layout ----------

const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

// The grid line along one edge of a box, extended until it ends at a
// T-junction on both sides. Moving that whole segment keeps the tiling whole.
// Returns { axis, line, before: ids, after: ids } or null if it can't move.
export function edgeSegment(L, id, side) {
  const b = L.cells.find((c) => c.id === id);
  if (!b) return null;
  const vertical = side === 'left' || side === 'right';
  const P = vertical ? 'x' : 'y';
  const S = vertical ? 'w' : 'h';
  const Q = vertical ? 'y' : 'x';
  const T = vertical ? 'h' : 'w';
  const limit = vertical ? L.cols : L.rows;
  const line = side === 'right' || side === 'bottom' ? b[P] + b[S] : b[P];
  if (line <= 0 || line >= limit) return null;
  let lo = b[Q];
  let hi = b[Q] + b[T];
  let before = [];
  let after = [];
  for (;;) {
    before = L.cells.filter((c) => c[P] + c[S] === line && overlaps(c[Q], c[Q] + c[T], lo, hi));
    after = L.cells.filter((c) => c[P] === line && overlaps(c[Q], c[Q] + c[T], lo, hi));
    let nlo = lo;
    let nhi = hi;
    for (const c of [...before, ...after]) {
      nlo = Math.min(nlo, c[Q]);
      nhi = Math.max(nhi, c[Q] + c[T]);
    }
    if (nlo === lo && nhi === hi) break;
    lo = nlo;
    hi = nhi;
  }
  // Both sides must cover the whole segment, with nothing crossing the line.
  const covered = (list) => {
    const sorted = list.slice().sort((a, c) => a[Q] - c[Q]);
    let at = lo;
    for (const c of sorted) {
      if (c[Q] !== at) return false;
      at = c[Q] + c[T];
    }
    return at === hi;
  };
  if (!covered(before) || !covered(after)) return null;
  return { axis: P, line, before: before.map((c) => c.id), after: after.map((c) => c.id) };
}

// How far (in cells) a segment can move: [min, max].
export function segmentRange(L, seg, mins) {
  const S = seg.axis === 'x' ? 'w' : 'h';
  const ms = seg.axis === 'x' ? mins.x : mins.y;
  let min = -Infinity;
  let max = Infinity;
  for (const c of L.cells) {
    if (seg.before.includes(c.id)) min = Math.max(min, ms - c[S]);
    if (seg.after.includes(c.id)) max = Math.min(max, c[S] - ms);
  }
  return { min: Math.min(0, min), max: Math.max(0, max) };
}

export function moveSegment(cells, seg, d) {
  const P = seg.axis;
  const S = P === 'x' ? 'w' : 'h';
  return cells.map((c) => {
    if (seg.before.includes(c.id)) return { ...c, [S]: c[S] + d };
    if (seg.after.includes(c.id)) return { ...c, [P]: c[P] + d, [S]: c[S] - d };
    return { ...c };
  });
}

// Grow (+1) or shrink (−1) a box along an axis by one cell, using whichever
// edge can move. Returns new cells or null.
export function nudge(L, id, axis, dir, mins) {
  const sides = axis === 'x' ? ['right', 'left'] : ['bottom', 'top'];
  for (const side of sides) {
    const seg = edgeSegment(L, id, side);
    if (!seg) continue;
    const far = side === 'right' || side === 'bottom';
    const d = far ? dir : -dir;
    const range = segmentRange(L, seg, mins);
    if (d < range.min || d > range.max) continue;
    return moveSegment(L.cells, seg, d);
  }
  return null;
}

// Take a box out and let its neighbours on one side fill the space.
export function removeCell(L, id) {
  const b = L.cells.find((c) => c.id === id);
  if (!b) return null;
  const rest = L.cells.filter((c) => c.id !== id);
  const tries = [
    ['x', 'w', 'y', 'h', (c) => c.x === b.x + b.w, (c) => ({ ...c, x: b.x, w: c.w + b.w })],
    ['x', 'w', 'y', 'h', (c) => c.x + c.w === b.x, (c) => ({ ...c, w: c.w + b.w })],
    ['y', 'h', 'x', 'w', (c) => c.y === b.y + b.h, (c) => ({ ...c, y: b.y, h: c.h + b.h })],
    ['y', 'h', 'x', 'w', (c) => c.y + c.h === b.y, (c) => ({ ...c, h: c.h + b.h })],
  ];
  for (const [, , Q, T, touches, grow] of tries) {
    const nb = rest.filter((c) => touches(c) && overlaps(c[Q], c[Q] + c[T], b[Q], b[Q] + b[T]));
    if (!nb.length) continue;
    if (nb.every((c) => c[Q] >= b[Q] && c[Q] + c[T] <= b[Q] + b[T])) {
      const ids = new Set(nb.map((c) => c.id));
      return rest.map((c) => (ids.has(c.id) ? grow(c) : c));
    }
  }
  return null;
}

// Put a new box in by splitting the biggest box that can take it.
export function insertCell(L, id, W, H, gap) {
  const m = metrics(L, W, H, gap);
  const mins = minSpans(L, W, H, gap);
  const ranked = L.cells
    .map((c) => ({ c, r: cellRect(c, m) }))
    .sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h);
  for (const { c, r } of ranked) {
    const vertical = r.w >= r.h;
    const len = vertical ? c.w : c.h;
    const min = vertical ? mins.x : mins.y;
    if (len < min * 2) continue;
    const half = Math.round(len / 2);
    const keep = vertical ? { ...c, w: half } : { ...c, h: half };
    const add = vertical ? { id, x: c.x + half, y: c.y, w: c.w - half, h: c.h } : { id, x: c.x, y: c.y + half, w: c.w, h: c.h - half };
    return L.cells.map((x) => (x.id === c.id ? keep : x)).concat(add);
  }
  return null;
}
