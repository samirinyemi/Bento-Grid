import {
  FORMATS, EXPORT_SCALE, PRESETS,
  makeLayout, metrics, cellRect, signature, minSpans,
  edgeSegment, segmentRange, moveSegment, nudge, removeCell, insertCell,
} from './layout.js';
import {
  COLOURS, BOX_COLOURS, GRADIENTS,
  drawBackground, drawTextBox, drawBoxes, exportBlob, tileRadius, isText, staticList,
} from './render.js';
import { planMotion, pickVideoType } from './motion.js';
import * as store from './store.js';
import { makeSamples } from './samples.js';

const $ = (sel) => document.querySelector(sel);
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const coarse = window.matchMedia('(pointer: coarse)');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const DEFAULTS = {
  v: 2,
  format: '4:5',
  gap: 24,
  radius: 28,
  bg: { kind: 'colour', colour: '#E9E9E6', gradient: 0 },
  title: { on: true, text: '', colour: '#141414' },
  number: { on: true, value: '', label: 'screens', colour: '#E4FF3A' },
  media: [], // { id, kind: 'image' | 'video', w, h, used, dur? }
  preset: 'fit',
  layout: null,
  motion: { build: true, zoom: true, shuffle: false, videos: true, length: 8 },
  dlKind: 'png',
};

let state = structuredClone(DEFAULTS);
const pics = new Map(); // id -> { kind, url, el, posterUrl, poster }
const tiles = new Map(); // id -> element
let scale = 1;
let selected = null;
let swapFrom = null;
let playing = null; // { stop() } while a motion preview or recording runs

// ---------- elements ----------

const el = {
  stageArea: $('#stageArea'),
  frame: $('#stageFrame'),
  stage: $('#stage'),
  bg: $('#bgCanvas'),
  empty: $('#empty'),
  emptyTitle: $('#emptyTitle'),
  emptyText: $('#emptyText'),
  foot: $('#stageFoot'),
  hint: $('#hint'),
  toast: $('#toast'),
  live: $('#live'),
  download: $('#download'),
  dlKind: $('#dlKind'),
  busyText: $('#busyText'),
  dlMenuBtn: $('#dlMenuBtn'),
  dlMenu: $('#dlMenu'),
  pngDetail: $('#pngDetail'),
  videoDetail: $('#videoDetail'),
  shuffle: $('#shuffle'),
  file: $('#fileInput'),
  thumbs: $('#thumbs'),
  picCount: $('#picCount'),
  libHelp: $('#libHelp'),
  clearAll: $('#clearAll'),
  veil: $('#dropVeil'),
  bar: $('#boxbar'),
  motion: $('#motionCanvas'),
  layoutList: $('#layoutList'),
  mPreview: $('#mPreview'),
  mDownload: $('#mDownload'),
};

// ---------- small helpers ----------

function icons() {
  if (window.lucide) window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' } });
}

let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => store.saveState(state), 150);
}
window.addEventListener('pagehide', () => store.saveState(state));

let toastTimer = 0;
function toast(msg, { error = false } = {}) {
  el.toast.textContent = msg;
  el.toast.classList.toggle('is-error', error);
  el.toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('is-on'), 2800);
}

function announce(msg) {
  el.live.textContent = '';
  requestAnimationFrame(() => (el.live.textContent = msg));
}

const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, '').slice(0, 16);

const used = () => state.media.filter((m) => m.used);
const F = () => FORMATS[state.format];

function boxes() {
  return {
    title: { kind: 'title', text: state.title.text, colour: state.title.colour },
    number: {
      kind: 'number',
      value: state.number.value.trim() || String(used().length),
      label: state.number.label,
      colour: state.number.colour,
    },
  };
}

