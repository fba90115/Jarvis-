'use strict';

// View-only page behind a share link. It reads the diary through the
// shared_diary database function, which only answers for a valid link.
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids.filter((k) => k != null));
    return node;
  };
  const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
  const PAGE = 14;
  const int = (n) => Math.round(n).toLocaleString();
  const one = (n) => (Math.round(n * 10) / 10).toLocaleString(undefined, { maximumFractionDigits: 1 });
  const n0 = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const fmtDay = (k) => fromKey(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  const entryTotals = (e) => {
    const f = e.food || {}; const k = n0(e.factor) * n0(e.qty);
    return { kcal: n0(f.kcal) * k, p: n0(f.p) * k, c: n0(f.c) * k, f: n0(f.f) * k };
  };
  const dayTotals = (d) => {
    const t = { kcal: 0, p: 0, c: 0, f: 0, n: 0 };
    for (const [m] of MEALS) {
      for (const e of (d.meals || {})[m] || []) {
        const x = entryTotals(e);
        t.kcal += x.kcal; t.p += x.p; t.c += x.c; t.f += x.f; t.n += 1;
      }
    }
    t.ex = (d.exercise || []).reduce((s, x) => s + n0(x.kcal), 0);
    return t;
  };
  const stat = (label, value) => el('div', { className: 'sh-stat' },
    el('span', { className: 'muted', textContent: label }), el('strong', { textContent: value }));

  function dayCard(k, d, goals) {
    const t = dayTotals(d);
    const card = el('div', { className: 'card' },
      el('div', { className: 'row head' },
        el('h2', { textContent: fmtDay(k) }),
        el('strong', { textContent: `${int(t.kcal)} kcal` })),
      el('p', { className: 'hint', textContent:
        `Protein ${int(t.p)} g · Carbs ${int(t.c)} g · Fat ${int(t.f)} g${goals && goals.kcal ? ` · Target ${int(goals.kcal)} kcal, ${int(n0(goals.p))} g protein` : ''}` }));
    for (const [m, label] of MEALS) {
      const list = (d.meals || {})[m] || [];
      if (!list.length) continue;
      const sum = list.reduce((s, e) => s + entryTotals(e).kcal, 0);
      card.append(el('div', { className: 'row sh-meal' },
        el('h3', { textContent: label }), el('span', { className: 'muted', textContent: `${int(sum)} kcal` })));
      const table = el('table', { className: 'table' });
      for (const e of list) {
        const x = entryTotals(e); const f = e.food || {};
        const amount = `${one(n0(e.qty))} × ${e.label || f.baseLabel || 'serving'}`;
        table.append(el('tr', {},
          el('td', {}, el('div', { textContent: [f.name, f.brand].filter(Boolean).join(', ') || 'Food' }),
            el('div', { className: 'hint', textContent: `${amount} · ${int(x.p)} g protein` })),
          el('td', { textContent: int(x.kcal) })));
      }
      card.append(table);
    }
    if ((d.exercise || []).length) {
      card.append(el('div', { className: 'row sh-meal' },
        el('h3', { textContent: 'Exercise' }), el('span', { className: 'muted', textContent: `${int(t.ex)} kcal burned` })));
      const table = el('table', { className: 'table' });
      for (const x of d.exercise) {
        table.append(el('tr', {},
          el('td', { textContent: `${x.name || 'Exercise'}${x.min ? `, ${int(n0(x.min))} min` : ''}` }),
          el('td', { textContent: int(n0(x.kcal)) })));
      }
      card.append(table);
    }
    if (n0(d.water)) card.append(el('p', { className: 'hint', textContent: `Water ${int(n0(d.water))} ml` }));
    return card;
  }

  function render(data) {
    const days = data.days || {};
    const goals = data.goals || null;
    const keys = Object.keys(days).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse();
    const logged = keys.filter((k) => dayTotals(days[k]).n).slice(0, 7).map((k) => dayTotals(days[k]));
    const avg = (f) => (logged.length ? logged.reduce((s, t) => s + t[f], 0) / logged.length : 0);
    const weights = (data.weights || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));

    $('shStats').replaceChildren(
      stat('Average calories', logged.length ? `${int(avg('kcal'))} kcal` : 'Nothing logged'),
      stat('Average protein', logged.length ? `${int(avg('p'))} g` : ''),
      stat('Days logged', String(logged.length)),
      stat('Latest weight', weights.length ? `${one(n0(weights[0].kg))} kg` : 'Not logged'));
    if (goals && goals.kcal) {
      $('shStats').append(stat('Calorie target', `${int(goals.kcal)} kcal`), stat('Protein target', `${int(n0(goals.p))} g`));
    }

    if (weights.length) {
      $('shWeightCard').hidden = false;
      $('shWeights').replaceChildren(...weights.slice(0, 10).map((w) => el('tr', {},
        el('td', { textContent: fmtDay(String(w.date)) }), el('td', { textContent: `${one(n0(w.kg))} kg` }))));
    }

    let shown = 0;
    const more = () => {
      for (const k of keys.slice(shown, shown + PAGE)) $('shDays').append(dayCard(k, days[k], goals));
      shown += PAGE;
      $('shMore').hidden = shown >= keys.length;
    };
    $('shMore').addEventListener('click', more);
    more();

    const when = data.updatedAt ? new Date(data.updatedAt) : null;
    $('shStatus').textContent = when && !Number.isNaN(when.getTime())
      ? `Last updated ${when.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}. View only.`
      : 'View only.';
    $('shBody').hidden = false;
  }

  async function start() {
    const cfg = window.FUEL_CONFIG || {};
    const token = location.hash.slice(1);
    if (!/^[A-Za-z0-9_-]{32,64}$/.test(token) || !cfg.url || !cfg.key) {
      $('shStatus').textContent = 'This link isn’t valid. Ask for a new one.';
      return;
    }
    try {
      const res = await fetch(`${cfg.url}/rest/v1/rpc/shared_diary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: cfg.key },
        body: JSON.stringify({ p_token: token }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      if (!data) { $('shStatus').textContent = 'This link has been turned off. Ask for a new one.'; return; }
      render(data);
    } catch {
      $('shStatus').textContent = 'Couldn’t load the diary. Check your connection and try again.';
    }
  }
  start();
})();
