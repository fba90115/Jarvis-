'use strict';

/* global STARTER_FOODS, HAWKER_FOODS, ACTIVITIES */

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const { attrs, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
  node.append(...kids.filter((k) => k != null));
  return node;
};
const svgEl = (tag, attrs = {}, text) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  return node;
};

const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
const KCAL_PER_KG = 7700; // rough energy in a kilogram of body fat
const OFF = 'https://world.openfoodfacts.org';
const OFF_FIELDS = 'code,product_name,brands,nutriments,serving_size,serving_quantity';

// ---------- dates ----------
const pad = (n) => String(n).padStart(2, '0');
const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dkey(d); };
const today = () => dkey(new Date());
const fmtDay = (k, opts = { day: 'numeric', month: 'short' }) => fromKey(k).toLocaleDateString(undefined, opts);

// ---------- numbers ----------
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const int = (n) => Math.round(n).toLocaleString();
const one = (n) => (Math.round(n * 10) / 10).toLocaleString(undefined, { maximumFractionDigits: 1 });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- state ----------
const LEGACY_KEY = 'jf.state'; // diary from before accounts existed
const blank = () => ({
  v: 1,
  savedAt: 0,
  profile: null,
  goals: { kcal: 2000, p: 125, c: 225, f: 67, water: 2000 },
  foods: [],
  recents: [],
  days: {},
  weights: [],
});
let state = blank();

// ---------- account and sync ----------
// The diary lives in the signed-in person's row in Supabase. A copy is kept in
// this browser so the app opens offline; it's removed on sign out.
const cfg = window.FUEL_CONFIG || {};
const sb = cfg.url && cfg.key && window.supabase ? window.supabase.createClient(cfg.url, cfg.key) : null;
let user = null;
let pulled = false; // true once we've seen the server copy, so we never overwrite it blind
let pushTimer = 0;
let pushing = null;
let dirty = false;

const cacheKey = () => `jf.state.${user.id}`;
const readLocal = (key) => {
  try {
    const raw = JSON.parse(localStorage.getItem(key));
    return raw && raw.v === 1 ? Object.assign(blank(), raw) : null;
  } catch { return null; }
};
const writeLocal = () => {
  try { localStorage.setItem(cacheKey(), JSON.stringify(state)); } catch { /* storage blocked: the server copy still saves */ }
};
const setSync = (text) => { $('sync').textContent = text; };

function save() {
  if (!user) return;
  state.savedAt = Date.now();
  writeLocal();
  dirty = true;
  setSync('Saving\u2026');
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, 800);
}

async function push() {
  clearTimeout(pushTimer);
  if (!user || !dirty) return;
  if (pushing) { await pushing; return push(); }
  if (!pulled && !(await pull())) { setSync('Offline. Changes are kept on this device.'); return; }
  if (!user || !dirty) return;
  dirty = false;
  const uid0 = user.id;
  pushing = sb.from('user_data').upsert({ user_id: uid0, state, updated_at: new Date().toISOString() });
  const { error } = await pushing;
  pushing = null;
  if (!user || user.id !== uid0) return;
  if (error) { dirty = true; setSync('Offline. Changes are kept on this device.'); } else if (!dirty) setSync('Saved to your account');
}

// Fetch the server copy and keep whichever side changed last.
async function pull() {
  const uid0 = user.id;
  const { data, error } = await sb.from('user_data').select('state').eq('user_id', uid0).maybeSingle();
  if (!user || user.id !== uid0) return false;
  if (error) return false;
  pulled = true;
  const remote = data && data.state && data.state.v === 1 ? Object.assign(blank(), data.state) : null;
  if (remote && remote.savedAt >= state.savedAt) {
    state = remote; dirty = false; writeLocal(); render(); setSync('Saved to your account');
  } else if (state.savedAt > 0) {
    dirty = true;
  } else setSync('');
  return true;
}

async function enter(u) {
  if (user && user.id === u.id) return;
  user = u; pulled = false; dirty = false;
  state = readLocal(cacheKey()) || blank();
  $('auth').hidden = true; $('app').hidden = false;
  $('acctEmail').textContent = u.email || '';
  date = today();
  show('diary');
  setSync('Loading\u2026');
  checkPhotoAccess();
  loadShare();
  const ok = await pull();
  if (!user || user.id !== u.id) return;
  if (ok && state.savedAt === 0) {
    // Brand new account: adopt a diary kept on this device before accounts existed.
    const legacy = readLocal(LEGACY_KEY);
    if (legacy) {
      state = legacy;
      try { localStorage.removeItem(LEGACY_KEY); } catch { /* ignore */ }
      save(); render();
    }
  }
  if (!ok) setSync('Offline. Showing what\u2019s saved on this device.');
  else if (dirty) push();
}

function leave() {
  if (user) { try { localStorage.removeItem(cacheKey()); } catch { /* ignore */ } }
  clearTimeout(pushTimer);
  user = null; state = blank(); dirty = false; pulled = false;
  $('photoTab').hidden = true; resetPhoto();
  shareToken = null; renderShare();
  if (sheet.open) sheet.close();
  $('app').hidden = true;
  authMode('in');
}

window.addEventListener('online', () => { if (user) push(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && user) push(); });

const dayOf = (k) => state.days[k] || { meals: {}, exercise: [], water: 0 };
function editDay(k, fn) {
  const d = state.days[k] || { meals: {}, exercise: [], water: 0 };
  fn(d);
  const empty = !d.water && !d.exercise.length && MEALS.every(([m]) => !(d.meals[m] || []).length);
  if (empty) delete state.days[k]; else state.days[k] = d;
  save();
}

const entryTotals = (e) => {
  const k = e.factor * e.qty;
  return { kcal: e.food.kcal * k, p: e.food.p * k, c: e.food.c * k, f: e.food.f * k };
};
function dayTotals(k) {
  const d = dayOf(k);
  const t = { kcal: 0, p: 0, c: 0, f: 0, n: 0 };
  for (const [m] of MEALS) {
    for (const e of d.meals[m] || []) {
      const x = entryTotals(e);
      t.kcal += x.kcal; t.p += x.p; t.c += x.c; t.f += x.f; t.n += 1;
    }
  }
  t.ex = d.exercise.reduce((s, x) => s + x.kcal, 0);
  return t;
}
const latestWeight = () => (state.weights.length ? state.weights[state.weights.length - 1].kg : null);

// ---------- units for a food ----------
// Nutrition is stored per "base" (100 g for most foods, one serving for foods
// with no known weight). Each unit is a multiplier of that base.
function unitsOf(food) {
  const units = [];
  for (const s of food.servings || []) {
    if (food.baseG && s.g) units.push({ label: s.label, factor: s.g / food.baseG, qty: 1 });
  }
  if (food.baseG) units.push({ label: 'g', factor: 1 / food.baseG, qty: food.baseG });
  if (!food.baseG || food.baseLabel !== `${food.baseG} g`) units.unshift({ label: food.baseLabel, factor: 1, qty: 1 });
  return units;
}

