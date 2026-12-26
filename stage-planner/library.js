/* Stage Planner: equipment library, section colours and ensemble layouts.
   All sizes are typical footprints in metres (width x depth). Edit any item's
   size in the Properties panel to match the real kit. */
'use strict';

const SP_LAYERS = [
  { id: 'risers', name: 'Risers & staging' },
  { id: 'seating', name: 'Chairs & players' },
  { id: 'stands', name: 'Music stands' },
  { id: 'instruments', name: 'Instruments' },
  { id: 'sound', name: 'Sound & power' },
  { id: 'draw', name: 'Drawing' },
  { id: 'notes', name: 'Text & dimensions' }
];

/* shape: how the footprint is drawn. count: which tally it joins in the equipment list. */
const SP_KINDS = {
  chair:      { name: 'Chair', group: 'Seating & stands', w: 0.45, d: 0.45, shape: 'chair', layer: 'seating' },
  stool:      { name: 'Stool (bass / percussion)', group: 'Seating & stands', w: 0.4, d: 0.4, shape: 'stool', layer: 'seating' },
  person:     { name: 'Standing player / singer', group: 'Seating & stands', w: 0.45, d: 0.45, shape: 'person', layer: 'seating' },
  bench:      { name: 'Piano bench', group: 'Seating & stands', w: 0.75, d: 0.35, shape: 'rect', layer: 'seating' },
  stand:      { name: 'Music stand', group: 'Seating & stands', w: 0.5, d: 0.3, shape: 'stand', layer: 'stands' },
  podium:     { name: 'Conductor podium', group: 'Seating & stands', w: 1.0, d: 1.0, shape: 'podium', layer: 'risers' },
  condstand:  { name: 'Conductor stand', group: 'Seating & stands', w: 0.65, d: 0.4, shape: 'stand', layer: 'stands' },

  riser21:    { name: 'Riser deck 2 x 1 m', group: 'Risers & staging', w: 2, d: 1, shape: 'riser', layer: 'risers' },
  riser11:    { name: 'Riser deck 1 x 1 m', group: 'Risers & staging', w: 1, d: 1, shape: 'riser', layer: 'risers' },
  riser84:    { name: 'Riser deck 8 x 4 ft', group: 'Risers & staging', w: 2.44, d: 1.22, shape: 'riser', layer: 'risers' },
  choirriser: { name: 'Choir riser, 3 steps', group: 'Risers & staging', w: 1.8, d: 1.4, shape: 'steps', layer: 'risers' },
  arcriser:   { name: 'Curved riser', group: 'Risers & staging', w: 60, d: 1.2, r: 5, shape: 'arcriser', layer: 'risers' },
  lectern:    { name: 'Lectern', group: 'Risers & staging', w: 0.6, d: 0.5, shape: 'rect', layer: 'risers' },
  table:      { name: 'Table', group: 'Risers & staging', w: 1.8, d: 0.75, shape: 'rect', layer: 'risers' },
  zone:       { name: 'Keep-clear zone', group: 'Risers & staging', w: 2, d: 1, shape: 'zone', layer: 'draw' },

  grand:      { name: 'Concert grand piano', group: 'Keyboards & harp', w: 1.57, d: 2.74, shape: 'grand', layer: 'instruments' },
  babygrand:  { name: 'Baby grand piano', group: 'Keyboards & harp', w: 1.5, d: 1.7, shape: 'grand', layer: 'instruments' },
  upright:    { name: 'Upright piano', group: 'Keyboards & harp', w: 1.5, d: 0.6, shape: 'keys', layer: 'instruments' },
  celesta:    { name: 'Celesta', group: 'Keyboards & harp', w: 1.15, d: 0.6, shape: 'keys', layer: 'instruments' },
  synth:      { name: 'Keyboard / synth', group: 'Keyboards & harp', w: 1.4, d: 0.4, shape: 'keys', layer: 'instruments' },
  harpsi:     { name: 'Harpsichord', group: 'Keyboards & harp', w: 0.95, d: 2.4, shape: 'grand', layer: 'instruments' },
  harp:       { name: 'Harp', group: 'Keyboards & harp', w: 0.6, d: 1.0, shape: 'harp', layer: 'instruments' },

  timp:       { name: 'Timpano (single)', group: 'Percussion', w: 0.8, d: 0.8, shape: 'drum', layer: 'instruments' },
  timp4:      { name: 'Timpani, set of 4', group: 'Percussion', w: 3.0, d: 1.3, shape: 'timp4', layer: 'instruments' },
  bassdrum:   { name: 'Concert bass drum', group: 'Percussion', w: 1.0, d: 0.6, shape: 'rect', layer: 'instruments' },
  snare:      { name: 'Snare drum', group: 'Percussion', w: 0.45, d: 0.45, shape: 'drum', layer: 'instruments' },
  marimba:    { name: 'Marimba (5 octave)', group: 'Percussion', w: 2.6, d: 1.0, shape: 'mallet', layer: 'instruments' },
  xylo:       { name: 'Xylophone', group: 'Percussion', w: 1.45, d: 0.75, shape: 'mallet', layer: 'instruments' },
  vibes:      { name: 'Vibraphone', group: 'Percussion', w: 1.45, d: 0.8, shape: 'mallet', layer: 'instruments' },
  glock:      { name: 'Glockenspiel', group: 'Percussion', w: 0.8, d: 0.45, shape: 'mallet', layer: 'instruments' },
  chimes:     { name: 'Tubular bells', group: 'Percussion', w: 0.9, d: 0.7, shape: 'rect', layer: 'instruments' },
  tamtam:     { name: 'Tam-tam / gong on stand', group: 'Percussion', w: 1.1, d: 0.6, shape: 'rect', layer: 'instruments' },
  cymbal:     { name: 'Suspended cymbal', group: 'Percussion', w: 0.5, d: 0.5, shape: 'drum', layer: 'instruments' },
  kit:        { name: 'Drum kit', group: 'Percussion', w: 1.8, d: 1.5, shape: 'kit', layer: 'instruments' },
  traptable:  { name: 'Percussion table', group: 'Percussion', w: 1.2, d: 0.6, shape: 'rect', layer: 'instruments' },

  yangqin:    { name: 'Yangqin', group: 'Chinese orchestra', w: 1.2, d: 0.6, shape: 'trap', layer: 'instruments' },
  guzheng:    { name: 'Guzheng', group: 'Chinese orchestra', w: 1.65, d: 0.4, shape: 'rect', layer: 'instruments' },
  konghou:    { name: 'Konghou', group: 'Chinese orchestra', w: 0.6, d: 1.0, shape: 'harp', layer: 'instruments' },
  dagu:       { name: 'Dagu (large drum)', group: 'Chinese orchestra', w: 1.0, d: 1.0, shape: 'drum', layer: 'instruments' },
  paigu:      { name: 'Paigu (drum set)', group: 'Chinese orchestra', w: 1.6, d: 0.6, shape: 'rect', layer: 'instruments' },
  yunluo:     { name: 'Yunluo', group: 'Chinese orchestra', w: 0.9, d: 0.5, shape: 'rect', layer: 'instruments' },
  daluo:      { name: 'Large gong on stand', group: 'Chinese orchestra', w: 1.1, d: 0.6, shape: 'rect', layer: 'instruments' },
  muyu:       { name: 'Muyu / small percussion table', group: 'Chinese orchestra', w: 1.2, d: 0.6, shape: 'rect', layer: 'instruments' },

  amp:        { name: 'Amplifier', group: 'Sound & power', w: 0.6, d: 0.35, shape: 'rect', layer: 'sound' },
  wedge:      { name: 'Monitor wedge', group: 'Sound & power', w: 0.6, d: 0.4, shape: 'trap', layer: 'sound' },
  mic:        { name: 'Mic stand', group: 'Sound & power', w: 0.3, d: 0.3, shape: 'mic', layer: 'sound' },
  speaker:    { name: 'Speaker on stand', group: 'Sound & power', w: 0.45, d: 0.4, shape: 'rect', layer: 'sound' },
  power:      { name: 'Power point', group: 'Sound & power', w: 0.25, d: 0.25, shape: 'power', layer: 'sound' },
  desk:       { name: 'Mixing desk', group: 'Sound & power', w: 1.2, d: 0.7, shape: 'rect', layer: 'sound' },

  /* made by the drawing tools, not shown in the library list */
  rect:       { name: 'Rectangle', w: 1, d: 1, shape: 'outline', layer: 'draw', hidden: true },
  circle:     { name: 'Circle', w: 1, d: 1, shape: 'ring', layer: 'draw', hidden: true },
  text:       { name: 'Text', w: 1, d: 0.3, shape: 'text', layer: 'notes', hidden: true }
};

