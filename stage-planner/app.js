/* Stage Planner: 2D stage drafting for ensembles. World units are metres.
   Origin is the centre of the stage front edge. +x is stage left as the audience sees it
   (screen right), +y is towards the audience, so upstage is negative y. Coordinates shown
   to the user flip y, so "Y 3.00" means 3 m upstage of the front edge. */
(function () {
'use strict';

const $ = s => document.querySelector(s);
const KINDS = SP_KINDS, LAYERS = SP_LAYERS;
const LS_STAGES = 'stageplanner.stages.v1';
const LS_CUR = 'stageplanner.current.v1', LS_PLANS = 'stageplanner.plans.v1', LS_SET = 'stageplanner.settings.v1';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const R = n => Math.round(n * 1000) / 1000;
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, f) => { const n = parseFloat(v); return isFinite(n) ? n : f; };
const fmt = n => (Math.round(n * 100) / 100).toFixed(2);
const clone = o => JSON.parse(JSON.stringify(o));

const THEMES = {
  light: { bg: '#eef1f6', grid: '#dfe4ec', gridMajor: '#c9d1dd', stage: '#fbfaf5', stageEdge: '#1f3a5f', ink: '#1b2733', dim: '#2c68ad', sel: '#e8590c', centre: '#b0413e', off: '#d6336c', house: '#7d8894', seat: '#aeb8c2', inst: '#cfd8e3', riser: '#e3d9c4', font: 'Plus Jakarta Sans, Segoe UI, sans-serif' },
  dark: { bg: '#0e131b', grid: '#19212d', gridMajor: '#273242', stage: '#1c2632', stageEdge: '#9fc0e8', ink: '#dfe6ee', dim: '#7fb2ea', sel: '#ffa94d', centre: '#e0736f', off: '#ff6b9a', house: '#748293', seat: '#5d6b7a', inst: '#34475c', riser: '#4a4334', font: 'Plus Jakarta Sans, Segoe UI, sans-serif' },
  paper: { bg: '#ffffff', grid: '#e6e9ed', gridMajor: '#cfd5dc', stage: '#fbfbfb', stageEdge: '#111111', ink: '#111111', dim: '#1d4e89', sel: '#111111', centre: '#b0413e', off: '#d6336c', house: '#666666', seat: '#c9d0d8', inst: '#e3e8ee', riser: '#eee7d6', font: 'Helvetica, Arial, sans-serif' }
};
function screenTheme() {
  const a = document.documentElement.getAttribute('data-theme');
  const dark = a ? a === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  return dark ? THEMES.dark : THEMES.light;
}

/* ---------- state ---------- */
let doc = null;
let set = { grid: true, snap: true, ortho: false, osnap: true, step: 0.1, adv: false, welcomed: false };
const view = { x: 0, y: -5, k: 40 };
let sel = new Set();
let tool = 'select';
let tmp = { pts: [] };
let placing = null;
let cur = { x: 0, y: 0 }, curSnap = null;
let drag = null;
let hist = [], hi = -1;
let clip = [];
let lastCmd = '';
let lastOff = 0;
let dl = null;
const inArtifact = !!(window.claude && window.claude.use);

const svg = $('#cv'), wrap = $('#wrap'), cmdIn = $('#cmdIn');

function blankDoc() {
  const layers = {};
  LAYERS.forEach(l => layers[l.id] = { v: true, l: false });
  return { v: 1, title: '', venue: SP_VENUES[0].id, custom: { front: 14, rear: 14, depth: 10, bow: 0 }, stageDims: true, layers, ents: [] };
}
function fixDoc(d) {
  const b = blankDoc();
  d = Object.assign(b, d || {});
  d.custom = Object.assign({ front: 14, rear: 14, depth: 10, bow: 0 }, d.custom);
  LAYERS.forEach(l => { if (!d.layers[l.id]) d.layers[l.id] = { v: true, l: false }; });
  if (d.venue !== 'custom' && !SP_VENUES.some(v => v.id === d.venue)) {
    // a stage the user entered: it travels inside the plan, so adopt it if this browser lacks it
    const vd = d.venueData;
    if (vd && vd.id === d.venue && vd.front > 0 && vd.depth > 0) { if (!myStages.some(m => m.id === vd.id)) { myStages.push(clone(vd)); saveStages(); } }
    else if (!myStages.some(m => m.id === d.venue)) d.venue = 'custom';
  }
  d.ents = (Array.isArray(d.ents) ? d.ents : []).filter(e => e && e.t && e.id);
  return d;
}
const byId = id => doc.ents.find(e => e.id === id);
const selEnts = () => doc.ents.filter(e => sel.has(e.id));
const layerOf = e => e.layer || (e.t === 'row' ? 'seating' : e.t === 'dim' ? 'notes' : e.t === 'item' ? (KINDS[e.kind] || KINDS.rect).layer : 'draw');
const visible = e => doc.layers[layerOf(e)].v;
const locked = e => doc.layers[layerOf(e)].l;

/* ---------- stage ---------- */
let myStages = [];
function loadStages() { try { const a = JSON.parse(localStorage.getItem(LS_STAGES) || '[]'); myStages = Array.isArray(a) ? a.filter(m => m && m.id && m.front > 0 && m.depth > 0) : []; } catch (e) { myStages = []; } }
function saveStages() { try { localStorage.setItem(LS_STAGES, JSON.stringify(myStages)); } catch (e) { /* the stage still travels inside the plan */ } }
const isMine = id => /^my-/.test(id);
function venueOf() {
  if (doc.venue !== 'custom') { const v = SP_VENUES.find(v => v.id === doc.venue) || myStages.find(m => m.id === doc.venue) || (doc.venueData && doc.venueData.id === doc.venue ? doc.venueData : null); if (v) return v; }
  return Object.assign({ id: 'custom', name: 'Custom stage' }, doc.custom);
}
function stageSize(v) { return v.basis || (v.curve ? `Semi-circular, ${v.front} m wide at the front, ${v.depth} m deep` : Math.abs(v.rear - v.front) > 0.005 ? `${v.front} m front, ${v.rear} m rear, ${v.depth} m deep` : `${v.front} m wide, ${v.depth} m deep`); }
function stageOutline(v) {
  const f = v.front / 2, r = v.rear / 2, D = v.depth, xo = v.xoff || 0, pts = [];
  if (v.curve === 'halfEllipse') {
    for (let i = 0; i <= 48; i++) { const a = Math.PI * i / 48; pts.push([xo - f * Math.cos(a), -D * Math.sin(a)]); }
    return pts;
  }
  pts.push([xo - r, -D], [xo + r, -D], [xo + f, 0]);
  if (v.bow > 0) for (let i = 1; i < 24; i++) { const t = i / 24; pts.push([xo + f - 2 * f * t, v.bow * (1 - (2 * t - 1) ** 2)]); }
  pts.push([xo - f, 0]);
  return pts;
}
function inPoly(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/* ---------- geometry ---------- */
function rowSeats(e) {
  const seats = [], stands = [], n = e.n, a0 = rad(e.rot || 0), sd = e.standGap == null ? 0.65 : e.standGap;
  const c = Math.cos(a0), s = Math.sin(a0);
  for (let i = 0; i < n; i++) {
    let x, y, th;
    if (e.straight) { const off = (i - (n - 1) / 2) * e.pitch; x = e.x + off * c + e.r * s; y = e.y + off * s - e.r * c; th = a0; }
    else { th = a0 + (i - (n - 1) / 2) * e.pitch / e.r; x = e.x + e.r * Math.sin(th); y = e.y - e.r * Math.cos(th); }
    seats.push({ x, y, th, label: (e.labels && e.labels[i]) || '' });
  }
  const put = (x, y, th) => stands.push({ x: x - Math.sin(th) * sd, y: y + Math.cos(th) * sd, th });
  if (e.standN > 0 && n) {
    /* a set number of stands, spread evenly along the row */
    for (let j = 0; j < e.standN; j++) {
      const i = (j + 0.5) * n / e.standN - 0.5;
      if (e.straight) { const off = (i - (n - 1) / 2) * e.pitch; put(e.x + off * c + e.r * s, e.y + off * s - e.r * c, a0); }
      else { const th = a0 + (i - (n - 1) / 2) * e.pitch / e.r; put(e.x + e.r * Math.sin(th), e.y - e.r * Math.cos(th), th); }
    }
  }
  else if (e.stands === 'each') seats.forEach(p => put(p.x, p.y, p.th));
  else if (e.stands === 'desk') {
    for (let i = 0; i < n; i += 2) {
      const a = seats[i], b = seats[i + 1];
      if (b) put((a.x + b.x) / 2, (a.y + b.y) / 2, (a.th + b.th) / 2); else put(a.x, a.y, a.th);
    }
  }
  return { seats, stands };
}
function itemCorners(e) {
  const K = KINDS[e.kind] || KINDS.rect;
  if (K.shape === 'arcriser') {
    const out = [], a = rad(e.w) / 2, r0 = rad(e.rot || 0);
    for (let i = 0; i <= 8; i++) { const th = r0 - a + (2 * a * i) / 8; for (const rr of [e.r, e.r + e.d]) out.push([e.x + rr * Math.sin(th), e.y - rr * Math.cos(th)]); }
    return out;
  }
  let w = e.w, d = e.d;
  if (K.shape === 'text') { w = Math.max(0.3, String(e.label || '').length * e.d * 0.58); }
  const c = Math.cos(rad(e.rot || 0)), s = Math.sin(rad(e.rot || 0));
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, y]) => [e.x + x * c - y * s, e.y + x * s + y * c]);
}
function arcFrom3(a, b, c) {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  if (Math.abs(d) < 1e-9) return null;
  const a2 = a[0] ** 2 + a[1] ** 2, b2 = b[0] ** 2 + b[1] ** 2, c2 = c[0] ** 2 + c[1] ** 2;
  const ox = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d;
  const oy = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d;
  const r = Math.hypot(a[0] - ox, a[1] - oy);
  const cross = (p, q, o) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const sweep = cross(b, c, a) > 0 ? 1 : 0;
  const large = cross(c, b, a) * cross(c, [ox, oy], a) > 0 ? 1 : 0;
  return { ox, oy, r, sweep, large };
}
function entPoints(e) {
  if (e.t === 'row') { const g = rowSeats(e); return g.seats.concat(g.stands).map(p => [p.x, p.y]).concat([[e.x, e.y]]); }
  if (e.t === 'item') return itemCorners(e);
  if (e.t === 'arc' && e.pts.length === 3) {
    const A = arcFrom3(...e.pts); if (!A) return e.pts;
    return e.pts.concat([[A.ox - A.r, A.oy], [A.ox + A.r, A.oy], [A.ox, A.oy - A.r], [A.ox, A.oy + A.r]].filter(() => A.large));
  }
  return e.pts || [];
}
function bbox(list) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of list) for (const [x, y] of entPoints(e)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1 };
}
function moveEnt(e, dx, dy) {
  if (e.pts) e.pts = e.pts.map(p => [p[0] + dx, p[1] + dy]); else { e.x += dx; e.y += dy; }
}
function rotateEnt(e, cx, cy, a) {
  const c = Math.cos(rad(a)), s = Math.sin(rad(a));
  const rp = (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
  if (e.pts) e.pts = e.pts.map(p => rp(p[0], p[1]));
  else { [e.x, e.y] = rp(e.x, e.y); e.rot = (((e.rot || 0) + a) % 360 + 360) % 360; if (e.rot > 180) e.rot -= 360; }
}
function mirrorEnt(e) {
  if (e.pts) { e.pts = e.pts.map(p => [-p[0], p[1]]); return; }
  e.x = -e.x; e.rot = -(e.rot || 0);
  if (e.t === 'row' && e.labels) e.labels = e.labels.slice(0, e.n).concat(Array(Math.max(0, e.n - e.labels.length)).fill('')).reverse();
  if (e.t === 'item' && /grand|harp|mallet/.test((KINDS[e.kind] || {}).shape)) e.flip = !e.flip;
}

/* ---------- drawing ---------- */
function lum(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 0.5;
  const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
function txt(x, y, str, size, fill, T, o) {
  o = o || {};
  return `<text transform="translate(${R(x)} ${R(y)}) rotate(${R(o.rot || 0)}) scale(${(size / 10).toFixed(5)})" font-size="10" text-anchor="${o.anchor || 'middle'}" dominant-baseline="central" fill="${fill}" font-family="${T.font}"${o.weight ? ` font-weight="${o.weight}"` : ''} pointer-events="none">${esc(str)}</text>`;
}
/* Footprint of one item in its own frame: centred on 0,0, front towards +y. */
function glyph(e, T, k, selected) {
  const K = KINDS[e.kind] || KINDS.rect, w = e.w, d = e.d, hw = w / 2, hd = d / 2;
  const ink = selected ? T.sel : T.ink, sw = (selected ? 2.2 : 1.1) / k;
  const st = `stroke="${ink}" stroke-width="${R(sw)}" stroke-linejoin="round"`;
  const seatCol = e.color || (e.label ? spSectionColour(e.label) : T.seat);
  const soft = `fill="${e.color || T.inst}" fill-opacity="${e.color ? 0.55 : 0.8}"`;
  let g = '', labCol = T.ink, labSize = clamp(Math.min(w, d) * 0.3, 0.12, 0.32), labY = 0, showLabel = true;
  switch (K.shape) {
    case 'chair':
      g = `<rect x="${R(-hw)}" y="${R(-hd)}" width="${R(w)}" height="${R(d)}" rx="${R(w * 0.2)}" fill="${seatCol}" ${st}/><path d="M${R(-hw * 0.75)} ${R(-hd)}H${R(hw * 0.75)}" stroke="${ink}" stroke-width="${R(3 / k + 0.02)}" stroke-linecap="round"/>`;
      labCol = lum(seatCol) > 0.6 ? '#111' : '#fff'; break;
    case 'stool':
      g = `<circle r="${R(hw)}" fill="${seatCol}" ${st}/>`; labCol = lum(seatCol) > 0.6 ? '#111' : '#fff'; break;
    case 'person':
      g = `<path d="M${R(-hw * 0.3)} ${R(hd * 0.75)}L0 ${R(hd * 1.2)}L${R(hw * 0.3)} ${R(hd * 0.75)}Z" fill="${ink}"/><circle r="${R(hw * 0.92)}" fill="${seatCol}" ${st}/>`;
      labCol = lum(seatCol) > 0.6 ? '#111' : '#fff'; break;
    case 'stand':
      g = `<rect x="${R(-hw)}" y="${R(-hd * 0.5)}" width="${R(w)}" height="${R(d * 0.5)}" rx="${R(0.03)}" fill="${ink}" fill-opacity=".8" ${st}/><circle cy="${R(hd * 0.55)}" r="${R(0.05)}" fill="${ink}"/>`;
      labY = -hd - 0.12; labSize = 0.14; break;
    case 'podium':
      g = `<rect x="${R(-hw)}" y="${R(-hd)}" width="${R(w)}" height="${R(d)}" fill="${T.riser}" ${st}/><rect x="${R(-hw + 0.08)}" y="${R(-hd + 0.08)}" width="${R(w - 0.16)}" height="${R(d - 0.16)}" fill="none" ${st}/>`; break;
    case 'riser':
      g = `<rect x="${R(-hw)}" y="${R(-hd)}" width="${R(w)}" height="${R(d)}" fill="${e.color || T.riser}" fill-opacity=".75" ${st}/>`;
      if (!e.label) g += txt(0, 0, `${+w.toFixed(2)} x ${+d.toFixed(2)}`, clamp(Math.min(w, d) * 0.2, 0.1, 0.22), T.house, T, { rot: 0 });
      break;
    case 'steps':
      g = `<rect x="${R(-hw)}" y="${R(-hd)}" width="${R(w)}" height="${R(d)}" fill="${e.color || T.riser}" fill-opacity=".75" ${st}/><path d="M${R(-hw)} ${R(-hd + d / 3)}H${R(hw)}M${R(-hw)} ${R(-hd + 2 * d / 3)}H${R(hw)}" ${st} fill="none"/>`; break;
    case 'arcriser': {
      const a = rad(w) / 2, r1 = e.r, r2 = e.r + d, lg = w > 180 ? 1 : 0, P = (rr, th) => `${R(rr * Math.sin(th))} ${R(-rr * Math.cos(th))}`;
      g = `<path d="M${P(r1, -a)}A${R(r1)} ${R(r1)} 0 ${lg} 1 ${P(r1, a)}L${P(r2, a)}A${R(r2)} ${R(r2)} 0 ${lg} 0 ${P(r2, -a)}Z" fill="${e.color || T.riser}" fill-opacity=".6" ${st}/>`;
      labY = -(r1 + d / 2); labSize = clamp(d * 0.22, 0.12, 0.3); break;
    }
    case 'grand':
      g = `<path d="M${R(-hw)} ${R(hd)}L${R(hw)} ${R(hd)}L${R(hw)} ${R(hd - d * 0.3)}C${R(hw)} ${R(-hd * 0.2)} ${R(hw * 0.25)} ${R(-hd * 0.1)} ${R(hw * 0.15)} ${R(-hd * 0.72)}C${R(hw * 0.08)} ${R(-hd)} ${R(-hw * 0.6)} ${R(-hd * 1.02)} ${R(-hw)} ${R(-hd * 0.86)}Z" ${soft} ${st}/><path d="M${R(-hw)} ${R(hd - 0.2)}H${R(hw)}" ${st}/>`; break;
    case 'keys':
      g = `<rect x="${R(-hw)}" y="${R(-hd)}" width="${R(w)}" height="${R(d)}" ${soft} ${st}/><path d="M${R(-hw)} ${R(hd - Math.min(0.18, d * 0.35))}H${R(hw)}" ${st}/>`; break;
    case 'harp':
      g = `<path d="M${R(-hw)} ${R(hd)}L${R(hw * 0.5)} ${R(hd)}L${R(hw)} ${R(-hd)}Z" ${soft} ${st}/>`; break;
    case 'drum':
      g = `<circle r="${R(hw)}" ${soft} ${st}/><circle r="${R(hw * 0.78)}" fill="none" ${st}/>`; break;
    case 'timp4': {
      const u = w / 3;
      [[-1.1, 0.12, 0.3], [-0.37, -0.1, 0.33], [0.39, -0.1, 0.36], [1.13, 0.12, 0.38]].forEach(([x, y, r]) => { g += `<circle cx="${R(x * u)}" cy="${R(y * u)}" r="${R(r * u)}" ${soft} ${st}/>`; });
      labY = hd * 0.75; labSize = 0.2; break;
    }
    case 'mallet':
      g = `<path d="M${R(-hw)} ${R(-hd)}L${R(hw)} ${R(-hd * 0.45)}L${R(hw)} ${R(hd * 0.45)}L${R(-hw)} ${R(hd)}Z" ${soft} ${st}/><path d="M${R(-hw)} 0H${R(hw)}" ${st}/>`; break;
    case 'trap':
      g = `<path d="M${R(-hw)} ${R(hd)}L${R(hw)} ${R(hd)}L${R(hw * 0.6)} ${R(-hd)}L${R(-hw * 0.6)} ${R(-hd)}Z" ${soft} ${st}/>`; break;
    case 'kit': {
      const u = w / 1.8;
      [[0, -0.1, 0.3], [-0.45, 0.25, 0.18], [0.5, 0.2, 0.2], [-0.2, -0.5, 0.15], [0.22, -0.5, 0.16], [-0.68, -0.25, 0.2], [0.7, -0.3, 0.22]].forEach(([x, y, r]) => { g += `<circle cx="${R(x * u)}" cy="${R(y * u)}" r="${R(r * u)}" ${soft} ${st}/>`; });
      labY = hd * 0.85; labSize = 0.2; break;
    }
    case 'mic':
      g = `<circle r="${R(hw)}" fill="none" ${st}/><path d="M${R(-hw)} 0H${R(hw)}M0 ${R(-hd)}V${R(hd)}" ${st}/>`; labY = -hd - 0.12; labSize = 0.14; break;
    case 'power':
      g = `<rect x="${R(-hw)}" y="${R(-hd)}" width="${R(w)}" height="${R(d)}" fill="${T.centre}" ${st}/>`; labY = -hd - 0.12; labSize = 0.14; break;
    case 'zone':
      g = `<rect x="${R(-hw)}" y="${R(-hd)}" width="${R(w)}" height="${R(d)}" fill="${T.off}" fill-opacity=".12" stroke="${selected ? T.sel : T.off}" stroke-width="${R(sw)}" stroke-dasharray="${R(6 / k)} ${R(4 / k)}"/>`; labCol = T.off; break;
    case 'outline':
      g = `<rect x="${R(-hw)}" y="${R(-hd)}" width="${R(w)}" height="${R(d)}" fill="${e.color || '#000'}" fill-opacity="${e.color ? 0.12 : 0}" stroke="${selected ? T.sel : e.color || T.ink}" stroke-width="${R(sw)}"/>`; break;
    case 'ring':
      g = `<ellipse rx="${R(hw)}" ry="${R(hd)}" fill="${e.color || '#000'}" fill-opacity="${e.color ? 0.12 : 0}" stroke="${selected ? T.sel : e.color || T.ink}" stroke-width="${R(sw)}"/>`; break;
    case 'text': {
      const tw = Math.max(0.3, String(e.label || '').length * d * 0.58);
      g = `<rect x="${R(-tw / 2)}" y="${R(-hd)}" width="${R(tw)}" height="${R(d)}" fill="#000" fill-opacity="0" stroke="${selected ? T.sel : 'none'}" stroke-width="${R(1 / k)}"/>` + txt(0, 0, e.label || '', d * 0.9, e.color || T.ink, T, { weight: 500 });
      showLabel = false; break;
    }
    default:
      g = `<rect x="${R(-hw)}" y="${R(-hd)}" width="${R(w)}" height="${R(d)}" ${soft} ${st}/>`;
  }
  if (e.flip) g = `<g transform="scale(-1 1)">${g}</g>`;
  if (showLabel && e.label) {
    const len = String(e.label).length, fit = K.shape === 'arcriser' ? labSize : Math.min(labSize, Math.max(w, 0.45) * 1.7 / Math.max(len, 1));
    let lx = 0, ly = labY, fs = fit;
    if (e.auto && K.shape === 'arcriser') { const rm = e.r + d / 2, th = -rad(w) / 2 + 0.55 / rm; lx = rm * Math.sin(th); ly = -rm * Math.cos(th); fs = 0.24; }
    else if (e.house) { lx = -w / 2 + 0.85; fs = 0.24; }
    g += txt(lx, ly, e.label, fs, labCol, T, { rot: -(e.rot || 0), weight: 600 });
  }
  return g;
}
function dimSVG(a, b, off, T, k, col, selected) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) return '';
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux, c = selected ? T.sel : col || T.dim, sw = R((selected ? 2 : 1) / k), t = 5 / k;
  const A = [a[0] + nx * off, a[1] + ny * off], B = [b[0] + nx * off, b[1] + ny * off], sg = Math.sign(off) || 1, ext = 6 / k;
  let ang = deg(Math.atan2(uy, ux)); if (ang > 90 || ang <= -90) ang += 180;
  const up = [Math.sin(rad(ang)), -Math.cos(rad(ang))], size = clamp(13 / k, 0.16, 0.6);
  const tick = p => `M${R(p[0] - (ux + nx) * t)} ${R(p[1] - (uy + ny) * t)}L${R(p[0] + (ux + nx) * t)} ${R(p[1] + (uy + ny) * t)}`;
  return `<path d="M${R(a[0])} ${R(a[1])}L${R(A[0] + nx * ext * sg)} ${R(A[1] + ny * ext * sg)}M${R(b[0])} ${R(b[1])}L${R(B[0] + nx * ext * sg)} ${R(B[1] + ny * ext * sg)}M${R(A[0])} ${R(A[1])}L${R(B[0])} ${R(B[1])}${tick(A)}${tick(B)}" fill="none" stroke="${c}" stroke-width="${sw}"/>`
    + txt((A[0] + B[0]) / 2 + up[0] * size * 0.75, (A[1] + B[1]) / 2 + up[1] * size * 0.75, fmt(L) + ' m', size, c, T, { rot: ang });
}
function entSVG(e, T, k, selected) {
  const hitW = R(12 / k), sw = R((selected ? 2.2 : 1.4) / k), col = selected ? T.sel : e.color || T.ink;
  let g = '';
  if (e.t === 'item') g = `<g transform="translate(${R(e.x)} ${R(e.y)}) rotate(${R(e.rot || 0)})">${glyph(e, T, k, selected)}</g>`;
  else if (e.t === 'row') {
    const S = rowSeats(e), sk = KINDS[e.seat], showStands = doc.layers.stands.v;
    if (showStands) for (const p of S.stands) g += `<g transform="translate(${R(p.x)} ${R(p.y)}) rotate(${R(deg(p.th))})">${glyph({ kind: 'stand', w: 0.5, d: 0.3 }, T, k, selected)}</g>`;
    if (sk) for (const p of S.seats) g += `<g transform="translate(${R(p.x)} ${R(p.y)}) rotate(${R(deg(p.th))})">${glyph({ kind: e.seat, w: sk.w, d: sk.d, label: p.label, color: e.color, rot: deg(p.th) }, T, k, selected)}</g>`;
  } else if (e.t === 'dim') {
    g = dimSVG(e.pts[0], e.pts[1], e.off == null ? 0.5 : e.off, T, k, e.color, selected) + `<path d="M${e.pts.map(p => R(p[0]) + ' ' + R(p[1])).join('L')}" stroke="#000" stroke-opacity="0" stroke-width="${hitW}" fill="none"/>`;
  } else {
    let d = '';
    if (e.t === 'arc') { const A = arcFrom3(...e.pts); d = A ? `M${R(e.pts[0][0])} ${R(e.pts[0][1])}A${R(A.r)} ${R(A.r)} 0 ${A.large} ${A.sweep} ${R(e.pts[2][0])} ${R(e.pts[2][1])}` : `M${R(e.pts[0][0])} ${R(e.pts[0][1])}L${R(e.pts[2][0])} ${R(e.pts[2][1])}`; }
    else d = 'M' + e.pts.map(p => R(p[0]) + ' ' + R(p[1])).join('L') + (e.closed ? 'Z' : '');
    g = `<path d="${d}" fill="none" stroke="#000" stroke-opacity="0" stroke-width="${hitW}"/><path d="${d}" fill="${e.closed && e.color ? e.color : 'none'}" fill-opacity=".12" stroke="${col}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  return `<g data-id="${e.id}">${g}</g>`;
}
function ordered() {
  const idx = {}; LAYERS.forEach((l, i) => idx[l.id] = i);
  return doc.ents.filter(visible).map((e, i) => [idx[layerOf(e)], i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(a => a[2]);
}
function sceneSVG(T, k, o) {
  const v = venueOf(), poly = stageOutline(v), px = n => R(n / k);
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let s = `<polygon points="${poly.map(p => R(p[0]) + ',' + R(p[1])).join(' ')}" fill="${T.stage}" stroke="${T.stageEdge}" stroke-width="${px(2.2)}" stroke-linejoin="round"/>`;
  s += `<line x1="0" y1="${R(y0 - 1.4)}" x2="0" y2="${R(y1 + 0.5)}" stroke="${T.centre}" stroke-width="${px(1)}" stroke-dasharray="${px(14)} ${px(4)} ${px(2)} ${px(4)}"/>` + txt(0, y0 - (doc.stageDims && !v.curve && Math.abs(v.rear - v.front) > 0.01 ? 1.75 : 1), 'CL', 0.28, T.centre, T, { weight: 600 });
  if (doc.stageDims) {
    s += dimSVG([v.front ? (v.xoff || 0) - v.front / 2 : x0, 0], [v.front ? (v.xoff || 0) + v.front / 2 : x1, 0], y1 + 1.0, T, k, T.dim);
    s += dimSVG([x0, 0], [x0, -v.depth], -0.9, T, k, T.dim);
    if (v.rear && Math.abs(v.rear - v.front) > 0.01 && !v.curve) s += dimSVG([(v.xoff || 0) - v.rear / 2, -v.depth], [(v.xoff || 0) + v.rear / 2, -v.depth], -0.8, T, k, T.dim);
  }
  s += txt(0, y1 + (doc.stageDims ? 2.4 : 1.2), 'AUDIENCE', 0.42, T.house, T, { weight: 600 });
  let off = 0;
  const offMark = (x, y, r) => { off++; return `<circle cx="${R(x)}" cy="${R(y)}" r="${R(r)}" fill="none" stroke="${T.off}" stroke-width="${px(2)}" stroke-dasharray="${px(4)} ${px(3)}" pointer-events="none"/>`; };
  let marks = '';
  for (const e of ordered()) {
    const isSel = o.sel && sel.has(e.id);
    s += entSVG(e, T, k, isSel);
    if (e.t === 'row') { for (const p of rowSeats(e).seats) if (!inPoly(p.x, p.y, poly)) marks += offMark(p.x, p.y, 0.38); }
    else if (e.t === 'item') {
      const K = KINDS[e.kind] || KINDS.rect;
      if (/seating|instruments|stands/.test(K.layer) && !inPoly(e.x, e.y, poly)) marks += offMark(e.x, e.y, Math.max(e.w, e.d) / 2 + 0.1);
    }
  }
  lastOff = off;
  return s + marks;
}

function gridSVG(T, k, W, H) {
  if (!set.grid) return '';
  const x0 = view.x - W / 2 / k, x1 = view.x + W / 2 / k, y0 = view.y - H / 2 / k, y1 = view.y + H / 2 / k;
  const minor = [0.1, 0.5, 1, 5, 10].find(s => s * k >= 9) || 10, major = minor < 1 ? 1 : minor * 5;
  let a = '', b = '';
  for (let x = Math.ceil(x0 / minor) * minor; x <= x1; x += minor) { const m = Math.abs(x / major - Math.round(x / major)) < 1e-6; (m ? (b += `M${R(x)} ${R(y0)}V${R(y1)}`) : (a += `M${R(x)} ${R(y0)}V${R(y1)}`)); }
  for (let y = Math.ceil(y0 / minor) * minor; y <= y1; y += minor) { const m = Math.abs(y / major - Math.round(y / major)) < 1e-6; (m ? (b += `M${R(x0)} ${R(y)}H${R(x1)}`) : (a += `M${R(x0)} ${R(y)}H${R(x1)}`)); }
  return `<path d="${a}" stroke="${T.grid}" stroke-width="${R(1 / k)}" fill="none"/><path d="${b}" stroke="${T.gridMajor}" stroke-width="${R(1 / k)}" fill="none"/>`;
}
function gripsOf(e) {
  const g = [], k = view.k;
  if (e.pts) e.pts.forEach((p, i) => g.push({ x: p[0], y: p[1], type: 'pt', i }));
  else if (e.t === 'row') {
    const S = rowSeats(e).seats, a0 = rad(e.rot || 0), rr = e.r + 0.5;
    g.push({ x: e.x + rr * Math.sin(a0), y: e.y - rr * Math.cos(a0), type: 'radius', round: true });
    if (S.length) { const p = S[S.length - 1]; g.push({ x: p.x + 0.42 * Math.cos(p.th), y: p.y + 0.42 * Math.sin(p.th), type: 'count' }); }
    g.push({ x: e.x, y: e.y, type: 'centre', cross: true });
  } else if (e.t === 'item') {
    const K = KINDS[e.kind] || KINDS.rect, a = rad(e.rot || 0), dist = (K.shape === 'arcriser' ? e.r + e.d : e.d / 2) + 26 / k;
    g.push({ x: e.x + dist * Math.sin(a), y: e.y - dist * Math.cos(a), type: 'rot', round: true });
  }
  return g;
}
function overlaySVG(T, k) {
  let s = '';
  const px = n => R(n / k), dash = `stroke-dasharray="${px(5)} ${px(4)}"`;
  // tool previews
  const P = tmp.pts, c = [cur.x, cur.y];
  const pl = pts => `<path d="M${pts.map(p => R(p[0]) + ' ' + R(p[1])).join('L')}" fill="none" stroke="${T.sel}" stroke-width="${px(1.5)}" ${dash}/>`;
  if (tool === 'line' || tool === 'pline' || tool === 'measure') { if (P.length) { s += pl(P.concat([c])); const a = P[P.length - 1]; s += txt((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 14 / k, fmt(Math.hypot(c[0] - a[0], c[1] - a[1])) + ' m', 13 / k, T.sel, T); } }
  else if (tool === 'dim' && P.length) s += dimSVG(P[0], c, 0.5, T, k, T.sel);
  else if (tool === 'rect' && P.length) { const a = P[0]; s += pl([a, [c[0], a[1]], c, [a[0], c[1]], a]) + txt((a[0] + c[0]) / 2, Math.min(a[1], c[1]) - 14 / k, `${fmt(Math.abs(c[0] - a[0]))} x ${fmt(Math.abs(c[1] - a[1]))}`, 13 / k, T.sel, T); }
  else if (tool === 'circle' && P.length) { const r = Math.hypot(c[0] - P[0][0], c[1] - P[0][1]); s += `<circle cx="${R(P[0][0])}" cy="${R(P[0][1])}" r="${R(r)}" fill="none" stroke="${T.sel}" stroke-width="${px(1.5)}" ${dash}/>` + txt(P[0][0], P[0][1], 'r ' + fmt(r), 13 / k, T.sel, T); }
  else if (tool === 'arc' && P.length === 1) s += pl([P[0], c]);
  else if (tool === 'arc' && P.length === 2) { const A = arcFrom3(P[0], P[1], c); s += A ? `<path d="M${R(P[0][0])} ${R(P[0][1])}A${R(A.r)} ${R(A.r)} 0 ${A.large} ${A.sweep} ${R(c[0])} ${R(c[1])}" fill="none" stroke="${T.sel}" stroke-width="${px(1.5)}" ${dash}/>` : pl([P[0], c]); }
  else if (tool === 'place' && placing) s += `<g opacity=".65" pointer-events="none" transform="translate(${R(cur.x)} ${R(cur.y)}) rotate(${placing.rot})">${glyph(Object.assign({}, placing, { label: '' }), T, k, true)}</g>`;
  // selection grips
  const S = selEnts();
  if (tool === 'select' && S.length === 1 && !locked(S[0])) {
    const e = S[0];
    if (e.t === 'row') {
      const seats = rowSeats(e).seats;
      if (seats.length > 1) s += `<path d="M${seats.map(p => R(p.x) + ' ' + R(p.y)).join('L')}" fill="none" stroke="${T.sel}" stroke-width="${px(1)}" ${dash} pointer-events="none"/>`;
    }
    for (const g of gripsOf(e)) {
      if (g.cross) s += `<path d="M${R(g.x - 7 / k)} ${R(g.y)}H${R(g.x + 7 / k)}M${R(g.x)} ${R(g.y - 7 / k)}V${R(g.y + 7 / k)}" stroke="${T.sel}" stroke-width="${px(2)}" pointer-events="none"/>`;
      else if (g.round) s += `<circle cx="${R(g.x)}" cy="${R(g.y)}" r="${px(6)}" fill="${T.bg}" stroke="${T.sel}" stroke-width="${px(2)}" pointer-events="none"/>`;
      else s += `<rect x="${R(g.x - 5 / k)}" y="${R(g.y - 5 / k)}" width="${px(10)}" height="${px(10)}" fill="${T.sel}" pointer-events="none"/>`;
    }
  } else if (S.length > 1) {
    const b = bbox(S); s += `<rect x="${R(b.x0 - 0.15)}" y="${R(b.y0 - 0.15)}" width="${R(b.x1 - b.x0 + 0.3)}" height="${R(b.y1 - b.y0 + 0.3)}" fill="none" stroke="${T.sel}" stroke-width="${px(1)}" ${dash} pointer-events="none"/>`;
  }
  if (drag && drag.type === 'box') {
    const a = drag.p0, crossing = cur.x < a.x;
    s += `<rect x="${R(Math.min(a.x, cur.x))}" y="${R(Math.min(a.y, cur.y))}" width="${R(Math.abs(cur.x - a.x))}" height="${R(Math.abs(cur.y - a.y))}" fill="${T.sel}" fill-opacity=".1" stroke="${T.sel}" stroke-width="${px(1)}" ${crossing ? dash : ''} pointer-events="none"/>`;
  }
  if (curSnap && tool !== 'select' && tool !== 'pan') s += `<rect x="${R(curSnap.x - 6 / k)}" y="${R(curSnap.y - 6 / k)}" width="${px(12)}" height="${px(12)}" fill="none" stroke="${T.sel}" stroke-width="${px(1.5)}" pointer-events="none"/>`;
  return s;
}

let raf = 0;
function render() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
function draw() {
  const W = wrap.clientWidth || 800, H = wrap.clientHeight || 600, k = view.k, T = screenTheme();
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<rect width="${W}" height="${H}" fill="${T.bg}"/><g transform="translate(${R(W / 2 - view.x * k)} ${R(H / 2 - view.y * k)}) scale(${k})">${gridSVG(T, k, W, H)}${sceneSVG(T, k, { sel: true })}${overlaySVG(T, k)}</g>`;
  $('#zoomPct').textContent = '1 m = ' + Math.round(k) + ' px';
  const w = $('#warn');
  if (lastOff) { w.hidden = false; w.textContent = `${lastOff} ${lastOff === 1 ? 'position is' : 'positions are'} outside the stage outline (ringed in pink).`; } else w.hidden = true;
}

/* ---------- view ---------- */
function toWorld(ev) {
  const r = svg.getBoundingClientRect();
  return { x: (ev.clientX - r.left - r.width / 2) / view.k + view.x, y: (ev.clientY - r.top - r.height / 2) / view.k + view.y };
}
function zoomAt(cx, cy, f) {
  const r = svg.getBoundingClientRect(), k2 = clamp(view.k * f, 4, 600);
  const wx = (cx - r.left - r.width / 2) / view.k + view.x, wy = (cy - r.top - r.height / 2) / view.k + view.y;
  view.x = wx - (cx - r.left - r.width / 2) / k2; view.y = wy - (cy - r.top - r.height / 2) / k2; view.k = k2; render();
}
function drawingBounds() {
  const poly = stageOutline(venueOf()), b = bbox(doc.ents.filter(visible));
  for (const [x, y] of poly) { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); }
  b.x0 -= 1.6; b.x1 += 1.6; b.y0 -= 1.6; b.y1 += 3.2;
  return b;
}
function fit() {
  const b = drawingBounds(), W = wrap.clientWidth || 800, H = wrap.clientHeight || 600;
  view.k = clamp(Math.min(W / (b.x1 - b.x0), H / (b.y1 - b.y0)), 4, 600);
  view.x = (b.x0 + b.x1) / 2; view.y = (b.y0 + b.y1) / 2; render();
}