function fmtDur(s) {
  s = Math.round(s || 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------- layout ----------

function layoutItems() {
  const items = used().map((m) => ({
    id: m.id,
    aspect: clamp(m.w / m.h, 0.45, 2.4),
    weight: 1,
    fit: 1,
  }));
  if (!items.length) return items;
  if (state.title.on) items.push({ id: 'title', aspect: 1.9, weight: 0.8, fit: 0.6 });
  if (state.number.on) items.push({ id: 'number', aspect: 1, weight: 0.6, fit: 0.5 });
  return items;
}

function relayout({ shuffle = false } = {}) {
  state.layout = makeLayout(layoutItems(), state.format, state.gap, state.preset, {
    avoid: shuffle && state.layout ? state.layout.sig : null,
    pickFrom: shuffle ? 6 : 1,
  });
}

function layoutIsValid() {
  const L = state.layout;
  if (!L || L.format !== state.format || !L.cols) return false;
  const want = layoutItems().map((i) => i.id).sort().join(',');
  const have = L.cells.map((c) => c.id).sort().join(',');
  return want === have;
}

function setCells(cells) {
  state.layout.cells = cells;
  state.layout.sig = signature(cells);
}

// Put a box into the grid, keeping the current arrangement when possible.
function addToGrid(id) {
  if (!state.layout || !used().length) {
    relayout();
    return;
  }
  const cells = insertCell(state.layout, id, F().w, F().h, state.gap);
  if (cells) setCells(cells);
  else relayout();
}

// Take a box out of the grid, letting neighbours fill the space.
function takeFromGrid(id) {
  if (!state.layout) return;
  if (!used().length) {
    state.layout = null;
    return;
  }
  const cells = removeCell(state.layout, id);
  if (cells) setCells(cells);
  else relayout();
}

// ---------- stage ----------

function fitStage() {
  const f = F();
  const narrow = window.innerWidth <= 860;
  const margin = narrow ? 12 : 28;
  const aw = el.stageArea.clientWidth - margin * 2;
  const ah = el.stageArea.clientHeight - margin * 2;
  scale = Math.max(0.05, Math.min(aw / f.w, ah / f.h));
  el.frame.style.width = `${Math.round(f.w * scale)}px`;
  el.frame.style.height = `${Math.round(f.h * scale)}px`;
  el.stage.style.width = `${f.w}px`;
  el.stage.style.height = `${f.h}px`;
  el.stage.style.transform = `scale(${scale})`;
  el.stage.style.setProperty('--inv', String(1 / scale));
}

function drawBg() {
  const f = F();
  const dpr = window.devicePixelRatio || 1;
  const c = el.bg;
  c.width = Math.max(1, Math.round(f.w * scale * dpr));
  c.height = Math.max(1, Math.round(f.h * scale * dpr));
  c.style.width = `${f.w}px`;
  c.style.height = `${f.h}px`;
  const ctx = c.getContext('2d');
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  drawBackground(ctx, f.w, f.h, state.bg);
}

function makeTile(id) {
  const t = document.createElement('div');
  t.className = 'tile';
  t.dataset.id = id;
  t.tabIndex = 0;
  t.setAttribute('role', 'button');
  const inner = document.createElement('div');
  inner.className = 'tile-in';
  const p = pics.get(id);
  if (isText(id)) {
    inner.append(document.createElement('canvas'));
    t.setAttribute('aria-label', id === 'title' ? 'Title box' : 'Number box');
  } else if (p && p.kind === 'video') {
    const v = document.createElement('video');
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.autoplay = state.motion.videos;
    v.preload = 'auto';
    v.poster = p.posterUrl || '';
    v.src = p.url;
    v.setAttribute('aria-hidden', 'true');
    inner.append(v);
    t.setAttribute('aria-label', 'Video box');
    if (state.motion.videos) v.play().catch(() => {});
  } else {
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    img.src = p?.url || '';
    inner.append(img);
    t.setAttribute('aria-label', 'Picture box');
  }
  const ring = document.createElement('span');
  ring.className = 'tile-ring';
  inner.append(ring);
  t.append(inner);
  for (const side of ['left', 'right', 'top', 'bottom']) {
    const h = document.createElement('span');
    h.className = 'handle';
    h.dataset.side = side;
    h.setAttribute('aria-hidden', 'true');
    t.append(h);
  }
  el.stage.append(t);
  tiles.set(id, t);
  return t;
}

function drawTextTile(t, id, r) {
  const c = t.querySelector('canvas');
  const dpr = window.devicePixelRatio || 1;
  const k = scale * dpr;
  c.width = Math.max(1, Math.round(r.w * k));
  c.height = Math.max(1, Math.round(r.h * k));
  c.style.width = `${r.w}px`;
  c.style.height = `${r.h}px`;
  const ctx = c.getContext('2d');
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, r.w, r.h);
  drawTextBox(ctx, boxes()[id], r.w, r.h, { placeholder: true });
}

function renderStage({ settle = false } = {}) {
  fitStage();
  drawBg();
  const L = state.layout;
  el.empty.hidden = !!L;
  el.foot.classList.toggle('is-hidden', !L);
  if (!L) {
    const has = state.media.length > 0;
    el.emptyTitle.textContent = has ? 'Nothing in the grid yet' : 'Drop your pictures here';
    el.emptyText.textContent = has
      ? 'Tap pictures in the Pictures tab to put them in the grid.'
      : 'Pictures or videos. They stay on this device.';
  }
  if (selected && (!L || !L.cells.some((c) => c.id === selected))) selected = null;

  const seen = new Set();
  if (L) {
    const m = metrics(L, F().w, F().h, state.gap);
    const b = boxes();
    const mins = minSpans(L, F().w, F().h, state.gap);
    L.cells.forEach((cell, i) => {
      seen.add(cell.id);
      let t = tiles.get(cell.id);
      const fresh = !t;
      if (!t) t = makeTile(cell.id);
      const r = cellRect(cell, m);
      if (fresh) t.style.transition = 'none';
      Object.assign(t.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
      t.querySelector('.tile-in').style.borderRadius = `${tileRadius(state.radius, r)}px`;
      if (isText(cell.id)) {
        t.querySelector('.tile-in').style.background = b[cell.id].colour;
        drawTextTile(t, cell.id, r);
      }
      const isSel = cell.id === selected;
      t.classList.toggle('is-selected', isSel);
      t.classList.toggle('is-picked', cell.id === swapFrom);
      if (isSel) {
        for (const h of t.querySelectorAll('.handle')) {
          const seg = edgeSegment(L, cell.id, h.dataset.side);
          let on = !!seg;
          if (seg) {
            const range = segmentRange(L, seg, mins);
            on = range.min < 0 || range.max > 0;
          }
          h.classList.toggle('is-on', on);
        }
      }
      if (fresh) {
        t.getBoundingClientRect();
        t.style.transition = '';
        if (!settle && !reduceMotion.matches) {
          t.style.setProperty('--i', 0);
          t.classList.add('settle');
          t.addEventListener('animationend', () => t.classList.remove('settle'), { once: true });
        }
      }
      if (settle && !reduceMotion.matches) {
        t.style.setProperty('--i', String(i));
        t.classList.remove('settle');
        void t.offsetWidth;
        t.classList.add('settle');
        t.addEventListener('animationend', () => t.classList.remove('settle'), { once: true });
      }
    });
  }
  for (const [id, t] of tiles) {
    if (!seen.has(id)) {
      t.remove();
      tiles.delete(id);
    }
  }
  updateBar();
}

// Redraw only the words in the text boxes (typing, colour changes).
function renderText() {
  const L = state.layout;
  if (!L) return;
  const m = metrics(L, F().w, F().h, state.gap);
  const b = boxes();
  for (const cell of L.cells) {
    if (!isText(cell.id)) continue;
    const t = tiles.get(cell.id);
    if (!t) continue;
    t.querySelector('.tile-in').style.background = b[cell.id].colour;
    drawTextTile(t, cell.id, cellRect(cell, m));
  }
  drawLayoutCards();
}

let noAnimTimer = 0;
function instant() {
  el.stage.classList.add('no-anim');
  el.bar.classList.add('no-anim');
  clearTimeout(noAnimTimer);
  noAnimTimer = setTimeout(() => {
    el.stage.classList.remove('no-anim');
    el.bar.classList.remove('no-anim');
  }, 120);
}

// Everything that changes the grid goes through here.
function commit({ settle = false, layouts = true } = {}) {
  save();
  renderStage({ settle });
  if (layouts) refreshLayouts();
}

// ---------- the box toolbar ----------

function frameOffset() {
  const a = el.stageArea.getBoundingClientRect();
  const f = el.frame.getBoundingClientRect();
  return { x: f.left - a.left, y: f.top - a.top, aw: a.width, ah: a.height };
}

function updateBar() {
  const L = state.layout;
  if (!selected || !L || playing) {
    el.bar.hidden = true;
    return;
  }
  const cell = L.cells.find((c) => c.id === selected);
  if (!cell) {
    el.bar.hidden = true;
    return;
  }
  const wasHidden = el.bar.hidden;
  el.bar.hidden = false;
  const mins = minSpans(L, F().w, F().h, state.gap);
  const can = (axis, dir) => !!nudge(L, selected, axis, dir, mins);
  el.bar.querySelector('[data-op="w-"]').disabled = !can('x', -1);
  el.bar.querySelector('[data-op="w+"]').disabled = !can('x', 1);
  el.bar.querySelector('[data-op="h-"]').disabled = !can('y', -1);
  el.bar.querySelector('[data-op="h+"]').disabled = !can('y', 1);
  el.bar.querySelector('[data-op="words"]').hidden = !isText(selected);
  el.bar.querySelector('[data-op="swap"]').classList.toggle('is-on', swapFrom === selected);
  el.bar.querySelector('[data-op="remove"]').setAttribute('aria-label', isText(selected) ? 'Hide this box' : 'Remove from grid');

  const m = metrics(L, F().w, F().h, state.gap);
  const r = cellRect(cell, m);
  const o = frameOffset();
  const bw = el.bar.offsetWidth;
  const bh = el.bar.offsetHeight;
  const x = clamp(o.x + (r.x + r.w / 2) * scale - bw / 2, 8, o.aw - bw - 8);
  let y = o.y + r.y * scale - bh - 12;
  if (y < 8) y = o.y + (r.y + r.h) * scale + 12;
  if (y > o.ah - bh - 8) y = o.y + r.y * scale + 12;
  if (wasHidden) el.bar.classList.add('no-anim');
  el.bar.style.left = `${x}px`;
  el.bar.style.top = `${y}px`;
  if (wasHidden) requestAnimationFrame(() => el.bar.classList.remove('no-anim'));
}

function select(id) {
  selected = id;
  if (swapFrom && swapFrom !== id) swapFrom = null;
  renderStage();
  if (id) announce(`${tiles.get(id)?.getAttribute('aria-label') || 'Box'} selected. Drag its edges to resize.`);
}

el.bar.addEventListener('click', (e) => {
  const b = e.target.closest('[data-op]');
  if (!b || !selected) return;
  const op = b.dataset.op;
  const L = state.layout;
  const mins = minSpans(L, F().w, F().h, state.gap);
  if (op === 'w-' || op === 'w+' || op === 'h-' || op === 'h+') {
    const cells = nudge(L, selected, op[0] === 'w' ? 'x' : 'y', op[1] === '+' ? 1 : -1, mins);
    if (cells) {
      setCells(cells);
      commit({ layouts: false });
    }
  } else if (op === 'swap') {
    swapFrom = swapFrom === selected ? null : selected;
    renderStage();
    if (swapFrom) announce('Now pick the box to swap with');
    el.hint.textContent = swapFrom ? 'Now click the box to swap with. Esc cancels.' : defaultHint;
  } else if (op === 'remove') {
    removeBox(selected);
  } else if (op === 'words') {
    selectTab('words');
    (selected === 'title' ? $('#titleText') : $('#numValue')).focus();
  }
});

function removeBox(id) {
  if (isText(id)) {
    state[id].on = false;
    syncWords();
    takeFromGrid(id);
    toast(id === 'title' ? 'Title box hidden. Turn it back on in Words.' : 'Number box hidden. Turn it back on in Words.');
  } else {
    const m = state.media.find((x) => x.id === id);
    if (m) m.used = false;
    takeFromGrid(id);
    toast("Taken out of the grid. It's still in your pictures.");
    renderThumbs();
    syncWords();
  }
  selected = null;
  swapFrom = null;
  commit();
}

const defaultHint = el.hint.textContent;

// ---------- pointer: select, swap, resize ----------

let drag = null;
let resize = null;

function stagePoint(e) {
  const r = el.frame.getBoundingClientRect();
  return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
}

function hitTile(p, exceptId) {
  const L = state.layout;
  if (!L) return null;
  const m = metrics(L, F().w, F().h, state.gap);
  for (const cell of L.cells) {
    if (cell.id === exceptId) continue;
    const r = cellRect(cell, m);
    const slack = state.gap / 2;
    if (p.x >= r.x - slack && p.x <= r.x + r.w + slack && p.y >= r.y - slack && p.y <= r.y + r.h + slack) return cell.id;
  }
  return null;
}

function setTarget(id) {
  if (drag.target === id) return;
  if (drag.target) tiles.get(drag.target)?.classList.remove('is-target');
  drag.target = id;
  if (id) tiles.get(id)?.classList.add('is-target');
}

el.stageArea.addEventListener('pointerdown', (e) => {
  if (playing) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const handle = e.target.closest('.handle');
  const t = e.target.closest('.tile');
  if (handle && t) {
    e.preventDefault();
    startResize(e, t.dataset.id, handle);
    return;
  }
  if (t) {
    e.preventDefault();
    drag = { id: t.dataset.id, el: t, x: e.clientX, y: e.clientY, active: false, target: null, pointerId: e.pointerId };
    t.setPointerCapture(e.pointerId);
    return;
  }
  if (!e.target.closest('.boxbar') && !e.target.closest('.empty-card')) {
    if (selected || swapFrom) {
      swapFrom = null;
      el.hint.textContent = defaultHint;
      select(null);
    }
  }
});

el.stageArea.addEventListener('pointermove', (e) => {
  if (resize && e.pointerId === resize.pointerId) {
    moveResize(e);
    return;
  }
  if (!drag || e.pointerId !== drag.pointerId) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.active) {
    if (Math.hypot(dx, dy) < 6) return;
    drag.active = true;
    drag.el.classList.add('is-lifted');
    el.bar.hidden = true;
    if (navigator.vibrate && e.pointerType === 'touch') navigator.vibrate(8);
  }
  drag.el.style.transform = `translate(${dx / scale}px, ${dy / scale}px)`;
  setTarget(hitTile(stagePoint(e), drag.id));
});

function endPointer(e, cancelled) {
  if (resize && (!e || e.pointerId === resize.pointerId)) {
    endResize();
    return;
  }
  if (!drag || (e && e.pointerId !== drag.pointerId)) return;
  const d = drag;
  drag = null;
  if (!d.active) {
    if (cancelled) return;
    if (swapFrom && swapFrom !== d.id) {
      const a = swapFrom;
      swapFrom = null;
      el.hint.textContent = defaultHint;
      swap(a, d.id);
      announce('Swapped');
      return;
    }
    select(d.id);
    return;
  }
  const target = cancelled ? null : d.target;
  if (d.target) tiles.get(d.target)?.classList.remove('is-target');
  d.el.classList.remove('is-lifted');
  d.el.style.transform = '';
  if (target) {
    swap(d.id, target);
    announce('Swapped');
  } else updateBar();
}
el.stageArea.addEventListener('pointerup', (e) => endPointer(e, false));
el.stageArea.addEventListener('pointercancel', (e) => endPointer(e, true));
el.stageArea.addEventListener('lostpointercapture', (e) => endPointer(e, true));

function swap(a, b) {
  const L = state.layout;
  const ca = L.cells.find((c) => c.id === a);
  const cb = L.cells.find((c) => c.id === b);
  if (!ca || !cb) return;
  ca.id = b;
  cb.id = a;
  L.sig = signature(L.cells);
  if (selected === a) selected = b;
  else if (selected === b) selected = a;
  commit({ layouts: false });
}

function startResize(e, id, handle) {
  const L = state.layout;
  const seg = edgeSegment(L, id, handle.dataset.side);
  if (!seg) return;
  const mins = minSpans(L, F().w, F().h, state.gap);
  resize = {
    pointerId: e.pointerId,
    seg,
    range: segmentRange(L, seg, mins),
    base: L.cells.map((c) => ({ ...c })),
    d: 0,
    handle,
  };
  handle.classList.add('is-active');
  handle.setPointerCapture(e.pointerId);
  el.stage.classList.add('is-resizing');
  el.bar.hidden = true;
}

function moveResize(e) {
  const L = state.layout;
  const m = metrics(L, F().w, F().h, state.gap);
  const p = stagePoint(e);
  const horizontal = resize.seg.axis === 'x';
  const pos = horizontal ? p.x : p.y;
  const unit = horizontal ? m.cw + m.gap : m.ch + m.gap;
  const k = Math.round((pos - m.pad + m.gap / 2) / unit);
  const d = clamp(k - resize.seg.line, resize.range.min, resize.range.max);
  if (d === resize.d) return;
  resize.d = d;
  state.layout.cells = moveSegment(resize.base, resize.seg, d);
  renderStage();
  el.bar.hidden = true;
}

function endResize() {
  const r = resize;
  resize = null;
  r.handle.classList.remove('is-active');
  el.stage.classList.remove('is-resizing');
  setCells(state.layout.cells);
  commit({ layouts: false });
}

// Keyboard on boxes: Enter selects; with Swap on, Enter on another box swaps.
el.stage.addEventListener('keydown', (e) => {
  const t = e.target.closest('.tile');
  if (!t) return;
  const id = t.dataset.id;
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  if (swapFrom && swapFrom !== id) {
    const a = swapFrom;
    swapFrom = null;
    el.hint.textContent = defaultHint;
    swap(a, id);
    announce('Swapped');
    requestAnimationFrame(() => tiles.get(a)?.focus());
    return;
  }
  select(selected === id ? null : id);
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (playing) {
    playing.stop(true);
    return;
  }
  if (!el.dlMenu.hidden) {
    closeMenu(true);
    return;
  }
  if (swapFrom || selected) {
    swapFrom = null;
    el.hint.textContent = defaultHint;
    const back = selected;
    select(null);
    tiles.get(back)?.focus();
  }
});

// ---------- media in ----------

function loadImg(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

async function prepareImage(file) {
  let source;
  let w;
  let h;
  try {
    source = await createImageBitmap(file);
    w = source.width;
    h = source.height;
  } catch {
    const url = URL.createObjectURL(file);
    try {
      source = await loadImg(url);
    } finally {
      URL.revokeObjectURL(url);
    }
    w = source.naturalWidth;
    h = source.naturalHeight;
  }
  if (!w || !h) throw new Error('empty image');
  const MAX = 3200;
  const k = Math.min(1, MAX / Math.max(w, h));
  const keep = k === 1 && /^image\/(jpeg|png|webp)$/.test(file.type);
  let blob = file;
  if (!keep) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(source, 0, 0, c.width, c.height);
    const type = /png|gif/.test(file.type) ? 'image/png' : 'image/jpeg';
    blob = await new Promise((res) => c.toBlob(res, type, 0.92));
    w = c.width;
    h = c.height;
  }
  if (source.close) source.close();
  return { id: uid(), kind: 'image', blob, w, h };
}

const MAX_VIDEO_MB = 300;

function prepareVideo(file) {
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
    return Promise.reject(new Error('too big'));
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    const fail = () => {
      URL.revokeObjectURL(url);
      reject(new Error('unreadable video'));
    };
    v.onerror = fail;
    v.onloadedmetadata = () => {
      if (!v.videoWidth) return fail();
      v.currentTime = Math.min(0.5, (v.duration || 1) * 0.25);
    };
    v.onseeked = () => {
      const k = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(v.videoWidth * k);
      c.height = Math.round(v.videoHeight * k);
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      c.toBlob((poster) => {
        URL.revokeObjectURL(url);
        resolve({ id: uid(), kind: 'video', blob: file, poster, w: v.videoWidth, h: v.videoHeight, dur: v.duration || 0 });
      }, 'image/jpeg', 0.85);
    };
    v.src = url;
  });
}