// ---------- tabs ----------
let view = 'diary';
let date = today();

function show(v) {
  view = v;
  document.querySelectorAll('.tabs [role=tab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === v)));
  for (const name of ['diary', 'progress', 'me']) $(`view-${name}`).hidden = name !== v;
  render();
  window.scrollTo(0, 0);
}
document.querySelectorAll('.tabs [role=tab]').forEach((t) => t.addEventListener('click', () => show(t.dataset.view)));

function render() {
  if (view === 'diary') renderDiary();
  if (view === 'progress') renderProgress();
  if (view === 'me') renderMe();
  renderStreak();
}

function renderStreak() {
  let n = 0;
  let k = today();
  if (!dayTotals(k).n) k = addDays(k, -1); // today not logged yet doesn't break a streak
  while (dayTotals(k).n) { n += 1; k = addDays(k, -1); }
  $('streak').hidden = n < 2;
  $('streak').textContent = `${n} day streak`;
}

// ---------- diary ----------
function renderDiary() {
  const t = dayTotals(date);
  const g = state.goals;
  const isToday = date === today();
  $('dateLabel').textContent = isToday ? 'Today' : date === addDays(today(), -1) ? 'Yesterday'
    : fmtDay(date, { weekday: 'short', day: 'numeric', month: 'short' });
  $('datePick').value = date;
  $('setupNudge').hidden = !!state.profile;

  const left = g.kcal - t.kcal + t.ex;
  $('remaining').textContent = int(Math.abs(left));
  $('remainingLabel').textContent = left >= 0 ? 'kcal left' : 'kcal over';
  $('sumGoal').textContent = int(g.kcal);
  $('sumFood').textContent = int(t.kcal);
  $('sumEx').textContent = int(t.ex);
  const budget = g.kcal + t.ex;
  const frac = budget > 0 ? Math.min(1, t.kcal / budget) : 0;
  const C = 2 * Math.PI * 50;
  $('ringArc').style.strokeDasharray = `${frac * C} ${C}`;
  $('ringArc').classList.toggle('over', left < 0);

  const macros = [['Protein', t.p, g.p, 'p'], ['Carbs', t.c, g.c, 'c'], ['Fat', t.f, g.f, 'f']];
  $('macros').replaceChildren(...macros.map(([name, have, goal, cls]) => el('div', { className: 'macro' },
    el('div', { className: 'row' },
      el('span', {}, el('i', { className: `swatch ${cls}` }), name),
      el('span', { className: 'muted', textContent: `${int(have)} / ${int(goal)} g` })),
    el('div', { className: 'meter', attrs: { 'aria-hidden': 'true' } },
      el('span', { className: cls, style: `width:${goal > 0 ? Math.min(100, (have / goal) * 100) : 0}%` })))));

  const d = dayOf(date);
  $('meals').replaceChildren(...MEALS.map(([m, label]) => {
    const list = d.meals[m] || [];
    const kcal = list.reduce((s, e) => s + entryTotals(e).kcal, 0);
    const prev = (dayOf(addDays(date, -1)).meals[m] || []);
    return el('div', { className: 'card' },
      el('div', { className: 'row head' },
        el('h2', { textContent: label }),
        el('span', { className: 'muted', textContent: list.length ? `${int(kcal)} kcal` : '' })),
      el('ul', { className: 'list' }, ...list.map((e) => {
        const x = entryTotals(e);
        return el('li', {},
          el('button', { type: 'button', className: 'item', onclick: () => openDetail(e.food, m, e) },
            el('span', { className: 'item-main' },
              el('span', { className: 'item-name', textContent: e.food.name }),
              el('span', { className: 'muted small', textContent: `${amountText(e)} · P ${int(x.p)} · C ${int(x.c)} · F ${int(x.f)}` })),
            el('span', { className: 'item-kcal', textContent: int(x.kcal) })));
      })),
      el('div', { className: 'row gap' },
        el('button', { type: 'button', className: 'add', textContent: '+ Add food', onclick: () => openSheet(m) }),
        !list.length && prev.length ? el('button', {
          type: 'button', className: 'ghost', textContent: 'Copy yesterday',
          onclick: () => {
            editDay(date, (day) => { day.meals[m] = prev.map((e) => ({ ...e, id: uid() })); });
            render();
          },
        }) : null));
  }));

  $('exList').replaceChildren(...d.exercise.map((x) => el('li', {},
    el('div', { className: 'item static' },
      el('span', { className: 'item-main' },
        el('span', { className: 'item-name', textContent: x.name }),
        x.min ? el('span', { className: 'muted small', textContent: `${x.min} min` }) : null),
      el('span', { className: 'item-kcal', textContent: int(x.kcal) }),
      el('button', {
        type: 'button', className: 'ghost x', textContent: '✕', attrs: { 'aria-label': `Remove ${x.name}` },
        onclick: () => { editDay(date, (day) => { day.exercise = day.exercise.filter((y) => y.id !== x.id); }); render(); },
      })))));
  $('exTotal').textContent = t.ex ? `${int(t.ex)} kcal burned` : '';

  $('waterTotal').textContent = `${int(d.water)} / ${int(g.water)} ml`;
  $('waterBar').style.width = `${Math.min(100, (d.water / g.water) * 100)}%`;
}

function amountText(e) {
  const q = one(e.qty);
  return e.label === 'g' ? `${q} g` : `${q} × ${e.label}`;
}

$('prevDay').addEventListener('click', () => { date = addDays(date, -1); render(); });
$('nextDay').addEventListener('click', () => { date = addDays(date, 1); render(); });
$('datePick').addEventListener('change', (e) => { if (e.target.value) { date = e.target.value; render(); } });
$('goSetup').addEventListener('click', () => show('me'));

document.querySelectorAll('[data-water]').forEach((b) => b.addEventListener('click', () => {
  editDay(date, (d) => { d.water = Math.max(0, d.water + Number(b.dataset.water)); });
  render();
}));

// exercise form
$('exType').append(...ACTIVITIES.map(([name], i) => el('option', { value: String(i), textContent: name })));
function estimateBurn() {
  const [name, met] = ACTIVITIES[Number($('exType').value)];
  $('exName').hidden = met !== 0;
  $('exName').required = met === 0;
  const min = num($('exMin').value);
  const kg = latestWeight();
  if (met && min && kg) {
    $('exKcal').value = Math.round(met * kg * (min / 60));
    $('exHint').textContent = `Estimate for ${name.toLowerCase()} at ${one(kg)} kg. Change it if your watch says otherwise.`;
  } else if (met && min && !kg) {
    $('exHint').textContent = 'Log your weight on the Progress tab to get an estimate, or type the calories yourself.';
  }
}
$('exType').addEventListener('change', estimateBurn);
$('exMin').addEventListener('input', estimateBurn);
$('exForm').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const [name, met] = ACTIVITIES[Number($('exType').value)];
  const kcal = Math.round(num($('exKcal').value));
  if (kcal <= 0) return;
  const label = met === 0 ? $('exName').value.trim() : name;
  editDay(date, (d) => d.exercise.push({ id: uid(), name: label || 'Exercise', min: Math.round(num($('exMin').value)) || 0, kcal }));
  $('exMin').value = ''; $('exKcal').value = ''; $('exName').value = '';
  render();
});