/* ---------- snapping ---------- */
function snapPoint(p, opts) {
  opts = opts || {};
  curSnap = null;
  if (set.osnap && !opts.noOsnap) {
    const tol = 11 / view.k; let best = null, bd = tol;
    const tryPt = (x, y) => { const d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; best = { x, y }; } };
    const poly = stageOutline(venueOf());
    poly.length < 12 && poly.forEach(q => tryPt(q[0], q[1]));
    tryPt(0, 0);
    for (const e of doc.ents) {
      if (!visible(e) || (opts.skip && opts.skip.has(e.id))) continue;
      if (e.pts) { e.pts.forEach(q => tryPt(q[0], q[1])); for (let i = 0; i + 1 < e.pts.length && e.t !== 'arc'; i++) tryPt((e.pts[i][0] + e.pts[i + 1][0]) / 2, (e.pts[i][1] + e.pts[i + 1][1]) / 2); }
      else if (e.t === 'row') tryPt(e.x, e.y);
      else { tryPt(e.x, e.y); const K = KINDS[e.kind] || {}; if (/riser|steps|outline|podium|zone/.test(K.shape)) itemCorners(e).forEach(q => tryPt(q[0], q[1])); }
    }
    if (best) { curSnap = best; return best; }
  }
  if (set.snap) return { x: Math.round(p.x / set.step) * set.step, y: Math.round(p.y / set.step) * set.step };
  return { x: p.x, y: p.y };
}
function orthoFrom(a, p, force) {
  if (!a || !(set.ortho || force)) return p;
  return Math.abs(p.x - a[0]) > Math.abs(p.y - a[1]) ? { x: p.x, y: a[1] } : { x: a[0], y: p.y };
}