async function register(rec) {
  const url = URL.createObjectURL(rec.blob);
  if (rec.kind === 'video') {
    const posterUrl = rec.poster ? URL.createObjectURL(rec.poster) : '';
    const poster = posterUrl ? await loadImg(posterUrl) : null;
    pics.set(rec.id, { kind: 'video', url, posterUrl, poster, el: poster });
  } else {
    const img = await loadImg(url);
    pics.set(rec.id, { kind: 'image', url, el: img });
  }
}

function isMediaFile(f) {
  return f.type.startsWith('image/') || f.type.startsWith('video/') || /\.(heic|heif|avif|jpe?g|png|webp|gif|mp4|mov|webm|m4v)$/i.test(f.name || '');
}

async function addFiles(files, { settle = false } = {}) {
  const list = [...files].filter(isMediaFile);
  if (!list.length) {
    toast("That file isn't a picture or video. Try JPG, PNG, WebP, MP4 or MOV.", { error: true });
    return;
  }
  if (list.length > 2) toast(`Adding ${list.length} files…`);
  let failed = 0;
  let tooBig = 0;
  const added = [];
  for (const f of list) {
    try {
      const isVideo = f.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(f.name || '');
      const rec = await (isVideo ? prepareVideo(f) : prepareImage(f));
      await register(rec);
      try {
        await store.putImage(rec);
      } catch {
        /* storage blocked or full: keep going in memory */
      }
      added.push({ id: rec.id, kind: rec.kind, w: rec.w, h: rec.h, dur: rec.dur, used: true });
    } catch (err) {
      if (err && err.message === 'too big') tooBig++;
      else failed++;
    }
  }
  if (added.length) {
    const hadLayout = !!state.layout;
    state.media.push(...added);
    if (hadLayout && added.length <= 2 && !settle) added.forEach((m) => addToGrid(m.id));
    else relayout();
    commit({ settle });
    renderThumbs();
    syncWords();
    toast(added.length === 1 ? 'Added to the grid' : `${added.length} added to the grid`);
  }
  if (tooBig) toast(`Videos over ${MAX_VIDEO_MB} MB are too big. Trim it and try again.`, { error: true });
  else if (failed) {
    toast(failed === 1 ? "One file couldn't be read. Try JPG, PNG, WebP, MP4 or MOV." : `${failed} files couldn't be read. Try JPG, PNG, WebP, MP4 or MOV.`, { error: true });
  }
}