// ---------- add food sheet ----------
const sheet = $('sheet');
let sheetMeal = 'breakfast';
let detailFood = null;
let detailEntry = null;
let detailUnits = [];

function openSheet(meal) {
  sheetMeal = meal;
  showPick();
  setPane('search');
  $('q').value = '';
  $('searchStatus').textContent = '';
  renderLocalResults('');
  if (!sheet.open) sheet.showModal();
}
function closeSheet() { stopCamera(); if (sheet.open) sheet.close(); }
function showPick() {
  $('pick').hidden = false; $('detail').hidden = true; $('sheetBack').hidden = true;
  $('sheetTitle').textContent = `Add to ${MEALS.find(([m]) => m === sheetMeal)[1].toLowerCase()}`;
}
$('sheetClose').addEventListener('click', closeSheet);
$('sheetBack').addEventListener('click', showPick);
sheet.addEventListener('close', stopCamera);
sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); });

const PANES = ['search', 'scan', 'photo', 'quick', 'new'];
function setPane(name) {
  document.querySelectorAll('#pickTabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pane === name)));
  for (const p of PANES) $(`pane-${p}`).hidden = p !== name;
  if (name !== 'scan') stopCamera();
  if (name === 'scan') {
    $('camBtn').hidden = !('BarcodeDetector' in window && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    $('scanStatus').textContent = $('camBtn').hidden
      ? 'This browser can’t scan with the camera, so type the number printed under the barcode.' : '';
  }
}
document.querySelectorAll('#pickTabs button').forEach((b) => b.addEventListener('click', () => setPane(b.dataset.pane)));

const sameFood = (a, b) => a.name === b.name && (a.brand || '') === (b.brand || '') && a.baseLabel === b.baseLabel;

function foodRow(food, tag) {
  const u = unitsOf(food)[0];
  return el('li', {},
    el('button', { type: 'button', className: 'item', onclick: () => openDetail(food, sheetMeal, null) },
      el('span', { className: 'item-main' },
        el('span', { className: 'item-name', textContent: food.name }),
        el('span', { className: 'muted small', textContent: [food.brand, u.label === 'g' ? `${u.qty} g` : u.label, tag].filter(Boolean).join(' · ') })),
      el('span', { className: 'item-kcal', textContent: int(food.kcal * u.factor * u.qty) })));
}

function renderLocalResults(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (f) => words.every((w) => `${f.name} ${f.brand || ''} ${f.alt || ''}`.toLowerCase().includes(w));
  const rows = [];
  const seen = [];
  const push = (list, tag, limit) => {
    let n = 0;
    for (const f of list) {
      if (n >= limit) break;
      if (!hit(f) || seen.some((s) => sameFood(s, f))) continue;
      seen.push(f); rows.push(foodRow(f, tag)); n += 1;
    }
  };
  push(state.recents, 'Recent', words.length ? 20 : 12);
  push(state.foods, 'My food', 30);
  if (words.length) { push(HAWKER_FOODS, 'Hawker', 30); push(STARTER_FOODS, '', 30); }
  $('results').replaceChildren(...rows);
  if (!words.length) {
    $('searchStatus').textContent = rows.length ? '' : 'Type a food, or press Search online for packaged products.';
  } else {
    $('searchStatus').textContent = rows.length ? '' : 'Nothing saved matches. Press Search online, or add it under New food.';
  }
}
$('q').addEventListener('input', (e) => renderLocalResults(e.target.value));

function fromOFF(p) {
  const n = p.nutriments || {};
  let kcal = n['energy-kcal_100g'];
  if (kcal == null && n.energy_100g != null) kcal = n.energy_100g / 4.184;
  if (kcal == null || !p.product_name) return null;
  const g = num(p.serving_quantity);
  return {
    name: p.product_name.trim(),
    brand: (p.brands || '').split(',')[0].trim(),
    kcal: num(kcal), p: num(n.proteins_100g), c: num(n.carbohydrates_100g), f: num(n.fat_100g),
    baseLabel: '100 g', baseG: 100,
    servings: g > 0 ? [{ label: `1 serving (${p.serving_size || `${g} g`})`, g }] : [],
    src: 'off', code: p.code,
  };
}

let searchSeq = 0;
$('searchForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const q = $('q').value.trim();
  if (q.length < 2) { $('searchStatus').textContent = 'Type at least two letters.'; return; }
  const seq = ++searchSeq;
  $('searchStatus').textContent = 'Searching Open Food Facts…';
  try {
    const url = `${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=25&fields=${OFF_FIELDS}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    if (seq !== searchSeq) return;
    const foods = (data.products || []).map(fromOFF).filter(Boolean);
    renderLocalResults(q);
    $('results').append(...foods.map((f) => foodRow(f, 'Open Food Facts')));
    $('searchStatus').textContent = foods.length
      ? `${foods.length} online result${foods.length > 1 ? 's' : ''}. Labels are entered by volunteers, so check them against the pack.`
      : 'No online match. Add it under New food.';
  } catch {
    if (seq !== searchSeq) return;
    $('searchStatus').textContent = navigator.onLine
      ? 'Open Food Facts didn’t answer. It limits how often you can search, so wait a minute and try again.'
      : 'You’re offline. Saved and recent foods still work.';
  }
});

// barcode
let stream = null;
let scanTimer = 0;
function stopCamera() {
  clearInterval(scanTimer); scanTimer = 0;
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  $('cam').hidden = true; $('cam').srcObject = null;
}
$('camBtn').addEventListener('click', async () => {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = $('cam');
    video.srcObject = stream; video.hidden = false;
    await video.play();
    const detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    $('scanStatus').textContent = 'Hold the barcode steady in the frame.';
    scanTimer = setInterval(async () => {
      try {
        const codes = await detector.detect(video);
        if (codes.length) { stopCamera(); lookupCode(codes[0].rawValue); }
      } catch { /* frame not ready */ }
    }, 350);
  } catch {
    stopCamera();
    $('scanStatus').textContent = 'Couldn’t open the camera. Allow camera access, or type the number instead.';
  }
});
$('codeForm').addEventListener('submit', (ev) => { ev.preventDefault(); lookupCode($('code').value.trim()); });

async function lookupCode(code) {
  $('scanStatus').textContent = `Looking up ${code}…`;
  try {
    const res = await fetch(`${OFF}/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`);
    const data = res.ok || res.status === 404 ? await res.json() : null;
    if (!data) throw new Error(String(res.status));
    const food = data.status === 1 ? fromOFF(data.product) : null;
    if (!food) {
      $('scanStatus').textContent = `No nutrition data for ${code} on Open Food Facts. Add it under New food.`;
      return;
    }
    $('scanStatus').textContent = '';
    openDetail(food, sheetMeal, null);
  } catch {
    $('scanStatus').textContent = navigator.onLine
      ? 'Open Food Facts didn’t answer. Try again in a minute.' : 'You’re offline, so barcodes can’t be looked up.';
  }
}

// photo estimate (only shown for accounts the server has switched it on for)
let photoRows = [];
async function photoCall(body) {
  const { data } = await sb.auth.getSession();
  const token = data && data.session ? data.session.access_token : '';
  const res = await fetch(`${cfg.url}/functions/v1/photo-estimate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: cfg.key, Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  let json = {};
  try { json = await res.json(); } catch { /* ignore */ }
  return { ok: res.ok, json };
}
async function checkPhotoAccess() {
  $('photoTab').hidden = true;
  if (!sb || !user) return;
  const uid0 = user.id;
  try {
    const { ok, json } = await photoCall({ check: true });
    if (user && user.id === uid0) $('photoTab').hidden = !(ok && json.allowed);
  } catch { /* offline: leave it hidden */ }
}
function shrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 1092 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}
function resetPhoto() {
  photoRows = [];
  $('photoItems').replaceChildren(); $('photoAdd').hidden = true;
  $('photoPreview').hidden = true; $('photoPreview').removeAttribute('src');
  $('photoStatus').textContent = ''; $('photoFile').value = '';
}
function photoFood(it) {
  const known = it.match && HAWKER_FOODS.find((h) => h.name === it.match);
  if (known) return { food: known, qty: it.servings > 0 ? Math.round(it.servings * 4) / 4 : 1 };
  const clean = (n) => (Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : 0);
  return {
    food: {
      name: String(it.name || 'Food').slice(0, 80), brand: '',
      kcal: Math.round(clean(it.kcal)), p: clean(it.p), c: clean(it.c), f: clean(it.f),
      baseLabel: String(it.portion || '1 serving').slice(0, 60), baseG: null, servings: [], src: 'photo',
    },
    qty: 1,
  };
}
function renderPhotoRows() {
  $('photoItems').replaceChildren(...photoRows.map((r) => {
    const kcal = el('span', { className: 'item-kcal', textContent: int(r.food.kcal * r.qty) });
    const qty = el('input', { type: 'number', min: '0', step: '0.25', value: String(r.qty), className: 'photo-qty', ariaLabel: `Servings of ${r.food.name}` });
    qty.addEventListener('input', () => { r.qty = Math.max(0, num(qty.value)); kcal.textContent = int(r.food.kcal * r.qty); });
    const use = el('input', { type: 'checkbox', checked: r.use, ariaLabel: `Include ${r.food.name}` });
    use.addEventListener('change', () => { r.use = use.checked; });
    return el('li', { className: 'photo-row' }, use,
      el('span', { className: 'item-main' },
        el('span', { className: 'item-name', textContent: r.food.name }),
        el('span', { className: 'muted small', textContent: `${r.food.baseLabel}${r.food.src === 'hpb' ? ' · Hawker list' : ' · Estimate'}` })),
      qty, kcal);
  }));
  $('photoAdd').hidden = !photoRows.length;
}
const PHOTO_ERRORS = {
  signin: 'Please sign in again.',
  not_enabled: 'Photo estimates aren’t switched on for this account.',
  not_configured: 'Photo estimates aren’t set up yet: the AI key is missing on the server.',
  bad_key: 'The AI key on the server was rejected. Check it in the Supabase settings.',
  busy: 'The AI service is busy. Try again in a minute.',
  daily_cap: 'You’ve reached today’s photo limit. Try again tomorrow.',
  no_estimate: 'No estimate came back for that photo. Try another angle.',
  bad_image: 'That photo couldn’t be read. Try another one.',
};
$('photoFile').addEventListener('change', async () => {
  const file = $('photoFile').files[0];
  if (!file) return;
  $('photoItems').replaceChildren(); $('photoAdd').hidden = true; photoRows = [];
  $('photoStatus').textContent = 'Looking at your photo… this can take up to a minute.';
  try {
    const dataUrl = await shrinkPhoto(file);
    $('photoPreview').src = dataUrl; $('photoPreview').hidden = false;
    const { ok, json } = await photoCall({
      image: dataUrl.slice(dataUrl.indexOf(',') + 1),
      dishes: HAWKER_FOODS.map((h) => `${h.name} | ${h.baseLabel}`),
    });
    if (!ok) { $('photoStatus').textContent = PHOTO_ERRORS[json.error] || 'Something went wrong. Try again.'; return; }
    photoRows = (json.items || []).slice(0, 20).map((it) => ({ ...photoFood(it), use: true }));
    renderPhotoRows();
    const left = Number.isFinite(json.left) ? ` ${json.left} photo${json.left === 1 ? '' : 's'} left today.` : '';
    $('photoStatus').textContent = (photoRows.length
      ? `${json.note || ''} Check the amounts, then add.` : (json.note || 'No food found in that photo.')).trim() + left;
  } catch {
    $('photoStatus').textContent = navigator.onLine ? 'That photo couldn’t be read. Try another one.' : 'You’re offline. Photo estimates need a connection.';
  } finally { $('photoFile').value = ''; }
});
$('photoAdd').addEventListener('click', () => {
  const rows = photoRows.filter((r) => r.use && r.qty > 0);
  if (!rows.length) { $('photoStatus').textContent = 'Tick at least one item to add.'; return; }
  editDay(date, (d) => {
    for (const r of rows) (d.meals[sheetMeal] ||= []).push({ id: uid(), food: r.food, label: r.food.baseLabel, factor: 1, qty: r.qty });
  });
  resetPhoto(); closeSheet(); render();
});

// quick add
$('pane-quick').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const food = {
    name: $('qaName').value.trim() || 'Quick add', brand: '',
    kcal: num($('qaKcal').value), p: num($('qaP').value), c: num($('qaC').value), f: num($('qaF').value),
    baseLabel: '1 serving', baseG: null, servings: [], src: 'quick',
  };
  editDay(date, (d) => { (d.meals[sheetMeal] ||= []).push({ id: uid(), food, label: food.baseLabel, factor: 1, qty: 1 }); });
  ev.target.reset();
  closeSheet(); render();
});