/* ---------- history ---------- */
function commit() {
  const s = JSON.stringify(doc);
  if (hist[hi] !== s) { hist = hist.slice(0, hi + 1); hist.push(s); if (hist.length > 150) hist.shift(); hi = hist.length - 1; }
  try { localStorage.setItem(LS_CUR, s); } catch (e) { /* storage may be unavailable */ }
  panels(); render();
}
function undo() { if (hi > 0) { hi--; doc = fixDoc(JSON.parse(hist[hi])); sel.clear(); syncHeader(); panels(); render(); log('Undo'); } }
function redo() { if (hi < hist.length - 1) { hi++; doc = fixDoc(JSON.parse(hist[hi])); sel.clear(); syncHeader(); panels(); render(); log('Redo'); } }

/* ---------- command line ---------- */
const logLines = [];
function hint(m) { $('#hintText').textContent = m; }
function log(m) { hint(m); logLines.push(m); while (logLines.length > 3) logLines.shift(); $('#cmdLog').textContent = logLines.join('\n'); }
const PROMPTS = {
  select: 'Command:', pan: 'PAN  drag to move the view:',
  line: ['LINE  first point:', 'LINE  next point, a length, or @dx,dy (Enter to finish):'],
  pline: ['PLINE  first point:', 'PLINE  next point (Enter to finish, C to close):'],
  rect: ['RECTANGLE  first corner:', 'RECTANGLE  opposite corner or width,depth:'],
  circle: ['CIRCLE  centre:', 'CIRCLE  radius:'],
  arc: ['ARC  start point:', 'ARC  a point on the arc:', 'ARC  end point:'],
  text: 'TEXT  click where the text goes:',
  dim: ['DIMENSION  first point:', 'DIMENSION  second point:'],
  measure: ['MEASURE  first point:', 'MEASURE  second point:'],
  place: 'PLACE  click to place, [ ] to rotate, Esc to stop:'
};
function setPrompt() { const p = PROMPTS[tool]; $('#cmdPrompt').textContent = Array.isArray(p) ? p[Math.min(tmp.pts.length, p.length - 1)] : p; }
function setTool(t, k) {
  tool = t; tmp = { pts: [] }; placing = null; drag = null;
  if (t === 'place') { const K = KINDS[k]; placing = { kind: k, w: K.w, d: K.d, rot: 0 }; }
  svg.classList.toggle('draw', !/select|pan/.test(t)); svg.classList.toggle('pan', t === 'pan');
  document.querySelectorAll('#tools button[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  document.querySelectorAll('.lib-item').forEach(b => b.classList.toggle('on', t === 'place' && b.dataset.kind === k));
  setPrompt(); render();
}
function add(e, keepSel) { e.id = uid(); doc.ents.push(e); if (!keepSel) { sel = new Set([e.id]); } return e; }
function finishTool() {
  if (tool === 'pline' && tmp.pts.length > 1) { add({ t: 'pline', pts: tmp.pts.slice(), closed: !!tmp.close }); commit(); }
  tmp = { pts: [] }; setPrompt(); render();
}
function toolPoint(p) {
  const P = tmp.pts, q = [R(p.x), R(p.y)];
  switch (tool) {
    case 'line': if (P.length) { add({ t: 'line', pts: [P[0], q] }, true); tmp.pts = [q]; commit(); } else P.push(q); break;
    case 'pline': P.push(q); break;
    case 'rect': if (P.length) { const w = Math.abs(q[0] - P[0][0]), d = Math.abs(q[1] - P[0][1]); if (w > 0.01 && d > 0.01) { add({ t: 'item', kind: 'rect', x: (q[0] + P[0][0]) / 2, y: (q[1] + P[0][1]) / 2, w: R(w), d: R(d), rot: 0 }); commit(); } tmp.pts = []; } else P.push(q); break;
    case 'circle': if (P.length) { const r = Math.hypot(q[0] - P[0][0], q[1] - P[0][1]); if (r > 0.01) { add({ t: 'item', kind: 'circle', x: P[0][0], y: P[0][1], w: R(2 * r), d: R(2 * r), rot: 0 }); commit(); } tmp.pts = []; } else P.push(q); break;
    case 'arc': P.push(q); if (P.length === 3) { add({ t: 'arc', pts: P.slice() }); tmp.pts = []; commit(); } break;
    case 'dim': if (P.length) { add({ t: 'dim', pts: [P[0], q], off: 0.5 }); tmp.pts = []; commit(); } else P.push(q); break;
    case 'measure': if (P.length) { const dx = q[0] - P[0][0], dy = q[1] - P[0][1]; log(`Distance ${fmt(Math.hypot(dx, dy))} m   (across ${fmt(Math.abs(dx))}, up/down stage ${fmt(Math.abs(dy))})`); tmp.pts = []; } else P.push(q); break;
    case 'text': askText('', s => { if (s) { add({ t: 'item', kind: 'text', x: q[0], y: q[1], w: 1, d: 0.35, rot: 0, label: s }); commit(); } }); break;
    case 'place': { const K = KINDS[placing.kind]; const e = add({ t: 'item', kind: placing.kind, x: q[0], y: q[1], w: K.w, d: K.d, rot: placing.rot }); if (K.r) e.r = K.r; commit(); break; }
  }
  setPrompt(); render();
}
function pointFromText(s) {
  const last = tmp.pts[tmp.pts.length - 1];
  let m;
  if ((m = /^(@?)(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)$/.exec(s))) {
    const a = parseFloat(m[2]), b = parseFloat(m[3]);
    if (tool === 'rect' && last) return { x: last[0] + a, y: last[1] - b };
    return m[1] && last ? { x: last[0] + a, y: last[1] - b } : { x: a, y: -b };
  }
  if ((m = /^@?(\d*\.?\d+)\s*<\s*(-?\d*\.?\d+)$/.exec(s)) && last) { const d = parseFloat(m[1]), a = rad(parseFloat(m[2])); return { x: last[0] + d * Math.cos(a), y: last[1] - d * Math.sin(a) }; }
  if ((m = /^(\d*\.?\d+)$/.exec(s)) && last) {
    const d = parseFloat(m[1]); let ux = cur.x - last[0], uy = cur.y - last[1]; const L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L;
    if (L === 1 && !ux && !uy) ux = 1;
    return { x: last[0] + ux * d, y: last[1] + uy * d };
  }
  return null;
}
const ALIASES = { L: 'line', LINE: 'line', PL: 'pline', PLINE: 'pline', REC: 'rect', RECT: 'rect', RECTANGLE: 'rect', C: 'circle', CIRCLE: 'circle', A: 'arc', ARC: 'arc', T: 'text', TEXT: 'text', DIM: 'dim', DLI: 'dim', DI: 'measure', DIST: 'measure', MEASURE: 'measure', P: 'pan', PAN: 'pan', S: 'select', SELECT: 'select' };
function runCommand(raw) {
  const s = raw.trim();
  if (!s) { if (tmp.pts.length) finishTool(); else if (tool !== 'select') setTool('select'); else if (lastCmd) runCommand(lastCmd); return; }
  if (!/select|pan|place|text/.test(tool)) {
    if (tool === 'pline' && /^c$/i.test(s) && tmp.pts.length > 2) { tmp.close = true; finishTool(); return; }
    const p = pointFromText(s); if (p) { toolPoint(p); return; }
  }
  const parts = s.toUpperCase().split(/\s+/), c = parts[0], a = parts.slice(1);
  lastCmd = c;
  if (ALIASES[c]) { setTool(ALIASES[c]); return; }
  switch (c) {
    case 'E': case 'ERASE': case 'DEL': erase(); break;
    case 'U': case 'UNDO': undo(); break;
    case 'REDO': redo(); break;
    case 'CO': case 'COPY': case 'CP': duplicate(); break;
    case 'MI': case 'MIRROR': mirror(true); break;
    case 'FLIP': mirror(false); break;
    case 'RO': case 'ROTATE': rotateSel(num(a[0], 15)); break;
    case 'M': case 'MOVE': if (a.length) { const m = /^(-?\d*\.?\d+),(-?\d*\.?\d+)$/.exec(a.join('')); if (m) nudge(parseFloat(m[1]), -parseFloat(m[2])); else log('MOVE needs dx,dy, for example M 1,0.5'); } else log('Drag the selection, or type M dx,dy'); break;
    case 'X': case 'EXPLODE': explode(); break;
    case 'ROW': addRow(); break;
    case 'Z': case 'ZOOM': fit(); break;
    case 'ZE': fit(); break;
    case 'GRID': toggle('grid'); break;
    case 'SNAP': if (a[0]) { set.step = clamp(num(a[0], 0.1), 0.01, 5); saveSet(); syncToggles(); log('Snap step ' + set.step + ' m'); } else toggle('snap'); break;
    case 'ORTHO': toggle('ortho'); break;
    case 'OSNAP': toggle('osnap'); break;
    case 'ALL': sel = new Set(doc.ents.filter(e => visible(e) && !locked(e)).map(e => e.id)); panels(); render(); break;
    case 'HELP': case '?': help(); break;
    default: log(`Unknown command "${s}". Type HELP for the list.`);
  }
}

/* ---------- edits ---------- */
function erase() { const n = sel.size; if (!n) return; doc.ents = doc.ents.filter(e => !sel.has(e.id)); sel.clear(); commit(); log(`Erased ${n}`); }
function duplicate(dx, dy) {
  const S = selEnts(); if (!S.length) return;
  const ns = new Set();
  for (const e of S) { const c = clone(e); c.id = uid(); moveEnt(c, dx == null ? 0.5 : dx, dy == null ? 0.5 : dy); doc.ents.push(c); ns.add(c.id); }
  sel = ns; commit();
}
function mirror(copy) {
  const S = selEnts(); if (!S.length) { log('Select something to mirror across the centre line.'); return; }
  const ns = new Set();
  for (const e of S) { const c = copy ? clone(e) : e; if (copy) { c.id = uid(); doc.ents.push(c); } mirrorEnt(c); ns.add(c.id); }
  sel = ns; commit(); log(copy ? 'Mirrored a copy across the centre line' : 'Flipped across the centre line');
}
function rotateSel(a) {
  const S = selEnts().filter(e => !locked(e)); if (!S.length) return;
  let cx, cy;
  if (S.length === 1 && !S[0].pts) { cx = S[0].x; cy = S[0].y; } else { const b = bbox(S); cx = (b.x0 + b.x1) / 2; cy = (b.y0 + b.y1) / 2; }
  S.forEach(e => rotateEnt(e, cx, cy, a)); commit();
}
function nudge(dx, dy) { const S = selEnts().filter(e => !locked(e)); if (!S.length) return; S.forEach(e => moveEnt(e, dx, dy)); commit(); }
function explode() {
  const rows = selEnts().filter(e => e.t === 'row'); if (!rows.length) { log('Select a row to explode into separate chairs and stands.'); return; }
  const ns = new Set();
  for (const e of rows) {
    const S = rowSeats(e), sk = KINDS[e.seat];
    if (sk) for (const p of S.seats) ns.add(add({ t: 'item', kind: e.seat, x: R(p.x), y: R(p.y), rot: R(deg(p.th)), w: sk.w, d: sk.d, label: p.label, color: e.color || undefined }, true).id);
    for (const p of S.stands) ns.add(add({ t: 'item', kind: 'stand', x: R(p.x), y: R(p.y), rot: R(deg(p.th)), w: 0.5, d: 0.3 }, true).id);
  }
  doc.ents = doc.ents.filter(e => !rows.includes(e)); sel = ns; commit(); log('Row exploded into separate items');
}
function podium() { return doc.ents.find(e => e.t === 'item' && e.kind === 'podium'); }
function rowCentre() { const p = podium(); if (p) return { x: p.x, y: p.y }; const v = venueOf(); return { x: v.xoff || 0, y: -1.5 }; }
function addRow() {
  const c = rowCentre();
  const rows = doc.ents.filter(e => e.t === 'row' && !e.straight && Math.hypot(e.x - c.x, e.y - c.y) < 0.3 && Math.abs(e.rot || 0) < 1).sort((a, b) => a.r - b.r);
  const last = rows[rows.length - 1];
  const r = last ? R(last.r + 1.3) : 2.4, pitch = last ? last.pitch : 1.0;
  const n = last ? clamp(Math.round(last.n * r / last.r), 1, 200) : 6;
  add({ t: 'row', x: c.x, y: c.y, rot: 0, r, n, pitch, seat: last ? last.seat : 'chair', stands: last ? last.stands : 'each', labels: [] });
  setTool('select'); commit(); log(`Row added at radius ${fmt(r)} m with ${n} chairs`);
}
function setRowN(e, n) {
  n = clamp(Math.round(n), 1, 200);
  const lab = (e.labels || []).slice(0, n); while (lab.length < n && lab.length) lab.push(lab[lab.length - 1]);
  e.n = n; e.labels = lab;
}

/* ---------- ensemble layouts ---------- */
const helpers = {
  row(out, r, centre, sections, o) {
    const labels = []; sections.forEach(([l, c]) => { for (let i = 0; i < (c | 0); i++) labels.push(l); });
    if (!labels.length) return 0;
    out.push({ t: 'row', x: o.dx || 0, y: 0, rot: centre || 0, r: R(r), n: labels.length, pitch: o.pitch || 1, seat: o.seat || 'chair', stands: o.stands || 'none', straight: !!o.straight, labels });
    return deg(labels.length * (o.pitch || 1) / r);
  },
  band(out, sections, o) {
    const secs = sections.filter(s => (s[1] | 0) > 0), N = secs.reduce((a, s) => a + (s[1] | 0), 0);
    if (!N) return { next: o.r0, rows: 0 };
    let rows = 1, radii, sum;
    for (; rows < 12; rows++) { radii = Array.from({ length: rows }, (_, j) => o.r0 + j * o.gap); sum = radii.reduce((a, b) => a + b, 0); if (deg(N * o.pitch / sum) <= o.maxSpan) break; }
    radii = Array.from({ length: rows }, (_, j) => o.r0 + j * o.gap); sum = radii.reduce((a, b) => a + b, 0);
    const per = radii.map(() => []);
    for (const [label, count] of secs) {
      const exact = radii.map(r => count * r / sum), base = exact.map(Math.floor);
      let left = count - base.reduce((a, b) => a + b, 0);
      exact.map((v, j) => [v - base[j], j]).sort((a, b) => b[0] - a[0]).forEach(([, j]) => { if (left > 0) { base[j]++; left--; } });
      base.forEach((c, j) => per[j].push([label, c]));
    }
    radii.forEach((r, j) => helpers.row(out, r, o.center || 0, per[j], o));
    return { next: o.r0 + rows * o.gap, rows };
  },
  item(out, kind, r, ang, label) { const a = rad(ang), K = KINDS[kind]; out.push({ t: 'item', kind, x: R(r * Math.sin(a)), y: R(-r * Math.cos(a)), rot: R(ang), w: K.w, d: K.d, label }); },
  itemXY(out, kind, x, y, label, rot) { const K = KINDS[kind]; out.push({ t: 'item', kind, x, y, rot: rot || 0, w: K.w, d: K.d, label }); }
};
function buildEnsemble(id, counts, replace, front) {
  const E = SP_ENSEMBLES.find(e => e.id === id); if (!E) return;
  const c = {}; E.sections.forEach(([k, d]) => c[k] = counts && counts[k] != null ? counts[k] : d);
  const v = venueOf(), cx = v.xoff || 0, cy = -(front == null ? 1.3 : front);
  if (replace) doc.ents = doc.ents.filter(e => !(e.t === 'row' || (e.t === 'item' && /seating|stands|instruments/.test(layerOf(e))) || (e.t === 'item' && /podium|condstand/.test(e.kind)) || e.auto));
  const out = E.build(c, helpers);
  out.push({ t: 'item', kind: 'podium', x: 0, y: 0, rot: 0, w: 1, d: 1 }, { t: 'item', kind: 'condstand', x: 0, y: -0.8, rot: 0, w: 0.65, d: 0.4 });
  sel.clear();
  out.forEach(e => { e.x = R(e.x + cx); e.y = R(e.y + cy); add(e, true); });
}

/* ---------- risers ---------- */
const hLabel = h => '+' + (Math.round(h * 100) / 100).toFixed(2) + ' m';
/* Curved risers under the back rows. back = how many tiers, counted from the back row forward. */
function addRowRisers(back) {
  doc.ents = doc.ents.filter(e => !e.auto);
  const rows = doc.ents.filter(e => e.t === 'row' && !e.straight && e.n > 0); if (!rows.length || !back) return 0;
  const tiers = []; rows.slice().sort((a, b) => a.r - b.r).forEach(e => { const t = tiers.find(t => Math.abs(t.r - e.r) < 0.45 && Math.abs(t.x - e.x) < 0.01 && Math.abs(t.y - e.y) < 0.01); if (t) t.rows.push(e); else tiers.push({ r: e.r, x: e.x, y: e.y, rows: [e] }); });
  const n = Math.min(back, tiers.length), first = tiers.length - n, v = venueOf();
  const hs = v.riserHeights || null;
  for (let i = first; i < tiers.length; i++) {
    const t = tiers[i], lvl = i - first, prev = tiers[i - 1], next = tiers[i + 1];
    const gapIn = prev ? t.r - prev.r : 1.2, gapOut = next ? next.r - t.r : gapIn;
    const r1 = Math.max(0.6, t.r - Math.min(gapIn / 2, 0.75)), d = Math.min(gapIn / 2, 0.75) + Math.min(gapOut / 2, 0.9);
    let lo = Infinity, hi = -Infinity;
    t.rows.forEach(e => { const half = deg((e.n * e.pitch + 0.5) / e.r) / 2; lo = Math.min(lo, e.rot - half - deg(1.1 / e.r)); hi = Math.max(hi, e.rot + half); });
    const h = hs ? hs[Math.min(lvl, hs.length - 1)] : 0.2 * (lvl + 1);
    const e = { t: 'item', kind: 'arcriser', x: t.x, y: t.y, rot: R((lo + hi) / 2), w: R(Math.min(hi - lo, 340)), d: R(d), r: R(r1), label: hLabel(h), auto: 1, id: uid() };
    doc.ents.unshift(e);
  }
  return n;
}
function addHouseRisers() {
  const v = venueOf(); if (!v.houseRisers) return;
  doc.ents = doc.ents.filter(e => !e.house);
  let y = -v.depth; const cx = v.xoff || 0;
  v.houseRisers.slice().reverse().forEach(([name, w, d, h]) => { doc.ents.unshift({ t: 'item', kind: 'riser21', x: cx, y: R(y + d / 2), rot: 0, w, d, label: `${name} ${hLabel(h)}`, house: 1, id: uid() }); y += d; });
}

/* ---------- pointer input ---------- */
const pointers = new Map();
let pinch = null;
function hitGrip(w) {
  const S = selEnts(); if (tool !== 'select' || S.length !== 1 || locked(S[0])) return null;
  const tol = 12 / view.k;
  return gripsOf(S[0]).find(g => g.type !== 'centre' && Math.hypot(g.x - w.x, g.y - w.y) < tol) || null;
}
svg.addEventListener('contextmenu', e => e.preventDefault());
svg.addEventListener('pointerdown', ev => {
  svg.setPointerCapture(ev.pointerId);
  pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    if (drag && drag.orig) { restore(drag.orig); } drag = null; render(); return;
  }
  const w = toWorld(ev);
  if (ev.button === 1 || ev.button === 2 || tool === 'pan') { drag = { type: 'pan', sx: ev.clientX, sy: ev.clientY, vx: view.x, vy: view.y, button: ev.button, moved: false }; return; }
  if (tool !== 'select') {
    let p = snapPoint(w); p = orthoFrom(tmp.pts[tmp.pts.length - 1], p, ev.shiftKey && tmp.pts.length);
    cur = p; toolPoint(p); return;
  }
  const g = hitGrip(w);
  if (g) { const e = selEnts()[0]; drag = { type: 'grip', g, id: e.id, orig: [clone(e)], moved: false }; return; }
  const el = ev.target.closest && ev.target.closest('[data-id]');
  const e = el && byId(el.dataset.id);
  if (e && !locked(e)) {
    if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { sel.has(e.id) ? sel.delete(e.id) : sel.add(e.id); panels(); render(); return; }
    if (!sel.has(e.id)) { sel = new Set([e.id]); panels(); }
    const S = selEnts(), anchor = e.pts ? { x: e.pts[0][0], y: e.pts[0][1] } : { x: e.x, y: e.y };
    drag = { type: 'move', p0: w, anchor, orig: S.map(clone), moved: false, alt: ev.altKey };
    render(); return;
  }
  if (!ev.shiftKey && sel.size) { sel.clear(); panels(); }
  drag = { type: 'box', p0: w, add: ev.shiftKey }; cur = w; render();
});
function restore(orig) { for (const o of orig) { const i = doc.ents.findIndex(e => e.id === o.id); if (i >= 0) doc.ents[i] = clone(o); } }
svg.addEventListener('pointermove', ev => {
  if (pointers.has(ev.pointerId)) pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    view.x -= (cx - pinch.cx) / view.k; view.y -= (cy - pinch.cy) / view.k;
    zoomAt(cx, cy, d / (pinch.d || d)); pinch = { d, cx, cy }; return;
  }
  const w = toWorld(ev);
  if (drag && drag.type === 'pan') {
    if (Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) > 3) drag.moved = true;
    view.x = drag.vx - (ev.clientX - drag.sx) / view.k; view.y = drag.vy - (ev.clientY - drag.sy) / view.k; render(); return;
  }
  if (drag && drag.type === 'move') {
    if (!drag.moved && Math.hypot(w.x - drag.p0.x, w.y - drag.p0.y) * view.k < 4) return;
    if (!drag.moved && drag.alt) { // Alt-drag leaves a copy behind
      drag.orig.forEach(o => { const c = clone(o); c.id = uid(); doc.ents.push(c); });
    }
    drag.moved = true;
    let t = snapPoint({ x: drag.anchor.x + w.x - drag.p0.x, y: drag.anchor.y + w.y - drag.p0.y }, { skip: sel });
    if (ev.shiftKey) t = orthoFrom([drag.anchor.x, drag.anchor.y], t, true);
    restore(drag.orig);
    selEnts().forEach(e => moveEnt(e, t.x - drag.anchor.x, t.y - drag.anchor.y));
    cur = w; coords(t); render(); return;
  }
  if (drag && drag.type === 'grip') {
    drag.moved = true; restore(drag.orig);
    const e = byId(drag.id), g = drag.g;
    if (g.type === 'pt') { const p = snapPoint(w, { skip: sel }); e.pts[g.i] = [R(p.x), R(p.y)]; }
    else if (g.type === 'rot') { let a = deg(Math.atan2(w.x - e.x, -(w.y - e.y))); if (!ev.shiftKey) a = Math.round(a / 5) * 5; e.rot = a; log('Rotation ' + Math.round(a) + '°'); }
    else if (g.type === 'radius') {
      const a0 = rad(e.rot || 0), proj = (w.x - e.x) * Math.sin(a0) - (w.y - e.y) * Math.cos(a0);
      const d = e.straight ? proj : Math.hypot(w.x - e.x, w.y - e.y);
      e.r = clamp(Math.round((d - 0.5) / 0.05) * 0.05, e.straight ? 0 : 0.8, 60); e.r = R(e.r); log('Radius ' + fmt(e.r) + ' m');
    } else if (g.type === 'count') {
      const a0 = rad(e.rot || 0);
      let n;
      if (e.straight) n = Math.round(2 * Math.abs((w.x - e.x) * Math.cos(a0) + (w.y - e.y) * Math.sin(a0)) / e.pitch) + 1;
      else { let th = Math.atan2(w.x - e.x, -(w.y - e.y)) - a0; th = Math.atan2(Math.sin(th), Math.cos(th)); n = Math.round(2 * Math.abs(th) * e.r / e.pitch) + 1; }
      setRowN(e, n); log(e.n + ' chairs');
    }
    cur = w; render(); return;
  }
  if (drag && drag.type === 'box') { cur = w; render(); return; }
  let p = tool === 'select' || tool === 'pan' ? w : snapPoint(w);
  if (tool !== 'select' && tool !== 'pan') p = orthoFrom(tmp.pts[tmp.pts.length - 1], p, ev.shiftKey && tmp.pts.length);
  cur = p; coords(p);
  if (tool !== 'select' && tool !== 'pan') render();
});
function endPointer(ev) {
  pointers.delete(ev.pointerId);
  if (pointers.size < 2) pinch = null;
  if (!drag) return;
  const d = drag; drag = null;
  if (d.type === 'pan') { if (!d.moved && d.button === 2) { if (tmp.pts.length) finishTool(); else if (tool !== 'select') setTool('select'); } return; }
  if (d.type === 'move' || d.type === 'grip') { if (d.moved) commit(); else render(); panels(); return; }
  if (d.type === 'box') {
    const w = toWorld(ev), x0 = Math.min(d.p0.x, w.x), x1 = Math.max(d.p0.x, w.x), y0 = Math.min(d.p0.y, w.y), y1 = Math.max(d.p0.y, w.y);
    if ((x1 - x0) * view.k > 4 || (y1 - y0) * view.k > 4) {
      const crossing = w.x < d.p0.x;
      for (const e of doc.ents) {
        if (!visible(e) || locked(e)) continue;
        const b = bbox([e]);
        const inside = b.x0 >= x0 && b.x1 <= x1 && b.y0 >= y0 && b.y1 <= y1, touch = b.x1 >= x0 && b.x0 <= x1 && b.y1 >= y0 && b.y0 <= y1;
        if (crossing ? touch : inside) sel.add(e.id);
      }
    }
    panels(); render();
  }
}
svg.addEventListener('pointerup', endPointer);
svg.addEventListener('pointercancel', endPointer);
svg.addEventListener('dblclick', () => { if (tool === 'pline') { tmp.pts.pop(); finishTool(); } });
svg.addEventListener('wheel', ev => { ev.preventDefault(); zoomAt(ev.clientX, ev.clientY, Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0015))); }, { passive: false });
function coords(p) { $('#coords').textContent = `X ${fmt(p.x).padStart(7)}  Y ${fmt(-p.y).padStart(7)}`; }