async function addSamples() {
  const set = await makeSamples();
  const files = set.map((s, i) => new File([s.blob], `sample-${i + 1}.jpg`, { type: 'image/jpeg' }));
  if (!state.title.text.trim()) {
    state.title.text = 'Brand refresh, 2026';
    syncWords();
  }
  await addFiles(files, { settle: true });
}

function forget(id) {
  const p = pics.get(id);
  if (p) {
    URL.revokeObjectURL(p.url);
    if (p.posterUrl) URL.revokeObjectURL(p.posterUrl);
  }
  pics.delete(id);
  store.deleteImage(id).catch(() => {});
}

function deleteMedia(id) {
  const m = state.media.find((x) => x.id === id);
  state.media = state.media.filter((x) => x.id !== id);
  forget(id);
  if (m && m.used) takeFromGrid(id);
  if (selected === id) selected = null;
  commit();
  renderThumbs();
  syncWords();
}

function removeAll() {
  for (const m of state.media) forget(m.id);
  state.media = [];
  state.layout = null;
  selected = null;
  store.clearImages().catch(() => {});
  commit();
  renderThumbs();
  syncWords();
  toast('Library cleared');
}

function toggleUse(id) {
  const m = state.media.find((x) => x.id === id);
  if (!m) return;
  m.used = !m.used;
  if (m.used) addToGrid(id);
  else takeFromGrid(id);
  if (selected === id) selected = null;
  commit();
  renderThumbs();
  syncWords();
  announce(m.used ? 'Put in the grid' : 'Taken out of the grid');
}