// new food
$('pane-new').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const g = num($('nfGrams').value);
  const food = {
    id: uid(), name: $('nfName').value.trim(), brand: '',
    kcal: num($('nfKcal').value), p: num($('nfP').value), c: num($('nfC').value), f: num($('nfF').value),
    baseLabel: $('nfServing').value.trim(), baseG: g > 0 ? g : null, servings: [], src: 'custom',
  };
  state.foods = state.foods.filter((x) => !sameFood(x, food));
  state.foods.unshift(food);
  save();
  ev.target.reset();
  openDetail(food, sheetMeal, null);
});

// detail (add or edit an entry)
function openDetail(food, meal, entry) {
  detailFood = food; detailEntry = entry; sheetMeal = meal;
  detailUnits = unitsOf(food);
  $('pick').hidden = true; $('detail').hidden = false;
  $('sheetBack').hidden = !!entry;
  $('sheetTitle').textContent = entry ? 'Edit entry' : 'Add food';
  $('dName').textContent = food.name;
  $('dBrand').textContent = food.brand || '';
  $('dBrand').hidden = !food.brand;
  $('dUnit').replaceChildren(...detailUnits.map((u, i) => el('option', { value: String(i), textContent: u.label === 'g' ? 'grams' : u.label })));
  $('dMeal').replaceChildren(...MEALS.map(([m, label]) => el('option', { value: m, textContent: label })));
  $('dMeal').value = meal;
  let idx = 0;
  if (entry) {
    idx = detailUnits.findIndex((u) => u.label === entry.label);
    if (idx < 0) { detailUnits.push({ label: entry.label, factor: entry.factor, qty: 1 }); idx = detailUnits.length - 1; $('dUnit').append(el('option', { value: String(idx), textContent: entry.label })); }
  }
  $('dUnit').value = String(idx);
  $('dQty').value = entry ? entry.qty : detailUnits[idx].qty;
  $('dSave').textContent = entry ? 'Save' : 'Add to diary';
  $('dDelete').hidden = !entry;
  $('dSource').textContent = {
    off: 'From Open Food Facts. Check it against the pack.',
    starter: 'Typical values for this food. Brands and cooking methods vary.',
    photo: 'Estimated from your photo. Treat it as a rough guide.',
    hpb: 'Health Promotion Board figure (SG FoodID) for one standard serving. Stalls and portions vary.',
  }[food.src] || '';
  renderDetailNutri();
  if (!sheet.open) sheet.showModal();
}
function renderDetailNutri() {
  const u = detailUnits[Number($('dUnit').value)];
  const k = u.factor * num($('dQty').value);
  const f = detailFood;
  $('dNutri').replaceChildren(...[['Calories', int(f.kcal * k)], ['Protein', `${one(f.p * k)} g`], ['Carbs', `${one(f.c * k)} g`], ['Fat', `${one(f.f * k)} g`]]
    .map(([dt, dd]) => el('div', {}, el('dt', { textContent: dt }), el('dd', { textContent: dd }))));
}
$('dQty').addEventListener('input', renderDetailNutri);
$('dUnit').addEventListener('change', () => {
  $('dQty').value = detailUnits[Number($('dUnit').value)].qty;
  renderDetailNutri();
});
$('detail').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const u = detailUnits[Number($('dUnit').value)];
  const qty = num($('dQty').value);
  if (qty <= 0) return;
  const meal = $('dMeal').value;
  const food = detailFood;
  const old = detailEntry;
  editDay(date, (d) => {
    if (old) for (const [m] of MEALS) d.meals[m] = (d.meals[m] || []).filter((e) => e.id !== old.id);
    (d.meals[meal] ||= []).push({ id: old ? old.id : uid(), food, label: u.label, factor: u.factor, qty });
  });
  if (food.src !== 'quick') {
    state.recents = [food, ...state.recents.filter((x) => !sameFood(x, food))].slice(0, 60);
    save();
  }
  closeSheet(); render();
});
$('dDelete').addEventListener('click', () => {
  const old = detailEntry;
  editDay(date, (d) => { for (const [m] of MEALS) d.meals[m] = (d.meals[m] || []).filter((e) => e.id !== old.id); });
  closeSheet(); render();
});