/* ---------- keyboard ---------- */
window.addEventListener('keydown', ev => {
  if (!$('#modal').hidden) { if (ev.key === 'Escape') closeModal(); return; }
  if (!$('#wiz').hidden) { if (ev.key === 'Escape') closeWizard(); return; }
  const t = ev.target, inCmd = t === cmdIn, inField = /INPUT|TEXTAREA|SELECT/.test(t.tagName) && !inCmd;
  if (inField) return;
  const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
  if (mod) {
    if (k === 'z') { ev.preventDefault(); ev.shiftKey ? redo() : undo(); }
    else if (k === 'y') { ev.preventDefault(); redo(); }
    else if (k === 'd') { ev.preventDefault(); duplicate(); }
    else if (k === 'a' && !(inCmd && cmdIn.value)) { ev.preventDefault(); runCommand('ALL'); }
    else if (k === 'c' && !(inCmd && cmdIn.value)) { clip = selEnts().map(clone); if (clip.length) log(`Copied ${clip.length}`); }
    else if (k === 'v' && clip.length && !(inCmd && cmdIn.value)) { ev.preventDefault(); const ns = new Set(); clip.forEach(c => { const e = clone(c); moveEnt(e, 0.5, 0.5); ns.add(add(e, true).id); }); clip = clip.map(c => { const e = clone(c); moveEnt(e, 0.5, 0.5); return e; }); sel = ns; commit(); }
    else if (k === 's') { ev.preventDefault(); saveFilePlan(); }
    return;
  }
  if (ev.key === 'Escape') { cmdIn.value = ''; if (tool !== 'select') setTool('select'); else { sel.clear(); panels(); render(); } return; }
  if (ev.key === 'Enter') { if (inCmd || t === document.body || t === svg) { const v = cmdIn.value; cmdIn.value = ''; runCommand(v); setPrompt(); } return; }
  if (inCmd && cmdIn.value) return;
  if (ev.key === 'Delete' || (ev.key === 'Backspace' && !inCmd)) { ev.preventDefault(); erase(); return; }
  if (ev.key.startsWith('Arrow')) { const s = set.step * (ev.shiftKey ? 10 : 1); ev.preventDefault(); nudge(ev.key === 'ArrowLeft' ? -s : ev.key === 'ArrowRight' ? s : 0, ev.key === 'ArrowUp' ? -s : ev.key === 'ArrowDown' ? s : 0); return; }
  if (ev.key === 'F3') { ev.preventDefault(); toggle('osnap'); return; }
  if (ev.key === 'F7') { ev.preventDefault(); toggle('grid'); return; }
  if (ev.key === 'F8') { ev.preventDefault(); toggle('ortho'); return; }
  if (ev.key === 'F9') { ev.preventDefault(); toggle('snap'); return; }
  if (ev.key === '[' || ev.key === ']') { ev.preventDefault(); const a = ev.key === ']' ? 15 : -15; if (placing) { placing.rot = (placing.rot + a) % 360; render(); } else rotateSel(a); return; }
  if (ev.key.length === 1 && !inCmd) cmdIn.focus();
});

