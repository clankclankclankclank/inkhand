/* Inkhand — typed text -> realistic handwritten pages. Pure canvas, no build step. */
(() => {
'use strict';

// ---------- constants ----------
const W = 1240, H = 1754; // A4 @150dpi
const FONTS = {
  'Caveat': { k: 1.2 }, 'Homemade Apple': { k: 0.8 }, 'Reenie Beanie': { k: 1.45 },
  'Nothing You Could Do': { k: 0.95 }, 'Shadows Into Light': { k: 1.05 }, 'Kalam': { k: 0.95 },
  'Covered By Your Grace': { k: 1.25 }, 'La Belle Aurore': { k: 1.1 }, 'Zeyada': { k: 1.35 },
  'Waiting for the Sunrise': { k: 1.15 }, 'Cedarville Cursive': { k: 0.95 }, 'Dawning of a New Day': { k: 1.15 },
  'Mansalva': { k: 1.05 }, 'Schoolbell': { k: 0.95 }, 'Handlee': { k: 0.95 },
  'Architects Daughter': { k: 0.92 }, 'Over the Rainbow': { k: 1.25 }, 'Gochi Hand': { k: 0.92 },
};
const INKS = {
  ballpoint: { label: 'Ballpoint', alpha: .93, stroke: .55, blur: 0, grain: .10, skip: .03, dbl: true },
  gel:       { label: 'Gel pen', alpha: .98, stroke: .8, blur: .6, grain: 0, skip: 0, dbl: false },
  fountain:  { label: 'Fountain pen', alpha: .9, stroke: .7, blur: 1.6, grain: 0, skip: 0, dbl: false, pool: true },
  pencil:    { label: 'Pencil (HB)', alpha: .8, stroke: .55, blur: 0, grain: .5, skip: .06, dbl: false },
  marker:    { label: 'Felt-tip', alpha: .9, stroke: 1.5, blur: .5, grain: .03, skip: 0, dbl: false },
};
const COLORS = {
  'Royal blue': '#1d3fb4', 'Classic blue': '#2748c9', 'Black': '#16181d', 'Blue-black': '#1b2547',
  'Dark red': '#a3201f', 'Green': '#1c6b3c', 'Purple': '#5a2d9c', 'Pencil grey': '#4b4b52',
};
const PAPERS = {
  college: { label: 'College ruled', pitch: 51, lines: 'h', margin: 'single' },
  narrow:  { label: 'Narrow ruled', pitch: 42, lines: 'h', margin: 'single' },
  wide:    { label: 'Wide ruled', pitch: 62, lines: 'h', margin: 'single' },
  legal:   { label: 'Legal pad (yellow)', pitch: 54, lines: 'h', margin: 'double', tone: 'yellow' },
  graph:   { label: 'Graph paper', pitch: 40, lines: 'grid', margin: 'none' },
  dotted:  { label: 'Dot grid', pitch: 40, lines: 'dots', margin: 'none' },
  plain:   { label: 'Plain (unruled)', pitch: 54, lines: 'none', margin: 'none' },
  // Penroom's bordered assignment sheet, without the university emblem printed on the original.
  // Text-cleared photos of real assignment sheets from Penroom; pages alternate between the two.
  // shortcut: Penroom's per-photo camera geometry and crease relief are not ported; Inkhand's own phone-photo look applies instead.
  photo:   { label: 'Assignment paper (photo)', pitch: 54, lines: 'none', margin: 'none', photos: ['penroom/paper-1.jpg', 'penroom/paper-2.jpg'], layout: { holes: false } },
  bordered: { label: 'Bordered assignment', pitch: 54, lines: 'none', margin: 'none', border: true, layout: { marginL: 140, marginR: 140, topBand: 170 } },
};
const TONES = { white: '#fcfcfa', cream: '#f6f0e1', yellow: '#f6eea0', recycled: '#ece9e1' };

const DEFAULTS = {
  text: `# Photosynthesis

Photosynthesis is the process by which green plants, algae and some bacteria convert light energy into chemical energy. It takes place mainly in the chloroplasts of leaf cells, where the pigment chlorophyll absorbs sunlight.

The overall reaction can be summarised as follows:
- Carbon dioxide enters the leaf through the stomata
- Water is absorbed by the roots and carried up to the leaves
- Light energy splits water, releasing oxygen as a by-product
- Glucose is produced and stored as starch

Importance
Without photosynthesis there would be no oxygen in the atmosphere and almost no food for living things. Every food chain begins with a producer that captures energy from the sun, so this one process supports nearly all life on Earth.

In conclusion, photosynthesis is essential to maintaining the balance of gases in the air and to providing the energy that flows through every ecosystem.`,
  font: 'Caveat', size: 42, letterSpacing: 0, wordGap: 1, slant: 3,
  wobble: 1.3, rot: 1.6, sizeJ: 5, wordJ: .3, drift: 2, tilt: .18, pressure: .25, mistakes: 2,
  pen: 'ballpoint', color: '#2748c9', thick: .5, opacity: 1,
  paper: 'college', tone: 'white', pitch: 51, marginL: 150, marginR: 70, topBand: 150,
  marginLine: true, holes: true, indent: true, pageNo: 'top',
  hName: '', hRoll: '', hSubject: '', hDate: '', hTitle: '',
  mode: 'scan', camTilt: .4, shadow: .25, light: .2, grain: .35, blur: .3, contrast: 1.04, bright: 1, warmth: .06,
  glyphVar: .55, fatigue: .4, pace: 0, diagramWobble: 35, inserts: 1, bleed: .35, smudge: .25,
  folds: .35, wrinkles: .35, stains: 0, edge: .3,
  persp: .3, noise: .4, dust: .4, glare: .2, jpeg: .82,
  quality: 1, seed: 7,
};

const CONTROLS = [
  { tab: 'text', g: 'Text', open: true, items: [
    { id: 'text', type: 'textarea' },
    { type: 'hint', html: 'Tip: <b># Heading</b> is centred &amp; underlined, <b>[[teh=&gt;the]]</b> crosses out a word and writes the fix, <b>[page break]</b> starts a new page, <b>a | b | c</b> rows make a table, <b>Insert diagram</b> traces a graph image into ink, <b>- item</b> makes bullets, blank lines keep paragraph gaps. Your own handwriting can be added under <b>Writing</b>.' },
    { id: 'diagramWobble', label: 'Diagram line variation', min: 0, max: 100, step: 1 },
  ]},
  { tab: 'writing', g: 'Handwriting', open: true, items: [
    { id: 'font', type: 'font', label: 'Handwriting style' },
    { type: 'builder' },
    { type: 'upload' },
    { id: 'size', label: 'Size', min: 26, max: 70, step: 1 },
    { id: 'letterSpacing', label: 'Letter spacing', min: -3, max: 8, step: .25 },
    { id: 'wordGap', label: 'Word spacing', min: .5, max: 2.2, step: .05 },
    { id: 'slant', label: 'Slant (°)', min: -15, max: 30, step: 1 },
  ]},
  { tab: 'writing', g: 'Natural imperfection', items: [
    { id: 'wobble', label: 'Baseline wobble', min: 0, max: 6, step: .1 },
    { id: 'rot', label: 'Letter rotation (°)', min: 0, max: 8, step: .1 },
    { id: 'sizeJ', label: 'Letter size variation (%)', min: 0, max: 22, step: 1 },
    { id: 'wordJ', label: 'Uneven word gaps', min: 0, max: 1, step: .05 },
    { id: 'drift', label: 'Line drift & start offset', min: 0, max: 10, step: .5 },
    { id: 'tilt', label: 'Line tilt (°)', min: 0, max: 1, step: .02 },
    { id: 'pressure', label: 'Pressure / ink variation', min: 0, max: .8, step: .02 },
    { id: 'mistakes', label: 'Crossed-out mistakes (%)', min: 0, max: 12, step: .5 },
  ]},
  { tab: 'realism', g: 'Realism pack', open: true, items: [
    { type: 'hint', html: 'What separates a real page from a font render: no two letters identical, tiring hand, ink show-through, smudges, folds and scanner flaws.' },
    { id: 'glyphVar', label: 'Per-letter shape variation', min: 0, max: 1, step: .05 },
    { id: 'pace', label: 'Writing pace (neat → hurried)', min: 0, max: 100, step: 1 },
    { id: 'fatigue', label: 'Hand fatigue (messier down the page)', min: 0, max: 1, step: .05 },
    { id: 'inserts', label: 'Caret insertions (^ added words) %', min: 0, max: 6, step: .5 },
    { id: 'bleed', label: 'Ink show-through from back of page', min: 0, max: 1, step: .05 },
    { id: 'smudge', label: 'Smudged ink / graphite', min: 0, max: 1, step: .05 },
  ]},
  { tab: 'paper', g: 'Paper wear', items: [
    { id: 'folds', label: 'Fold creases', min: 0, max: 1, step: .05 },
    { id: 'wrinkles', label: 'Wrinkles & crumple', min: 0, max: 1, step: .05 },
    { id: 'stains', label: 'Coffee / water stains', min: 0, max: 1, step: .05 },
    { id: 'edge', label: 'Worn, darker edges', min: 0, max: 1, step: .05 },
  ]},
  { tab: 'writing', g: 'Pen & ink', items: [
    { id: 'pen', type: 'select', label: 'Pen type', options: Object.entries(INKS).map(([k, v]) => [k, v.label]) },
    { id: 'colorPick', type: 'swatches', label: 'Ink colour' },
    { id: 'thick', label: 'Stroke thickness', min: 0, max: 2.5, step: .05 },
    { id: 'opacity', label: 'Ink strength', min: .4, max: 1, step: .02 },
  ]},
  { tab: 'paper', g: 'Paper & layout', items: [
    { id: 'paper', type: 'papers', label: 'Paper stock', options: Object.entries(PAPERS).map(([k, v]) => [k, v.label]) },
    { id: 'tone', type: 'select', label: 'Paper tone', options: [['white', 'Bright white'], ['cream', 'Cream'], ['yellow', 'Yellow'], ['recycled', 'Recycled grey']] },
    { id: 'pitch', label: 'Line spacing (px)', min: 32, max: 80, step: 1 },
    { id: 'marginL', label: 'Left margin', min: 60, max: 260, step: 2 },
    { id: 'marginR', label: 'Right margin', min: 30, max: 200, step: 2 },
    { id: 'topBand', label: 'Top space', min: 70, max: 300, step: 2 },
    { id: 'marginLine', type: 'check', label: 'Red margin line' },
    { id: 'holes', type: 'check', label: 'Punched holes' },
    { id: 'indent', type: 'check', label: 'Indent paragraphs' },
    { id: 'pageNo', type: 'select', label: 'Page numbers', options: [['none', 'None'], ['top', 'Top right'], ['bottom', 'Bottom centre']] },
  ]},
  { tab: 'text', g: 'Assignment header', items: [
    { type: 'hint', html: 'Written on the first page, like a real submission.' },
    { id: 'hName', type: 'text', label: 'Name' }, { id: 'hRoll', type: 'text', label: 'Roll no. / ID' },
    { id: 'hSubject', type: 'text', label: 'Subject / class' }, { id: 'hDate', type: 'text', label: 'Date' },
    { id: 'hTitle', type: 'text', label: 'Title (centred, underlined)' },
  ]},
  { tab: 'realism', g: 'Scan / photo look', items: [
    { id: 'mode', type: 'select', label: 'Look', options: [['clean', 'Clean digital'], ['scan', 'Flatbed scan'], ['photo', 'Phone photo on desk']] },
    { id: 'camTilt', label: 'Page skew (°)', min: -3, max: 3, step: .05 },
    { id: 'shadow', label: 'Edge shadow', min: 0, max: 1, step: .02 },
    { id: 'light', label: 'Uneven lighting', min: 0, max: 1, step: .02 },
    { id: 'grain', label: 'Paper & scanner grain', min: 0, max: 1, step: .02 },
    { id: 'blur', label: 'Softness (px)', min: 0, max: 1.6, step: .05 },
    { id: 'contrast', label: 'Contrast', min: .8, max: 1.3, step: .01 },
    { id: 'bright', label: 'Brightness', min: .8, max: 1.2, step: .01 },
    { id: 'warmth', label: 'Warm tint', min: 0, max: 1, step: .02 },
    { id: 'persp', label: 'Phone perspective warp', min: 0, max: 1, step: .05 },
    { id: 'glare', label: 'Light glare (photo)', min: 0, max: 1, step: .05 },
    { id: 'noise', label: 'Sensor noise', min: 0, max: 1, step: .05 },
    { id: 'dust', label: 'Dust, hairs & scanner streaks', min: 0, max: 1, step: .05 },
    { id: 'jpeg', label: 'JPEG compression (lower = more artefacts)', min: .45, max: 1, step: .01 },
  ]},
  { tab: 'export', g: 'Export & variation', items: [
    { id: 'quality', type: 'select', label: 'Export quality', options: [['1', 'Standard — 150 dpi'], ['1.333', 'High — 200 dpi'], ['2', 'Print — 300 dpi']] },
    { id: 'seed', type: 'seed', label: 'Variation seed' },
  ]},
];

const PRESETS = {
  'Personal letter': {font:'Cedarville Cursive',size:44,paper:'plain',marginLine:false,holes:false,pageNo:'none',pen:'fountain',mistakes:0,inserts:0,folds:0,wrinkles:0,stains:0,mode:'scan'},
  'Journal': {font:'Caveat',size:40,paper:'dotted',marginLine:false,holes:false,pen:'gel',mistakes:0,inserts:0,mode:'scan'},
  'Invitation': {font:'Homemade Apple',size:48,paper:'plain',marginLine:false,holes:false,pageNo:'none',pen:'gel',mistakes:0,inserts:0,folds:0,wrinkles:0,mode:'scan'},
  'Neat': { font: 'Cedarville Cursive', size: 44, wobble: .6, rot: .7, sizeJ: 2, wordJ: .1, drift: 1, tilt: .05, pressure: .12, mistakes: 0, pen: 'gel', slant: 4 },
  'Everyday': { font: 'Caveat', size: 42, wobble: 1.3, rot: 1.6, sizeJ: 5, wordJ: .3, drift: 2, tilt: .18, pressure: .25, mistakes: 2, pen: 'ballpoint', slant: 3 },
  'Rushed': { font: 'Reenie Beanie', size: 44, pace: 55, wobble: 2.6, rot: 3.2, sizeJ: 11, wordJ: .6, drift: 5, tilt: .4, pressure: .45, mistakes: 6, pen: 'ballpoint', slant: 9, wordGap: .8 },
  'Classroom': { font: 'Kalam', size: 40, wobble: 1.8, rot: 2.2, sizeJ: 7, wordJ: .4, drift: 3, tilt: .25, pressure: .35, mistakes: 4, pen: 'ballpoint', slant: 6, paper: 'wide', pitch: 62 },
  'Phone photo': { font: 'Caveat', size: 42, wobble: 1.5, rot: 1.9, sizeJ: 6, wordJ: .35, drift: 2.6, tilt: .22, pressure: .32, mistakes: 3, pen: 'ballpoint', slant: 4, glyphVar: .7, fatigue: .6, inserts: 1.5, bleed: .45, smudge: .3, folds: .5, wrinkles: .5, edge: .4, stains: .0, mode: 'photo', persp: .35, noise: .5, dust: .5, glare: .25, jpeg: .78, blur: .45, light: .35, shadow: .3, grain: .45 },
  'Pencil notes': { font: 'Shadows Into Light', size: 44, wobble: 1.4, rot: 1.8, sizeJ: 6, wordJ: .3, drift: 2.5, tilt: .2, pressure: .4, mistakes: 3, pen: 'pencil', color: '#4b4b52', slant: 2 },
};

// ---------- state ----------
let S = Object.assign({}, DEFAULTS);
try { Object.assign(S, JSON.parse(localStorage.getItem('inkhand.v1') || localStorage.getItem('scribe.v1') || '{}')); } catch (e) {}
if (!Object.hasOwn(PAPERS, S.paper)) S.paper = DEFAULTS.paper;
if (!Object.hasOwn(INKS, S.pen)) S.pen = DEFAULTS.pen;
if (!Object.hasOwn(TONES, S.tone)) S.tone = DEFAULTS.tone;
if (typeof S.text !== 'string') S.text = DEFAULTS.text;
const save = () => { try { localStorage.setItem('inkhand.v1', JSON.stringify(S)); } catch (e) {} };
// Traced diagrams ({width, height, loops} from Penroom's traceInk) live apart from S so settings stay small.
const DIAGRAMS = {};
try {
  for (const [id, d] of Object.entries(JSON.parse(localStorage.getItem('inkhand.diagrams') || '{}')))
    if (/^\d+$/.test(id) && d && d.width > 0 && d.width <= 640 && d.height > 0 && d.height <= 640 && Array.isArray(d.loops) && d.loops.every((l) => Array.isArray(l) && l.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)))) DIAGRAMS[id] = d;
} catch (e) {}
const saveDiagrams = () => { try { localStorage.setItem('inkhand.diagrams', JSON.stringify(DIAGRAMS)); return true; } catch (e) { return false; } };

