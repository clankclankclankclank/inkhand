/* Inkhand font builder: handwritten sample (PDF / photos) + transcript -> glyph-bank "font".
   Runs fully in the browser. Pipeline: render -> deskew -> ink mask (ruled lines removed) -> lines -> words
   -> align words to transcript (DP) -> split words into letters -> normalised glyph variants. */
(() => {
'use strict';
const XH = 40, ASC = 2.8, DESC = 1.4, EM = XH / .45, BAND = Math.round((ASC + DESC) * XH), BASEY = Math.round(ASC * XH);
const MAXV = 10;
const tick = () => new Promise((r) => setTimeout(r, 0));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
const normText = (t) => t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/\t/g, ' ');

function prior(ch) {
  if ('il|!'.includes(ch)) return .5;
  if ("jtf1rI".includes(ch)) return .66;
  if (".,:;'`".includes(ch)) return .4;
  if ('-"'.includes(ch)) return .6;
  if ('()'.includes(ch)) return .55;
  if ('mw'.includes(ch)) return 1.6;
  if ('MW'.includes(ch)) return 1.9;
  if (ch >= 'A' && ch <= 'Z') return 1.25;
  return 1;
}

// ---------- input: PDF / images -> canvases ----------
let pdfjsP;
async function pdfjs() {
  if (!pdfjsP) pdfjsP = import('./vendor/pdf.min.mjs').then((m) => { m.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', location.href).href; return m; });
  return pdfjsP;
}
async function filesToCanvases(files, log, maxPages = 2) {
  const out = [];
  for (const f of files) {
    if (out.length >= maxPages) break;
    if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
      const lib = await pdfjs();
      const doc = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
      const lim = Math.min(doc.numPages, maxPages - out.length);
      for (let p = 1; p <= lim; p++) {
        log(`Rendering ${f.name} — page ${p}/${lim}…`); await tick();
        const page = await doc.getPage(p), v1 = page.getViewport({ scale: 1 });
        const scale = clamp(1800 / v1.width, .5, 4), vp = page.getViewport({ scale });
        const cv = mk(Math.round(vp.width), Math.round(vp.height));
        const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
        await page.render({ canvasContext: cx, viewport: vp }).promise;
        out.push(cv);
      }
    } else if (/^image\//.test(f.type)) {
      const bmp = await createImageBitmap(f);
      const sc = clamp(1800 / bmp.width, .3, 2.5);
      const cv = mk(Math.round(bmp.width * sc), Math.round(bmp.height * sc));
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0, cv.width, cv.height);
      out.push(cv);
    }
  }
  return out;
}

// ---------- page analysis ----------
function deskew(cv) {
  const sw = 600, sc = sw / cv.width, sh = Math.max(1, Math.round(cv.height * sc));
  const sm = mk(sw, sh), sx = sm.getContext('2d', { willReadFrequently: true });
  sx.drawImage(cv, 0, 0, sw, sh);
  const d = sx.getImageData(0, 0, sw, sh).data, g = new Uint8Array(sw * sh);
  for (let i = 0, p = 0; p < g.length; p++, i += 4) g[p] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  const sorted = Uint8Array.from(g).sort(), bg = sorted[Math.floor(sorted.length * .8)];
  const pts = [];
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) if (g[y * sw + x] < bg - 40) pts.push(x, y);
  if (pts.length < 400) return { cv, angle: 0 };
  let best = 0, bestV = -1;
  const bins = new Float64Array(sh * 2 + sw * 2);
  for (let a = -5; a <= 5.001; a += .2) {
    const th = a * Math.PI / 180, co = Math.cos(th), si = Math.sin(th);
    bins.fill(0);
    for (let i = 0; i < pts.length; i += 2) bins[Math.round(pts[i + 1] * co + pts[i] * si) + sw] += 1;
    let v = 0; for (let i = 0; i < bins.length; i++) v += bins[i] * bins[i];
    if (v > bestV) { bestV = v; best = a; }
  }
  if (Math.abs(best) < .15) return { cv, angle: 0 };
  const out = mk(cv.width, cv.height), ox = out.getContext('2d');
  ox.fillStyle = '#fff'; ox.fillRect(0, 0, out.width, out.height);
  ox.translate(out.width / 2, out.height / 2); ox.rotate(best * Math.PI / 180); ox.drawImage(cv, -cv.width / 2, -cv.height / 2);
  return { cv: out, angle: best };
}

function otsu(hist, from) {
  let total = 0, sum = 0;
  for (let i = from; i < 256; i++) { total += hist[i]; sum += i * hist[i]; }
  let wB = 0, sB = 0, best = from, bv = -1;
  for (let i = from; i < 256; i++) {
    wB += hist[i]; if (!wB) continue; const wF = total - wB; if (!wF) break;
    sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
    if (v > bv) { bv = v; best = i; }
  }
  return best;
}

// trim a dark desk / background off a photographed page
function autocrop(cv) {
  const sw = 240, sh = Math.max(1, Math.round(cv.height * sw / cv.width)), sm = mk(sw, sh), sx = sm.getContext('2d', { willReadFrequently: true });
  sx.drawImage(cv, 0, 0, sw, sh);
  const d = sx.getImageData(0, 0, sw, sh).data, g = new Uint8Array(sw * sh);
  for (let i = 0, p = 0; p < g.length; p++, i += 4) g[p] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  const ref = Uint8Array.from(g).sort()[Math.floor(g.length * .92)], thr = ref * .72;
  const rowF = new Float32Array(sh), colF = new Float32Array(sw);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) if (g[y * sw + x] > thr) { rowF[y]++; colF[x]++; }
  let y0 = 0, y1 = sh - 1, x0 = 0, x1 = sw - 1;
  while (y0 < sh && rowF[y0] < sw * .6) y0++; while (y1 > y0 && rowF[y1] < sw * .6) y1--;
  while (x0 < sw && colF[x0] < sh * .6) x0++; while (x1 > x0 && colF[x1] < sh * .6) x1--;
  if (y1 - y0 < sh * .3 || x1 - x0 < sw * .3) return cv;
  if (y0 <= 1 && x0 <= 1 && y1 >= sh - 2 && x1 >= sw - 2) return cv;
  const k = cv.width / sw, ix = Math.round((x1 - x0) * k * .02), iy = Math.round((y1 - y0) * k * .02);
  const sx0 = Math.round(x0 * k) + ix, sy0 = Math.round(y0 * k) + iy, sw2 = Math.round((x1 - x0 + 1) * k) - 2 * ix, sh2 = Math.round((y1 - y0 + 1) * k) - 2 * iy;
  const out = mk(sw2, sh2); out.getContext('2d').drawImage(cv, sx0, sy0, sw2, sh2, 0, 0, sw2, sh2);
  return out;
}