/* ---------- settings / toggles ---------- */
function saveSet() { try { localStorage.setItem(LS_SET, JSON.stringify(set)); } catch (e) { /* ignore */ } }
function toggle(k) { set[k] = !set[k]; saveSet(); syncToggles(); render(); log(k.toUpperCase() + (set[k] ? ' on' : ' off')); }
function syncToggles() {
  $('#tgGrid').classList.toggle('on', set.grid); $('#tgSnap').classList.toggle('on', set.snap);
  $('#tgOrtho').classList.toggle('on', set.ortho); $('#tgOsnap').classList.toggle('on', set.osnap);
  $('#snapStep').value = String(set.step);
}

/* ---------- panels ---------- */
const field = (label, html) => `<div class="f"><label>${label}</label>${html}</div>`;
const numIn = (id, v, step, min) => `<input type="number" id="p_${id}" data-k="${id}" value="${v}" step="${step || 0.05}"${min != null ? ` min="${min}"` : ''}>`;
const colourIn = (v, auto) => `<span style="display:flex;gap:4px"><input type="color" id="p_color" data-k="color" value="${v || '#8a96a3'}" style="flex:1;padding:0;height:26px"><button type="button" data-act="nocolor" title="Use the automatic colour">${auto || 'Auto'}</button></span>`;
function panels() {
  $('#btnUndo').disabled = hi <= 0; $('#btnRedo').disabled = hi >= hist.length - 1;
  propsPanel(); venuePanel(); syncRiserSel(); layersPanel(); inventoryPanel();
}
function propsPanel() {
  const S = selEnts(), el = $('#props');
  if (!S.length) { el.innerHTML = `<div class="empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l6 16 2.5-6.5L20 10z"/></svg><span>${set.adv ? 'Nothing selected. Click an object, or drag a box around several. Drag left to right to pick what is fully inside the box, right to left to pick everything the box touches.' : 'Click a chair, a row or an instrument on the stage to change it here. Drag it to move it.'}</span></div>`; return; }
  let h = '';
  if (S.length === 1) {
    const e = S[0];
    if (e.t === 'row') {
      const span = e.straight ? null : deg((e.n - 1) * e.pitch / e.r);
      h += `<p class="muted">Row of ${e.n}. Drag the round handle to change the radius and the square handle to add or remove chairs.</p>`;
      h += field('Chairs', numIn('n', e.n, 1, 1)) + field(e.straight ? 'Distance (m)' : 'Radius (m)', numIn('r', e.r, 0.05, 0)) + field('Spacing (m)', numIn('pitch', e.pitch, 0.05, 0.3)) + field('Turn (°)', numIn('rot', R(e.rot || 0), 1));
      h += field('Shape', `<select id="p_straight" data-k="straight"><option value="0"${e.straight ? '' : ' selected'}>Arc</option><option value="1"${e.straight ? ' selected' : ''}>Straight</option></select>`);
      h += field('Seat', `<select id="p_seat" data-k="seat">${[['chair', 'Chair'], ['stool', 'Stool'], ['person', 'Standing'], ['none', 'No seat (stands only)']].map(([v, n]) => `<option value="${v}"${e.seat === v ? ' selected' : ''}>${n}</option>`).join('')}</select>`);
      h += field('Stands', `<select id="p_stands" data-k="stands">${(e.standN ? [['set', e.standN + ' spread along the row']] : []).concat([['none', 'None'], ['each', 'One each'], ['desk', 'One per pair']]).map(([v, n]) => `<option value="${v}"${(e.standN ? 'set' : e.stands) === v ? ' selected' : ''}>${n}</option>`).join('')}</select>`);
      h += field('Stand gap (m)', numIn('standGap', e.standGap == null ? 0.65 : e.standGap, 0.05, 0.2));
      h += field('Colour', colourIn(e.color, 'By label'));
      h += `<div class="f"><label class="full" for="p_labels">Labels, one per line, left to right as the conductor sees them</label><textarea id="p_labels" data-k="labels" spellcheck="false">${esc((e.labels || []).join('\n'))}</textarea></div>`;
      if (span != null && span > 200) h += `<p class="note warn">This row wraps ${Math.round(span)}° around the podium. Reduce the chairs or increase the radius.</p>`;
      h += `<div class="btnrow"><button data-act="rowBehind">Add row behind</button><button data-act="explode">Explode</button></div>`;
    } else if (e.t === 'item') {
      const K = KINDS[e.kind] || KINDS.rect, arc = K.shape === 'arcriser';
      h += `<p class="muted">${esc(K.name)}</p>`;
      h += field(K.shape === 'text' ? 'Text' : 'Label', `<input type="text" id="p_label" data-k="label" value="${esc(e.label || '')}" maxlength="60">`);
      if (K.shape === 'text') h += field('Height (m)', numIn('d', e.d, 0.05, 0.05));
      else h += field(arc ? 'Span (°)' : 'Width (m)', numIn('w', e.w, arc ? 5 : 0.05, 0.05)) + field('Depth (m)', numIn('d', e.d, 0.05, 0.05)) + (arc ? field('Inner radius', numIn('r', e.r, 0.1, 0.5)) : '');
      h += field('X (m)', numIn('x', R(e.x), 0.05)) + field('Y upstage (m)', numIn('yy', R(-e.y), 0.05)) + field('Turn (°)', numIn('rot', R(e.rot || 0), 5));
      h += field('Colour', colourIn(e.color));
    } else {
      const L = e.t === 'arc' ? null : e.pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - e.pts[i][0], p[1] - e.pts[i][1]), 0);
      h += `<p class="muted">${{ line: 'Line', pline: 'Polyline', arc: 'Arc', dim: 'Dimension' }[e.t]}${L != null ? ', ' + fmt(L) + ' m' : ''}. Drag the square handles to reshape.</p>`;
      if (e.t === 'dim') h += field('Offset (m)', numIn('off', e.off == null ? 0.5 : e.off, 0.1));
      h += field('Colour', colourIn(e.color));
    }
  } else {
    h += `<p class="muted">${S.length} objects selected.</p>`;
    h += field('Label all', `<input type="text" id="p_label" data-k="label" value="" maxlength="60" placeholder="Type to relabel">`) + field('Colour', colourIn(''));
  }
  h += `<div class="btnrow"><button data-act="rl">Turn −15°</button><button data-act="rr">Turn +15°</button><button data-act="dup">Duplicate</button><button data-act="mirror">Mirror copy</button><button data-act="flip">Flip</button><button data-act="del">Delete</button></div>`;
  el.innerHTML = h;
}
$('#props').addEventListener('change', ev => {
  const k = ev.target.dataset.k; if (!k) return;
  const S = selEnts(), v = ev.target.value;
  for (const e of S) {
    if (k === 'label') { if (e.t === 'row') e.labels = Array(e.n).fill(v); else if (e.t === 'item') e.label = v; }
    else if (k === 'color') e.color = v;
    else if (k === 'labels') e.labels = v.split('\n').map(s => s.trim()).slice(0, e.n);
    else if (k === 'n') setRowN(e, num(v, e.n));
    else if (k === 'straight') e.straight = v === '1';
    else if (k === 'stands') { if (v !== 'set') { delete e.standN; e.stands = v; } } else if (k === 'seat') e[k] = v;
    else if (k === 'yy') e.y = -num(v, -e.y);
    else if (k === 'pitch') e.pitch = clamp(num(v, e.pitch), 0.3, 5);
    else if (k === 'r') e.r = clamp(num(v, e.r), e.straight ? 0 : 0.5, 80);
    else if (k === 'w' || k === 'd') e[k] = clamp(num(v, e[k]), 0.05, 360);
    else e[k] = num(v, e[k] || 0);
  }
  commit();
});
$('#props').addEventListener('click', ev => {
  const a = ev.target.dataset.act; if (!a) return;
  if (a === 'nocolor') { selEnts().forEach(e => delete e.color); commit(); }
  else if (a === 'rl') rotateSel(-15); else if (a === 'rr') rotateSel(15);
  else if (a === 'dup') duplicate(); else if (a === 'mirror') mirror(true); else if (a === 'flip') mirror(false);
  else if (a === 'del') erase(); else if (a === 'explode') explode();
  else if (a === 'rowBehind') { const e = selEnts()[0], c = clone(e); c.r = R(e.r + 1.3); setRowN(c, e.straight ? e.n : Math.round(e.n * c.r / e.r)); add(c); commit(); }
});
function venuePanel() {
  const v = venueOf(), el = $('#venueInfo'); let h = '';
  if (v.id === 'custom') {
    const c = doc.custom;
    h += '<p class="muted">A quick stage for this plan only. All sizes in metres.</p>';
    h += field('Front width', `<input type="number" id="v_front" data-v="front" value="${c.front}" step="0.1" min="1">`) + field('Rear width', `<input type="number" id="v_rear" data-v="rear" value="${c.rear}" step="0.1" min="1">`) + field('Depth', `<input type="number" id="v_depth" data-v="depth" value="${c.depth}" step="0.1" min="1">`) + field('Front curve', `<input type="number" id="v_bow" data-v="bow" value="${c.bow}" step="0.1" min="0" title="How far the front edge bulges towards the audience at the centre">`);
    h += '<div class="btnrow"><button data-vact="saveas">Save as a named stage</button></div>';
  } else if (isMine(v.id)) {
    const facts = [['Downstage width', v.front + ' m'], ['Upstage width', v.curve ? 'Curved back' : v.rear + ' m'], ['Depth', v.depth + ' m']];
    if (v.bow > 0) facts.push(['Front curve', v.bow + ' m']);
    if (v.height) facts.push(['Stage height', v.height + ' m']);
    if (v.seats) facts.push(['Seats', v.seats]);
    h += `<dl class="facts">${facts.map(([k, t]) => `<dt>${esc(k)}</dt><dd>${esc(t)}</dd>`).join('')}</dl>`;
    if (v.notes) h += `<p class="note" style="white-space:pre-wrap">${esc(v.notes)}</p>`;
    h += `<p class="note">You entered these figures${v.source ? '. Source: ' + (/^https:\/\/\S+$/.test(v.source) ? `<a href="${esc(v.source)}" target="_blank" rel="noopener">${esc(v.source)}</a>` : esc(v.source)) : ''}. The stage is saved in this browser and inside any plan that uses it.</p>`;
    h += '<div class="btnrow"><button data-vact="edit">Edit stage</button><button data-vact="delete">Delete stage</button></div>';
  } else {
    h += `<dl class="facts">${v.facts.map(([k, t]) => `<dt>${esc(k)}</dt><dd>${esc(t)}</dd>`).join('')}</dl>`;
    h += `<p class="note warn">${esc(v.note)}</p>`;
    h += `<p class="note">Source: ${v.src.filter(u => u.startsWith('https://')).map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(v.srcLabel)}</a>`).join(', ')}. Venues update their specs, so confirm with the venue before the day.</p>`;
  }
  if (v.risers) h += `<p class="note"><b>Risers.</b> ${esc(v.risers)}</p>`;
  { const tiers = new Set(doc.ents.filter(e => e.t === 'row' && !e.straight).map(e => Math.round(e.r * 2))).size, has = doc.ents.some(e => e.auto), hh = doc.ents.some(e => e.house);
    if (tiers > 1 || has || v.houseRisers) h += `<div class="f" style="margin-top:8px"><label for="v_risers">Rows on risers</label><select id="v_risers"><option value="0">None, flat floor</option>${[1, 2, 3].filter(n => n < tiers).map(n => `<option value="${n}">Back ${n === 1 ? 'row' : n + ' rows'}</option>`).join('')}${tiers > 1 ? `<option value="${tiers - 1}">Every row except the front</option>` : ''}</select></div>` + (v.houseRisers ? `<div class="btnrow"><button data-vact="house">${hh ? "Hide the hall's risers" : "Show the hall's risers"}</button></div>` : ''); }
  h += `<label class="layer"><input type="checkbox" id="v_dims"${doc.stageDims ? ' checked' : ''}> <span>Show stage dimensions</span></label>`;
  el.innerHTML = h;
}
$('#venueInfo').addEventListener('change', ev => {
  if (ev.target.id === 'v_dims') { doc.stageDims = ev.target.checked; commit(); return; }
  if (ev.target.id === 'v_risers') { const n = parseInt(ev.target.value, 10) || 0; doc.riserRows = n; addRowRisers(n); commit(); log(n ? 'Risers added under the back rows. Each shows its height. Click one to change it.' : 'Risers removed.'); return; }
  const k = ev.target.dataset.v; if (!k) return;
  doc.custom[k] = clamp(num(ev.target.value, doc.custom[k]), k === 'bow' ? 0 : 1, k === 'bow' ? 10 : 100); commit();
});
$('#venueInfo').addEventListener('click', ev => {
  const a = ev.target.dataset.vact; if (!a) return;
  if (a === 'house') { if (doc.ents.some(e => e.house)) doc.ents = doc.ents.filter(e => !e.house); else addHouseRisers(); commit(); return; }
  if (a === 'saveas') stageDialog(Object.assign({}, doc.custom, { rear: doc.custom.rear }));
  else if (a === 'edit') stageDialog(venueOf());
  else if (a === 'delete') {
    const v = venueOf();
    openModal('Delete this stage?', `<p>"${esc(v.name)}" is removed from your stage list. This plan keeps the same outline as an unnamed custom stage.</p>`, [{ label: 'Cancel' }, { label: 'Delete stage', primary: true, fn: () => {
      myStages = myStages.filter(m => m.id !== v.id); saveStages();
      doc.custom = { front: v.front, rear: v.curve ? v.front : v.rear, depth: v.depth, bow: v.bow || 0 }; doc.venue = 'custom'; delete doc.venueData;
      fillVenueSel(); syncHeader(); commit();
    } }]);
  }
});
/* Add or edit a stage from its tech specs. Saved in this browser and carried inside the plan. */
function stageDialog(v) {
  v = v || {};
  const editing = isMine(v.id || ''), n = (id, label, val, extra) => `<div class="f"><label for="${id}">${label}</label><input type="number" id="${id}" value="${val == null ? '' : val}" step="0.01" min="0" ${extra || ''}></div>`;
  openModal(editing ? 'Edit stage' : 'Add a stage from its tech specs', `<p class="muted">Copy the figures from the venue's technical rider. All sizes in metres. Only the name, front width and depth are needed.</p>
    <div class="f"><label for="s_name">Stage name</label><input type="text" id="s_name" maxlength="60" value="${esc(editing ? v.name : '')}" placeholder="For example: School hall, main stage"></div>
    ${n('s_front', 'Front width (downstage edge)', v.front)}
    <div class="f"><label for="s_shape">Back of stage</label><select id="s_shape"><option value="straight">Straight back wall</option><option value="curve"${v.curve ? ' selected' : ''}>Curved back (semi-circular platform)</option></select></div>
    ${n('s_rear', 'Rear width (upstage edge)', v.curve ? '' : v.rear, 'placeholder="Same as front"')}
    ${n('s_depth', 'Depth at the centre line', v.depth)}
    ${n('s_bow', 'Front curve', v.bow || 0, 'title="How far the front edge bulges towards the audience at the centre. 0 for a straight edge."')}
    ${n('s_xoff', 'Centre line offset', v.xoff || 0, 'min="-20" title="If the centre line is not in the middle of the stage: how far the middle of the stage sits to the right of the centre line"')}
    ${n('s_height', 'Stage height above the floor', v.height || '', 'placeholder="Optional"')}
    <div class="f"><label for="s_seats">Seats in the hall</label><input type="text" id="s_seats" maxlength="40" value="${esc(v.seats || '')}" placeholder="Optional"></div>
    <div class="f"><label for="s_source">Where the figures came from</label><input type="text" id="s_source" maxlength="300" value="${esc(v.source || '')}" placeholder="Tech rider name and date, or a link"></div>
    <div class="f"><label class="full" for="s_notes">Notes: risers, pit, doors, piano, load-in</label><textarea id="s_notes" maxlength="1500" style="font-family:inherit">${esc(v.notes || '')}</textarea></div>
    <p id="s_err" class="note warn" hidden></p>`,
    [{ label: 'Cancel' }, { label: editing ? 'Save changes' : 'Add stage', primary: true, fn: () => {
      const g = id => $('#' + id).value.trim(), f = id => parseFloat(g(id));
      const name = g('s_name'), front = f('s_front'), depth = f('s_depth'), curve = g('s_shape') === 'curve';
      const fail = m => { const e = $('#s_err'); e.textContent = m; e.hidden = false; return false; };
      if (!name) return fail('Give the stage a name so you can find it in the list.');
      if (!(front >= 1 && front <= 100)) return fail('Enter the front width in metres, between 1 and 100.');
      if (!(depth >= 1 && depth <= 100)) return fail('Enter the depth in metres, between 1 and 100.');
      let rear = f('s_rear'); if (!(rear > 0)) rear = front; if (rear > 100) return fail('The rear width looks too large. Enter it in metres.');
      const st = { id: editing ? v.id : 'my-' + uid(), name, front: R(front), rear: curve ? R(front) : R(rear), depth: R(depth), bow: clamp(f('s_bow') || 0, 0, 20), xoff: clamp(f('s_xoff') || 0, -20, 20) };
      if (curve) st.curve = 'halfEllipse';
      if (f('s_height') > 0) st.height = R(f('s_height'));
      if (g('s_seats')) st.seats = g('s_seats'); if (g('s_source')) st.source = g('s_source'); if (g('s_notes')) st.notes = g('s_notes');
      const i = myStages.findIndex(m => m.id === st.id); if (i >= 0) myStages[i] = st; else myStages.push(st);
      saveStages(); doc.venue = st.id; doc.venueData = clone(st);
      fillVenueSel(); syncHeader(); commit(); fit(); log(`Stage "${name}" saved. It is in the Stage list under My stages.`);
    } }]);
  modalDone = syncHeader;
  const sync = () => { $('#s_rear').disabled = $('#s_shape').value === 'curve'; }; $('#s_shape').onchange = sync; sync();
}
function fillVenueSel() {
  const o = v => `<option value="${esc(v.id)}">${esc(v.name)}</option>`;
  $('#venueSel').innerHTML = `<option value="__add">+ Add a stage from its tech specs…</option>` + (myStages.length ? `<optgroup label="My stages">${myStages.map(o).join('')}</optgroup>` : '') + `<optgroup label="Singapore venues">${SP_VENUES.map(o).join('')}</optgroup><option value="custom">Quick custom stage (this plan only)</option>`;
}
function syncRiserSel() { const s = $('#v_risers'); if (s) { const n = doc.ents.filter(e => e.auto).length; s.value = [...s.options].some(o => +o.value === n) ? n : (n ? s.options[s.options.length - 1].value : 0); } }
function layersPanel() {
  $('#layers').innerHTML = LAYERS.map(l => { const s = doc.layers[l.id]; return `<div class="layer"><span>${l.name}</span><button data-l="${l.id}" data-p="v" class="${s.v ? 'on' : ''}" title="Show or hide">${s.v ? 'shown' : 'hidden'}</button><button data-l="${l.id}" data-p="l" class="${s.l ? 'on' : ''}" title="Lock so it cannot be selected or moved">${s.l ? 'locked' : 'lock'}</button></div>`; }).join('');
}
$('#layers').addEventListener('click', ev => {
  const l = ev.target.dataset.l; if (!l) return;
  const s = doc.layers[l]; s[ev.target.dataset.p] = !s[ev.target.dataset.p];
  doc.ents.forEach(e => { if (layerOf(e) === l && (!s.v || s.l)) sel.delete(e.id); });
  commit();
});
function inventory() {
  const kit = {}, players = {}; let nPlayers = 0;
  const bump = (o, k, n) => { o[k] = (o[k] || 0) + (n || 1); };
  for (const e of doc.ents) {
    if (e.t === 'row') {
      const S = rowSeats(e);
      if (KINDS[e.seat]) bump(kit, KINDS[e.seat].name, e.n);
      if (S.stands.length) bump(kit, 'Music stand', S.stands.length);
      S.seats.forEach(p => { if (e.seat !== 'none') nPlayers++; if (p.label) bump(players, p.label); });
    } else if (e.t === 'item') {
      const K = KINDS[e.kind]; if (!K || K.hidden || K.shape === 'zone') continue;
      bump(kit, K.name);
      if (/chair|stool|person/.test(K.shape)) { nPlayers++; if (e.label) bump(players, e.label); }
    }
  }
  return { kit, players, nPlayers };
}
const fullName = k => SP_NAMES[k] || k;
function inventoryPanel() {
  const I = inventory(), kit = Object.entries(I.kit), pl = Object.entries(I.players);
  if (!kit.length) { $('#inventory').innerHTML = '<div class="empty"><span>Nothing on stage yet. Use Set up my group, or add chairs and equipment from the left. The counts for your stage crew appear here.</span></div>'; return; }
  let h = `<table class="inv"><tr class="head"><td>Players and singers</td><td>${I.nPlayers}</td></tr>` + pl.map(([k, n]) => `<tr><td><i style="background:${spSectionColour(k)}"></i>${esc(fullName(k))}${SP_NAMES[k] && SP_NAMES[k] !== k ? ` <small>${esc(k)}</small>` : ''}</td><td>${n}</td></tr>`).join('');
  h += '<tr class="head"><td>Equipment to set out</td><td></td></tr>' + kit.map(([k, n]) => `<tr><td>${esc(k)}</td><td>${n}</td></tr>`).join('') + '</table>';
  $('#inventory').innerHTML = h;
}

/* ---------- modal, menus ---------- */
let modalDone = null;
function openModal(title, body, buttons) {
  $('#modalTitle').textContent = title; $('#modalBody').innerHTML = body;
  const b = $('#modalBtns'); b.innerHTML = '';
  (buttons || [{ label: 'Close' }]).forEach(o => { const x = document.createElement('button'); x.textContent = o.label; if (o.primary) x.className = 'primary'; x.onclick = () => { if (!o.fn || o.fn() !== false) closeModal(); }; b.appendChild(x); });
  $('#modal').hidden = false;
  const f = $('#modalBody').querySelector('input,select,textarea'); if (f) f.focus();
}
function closeModal() { $('#modal').hidden = true; $('#modalBody').innerHTML = ''; if (modalDone) { const f = modalDone; modalDone = null; f(); } svg.focus(); }
$('#modal').addEventListener('pointerdown', ev => { if (ev.target === $('#modal')) closeModal(); });
$('#modalBody').addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { const p = $('#modalBtns .primary'); if (p) { ev.preventDefault(); p.click(); } } });
function askText(v, done) {
  openModal('Text', `<input type="text" id="m_text" value="${esc(v)}" maxlength="80" style="width:100%" placeholder="For example: Soloist, Choir risers, Door">`, [{ label: 'Cancel' }, { label: 'Add text', primary: true, fn: () => done($('#m_text').value.trim()) }]);
}
/* ---------- guided setup ---------- */
const W = { step: 0, group: null, counts: {}, size: 1, formation: 'choir', conductor: true, piano: true, risers: 0, venue: null, own: { name: '', w: '', d: '' }, title: '' };
const wizSections = () => (SP_ENSEMBLES.find(e => e.id === (W.group === 'choir' ? W.formation : W.group)) || { sections: [] }).sections;
const wizTotal = () => wizSections().reduce((n, [k]) => n + (/Timp|Harp|SYFP/.test(k) ? 0 : (W.counts[k] || 0)), 0);
function miniIcon(g) {
  let h = '<svg viewBox="0 0 56 44" aria-hidden="true"><path d="M4 40h48" stroke="currentColor" stroke-width="1.5" opacity=".35" stroke-linecap="round"/>';
  if (!g.rows.length) return h + '<rect x="8" y="8" width="40" height="28" rx="3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 3" opacity=".6"/></svg>';
  const cols = ['#3f7fd0', '#2fa37f', '#dd8a36', '#cf4d55'];
  g.rows.forEach((n, i) => { for (let j = 0; j < n; j++) {
    let x, y;
    if (g.flat) { x = 28 + (j - (n - 1) / 2) * 5.2; y = 30 - i * 8; }
    else { const r = 9 + i * 7.5, a = Math.PI * (0.12 + 0.76 * (n === 1 ? 0.5 : j / (n - 1))); x = 28 - r * Math.cos(a); y = 38 - r * Math.sin(a); }
    h += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.1" fill="${cols[i % 4]}"/>`;
  } });
  return h + (g.conductor ? '<rect x="25.5" y="35.5" width="5" height="5" rx="1" fill="currentColor"/>' : '') + '</svg>';
}
function openWizard() {
  Object.assign(W, { step: 0, group: null, counts: {}, size: 1, risers: 0, title: '', venue: venueOf().id === 'custom' ? '__own' : venueOf().id });
  if (W.venue === '__own') W.own = { name: '', w: doc.custom.front, d: doc.custom.depth };
  $('#coach').hidden = true; $('#wiz').hidden = false; wizRender();
}
function closeWizard() { $('#wiz').hidden = true; set.welcomed = true; saveSet(); svg.focus(); }
function wizPickGroup(id) {
  W.group = id; W.size = 1; W.counts = {};
  const g = SP_GROUPS.find(x => x.id === id); W.conductor = !!g.conductor; W.piano = true;
  wizSections().forEach(([k, d]) => W.counts[k] = d);
  if (id === 'syfband') { W.venue = 'ucc-hba'; W.risers = 0; }
}
function wizScale(f) {
  W.size = f;
  wizSections().forEach(([k, d]) => W.counts[k] = /Timp|Harp/.test(k) ? d : Math.max(d ? 1 : 0, Math.round(d * f)));
}
function wizRender() {
  const blank = W.group === 'blank', names = ['Your group', 'Your players', 'Your stage'];
  $('#wizSteps').innerHTML = names.map((n, i) => (blank && i === 1) ? '' : `<li class="${i === W.step ? 'on' : i < W.step ? 'done' : ''}"><i>${blank && i === 2 ? 2 : i + 1}</i><span>${n}</span></li>`).join('');
  const body = $('#wizBody'); let h = '';
  if (W.step === 0) {
    h = `<h2 id="wizTitle">What are you setting up?</h2><p class="lead">Answer three quick questions and the chairs, stands and instruments are laid out on the stage for you, to scale. You can move anything afterwards.</p>
      <div class="cards">${SP_GROUPS.map(g => `<button class="card" data-g="${g.id}" aria-pressed="${W.group === g.id}">${miniIcon(g)}<span><b>${esc(g.title)}</b><small>${esc(g.blurb)}</small></span></button>`).join('')}</div>`;
    if (doc.ents.length && !/^Example:/.test(doc.title || '')) h += '<p class="hint">This replaces the chairs and instruments on your current plan. Undo brings them back.</p>';
  } else if (W.step === 1) {
    const g = SP_GROUPS.find(x => x.id === W.group), secs = wizSections();
    h = W.group === 'syfband' ? `<h2 id="wizTitle">The fixed seating</h2><p class="lead">These are the chairs set out on stage for SYF 2027 concert bands, from the published summary of the guidelines. Change a number only if the info pack sent to your school says something different.</p>` : `<h2 id="wizTitle">Who is performing?</h2><p class="lead">Set how many people play each instrument in your ${esc(g.title.toLowerCase())}. Not sure yet? Pick a rough size and fine-tune later.</p>`;
    if (secs.length > 1 && W.group !== 'syfband') h += `<div class="sizes"><span>Rough size</span>${[['Small', 0.6], ['Medium', 1], ['Large', 1.4]].map(([n, f]) => `<button class="chip" data-size="${f}" aria-pressed="${W.size === f}">${n}</button>`).join('')}</div>`;
    if (W.group === 'choir') h += `<div class="sizes"><span>Arrangement</span><button class="chip" data-form="choir" aria-pressed="${W.formation === 'choir'}">Sopranos, altos, tenors, basses side by side</button><button class="chip" data-form="choir2" aria-pressed="${W.formation === 'choir2'}">Sopranos and altos in front, men behind</button></div>`;
    h += '<div class="fams">' + SP_FAMILIES.map(([fam, keys]) => { const mine = secs.filter(([k]) => keys.includes(k)); if (!mine.length) return '';
      return `<div class="fam"><h3>${fam}</h3>${mine.map(([k]) => `<div class="stepper"><i style="background:${spSectionColour(k)}"></i><label for="w_${k}">${esc(fullName(k))}</label><button data-step="-1" data-k="${k}" aria-label="One fewer: ${esc(fullName(k))}">−</button><input id="w_${k}" type="number" inputmode="numeric" min="0" max="200" value="${W.counts[k]}" data-k="${k}"><button data-step="1" data-k="${k}" aria-label="One more: ${esc(fullName(k))}">+</button></div>`).join('')}</div>`; }).join('') + '</div>';
    h += `<div class="extras"><label class="check"><input type="checkbox" id="w_cond"${W.conductor ? ' checked' : ''}> Add a conductor's podium and music stand</label>${W.group === 'choir' ? `<label class="check"><input type="checkbox" id="w_piano"${W.piano ? ' checked' : ''}> Add a grand piano for the accompanist</label>` : ''}${/bigband|chamber|syfband/.test(W.group) ? '' : `<label class="check" for="w_risers" style="flex-wrap:wrap">Risers (raised platforms)<select id="w_risers" style="min-height:36px">${[[0, 'None, everyone on the flat floor'], [1, 'Back row raised'], [2, 'Back 2 rows raised'], [3, 'Back 3 rows raised'], [99, 'Every row except the front, stepping up']].map(([n, t]) => `<option value="${n}"${W.risers === n ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`}${W.group === 'bigband' ? '<p class="muted">Piano, drum kit, bass amp and guitar amp are added for the rhythm section.</p>' : ''}</div>`;
  } else {
    const row = (id, name, size) => `<button class="venue" data-v="${esc(id)}" aria-pressed="${W.venue === id}"><span class="dot"></span><b>${esc(name)}</b><small>${esc(size)}</small></button>`;
    const sz = v => `${v.front} m wide, ${v.depth} m deep`;
    h = `<h2 id="wizTitle">Where are you performing?</h2><p class="lead">Pick the stage so the plan is drawn to its real size. The sizes come from each venue's published technical sheet.</p><div class="venues">`;
    h += row('__own', 'My venue is not listed, or I am not sure yet', 'Type a size');
    if (W.venue === '__own') h += `<div class="ownstage"><label>Name of the stage<input type="text" id="w_oname" maxlength="60" value="${esc(W.own.name)}" placeholder="For example: School hall"></label><label>Width in metres<input type="number" id="w_ow" min="1" max="100" step="0.1" value="${esc(W.own.w)}" placeholder="14"></label><label>Depth in metres<input type="number" id="w_od" min="1" max="100" step="0.1" value="${esc(W.own.d)}" placeholder="10"></label><p>Width is side to side as the audience sees it. Depth is front edge to back wall. Leave them empty for a typical 14 by 10 metre stage and change it later.</p></div>`;
    if (myStages.length) h += '</div><p class="vgroup">Stages you added</p><div class="venues">' + myStages.map(v => row(v.id, v.name, sz(v))).join('');
    h += '</div><p class="vgroup">Singapore venues</p><div class="venues">' + SP_VENUES.map(v => row(v.id, v.name, sz(v))).join('') + '</div>';
    h += `<div class="named"><label>Name this plan (optional)<input type="text" id="w_title" maxlength="80" value="${esc(W.title)}" placeholder="For example: March concert"></label></div><p id="w_err" class="werr" hidden></p>`;
  }
  body.innerHTML = h; body.scrollTop = 0;
  $('#wizBack').hidden = W.step === 0;
  $('#wizNext').textContent = W.step === 2 ? 'Build my stage plan' : 'Next';
  $('#wizNext').disabled = W.step === 0 && !W.group;
  wizNote();
}
function wizNote() { $('#wizNote').textContent = W.step === 1 ? `${wizTotal()} ${W.group === 'syfband' ? 'chairs' : 'performers'}` : W.step === 0 && !W.group ? 'Pick one to continue' : ''; }
function wizKeep() {
  const g = id => { const e = $('#' + id); return e ? e.value.trim() : null; };
  if (g('w_title') != null) W.title = g('w_title');
  if (g('w_oname') != null) W.own = { name: g('w_oname'), w: g('w_ow'), d: g('w_od') };
}
$('#wizBody').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.g) { wizPickGroup(b.dataset.g); wizRender(); $('#wizNext').focus(); }
  else if (b.dataset.size) { wizScale(parseFloat(b.dataset.size)); wizRender(); }
  else if (b.dataset.form) { W.formation = b.dataset.form; wizRender(); }
  else if (b.dataset.step) { const k = b.dataset.k; W.counts[k] = clamp((W.counts[k] || 0) + parseInt(b.dataset.step, 10), 0, 200); $('#w_' + k).value = W.counts[k]; W.size = 0; document.querySelectorAll('[data-size]').forEach(c => c.setAttribute('aria-pressed', 'false')); wizNote(); }
  else if (b.dataset.v) { wizKeep(); W.venue = b.dataset.v; wizRender(); const sel = $('#wizBody [aria-pressed="true"].venue'); if (sel) sel.scrollIntoView({ block: 'nearest' }); if (W.venue === '__own') $('#w_oname').focus(); }
});
$('#wizBody').addEventListener('input', ev => {
  const t = ev.target;
  if (t.dataset.k) { W.counts[t.dataset.k] = clamp(parseInt(t.value, 10) || 0, 0, 200); wizNote(); }
  else if (t.id === 'w_cond') W.conductor = t.checked; else if (t.id === 'w_piano') W.piano = t.checked; else if (t.id === 'w_risers') W.risers = parseInt(t.value, 10) || 0;
});
$('#wizBody').addEventListener('dblclick', ev => { if (ev.target.closest('.card') && W.group) $('#wizNext').click(); });
$('#wizBack').onclick = () => { wizKeep(); W.step = W.step === 2 && W.group === 'blank' ? 0 : W.step - 1; wizRender(); };
$('#wizNext').onclick = () => {
  if (W.step === 0) { W.step = W.group === 'blank' ? 2 : 1; wizRender(); return; }
  if (W.step === 1) { W.step = 2; wizRender(); return; }
  wizKeep();
  if (W.venue === '__own') {
    const w = parseFloat(W.own.w), d = parseFloat(W.own.d), fail = m => { const e = $('#w_err'); e.textContent = m; e.hidden = false; e.scrollIntoView({ block: 'nearest' }); };
    if ((W.own.w && !(w >= 1 && w <= 100)) || (W.own.d && !(d >= 1 && d <= 100))) return fail('Enter the width and depth in metres, between 1 and 100.');
    if (W.own.name && w && d) { const st = { id: 'my-' + uid(), name: W.own.name, front: R(w), rear: R(w), depth: R(d), bow: 0, xoff: 0 }; myStages.push(st); saveStages(); doc.venue = st.id; doc.venueData = clone(st); fillVenueSel(); }
    else { doc.venue = 'custom'; delete doc.venueData; doc.custom = { front: w || 14, rear: w || 14, depth: d || 10, bow: 0 }; }
  } else { doc.venue = W.venue; const m = myStages.find(x => x.id === W.venue); if (m) doc.venueData = clone(m); else delete doc.venueData; }
  const g = SP_GROUPS.find(x => x.id === W.group);
  if (W.group === 'blank') { doc.ents = doc.ents.filter(e => !(e.t === 'row' || (e.t === 'item' && /seating|stands|instruments/.test(layerOf(e))) || (e.t === 'item' && /podium|condstand/.test(e.kind)) || e.auto)); sel.clear(); }
  else {
    buildEnsemble(W.group === 'choir' ? W.formation : W.group, W.counts, true);
    if (!W.conductor) doc.ents = doc.ents.filter(e => !(e.t === 'item' && /podium|condstand/.test(e.kind)));
    if (W.group === 'choir' && !W.piano) doc.ents = doc.ents.filter(e => !(e.t === 'item' && e.kind === 'grand'));
    if (W.risers) { const tiers = new Set(doc.ents.filter(e => e.t === 'row' && !e.straight).map(e => Math.round(e.r * 2))).size; addRowRisers(Math.min(W.risers, Math.max(tiers - 1, 1))); }
  }
  doc.title = W.title || (W.group === 'blank' ? '' : g.title);
  syncHeader(); commit(); closeWizard(); fit();
  requestAnimationFrame(() => showCoach(g));
};
$('#wizClose').onclick = closeWizard;
$('#wiz').addEventListener('pointerdown', ev => { if (ev.target === $('#wiz')) closeWizard(); });
function showCoach(g) {
  const I = inventory(), v = venueOf(), blank = g.id === 'blank';
  const nr = doc.ents.filter(e => e.auto).length, rz = nr ? ` ${nr} riser ${nr === 1 ? 'tier' : 'tiers'} drawn under the back rows.` : '';
  const syf = g.id === 'syfband';
  const sum = blank ? `Empty stage: ${esc(v.name)}.` : syf ? `${I.nPlayers} chairs set out on ${esc(v.name)} in the SYF 2027 fixed layout.` : `${I.nPlayers} performers placed on ${esc(v.name)}.${rz}`;
  const off = lastOff ? `<p class="note warn"><b>${lastOff} ${lastOff === 1 ? 'position does' : 'positions do'} not fit</b> on this stage (ringed in pink). Drag them in, set up a smaller group, or pick a bigger stage.</p>` : '';
  $('#coach').innerHTML = `<h3>${blank ? 'Your stage is ready' : 'Your plan is ready'}</h3><p class="sum">${sum}</p>${syf ? '<p class="note warn"><b>Chair and stand numbers are the published ones.</b> Where each row sits, the spacing and the riser sizes are estimates. Check them against the official stage plan.</p>' : ''}${off}
    <ol><li>${blank ? 'Pick chairs or equipment on the left, then click the stage to put them down.' : 'Drag any chair, row or instrument to move it.'}</li><li>Click something to change it on the right: number of chairs, labels, size.</li><li>Press Download for a picture to send to your venue or crew.</li></ol>
    <div class="btnrow"><button data-coach="redo">Change my answers</button><button data-coach="ok" class="primary">Got it</button></div>`;
  $('#coach').hidden = false;
  hint(blank ? 'Pick something on the left, then click the stage to place it.' : 'Drag things to move them. Click one to change it on the right.');
}
$('#coach').addEventListener('click', ev => { const a = ev.target.dataset.coach; if (!a) return; $('#coach').hidden = true; if (a === 'redo') { const keep = { group: W.group, counts: Object.assign({}, W.counts), size: W.size }; openWizard(); if (keep.group) { Object.assign(W, keep); wizRender(); } } });