/* Section colours. First match wins, so longer names come first. */
const SP_SECTION_COLOURS = [
  [/^(vn|vln|viol(in)?|gaohu|erhu|banhu|jinghu)/i, '#3f7fd0'],
  [/^(va|vla|viola|zhonghu)/i, '#6a6fd8'],
  [/^(vc|cello|gehu)/i, '#8b5fc7'],
  [/^(db|cb|double|contrab|diyin|bass\b)/i, '#5a4a9e'],
  [/^(picc|fl|dizi|bangdi|qudi|xindi|xiao)/i, '#2fa37f'],
  [/^(ob|cor|ca\b|eh\b|guan)/i, '#59ad4e'],
  [/^(bcl|cl|ebcl)/i, '#1f97a8'],
  [/^(bn|bsn|bassoon|cbn|fag)/i, '#86a13c'],
  [/^(sheng)/i, '#2aa9a0'],
  [/^(suona)/i, '#d0703a'],
  [/^(a\.?sax|t\.?sax|b\.?sax|s\.?sax|sax|as\b|ts\b|bs\b)/i, '#b3a82c'],
  [/^(hn|horn|cor)/i, '#dd8a36'],
  [/^(tpt|trp|trumpet|cnt|cornet|flug)/i, '#dd5f3b'],
  [/^(tbn|trb|tromb|btbn)/i, '#cf4d55'],
  [/^(euph|bar)/i, '#c0628a'],
  [/^(tba|tuba|eb bass|bb bass)/i, '#a84e7d'],
  [/^(timp|perc|drum|kit|mallet|dagu)/i, '#7d8590'],
  [/^(pipa|liuqin|ruan|zhongruan|daruan|sanxian|yangqin|guzheng|zheng|hp|harp|gtr|guitar|konghou)/i, '#c58a22'],
  [/^(pno|piano|kbd|key|cel|org)/i, '#66758a'],
  [/^(s\d*$|sop)/i, '#d85c93'],
  [/^(a\d*$|alto)/i, '#b651b8'],
  [/^(t\d*$|ten)/i, '#3f7fd0'],
  [/^(b\d*$|bari)/i, '#5a4a9e']
];
const SP_FALLBACK_COLOURS = ['#3f7fd0', '#2fa37f', '#dd8a36', '#cf4d55', '#8b5fc7', '#b3a82c', '#1f97a8', '#c0628a'];