function analyzePage(src0, alphabet = false) {
  const src = autocrop(src0);
  const { cv, angle } = deskew(src);
  const w = cv.width, h = cv.height, ctx = cv.getContext('2d', { willReadFrequently: true });
  const d = ctx.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
  for (let i = 0, p = 0; p < g.length; p++, i += 4) g[p] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  // local paper brightness (block 90th percentile, smoothed)
  const B = 24, bw = Math.ceil(w / B), bh = Math.ceil(h / B), bgB = new Float32Array(bw * bh), buf = new Uint8Array(300);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    let n = 0;
    for (let y = by * B; y < Math.min(h, by * B + B); y += 2) for (let x = bx * B; x < Math.min(w, bx * B + B); x += 2) buf[n++] = g[y * w + x];
    const s = buf.subarray(0, n).sort(); bgB[by * bw + bx] = s[Math.floor(n * .9)] || 255;
  }
  const bgS = new Float32Array(bw * bh);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = by + dy, xx = bx + dx; if (yy >= 0 && yy < bh && xx >= 0 && xx < bw) { s += bgB[yy * bw + xx]; c++; } }
    bgS[by * bw + bx] = s / c;
  }
  const rel = new Uint8Array(w * h), hist = new Uint32Array(256);
  for (let y = 0; y < h; y++) {
    const fy = clamp((y + .5) / B - .5, 0, bh - 1), y0 = Math.floor(fy), y1 = Math.min(bh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = clamp((x + .5) / B - .5, 0, bw - 1), x0 = Math.floor(fx), x1 = Math.min(bw - 1, x0 + 1), tx = fx - x0;
      const bgv = (bgS[y0 * bw + x0] * (1 - tx) + bgS[y0 * bw + x1] * tx) * (1 - ty) + (bgS[y1 * bw + x0] * (1 - tx) + bgS[y1 * bw + x1] * tx) * ty;
      const v = clamp((bgv - g[y * w + x]) * 255 / Math.max(bgv, 80), 0, 255);
      rel[y * w + x] = v; hist[v | 0]++;
    }
  }
  const tO = otsu(hist, 28), THigh = clamp(tO * .9, 52, 125);
  const mask = new Uint8Array(w * h);
  for (let p = 0; p < mask.length; p++) mask[p] = rel[p] >= THigh ? 1 : 0;

  // remove ruled lines / margin rules (long runs) but keep strokes that cross them
  const removed = new Uint8Array(w * h);
  const rowLine = new Uint8Array(h), minRun = w * .16;
  for (let y = 0; y < h; y++) {
    let run = 0, best = 0;
    for (let x = 0; x < w; x++) { if (rel[y * w + x] >= THigh * .6) { run++; if (run > best) best = run; } else run = 0; }
    if (best > minRun) rowLine[y] = 1;
  }
  for (let y = 0; y < h; y++) if (rowLine[y]) {
    let ya = y - 1; while (ya >= 0 && rowLine[ya]) ya--;
    let yb = y + 1; while (yb < h && rowLine[yb]) yb++;
    for (let x = 0; x < w; x++) {
      const above = ya >= 0 && ya > y - 7 && mask[ya * w + x], below = yb < h && yb < y + 7 && mask[yb * w + x];
      if (!(above && below)) { mask[y * w + x] = 0; removed[y * w + x] = 1; }
    }
  }
  const colLine = new Uint8Array(w), minRunV = alphabet ? h : h * .2;
  for (let x = 0; x < w; x++) {
    let run = 0, best = 0;
    for (let y = 0; y < h; y++) { if (rel[y * w + x] >= THigh * .6 && !rowLine[y]) { run++; if (run > best) best = run; } else run = 0; }
    if (best > minRunV) colLine[x] = 1;
  }
  for (let x = 0; x < w; x++) if (colLine[x]) for (let y = 0; y < h; y++) if (mask[y * w + x]) { mask[y * w + x] = 0; removed[y * w + x] = 1; }

  // ink strength -> soft alpha
  const strong = []; for (let p = 0; p < mask.length; p += 5) if (mask[p]) strong.push(rel[p]);
  strong.sort((a, b) => a - b);
  const Imax = strong.length ? strong[Math.floor(strong.length * .85)] : 200, Tlow = THigh * .72;
  const alpha = new Uint8Array(w * h);
  for (let p = 0; p < alpha.length; p++) alpha[p] = removed[p] ? 0 : clamp((rel[p] - Tlow) / Math.max(20, Imax - Tlow) * 255, 0, 255);
  // ink colour: darkest strong pixels
  const cs = [[], [], []];
  for (let p = 0, n = 0; p < mask.length && n < 6000; p += 3) if (mask[p] && rel[p] >= Imax) { cs[0].push(d[p * 4]); cs[1].push(d[p * 4 + 1]); cs[2].push(d[p * 4 + 2]); n++; }
  const med = (a) => { a.sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 30; };
  const color = '#' + cs.map((a) => Math.round(clamp(med(a) * .92, 0, 255)).toString(16).padStart(2, '0')).join('');
  return { w, h, mask, alpha, color, angle, THigh };
}

// ---------- lines & words ----------
function findLines(P) {
  const { w, h, mask } = P;
  const proj = new Float32Array(h);
  for (let y = 0; y < h; y++) { let c = 0; for (let x = 0; x < w; x++) c += mask[y * w + x]; proj[y] = c; }
  const sm = new Float32Array(h);
  for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let k = -3; k <= 3; k++) { const yy = y + k; if (yy >= 0 && yy < h) { s += proj[yy]; n++; } } sm[y] = s / n; }
  let mx = 0; for (let y = 0; y < h; y++) if (sm[y] > mx) mx = sm[y];
  if (mx < 5) return { lines: [], pitch: 60 };
  // pitch via autocorrelation
  const mean = sm.reduce((a, b) => a + b, 0) / h, ac = [];
  let a0 = 0; for (let y = 0; y < h; y++) a0 += (sm[y] - mean) ** 2;
  let pitch = 60, bestA = -1;
  for (let lag = 28; lag <= 200; lag++) { let s = 0; for (let y = 0; y + lag < h; y++) s += (sm[y] - mean) * (sm[y + lag] - mean); ac[lag] = s / a0; if (s / a0 > bestA) { bestA = s / a0; pitch = lag; } }
  // half-lag check (avoid picking double pitch)
  const half = Math.round(pitch / 2);
  if (half >= 28 && ac[half] > bestA * .8) pitch = half;
  const thr = mx * .05;
  const bands = []; let y = 0;
  while (y < h) {
    if (sm[y] > thr) {
      let y0 = y, y1 = y, gap = 0;
      while (y < h && (sm[y] > thr || gap < pitch * .12)) { if (sm[y] > thr) { y1 = y; gap = 0; } else gap++; y++; }
      bands.push([y0, y1]);
    } else y++;
  }
  const lines = [];
  for (const [t, b] of bands) {
    const ht = b - t, n = Math.max(1, Math.round(ht / pitch));
    if (ht < pitch * .35) continue;
    if (n === 1 || ht < pitch * 1.45) { lines.push({ top: t, bottom: b }); continue; }
    const cuts = [t];
    for (let k = 1; k < n; k++) {
      const c = t + ht * k / n; let bestY = Math.round(c), bv = 1e9;
      for (let yy = Math.round(c - pitch * .28); yy <= Math.round(c + pitch * .28); yy++) if (sm[yy] < bv) { bv = sm[yy]; bestY = yy; }
      cuts.push(bestY);
    }
    cuts.push(b);
    for (let k = 0; k < n; k++) lines.push({ top: cuts[k], bottom: cuts[k + 1] });
  }
  return { lines, pitch };
}