function help() {
  openModal('How Stage Planner works', `<ol class="guide">
    <li><span class="n">1</span><span><b>Set up my group</b>Answer three questions: what kind of group, how many on each instrument, and which stage. The plan is drawn for you, to scale.</span></li>
    <li><span class="n">2</span><span><b>Move things around</b>Drag a chair, a row or an instrument. Click one to change it on the right. A row has two handles: one changes how wide the curve is, the other adds or removes chairs.</span></li>
    <li><span class="n">3</span><span><b>Add what is missing</b>Pick a piano, riser, timpani or anything else from the left, then click the stage to put it down.</span></li>
    <li><span class="n">4</span><span><b>Check it fits</b>Anything outside the stage edge is ringed in pink. The list on the right counts chairs, stands and players for your crew.</span></li>
    <li><span class="n">5</span><span><b>Download</b>Save a picture or a PDF to send to the venue. Your plan is also saved in this browser as you work.</span></li>
  </ol>
  <p class="muted">Handy: scroll to zoom, drag with the right mouse button to slide the view, Ctrl+Z to undo, Delete to remove what is selected. The short labels on chairs (Vn1, Tpt and so on) are spelled out in the list on the right.</p>
  <details${set.adv ? ' open' : ''}><summary>Drafting commands and shortcuts (Advanced tools)</summary><div class="help">
  <h3>Draw (type, then Enter)</h3><dl><dt>L</dt><dd>Line</dd><dt>PL</dt><dd>Polyline. Enter to finish, C to close</dd><dt>REC</dt><dd>Rectangle</dd><dt>C</dt><dd>Circle</dd><dt>A</dt><dd>Arc through 3 points</dd><dt>T</dt><dd>Text</dd><dt>DIM</dt><dd>Dimension between 2 points</dd><dt>DI</dt><dd>Measure a distance</dd><dt>ROW</dt><dd>Add a row of chairs</dd></dl>
  <h3>Typed points</h3><dl><dt>3,2</dt><dd>3 m right of centre, 2 m upstage</dd><dt>@1,0.5</dt><dd>Relative to the last point</dd><dt>@2&lt;45</dt><dd>2 m at 45°</dd><dt>2.5</dt><dd>2.5 m towards the cursor</dd></dl>
  <h3>Edit</h3><dl><dt>E / Del</dt><dd>Erase selection</dd><dt>CO / Ctrl+D</dt><dd>Duplicate</dd><dt>Alt+drag</dt><dd>Drag a copy</dd><dt>MI</dt><dd>Mirror a copy across the centre line</dd><dt>FLIP</dt><dd>Flip across the centre line</dd><dt>RO 30</dt><dd>Rotate 30°</dd><dt>[ ]</dt><dd>Rotate 15° left or right</dd><dt>M 1,0.5</dt><dd>Move by a typed distance</dd><dt>Arrows</dt><dd>Nudge one snap step (Shift x10)</dd><dt>X</dt><dd>Explode a row into single chairs</dd><dt>Ctrl+Z / Y</dt><dd>Undo, redo</dd><dt>Ctrl+C / V</dt><dd>Copy, paste</dd></dl>
  <h3>View and aids</h3><dl><dt>Wheel / pinch</dt><dd>Zoom</dd><dt>Right or middle drag</dt><dd>Pan</dd><dt>Z</dt><dd>Zoom to fit</dd><dt>F7</dt><dd>Grid</dd><dt>F9</dt><dd>Snap to grid</dd><dt>F8</dt><dd>Ortho (or hold Shift)</dd><dt>F3</dt><dd>Snap to object points</dd><dt>Enter</dt><dd>Repeat the last command</dd><dt>Esc</dt><dd>Cancel</dd></dl>
  </div></details>`, [{ label: 'Set up my group', fn: () => { setTimeout(openWizard, 0); } }, { label: 'Close', primary: true }]);
}
function setMode(adv) {
  set.adv = adv; saveSet(); document.body.classList.toggle('simple', !adv);
  const b = $('#btnMode'); b.textContent = adv ? 'Back to simple view' : 'Advanced tools'; b.setAttribute('aria-pressed', String(adv));
  b.title = adv ? 'Hide the drafting tools' : 'Show drawing tools, layers, snapping and the command line';
  if (!adv && !/select|pan|text|measure|place/.test(tool)) setTool('select');
  propsPanel(); render();
}
function showMenu(anchor, items) {
  const m = $('#menu'); m.innerHTML = '';
  items.forEach(it => { if (!it) { m.appendChild(document.createElement('hr')); return; } const b = document.createElement('button'); b.textContent = it[0]; if (it[2]) { const sm = document.createElement('small'); sm.textContent = it[2]; b.appendChild(sm); } b.onclick = () => { m.hidden = true; it[1](); }; m.appendChild(b); });
  m.hidden = false; const r = anchor.getBoundingClientRect();
  m.style.top = r.bottom + 4 + 'px'; m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px';
}
document.addEventListener('pointerdown', ev => { const m = $('#menu'); if (!m.hidden && !m.contains(ev.target) && !ev.target.closest('.menu-btn')) m.hidden = true; });