// ---------- shuffle ----------

function shuffle() {
  if (!state.layout) return;
  relayout({ shuffle: true });
  selected = null;
  commit({ layouts: false });
  announce('Shuffled');
}

// ---------- layouts panel ----------

const previews = new Map(); // preset id -> layout

function refreshLayouts() {
  const items = layoutItems();
  previews.clear();
  if (items.length) {
    PRESETS.forEach((p, i) => {
      previews.set(p.id, makeLayout(items, state.format, state.gap, p.id, { seed: 9001 + i * 7919 }));
    });
  }
  drawLayoutCards();
}

function buildLayoutCards() {
  for (const p of PRESETS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'layout-card';
    b.setAttribute('role', 'radio');
    b.dataset.preset = p.id;
    const c = document.createElement('canvas');
    const s = document.createElement('span');
    s.textContent = p.name;
    b.append(c, s);
    b.addEventListener('click', () => applyPreset(p.id));
    el.layoutList.append(b);
  }
}

function previewSources() {
  const map = new Map();
  for (const [id, p] of pics) if (p.el) map.set(id, p.el);
  return map;
}

function drawLayoutCards() {
  const sources = previewSources();
  const b = boxes();
  const f = F();
  for (const card of el.layoutList.children) {
    const id = card.dataset.preset;
    card.setAttribute('aria-checked', String(state.preset === id));
    const L = previews.get(id);
    card.disabled = !L;
    const c = card.querySelector('canvas');
    const dpr = window.devicePixelRatio || 1;
    const cw = c.clientWidth || 160;
    const ch = c.clientHeight || 92;
    c.width = Math.round(cw * dpr);
    c.height = Math.round(ch * dpr);
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    const k = Math.min((cw - 8) / f.w, (ch - 8) / f.h) * dpr;
    const ox = (c.width - f.w * k) / 2;
    const oy = (c.height - f.h * k) / 2;
    g.setTransform(k, 0, 0, k, ox, oy);
    drawBackground(g, f.w, f.h, state.bg);
    if (L) {
      const mini = { ...state, layout: L, gap: Math.max(state.gap, 30), radius: Math.max(state.radius, 24) };
      drawBoxes(g, staticList(mini), sources, b, mini.radius);
    }
  }
}

function applyPreset(id) {
  const L = previews.get(id);
  if (!L) return;
  state.preset = id;
  state.layout = structuredClone(L);
  selected = null;
  commit({ layouts: false });
  drawLayoutCards();
  announce(`${PRESETS.find((p) => p.id === id).name} layout`);
}

// ---------- downloads ----------

function exportSources() {
  const map = new Map();
  for (const [id, p] of pics) {
    if (p.kind === 'video') {
      const v = tiles.get(id)?.querySelector('video');
      map.set(id, v && v.readyState >= 2 ? v : p.poster);
    } else map.set(id, p.el);
  }
  return map;
}

let busy = false;

function setBusy(on, text = 'Making') {
  el.busyText.textContent = text;
  el.download.classList.toggle('is-busy', on);
}

function done() {
  el.download.classList.add('is-done');
  setTimeout(() => el.download.classList.remove('is-done'), 1600);
}

async function fontsReady() {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('400 40px Sora'), document.fonts.load('600 40px Sora')]),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {
    /* fonts are a nicety */
  }
}

async function downloadPNG() {
  if (!state.layout) {
    toast('Put a picture in the grid first', { error: true });
    return;
  }
  if (busy) return;
  busy = true;
  el.download.classList.remove('is-done');
  const spin = setTimeout(() => setBusy(true), 300);
  try {
    await fontsReady();
    const blob = await exportBlob(state, exportSources(), boxes(), EXPORT_SCALE);
    const f = F();
    const name = `bento-${state.format.replace(':', 'x')}-${f.w * EXPORT_SCALE}x${f.h * EXPORT_SCALE}.png`;
    const saved = await saveBlob(blob, name, 'image/png');
    clearTimeout(spin);
    setBusy(false);
    if (saved) {
      done();
      announce('Picture saved');
    }
  } catch {
    clearTimeout(spin);
    setBusy(false);
    toast("Couldn't make the picture. Try again.", { error: true });
  } finally {
    busy = false;
  }
}