function baselineOf(P, x0, x1, y0, y1) {
  const { w, mask } = P, n = y1 - y0 + 1, pr = new Float32Array(n);
  for (let y = y0; y <= y1; y++) { let c = 0; for (let x = x0; x <= x1; x++) c += mask[y * w + x]; pr[y - y0] = c; }
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let k = -1; k <= 1; k++) { const j = i + k; if (j >= 0 && j < n) { a += pr[j]; c++; } } s[i] = a / c; }
  let pk = 0, pi = 0; for (let i = 0; i < n; i++) if (s[i] > pk) { pk = s[i]; pi = i; }
  if (pk < 2) return null;
  let top = pi, bot = pi;
  while (top > 0 && s[top - 1] >= pk * .5) top--;
  while (bot < n - 1 && s[bot + 1] >= pk * .5) bot++;
  return { base: y0 + bot + 1, xh: Math.max(6, bot - top + 1) };
}

function findWords(P, ln, pitch, xh) {
  const { w, mask } = P, cnt = new Int32Array(w);
  for (let y = ln.top; y <= ln.bottom; y++) { const o = y * w; for (let x = 0; x < w; x++) cnt[x] += mask[o + x]; }
  const chunks = []; let x = 0;
  while (x < w) {
    if (cnt[x] > 1) {
      let x0 = x, x1 = x, gap = 0;
      while (x < w && (cnt[x] > 1 || gap < 3)) { if (cnt[x] > 1) { x1 = x; gap = 0; } else gap++; x++; }
      if (x1 - x0 >= 2) chunks.push([x0, x1]);
    } else x++;
  }
  if (!chunks.length) return [];
  const gaps = []; for (let i = 1; i < chunks.length; i++) gaps.push(chunks[i][0] - chunks[i - 1][1]);
  let thr = Math.max(4, xh * .32);
  if (gaps.length > 8) {
    const lg = gaps.map((g) => Math.log(Math.max(1, g)));
    let m1 = Math.min(...lg), m2 = Math.max(...lg);
    for (let it = 0; it < 12; it++) {
      let s1 = 0, c1 = 0, s2 = 0, c2 = 0, mid = (m1 + m2) / 2;
      for (const v of lg) { if (v < mid) { s1 += v; c1++; } else { s2 += v; c2++; } }
      if (c1) m1 = s1 / c1; if (c2) m2 = s2 / c2;
    }
    if (Math.exp(m2 - m1) > 1.9 && Math.exp(m2) > xh * .25) thr = Math.max(4, Math.exp((m1 + m2) / 2));
  }
  const words = []; let cur = [chunks[0][0], chunks[0][1]];
  for (let i = 1; i < chunks.length; i++) {
    if (chunks[i][0] - cur[1] >= thr) { words.push(cur); cur = [chunks[i][0], chunks[i][1]]; } else cur[1] = chunks[i][1];
  }
  words.push(cur);
  return words.filter((wd) => wd[1] - wd[0] > pitch * .08);
}


// ---------- de-slanting: cut along the pen's lean, not straight down ----------
function estimateSlant(P, items) {
  const cands = []; for (let t = -.6; t <= .8001; t += .05) cands.push(+t.toFixed(2));
  const score = new Float64Array(cands.length), bins = new Float32Array(P.w + 4000);
  for (const { st } of items) {
    const y0 = Math.max(0, Math.round(st.base - 1.5 * st.xh)), y1 = Math.min(P.h - 1, Math.round(st.base + .1 * st.xh));
    for (let ci = 0; ci < cands.length; ci++) {
      const t = cands[ci]; bins.fill(0);
      for (let y = y0; y <= y1; y++) { const o = y * P.w, sh = t * (st.base - y); for (let x = 0; x < P.w; x++) if (P.mask[o + x]) bins[Math.round(x - sh) + 2000]++; }
      let ss = 0; for (let i = 0; i < bins.length; i++) ss += bins[i] * bins[i];
      score[ci] += ss;
    }
  }
  let bi = cands.indexOf(0); for (let i = 0; i < cands.length; i++) if (score[i] > score[bi]) bi = i;
  return score[bi] > score[cands.indexOf(0)] * 1.015 ? cands[bi] : 0;
}
function lineView(P, ln, st, sh) {
  const xh = st.xh, y0 = Math.max(0, Math.round(st.base - 3.3 * xh)), y1 = Math.min(P.h - 1, Math.round(st.base + 2.0 * xh));
  const M = Math.ceil(Math.abs(sh) * 3.5 * xh) + 6, W2 = P.w + 2 * M, H2 = y1 - y0 + 1;
  const mask = new Uint8Array(W2 * H2), alpha = new Uint8Array(W2 * H2);
  for (let y = 0; y < H2; y++) {
    const sy = y + y0, shift = -sh * (st.base - sy), fl = Math.floor(shift), fr = shift - fl, ish = Math.round(shift);
    for (let x = 0; x < P.w; x++) {
      const p = sy * P.w + x;
      if (P.mask[p]) mask[y * W2 + x + ish + M] = 1;
      const a = P.alpha[p];
      if (a) { const q = y * W2 + x + fl + M; alpha[q] = Math.min(255, alpha[q] + a * (1 - fr)); alpha[q + 1] = Math.min(255, alpha[q + 1] + a * fr); }
    }
  }
  const top = clamp(ln.top - y0, 0, H2 - 1), bottom = clamp(ln.bottom - y0, top, H2 - 1);
  return { w: W2, h: H2, mask, alpha, M, ln: { top, bottom }, stat: { base: st.base - y0, xh }, sh };
}