/* ---------- files and export ---------- */
function fileBase() { return (doc.title || 'stage-plan').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'stage-plan'; }
function saveFile(name, data, mime) {
  if (inArtifact) {
    if (!dl) { log('Saving files is not available in this view. Open the page in a browser to export.'); return; }
    dl.save({ filename: name, data }).then(() => log('Saved ' + name)).catch(e => log(e && e.code === 'declined' ? 'Save cancelled.' : 'Could not save the file' + (e && e.message ? ': ' + e.message : '.')));
    return;
  }
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000); log('Saved ' + name);
}
function saveFilePlan() { saveFile(fileBase() + '.json', JSON.stringify(doc, null, 1), 'application/json'); }
function loadDoc(d) { doc = fixDoc(d); sel.clear(); hist = []; hi = -1; syncHeader(); commit(); fit(); }
$('#fileIn').addEventListener('change', ev => {
  const f = ev.target.files[0]; if (!f) return;
  f.text().then(t => { const d = JSON.parse(t); if (!d || !Array.isArray(d.ents)) throw new Error('not a plan'); loadDoc(d); log('Opened ' + f.name); })
    .catch(() => log('That file is not a Stage Planner plan. Choose a .json file saved from this app.'));
  ev.target.value = '';
});
function readPlans() { try { return JSON.parse(localStorage.getItem(LS_PLANS) || '{}') || {}; } catch (e) { return {}; } }
function plansDialog() {
  const draw = () => {
    const P = readPlans(), names = Object.keys(P).sort();
    $('#m_plans').innerHTML = names.length ? names.map(n => `<div><span>${esc(n)}</span><button data-open="${esc(n)}">Open</button><button data-rm="${esc(n)}">Delete</button></div>`).join('') : '<p class="muted">No plans saved in this browser yet.</p>';
  };
  openModal('Plans saved in this browser', `<p class="muted">These stay on this device only. Use File, Save plan file to keep a copy you can send or back up.</p>
    <div class="f"><label for="m_name">Save current as</label><span style="display:flex;gap:4px"><input type="text" id="m_name" value="${esc(doc.title || '')}" maxlength="60" style="flex:1"><button type="button" id="m_save" class="tb primary">Save</button></span></div><div id="m_plans" class="plans"></div>`);
  draw();
  $('#m_save').onclick = () => { const n = $('#m_name').value.trim(); if (!n) return; const P = readPlans(); P[n] = doc; try { localStorage.setItem(LS_PLANS, JSON.stringify(P)); log('Saved "' + n + '" in this browser'); } catch (e) { log('This browser would not store the plan. Save a plan file instead.'); } draw(); };
  $('#m_plans').onclick = ev => {
    const o = ev.target.dataset.open, r = ev.target.dataset.rm, P = readPlans();
    if (o && P[o]) { closeModal(); loadDoc(P[o]); log('Opened "' + o + '"'); }
    if (r) { delete P[r]; try { localStorage.setItem(LS_PLANS, JSON.stringify(P)); } catch (e) { /* ignore */ } draw(); }
  };
}
function exportSVGString() {
  const T = THEMES.paper, W = 1400, H = 990, TB = 118, M = 24, b = drawingBounds();
  const k = Math.min((W - 2 * M) / (b.x1 - b.x0), (H - TB - 2 * M) / (b.y1 - b.y0));
  const tx = W / 2 - ((b.x0 + b.x1) / 2) * k, ty = (H - TB) / 2 - ((b.y0 + b.y1) / 2) * k;
  const I = inventory(), v = venueOf(), date = new Date().toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric' });
  const bar = [1, 2, 5, 10].find(m => m * k >= 70) || 10, y = H - TB;
  const t = (x, yy, s, size, o) => `<text x="${x}" y="${yy}" font-family="${T.font}" font-size="${size}" fill="${(o && o.fill) || '#111'}"${o && o.bold ? ' font-weight="700"' : ''}${o && o.end ? ' text-anchor="end"' : ''}>${esc(s)}</text>`;
  const kit = Object.entries(I.kit).map(([n, c]) => `${n} ${c}`), lines = []; let line = '';
  kit.forEach(s => { if ((line + s).length > 95) { lines.push(line); line = ''; } line += (line ? '  ·  ' : '') + s; }); if (line) lines.push(line);
  const size = stageSize(v);
  let tb = `<rect x="${M}" y="${y}" width="${W - 2 * M}" height="${TB - M}" fill="#fff" stroke="#111" stroke-width="1.5"/><line x1="${W - 330}" y1="${y}" x2="${W - 330}" y2="${H - M}" stroke="#111"/>`;
  tb += t(M + 14, y + 30, doc.title || 'Stage plan', 22, { bold: true }) + t(M + 14, y + 52, `${v.name}  ·  ${size}`, 13);
  lines.slice(0, 2).forEach((s, i) => { tb += t(M + 14, y + 72 + i * 16, s, 11.5, { fill: '#333' }); });
  tb += t(W - 316, y + 24, `${I.nPlayers} players and singers`, 13, { bold: true }) + t(W - 316, y + 42, date, 12) + t(W - 316, y + 84, 'Sizes in metres. Check against the venue\'s technical rider.', 10, { fill: '#555' });
  tb += `<rect x="${W - 316}" y="${y + 52}" width="${bar * k / 2}" height="6" fill="#111"/><rect x="${W - 316 + bar * k / 2}" y="${y + 52}" width="${bar * k / 2}" height="6" fill="#fff" stroke="#111"/>` + t(W - 316 + bar * k + 8, y + 59, `${bar} m`, 11);
  const save = sel; sel = new Set();
  const body = sceneSVG(T, k, { sel: false }); sel = save;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#fff"/><g transform="translate(${R(tx)} ${R(ty)}) scale(${R(k)})">${body}</g>${tb}</svg>`;
}
function exportPNG() {
  const s = exportSVGString(), url = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })), img = new Image();
  img.onload = () => { const c = document.createElement('canvas'); c.width = 2800; c.height = 1980; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(b => b ? saveFile(fileBase() + '.png', b, 'image/png') : log('Could not make the PNG.'), 'image/png'); render(); };
  img.onerror = () => { URL.revokeObjectURL(url); log('Could not make the PNG. Try Export SVG instead.'); };
  img.src = url;
}
function printPlan() { $('#printSheet').innerHTML = exportSVGString(); render(); setTimeout(() => window.print(), 50); }
function newPlan() {
  openModal('Start a new plan?', '<p>The current plan is cleared. Save it first if you want to keep it. You can still undo straight after.</p>', [{ label: 'Cancel' }, { label: 'Start new plan', primary: true, fn: () => { const keep = doc.venue, cu = doc.custom; doc.ents = []; doc.title = ''; doc.venue = keep; doc.custom = cu; sel.clear(); syncHeader(); commit(); fit(); } }]);
}