// ---------- helpers ----------
function rngOf(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const gauss = (r) => (r() + r() + r() + r() - 2) / 0.58; // ~N(0,1)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const famOf = (f) => `"${f}"`;
const FALLBACK = 'Caveat', FALLBACK_K = 1.2, BANK_K = 1.15, FB_SCALE = FALLBACK_K / BANK_K;
const BANKS = {};
const bankNow = () => (FONTS[S.font] && FONTS[S.font].bank ? BANKS[S.font] : null);
const curFam = () => famOf(bankNow() ? FALLBACK : S.font);
const SWAP = 'cmosuvwxz';
function glyphFor(bank, ch) {
  let list = bank.glyphs[ch], sc = 1;
  if (!list || !list.length) {
    const lo = ch.toLowerCase(), up = ch.toUpperCase();
    if (ch === up && lo !== up && SWAP.includes(lo) && bank.glyphs[lo] && bank.glyphs[lo].length) { list = bank.glyphs[lo]; sc = 1.5; }
    else if (ch === lo && lo !== up && SWAP.includes(lo) && bank.glyphs[up] && bank.glyphs[up].length) { list = bank.glyphs[up]; sc = .68; }
    else return null;
  }
  const avg = list.reduce((a, g) => a + g.w, 0) / list.length;
  return { list, sc, avg };
}
function pickVariant(list, ch, r, last) {
  if (list.length === 1) return list[0];
  let i = Math.floor(r() * list.length);
  if (i === last[ch]) i = (i + 1 + Math.floor(r() * (list.length - 1))) % list.length;
  last[ch] = i; return list[i];
}
function tinted(gl, color) {
  if (gl._tc && gl._tcol === color) return gl._tc;
  const c = mk(gl.c.width, gl.c.height), x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(gl.c, 0, 0);
  gl._tc = c; gl._tcol = color; return c;
}
const fontKey = () => FONTS[S.font] || { k: 1 };
// Writing pace (from Penroom): hurried writing squeezes letters together and loosens every jitter.
const LS = () => S.letterSpacing - (S.pace || 0) / 100 * S.size * .08;
const paceM = () => 1 + (S.pace || 0) / 100 * 1.4;
const normText = (t) => t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/\t/g, '  ');

let noiseTile, grainTile;
function tiles() {
  if (noiseTile) return;
  const r = rngOf(99);
  noiseTile = mk(256, 256);
  let c = noiseTile.getContext('2d'), d = c.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = 240 + r() * 15; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  c.putImageData(d, 0, 0);
  grainTile = mk(128, 128);
  c = grainTile.getContext('2d'); d = c.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 0; d.data[i + 3] = r() * 255; }
  c.putImageData(d, 0, 0);
}

// ---------- layout ----------
function geometry() {
  const P = S.pitch, rows = [];
  for (let k = 1; ; k++) { const y = S.topBand + k * P; if (y > H - 95) break; rows.push(y); }
  return { P, rows, left: S.marginL, right: W - S.marginR };
}

function mangle(w, r) {
  const i = 1 + Math.floor(r() * (w.length - 2)), t = r();
  if (t < .4) return w.slice(0, i) + w.slice(i + 1);
  if (t < .75) return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2);
  return w.slice(0, i) + String.fromCharCode(97 + Math.floor(r() * 26)) + w.slice(i + 1);
}