// ---------- charts ----------
function niceTicks(lo, hi, count) {
  const raw = (hi - lo) / count || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const start = Math.floor(lo / step) * step;
  const ticks = [];
  for (let v = start; v < hi + step * 0.999; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

function chartFrame(box, height, ticks, fmt) {
  const W = Math.max(260, box.clientWidth);
  const m = { t: 14, r: 12, b: 24, l: 40 };
  const svg = svgEl('svg', { width: W, height, viewBox: `0 0 ${W} ${height}`, role: 'img' });
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const y = (v) => m.t + (height - m.t - m.b) * (1 - (v - lo) / (hi - lo || 1));
  for (const t of ticks) {
    svg.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: 'grid' }));
    svg.append(svgEl('text', { x: m.l - 6, y: y(t) + 4, 'text-anchor': 'end', class: 'axis' }, fmt(t)));
  }
  const tip = el('div', { className: 'tip', hidden: true });
  box.replaceChildren(svg, tip);
  const showTip = (px, py, ...lines) => {
    tip.replaceChildren(...lines.map((l, i) => el(i ? 'span' : 'strong', { textContent: l })));
    tip.hidden = false;
    const tw = tip.offsetWidth;
    tip.style.left = `${Math.max(0, Math.min(W - tw, px - tw / 2))}px`;
    tip.style.top = `${Math.max(0, py - tip.offsetHeight - 10)}px`;
  };
  return { svg, W, m, y, tip, showTip, bottom: height - m.b };
}

function goalLine(fr, value, text) {
  fr.svg.append(svgEl('line', { x1: fr.m.l, x2: fr.W - fr.m.r, y1: fr.y(value), y2: fr.y(value), class: 'goal' }));
  fr.svg.append(svgEl('text', { x: fr.W - fr.m.r, y: fr.y(value) - 5, 'text-anchor': 'end', class: 'axis strong' }, text));
}