/* ---------- chrome ---------- */
const ICON = {
  select: '<path d="M5 3l6 16 2.5-6.5L20 10z"/>', pan: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  line: '<path d="M4 20L20 4"/><circle cx="4" cy="20" r="1.6"/><circle cx="20" cy="4" r="1.6"/>', pline: '<path d="M3 19l6-10 5 6 7-11"/>',
  rect: '<rect x="4" y="6" width="16" height="12"/>', circle: '<circle cx="12" cy="12" r="8"/>', arc: '<path d="M4 18A10 10 0 0 1 20 18"/>',
  text: '<path d="M5 6h14M12 6v13"/>', dim: '<path d="M4 8v10M20 8v10M4 13h16M7 10l-3 3 3 3M17 10l3 3-3 3"/>', measure: '<path d="M3 15L15 3l6 6L9 21zM7 13l2 2M10 10l2 2M13 7l2 2"/>',
  mirror: '<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 7L4 17h5zM15 7l5 10h-5z"/>', rotl: '<path d="M5 12a7 7 0 1 0 2-5M5 4v4h4"/>', rotr: '<path d="M19 12a7 7 0 1 1-2-5M19 4v4h-4"/>',
  dup: '<rect x="8" y="8" width="12" height="12"/><path d="M4 16V4h12"/>', del: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>'
};
function buildTools() {
  const T = [['select', 'Select and move (Esc)', 'Select'], ['pan', 'Slide the view', 'Move view'], null, ['line', 'Line (L)'], ['pline', 'Polyline (PL)'], ['rect', 'Rectangle (REC)'], ['circle', 'Circle (C)'], ['arc', 'Arc (A)'], ['text', 'Add a text label (T)', 'Label'], null, ['dim', 'Dimension (DIM)'], ['measure', 'Measure a distance (DI)', 'Measure'], null];
  const A = [['rotl', 'Turn left 15° ([)', () => rotateSel(-15), 'Turn left'], ['rotr', 'Turn right 15° (])', () => rotateSel(15), 'Turn right'], ['mirror', 'Mirror a copy across the centre line (MI)', () => mirror(true)], ['dup', 'Make a copy (Ctrl+D)', () => duplicate(), 'Copy'], ['del', 'Delete what is selected (Del)', () => erase(), 'Delete']];
  const el = $('#tools');
  const mk = (id, title, label) => { const b = document.createElement('button'); b.title = title; b.setAttribute('aria-label', title); b.innerHTML = `<svg viewBox="0 0 24 24">${ICON[id]}</svg>` + (label ? `<span>${label}</span>` : ''); if (!label) b.className = 'adv'; el.appendChild(b); return b; };
  let lastHr = null;
  T.forEach(t => { if (!t) { lastHr = document.createElement('hr'); el.appendChild(lastHr); return; } const b = mk(t[0], t[1], t[2]); b.dataset.tool = t[0]; b.onclick = () => setTool(t[0]); });
  el.querySelectorAll('hr')[1].className = 'adv';
  A.forEach(t => { mk(t[0], t[1], t[3]).onclick = t[2]; });
}
function buildLibrary(q) {
  q = (q || '').toLowerCase(); const groups = {};
  Object.entries(KINDS).forEach(([id, K]) => { if (K.hidden || (q && !K.name.toLowerCase().includes(q) && !K.group.toLowerCase().includes(q))) return; (groups[K.group] = groups[K.group] || []).push([id, K]); });
  $('#libList').innerHTML = Object.entries(groups).map(([g, list]) => `<h3>${esc(g)}</h3>` + list.map(([id, K]) => `<button class="lib-item" data-kind="${id}"><span>${esc(K.name)}</span><small>${K.shape === 'arcriser' ? K.w + '°' : K.w + ' x ' + K.d}</small></button>`).join('')).join('') || '<p class="muted">Nothing matches that search.</p>';
}
$('#libList').addEventListener('click', ev => {
  const b = ev.target.closest('.lib-item'); if (!b) return;
  const k = b.dataset.kind, K = KINDS[k];
  if (K.shape === 'arcriser') { const c = rowCentre(); add({ t: 'item', kind: k, x: c.x, y: c.y, rot: 0, w: K.w, d: K.d, r: K.r }); setTool('select'); commit(); log('Curved riser added around the podium. Set its radius, depth and span in Properties.'); }
  else { setTool('place', k); log(`Click on the stage to place: ${K.name}`); }
  $('#leftPanel').classList.remove('show');
});
function syncHeader() { $('#planTitle').value = doc.title || ''; if (isMine(doc.venue) && !$('#venueSel').querySelector(`option[value="${doc.venue}"]`)) fillVenueSel(); $('#venueSel').value = venueOf().id; }
function wire() {
  fillVenueSel();
  $('#venueSel').onchange = ev => {
    if (ev.target.value === '__add') { stageDialog(); return; }
    doc.venue = ev.target.value; const m = myStages.find(x => x.id === doc.venue);
    if (m) doc.venueData = clone(m); else delete doc.venueData;
    commit(); fit(); log('Stage: ' + venueOf().name);
  };
  $('#planTitle').onchange = ev => { doc.title = ev.target.value.trim(); commit(); };
  $('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo; $('#btnEnsemble').onclick = openWizard; $('#btnMode').onclick = () => setMode(!set.adv); $('#btnHelp').onclick = help; $('#btnAddRow').onclick = addRow;
  $('#btnDownload').onclick = ev => showMenu(ev.currentTarget, [['Picture (.png)', exportPNG, 'Best for sending by email or chat']].concat(inArtifact ? [] : [['Print or save as PDF', printPlan, 'A4 landscape with title and equipment list']]).concat([['Drawing (.svg)', () => { saveFile(fileBase() + '.svg', exportSVGString(), 'image/svg+xml'); render(); }, 'Stays sharp at any size'], null, ['Plan file (.json)', saveFilePlan, 'To open and keep editing later, or share with a colleague']]));
  $('#btnFile').onclick = ev => showMenu(ev.currentTarget, [['Start again with the guided setup', openWizard], ['Clear the stage', newPlan], null, ['Open a plan file…', () => $('#fileIn').click()], ['Plans saved in this browser…', plansDialog]]);
  $('#zIn').onclick = () => { const r = svg.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.25); };
  $('#zOut').onclick = () => { const r = svg.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 0.8); };
  $('#zFit').onclick = fit;
  $('#tgGrid').onclick = () => toggle('grid'); $('#tgSnap').onclick = () => toggle('snap'); $('#tgOrtho').onclick = () => toggle('ortho'); $('#tgOsnap').onclick = () => toggle('osnap');
  $('#snapStep').onchange = ev => { set.step = parseFloat(ev.target.value); saveSet(); };
  $('#libSearch').oninput = ev => buildLibrary(ev.target.value);
  $('#btnLeft').onclick = () => { $('#leftPanel').classList.toggle('show'); $('#rightPanel').classList.remove('show'); };
  $('#btnRight').onclick = () => { $('#rightPanel').classList.toggle('show'); $('#leftPanel').classList.remove('show'); };
  let lastW = 0;
  new ResizeObserver(() => { const w = wrap.clientWidth; if (lastW && Math.abs(w - lastW) / lastW > 0.25) fit(); else render(); lastW = w; }).observe(wrap);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

function start(hot) {
  try { set = Object.assign(set, JSON.parse(localStorage.getItem(LS_SET) || '{}')); } catch (e) { /* ignore */ }
  let saved = hot && hot.doc;
  if (!saved) { try { saved = JSON.parse(localStorage.getItem(LS_CUR) || 'null'); } catch (e) { saved = null; } }
  loadStages(); buildTools(); buildLibrary(''); wire(); syncToggles();
  if (saved && Array.isArray(saved.ents)) doc = fixDoc(saved);
  else { doc = blankDoc(); doc.title = 'Example: symphony orchestra'; buildEnsemble('orchestra'); }
  syncHeader(); setTool('select'); commit(); setMode(!!set.adv);
  requestAnimationFrame(fit);
  log('Ready. Press Set up my group to lay out a stage, or drag things to move them. Type HELP for commands.');
  hint('Drag things to move them. Click one to change it on the right.');
  if (!set.welcomed) openWizard();
  if (inArtifact) window.claude.use('downloads').then(d => { dl = d; }).catch(() => {});
  const h = window.claude && window.claude.hot; if (h && h.snapshot) h.snapshot(() => ({ doc }));
}
const hot = window.claude && window.claude.hot;
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