function layout() {
  const g = geometry(), r = rngOf(S.seed * 7919 + 13);
  const m = mk(4, 4).getContext('2d');
  const fk = fontKey().k, fs = S.size * fk;
  const pages = [];
  let cur, row;
  const newPage = () => { cur = { lines: [], tables: [], figures: [] }; pages.push(cur); row = 0; };
  const ensure = () => { if (row >= g.rows.length) newPage(); };
  newPage();

  const bank0 = bankNow(), EM0 = window.FB.EM;
  const measure = (t, size) => {
    if (window.InkText.complex(t)) { m.font = `${size}px ${curFam()}, sans-serif`; return m.measureText(t).width; }
    if (!bank0) { m.font = `${size}px ${curFam()}`; return m.measureText(t).width + LS() * t.length; }
    let wsum = 0; const sc = size / EM0;
    for (const ch of t) {
      if (ch === ' ') wsum += bank0.space * sc;
      else { const gf = glyphFor(bank0, ch); if (gf) wsum += gf.avg * gf.sc * sc; else { m.font = `${size * FB_SCALE}px ${curFam()}`; wsum += m.measureText(ch).width; } }
      wsum += LS();
    }
    return wsum;
  };

  // header (first page only)
  const field = (label, v) => v.trim() ? `${label}: ${v.trim()}` : '';
  const pair = (a, b) => {
    if (!a && !b) return;
    ensure();
    const items = [];
    const sz = fs * .95;
    if (a) items.push({ t: a, x: 0, w: measure(a, sz) });
    if (b) { const w = measure(b, sz); items.push({ t: b, x: g.right - g.left - w, w }); }
    cur.lines.push({ row: row++, items, size: sz, x0: g.left, kind: 'hdr' });
  };
  pair(field('Name', S.hName), field('Roll No', S.hRoll));
  pair(field('Subject', S.hSubject), field('Date', S.hDate));
  if (S.hTitle.trim()) {
    ensure();
    const sz = fs * 1.2, t = S.hTitle.trim(), w = measure(t, sz);
    cur.lines.push({ row: row++, items: [{ t, x: (g.right - g.left - w) / 2, w }], size: sz, x0: g.left, kind: 'title', underline: true });
  }
  if (cur.lines.length) row++; // blank line after header

  // Tables (from Penroom): rows of "a | b | c" fill the text width; cells wrap and the header repeats on each new page.
  const table = (rows) => {
    const full = g.right - g.left, n = Math.max(...rows.map((r) => r.length)), cols = [...Array(n).keys()];
    const sizing = (sz) => { const pad = sz * .35; return { sz, pad,
      need: cols.map((i) => Math.max(...rows.map((r) => measure(r[i] || '', sz))) + 2 * pad),
      least: cols.map((i) => Math.max(sz, ...rows.flatMap((r) => window.InkText.marked(r[i] || '').map((w) => measure(w.t, sz)))) + 2 * pad) }; };
    let fit = sizing(fs * .85), sumL = fit.least.reduce((a, b) => a + b, 0);
    // Too many columns for the hand's size: write the whole table smaller until the longest words fit.
    if (sumL > full) { fit = sizing(fit.sz * full / sumL * .97); sumL = fit.least.reduce((a, b) => a + b, 0); }
    const { sz, pad, need, least } = fit, sumN = need.reduce((a, b) => a + b, 0);
    let widths = sumN <= full ? need : least.map((l, i) => l + Math.max(0, need[i] - l) * Math.max(0, full - sumL) / Math.max(1, sumN - sumL));
    const k = full / widths.reduce((a, b) => a + b, 0); widths = widths.map((w) => w * k);
    const xs = widths.reduce((a, w) => (a.push(a[a.length - 1] + w), a), [0]), space = measure(' ', sz);
    const wrapCell = (text, i) => {
      const lines = [[]]; let x = 0;
      for (const w of window.InkText.marked(text)) {
        const ww = measure(w.t, sz), line = lines[lines.length - 1], gap = line.length ? space : 0;
        if (line.length && x + gap + ww > widths[i] - 2 * pad) { lines.push([{ ...w, x: 0, w: ww }]); x = ww; }
        else { line.push({ ...w, x: x + gap, w: ww }); x += gap + ww; }
      }
      return lines;
    };
    let tb = null;
    const emit = (cells) => {
      const wrapped = cols.map((i) => wrapCell(cells[i] || '', i)), h = Math.max(1, ...wrapped.map((c) => c.length));
      if (row + h > g.rows.length) { newPage(); tb = null; if (cells !== rows[0]) emit(rows[0]); }
      if (!tb) { tb = { xs: xs.map((x) => g.left + x), bands: [] }; cur.tables.push(tb); }
      for (let l = 0; l < h; l++) cur.lines.push({ row: row + l, size: sz, x0: g.left, kind: 'td', items: wrapped.flatMap((c, i) => (c[l] || []).map((it) => ({ ...it, x: xs[i] + pad + it.x, ins: null }))) });
      tb.bands.push([row, row + h]); row += h;
    };
    ensure(); rows.forEach(emit);
  };
  const isRow = (l) => l.includes('|') && l.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').length > 1;
  const cellsOf = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

  const paras = normText(S.text).split('\n');
  for (let li = 0; li < paras.length; li++) {
    const raw = paras[li];
    const dm = /^\[diagram:(\d+)\]$/.exec(raw.trim()), dg = dm && DIAGRAMS[dm[1]];
    if (dg) {
      // Penroom's sizing in its 794-unit sheet: at most the text width, 420 units tall, or 2x the traced size.
      const k = W / 794, full = g.right - g.left, sc = Math.min(full / dg.width, 420 * k / dg.height, 2 * k), need = Math.ceil(dg.height * sc / g.P + .3);
      if (row && row + need > g.rows.length) newPage();
      cur.figures.push({ id: dm[1], row, x: g.left + (full - dg.width * sc) / 2, sc }); row += need; continue;
    }
    if (isRow(raw)) {
      const rows = [];
      for (; li < paras.length && isRow(paras[li]); li++) if (!/^[\s|:-]+$/.test(paras[li])) rows.push(cellsOf(paras[li])); // skip "---|---" rules
      li--; if (rows.length) table(rows); continue;
    }
    if (window.InkText.isPageBreak(raw)) { if (cur.lines.length || row) newPage(); continue; }
    if (!raw.trim()) { row++; if (row > g.rows.length) { newPage(); } continue; }
    let size = fs, indent = 0, hang = 0, kind = 'p', body = raw.trim(), bullet = null, center = false, underline = false;
    let mm;
    if ((mm = body.match(/^(#{1,2})\s+(.*)$/))) { kind = 'h'; body = mm[2]; size = fs * (mm[1].length === 1 ? 1.22 : 1.1); center = mm[1].length === 1; underline = true; }
    else if ((mm = body.match(/^[-*•]\s+(.*)$/))) { bullet = 'dot'; body = mm[1]; indent = fs * 1.2; hang = indent; }
    else if ((mm = body.match(/^(\d+[.)])\s+(.*)$/))) { bullet = mm[1]; body = mm[2]; indent = fs * 1.35; hang = indent; }
    else if (S.indent) indent = fs * 1.6;

    const marks = window.InkText.marked(body), words = marks.map((w) => w.t), rtlLine = window.InkText.rtl(body);
    let items = [], x = indent, first = true, lineIdx = 0;
    const flush = (isLast) => {
      ensure();
      let x0 = g.left, total = x;
      if (center) { const used = items.length ? items[items.length - 1].x + items[items.length - 1].w : 0; x0 = g.left + (g.right - g.left - used) / 2; }
      if (rtlLine && items.length) {
        const used = items.at(-1).x + items.at(-1).w;
        items = items.map(it => ({...it,x:used-it.x-it.w}));
        x0 = g.right-used;
      }
      const line = { row: row++, items, size, x0, kind, underline: underline && isLast ? false : false };
      if (bullet && lineIdx === 0) line.bullet = bullet;
      if (underline) line.underline = true;
      cur.lines.push(line);
      items = []; x = hang; lineIdx++;
      void total;
    };
    const spaceW = () => Math.max(size * .22, measure(' ', size) * S.wordGap * (1 + (r() - .5) * S.wordJ * 1.2));
    for (let wi = 0; wi < words.length; wi++) {
      const word = words[wi];
      if (S.inserts > 0 && wi > 0 && kind === 'p' && items.length && !items[items.length - 1].strike && !items[items.length - 1].ins && /^[a-z]{2,8}$/.test(word) && r() < S.inserts / 100) { items[items.length - 1].ins = word; continue; }
      if (marks[wi].strike) { const w = measure(word, size), sw = items.length ? spaceW() : 0; if (items.length && x + sw + w > g.right - g.left) flush(); const nx = items.length ? x + sw : x; items.push({ t: word, x: nx, w, strike: true, ins: null }); x = nx + w; continue; }
      const seq = [{ t: word }];
      if (S.mistakes > 0 && wi > 0 && kind === 'p' && /[a-z]{4,}/i.test(word) && r() < S.mistakes / 100) seq.unshift({ t: mangle(word.replace(/[^\w]/g, '') || word, r), strike: true });
      for (const it of seq) {
        const w = measure(it.t, size);
        const sw = items.length ? spaceW() : 0;
        if (items.length && x + sw + w > g.right - g.left) flush();
        const nx = items.length ? x + sw : x;
        items.push({ t: it.t, x: nx, w, strike: it.strike, ins: null });
        x = nx + w;
        first = false;
      }
    }
    if (items.length) flush(true);
    void first;
  }
  return { pages, g };
}

// ---------- drawing ----------
function drawPaper(ctx, g, q, pi = 0) {
  tiles();
  const P = PAPERS[S.paper], tone = P.tone && S.tone === 'white' ? TONES[P.tone] : TONES[S.tone];
  ctx.save(); ctx.scale(q, q);
  ctx.fillStyle = tone; ctx.fillRect(0, 0, W, H);
  const photo = P.photos && PHOTOS[P.photos[Math.max(0, pi) % P.photos.length]];
  // fibres / noise (a photographed sheet already carries its own)
  if (photo) ctx.drawImage(photo, 0, 0, W, H);
  else {
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .55;
    ctx.fillStyle = ctx.createPattern(noiseTile, 'repeat'); ctx.fillRect(0, 0, W, H);
    const r = rngOf(S.seed + 5);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 7; i++) {
      const x = r() * W, y = r() * H, rad = 250 + r() * 450, gr = ctx.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(150,130,90,.06)'); gr.addColorStop(1, 'rgba(150,130,90,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  const lineCol = S.paper === 'legal' ? 'rgba(80,130,190,.6)' : 'rgba(95,145,205,.55)';
  if (P.lines === 'h') {
    ctx.strokeStyle = lineCol; ctx.lineWidth = 1.5;
    for (let y = S.topBand; y < H - 20; y += S.pitch) {
      ctx.strokeStyle = y === S.topBand && S.paper !== 'legal' ? 'rgba(215,85,85,.55)' : lineCol;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
  } else if (P.lines === 'grid') {
    ctx.strokeStyle = 'rgba(110,160,205,.45)'; ctx.lineWidth = 1.2;
    for (let y = S.topBand % S.pitch; y < H; y += S.pitch) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (let x = (S.marginL - 20) % S.pitch; x < W; x += S.pitch) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  } else if (P.lines === 'dots') {
    ctx.fillStyle = 'rgba(100,110,130,.5)';
    for (let y = S.topBand % S.pitch; y < H; y += S.pitch) for (let x = (S.marginL - 20) % S.pitch; x < W; x += S.pitch) { ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill(); }
  }
  if (S.marginLine && P.lines !== 'none' && P.lines !== 'grid' && P.lines !== 'dots') {
    ctx.strokeStyle = 'rgba(210,70,70,.55)'; ctx.lineWidth = 1.8;
    const x = S.marginL - 26;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    if (P.margin === 'double') { ctx.beginPath(); ctx.moveTo(x - 6, 0); ctx.lineTo(x - 6, H); ctx.stroke(); }
  }
  if (P.border) {
    // Penroom's 794-unit A4 frame, scaled to this canvas; corners are deliberately a little off-square like the printed sheet.
    const k = W / 794, navy = '#1a294f';
    ctx.strokeStyle = navy; ctx.lineWidth = 2.5 * k; ctx.lineJoin = 'miter';
    ctx.beginPath(); [[68, 85], [58, 1089], [749, 1091], [755, 85]].forEach(([x, y], i) => i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = navy; ctx.font = `bold ${15 * k}px Arial, sans-serif`; ctx.fillText('Page No.', 570 * k, 75 * k);
    ctx.lineWidth = 1.6 * k; ctx.setLineDash([2 * k, 2 * k]); ctx.beginPath(); ctx.moveTo(637 * k, 75 * k); ctx.lineTo(744 * k, 75 * k); ctx.stroke(); ctx.setLineDash([]);
  }
  if (S.stains > 0) {
    const rs = rngOf(S.seed + 77), sx = W * (.45 + rs() * .45), sy = H * (.5 + rs() * .4), R = 90 + rs() * 70;
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.filter = 'blur(2px)';
    const fillg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R); fillg.addColorStop(0, `rgba(150,105,55,${.05 * S.stains})`); fillg.addColorStop(1, `rgba(150,105,55,${.09 * S.stains})`);
    ctx.fillStyle = fillg; ctx.beginPath(); ctx.arc(sx, sy, R, 0, 7); ctx.fill();
    ctx.strokeStyle = `rgba(120,80,40,${.22 * S.stains})`; ctx.lineWidth = 5;
    ctx.beginPath(); for (let a = 0; a <= 6.4; a += .1) { const rr = R + Math.sin(a * 3 + 1) * 3 + rs() * 2; a ? ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr * .96) : ctx.moveTo(sx + rr, sy); } ctx.stroke();
    ctx.restore();
  }
  if (S.holes) {
    for (const f of [.17, .5, .83]) {
      const y = H * f, x = 52;
      const gr = ctx.createRadialGradient(x, y, 8, x, y, 24);
      gr.addColorStop(0, 'rgba(0,0,0,.0)'); gr.addColorStop(1, 'rgba(0,0,0,.10)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 24, 0, 7); ctx.fill();
      ctx.fillStyle = '#d8d8d5'; ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 17, .6, 3.7); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawInk(ctx, page, pi, g, q) {
  tiles();
  const ink = INKS[S.pen], color = S.color;
  const fk = fontKey().k, bank = bankNow(), { EM, BASEY, BAND } = window.FB, lastPick = {};
  ctx.save(); ctx.scale(q, q);
  ctx.lineJoin = 'round'; ctx.textBaseline = 'alphabetic';
  const slant = Math.tan(S.slant * Math.PI / 180);
  const stroke = S.thick * (ink.stroke / .55) * .5 + (ink.stroke - .55) * .4;

  const strokeLine = (r2, x1, x2, y, amp, passes, lw) => {
    ctx.save(); ctx.globalAlpha = .85 * S.opacity; ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath();
    let dir = 1, x = x1 - 3;
    ctx.moveTo(x, y + (r2() - .5) * amp);
    for (let p = 0; p < passes; p++) {
      const tx = dir > 0 ? x2 + 3 : x1 - 3;
      const steps = 4;
      for (let s = 1; s <= steps; s++) ctx.lineTo(x + (tx - x) * s / steps, y + (r2() - .5) * amp * 2 + (p % 2 ? amp * .5 : -amp * .5));
      x = tx; dir = -dir;
    }
    ctx.stroke(); ctx.restore();
  };

  const pageNo = (txt, x, y) => {
    ctx.font = `${S.size * fk * .8}px ${curFam()}`; ctx.fillStyle = color; ctx.globalAlpha = .85; ctx.fillText(txt, x, y); ctx.globalAlpha = 1;
  };

  for (const line of page.lines) {
    const r2 = rngOf(S.seed * 131 + pi * 977 + line.row * 31 + 7);
    const lineY = g.rows[line.row];
    const pm = paceM(), slope = gauss(r2) * S.tilt * pm * Math.PI / 180 * .5;
    const baseY = lineY - 3 + gauss(r2) * S.drift * pm * .35;
    const startX = line.x0 + gauss(r2) * S.drift * .6;
    const fm = S.fatigue * (line.row / Math.max(1, g.rows.length));
    const wobM = (1 + fm * 1.6) * pm, rotM = (1 + fm * 1.2) * pm, lineA = 1 - S.pressure * .45 * Math.abs(gauss(r2)) * .5;
    const size = line.size * (1 + fm * .05);
    const sizeFor = () => size * (1 + gauss(r2) * S.sizeJ * pm / 100 * .6);
    ctx.font = `${size}px ${curFam()}`;

    if (line.bullet) {
      const bx = startX + size * .35, by = baseY - size * .3;
      ctx.fillStyle = color; ctx.globalAlpha = .9 * S.opacity;
      if (line.bullet === 'dot') { ctx.beginPath(); ctx.ellipse(bx, by, size * .08, size * .075, r2() * 2, 0, 7); ctx.fill(); }
      else { ctx.font = `${size}px ${curFam()}`; ctx.fillText(line.bullet, startX + size * .05, baseY); }
      ctx.globalAlpha = 1;
    }

    for (const it of line.items) {
      const wdy = gauss(r2) * S.wobble * wobM * .6, wrot = gauss(r2) * S.rot * rotM * .5 * Math.PI / 180;
      const wsc = 1 + gauss(r2) * S.sizeJ * pm / 100 * .5, wa = 1 - Math.abs(gauss(r2)) * S.pressure * .12;
      const ix = startX + it.x;
      const sy = (x) => baseY + (x - line.x0) * Math.tan(slope);
      // Keep complex-script clusters together for browser shaping and fallback fonts.
      if (window.InkText.complex(it.t)) {
        ctx.save();ctx.translate(ix,sy(ix)+wdy);ctx.rotate(wrot+slope);
        ctx.font=`${size*wsc}px ${curFam()}, sans-serif`;ctx.direction=window.InkText.rtl(it.t)?'rtl':'ltr';ctx.textAlign='left';
        ctx.fillStyle=color;ctx.globalAlpha=ink.alpha*S.opacity*lineA*wa;ctx.fillText(it.t,0,0);ctx.restore();
        continue;
      }
      let gx = 0, bx = 0;
      for (let i = 0; i < it.t.length; i++) {
        const ch = it.t[i];
        if (ch === ' ') continue;
        ctx.font = bank ? `${size * FB_SCALE}px ${curFam()}` : `${size}px ${curFam()}`;
        let adv, gl = null, gsc = 1;
        if (bank) {
          const gf = glyphFor(bank, ch);
          if (gf) { gl = pickVariant(gf.list, ch, r2, lastPick); gsc = gf.sc; adv = bx; bx += gl.w * gsc * size / EM + LS(); }
          else { adv = bx; bx += ctx.measureText(ch).width + LS(); }
        } else adv = ctx.measureText(it.t.slice(0, i)).width + LS() * i;
        gx = ix + adv;
        const cs = sizeFor() * wsc;
        const dy = wdy + gauss(r2) * S.wobble * wobM * .5 + Math.sin(gx * .02 + pi) * S.wobble * wobM * .25;
        const rot = wrot + gauss(r2) * S.rot * rotM * Math.PI / 180 * .5;
        let a = ink.alpha * S.opacity * lineA * wa * (1 - S.pressure * r2() * .5);
        if (i === 0 && ink.pool) a = Math.min(1, a * 1.15);
        if (r2() < ink.skip) a *= .78;
        ctx.save();
        ctx.translate(gx, sy(gx) + dy);
        ctx.rotate(rot + slope);
        ctx.transform(1, 0, -slant - gauss(r2) * S.glyphVar * .07, 1, gauss(r2) * S.glyphVar * .7, 0);
        ctx.scale(1 + gauss(r2) * S.glyphVar * .05, 1 + gauss(r2) * S.glyphVar * .06);
        ctx.fillStyle = color; ctx.strokeStyle = color; ctx.globalAlpha = a;
        ctx.shadowColor = color; ctx.shadowBlur = ink.blur * (gl ? .6 : 1);
        if (gl) {
          const k2 = cs * gsc / EM, tc = tinted(gl, color);
          ctx.drawImage(tc, 0, -BASEY * k2, gl.w * k2, BAND * k2);
          if (S.thick > .5) { ctx.shadowBlur = 0; ctx.globalAlpha = a * Math.min(.6, (S.thick - .4) * .35); ctx.drawImage(tc, .45, -BASEY * k2 + .25, gl.w * k2, BAND * k2); }
        } else {
          ctx.font = bank ? `${cs * FB_SCALE}px ${curFam()}` : `${cs}px ${curFam()}`;
          ctx.lineWidth = Math.max(0, stroke * (.8 + r2() * .4));
          if (ctx.lineWidth > .05) ctx.strokeText(ch, 0, 0);
          ctx.fillText(ch, 0, 0);
          if (ink.dbl && r2() < .5) { ctx.globalAlpha = a * .35; ctx.shadowBlur = 0; ctx.fillText(ch, .45, .2); }
        }
        ctx.restore();
      }
      if (it.ins) {
        const jx = ix + it.w + size * .12, ss = size * .5;
        ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.globalAlpha = .9 * S.opacity * lineA;
        ctx.translate(jx - ss * .3, sy(jx) - size * .62); ctx.rotate(-.05 + gauss(r2) * .03);
        if (bank) { let px = 0; for (const c2 of it.ins) { const gf = glyphFor(bank, c2); if (!gf) continue; const g2 = pickVariant(gf.list, c2, r2, lastPick), k3 = ss * gf.sc / EM; ctx.drawImage(tinted(g2, color), px, -BASEY * k3, g2.w * k3, BAND * k3); px += g2.w * k3; } }
        else { ctx.font = `${ss}px ${curFam()}`; ctx.lineWidth = Math.max(0, stroke * .6); if (ctx.lineWidth > .05) ctx.strokeText(it.ins, 0, 0); ctx.fillText(it.ins, 0, 0); }
        ctx.restore();
        ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = .9 * S.opacity; ctx.lineWidth = 1.7 + S.thick * .4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const cy0 = sy(jx) + size * .12;
        ctx.beginPath(); ctx.moveTo(jx - 7, cy0 + 7 + gauss(r2) * .5); ctx.lineTo(jx + gauss(r2) * .5, cy0 - 3); ctx.lineTo(jx + 7, cy0 + 7 + gauss(r2) * .5); ctx.stroke();
        ctx.restore();
      }
      if (it.strike) {
        const y = sy(ix + it.w / 2) - size * .28 + wdy;
        strokeLine(r2, ix, ix + it.w, y, size * .1, 3 + Math.floor(r2() * 2), 1.5 + S.thick * .6);
      }
    }
    if (line.underline) {
      const first = line.items[0], last = line.items[line.items.length - 1];
      const x1 = startX + first.x - 4, x2 = startX + last.x + last.w + 4;
      ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = .9 * S.opacity; ctx.lineWidth = 1.8 + S.thick * .5; ctx.lineCap = 'round';
      const yb = baseY + size * .16;
      ctx.beginPath(); ctx.moveTo(x1, yb + gauss(r2));
      ctx.bezierCurveTo(x1 + (x2 - x1) * .3, yb + 2 + gauss(r2), x1 + (x2 - x1) * .7, yb - 1.5 + gauss(r2), x2, yb + 1 + gauss(r2));
      ctx.stroke(); ctx.restore();
    }
  }

  // diagrams: traced outlines filled in ink, gently warped by the line-variation slider
  for (const f of page.figures || []) {
    const dg = DIAGRAMS[f.id]; if (!dg) continue;
    const top = g.rows[f.row] - g.P * .78, wob = S.diagramWobble / 100 * W / 794, ph = +f.id % 17 + S.seed % 19;
    const d = contourPath(dg.loops, (a, b) => [f.x + a * f.sc + wob * (Math.sin(b / 18 + ph) + .5 * Math.sin(a / 24)), top + b * f.sc + wob * (Math.sin(a / 19 + ph) + .5 * Math.sin(b / 16))], wob ? 14 : Infinity);
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = ink.alpha * S.opacity; ctx.fill(new Path2D(d), 'evenodd'); ctx.restore();
  }

  // table rules: one slightly bowed pen line per border
  for (const tb of page.tables || []) {
    const r3 = rngOf(S.seed * 59 + pi * 13 + tb.bands[0][0]), P = g.P;
    const top = (rw) => g.rows[rw] - P * .78, y0 = top(tb.bands[0][0]), y1 = g.rows[tb.bands[tb.bands.length - 1][1] - 1] + P * .22;
    ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = .82 * S.opacity; ctx.lineWidth = 1.3 + S.thick * .5; ctx.lineCap = 'round';
    const pen = (x1, ya, x2, yb) => { const bow = (r3() - .5) * 3; ctx.beginPath(); ctx.moveTo(x1 + (r3() - .5) * 2, ya + (r3() - .5) * 2); ctx.quadraticCurveTo((x1 + x2) / 2 + (ya !== yb ? bow : 0), (ya + yb) / 2 + (ya === yb ? bow : 0), x2 + (r3() - .5) * 2, yb + (r3() - .5) * 2); ctx.stroke(); };
    for (const [a] of tb.bands) pen(tb.xs[0], top(a), tb.xs[tb.xs.length - 1], top(a));
    pen(tb.xs[0], y1, tb.xs[tb.xs.length - 1], y1);
    for (const x of tb.xs) pen(x, y0, x, y1);
    ctx.restore();
  }

  // page numbers
  if (S.pageNo !== 'none' && pi >= 0) {
    ctx.font = `${S.size * fk * .8}px ${curFam()}`;
    if (S.pageNo === 'top') { if (PAPERS[S.paper].border) pageNo(String(pi + 1), 680 * W / 794, 71 * W / 794); else pageNo(String(pi + 1), W - S.marginR - 10, S.topBand - 14); }
    else pageNo(`- ${pi + 1} -`, W / 2 - 20, H - 60);
  }
  ctx.restore();

  // grain: removes ink in a speckle so pencil/ballpoint look physical
  const gr = Math.min(1, ink.grain + S.pressure * .25);
  if (gr > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = gr;
    ctx.fillStyle = ctx.createPattern(grainTile, 'repeat'); ctx.fillRect(0, 0, W * q, H * q); ctx.restore();
  }
  // smudges: drag a faint blurred copy of some lines sideways
  if (S.smudge > 0 && 'filter' in ctx) {
    const rs = rngOf(S.seed * 17 + pi * 5 + 1), pencil = S.pen === 'pencil' ? 1.6 : 1;
    for (const line of page.lines) {
      if (rs() > S.smudge * .45 * pencil) continue;
      const y0 = Math.max(0, (g.rows[line.row] - line.size * 1.1) * q), bh = Math.min(H * q - y0, line.size * 1.5 * q);
      const tmp = mk(W * q, bh); tmp.getContext('2d').drawImage(ctx.canvas, 0, y0, W * q, bh, 0, 0, W * q, bh);
      const dx = (6 + rs() * 16) * q, dy = (rs() - .3) * 5 * q, x0 = (line.x0 + rs() * W * .45) * q;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, W * q - x0 - S.marginR * q * .5, bh); ctx.clip();
      ctx.filter = `blur(${(2 + rs() * 3) * q}px)`; ctx.globalAlpha = .1 + S.smudge * .22 * pencil * (.5 + rs() * .5);
      ctx.drawImage(tmp, dx, y0 + dy); ctx.restore();
    }
  }
}

function drawTri(c, img, s, d) {
  const [s0, s1, s2] = s, [d0, d1, d2] = d;
  const det = (s1.x - s0.x) * (s2.y - s0.y) - (s2.x - s0.x) * (s1.y - s0.y);
  const a = ((d1.x - d0.x) * (s2.y - s0.y) - (d2.x - d0.x) * (s1.y - s0.y)) / det;
  const b = ((d1.y - d0.y) * (s2.y - s0.y) - (d2.y - d0.y) * (s1.y - s0.y)) / det;
  const cc = ((s1.x - s0.x) * (d2.x - d0.x) - (s2.x - s0.x) * (d1.x - d0.x)) / det;
  const dd = ((s1.x - s0.x) * (d2.y - d0.y) - (s2.x - s0.x) * (d1.y - d0.y)) / det;
  const e = d0.x - a * s0.x - cc * s0.y, f = d0.y - b * s0.x - dd * s0.y;
  const mx = (d0.x + d1.x + d2.x) / 3, my = (d0.y + d1.y + d2.y) / 3;
  c.save(); c.beginPath();
  [d0, d1, d2].forEach((p, k) => { const L = Math.hypot(p.x - mx, p.y - my) || 1, x = p.x + (p.x - mx) / L * .8, y = p.y + (p.y - my) / L * .8; k ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.closePath(); c.clip(); c.transform(a, b, cc, dd, e, f); c.drawImage(img, 0, 0); c.restore();
}
function drawWarped(c, img, w, h, quad, N) {
  const P = (u, v) => ({
    x: (1 - v) * ((1 - u) * quad[0].x + u * quad[1].x) + v * ((1 - u) * quad[3].x + u * quad[2].x),
    y: (1 - v) * ((1 - u) * quad[0].y + u * quad[1].y) + v * ((1 - u) * quad[3].y + u * quad[2].y) });
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const u0 = i / N, u1 = (i + 1) / N, v0 = j / N, v1 = (j + 1) / N;
    const S00 = { x: u0 * w, y: v0 * h }, S10 = { x: u1 * w, y: v0 * h }, S01 = { x: u0 * w, y: v1 * h }, S11 = { x: u1 * w, y: v1 * h };
    drawTri(c, img, [S00, S10, S01], [P(u0, v0), P(u1, v0), P(u0, v1)]);
    drawTri(c, img, [S10, S11, S01], [P(u1, v0), P(u1, v1), P(u0, v1)]);
  }
}

// creases and crumples painted straight onto the page
function wear(c, w, h, q, r) {
  const wr = S.wrinkles;
  if (wr > 0) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    const n = Math.round(10 + wr * 26);
    for (let i = 0; i < n; i++) {
      let x = r() * w, y = r() * h, ang = r() * Math.PI, len = (80 + r() * 380) * q;
      const pts = [[x, y]];
      for (let k = 0; k < 6; k++) { ang += gauss(r) * .25; x += Math.cos(ang) * len / 6; y += Math.sin(ang) * len / 6; pts.push([x, y]); }
      const lw = (1 + r() * 2.4) * q, k = .35 + r() * .65;
      for (const [off, col] of [[lw, `rgba(0,0,0,${.07 * wr * k})`], [-lw * .4, `rgba(255,255,255,${.12 * wr * k})`]]) {
        c.strokeStyle = col; c.lineWidth = lw; c.filter = `blur(${.8 * q}px)`;
        c.beginPath(); pts.forEach((p, n2) => n2 ? c.lineTo(p[0] + off * .6, p[1] + off) : c.moveTo(p[0] + off * .6, p[1] + off)); c.stroke();
      }
    }
    c.restore();
  }
  const f = S.folds;
  if (f > 0) {
    const horiz = [h / 3 + gauss(r) * 6 * q, h * 2 / 3 + gauss(r) * 6 * q];
    const draw = (vertical, pos) => {
      c.save(); c.filter = 'none';
      const len = vertical ? h : w, th = 22 * q;
      const g1 = vertical ? c.createLinearGradient(pos - th, 0, pos + th, 0) : c.createLinearGradient(0, pos - th, 0, pos + th);
      g1.addColorStop(0, 'rgba(0,0,0,0)'); g1.addColorStop(.46, `rgba(0,0,0,${.05 * f})`); g1.addColorStop(.5, `rgba(0,0,0,${.2 * f})`); g1.addColorStop(.52, `rgba(255,255,255,${.28 * f})`); g1.addColorStop(.62, `rgba(255,255,255,${.05 * f})`); g1.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g1;
      // creases fade a little along their length
      c.globalAlpha = .75 + r() * .25;
      if (vertical) c.fillRect(pos - th, 0, th * 2, len); else c.fillRect(0, pos - th, len, th * 2);
      c.restore();
    };
    horiz.forEach((y) => draw(false, y));
    if (f > .6) draw(true, w / 2 + gauss(r) * 8 * q);
  }
}

function addNoise(c, w, h, amt) {
  const id = c.getImageData(0, 0, w, h), d = id.data, amp = amt * 16;
  let s = 2463534242;
  for (let i = 0; i < d.length; i += 4) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    const l = ((s & 255) - 127.5) / 127.5 * amp, a = (((s >>> 8) & 255) - 127.5) / 127.5 * amp * .3, b = (((s >>> 16) & 255) - 127.5) / 127.5 * amp * .3;
    d[i] += l + a; d[i + 1] += l - a * .5 - b * .5; d[i + 2] += l + b;
  }
  c.putImageData(id, 0, 0);
}

function scannerFlaws(c, w, h, q, r, photo) {
  const dd = S.dust;
  if (dd <= 0) return;
  c.save();
  for (let i = 0; i < 40 * dd; i++) {
    c.fillStyle = `rgba(30,25,20,${.15 + r() * .5})`; c.beginPath(); c.ellipse(r() * w, r() * h, (.5 + r() * 1.5) * q, (.5 + r() * 1.5) * q, r() * 3, 0, 7); c.fill();
  }
  c.lineCap = 'round';
  for (let i = 0; i < 2 * dd; i++) {
    c.strokeStyle = `rgba(35,30,28,${.18 + r() * .25})`; c.lineWidth = (.7 + r()) * q;
    const x = r() * w, y = r() * h, L = (30 + r() * 70) * q, a = r() * 6.28;
    c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + Math.cos(a) * L * .4 + gauss(r) * 14 * q, y + Math.sin(a) * L * .4 + gauss(r) * 14 * q, x + Math.cos(a + 1) * L * .8, y + Math.sin(a + 1) * L * .8, x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke();
  }
  if (!photo) {
    for (let i = 0; i < 1 + 3 * dd; i++) { const x = r() * w; c.fillStyle = `rgba(0,0,0,${.012 + r() * .03})`; c.fillRect(x, 0, (1 + r() * 2) * q, h); }
    const eg = c.createLinearGradient(0, 0, 0, 10 * q); eg.addColorStop(0, `rgba(0,0,0,${.35 * dd})`); eg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = eg; c.fillRect(0, 0, w, 10 * q);
  }
  c.restore();
}

async function compose(paper, inkc, q, pi) {
  const w = W * q, h = H * q;
  const r = rngOf(S.seed * 53 + pi * 11 + 3);
  const flat = mk(w, h), fc = flat.getContext('2d');
  fc.drawImage(paper, 0, 0);
  // ink showing through from the reverse side
  if (S.bleed > 0 && 'filter' in fc) {
    fc.save(); fc.globalCompositeOperation = 'multiply'; fc.globalAlpha = S.bleed * .17; fc.filter = `blur(${1.6 * q}px)`;
    fc.translate(w, (r() - .5) * 14 * q); fc.scale(-1, 1); fc.drawImage(inkc, 0, 0); fc.restore();
  }
  fc.globalCompositeOperation = 'multiply'; fc.drawImage(inkc, 0, 0); fc.globalCompositeOperation = 'source-over';
  wear(fc, w, h, q, r);
  if (S.mode === 'clean') return flat;

  // colour / softness pass once, then place the page
  const filt = mk(w, h), fx = filt.getContext('2d');
  if ('filter' in fx) fx.filter = `contrast(${S.contrast}) brightness(${S.bright}) blur(${S.blur * q}px)`;
  fx.drawImage(flat, 0, 0);

  const out = mk(w, h), c = out.getContext('2d');
  const a = (S.camTilt + gauss(r) * .12) * Math.PI / 180;
  const photo = S.mode === 'photo';
  if (photo) {
    const dg = c.createLinearGradient(0, 0, w, h);
    dg.addColorStop(0, '#5a4a3a'); dg.addColorStop(1, '#2d2822');
    c.fillStyle = dg; c.fillRect(0, 0, w, h);
    tiles(); c.globalAlpha = .3; c.globalCompositeOperation = 'multiply'; c.fillStyle = c.createPattern(noiseTile, 'repeat'); c.fillRect(0, 0, w, h);
    c.globalAlpha = .07; c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#000'; c.lineWidth = 1.4 * q;
    for (let i = 0; i < 90; i++) { const y = r() * h; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 120 * q) c.lineTo(x, y + Math.sin(x * .004 + i) * 6 * q + gauss(r) * q); c.stroke(); }
    c.globalAlpha = 1;
    c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 45 * q; c.shadowOffsetY = 14 * q; c.shadowOffsetX = 5 * q; c.fillStyle = '#000'; c.fillRect(0, 0, 0, 0); c.restore();
    const P = S.persp, m = .06 + .5 * 0 , j = () => gauss(r) * .012 * P * 2;
    const sc = .9, cx = w / 2 + gauss(r) * 10 * q, cy = h / 2;
    const cor = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
      let x = sx * w * sc / 2, y = sy * h * sc / 2;
      const px = x + (sy > 0 ? 1 : -1) * 0 + w * j() + (sy < 0 ? -1 : 1) * w * .03 * P * (sx * .5 + .5) * 0;
      const rx = px * Math.cos(a) - (y + h * j()) * Math.sin(a), ry = px * Math.sin(a) + (y + h * j()) * Math.cos(a);
      return { x: cx + rx, y: cy + ry };
    });
    // soft shadow under page
    c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 40 * q; c.shadowOffsetY = 12 * q; c.fillStyle = '#000';
    c.beginPath(); cor.forEach((p, k) => k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.fill(); c.restore();
    drawWarped(c, filt, w, h, cor, 14);
  } else {
    const sc = Math.cos(Math.abs(a)) + Math.sin(Math.abs(a)) * Math.max(w / h, h / w) + .003;
    c.save(); c.translate(w / 2, h / 2); c.rotate(a); c.scale(sc, sc); c.drawImage(filt, -w / 2, -h / 2); c.restore();
  }

  // overlays
  c.save(); c.globalCompositeOperation = 'multiply';
  const sh = S.shadow;
  if (sh > 0) {
    const lg = c.createLinearGradient(0, 0, w * .09, 0); lg.addColorStop(0, `rgba(0,0,0,${.5 * sh})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = lg; c.fillRect(0, 0, w * .09, h);
    const vg = c.createRadialGradient(w / 2, h / 2, h * .35, w / 2, h / 2, h * .85);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(40,30,20,${.55 * sh})`);
    c.fillStyle = vg; c.fillRect(0, 0, w, h);
  }
  if (S.edge > 0) {
    const e = S.edge * .22, t = 36 * q;
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [[0, 0, 0, t, 0, 0, w, t], [0, h, 0, h - t, 0, h - t, w, t], [w, 0, w - t, 0, w - t, 0, t, h]]) {
      const g2 = c.createLinearGradient(x0, y0, x1, y1); g2.addColorStop(0, `rgba(90,70,40,${e})`); g2.addColorStop(1, 'rgba(90,70,40,0)'); c.fillStyle = g2; c.fillRect(rx, ry, rw, rh);
    }
  }
  if (S.light > 0) {
    const ang = r() * Math.PI * 2, cx = w / 2, cy = h / 2, d = Math.hypot(w, h) / 2;
    const lg = c.createLinearGradient(cx - Math.cos(ang) * d, cy - Math.sin(ang) * d, cx + Math.cos(ang) * d, cy + Math.sin(ang) * d);
    lg.addColorStop(0, 'rgba(255,255,255,1)'); lg.addColorStop(1, `rgba(${255 - 60 * S.light},${255 - 62 * S.light},${255 - 68 * S.light},1)`);
    c.fillStyle = lg; c.fillRect(0, 0, w, h);
  }
  if (S.warmth > 0) { c.fillStyle = `rgba(255,${255 - 22 * S.warmth},${255 - 70 * S.warmth},1)`; c.fillRect(0, 0, w, h); }
  if (S.grain > 0) {
    tiles(); c.globalAlpha = S.grain * .55; c.fillStyle = c.createPattern(noiseTile, 'repeat');
    c.save(); c.translate(r() * 200, r() * 200); c.fillRect(-256, -256, w + 512, h + 512); c.restore();
  }
  c.restore();
  if (photo && S.glare > 0) {
    c.save(); c.globalCompositeOperation = 'screen';
    const gx = w * (.2 + r() * .6), gy = h * (.15 + r() * .4), gr = c.createRadialGradient(gx, gy, 0, gx, gy, h * .5);
    gr.addColorStop(0, `rgba(255,252,240,${.42 * S.glare})`); gr.addColorStop(1, 'rgba(255,252,240,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.restore();
  }
  scannerFlaws(c, w, h, q, r, photo);
  if (S.noise > 0) addNoise(c, w, h, S.noise);
  if (S.jpeg < .99) {
    try {
      const blob = await new Promise((res) => out.toBlob(res, 'image/jpeg', S.jpeg));
      const bmp = await createImageBitmap(blob); c.drawImage(bmp, 0, 0);
    } catch (e) {}
  }
  return out;
}

// ---------- rendering pipeline ----------
let LAYOUT = null, token = 0;
const PHOTOS = {};
async function ensureFont() {
  try { await document.fonts.load(`40px ${curFam()}`, 'AaBbYyZz0129.,'); } catch (e) {}
  for (const src of PAPERS[S.paper].photos || []) if (!PHOTOS[src]) { const img = new Image(); img.src = src; try { await img.decode(); PHOTOS[src] = img; } catch (e) {} }
}

async function renderOne(pi, q) {
  const page = LAYOUT.pages[pi], g = LAYOUT.g;
  const paper = mk(W * q, H * q), inkc = mk(W * q, H * q);
  drawPaper(paper.getContext('2d'), g, q, pi);
  drawInk(inkc.getContext('2d'), page, pi, g, q);
  return compose(paper, inkc, q, pi);
}

const pagesEl = document.getElementById('pages'), statusEl = document.getElementById('status');
function ensurePageEls(n) {
  while (pagesEl.children.length < n) {
    const i = pagesEl.children.length;
    const wrap = document.createElement('div'); wrap.className = 'pg';
    wrap.innerHTML = `<span class="no">Page ${i + 1}</span><button class="mini dl">PNG</button><canvas width="${W}" height="${H}"></canvas>`;
    wrap.querySelector('.dl').onclick = () => exportPng(i).catch(reportExportError);
    pagesEl.appendChild(wrap);
  }
  while (pagesEl.children.length > n) pagesEl.lastChild.remove();
  applyZoom();
}
function applyZoom() {
  const z = +document.getElementById('zoom').value;
  for (const el of pagesEl.children) el.style.width = `min(${z}%, ${z * 9}px)`;
}

async function render() {
  const my = ++token;
  statusEl.textContent = 'Writing…'; pagesEl.classList.add('busy');
  try {
  await ensureFont();
  if (my !== token) return;
  LAYOUT = layout();
  const n = Math.min(LAYOUT.pages.length, 40);
  ensurePageEls(n);
  for (let i = 0; i < n; i++) {
    await new Promise((r) => setTimeout(r, 0));
    if (my !== token) return;
    const out = await renderOne(i, 1);
    if (my !== token) return;
    const cv = pagesEl.children[i].querySelector('canvas');
    cv.width = W; cv.height = H;
    cv.getContext('2d').drawImage(out, 0, 0);
  }
  pagesEl.classList.remove('busy');
  const words = (S.text.match(/\S+/g) || []).length;
  statusEl.textContent = `${n} page${n > 1 ? 's' : ''} · ${words} words · A4`;
  } catch (error) {
    if (my === token) statusEl.textContent = error.message || 'Preview rendering failed.';
  } finally {
    if (my === token) pagesEl.classList.remove('busy');
  }
}
let timer; const schedule = () => { save(); updateSample(); clearTimeout(timer); timer = setTimeout(render, 140); };

// ---------- export ----------
const dl = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
const toBlob = (cv, type, qual) => new Promise((resolve, reject) => cv.toBlob(blob => blob ? resolve(blob) : reject(new Error('Canvas export failed')), type, qual));
const reportExportError = error => { statusEl.textContent = error.message || 'Export failed.'; };
async function exportPng(i) {
  statusEl.textContent = 'Rendering PNG…';
  await ensureFont(); LAYOUT = layout();
  if (!LAYOUT.pages[i]) throw new Error('That page no longer exists. Choose a current page.');
  const cv = await renderOne(i, +S.quality);
  dl(await toBlob(cv, 'image/png'), `inkhand-page-${i + 1}.png`);
  statusEl.textContent = 'Saved.';
}
async function exportAllPng() {
  await ensureFont(); LAYOUT = layout();
  for (let i = 0; i < Math.min(LAYOUT.pages.length, 40); i++) { statusEl.textContent = `Rendering PNG ${i + 1}…`; await new Promise((r) => setTimeout(r, 30)); dl(await toBlob(await renderOne(i, +S.quality), 'image/png'), `inkhand-page-${i + 1}.png`); }
  statusEl.textContent = 'Saved.';
}
async function exportPdf() {
  await ensureFont(); LAYOUT = layout();
  const pgs = [], n = Math.min(LAYOUT.pages.length, 40);
  for (let i = 0; i < n; i++) {
    statusEl.textContent = `Building PDF — page ${i + 1} of ${n}…`;
    await new Promise((r) => setTimeout(r, 30));
    const cv = await renderOne(i, +S.quality);
    const b = await toBlob(cv, 'image/jpeg', .92);
    pgs.push({ data: new Uint8Array(await b.arrayBuffer()), w: cv.width, h: cv.height, text: document.getElementById('pdfTextLayer').checked ? window.InkText.pageText(LAYOUT.pages[i]) : '' });
  }
  dl(window.buildPDF(pgs), 'inkhand-generated.pdf');
  statusEl.textContent = 'PDF saved.';
}

// ---------- UI ----------
const panel = document.getElementById('panel');
const bound = {}; // id -> {set(value)}
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.addhand')) window.FBUI.open(); });
function field(c) {
  const id = c.id, wrap = document.createElement('div'); wrap.className = 'f';
  const set = (v) => { S[id] = v; schedule(); };
  if (c.type === 'hint') { wrap.innerHTML = `<div class="hint">${c.html}</div>`; return wrap; }
  if (c.type === 'textarea') {
    const t = document.createElement('textarea'); t.value = S.text; t.spellcheck = false;
    t.oninput = () => set(t.value); wrap.appendChild(t); bound[id] = (v) => (t.value = v);
    const row = document.createElement('div'); row.className = 'row2';
    row.innerHTML = '<button class="mini" id="btnSample">Insert sample</button><button class="mini" id="btnClear">Clear</button><button class="mini" id="btnBreak" title="Start a new page here">Page break</button><button class="mini" id="btnCorrect" title="Cross out the selected word and write a correction beside it">Correction</button><label class="mini" title="Trace a graph or diagram image into ink">Insert diagram<input type="file" accept="image/png,image/jpeg,image/webp" hidden></label><span class="hint" id="diagramStatus" role="status"></span>';
    wrap.appendChild(row);
    row.children[2].onclick = () => { const a = t.selectionStart, nl = a && t.value[a - 1] !== '\n' ? '\n' : ''; t.setRangeText(nl + '[page break]\n', a, t.selectionEnd, 'end'); set(t.value); t.focus(); };
    row.querySelector('input[type=file]').onchange = async (e) => {
      const file = e.target.files[0], st = row.querySelector('#diagramStatus'); if (!file) return;
      const url = URL.createObjectURL(file);
      try {
        const img = new Image(); img.src = url; await img.decode();
        // Forget traces no longer in the text (pruned only on upload, so undoing a deletion still works until then).
        for (const old of Object.keys(DIAGRAMS)) if (!S.text.includes(`[diagram:${old}]`)) delete DIAGRAMS[old];
        const id = String(Date.now()); DIAGRAMS[id] = traceInk(img, [0, 0, img.naturalWidth, img.naturalHeight], 640);
        st.textContent = saveDiagrams() ? 'Diagram inserted.' : 'Diagram inserted for this session (browser storage is full).';
        const a = t.selectionStart, nl = a && t.value[a - 1] !== '\n' ? '\n' : ''; t.setRangeText(`${nl}[diagram:${id}]\n`, a, t.selectionEnd, 'end'); set(t.value);
      } catch (err) { st.textContent = err.message || 'Could not read this image.'; }
      finally { URL.revokeObjectURL(url); e.target.value = ''; }
    };
    row.children[3].onclick = () => { const a = t.selectionStart, wrong = t.value.slice(a, t.selectionEnd) || 'wrong'; t.setRangeText(`[[${wrong}=>correction]]`, a, t.selectionEnd, 'end'); set(t.value); t.focus(); t.setSelectionRange(a + wrong.length + 4, a + wrong.length + 14); };
    row.children[0].onclick = () => { t.value = DEFAULTS.text; set(t.value); };
    row.children[1].onclick = () => { t.value = ''; set(''); t.focus(); };
    return wrap;
  }
  if (c.type === 'builder') {
    wrap.innerHTML = '<button class="addhand">+ Add your handwriting</button><div class="padbtns"><button class="padbtn" data-pad="free">✎ Draw a character</button><button class="padbtn" data-pad="alphabet">✎ Draw alphabet A–Z and a–z</button></div><div class="hint">Upload a handwritten PDF, scan or photo. Inkhand reads it automatically and turns your letters into your own font.</div>';
    return wrap;
  }
  if (c.type === 'upload') {
    wrap.innerHTML = '<label class="lab">Use your own handwriting font</label><input type="file" accept=".ttf,.otf,.woff,.woff2"><div class="hint">Make a font from your real handwriting (e.g. Calligraphr, free) and upload it.</div>';
    wrap.querySelector('input').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const name = 'Custom: ' + f.name.replace(/\.[^.]+$/, '');
      try {
        const face = new FontFace(name, await f.arrayBuffer()); await face.load(); document.fonts.add(face);
        FONTS[name] = { k: 1 }; refreshFontSelect(); S.font = name; bound.font(name); schedule();
      } catch (err) { statusEl.textContent = 'Could not read that font file.'; }
    };
    return wrap;
  }
  const label = document.createElement('label'); label.textContent = c.label;
  if (c.type === 'font') {
    const sample = document.createElement('div'); sample.className = 'sample'; sample.id = 'hwSample'; sample.setAttribute('aria-label', 'Handwriting preview');
    sample.innerHTML = '<span class="txt"></span><span class="cap">Live preview</span>';
    const list = document.createElement('div'); list.className = 'fontlist'; list.id = 'fontList'; list.setAttribute('role', 'radiogroup'); list.setAttribute('aria-label', c.label);
    const lab = document.createElement('div'); lab.className = 'lab'; lab.textContent = c.label;
    wrap.append(sample, lab, list); refreshFontSelect(list);
    bound[id] = (v) => { for (const b of list.children) b.setAttribute('aria-checked', String(b.dataset.font === v)); updateSample(); };
    return wrap;
  }
  if (c.type === 'swatches') {
    const box = document.createElement('div'); box.className = 'swatches'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', c.label);
    for (const [name, hex] of Object.entries(COLORS)) {
      const b = document.createElement('button'); b.className = 'sw'; b.style.background = hex; b.title = name; b.setAttribute('aria-label', name); b.setAttribute('role', 'radio'); b.dataset.hex = hex;
      b.onclick = () => { S.color = hex; bound.color(hex); schedule(); };
      box.appendChild(b);
    }
    const cw = document.createElement('label'); cw.className = 'sw custom'; cw.title = 'Custom colour';
    const ci = document.createElement('input'); ci.type = 'color'; ci.value = S.color; ci.setAttribute('aria-label', 'Custom ink colour');
    ci.oninput = () => { S.color = ci.value; bound.color(ci.value); schedule(); };
    cw.appendChild(ci); box.appendChild(cw);
    bound.colorPick = bound.color = (v) => {
      ci.value = v; let hit = false;
      for (const b of box.querySelectorAll('.sw[data-hex]')) { const on = b.dataset.hex.toLowerCase() === String(v).toLowerCase(); hit = hit || on; b.setAttribute('aria-checked', String(on)); }
      cw.style.boxShadow = hit ? '' : '0 0 0 2px var(--accent)'; cw.style.background = hit ? '' : v;
      updateSample();
    };
    const lab = document.createElement('div'); lab.className = 'lab'; lab.textContent = c.label;
    wrap.append(lab, box); return wrap;
  }
  if (c.type === 'papers') {
    const box = document.createElement('div'); box.className = 'papers'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', c.label);
    for (const [k, P] of Object.entries(PAPERS)) {
      const b = document.createElement('button'); b.className = 'ptile'; b.dataset.paper = k; b.setAttribute('role', 'radio');
      const cls = P.lines === 'h' ? 'h' : P.lines === 'grid' ? 'grid' : P.lines === 'dots' ? 'dots' : P.border ? 'border' : P.photos ? 'photo' : '';
      b.innerHTML = `<i class="${cls} ${P.tone || ''}" style="--p:${Math.round(P.pitch / 6)}px"></i>${P.label}`;
      b.onclick = () => { for (const lk of Object.keys(PAPERS[S.paper].layout || {})) if (!(P.layout && lk in P.layout)) { S[lk] = DEFAULTS[lk]; bound[lk](DEFAULTS[lk]); } S.paper = k; S.pitch = P.pitch; bound.pitch(P.pitch); for (const [lk, lv] of Object.entries(P.layout || {})) { S[lk] = lv; bound[lk](lv); } if (P.tone) { S.tone = P.tone; bound.tone(P.tone); } bound.paper(k); schedule(); };
      box.appendChild(b);
    }
    bound[id] = (v) => { for (const b of box.children) b.setAttribute('aria-checked', String(b.dataset.paper === v)); updateSample(); };
    const lab = document.createElement('div'); lab.className = 'lab'; lab.textContent = c.label;
    wrap.append(lab, box); return wrap;
  }
  if (c.type === 'select') {
    const s = document.createElement('select');
    for (const [v, t] of c.options) { const o = document.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); }
    s.value = String(S[id]);
    s.onchange = () => {
      if (id === 'pen' && s.value === 'pencil') { S.color = COLORS['Pencil grey']; bound.color(S.color); }
      set(id === 'quality' ? +s.value : s.value);
    };
    bound[id] = (v) => { s.value = String(v); if (id === 'tone') updateSample(); };
    wrap.append(label, s); return wrap;
  }
  if (c.type === 'color') { const i = document.createElement('input'); i.type = 'color'; i.value = S.color; i.oninput = () => { set(i.value); bound.colorPick(i.value); }; bound.color = (v) => { i.value = v; if (bound.colorPick) bound.colorPick(v); }; wrap.append(label, i); return wrap; }
  if (c.type === 'text') { const i = document.createElement('input'); i.type = 'text'; i.value = S[id]; i.oninput = () => set(i.value); bound[id] = (v) => (i.value = v); wrap.append(label, i); return wrap; }
  if (c.type === 'check') { wrap.className = 'chk'; const i = document.createElement('input'); i.type = 'checkbox'; i.checked = !!S[id]; i.onchange = () => set(i.checked); bound[id] = (v) => (i.checked = !!v); label.style.color = 'inherit'; wrap.append(i, label); return wrap; }
  if (c.type === 'seed') {
    const row = document.createElement('div'); row.className = 'row2';
    const i = document.createElement('input'); i.type = 'text'; i.value = S.seed; i.oninput = () => set(parseInt(i.value, 10) || 0);
    const b = document.createElement('button'); b.className = 'mini'; b.textContent = '🎲 Shuffle'; b.onclick = shuffle;
    row.append(i, b); bound.seed = (v) => (i.value = v); wrap.append(label, row); return wrap;
  }
  // range
  const val = document.createElement('span'); val.className = 'val'; val.textContent = S[id];
  label.appendChild(val);
  const r = document.createElement('input'); r.type = 'range'; r.min = c.min; r.max = c.max; r.step = c.step; r.value = S[id];
  r.oninput = () => { val.textContent = r.value; set(+r.value); if (id === 'size' || id === 'slant' || id === 'letterSpacing') updateSample(); };
  bound[id] = (v) => { r.value = v; val.textContent = v; if (id === 'size' || id === 'slant' || id === 'letterSpacing') updateSample(); };
  wrap.append(label, r); return wrap;
}
const FONT_NOTES = {
  'Caveat': 'Everyday casual', 'Homemade Apple': 'Loopy cursive', 'Reenie Beanie': 'Hurried scrawl',
  'Nothing You Could Do': 'Letter cursive', 'Shadows Into Light': 'Light print', 'Kalam': 'Notebook print',
  'Covered By Your Grace': 'Bold marker', 'La Belle Aurore': 'Flowing cursive', 'Zeyada': 'Quick slanted',
  'Waiting for the Sunrise': 'Airy print', 'Cedarville Cursive': 'Neat cursive', 'Dawning of a New Day': 'Thin cursive',
  'Mansalva': 'Brush print', 'Schoolbell': 'Classroom print', 'Handlee': 'Rounded print',
  'Architects Daughter': 'Drafting caps', 'Over the Rainbow': 'Storybook hand', 'Gochi Hand': 'Chunky print',
};
function sampleWord() {
  const line = (S.text || '').split('\n').map((l) => l.replace(/^\s*(#+|-|\*)\s*/, '').trim()).find(Boolean) || 'Notes';
  const w = line.split(/\s+/)[0].replace(/[^\p{L}\p{N}'-]/gu, '');
  return w && w.length <= 12 ? w : 'Notes';
}
function refreshFontSelect(list) {
  list = list || document.getElementById('fontList'); if (!list) return;
  list.innerHTML = '';
  const word = sampleWord();
  for (const f of Object.keys(FONTS)) {
    const b = document.createElement('button'); b.className = 'fontrow'; b.dataset.font = f; b.setAttribute('role', 'radio');
    const bank = FONTS[f].bank, builtin = bank && BANKS[f] && BANKS[f].builtin, custom = (bank && !builtin) || f.startsWith('Custom: ');
    b.innerHTML = `<span class="nm"></span><span class="smp"></span>`;
    b.querySelector('.nm').innerHTML = `${esc(custom ? f.replace(/^Custom: /, '') : f)}<small>${builtin ? 'Traced from real handwriting' : custom ? 'Your handwriting' : FONT_NOTES[f] || 'Handwriting'}</small>`;
    const smp = b.querySelector('.smp'); smp.textContent = bank ? '✎' : word; if (!bank) smp.style.fontFamily = `"${f}", cursive`;
    if (builtin) { const cv = window.FB.previewCanvas(BANKS[f], [word], 9, 110); cv.className = 'smp-img'; smp.replaceChildren(cv); }
    b.onclick = () => { S.font = f; bound.font(f); schedule(); };
    b.setAttribute('aria-checked', String(f === S.font));
    list.appendChild(b);
  }
}
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let lastWord = '';
function updateSample() {
  const box = document.getElementById('hwSample'); if (!box) return;
  const t = box.querySelector('.txt'), bank = FONTS[S.font] && FONTS[S.font].bank;
  const line = (S.text || '').split('\n').map((l) => l.replace(/^\s*(#+|-|\*)\s*/, '').trim()).find(Boolean) || 'The quick brown fox jumps over the lazy dog';
  t.textContent = bank ? (BANKS[S.font] && BANKS[S.font].builtin ? 'Traced handwriting is drawn on the page preview.' : 'Your handwriting font is drawn on the page preview.') : line;
  t.style.fontFamily = bank ? 'inherit' : `"${S.font}", cursive`;
  t.style.fontSize = bank ? '13px' : `${Math.round(S.size * .62 * ((FONTS[S.font] || {}).k || 1))}px`;
  t.style.letterSpacing = bank ? '' : `${S.letterSpacing * .6}px`;
  t.style.color = bank ? 'var(--mute)' : S.color;
  t.style.transform = bank ? '' : `skewX(${-S.slant}deg)`;
  const P = PAPERS[S.paper] || {};
  box.style.setProperty('--paper', TONES[S.tone] || TONES.white);
  box.style.setProperty('--rule', P.lines === 'h' ? '#c4d3ea' : 'transparent');
  const w = sampleWord();
  if (w !== lastWord) { lastWord = w; document.querySelectorAll('#fontList .smp').forEach((el) => { if (!el.firstElementChild && el.textContent !== '✎') el.textContent = w; }); }
}
const panes = {}, tabsEl = document.getElementById('tabs');
const TABS = [['text', 'Text'], ['writing', 'Writing'], ['paper', 'Paper'], ['realism', 'Realism'], ['export', 'Export']];
function showTab(k) {
  for (const [t] of TABS) { panes[t].hidden = t !== k; tabsEl.querySelector(`[data-tab=${t}]`).setAttribute('aria-selected', String(t === k)); }
  try { localStorage.setItem('inkhand.tab', k); } catch (e) {}
}
for (const [k, name] of TABS) {
  const b = document.createElement('button'); b.textContent = name; b.dataset.tab = k; b.setAttribute('role', 'tab'); b.id = 'tab-' + k;
  b.onclick = () => showTab(k); tabsEl.appendChild(b);
  const pane = document.createElement('div'); pane.className = 'tabpane'; pane.setAttribute('role', 'tabpanel'); pane.setAttribute('aria-labelledby', b.id);
  panes[k] = pane; panel.appendChild(pane);
}
const GROUP_ORDER = ['Text', 'Assignment header', 'Handwriting', 'Pen & ink', 'Natural imperfection', 'Paper & layout', 'Paper wear', 'Realism pack', 'Scan / photo look', 'Export & variation'];
const rank = (g) => { const i = GROUP_ORDER.indexOf(g); return i < 0 ? 99 : i; };
for (const grp of [...CONTROLS].sort((a, b) => rank(a.g) - rank(b.g))) {
  const sec = document.createElement('section'); sec.className = 'sec';
  sec.innerHTML = `<h3>${grp.g}</h3>`;
  const body = document.createElement('div'); body.className = 'grp';
  for (const c of grp.items) body.appendChild(field(c));
  sec.appendChild(body); panes[grp.tab].appendChild(sec);
}
let startTab = 'writing'; try { startTab = localStorage.getItem('inkhand.tab') || 'writing'; } catch (e) {}
showTab(panes[startTab] ? startTab : 'writing');
function syncAll() { for (const k of Object.keys(bound)) if (k !== 'colorPick' && S[k] !== undefined) bound[k](S[k]); bound.colorPick(S.color); updateSample(); }
function shuffle() { S.seed = Math.floor(Math.random() * 99999); bound.seed(S.seed); schedule(); }

const presetsEl = document.getElementById('presets');
for (const [name, p] of Object.entries(PRESETS)) {
  const b = document.createElement('button'); b.textContent = name;
  b.onclick = () => { Object.assign(S, DEFAULTS, { text: S.text, hName: S.hName, hRoll: S.hRoll, hSubject: S.hSubject, hDate: S.hDate, hTitle: S.hTitle, seed: S.seed, paper: S.paper, tone: S.tone, pitch: S.pitch, color: S.color, pen: S.pen }, p); if (p.pen && p.pen !== 'pencil' && S.color === COLORS['Pencil grey']) S.color = DEFAULTS.color; Object.assign(S, (PAPERS[S.paper] || {}).layout); syncAll(); schedule(); };
  presetsEl.appendChild(b);
}
function registerBank(bank, select) {
  BANKS[bank.name] = bank; FONTS[bank.name] = { k: BANK_K, bank: true };
  refreshFontSelect();
  if (select) { S.font = bank.name; bound.font(bank.name); if (bank.color) { S.color = bank.color; bound.color(bank.color); } if (bank.slant != null) { S.slant = clamp(Math.round(bank.slant), -15, 30); bound.slant(S.slant); } schedule(); }
}
function unregisterBank(name) {
  delete BANKS[name]; delete FONTS[name];
  if (S.font === name) { S.font = DEFAULTS.font; bound.font = bound.font; }
  refreshFontSelect(); if (bound.font) bound.font(S.font); schedule();
}
window.Inkhand = { registerBank, unregisterBank, banks: () => Object.keys(BANKS).filter((n) => !BANKS[n].builtin), getBank: (n) => BANKS[n], useFont: (n) => { S.font = n; bound.font(n); const b = BANKS[n]; if (b && b.slant != null) { S.slant = clamp(Math.round(b.slant), -15, 30); bound.slant(S.slant); } schedule(); } };
document.getElementById('btnShuffle').onclick = shuffle;
document.getElementById('btnPng').onclick = () => exportPng(0).catch(reportExportError);
document.getElementById('btnAllPng').onclick = () => exportAllPng().catch(reportExportError);
document.getElementById('btnPdf').onclick = () => exportPdf().catch(reportExportError);
document.getElementById('btnDiagnostics').onclick=()=>{
 const bank=bankNow(), chars=[...new Set(Array.from(S.text).filter(c=>!/^\s$/u.test(c)))],missing=bank?chars.filter(c=>!glyphFor(bank,c)):[];
 document.getElementById('fontDiagnostics').textContent=(bank?'Custom glyph coverage: '+(chars.length-missing.length)+' / '+chars.length+' unique characters. Fallback: '+(missing.slice(0,50).join(' ')||'none'):'Built-in font: browser fallback used where necessary.')+' Complex-script text is drawn in shaped word runs; mixed-direction layout remains approximate.';
};
document.getElementById('zoom').oninput = applyZoom;
S.quality = +S.quality;
bound.quality && bound.quality(S.quality);
syncAll();
if (window.PenroomBanks) window.PenroomBanks(window.FB).forEach((b) => registerBank(b, false));
window.FB.loadAll().then((banks) => { banks.forEach((b) => registerBank(b, false)); if (FONTS[S.font]) bound.font(S.font); }).finally(() => render());
window.__inkhand = { S, render, get layout() { return LAYOUT; } };
})();