function weightChart(box, pts, goalKg) {
  if (!pts.length) {
    box.replaceChildren(el('p', { className: 'empty', textContent: 'No weigh-ins in this range yet. Log one below.' }));
    return;
  }
  const vals = pts.map((p) => p.kg).concat(goalKg ? [goalKg] : []);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (hi - lo < 2) { lo -= 1; hi += 1; }
  const fr = chartFrame(box, 220, niceTicks(lo, hi, 4), (v) => one(v));
  fr.svg.setAttribute('aria-label', `Weight from ${fmtDay(pts[0].date)} to ${fmtDay(pts[pts.length - 1].date)}`);
  const t0 = fromKey(pts[0].date).getTime();
  const t1 = fromKey(pts[pts.length - 1].date).getTime();
  const x = (k) => (t1 === t0 ? (fr.m.l + fr.W - fr.m.r) / 2
    : fr.m.l + 8 + (fr.W - fr.m.l - fr.m.r - 16) * ((fromKey(k).getTime() - t0) / (t1 - t0)));
  if (goalKg) goalLine(fr, goalKg, `Goal ${one(goalKg)} kg`);
  fr.svg.append(svgEl('text', { x: x(pts[0].date), y: 216, 'text-anchor': t1 === t0 ? 'middle' : 'start', class: 'axis' }, fmtDay(pts[0].date)));
  if (t1 !== t0) fr.svg.append(svgEl('text', { x: x(pts[pts.length - 1].date), y: 216, 'text-anchor': 'end', class: 'axis' }, fmtDay(pts[pts.length - 1].date)));
  fr.svg.append(svgEl('path', { d: pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${fr.y(p.kg).toFixed(1)}`).join(''), class: 'line' }));
  if (pts.length <= 31) for (const p of pts) fr.svg.append(svgEl('circle', { cx: x(p.date), cy: fr.y(p.kg), r: 4, class: 'dot' }));
  const cross = svgEl('line', { y1: fr.m.t, y2: fr.bottom, class: 'cross', visibility: 'hidden' });
  const focus = svgEl('circle', { r: 5, class: 'dot focus', visibility: 'hidden' });
  fr.svg.append(cross, focus);
  const move = (ev) => {
    const px = ev.clientX - fr.svg.getBoundingClientRect().left;
    const p = pts.reduce((a, b) => (Math.abs(x(b.date) - px) < Math.abs(x(a.date) - px) ? b : a));
    cross.setAttribute('x1', x(p.date)); cross.setAttribute('x2', x(p.date)); cross.setAttribute('visibility', 'visible');
    focus.setAttribute('cx', x(p.date)); focus.setAttribute('cy', fr.y(p.kg)); focus.setAttribute('visibility', 'visible');
    fr.showTip(x(p.date), fr.y(p.kg), `${one(p.kg)} kg`, fmtDay(p.date, { weekday: 'short', day: 'numeric', month: 'short' }));
  };
  const leave = () => { cross.setAttribute('visibility', 'hidden'); focus.setAttribute('visibility', 'hidden'); fr.tip.hidden = true; };
  fr.svg.addEventListener('pointermove', move);
  fr.svg.addEventListener('pointerdown', move);
  fr.svg.addEventListener('pointerleave', leave);
}

function kcalChart(box, days, goal) {
  if (!days.some((d) => d.kcal > 0)) {
    box.replaceChildren(el('p', { className: 'empty', textContent: 'Nothing logged in this range yet.' }));
    return;
  }
  const hi = Math.max(goal, ...days.map((d) => d.kcal));
  const fr = chartFrame(box, 220, niceTicks(0, hi, 4), (v) => int(v));
  fr.svg.setAttribute('aria-label', `Calories eaten per day, ${fmtDay(days[0].date)} to ${fmtDay(days[days.length - 1].date)}`);
  const slot = (fr.W - fr.m.l - fr.m.r) / days.length;
  const bw = Math.max(3, Math.min(24, slot - 2));
  const r = Math.min(4, bw / 2);
  days.forEach((d, i) => {
    const x0 = fr.m.l + slot * i + (slot - bw) / 2;
    if (d.kcal > 0) {
      const top = Math.min(fr.y(d.kcal), fr.bottom - r);
      fr.svg.append(svgEl('path', {
        class: 'bar',
        d: `M${x0},${fr.bottom}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + bw - r}Q${x0 + bw},${top} ${x0 + bw},${top + r}V${fr.bottom}Z`,
      }));
    }
    const every = days.length > 10 ? 7 : 1;
    if ((days.length - 1 - i) % every === 0) {
      fr.svg.append(svgEl('text', { x: x0 + bw / 2, y: 216, 'text-anchor': 'middle', class: 'axis' },
        days.length > 10 ? fmtDay(d.date) : fmtDay(d.date, { weekday: 'short' })));
    }
    const hitbox = svgEl('rect', { x: fr.m.l + slot * i, y: fr.m.t, width: slot, height: fr.bottom - fr.m.t, class: 'hit' });
    const on = () => fr.showTip(x0 + bw / 2, fr.y(d.kcal), d.kcal ? `${int(d.kcal)} kcal` : 'Nothing logged',
      fmtDay(d.date, { weekday: 'short', day: 'numeric', month: 'short' }));
    hitbox.addEventListener('pointerenter', on);
    hitbox.addEventListener('pointerdown', on);
    fr.svg.append(hitbox);
  });
  goalLine(fr, goal, `Target ${int(goal)}`);
  fr.svg.addEventListener('pointerleave', () => { fr.tip.hidden = true; });
}

// ---------- progress ----------
let wDays = 90;
let cDays = 7;

function renderProgress() {
  const w = state.weights;
  const goalKg = state.profile ? state.profile.goalKg : null;
  const cur = latestWeight();
  const tiles = [];
  tiles.push(['Current', cur != null ? `${one(cur)} kg` : '—', w.length ? fmtDay(w[w.length - 1].date) : 'No weigh-ins yet']);
  if (w.length > 1) {
    const diff = cur - w[0].kg;
    tiles.push(['Change', `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${one(Math.abs(diff))} kg`, `since ${fmtDay(w[0].date)}`]);
  } else tiles.push(['Change', '—', 'needs two weigh-ins']);
  if (goalKg && cur != null) {
    const gap = cur - goalKg;
    tiles.push(['To goal', Math.abs(gap) < 0.05 ? 'There' : `${one(Math.abs(gap))} kg`, `goal ${one(goalKg)} kg`]);
  } else tiles.push(['To goal', '—', 'set a goal under Me']);
  const logged = [];
  for (let i = 0; i < 7; i += 1) { const t = dayTotals(addDays(today(), -i)); if (t.n) logged.push(t.kcal); }
  tiles.push(['Daily average', logged.length ? `${int(logged.reduce((a, b) => a + b, 0) / logged.length)} kcal`
    : '—', logged.length ? `${logged.length} logged day${logged.length > 1 ? 's' : ''} this week` : 'nothing logged this week']);
  $('tiles').replaceChildren(...tiles.map(([label, value, sub]) => el('div', { className: 'tile' },
    el('span', { className: 'muted small', textContent: label }),
    el('strong', { textContent: value }),
    el('span', { className: 'muted small', textContent: sub }))));

  const from = wDays ? addDays(today(), -wDays) : '';
  weightChart($('weightChart'), w.filter((p) => p.date >= from), goalKg);
  if (!$('wDate').value) $('wDate').value = today();
  $('wDate').max = today();
  $('weightTable').replaceChildren(
    el('thead', {}, el('tr', {}, el('th', { textContent: 'Date' }), el('th', { textContent: 'Weight' }), el('th', {}))),
    el('tbody', {}, ...[...w].reverse().map((p) => el('tr', {},
      el('td', { textContent: fmtDay(p.date, { day: 'numeric', month: 'short', year: 'numeric' }) }),
      el('td', { textContent: `${one(p.kg)} kg` }),
      el('td', {}, el('button', {
        type: 'button', className: 'ghost x', textContent: '✕', attrs: { 'aria-label': `Remove weigh-in for ${fmtDay(p.date)}` },
        onclick: () => { state.weights = state.weights.filter((q) => q.date !== p.date); save(); render(); },
      }))))));

  const days = [];
  for (let i = cDays - 1; i >= 0; i -= 1) { const k = addDays(today(), -i); days.push({ date: k, kcal: dayTotals(k).kcal }); }
  kcalChart($('kcalChart'), days, state.goals.kcal);
  $('kcalTable').replaceChildren(
    el('thead', {}, el('tr', {}, el('th', { textContent: 'Date' }), el('th', { textContent: 'Eaten' }), el('th', { textContent: 'Against target' }))),
    el('tbody', {}, ...[...days].reverse().map((d) => el('tr', {},
      el('td', { textContent: fmtDay(d.date, { weekday: 'short', day: 'numeric', month: 'short' }) }),
      el('td', { textContent: d.kcal ? `${int(d.kcal)} kcal` : '—' }),
      el('td', { textContent: d.kcal ? `${d.kcal > state.goals.kcal ? '+' : '−'}${int(Math.abs(d.kcal - state.goals.kcal))}` : '' })))));
}

function segmented(id, apply) {
  document.querySelectorAll(`#${id} button`).forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll(`#${id} button`).forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    apply(Number(b.dataset.days)); render();
  }));
}
segmented('wRange', (n) => { wDays = n; });
segmented('cRange', (n) => { cDays = n; });