function spSectionColour(label) {
  const s = String(label || '').trim();
  if (!s) return '#8a96a3';
  for (const [re, c] of SP_SECTION_COLOURS) if (re.test(s)) return c;
  let h = 0;
  for (const ch of s.replace(/[\d\s]+/g, '').toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SP_FALLBACK_COLOURS[h % SP_FALLBACK_COLOURS.length];
}

/* ---------- Ensemble layouts ----------
   A layout is a list of sections with default player counts and a build(counts, helpers)
   function that returns rows and loose items around a podium at (0, 0), conductor
   facing "up". These are common starting layouts, not rules. Every row stays editable. */

const SP_ENSEMBLES = [
  {
    id: 'orchestra', name: 'Symphony orchestra',
    sections: [['Vn1', 12], ['Vn2', 10], ['Va', 8], ['Vc', 8], ['Db', 6], ['Fl', 3], ['Ob', 3], ['Cl', 3], ['Bn', 3],
               ['Hn', 4], ['Tpt', 3], ['Tbn', 3], ['Tba', 1], ['Perc', 3], ['Timp', 1], ['Harp', 1]],
    build(c, h) {
      const out = [];
      const s = h.band(out, [['Vn1', c.Vn1], ['Vn2', c.Vn2], ['Va', c.Va], ['Vc', c.Vc]], { r0: 2.3, gap: 1.2, pitch: 1.0, stands: 'desk', maxSpan: 165 });
      const r = s.next;
      const ww1 = h.row(out, r, 0, [['Fl', c.Fl], ['Ob', c.Ob]], { pitch: 1.0, stands: 'each' });
      const ww2 = h.row(out, r + 1.2, 0, [['Cl', c.Cl], ['Bn', c.Bn]], { pitch: 1.0, stands: 'each' });
      const rb = r + 2.4, nb = c.Hn + c.Tpt + c.Tbn + c.Tba, half = nb * 1.1 / rb * 57.3 / 2;
      h.row(out, rb, 16, [['Hn', c.Hn], ['Tpt', c.Tpt], ['Tbn', c.Tbn], ['Tba', c.Tba]], { pitch: 1.1, stands: 'each' });
      if (c.Db) {
        const perRow = Math.ceil(c.Db / 2), own = (perRow * 1.3) / r * 57.3 / 2;
        const centre = Math.max(52, Math.max(ww1, ww2) / 2 + own + 8);
        h.row(out, r, centre, [['Db', perRow]], { pitch: 1.3, stands: 'each', seat: 'stool' });
        if (c.Db - perRow > 0) h.row(out, r + 1.3, centre, [['Db', c.Db - perRow]], { pitch: 1.3, stands: 'each', seat: 'stool' });
      }
      let left = 16 - half - 4;
      if (c.Timp) { h.item(out, 'timp4', rb + 0.2, left - 10, 'Timp'); left -= 21; }
      if (c.Perc) h.row(out, rb, left - c.Perc * 1.5 / rb * 57.3 / 2, [['Perc', c.Perc]], { pitch: 1.5, stands: 'each', seat: 'person' });
      for (let i = 0; i < c.Harp; i++) h.item(out, 'harp', r + 0.2 + i * 1.3, -60, 'Harp');
      return out;
    }
  },
  {
    id: 'strings', name: 'String orchestra',
    sections: [['Vn1', 8], ['Vn2', 6], ['Va', 5], ['Vc', 4], ['Db', 2]],
    build(c, h) {
      const out = [];
      const s = h.band(out, [['Vn1', c.Vn1], ['Vn2', c.Vn2], ['Va', c.Va], ['Vc', c.Vc]], { r0: 2.3, gap: 1.3, pitch: 1.0, stands: 'desk', maxSpan: 160 });
      if (c.Db) h.row(out, s.next + 0.1, 48, [['Db', c.Db]], { pitch: 1.3, stands: 'each', seat: 'stool' });
      return out;
    }
  },
  {
    id: 'band', name: 'Concert band / wind orchestra',
    sections: [['Fl', 8], ['Ob', 2], ['Cl', 12], ['BCl', 2], ['Bn', 2], ['ASax', 4], ['TSax', 2], ['BSax', 1],
               ['Hn', 4], ['Tpt', 8], ['Tbn', 6], ['Euph', 3], ['Tba', 4], ['Db', 1], ['Perc', 6], ['Timp', 1]],
    build(c, h) {
      const out = [];
      const a = h.band(out, [['Fl', c.Fl], ['Ob', c.Ob], ['Cl', c.Cl]], { r0: 2.3, gap: 1.2, pitch: 0.9, stands: 'each', maxSpan: 160 });
      const b = h.band(out, [['BCl', c.BCl], ['Bn', c.Bn], ['ASax', c.ASax], ['TSax', c.TSax], ['BSax', c.BSax], ['Hn', c.Hn]], { r0: a.next, gap: 1.2, pitch: 1.0, stands: 'each', maxSpan: 160 });
      const d = h.band(out, [['Tpt', c.Tpt], ['Tbn', c.Tbn], ['Euph', c.Euph], ['Tba', c.Tba], ['Db', c.Db]], { r0: b.next, gap: 1.3, pitch: 1.1, stands: 'each', maxSpan: 130 });
      if (c.Perc) h.row(out, d.next + 0.2, 12, [['Perc', c.Perc]], { pitch: 1.5, stands: 'each', seat: 'person' });
      if (c.Timp) h.item(out, 'timp4', d.next + 0.3, -12 - c.Perc * 1.5 / (d.next + 0.2) * 57.3 / 2 - 8, 'Timp');
      return out;
    }
  },
  {
    /* SYF 2027 Arts Presentation fixed seating at UCC. Chair and stand counts are from the
       published summary; radii, spacing and riser sizes are estimates, nothing official. */
    id: 'syfband', name: 'SYF 2027 concert band (fixed seating)',
    sections: [['SYF1', 16], ['SYF2', 22], ['SYF3', 26], ['SYF4', 23], ['SYFP', 14]],
    build(c, h) {
      const out = [], dy = 1.2, pitch = 0.65, D = 57.2958;
      const rows = [['SYF1', 4.0, 12 / 16], ['SYF2', 5.2, 16 / 22], ['SYF3', 6.4, 20 / 26], ['SYF4', 7.6, 18 / 23]];
      rows.forEach(([k, r, f]) => { if (c[k] > 0) out.push({ t: 'row', x: 0, y: dy, rot: 0, r, n: c[k], pitch, seat: 'chair', stands: 'none', standN: Math.round(c[k] * f), labels: [] }); });
      if (c.SYF4 > 0) { const on = Math.min(16, c.SYF4); out.push({ t: 'item', kind: 'arcriser', x: 0, y: dy, rot: 0, r: 6.95, d: 1.3, w: Math.round((on * pitch + 0.4) / 7.6 * D), label: '', auto: 1 }); out.push({ t: 'item', kind: 'text', x: 0, y: dy - 11.9, w: 1, d: 0.35, rot: 0, label: 'Row 4: the middle ' + on + ' chairs are on a riser', auto: 1 }); }
      if (c.SYFP > 0) {
        out.push({ t: 'item', kind: 'arcriser', x: 0, y: dy, rot: 0, r: 8.4, d: 2.2, w: Math.round((c.SYFP * 0.9 + 0.6) / 9.6 * D), label: '', auto: 1 }); out.push({ t: 'item', kind: 'text', x: 0, y: dy - 11.2, w: 1, d: 0.35, rot: 0, label: 'Percussion on risers', auto: 1 });
        out.push({ t: 'row', x: 0, y: dy, rot: 0, r: 9.6, n: c.SYFP, pitch: 0.9, seat: 'none', stands: 'each', labels: [] });
      }
      return out;
    }
  },
  {
    id: 'chinese', name: 'Chinese orchestra',
    sections: [['Gaohu', 6], ['Erhu', 12], ['Zhonghu', 8], ['Gehu', 8], ['DiyinGehu', 4],
               ['Liuqin', 2], ['Pipa', 4], ['Yangqin', 2], ['Zhongruan', 4], ['Daruan', 2], ['Sanxian', 1], ['Guzheng', 1],
               ['Dizi', 6], ['Sheng', 6], ['Suona', 6], ['Guan', 2], ['Perc', 6]],
    build(c, h) {
      const out = [];
      /* bowed strings on both flanks, plucked strings in the middle, winds behind */
      const s = h.band(out, [['Gaohu', c.Gaohu], ['Erhu', c.Erhu], ['Liuqin', c.Liuqin], ['Pipa', c.Pipa], ['Zhongruan', c.Zhongruan], ['Daruan', c.Daruan], ['Sanxian', c.Sanxian], ['Zhonghu', c.Zhonghu], ['Gehu', c.Gehu]],
        { r0: 2.7, gap: 1.2, pitch: 1.0, stands: 'each', maxSpan: 170 });
      const nw = c.Dizi + c.Sheng + c.Suona + c.Guan;
      const w = h.band(out, [['Dizi', c.Dizi], ['Sheng', c.Sheng], ['Suona', c.Suona], ['Guan', c.Guan]], { r0: s.next, gap: 1.2, pitch: 1.0, stands: 'each', maxSpan: 100 });
      const half = w.rows ? nw / w.rows * 1.0 / s.next * 57.3 / 2 : 0;
      if (c.DiyinGehu) h.row(out, s.next, half + c.DiyinGehu * 1.3 / s.next * 57.3 / 2 + 6, [['DiyinGehu', c.DiyinGehu]], { pitch: 1.3, stands: 'each', seat: 'stool' });
      if (c.Perc) h.row(out, w.next - 0.2, 0, [['Perc', c.Perc]], { pitch: 1.5, stands: 'each', seat: 'person' });
      for (let i = 0; i < c.Yangqin; i++) h.item(out, 'yangqin', 1.8, (i - (c.Yangqin - 1) / 2) * 62, 'Yangqin');
      for (let i = 0; i < c.Guzheng; i++) h.item(out, 'guzheng', 2.0 + i * 0.9, -80, 'Guzheng');
      return out;
    }
  },
  {
    id: 'choir', name: 'Choir, S A T B across',
    sections: [['S', 12], ['A', 12], ['T', 8], ['B', 8]],
    build(c, h) {
      const out = [];
      h.band(out, [['S', c.S], ['A', c.A], ['T', c.T], ['B', c.B]], { r0: 4, gap: 0.8, pitch: 0.6, stands: 'none', seat: 'person', maxSpan: 110 });
      h.item(out, 'grand', 3.2, -70, 'Piano');
      return out;
    }
  },
  {
    id: 'choir2', name: 'Choir, sopranos and altos in front',
    sections: [['S', 12], ['A', 12], ['T', 8], ['B', 8]],
    build(c, h) {
      const out = [];
      const f = h.band(out, [['S', c.S], ['A', c.A]], { r0: 4, gap: 0.8, pitch: 0.6, stands: 'none', seat: 'person', maxSpan: 110 });
      h.band(out, [['T', c.T], ['B', c.B]], { r0: f.next, gap: 0.8, pitch: 0.6, stands: 'none', seat: 'person', maxSpan: 110 });
      h.item(out, 'grand', 3.2, -70, 'Piano');
      return out;
    }
  },
  {
    id: 'bigband', name: 'Jazz big band',
    sections: [['Sax', 5], ['Tbn', 4], ['Tpt', 4]],
    build(c, h) {
      const out = [];
      h.row(out, 2.2, 0, [['Sax', c.Sax]], { pitch: 1.0, stands: 'each', straight: true, dx: 1.5 });
      h.row(out, 3.6, 0, [['Tbn', c.Tbn]], { pitch: 1.1, stands: 'each', straight: true, dx: 1.5 });
      h.row(out, 5.0, 0, [['Tpt', c.Tpt]], { pitch: 1.1, stands: 'each', straight: true, dx: 1.5, seat: 'person' });
      h.itemXY(out, 'grand', -3.4, -2.6, 'Piano', 90);
      h.itemXY(out, 'kit', -2.2, -4.9, 'Drums', 0);
      h.itemXY(out, 'amp', -4.2, -4.6, 'Bass amp', 0);
      h.itemXY(out, 'amp', -4.6, -3.4, 'Gtr amp', 0);
      return out;
    }
  },
  {
    id: 'chamber', name: 'Chamber group (single arc)',
    sections: [['Players', 4]],
    build(c, h) {
      const out = [];
      h.row(out, 1.8, 0, [['', c.Players]], { pitch: 1.2, stands: 'each' });
      return out;
    }
  }
];

/* Plain-language names for the short labels printed on chairs, and how the guided
   setup groups them. */
const SP_NAMES = {
  Vn1: 'First violins', Vn2: 'Second violins', Va: 'Violas', Vc: 'Cellos', Db: 'Double basses', Harp: 'Harps',
  Fl: 'Flutes', Ob: 'Oboes', Cl: 'Clarinets', BCl: 'Bass clarinets', Bn: 'Bassoons',
  ASax: 'Alto saxophones', TSax: 'Tenor saxophones', BSax: 'Baritone saxophones', Sax: 'Saxophones',
  Hn: 'French horns', Tpt: 'Trumpets', Tbn: 'Trombones', Euph: 'Euphoniums', Tba: 'Tubas',
  Perc: 'Percussionists', Timp: 'Timpani (sets)',
  Gaohu: 'Gaohu', Erhu: 'Erhu', Zhonghu: 'Zhonghu', Gehu: 'Gehu or cello', DiyinGehu: 'Diyin gehu or double bass',
  Liuqin: 'Liuqin', Pipa: 'Pipa', Yangqin: 'Yangqin', Zhongruan: 'Zhongruan', Daruan: 'Daruan', Sanxian: 'Sanxian', Guzheng: 'Guzheng',
  Dizi: 'Dizi', Sheng: 'Sheng', Suona: 'Suona', Guan: 'Guan',
  S: 'Sopranos', A: 'Altos', T: 'Tenors', B: 'Basses', Players: 'Players',
  SYF1: 'Row 1 chairs', SYF2: 'Row 2 chairs', SYF3: 'Row 3 chairs', SYF4: 'Row 4 chairs', SYFP: 'Percussion music stands'
};
const SP_FAMILIES = [
  ['Strings', ['Vn1', 'Vn2', 'Va', 'Vc', 'Db', 'Harp']],
  ['Bowed strings', ['Gaohu', 'Erhu', 'Zhonghu', 'Gehu', 'DiyinGehu']],
  ['Plucked strings', ['Liuqin', 'Pipa', 'Yangqin', 'Zhongruan', 'Daruan', 'Sanxian', 'Guzheng']],
  ['Woodwind', ['Fl', 'Ob', 'Cl', 'BCl', 'Bn', 'ASax', 'TSax', 'BSax', 'Sax']],
  ['Winds', ['Dizi', 'Sheng', 'Suona', 'Guan']],
  ['Brass', ['Hn', 'Tpt', 'Tbn', 'Euph', 'Tba']],
  ['Percussion', ['Perc', 'Timp']],
  ['Voices', ['S', 'A', 'T', 'B']],
  ['Group', ['Players']],
  ['Fixed seating', ['SYF1', 'SYF2', 'SYF3', 'SYF4', 'SYFP']]
];
/* The choices on the first screen of the guided setup. "rows" draws the little seating picture. */
const SP_GROUPS = [
  { id: 'orchestra', title: 'Symphony orchestra', blurb: 'Strings, woodwind, brass and percussion', rows: [5, 7, 9, 8], conductor: true },
  { id: 'band', title: 'Concert band', blurb: 'Wind band, symphonic band or wind orchestra', rows: [5, 7, 9, 9], conductor: true },
  { id: 'syfband', title: 'SYF 2027 concert band', blurb: 'Fixed seating at UCC: 4 curved rows and percussion risers', rows: [5, 7, 9, 8], conductor: true },
  { id: 'chinese', title: 'Chinese orchestra', blurb: 'Huqin, plucked strings, winds and percussion', rows: [6, 8, 8, 6], conductor: true },
  { id: 'strings', title: 'String orchestra', blurb: 'Violins, violas, cellos and basses', rows: [4, 6, 6], conductor: true },
  { id: 'choir', title: 'Choir', blurb: 'Singers standing in rows, with or without piano', rows: [8, 9, 9], flat: true, conductor: true },
  { id: 'bigband', title: 'Jazz big band', blurb: 'Saxes, trombones, trumpets and rhythm section', rows: [5, 4, 4], flat: true, conductor: false },
  { id: 'chamber', title: 'Small group', blurb: 'A quartet, quintet or any small ensemble in one arc', rows: [4], conductor: false },
  { id: 'blank', title: 'Just the empty stage', blurb: 'I will place chairs and equipment myself', rows: [] }
];