async function saveBlob(blob, name, type) {
  const file = new File([blob], name, { type });
  if (coarse.matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (err) {
      if (err && err.name === 'AbortError') return false;
      /* share not allowed here: fall back to a normal download */
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

// ---------- motion: preview and recording ----------

function motionLayouts() {
  const list = [state.layout];
  if (state.motion.shuffle) {
    const items = layoutItems();
    let avoid = state.layout.sig;
    for (let i = 0; i < 2; i++) {
      const L = makeLayout(items, state.format, state.gap, state.preset, { avoid, pickFrom: 6 });
      if (L) {
        list.push(L);
        avoid = L.sig;
      }
    }
  }
  return list;
}

function placeMotionCanvas() {
  const o = frameOffset();
  const c = el.motion;
  c.style.left = `${o.x}px`;
  c.style.top = `${o.y}px`;
  c.style.width = el.frame.style.width;
  c.style.height = el.frame.style.height;
}

function restartVideos(playIt) {
  for (const m of used()) {
    if (m.kind !== 'video') continue;
    const v = tiles.get(m.id)?.querySelector('video');
    if (!v) continue;
    try {
      v.currentTime = 0;
    } catch {
      /* not seekable yet */
    }
    if (playIt) v.play().catch(() => {});
    else v.pause();
  }
}

// Plays the motion on the stage. With record: true, also records it.
function runMotion({ record = false } = {}) {
  return new Promise((resolve) => {
    const f = F();
    const T = state.motion.length;
    const frameAt = planMotion(state, motionLayouts());
    const sources = exportSources();
    const b = boxes();
    const c = el.motion;
    c.width = f.w;
    c.height = f.h;
    placeMotionCanvas();
    c.hidden = false;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    selected = null;
    swapFrom = null;
    renderStage();
    restartVideos(state.motion.videos);

    const draw = (t) => {
      drawBackground(ctx, f.w, f.h, state.bg);
      drawBoxes(ctx, frameAt(t), sources, b, state.radius);
    };

    let rec = null;
    const chunks = [];
    const type = record ? pickVideoType() : null;
    if (record) {
      const stream = c.captureStream(30);
      rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 10_000_000 });
      rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
    }

    let raf = 0;
    let stopped = false;
    const finish = (cancelled) => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      const end = () => {
        c.hidden = true;
        playing = null;
        restartVideos(state.motion.videos);
        el.mPreview.querySelector('span').textContent = 'Play preview';
        updateBar();
        resolve(cancelled ? null : rec ? new Blob(chunks, { type: type.split(';')[0] }) : true);
      };
      if (rec && rec.state !== 'inactive') {
        rec.onstop = end;
        rec.stop();
      } else end();
    };
    playing = { stop: (cancelled) => finish(cancelled), record };
    el.bar.hidden = true;
    el.mPreview.querySelector('span').textContent = 'Stop';

    draw(0);
    if (rec) rec.start(500);
    const t0 = performance.now();
    const loop = (now) => {
      const t = (now - t0) / 1000;
      draw(Math.min(t, T));
      if (record) setBusy(true, `Recording ${Math.min(99, Math.floor((t / T) * 100))}%`);
      if (t >= T) finish(false);
      else raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  });
}

async function downloadVideo() {
  if (playing && playing.record) {
    playing.stop(true);
    return;
  }
  if (!state.layout) {
    toast('Put a picture in the grid first', { error: true });
    return;
  }
  if (busy || playing) return;
  const type = pickVideoType();
  if (!type || !HTMLCanvasElement.prototype.captureStream) {
    toast("This browser can't record video. Try Chrome, Edge or Safari.", { error: true });
    return;
  }
  busy = true;
  el.download.classList.remove('is-done');
  el.download.setAttribute('aria-label', 'Stop recording');
  setBusy(true, 'Recording 0%');
  try {
    await fontsReady();
    const blob = await runMotion({ record: true });
    setBusy(false);
    if (blob) {
      const f = F();
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      const name = `bento-${state.format.replace(':', 'x')}-${f.w}x${f.h}.${ext}`;
      const saved = await saveBlob(blob, name, blob.type);
      if (saved) {
        done();
        announce('Video saved');
        if (ext === 'webm') toast('Saved as WebM. Chrome on this device records WebM; Safari records MP4.');
      }
    } else toast('Recording stopped');
  } catch {
    setBusy(false);
    toast("Couldn't record the video. Try again.", { error: true });
  } finally {
    busy = false;
    el.download.removeAttribute('aria-label');
  }
}

el.mPreview.addEventListener('click', async () => {
  if (playing) {
    playing.stop(true);
    return;
  }
  if (!state.layout || busy) {
    if (!state.layout) toast('Put a picture in the grid first', { error: true });
    return;
  }
  await fontsReady();
  runMotion();
});
el.mDownload.addEventListener('click', downloadVideo);

// ---------- download menu ----------

function syncDownload() {
  const f = F();
  const video = state.dlKind === 'video';
  el.dlKind.textContent = video ? 'video' : 'PNG';
  el.pngDetail.textContent = `${f.w * EXPORT_SCALE} × ${f.h * EXPORT_SCALE}`;
  el.videoDetail.textContent = `${f.w} × ${f.h}, ${state.motion.length} s`;
  for (const b of el.dlMenu.querySelectorAll('[data-kind]')) b.setAttribute('aria-checked', String(b.dataset.kind === state.dlKind));
}

function openMenu() {
  el.dlMenu.hidden = false;
  el.dlMenuBtn.setAttribute('aria-expanded', 'true');
  (el.dlMenu.querySelector('[aria-checked="true"]') || el.dlMenu.querySelector('button')).focus();
}
function closeMenu(focusBtn = false) {
  el.dlMenu.hidden = true;
  el.dlMenuBtn.setAttribute('aria-expanded', 'false');
  if (focusBtn) el.dlMenuBtn.focus();
}
el.dlMenuBtn.addEventListener('click', () => (el.dlMenu.hidden ? openMenu() : closeMenu()));
el.dlMenu.addEventListener('click', (e) => {
  const b = e.target.closest('[data-kind]');
  if (!b) return;
  state.dlKind = b.dataset.kind;
  syncDownload();
  save();
  closeMenu(true);
});
el.dlMenu.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault();
  const items = [...el.dlMenu.querySelectorAll('button')];
  const i = items.indexOf(document.activeElement);
  items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
});
document.addEventListener('pointerdown', (e) => {
  if (!el.dlMenu.hidden && !e.target.closest('.split')) closeMenu();
});

el.download.addEventListener('click', () => {
  if (state.dlKind === 'video' || (playing && playing.record)) downloadVideo();
  else downloadPNG();
});

// ---------- segmented controls ----------

function moveThumb(seg, animate = true) {
  const thumb = seg.querySelector('.seg-thumb');
  const on = seg.querySelector('[aria-checked="true"], [aria-selected="true"]');
  if (!thumb || !on) return;
  if (!animate) seg.classList.add('no-anim');
  thumb.style.width = `${on.offsetWidth}px`;
  thumb.style.transform = `translateX(${on.offsetLeft}px)`;
  if (!animate) requestAnimationFrame(() => seg.classList.remove('no-anim'));
}

function setRadio(group, value, attr = 'aria-checked') {
  for (const b of group.querySelectorAll('[data-value]')) b.setAttribute(attr, String(b.dataset.value === value));
}

const sizes = $('#sizes');
sizes.addEventListener('click', (e) => {
  const b = e.target.closest('[data-value]');
  if (!b || b.dataset.value === state.format || playing) return;
  state.format = b.dataset.value;
  setRadio(sizes, state.format);
  moveThumb(sizes);
  selected = null;
  if (used().length) relayout();
  commit();
  syncSizeNote();
  syncDownload();
});
sizes.addEventListener('keydown', (e) => arrowNav(e, sizes, 'aria-checked'));

const tabs = $('#tabs');
function selectTab(value, focus = false) {
  setRadio(tabs, value, 'aria-selected');
  for (const b of tabs.querySelectorAll('[role="tab"]')) {
    b.tabIndex = b.dataset.value === value ? 0 : -1;
    $(`#${b.getAttribute('aria-controls')}`).hidden = b.dataset.value !== value;
    if (focus && b.dataset.value === value) b.focus();
  }
  moveThumb(tabs);
}
tabs.addEventListener('click', (e) => {
  const b = e.target.closest('[data-value]');
  if (b) selectTab(b.dataset.value);
});
tabs.addEventListener('keydown', (e) => arrowNav(e, tabs, 'aria-selected'));

function arrowNav(e, group, attr) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const items = [...group.querySelectorAll('[data-value]')];
  const i = items.findIndex((b) => b.getAttribute(attr) === 'true');
  const next = items[(i + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length];
  e.preventDefault();
  next.click();
  next.focus();
}

// ---------- pictures tab (library) ----------

