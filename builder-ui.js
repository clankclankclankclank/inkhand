/* Modal UI for the font builder. */
(() => {
'use strict';
const SUGGESTED = `The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs! How vexingly quick daft zebras jump.
Quick Brown Foxes Jump Over Lazy Dogs While Many Vexed Zebras Pack Five Gym Hoops.
Next, Xavier said: "Hello, Uncle Tim; Rita asked Cora, Eve and Ivy if Nan was kind?"
In 2026 there were 14 tests, 8 quizzes and 35 labs (about 70% of them easy) - 0123456789.
Sphinx of black quartz, judge my vow. Waltz, bad nymph, for quick jigs vex. Amazingly few discotheques provide jukeboxes, and my quiz about the Jurassic period fixed everything.`;

let el, built = null, files = [];
const $ = (s) => el.querySelector(s);

function html() {
  return `<div class="fb-card">
  <div class="fb-head"><b>Build a font from your handwriting</b><button class="mini" data-x>✕ Close</button></div>
  <div class="fb-body">
    <section class="alphabet">
      <strong>Quick scan · alphabet photo</strong>
      <p>Write these rows on plain paper with a dark pen. Leave a clear gap between letters and extra space between rows. Photograph from directly above.</p>
      <code>ABCDEFGHIJKLM<br>NOPQRSTUVWXYZ<br>abcdefghijklm<br>nopqrstuvwxyz<br>0123456789</code>
      <p>Use capitals only for a small-caps hand, both alphabets for mixed case, or all five rows for numbers too. Choose one photo below. Letters are matched in order, entirely on this device.</p>
      <details><summary>Different order or repeated letters?</summary>
        <input type="text" id="fbOrder" placeholder="Enter the exact letters and digits in photo order" aria-label="Custom letter order">
      </details>
    </section>
    <div class="fb-row"><input type="file" id="fbFiles" accept=".pdf,image/*" multiple>
      <label class="fb-pg">Pages to use
        <select id="fbPages"><option value="1">First page</option><option value="2" selected>First 2 pages</option><option value="3">First 3</option><option value="5">First 5</option><option value="10">First 10</option></select></label></div>
    <div class="fb-row"><input type="text" id="fbName" placeholder="Font name" value="My handwriting"><button class="btn primary" id="fbAlphabet">Scan alphabet</button><button class="mini" id="fbBuild">Read freehand page</button></div>
    <div class="hint">Freehand mode accepts photos or PDFs. First use downloads a ~60&nbsp;MB handwriting reader to your browser (cached afterwards). Your pages are never uploaded. Reading takes about a minute per page.</div>
    <div class="fb-log" role="status" id="fbLog"></div><button type="button" class="mini" id="fbClear">Clear sample and extracted preview</button><p class="hint">Only use handwriting you own or have permission to use. Do not upload signatures or sensitive documents. Clearing a sample does not remove already saved fonts.</p>
    <div id="fbResult" hidden>
      <div class="fb-stats" id="fbStats"></div>
      <canvas id="fbPrev"></canvas>
      <details open><summary>Extracted letters (red = not found in your sample)</summary><canvas id="fbSheet"></canvas></details>
      <div class="fb-row"><button class="btn primary" id="fbUse">Save &amp; use this font</button><button class="mini" id="fbDl">Download .inkfont</button><button class="mini" id="fbReroll">Re-roll preview</button></div>
    </div>
    <details id="fbAdv"><summary>Advanced: check or supply the text yourself</summary>
      <p class="hint">Recognised text appears here after a build. Fix any mistakes and rebuild for cleaner letters — or paste the exact text you wrote. <a href="#" data-sugg>Suggested text to write</a> (covers every letter, capital, digit and punctuation mark).</p>
      <textarea id="fbText" spellcheck="false" placeholder="Optional: the exact text written in your sample…"></textarea>
      <div class="fb-row"><button class="mini" id="fbManual">Rebuild using this text</button></div></details>
    <hr>
    <div class="fb-saved"><b>Saved fonts</b><div id="fbList"></div>
      <div class="fb-row"><label class="mini">Import .inkfont <input type="file" id="fbImp" accept=".inkfont,.scribefont,.json" hidden></label></div></div>
    <p class="hint">Letters you didn't write fall back to a built-in handwriting font, so a page with every letter gives the best result. Heavily joined cursive is cut less accurately than print or semi-cursive.</p>
  </div></div>`;
}

function log(msg) { const l = $('#fbLog'); l.textContent = msg; }

async function refreshList() {
  const box = $('#fbList'); box.innerHTML = '';
  const names = window.Inkhand.banks();
  if (!names.length) { box.innerHTML = '<div class="hint">None yet.</div>'; return; }
  for (const n of names) {
    const row = document.createElement('div'); row.className = 'fb-item';
    row.innerHTML = `<span></span><button class="mini">Use</button><button class="mini">Export</button><button class="mini">Delete</button>`;
    row.firstChild.textContent = n;
    const [u, e, d] = row.querySelectorAll('button');
    u.onclick = () => { window.Inkhand.useFont(n); el.hidden = true; };
    e.onclick = () => download(window.Inkhand.getBank(n));
    d.onclick = async () => { if (confirm(`Delete "${n}"?`)) { await window.FB.remove(n); window.Inkhand.unregisterBank(n); refreshList(); } };
    box.appendChild(row);
  }
}
function download(bank) {
  const blob = new Blob([JSON.stringify(window.FB.toJSON(bank))], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${bank.name.replace(/[^\w-]+/g, '_')}.inkfont`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function showResult(bank) {
  built = bank;
  $('#fbResult').hidden = false;
  const miss = window.FB.missing(bank).filter(ch=>!bank.smallCaps || !/[a-z]/.test(ch)), n = Object.values(bank.glyphs).reduce((a, l) => a + l.length, 0), st = bank.stats;
  $('#fbStats').innerHTML = `<b>${n}</b> letter samples across <b>${Object.keys(bank.glyphs).length}</b> characters` + (st.alphabet ? " · matched by position. Check each letter before saving." : ` · matched <b>${st.matched}/${st.words}</b> words (${Math.round(st.matchRate * 100)}%)`) +
    (st.matchRate < .5 ? '<div class="warn">Low match: the page was hard to read. Open “Advanced”, correct the recognised text and rebuild, or use a darker, flatter scan.</div>' : (st.auto ? '<div class="hint">Read automatically. Open “Advanced” to correct any misread words and rebuild.</div>' : '')) +
    (miss.length ? `<div class="warn">Missing: <code>${miss.join(' ')}</code> — these will use the fallback font. Include them when rebuilding the font for full coverage.</div>` : '<div class="ok">Full coverage.</div>');
  if(bank.smallCaps) $('#fbStats').append(' Lowercase text uses smaller copies of your capitals.');
  drawPreview();
  const sh = window.FB.sheetCanvas(bank), c = $('#fbSheet'); c.width = sh.width; c.height = sh.height; c.getContext('2d').drawImage(sh, 0, 0);
}
function drawPreview() {
  if (!built) return;
  const pv = window.FB.previewCanvas(built, built.stats.alphabet ? ['MY ASSIGNMENT', 'The quick brown fox', '0123456789'] : ['The quick brown fox jumps over the lazy dog.', 'Pack my box with five dozen liquor jugs 0123456789'], 22, 760), c = $('#fbPrev');
  c.width = pv.width; c.height = pv.height; c.getContext('2d').drawImage(pv, 0, 0);
}

async function runBuild(manual) {
  const text = manual ? $('#fbText').value.trim() : '', name = ($('#fbName').value.trim() || 'My handwriting').slice(0, 40);
  if (!files.length) { log('Choose a PDF or photos of your own handwriting first.'); return; }
  if (manual && !text) { log('Type or paste the text first.'); return; }
  $('#fbBuild').disabled = true; $('#fbManual').disabled = $('#fbAlphabet').disabled = true; $('#fbResult').hidden = true;
  try {
    const canvases = await window.FB.filesToCanvases(files, log, +$('#fbPages').value);
    if (!canvases.length) throw new Error('Could not read any pages from that file.');
    const bank = await window.FB.build({ canvases, transcript: text, name: 'Mine: ' + name, log });
    if (!manual && bank.recognised) { $('#fbText').value = bank.recognised; }
    log('Done.'); showResult(bank);
  } catch (e) { console.error(e); log('Problem: ' + (e.message || e)); }
  $('#fbBuild').disabled = false; $('#fbManual').disabled = $('#fbAlphabet').disabled = false;
}

function open() {
  if (!el) {
    el = document.createElement('div'); el.className = 'fb-modal'; el.innerHTML = html(); document.body.appendChild(el);
    $('#fbClear').onclick=()=>{if($('#fbBuild').disabled){log('Wait for the current build to finish before clearing.');return}files=[];built=null;$('#fbOrder').value='';$('#fbFiles').value='';$('#fbText').value='';$('#fbResult').hidden=true;for(const id of ['fbPrev','fbSheet']){const c=$('#'+id);c.width=1;c.height=1;}log('Sample and unsaved glyph preview cleared.');};
    $('[data-x]').onclick = () => (el.hidden = true);
    el.addEventListener('mousedown', (e) => { if (e.target === el) el.hidden = true; });
    $('[data-sugg]').onclick = (e) => { e.preventDefault(); navigator.clipboard && navigator.clipboard.writeText(SUGGESTED).catch(() => {}); log('Suggested text copied. Write it on paper, upload the scan — no need to paste anything back.'); };
    $('#fbFiles').onchange = (e) => { files = [...e.target.files]; built=null; $('#fbResult').hidden=true; log(`${files.length} file(s) selected.`); };
    $('#fbAlphabet').onclick = async () => {
      if(files.length!==1 || !files[0].type.startsWith('image/')) return log('Choose one alphabet photo.');
      const buttons = ['#fbAlphabet','#fbBuild','#fbManual','#fbFiles'].map($);
      buttons.forEach(b=>b.disabled=true);
      $('#fbResult').hidden=true;
      log('Separating letters…');
      try {
        const [photo]=await window.FB.filesToCanvases(files,log,1);
        const name='Mine: '+($('#fbName').value.trim() || 'My handwriting').slice(0,40);
        showResult(window.alphabetFont(photo,name,$('#fbOrder').value));
        log('Scan complete. Check the sheet below.');
        $('#fbResult').scrollIntoView({block:'nearest'});
      } catch(err) { log(err.message); }
      finally { buttons.forEach(b=>b.disabled=false); }
    };
    $('#fbBuild').onclick = () => runBuild(false);
    $('#fbManual').onclick = () => runBuild(true);
    $('#fbReroll').onclick = drawPreview;
    $('#fbDl').onclick = () => built && download(built);
    $('#fbUse').onclick = async () => {
      if (!built) return;
      if(window.Inkhand.getBank(built.name) && !confirm('Replace '+built.name+' in all documents?')) return;
      try { await window.FB.save(built); } catch (e) {
        log('Could not save the font. Download an .inkfont backup before closing.');
        window.Inkhand.registerBank(built, true); refreshList(); return;
      }
      window.Inkhand.registerBank(built, true); refreshList(); el.hidden = true;
    };
    $('#fbImp').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const bank = await window.FB.fromJSON(JSON.parse(await f.text())); await window.FB.save(bank); window.Inkhand.registerBank(bank, true); refreshList(); log(`Imported "${bank.name}".`); } catch (err) { log('That file is not a valid .inkfont.'); }
    };
  }
  el.hidden = false; refreshList();
}
window.FBUI = { open, SUGGESTED };
})();