// ---------- alignment of detected words to transcript words (DP) ----------
function align(dw, tw, u) {
  const n = dw.length, m = tw.length, INF = 1e9, W1 = m + 1;
  const cost = new Float32Array((n + 1) * W1).fill(INF), back = new Uint8Array((n + 1) * W1);
  cost[0] = 0;
  const ew = tw.map((t) => t.pri * u);
  const sq = (a, b) => { const l = Math.log(Math.max(1, a) / Math.max(1, b)); return l * l; };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const c0 = cost[i * W1 + j]; if (c0 >= INF) continue;
    const go = (ni, nj, c, op) => { const k = ni * W1 + nj; if (c0 + c < cost[k]) { cost[k] = c0 + c; back[k] = op; } };
    if (i < n && j < m) go(i + 1, j + 1, sq(dw[i].w, ew[j]), 1);
    if (i + 1 < n && j < m && dw[i].line === dw[i + 1].line) go(i + 2, j + 1, sq(dw[i].w + dw[i + 1].w + 8, ew[j]) + .35, 2);
    if (i + 2 < n && j < m && dw[i].line === dw[i + 2].line) go(i + 3, j + 1, sq(dw[i].w + dw[i + 1].w + dw[i + 2].w + 16, ew[j]) + .6, 6);
    if (i < n && j + 1 < m) go(i + 1, j + 2, sq(dw[i].w, ew[j] + ew[j + 1]) + .6, 3);
    if (i < n) go(i + 1, j, 1.0, 4);
    if (j < m) go(i, j + 1, 1.0, 5);
  }
  const pairs = []; let i = n, j = m;
  while (i > 0 || j > 0) {
    const op = back[i * W1 + j];
    if (op === 1) { pairs.push({ det: [i - 1], tjs: [j - 1] }); i--; j--; }
    else if (op === 2) { pairs.push({ det: [i - 2, i - 1], tjs: [j - 1] }); i -= 2; j--; }
    else if (op === 3) { pairs.push({ det: [i - 1], tjs: [j - 2, j - 1] }); i--; j -= 2; }
    else if (op === 6) { pairs.push({ det: [i - 3, i - 2, i - 1], tjs: [j - 1] }); i -= 3; j--; }
    else if (op === 4) i--;
    else if (op === 5) j--;
    else break;
  }
  return pairs.reverse().map((p) => {
    const dwid = p.det.reduce((s, k) => s + dw[k].w, 0) + (p.det.length - 1) * 8;
    return Object.assign(p, { ratio: Math.log(dwid / Math.max(1, p.tjs.reduce((s, k) => s + ew[k], 0))) });
  });
}

// ---------- letters ----------
function labelRegion(mask, W, x0, y0, x1, y1) {
  const rw = x1 - x0 + 1, rh = y1 - y0 + 1, lab = new Int32Array(rw * rh), comps = [], stack = [];
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
    if (!mask[(y + y0) * W + x + x0] || lab[y * rw + x]) continue;
    const id = comps.length + 1, c = { id, minx: x, maxx: x, miny: y, maxy: y, area: 0, sy: 0, sx: 0 };
    lab[y * rw + x] = id; stack.push(x, y);
    while (stack.length) {
      const cy = stack.pop(), cx = stack.pop();
      c.area++; c.sy += cy; c.sx += cx;
      if (cx < c.minx) c.minx = cx; if (cx > c.maxx) c.maxx = cx; if (cy < c.miny) c.miny = cy; if (cy > c.maxy) c.maxy = cy;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= rw || ny >= rh) continue;
        const k = ny * rw + nx; if (lab[k] || !mask[(ny + y0) * W + nx + x0]) continue;
        lab[k] = id; stack.push(nx, ny);
      }
    }
    comps.push(c);
  }
  return { lab, comps, rw, rh };
}

// letter-structure rules: how far a letter should reach above the baseline / below it (in x-heights)
const ASCL = new Set('bdfhklt'), XLOW = new Set('acemnorsuvwxz'), DESCL = new Set('gjpqy'), NODESC = new Set('abcdehiklmnorstuvwx');
function segPen(ch, up, down) {
  let p = 0;
  const lo = ch.toLowerCase(), isCap = ch !== lo && /[A-Z]/.test(ch);
  if (isCap || /[0-9]/.test(ch)) { if (up < 1.35) p += (1.35 - up) * 3; if (!DESCL.has(lo) && down > 1.0) p += (down - 1.0) * 2; return p; }
  if (ASCL.has(lo)) { const need = lo === 't' ? 1.25 : 1.5; if (up < need) p += (need - up) * 4; }
  if (lo === 'i' || lo === 'j') { if (up < 1.25) p += (1.25 - up) * 3; }
  if (XLOW.has(lo) && up > 1.65) p += (up - 1.65) * 3;
  if (DESCL.has(lo) && down < .45) p += (.45 - down) * 4;
  if (NODESC.has(lo) && down > .8) p += (down - .8) * 3;
  return p;
}
// guided DP: choose chars.length-1 cut columns inside [lo,hi): low ink at the cut, near proportional positions,
// and every resulting segment must look like its letter (ascenders tall, x-height letters short, descenders hang)
function guided(dens, lo, hi, chars, ext) {
  const k = chars.length, Wd = hi - lo;
  if (k <= 1) return { cuts: [], sc: 0 };
  const pri = chars.map(prior), tot = pri.reduce((a, b) => a + b, 0), exp = [0]; let acc = 0;
  for (let i = 0; i < k; i++) { acc += pri[i]; exp.push(Wd * acc / tot); }
  const unit = Wd / tot, cands = [[0]];
  for (let m = 1; m < k; m++) {
    const r = Math.max(4, unit * .8 * Math.min(pri[m - 1], pri[m]) + unit * .25);
    const l = Math.max(1, Math.round(exp[m] - r)), h = Math.min(Wd - 1, Math.round(exp[m] + r));
    const arr = []; for (let c = l; c <= h; c++) arr.push(c); if (!arr.length) arr.push(clamp(Math.round(exp[m]), 1, Math.max(1, Wd - 1)));
    cands.push(arr);
  }
  cands.push([Wd]);
  const segExt = (a, b) => { let up = 0, dn = 0; for (let x = a; x < b; x++) { const u = ext.up[lo + x], d = ext.down[lo + x]; if (u > up) up = u; if (d > dn) dn = d; } return [up, dn]; };
  const dp = [new Float64Array(1)], bk = [new Int32Array(1).fill(-1)];
  for (let m = 1; m <= k; m++) {
    dp.push(new Float64Array(cands[m].length).fill(1e12)); bk.push(new Int32Array(cands[m].length).fill(-1));
    for (let a = 0; a < cands[m].length; a++) {
      const c = cands[m][a], own = m < k ? dens[lo + c] * 3 + ((c - exp[m]) / unit) ** 2 * .8 : 0;
      for (let b = 0; b < cands[m - 1].length; b++) {
        const c0 = cands[m - 1][b]; if (c0 + 2 > c) continue;
        const [up, dn] = segExt(c0, c), v = dp[m - 1][b] + own + segPen(chars[m - 1], up, dn);
        if (v < dp[m][a]) { dp[m][a] = v; bk[m][a] = b; }
      }
    }
  }
  const cuts = []; let cur = 0;
  for (let m = k; m >= 1; m--) { const pb = bk[m][cur]; if (m < k) cuts.unshift(lo + cands[m][cur]); cur = pb < 0 ? 0 : pb; }
  let sc = 0; cuts.forEach((c) => (sc += dens[c])); sc /= Math.max(1, cuts.length);
  for (let i = 1; i < cuts.length; i++) if (cuts[i] <= cuts[i - 1]) cuts[i] = cuts[i - 1] + 1;
  return { cuts, sc };
}