function renderThumbs() {
  const n = state.media.length;
  const u = used().length;
  el.picCount.textContent = n === 0 ? 'None yet' : `${u} of ${n} in the grid`;
  el.libHelp.hidden = n === 0;
  el.clearAll.hidden = n === 0;
  const keep = new Set(state.media.map((m) => m.id));
  for (const node of [...el.thumbs.children]) {
    if (node.dataset.id && !keep.has(node.dataset.id)) node.remove();
  }
  let add = el.thumbs.querySelector('.thumb-add');
  if (!add) {
    add = document.createElement('button');
    add.type = 'button';
    add.className = 'thumb-add';
    add.dataset.action = 'add';
    add.innerHTML = '<i data-lucide="plus"></i><span>Add</span>';
  }
  state.media.forEach((m, i) => {
    let node = el.thumbs.querySelector(`[data-id="${m.id}"]`);
    const p = pics.get(m.id);
    const name = `${m.kind === 'video' ? 'Video' : 'Picture'} ${i + 1}`;
    if (!node) {
      node = document.createElement('div');
      node.className = 'thumb';
      node.dataset.id = m.id;
      node.style.animationDelay = `${Math.min(i, 8) * 30}ms`;
      const img = document.createElement('img');
      img.alt = '';
      img.src = (m.kind === 'video' ? p?.posterUrl : p?.url) || '';
      const hit = document.createElement('button');
      hit.type = 'button';
      hit.className = 'thumb-hit';
      hit.addEventListener('click', () => toggleUse(m.id));
      const badge = document.createElement('span');
      badge.className = 'thumb-use';
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = '<i data-lucide="check"></i>';
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'thumb-x';
      x.innerHTML = '<i data-lucide="x"></i>';
      x.addEventListener('click', () => deleteMedia(m.id));
      node.append(img, hit, badge);
      if (m.kind === 'video') {
        const vb = document.createElement('span');
        vb.className = 'thumb-vid';
        vb.innerHTML = `<i data-lucide="play"></i><span class="mono">${fmtDur(m.dur)}</span>`;
        node.append(vb);
      }
      node.append(x);
    }
    node.classList.toggle('is-out', !m.used);
    const hit = node.querySelector('.thumb-hit');
    hit.setAttribute('aria-pressed', String(m.used));
    hit.setAttribute('aria-label', `${name}, ${m.used ? 'in the grid' : 'not in the grid'}`);
    node.querySelector('.thumb-x').setAttribute('aria-label', `Delete ${name.toLowerCase()} from your library`);
    el.thumbs.append(node);
  });
  el.thumbs.append(add);
  icons();
}

let clearArmed = 0;
el.clearAll.addEventListener('click', () => {
  const label = el.clearAll.querySelector('span');
  if (!clearArmed) {
    el.clearAll.classList.add('confirm');
    label.textContent = `Delete all ${state.media.length}?`;
    clearArmed = setTimeout(() => {
      clearArmed = 0;
      el.clearAll.classList.remove('confirm');
      label.textContent = 'Remove all';
    }, 3000);
    return;
  }
  clearTimeout(clearArmed);
  clearArmed = 0;
  el.clearAll.classList.remove('confirm');
  label.textContent = 'Remove all';
  removeAll();
});

// ---------- words tab ----------

const W = {
  titleOn: $('#titleOn'),
  titleState: $('#titleState'),
  titleFields: $('#titleFields'),
  titleText: $('#titleText'),
  titleCount: $('#titleCount'),
  titleColours: $('#titleColours'),
  numOn: $('#numOn'),
  numState: $('#numState'),
  numFields: $('#numFields'),
  numValue: $('#numValue'),
  numLabel: $('#numLabel'),
  numColours: $('#numColours'),
};

function swatchSet(container, colours, get, set, label) {
  container.innerHTML = '';
  for (const c of colours) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.setAttribute('role', 'radio');
    b.dataset.value = c;
    b.style.backgroundColor = c;
    b.setAttribute('aria-label', `${label} ${c}`);
    b.addEventListener('click', () => set(c));
    container.append(b);
  }
  const custom = document.createElement('label');
  custom.className = 'swatch swatch-custom';
  custom.setAttribute('role', 'radio');
  custom.dataset.value = 'custom';
  custom.title = 'Pick any colour';
  const input = document.createElement('input');
  input.type = 'color';
  input.setAttribute('aria-label', `${label}: pick any colour`);
  input.addEventListener('input', () => set(input.value.toUpperCase()));
  custom.append(input);
  custom.insertAdjacentHTML('afterbegin', '<i data-lucide="plus"></i>');
  container.append(custom);
  const sync = () => {
    const v = get().toUpperCase();
    let matched = false;
    for (const b of container.children) {
      const on = b.dataset.value.toUpperCase() === v;
      if (on) matched = true;
      if (b.dataset.value !== 'custom') b.setAttribute('aria-checked', String(on));
    }
    custom.setAttribute('aria-checked', String(!matched));
    if (!matched) {
      custom.style.backgroundColor = v;
      custom.style.backgroundImage = 'none';
      input.value = v.length === 7 ? v.toLowerCase() : '#000000';
    } else {
      custom.style.backgroundColor = '';
      custom.style.backgroundImage = '';
    }
  };
  sync();
  return sync;
}

const syncTitleColour = swatchSet(W.titleColours, BOX_COLOURS, () => state.title.colour, (c) => {
  state.title.colour = c;
  syncTitleColour();
  renderText();
  save();
}, 'Title box colour');

const syncNumColour = swatchSet(W.numColours, BOX_COLOURS, () => state.number.colour, (c) => {
  state.number.colour = c;
  syncNumColour();
  renderText();
  save();
}, 'Number box colour');

function syncWords() {
  W.titleOn.setAttribute('aria-checked', String(state.title.on));
  W.titleState.textContent = state.title.on ? 'On' : 'Off';
  W.titleFields.classList.toggle('is-off', !state.title.on);
  if (document.activeElement !== W.titleText) W.titleText.value = state.title.text;
  W.titleCount.textContent = `${state.title.text.length}/60`;
  W.numOn.setAttribute('aria-checked', String(state.number.on));
  W.numState.textContent = state.number.on ? 'On' : 'Off';
  W.numFields.classList.toggle('is-off', !state.number.on);
  if (document.activeElement !== W.numValue) W.numValue.value = state.number.value;
  W.numValue.placeholder = String(used().length);
  if (document.activeElement !== W.numLabel) W.numLabel.value = state.number.label;
  syncTitleColour();
  syncNumColour();
}

function setBox(key, on) {
  if (state[key].on === on) return;
  state[key].on = on;
  syncWords();
  if (used().length) {
    if (on) addToGrid(key);
    else takeFromGrid(key);
  }
  if (!on && selected === key) selected = null;
  commit();
}
W.titleOn.addEventListener('click', () => setBox('title', !state.title.on));
W.numOn.addEventListener('click', () => setBox('number', !state.number.on));

W.titleText.addEventListener('input', () => {
  state.title.text = W.titleText.value;
  W.titleCount.textContent = `${state.title.text.length}/60`;
  setBox('title', true);
  renderText();
  save();
});
W.numValue.addEventListener('input', () => {
  state.number.value = W.numValue.value;
  setBox('number', true);
  renderText();
  save();
});
W.numLabel.addEventListener('input', () => {
  state.number.label = W.numLabel.value;
  setBox('number', true);
  renderText();
  save();
});

