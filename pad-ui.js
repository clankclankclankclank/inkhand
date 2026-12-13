/* Draw your own letters with a mouse, finger or stylus (ported from Penroom's capture pad).
   Saved letters become a normal Inkhand font: stored in this browser, exportable as .inkfont. */
(() => {
'use strict';
const NAME = 'Mine: My drawn hand', ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
let el, strokes = [], pointer = null, active, guided = false;
const $ = (s) => el.querySelector(s);
const bank = () => window.Inkhand.getBank(NAME);
const saved = (ch) => { const b = bank(); return b && b.glyphs[ch] ? b.glyphs[ch].length : 0; };
const current = () => Array.from($('#padChar').value.trim())[0] || '';

function html() {
  return `<div class="fb-card pad-card">
  <div class="fb-head"><b>Draw your handwriting</b><button class="mini" data-x>✕ Close</button></div>
  <div class="fb-body">
    <p class="hint" style="margin:0">Choose a character and draw it sitting on the lower line. Save several versions of a letter for natural variety. Letters you haven't drawn use the fallback font.</p>
    <div id="padGrid" class="pad-grid" aria-label="Alphabet"></div>
    <div class="fb-row"><label for="padChar">Character</label><input id="padChar" maxlength="2" value="a" autocomplete="off"><span id="padCount" class="hint" role="status"></span><span class="grow"></span><span id="padProgress" class="hint"></span></div>
    <svg id="pad" viewBox="0 0 300 180" aria-label="Handwriting drawing pad"><path d="M0 45H300 M0 135H300" stroke="#cfccbe" stroke-dasharray="4 4"/><g id="padInk" fill="none" stroke="#28365b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></g></svg>
    <div class="fb-row"><button class="mini" id="padUndo">Undo stroke</button><button class="mini" id="padClear">Clear pad</button><span class="grow"></span><button class="btn primary" id="padSave">Save character</button></div>
  </div></div>`;
}

function status() {
  const ch = current();
  $('#padCount').textContent = ch ? `${saved(ch)} saved for “${ch}”` : 'Enter a character.';
  $('#padSave').disabled = !ch || !strokes.length; $('#padUndo').disabled = !strokes.length;
  let n = 0;
  for (const b of $('#padGrid').children) { const s = saved(b.textContent) > 0; n += s; b.classList.toggle('sampled', s); b.setAttribute('aria-pressed', String(b.textContent === ch)); b.setAttribute('aria-label', b.textContent + (s ? ' saved' : ' missing')); }
  $('#padProgress').textContent = `${n} of 52 letters saved`;
}
function clear() { strokes = []; pointer = null; $('#padInk').replaceChildren(); status(); }
function choose(ch) { $('#padChar').value = ch; clear(); }
function nextMissing(ch) { const i = ch ? ALPHABET.indexOf(ch) + 1 : 0; return Array.from(ALPHABET.slice(i) + ALPHABET.slice(0, i)).find((c) => !saved(c)); }
function point(e) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform($('#pad').getScreenCTM().inverse());
  return [Math.round(Math.max(0, Math.min(300, p.x))), Math.round(Math.max(0, Math.min(180, p.y)))];
}

async function save() {
  const ch = current(); if (!ch || !strokes.length) return;
  // Pad baseline (y=135) becomes y=0; 7 units per pad pixel puts the upper guide at cap height.
  let left = 300, right = 0;
  for (const line of strokes) for (const [x] of line) { left = Math.min(left, x); right = Math.max(right, x); }
  const d = strokes.map((line) => { const pts = line.map(([x, y]) => `${Math.round((x - left) * 7 + 24)} ${Math.round((135 - y) * 7)}`); return 'M' + pts.join('L') + (pts.length === 1 ? 'L' + pts[0] : ''); }).join('');
  const b = bank() || { name: NAME, glyphs: {}, space: 433 * 1.3 * window.FB.EM / 1000, slant: 0 };
  (b.glyphs[ch] = b.glyphs[ch] || []).push(penroomGlyph(window.FB, Math.max(140, (right - left) * 7 + 94) - 55, d));
  try { await window.FB.save(b); } catch (e) { $('#padCount').textContent = 'Could not save in this browser; the letter works for this session.'; }
  window.Inkhand.registerBank(b, true);
  const next = guided && nextMissing(ch);
  if (next) choose(next); else clear();
}

function build() {
  el = document.createElement('div'); el.className = 'fb-modal'; el.innerHTML = html(); document.body.appendChild(el);
  for (const ch of ALPHABET) { const b = document.createElement('button'); b.className = 'mini'; b.textContent = ch; b.onclick = () => choose(ch); $('#padGrid').append(b); }
  const close = () => { el.hidden = true; };
  $('[data-x]').onclick = close;
  el.addEventListener('mousedown', (e) => { if (e.target === el) close(); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  $('#padChar').oninput = clear;
  $('#padClear').onclick = clear;
  $('#padUndo').onclick = () => { pointer = null; strokes.pop(); $('#padInk').lastElementChild?.remove(); status(); };
  $('#padSave').onclick = save;
  const pad = $('#pad');
  pad.onpointerdown = (e) => {
    if (pointer !== null || e.button !== 0) return;
    pointer = e.pointerId; pad.setPointerCapture(pointer);
    const p = point(e); strokes.push([p]);
    active = document.createElementNS('http://www.w3.org/2000/svg', 'path'); active.setAttribute('d', `M${p}l.1 .1`); $('#padInk').append(active); status();
  };
  pad.onpointermove = (e) => {
    if (pointer !== e.pointerId) return;
    const s = strokes[strokes.length - 1], p = point(e);
    if (p.toString() === s[s.length - 1].toString()) return;
    s.push(p); active.setAttribute('d', 'M' + s.join('L'));
  };
  pad.onlostpointercapture = () => { pointer = null; };
}

function open(alphabet) {
  if (!el) build();
  guided = alphabet; $('#padGrid').hidden = !alphabet;
  el.hidden = false;
  if (alphabet) choose(nextMissing('') || 'A'); else clear();
  $('#pad').focus?.();
}
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-pad]'); if (b) open(b.dataset.pad === 'alphabet'); });
window.PadUI = { open };
})();