function cutWord(dens, comps, chars, ext) {
  const k = chars.length, Wd = dens.length;
  if (k === 1) return { bounds: [0, Wd], score: 0 };
  // connected components, dots merged by x-overlap
  const iv = comps.map((c) => [c.minx, c.maxx]).sort((a, b) => a[0] - b[0]);
  let merged = [];
  for (const v of iv) {
    const l = merged[merged.length - 1];
    if (l) { const ov = Math.min(l[1], v[1]) - v[0] + 1, mn = Math.min(l[1] - l[0] + 1, v[1] - v[0] + 1); if (ov > 0 && ov >= mn * .35) { l[1] = Math.max(l[1], v[1]); continue; } }
    merged.push([v[0], v[1]]);
  }
  while (merged.length > k) { // too many pieces: join across the smallest gap
    let bi = 1, bg = 1e9; for (let i = 1; i < merged.length; i++) { const g = merged[i][0] - merged[i - 1][1]; if (g < bg) { bg = g; bi = i; } }
    merged[bi - 1][1] = merged[bi][1]; merged.splice(bi, 1);
  }
  const mids = []; for (let i = 1; i < merged.length; i++) mids.push(Math.round((merged[i - 1][1] + merged[i][0] + 1) / 2));
  if (merged.length === k) return { bounds: [0, ...mids, Wd], score: 0 };
  // fewer pieces than letters: touching letters. Decide how many letters live in each piece, then cut inside.
  const pri = chars.map(prior), tot = pri.reduce((a, b) => a + b, 0), exp = [0]; let acc = 0;
  for (let i = 0; i < k; i++) { acc += pri[i]; exp.push(Wd * acc / tot); }
  const m = merged.length, counts = new Array(m).fill(0);
  for (let i = 0; i < k; i++) {
    const c = (exp[i] + exp[i + 1]) / 2; let best = 0, bd = 1e9;
    merged.forEach((v, j) => { const d = (c < v[0] ? v[0] - c : c > v[1] ? c - v[1] : 0) + Math.abs(c - (v[0] + v[1]) / 2) * 1e-3; if (d < bd) { bd = d; best = j; } });
    counts[best]++;
  }
  for (let z = 0; z < m; z++) if (!counts[z]) {
    let t = -1, bd = 1e9; for (let j = 0; j < m; j++) if (counts[j] > 1 && Math.abs(j - z) < bd) { bd = Math.abs(j - z); t = j; }
    if (t < 0) break; counts[t]--; counts[z]++;
  }
  const bounds = [0]; let ci = 0, sc = 0, nsc = 0;
  for (let j = 0; j < m; j++) {
    const lo = j === 0 ? 0 : mids[j - 1], hi = j === m - 1 ? Wd : mids[j];
    const span = chars.slice(ci, ci + counts[j]); ci += counts[j];
    if (span.length > 1) { const r = guided(dens, lo, hi, span, ext); r.cuts.forEach((c) => bounds.push(c)); sc += r.sc; nsc++; }
    if (j < m - 1) bounds.push(mids[j]);
  }
  bounds.push(Wd);
  for (let i = 1; i < bounds.length; i++) if (bounds[i] <= bounds[i - 1]) bounds[i] = bounds[i - 1] + 1;
  return { bounds, score: nsc ? sc / nsc : 0 };
}