function logWeight(k, kg) {
  state.weights = state.weights.filter((p) => p.date !== k);
  state.weights.push({ date: k, kg: Math.round(kg * 10) / 10 });
  state.weights.sort((a, b) => (a.date < b.date ? -1 : 1));
  save();
}
$('weightForm').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const kg = num($('wKg').value);
  if (kg < 20 || !$('wDate').value) return;
  logWeight($('wDate').value, kg);
  $('wKg').value = '';
  render();
});

let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (view === 'progress') renderProgress(); }, 150); });

// ---------- me ----------
function renderMe() {
  const p = state.profile;
  if (p) {
    $('pSex').value = p.sex; $('pAge').value = p.age; $('pHeight').value = p.heightCm;
    $('pGoalW').value = p.goalKg; $('pActivity').value = String(p.activity); $('pPace').value = String(p.pace);
  }
  if (latestWeight() != null) $('pWeight').value = latestWeight();
  const g = state.goals;
  $('gKcal').value = g.kcal; $('gP').value = g.p; $('gC').value = g.c; $('gF').value = g.f; $('gWater').value = g.water;

  $('myFoodsCount').textContent = state.foods.length ? String(state.foods.length) : '';
  $('myFoods').replaceChildren(...(state.foods.length ? state.foods.map((f) => el('li', {},
    el('div', { className: 'item static' },
      el('span', { className: 'item-main' },
        el('span', { className: 'item-name', textContent: f.name }),
        el('span', { className: 'muted small', textContent: `${f.baseLabel} · P ${one(f.p)} · C ${one(f.c)} · F ${one(f.f)}` })),
      el('span', { className: 'item-kcal', textContent: int(f.kcal) }),
      el('button', {
        type: 'button', className: 'ghost x', textContent: '✕', attrs: { 'aria-label': `Delete ${f.name}` },
        onclick: () => { state.foods = state.foods.filter((x) => x !== f); save(); render(); },
      }))))
    : [el('li', { className: 'empty', textContent: 'Foods you create show up here. Add one from the diary under New food.' })]));
}

function calcTargets(p, kg) {
  const bmr = 10 * kg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  const tdee = bmr * p.activity;
  const floor = p.sex === 'm' ? 1500 : 1200;
  const raw = tdee + (p.pace * KCAL_PER_KG) / 7;
  const kcal = Math.round(Math.max(floor, raw) / 10) * 10;
  return {
    tdee: Math.round(tdee), kcal, floored: raw < floor,
    p: Math.round((kcal * 0.25) / 4), c: Math.round((kcal * 0.45) / 4), f: Math.round((kcal * 0.30) / 9),
  };
}

$('profileForm').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const kg = num($('pWeight').value);
  const p = {
    sex: $('pSex').value, age: Math.round(num($('pAge').value)), heightCm: num($('pHeight').value),
    goalKg: num($('pGoalW').value), activity: num($('pActivity').value), pace: num($('pPace').value),
  };
  state.profile = p;
  if (latestWeight() !== kg) logWeight(today(), kg);
  const t = calcTargets(p, kg);
  Object.assign(state.goals, { kcal: t.kcal, p: t.p, c: t.c, f: t.f });
  save(); render();
  const parts = [`You burn about ${int(t.tdee)} kcal a day. Your target is ${int(t.kcal)} kcal, split 25% protein, 45% carbs, 30% fat.`];
  if (t.floored) parts.push(`That pace would put you under ${p.sex === 'm' ? '1,500' : '1,200'} kcal, so the target stops there. Ask a doctor or dietitian before going lower.`);
  const gap = kg - p.goalKg;
  if (p.pace < 0 && gap > 0 && !t.floored) parts.push(`At this pace, ${one(gap)} kg takes about ${Math.ceil(gap / -p.pace)} weeks.`);
  if (p.pace > 0 && gap < 0) parts.push(`At this pace, ${one(-gap)} kg takes about ${Math.ceil(-gap / p.pace)} weeks.`);
  if ((p.pace < 0 && gap <= 0) || (p.pace > 0 && gap >= 0)) parts.push('Heads up: your goal weight and your pace point in opposite directions.');
  $('calcNote').textContent = parts.join(' ');
});

$('goalForm').addEventListener('submit', (ev) => {
  ev.preventDefault();
  state.goals = {
    kcal: Math.round(num($('gKcal').value)), p: Math.round(num($('gP').value)), c: Math.round(num($('gC').value)),
    f: Math.round(num($('gF').value)), water: Math.round(num($('gWater').value)),
  };
  save(); render();
  const fromMacros = state.goals.p * 4 + state.goals.c * 4 + state.goals.f * 9;
  $('goalNote').textContent = Math.abs(fromMacros - state.goals.kcal) > state.goals.kcal * 0.1
    ? `Saved. Note that those macros add up to about ${int(fromMacros)} kcal, not ${int(state.goals.kcal)}.` : 'Saved.';
});

