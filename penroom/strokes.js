/* Penroom traced alphabets as Inkhand glyph banks.
   The hand data files in this folder come from Penroom (github.com/dokja-5149/hand-written-),
   used with permission; see NOTICE. Glyphs use a 1000-unit em with y rising from the baseline. */

// Penroom's notebook-hand.js builds its variants from these centerlines at load time.
function readStrokes(path) {
  return path.split('M').filter(Boolean).map((run) => {
    const c = run.match(/-?\d+(?:\.\d+)?/g).map(Number);
    return Array.from({ length: c.length / 2 }, (_, i) => [c[i * 2], c[i * 2 + 1]]);
  });
}

// shortcut: joined hands (Arpit · Connected, Lecture cursive, Everyday semi-cursive, CN looped)
// need Penroom's run-level join renderer, so only hands written letter by letter are offered.
const PENROOM_HANDS = {
  arpit: 'Arpit’s notebook', arpitCompact: 'Arpit · Compact', arpitItalic: 'Arpit · Slanted',
  fieldNotes: 'SE field notes', sePrint: 'SE assignment · print', titleBlock: 'Assignment small caps',
  letterScript: 'Letter cursive', storybook: 'Storybook hand', margin: 'Margin print',
  drafting: 'Drafting notes', notebook: 'Notebook print', script: 'Flowing cursive', journal: 'Journal hand',
};

// Penroom draws strokes 49–55 units wide and adds .055 em of tracking after each letter.
function penroomGlyph(FB, advance, d, opts = {}) {
  const s = FB.EM / 1000, w = Math.max(1, Math.round((advance + 55) * s));
  // Drawn at 3x: Inkhand scales the canvas into a w × BAND box, so extra pixels only add sharpness.
  // Drawn lazily: ~1,200 built-in glyphs at 3x would hold ~400 MB of canvas if made up front.
  const draw = () => {
    const c = document.createElement('canvas'); c.width = w * 3; c.height = FB.BAND * 3;
    const x = c.getContext('2d');
    x.scale(3, 3); x.translate(0, FB.BASEY); x.scale(s * (opts.scale || 1), -s);
    const p = new Path2D(d);
    if (opts.outline) { x.fillStyle = '#000'; x.fill(p, 'evenodd'); }
    else { x.strokeStyle = '#000'; x.lineWidth = opts.weight || 52; x.lineCap = x.lineJoin = 'round'; x.stroke(p); }
    return c;
  };
  return { w, score: 0, get c() { return this._c || (this._c = draw()); } };
}

function penroomBanks(FB) {
  const out = [];
  for (const [key, name] of Object.entries(PENROOM_HANDS)) {
    const face = hands[key], glyphs = {};
    for (const [ch, g] of Object.entries(face)) {
      if (ch === ' ' || !Array.isArray(g) || typeof g[1] !== 'string') continue;
      glyphs[ch] = [penroomGlyph(FB, g[0], g[1])];
      if (key === 'margin' && printAlternates[ch]) glyphs[ch].push(penroomGlyph(FB, g[0], printAlternates[ch][1], { scale: g[0] / printAlternates[ch][0] }));
    }
    // The SE hand keeps every photographed sample of a letter as a variant.
    if (key === 'sePrint') for (const [ch, scans] of Object.entries(referenceInk.report)) {
      if (Array.from(ch).length === 1) glyphs[ch] = scans.map(([w, d]) => penroomGlyph(FB, scans[0][0], d, { scale: scans[0][0] / w, weight: 49 }));
    }
    // 30% wider than Penroom's space glyph matches its rendered gaps (it adds random extra width per gap).
    out.push({ name, glyphs, space: ((face[' '] ? face[' '][0] : 320) + 55) * 1.3 * FB.EM / 1000, builtin: true });
  }
  return out;
}
window.PenroomBanks = penroomBanks;