// ---------- style tab ----------

const S = {
  gap: $('#gap'),
  gapOut: $('#gapOut'),
  radius: $('#radius'),
  radiusOut: $('#radiusOut'),
  kind: $('#bgKind'),
  colours: $('#bgColours'),
  grads: $('#bgGradients'),
  sizeBig: $('#sizeBig'),
  sizeName: $('#sizeName'),
};

function syncRange(input, out) {
  const p = (input.value - input.min) / (input.max - input.min);
  input.style.setProperty('--p', String(p));
  out.textContent = input.value;
}

let cardTimer = 0;
function redrawCardsSoon() {
  clearTimeout(cardTimer);
  cardTimer = setTimeout(drawLayoutCards, 120);
}

S.gap.addEventListener('input', () => {
  state.gap = Number(S.gap.value);
  syncRange(S.gap, S.gapOut);
  instant();
  renderStage();
  redrawCardsSoon();
  save();
});
S.radius.addEventListener('input', () => {
  state.radius = Number(S.radius.value);
  syncRange(S.radius, S.radiusOut);
  instant();
  renderStage();
  redrawCardsSoon();
  save();
});

S.kind.addEventListener('click', (e) => {
  const b = e.target.closest('[data-value]');
  if (!b) return;
  state.bg.kind = b.dataset.value;
  syncBg();
  drawBg();
  redrawCardsSoon();
  save();
});

const syncBgColour = swatchSet(S.colours, COLOURS, () => state.bg.colour, (c) => {
  state.bg.colour = c;
  syncBgColour();
  drawBg();
  redrawCardsSoon();
  save();
}, 'Background colour');

GRADIENTS.forEach((g, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'grad';
  b.setAttribute('role', 'radio');
  b.dataset.value = String(i);
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 88;
  drawBackground(c.getContext('2d'), 160, 88, { kind: 'gradient', gradient: i });
  const s = document.createElement('span');
  s.textContent = g.name;
  b.append(c, s);
  b.addEventListener('click', () => {
    state.bg.gradient = i;
    syncBg();
    drawBg();
    redrawCardsSoon();
    save();
  });
  S.grads.append(b);
});

function syncBg() {
  setRadio(S.kind, state.bg.kind);
  const grad = state.bg.kind === 'gradient';
  S.colours.hidden = grad;
  S.grads.hidden = !grad;
  setRadio(S.grads, String(state.bg.gradient));
  syncBgColour();
}

function syncSizeNote() {
  const f = F();
  S.sizeBig.innerHTML = `${f.w * EXPORT_SCALE}<span> × ${f.h * EXPORT_SCALE}</span>`;
  S.sizeName.textContent = `${f.name}, twice the size for a sharp picture`;
}

function syncStyle() {
  S.gap.value = state.gap;
  S.radius.value = state.radius;
  syncRange(S.gap, S.gapOut);
  syncRange(S.radius, S.radiusOut);
  syncBg();
  syncSizeNote();
}

// ---------- motion tab ----------

const mLength = $('#mLength');

function syncMotion() {
  for (const sw of document.querySelectorAll('[data-motion]')) {
    sw.setAttribute('aria-checked', String(!!state.motion[sw.dataset.motion]));
  }
  setRadio(mLength, String(state.motion.length));
  syncDownload();
}

for (const sw of document.querySelectorAll('[data-motion]')) {
  sw.addEventListener('click', () => {
    const k = sw.dataset.motion;
    state.motion[k] = !state.motion[k];
    syncMotion();
    if (k === 'videos') restartVideos(state.motion.videos);
    save();
  });
}
mLength.addEventListener('click', (e) => {
  const b = e.target.closest('[data-value]');
  if (!b) return;
  state.motion.length = Number(b.dataset.value);
  syncMotion();
  save();
});

// ---------- adding media: buttons, drop, paste ----------

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-action]');
  if (!a) return;
  if (a.dataset.action === 'add') el.file.click();
  if (a.dataset.action === 'samples') addSamples();
});
el.file.addEventListener('change', () => {
  if (el.file.files.length) addFiles(el.file.files);
  el.file.value = '';
});

let dragDepth = 0;
const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
window.addEventListener('dragenter', (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth++;
  el.veil.classList.add('is-on');
});
window.addEventListener('dragover', (e) => {
  if (hasFiles(e)) e.preventDefault();
});
window.addEventListener('dragleave', (e) => {
  if (!hasFiles(e)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) el.veil.classList.remove('is-on');
});
window.addEventListener('drop', (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0;
  el.veil.classList.remove('is-on');
  addFiles(e.dataTransfer.files);
});
window.addEventListener('paste', (e) => {
  const files = [...(e.clipboardData?.files || [])].filter(isMediaFile);
  if (files.length) addFiles(files);
});

el.shuffle.addEventListener('click', () => {
  if (!playing) shuffle();
});

// ---------- resize ----------

let resizeRaf = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    el.stage.classList.add('no-anim');
    el.bar.classList.add('no-anim');
    renderStage();
    if (playing) placeMotionCanvas();
    moveThumb(sizes, false);
    moveThumb(tabs, false);
    drawLayoutCards();
    requestAnimationFrame(() => {
      el.stage.classList.remove('no-anim');
      el.bar.classList.remove('no-anim');
    });
  });
}).observe(el.stageArea);

// ---------- start ----------

function migrate(saved) {
  if (!saved) return null;
  if (saved.v === 1) {
    saved.media = (saved.images || []).map((im) => ({ ...im, kind: 'image', used: true }));
    delete saved.images;
    saved.layout = null;
    saved.v = 2;
  }
  return saved.v === 2 ? saved : null;
}

async function boot() {
  const saved = migrate(store.loadState());
  if (saved) {
    state = { ...structuredClone(DEFAULTS), ...saved };
    state.bg = { ...DEFAULTS.bg, ...saved.bg };
    state.title = { ...DEFAULTS.title, ...saved.title };
    state.number = { ...DEFAULTS.number, ...saved.number };
    state.motion = { ...DEFAULTS.motion, ...saved.motion };
    if (!FORMATS[state.format]) state.format = DEFAULTS.format;
    if (!PRESETS.some((p) => p.id === state.preset)) state.preset = 'fit';
  }

  // Bring back saved media; drop any the browser no longer has.
  const kept = [];
  for (const m of state.media) {
    try {
      const rec = await store.getImage(m.id);
      if (!rec) continue;
      await register({ ...rec, kind: rec.kind || 'image' });
      kept.push(m);
    } catch {
      /* skip unreadable */
    }
  }
  state.media = kept;
  if (!layoutIsValid()) relayout();

  await fontsReady();

  setRadio(sizes, state.format);
  buildLayoutCards();
  icons();
  syncWords();
  syncStyle();
  syncMotion();
  renderThumbs();
  selectTab('pictures');
  renderStage({ settle: true });
  refreshLayouts();
  moveThumb(sizes, false);
  moveThumb(tabs, false);
  save();
}

boot();