function extractWord(P, ln, x0, x1, text, out, lineStat) {
  const k = text.length; if (!k) return;
  const w = P.w;
  const est = baselineOf(P, x0, x1, ln.top, ln.bottom);
  let base = lineStat.base, xh = lineStat.xh;
  if (est && k >= 3 && Math.abs(est.base - lineStat.base) < lineStat.xh * .45 && est.xh > lineStat.xh * .6 && est.xh < lineStat.xh * 1.5) { base = est.base; xh = est.xh; }
  const ry0 = Math.max(0, Math.round(base - 3.0 * xh)), ry1 = Math.min(P.h - 1, Math.round(base + 1.7 * xh));
  const rx0 = Math.max(0, x0 - 3), rx1 = Math.min(w - 1, x1 + 3);
  const L = labelRegion(P.mask, w, rx0, ry0, rx1, ry1);
  const keep = new Uint8Array(L.rw * L.rh), ok = new Set(), kept = [], mains = [];
  for (const c of L.comps) {
    const cy = c.sy / c.area + ry0, cxm = c.sx / c.area + rx0;
    if (cy > base - 2.0 * xh && cy < base + .9 * xh && cxm >= x0 - 2 && cxm <= x1 + 2 && c.area >= 4) { ok.add(c.id); kept.push(c); mains.push(c); }
  }
  for (const c of L.comps) {
    if (ok.has(c.id)) continue;
    const cy = c.sy / c.area + ry0, cxm = (c.sx / c.area) + rx0;
    const dot = c.area < .22 * xh * xh && c.area >= 4 && cy > base - 2.5 * xh && cy < base - .85 * xh && cxm >= x0 - 2 && cxm <= x1 + 2;
    if (dot && mains.some((m) => c.sx / c.area >= m.minx - .25 * xh && c.sx / c.area <= m.maxx + .25 * xh)) { ok.add(c.id); kept.push(c); }
  }
  if (!kept.length) return;
  for (let i = 0; i < keep.length; i++) if (ok.has(L.lab[i])) keep[i] = 1;
  // dilate keep by 2px for soft edges
  const kd = new Uint8Array(keep.length);
  for (let y = 0; y < L.rh; y++) for (let x = 0; x < L.rw; x++) if (keep[y * L.rw + x]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < L.rw && ny < L.rh) kd[ny * L.rw + nx] = 1; }
  // column density of kept ink
  let minx = 1e9, maxx = -1; for (const c of kept) { minx = Math.min(minx, c.minx); maxx = Math.max(maxx, c.maxx); }
  const Wd = maxx - minx + 1; if (Wd < k) return;
  const dens = new Float32Array(Wd);
  for (let x = 0; x < Wd; x++) { let c = 0; for (let y = 0; y < L.rh; y++) c += keep[y * L.rw + x + minx]; dens[x] = c / xh; }
  const ds = new Float32Array(Wd); for (let x = 0; x < Wd; x++) ds[x] = (dens[Math.max(0, x - 1)] + dens[x] + dens[Math.min(Wd - 1, x + 1)]) / 3;
  const ext = { up: new Float32Array(Wd), down: new Float32Array(Wd) };
  for (let x = 0; x < Wd; x++) for (let y = 0; y < L.rh; y++) if (keep[y * L.rw + x + minx]) { const rel = (y + ry0 - base) / xh; if (-rel > ext.up[x]) ext.up[x] = -rel; if (rel > ext.down[x]) ext.down[x] = rel; }
  const cr = cutWord(ds, kept.map((c) => ({ minx: c.minx - minx, maxx: c.maxx - minx })), [...text], ext);
  // local alpha canvas for the word region
  const rc = mk(L.rw, L.rh), rcx = rc.getContext('2d'), id = rcx.createImageData(L.rw, L.rh);
  for (let y = 0; y < L.rh; y++) for (let x = 0; x < L.rw; x++) { const p = (y * L.rw + x) * 4; id.data[p + 3] = kd[y * L.rw + x] ? P.alpha[(y + ry0) * w + x + rx0] : 0; }
  rcx.putImageData(id, 0, 0);
  const s = XH / xh, baseLocal = base - ry0;
  for (let i = 0; i < k; i++) {
    const ch = text[i], xa = minx + cr.bounds[i], xb = minx + cr.bounds[i + 1], sw = xb - xa;
    if (sw < 2) continue;
    const gw = Math.max(2, Math.round(sw * s));
    if (gw > XH * 5) continue;
    const g = mk(gw, BAND), gx = g.getContext('2d');
    gx.imageSmoothingQuality = 'high';
    gx.drawImage(rc, xa, baseLocal - ASC * xh, sw, BAND / s, 0, 0, gw, BAND);
    // reject empty crops
    const px = gx.getImageData(0, 0, gw, BAND).data; let ink = 0; for (let p = 3; p < px.length; p += 4) if (px[p] > 60) ink++;
    const minInk = '.,\'`:;-"'.includes(ch) ? 6 : 40;
    if (ink < minInk) continue;
    if (/[A-Za-z0-9]/.test(ch)) {
      let r0 = BAND, r1 = -1; for (let y = 0; y < BAND; y++) for (let x = 0; x < gw; x++) if (px[(y * gw + x) * 4 + 3] > 70) { if (y < r0) r0 = y; if (y > r1) r1 = y; }
      if (segPen(ch, (BASEY - r0) / XH, (r1 - BASEY) / XH) > 1.1) continue;
    }
    (out[ch] = out[ch] || []).push({ c: g, w: gw, score: cr.score + (cr.score === 0 ? 0 : .05) });
  }
}


// reject mis-cut samples: compare each letter's shape with the average shape of its siblings
function shapeVec(g) {
  const c = mk(10, 16), x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'medium'; x.drawImage(g.c, 0, 0, 10, 16);
  const d = x.getImageData(0, 0, 10, 16).data, v = new Float32Array(160);
  for (let i = 0; i < 160; i++) v[i] = d[i * 4 + 3] / 255;
  return v;
}
function inkOf(g) { const d = g.c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, g.c.width, g.c.height).data; let t = 0; for (let i = 3; i < d.length; i += 4) t += d[i]; return t; }
function dropOutliers(list) {
  if (list.length < 3) return list;
  const ink = list.map(inkOf), si = [...ink].sort((a, b) => a - b), mi = si[si.length >> 1];
  const ws = list.map((g) => g.w).sort((a, b) => a - b), mw = ws[ws.length >> 1];
  let L = list.filter((g, i) => ink[i] > mi * .4 && ink[i] < mi * 2.6 && g.w > mw * .5 && g.w < mw * 1.8);
  if (L.length < 3) return list;
  const vs = L.map(shapeVec), mean = new Float32Array(160);
  vs.forEach((v) => v.forEach((a, i) => (mean[i] += a / vs.length)));
  const cos = (a, b) => { let d = 0, na = 0, nb = 0; for (let i = 0; i < 160; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / Math.sqrt(na * nb + 1e-9); };
  // iterate once: drop the worst, recompute consensus, then rank by closeness to it
  let sims = vs.map((v) => cos(v, mean)), srt = [...sims].sort((a, b) => a - b), med = srt[srt.length >> 1];
  let keepIdx = L.map((_, i) => i).filter((i) => sims[i] >= Math.max(.3, med - .2));
  if (keepIdx.length >= 2) { const m2 = new Float32Array(160); keepIdx.forEach((i) => vs[i].forEach((a, k) => (m2[k] += a / keepIdx.length))); sims = vs.map((v) => cos(v, m2)); keepIdx = keepIdx.sort((a, b) => sims[b] - sims[a]); return keepIdx.map((i) => L[i]); }
  return L;
}


// ---------- handwriting reader (TrOCR, runs in the browser; model downloaded once and cached) ----------
let ocrP = null;
function getOCR(log) {
  if (!ocrP) ocrP = (async () => {
    log('Loading handwriting reader…'); await tick();
    const tf = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2');
    tf.env.allowLocalModels = false;
    const files = {};
    return tf.pipeline('image-to-text', 'Xenova/trocr-small-handwritten', {
      dtype: 'q8',
      progress_callback: (e) => {
        if (e.status === 'progress' && e.file) { files[e.file] = e; let l = 0, t = 0; for (const k in files) { l += files[k].loaded || 0; t += files[k].total || 0; } if (t) log(`Downloading handwriting reader (one time, cached afterwards)… ${Math.round(l / 1048576)} / ${Math.round(t / 1048576)} MB`); }
      },
    });
  })().catch((e) => { ocrP = null; throw e; });
  return ocrP;
}
// ink-only crop (no ruled lines, no neighbouring-line ink, white background) of a run of words on one line
function lineImage(P, ln, x0, x1, pitch, st) {
  const xh = st ? st.xh : pitch * .4, base = st ? st.base : ln.bottom - pitch * .25;
  const px0 = Math.max(0, x0 - 8), px1 = Math.min(P.w - 1, x1 + 8);
  const py0 = Math.max(0, Math.round(base - 3 * xh)), py1 = Math.min(P.h - 1, Math.round(base + 1.8 * xh));
  const L = labelRegion(P.mask, P.w, px0, py0, px1, py1), keep = new Uint8Array(L.rw * L.rh), ok = new Set(), mains = [];
  for (const c of L.comps) { const cy = c.sy / c.area + py0; if (c.area >= 4 && cy > base - 1.7 * xh && cy < base + .9 * xh) { ok.add(c.id); mains.push(c); } }
  for (const c of L.comps) {
    if (ok.has(c.id)) continue; const cy = c.sy / c.area + py0, cx = c.sx / c.area;
    if (c.area >= 4 && c.area < .25 * xh * xh && cy > base - 2.6 * xh && cy < base - .8 * xh && mains.some((m) => cx >= m.minx - .3 * xh && cx <= m.maxx + .3 * xh)) ok.add(c.id);
  }
  for (let i = 0; i < keep.length; i++) if (ok.has(L.lab[i])) keep[i] = 1;
  const w = L.rw, h = L.rh, c = mk(w, h), x = c.getContext('2d'), id = x.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    let near = 0; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = xx + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && keep[ny * w + nx]) { near = 1; break; } }
    const a = near ? P.alpha[(y + py0) * P.w + xx + px0] : 0, v = 255 - Math.min(255, a * 1.25), o = (y * w + xx) * 4;
    id.data[o] = id.data[o + 1] = id.data[o + 2] = v; id.data[o + 3] = 255;
  }
  x.putImageData(id, 0, 0);
  return c;
}
async function readChunk(ocr, canvas) {
  const out = await ocr(canvas.toDataURL('image/png'), { max_new_tokens: 64 });
  return normText(((out[0] && out[0].generated_text) || '').replace(/[^\x20-\x7e‘’“”–—…]/g, ' ')).replace(/\s+/g, ' ').trim();
}