// data
$('exportBtn').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  el('a', { href: url, download: `fitness-pro-${today()}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$('importFile').addEventListener('change', async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || data.v !== 1 || typeof data.days !== 'object' || !Array.isArray(data.weights)) throw new Error('shape');
    if (!window.confirm('Replace everything in your account with the backup?')) return;
    state = Object.assign(blank(), data);
    save(); render();
    $('dataNote').textContent = 'Backup restored.';
  } catch {
    $('dataNote').textContent = 'That file isn’t a Fitness Pro backup.';
  }
});
$('resetBtn').addEventListener('click', () => {
  if (!window.confirm('Erase your diary, weigh-ins, foods and targets? Your account stays. This can’t be undone.')) return;
  state = blank();
  save();
  $('profileForm').reset(); $('calcNote').textContent = ''; $('goalNote').textContent = '';
  $('dataNote').textContent = 'Everything erased.';
  render();
});

// ---------- sign in ----------
let mode = 'in'; // in | up | forgot | newpass
function authMode(m, note = '') {
  mode = m;
  $('auth').hidden = false;
  $('authTitle').textContent = { in: 'Sign in', up: 'Create your account', forgot: 'Reset your password', newpass: 'Choose a new password' }[m];
  $('authSubmit').textContent = { in: 'Sign in', up: 'Create account', forgot: 'Email me a reset link', newpass: 'Save password' }[m];
  $('aEmailWrap').hidden = m === 'newpass';
  $('aEmail').required = m !== 'newpass';
  $('aPassWrap').hidden = m === 'forgot';
  $('aPass').required = m !== 'forgot';
  $('aPass').autocomplete = m === 'in' ? 'current-password' : 'new-password';
  $('aPass').minLength = m === 'in' ? 1 : 8;
  $('aPassLabel').textContent = m === 'in' ? 'Password' : 'Password (8 characters or more)';
  $('toUp').hidden = m !== 'in'; $('toForgot').hidden = m !== 'in'; $('toIn').hidden = m === 'in' || m === 'newpass';
  $('aPass').value = '';
  $('authNote').textContent = note;
}
$('toUp').addEventListener('click', () => authMode('up'));
$('toIn').addEventListener('click', () => authMode('in'));
$('toForgot').addEventListener('click', () => authMode('forgot'));

const here = () => location.origin + location.pathname;
const plain = (error) => {
  const m = (error && error.message) || '';
  if (/invalid login/i.test(m)) return 'Wrong email or password.';
  if (/not confirmed/i.test(m)) return 'Confirm your email first. The link is in the message we sent you.';
  if (/rate limit|too many|only request this after/i.test(m)) return 'Too many tries. Wait a minute and try again.';
  if (/fetch|network/i.test(m)) return 'Can\u2019t reach the server. Check your connection.';
  return m || 'Something went wrong. Try again.';
};

$('authForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const email = $('aEmail').value.trim();
  const password = $('aPass').value;
  $('authSubmit').disabled = true;
  $('authNote').textContent = 'One moment\u2026';
  try {
    if (mode === 'in') {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      $('authNote').textContent = error ? plain(error) : '';
    } else if (mode === 'up') {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: here() } });
      if (error) $('authNote').textContent = plain(error);
      else if (!data.session) authMode('in', `Almost there. Open the confirmation link sent to ${email}, then sign in here.`);
      else $('authNote').textContent = '';
    } else if (mode === 'forgot') {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: here() });
      if (error) $('authNote').textContent = plain(error);
      else authMode('in', `If ${email} has an account, a reset link is on its way.`);
    } else {
      const { data, error } = await sb.auth.updateUser({ password });
      if (error) $('authNote').textContent = plain(error);
      else { mode = 'in'; $('authNote').textContent = ''; enter(data.user); }
    }
  } catch (e) {
    $('authNote').textContent = plain(e);
  }
  $('authSubmit').disabled = false;
});

$('signOut').addEventListener('click', async () => {
  $('signOut').disabled = true;
  if (dirty) await push();
  $('signOut').disabled = false;
  if (dirty && !window.confirm('Your latest changes haven\u2019t reached the server yet. Sign out anyway and lose them?')) return;
  await sb.auth.signOut({ scope: 'local' });
  leave();
});

// ---------- share link ----------
// One secret view-only link per account. The token sits after the # so it
// never reaches the web host's logs.
let shareToken = null;
const shareLink = () => `${new URL('share.html', location.href).href}#${shareToken}`;
function renderShare(note = '') {
  const on = Boolean(shareToken);
  $('shareUrl').hidden = !on; $('shareCopy').hidden = !on; $('shareOff').hidden = !on;
  $('shareMake').hidden = on;
  $('shareUrl').value = on ? shareLink() : '';
  $('shareNote').textContent = note;
}
async function loadShare() {
  shareToken = null; renderShare();
  const uid0 = user.id;
  const { data, error } = await sb.from('share_links').select('token').eq('user_id', uid0).maybeSingle();
  if (!user || user.id !== uid0 || error) return;
  shareToken = data ? data.token : null;
  renderShare();
}
$('shareMake').addEventListener('click', async () => {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_');
  $('shareMake').disabled = true;
  if (dirty) await push();
  const { error } = await sb.from('share_links').insert({ token });
  $('shareMake').disabled = false;
  if (error) { renderShare('Couldn\u2019t create the link. Check your connection and try again.'); return; }
  shareToken = token;
  renderShare('Link created. Send it to your trainer.');
});
$('shareCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(shareLink()); renderShare('Copied.'); }
  catch { $('shareUrl').select(); renderShare('Press and hold the link above to copy it.'); }
});
$('shareOff').addEventListener('click', async () => {
  if (!window.confirm('Turn off the link? Anyone who has it will stop seeing your diary.')) return;
  const { error } = await sb.from('share_links').delete().eq('user_id', user.id);
  if (error) { renderShare('Couldn\u2019t turn it off. Check your connection and try again.'); return; }
  shareToken = null;
  renderShare('Link turned off.');
});

$('deleteAcct').addEventListener('click', async () => {
  if (!window.confirm('Delete your account and everything in it? This can\u2019t be undone.')) return;
  const { error } = await sb.rpc('delete_account');
  if (error) { $('acctNote').textContent = 'Couldn\u2019t delete the account. Check your connection and try again.'; return; }
  await sb.auth.signOut({ scope: 'local' });
  leave();
  $('authNote').textContent = 'Your account and data have been deleted.';
});

// ---------- start ----------
if (!sb) {
  $('auth').hidden = false;
  $('authForm').hidden = true;
  $('authNote').textContent = 'Accounts aren\u2019t connected yet. Fill in config.js.';
} else {
  // Supabase calls must not run inside this callback, so hand off with a timeout.
  sb.auth.onAuthStateChange((event, session) => {
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') { $('app').hidden = true; authMode('newpass'); return; }
      if (session && session.user) { if (mode !== 'newpass') enter(session.user); } else if (event === 'INITIAL_SESSION' || event === 'SIGNED_OUT') leave();
    }, 0);
  });
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