// ---------- orchestrator ----------
async function build({ canvases, transcript, name, log }) {
  const auto = !(transcript && transcript.trim());
  const det = [], lineInfo = [], pages = [];
  const colors = [], slants = [];
  for (let pi = 0; pi < canvases.length; pi++) {
    log(`Analysing page ${pi + 1}/${canvases.length} (ink, lines, words)…`); await tick();
    const P = analyzePage(canvases[pi]); pages.push(P); colors.push(P.color);
    const { lines, pitch } = findLines(P);
    log(`Page ${pi + 1}: ${lines.length} text lines, tilt corrected ${P.angle.toFixed(1)}°`); await tick();
    const stats = [];
    for (const ln of lines) { const b = baselineOf(P, 0, P.w - 1, ln.top, ln.bottom); if (b) stats.push(b); }
    const mxh = stats.length ? stats.map((s) => s.xh).sort((a, b) => a - b)[stats.length >> 1] : pitch * .4;
    const items = lines.map((ln) => { const st = baselineOf(P, 0, P.w - 1, ln.top, ln.bottom) || { base: ln.bottom - pitch * .25, xh: mxh }; return { ln, st: { base: st.base, xh: clamp(st.xh, mxh * .7, mxh * 1.4) } }; });
    const sh = estimateSlant(P, items); slants.push(sh);
    log(`Page ${pi + 1}: handwriting leans ${(Math.atan(sh) * 180 / Math.PI).toFixed(0)}° — straightening before cutting…`); await tick();
    items.forEach(({ ln, st: lineStat }) => {
      const V = lineView(P, ln, lineStat, sh);
      const ws = findWords(V, V.ln, pitch, lineStat.xh);
      const lid = lineInfo.length; lineInfo.push({ pi, ln, pitch, lineStat, V });
      ws.forEach((wd, wi) => det.push({ pi, lid, line: lid, x0: wd[0], x1: wd[1], w: wd[1] - wd[0] + 1, gapAfter: ws[wi + 1] ? ws[wi + 1][0] - wd[1] : null }));
    });
  }
  if (!det.length) throw new Error('No handwriting found. Use a clear, dark scan with the writing in ink.');

  let use = [], totalWords = 0, recognised = '';
  if (auto) {
    // read each line with the in-browser handwriting reader, then align word by word
    const ocr = await getOCR(log);
    const byLine = new Map(); det.forEach((d, i) => { if (!byLine.has(d.lid)) byLine.set(d.lid, []); byLine.get(d.lid).push(i); });
    const chunks = []; for (const idxs of byLine.values()) { if (idxs.length <= 11) chunks.push(idxs); else { const h = Math.ceil(idxs.length / 2); chunks.push(idxs.slice(0, h), idxs.slice(h)); } }
    const recLines = []; let lastLid = -1;
    for (let ci = 0; ci < chunks.length; ci++) {
      log(`Reading handwriting… ${ci + 1}/${chunks.length}`); await tick();
      const idxs = chunks[ci], d0 = det[idxs[0]], d1 = det[idxs[idxs.length - 1]], li = lineInfo[d0.lid];
      let text = '';
      try { text = await readChunk(ocr, lineImage(pages[d0.pi], li.ln, d0.x0 - li.V.M - 40, d1.x1 - li.V.M + 40, li.pitch, li.lineStat)); } catch (e) { console.warn(e); }
      if (d0.lid !== lastLid) { recLines.push(''); lastLid = d0.lid; }
      recLines[recLines.length - 1] += (recLines[recLines.length - 1] ? ' ' : '') + text;
      const tw = text.split(/\s+/).filter(Boolean).map((t) => ({ t, pri: [...t].reduce((a, c) => a + prior(c), 0) }));
      if (!tw.length) continue;
      totalWords += tw.length;
      const sub = idxs.map((i) => det[i]);
      const u = sub.reduce((a, d) => a + d.w, 0) / tw.reduce((a, t) => a + t.pri, 0);
      for (const p of align(sub, tw, u)) {
        if (Math.abs(p.ratio) >= .45) continue;
        use.push({ det: p.det.map((k) => idxs[k]), text: p.tjs.map((k) => tw[k].t).join(''), words: p.tjs.length, ratio: p.ratio });
      }
    }
    recognised = recLines.join('\n');
  } else {
    const words = normText(transcript).split(/\s+/).filter(Boolean).map((t) => ({ t, pri: [...t].reduce((a, c) => a + prior(c), 0) }));
    totalWords = words.length;
    log(`Found ${det.length} words. Matching them to your text…`); await tick();
    let u = det.reduce((a, d) => a + d.w, 0) / words.reduce((a, t) => a + t.pri, 0);
    let pairs = align(det, words, u);
    const good = pairs.filter((p) => Math.abs(p.ratio) < .5 && p.tjs.length === 1 && p.det.length === 1);
    if (good.length > 8) { const rs = good.map((p) => p.ratio).sort((a, b) => a - b); u *= Math.exp(rs[rs.length >> 1]); pairs = align(det, words, u); }
    use = pairs.filter((p) => Math.abs(p.ratio) < .6).map((p) => ({ det: p.det, text: p.tjs.map((k) => words[k].t).join(''), words: p.tjs.length, ratio: p.ratio }));
  }
  const matchedWords = use.reduce((a, p) => a + p.words, 0), matchRate = totalWords ? matchedWords / totalWords : 0;
  log(`Matched ${matchedWords} of ${totalWords} words (${Math.round(matchRate * 100)}%). Cutting letters…`); await tick();
  const glyphs = {};
  let done = 0;
  for (const p of use) {
    const d0 = det[p.det[0]], d1 = det[p.det[p.det.length - 1]], li = lineInfo[d0.lid];
    extractWord(li.V, li.V.ln, d0.x0, d1.x1, p.text, glyphs, li.V.stat);
    if (++done % 15 === 0) { log(`Cutting letters… ${done}/${use.length} words`); await tick(); }
  }
  const sp = [];
  for (const d of det) if (d.gapAfter != null && d.gapAfter > 0) { const li = lineInfo[d.lid]; sp.push(d.gapAfter * XH / li.lineStat.xh); }
  sp.sort((a, b) => a - b);
  const space = sp.length ? clamp(sp[sp.length >> 1] * 1.1, XH * .85, XH * 1.8) : XH * 1.0;
  const out = {};
  for (const ch of Object.keys(glyphs)) { const arr = dropOutliers(glyphs[ch]).slice(0, MAXV); if (arr.length) out[ch] = arr; }
  const color = colors[0] || '#1d3fb4';
  const debug = use.map((p) => ({ t: p.text, line: det[p.det[0]].line, r: +p.ratio.toFixed(2), n: p.det.length }));
  return { name, glyphs: out, space, color, slant: slants.length ? Math.atan(slants[0]) * 180 / Math.PI : 0, debug, recognised, stats: { words: totalWords, matched: matchedWords, matchRate, pages: pages.length, auto } };
}

// ---------- preview helpers ----------
const COVER = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,;:!?\'"-()';
function missing(bank) { return [...COVER].filter((c) => !bank.glyphs[c] || !bank.glyphs[c].length); }
function tint(c, color) { const t = mk(c.width, c.height), x = t.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, t.width, t.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(c, 0, 0); return t; }
function previewCanvas(bank, lines, xhPx, width) {
  const s = xhPx / XH, lh = Math.round(BAND * s * .78), cv = mk(width, lh * lines.length + 20), c = cv.getContext('2d');
  c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, cv.width, cv.height);
  lines.forEach((ln, li) => {
    let x = 12; const y = li * lh + 10 + (BASEY * s * .8);
    for (const ch of ln) {
      if (ch === ' ') { x += bank.space * s; continue; }
      const small = bank.smallCaps && /[a-z]/.test(ch);
      const scale = small ? s * .68 : s;
      const l = bank.glyphs[small ? ch.toUpperCase() : ch]; if (!l || !l.length) { x += XH * .6 * s; continue; }
      const g = l[Math.floor(Math.random() * l.length)];
      c.drawImage(tint(g.c, bank.color), x, y - BASEY * scale, g.w * scale, BAND * scale); x += g.w * scale;
    }
  });
  return cv;
}
function sheetCanvas(bank) {
  const chars = [...COVER], cell = 74, cols = 13, rows = Math.ceil(chars.length / cols), cv = mk(cols * cell, rows * cell), c = cv.getContext('2d');
  c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, cv.width, cv.height); c.font = '10px system-ui'; c.textBaseline = 'top';
  chars.forEach((ch, i) => {
    const x = (i % cols) * cell, y = Math.floor(i / cols) * cell, l = bank.glyphs[ch];
    c.strokeStyle = '#e3e6ee'; c.strokeRect(x + .5, y + .5, cell - 1, cell - 1);
    c.fillStyle = l && l.length ? '#6b7488' : '#d33'; c.fillText(ch + (l ? ' ×' + l.length : ''), x + 4, y + 3);
    if (l && l.length) { const g = l[0], s = Math.min(.36, (cell - 16) / Math.max(g.w, BAND)); c.drawImage(tint(g.c, bank.color), x + (cell - g.w * s) / 2, y + 14, g.w * s, BAND * s); }
  });
  return cv;
}

// ---------- storage ----------
function toJSON(bank) {
  const glyphs = {}; for (const ch of Object.keys(bank.glyphs)) glyphs[ch] = bank.glyphs[ch].map((g) => ({ p: g.c.toDataURL('image/png'), w: g.w }));
  return { v: 1, name: bank.name, smallCaps: !!bank.smallCaps, space: bank.space, color: bank.color, slant: bank.slant || 0, glyphs };
}
async function fromJSON(j) {
  const glyphs = {};
  for (const ch of Object.keys(j.glyphs)) {
    glyphs[ch] = [];
    for (const g of j.glyphs[ch]) {
      const img = new Image(); img.src = g.p; await img.decode();
      const c = mk(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0); glyphs[ch].push({ c, w: g.w || c.width, score: 0 }); // drawn letters keep a 3x canvas, so w is stored
    }
  }
  return { name: j.name, smallCaps: j.smallCaps === true, glyphs, space: j.space, color: j.color, slant: j.slant || 0 };
}
const db = () => new Promise((res, rej) => { const r = indexedDB.open('inkhand-fonts', 1); r.onupgradeneeded = () => r.result.createObjectStore('fonts', { keyPath: 'name' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = (mode, fn) => db().then((d) => new Promise((res, rej) => { const t = d.transaction('fonts', mode), r = fn(t.objectStore('fonts')); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }));
const FBAPI = {
  XH, ASC, DESC, EM, BAND, BASEY, build, filesToCanvases, missing, previewCanvas, sheetCanvas, toJSON, fromJSON,
  save: (bank) => tx('readwrite', (s) => s.put(toJSON(bank))),
  remove: (name) => tx('readwrite', (s) => s.delete(name)),
  async loadAll() { try { const all = await tx('readonly', (s) => s.getAll()); const out = []; for (const j of all || []) out.push(await fromJSON(j)); return out; } catch (e) { return []; } },
};
FBAPI._i = { analyzePage, findLines, findWords, baselineOf, lineImage, getOCR, readChunk, normText, prior, align };
window.FB = FBAPI;
})();
