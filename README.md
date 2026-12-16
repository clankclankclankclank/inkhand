<div align="center">

<img src="docs/banner.png" alt="Inkhand — realistic handwriting generator" width="100%">

# ✒️ Inkhand

**Turn typed text into realistic handwritten pages — entirely in your browser.**

18 handwriting fonts · 5 pen types · 7 paper styles · scan & phone-photo looks · build a font from your own handwriting · PNG / PDF export

<a href="https://clankclankclankclank.github.io/inkhand/"><img src="docs/badges/live-demo.svg" alt="Live demo"></a> <a href="https://clankclankclankclank.github.io/inkhand/"><img src="docs/badges/pages.svg" alt="GitHub Pages"></a> <a href="LICENSE"><img src="docs/badges/license.svg" alt="MIT license"></a>

<img src="docs/badges/html.svg" alt="html"> <img src="docs/badges/css.svg" alt="css"> <img src="docs/badges/js.svg" alt="js"> <img src="docs/badges/canvas.svg" alt="canvas"> <img src="docs/badges/transformers.svg" alt="transformers"> <img src="docs/badges/pdfjs.svg" alt="pdfjs"> <img src="docs/badges/indexeddb.svg" alt="indexeddb"> <img src="docs/badges/nobuild.svg" alt="nobuild">

<a href="https://clankclankclankclank.github.io/inkhand/"><img src="https://skillicons.dev/icons?i=html,css,js,github,githubactions&theme=dark" alt="Tech stack"></a>

</div>

---

## ✨ Why Inkhand?

Most "text to handwriting" tools just print a font on lined paper. Inkhand simulates how a real hand writes and how a real page looks, so the output has the small irregularities that make handwriting feel human — and it all runs locally, so your text never leaves your device.

| | |
|---|---|
| ![Light UI](docs/screenshot-light.png) | ![Dark UI](docs/screenshot-dark.png) |
| Light theme | Dark theme |

## 🚀 Features

### Handwriting
- **18 handwriting styles** bundled as self-hosted `woff2` fonts (Caveat, Kalam, Homemade Apple, Reenie Beanie, Zeyada and more) — no external font requests.
- **Build a font from your own handwriting**: upload a PDF, scan or photo and Inkhand reads it with an in-browser TrOCR model, cuts out each letter and stores a multi-variant glyph bank. Export/import as `.inkfont`.
- **Draw your own letters** with a mouse, finger or stylus, one character at a time or with a guided A–Z / a–z trainer. Save several versions of a letter for variety; drawn letters become a normal font you can export as `.inkfont`.
- Per-letter shape variation, baseline wobble, letter rotation and size jitter, uneven word gaps, line drift and tilt.
- **Writing pace** slider from neat to hurried: squeezed words, looser baseline, uneven letter heights.
- **Hand fatigue** (gets messier down the page), crossed-out words and caret insertions (`^`).

- **Traced real-hand alphabets** from Penroom: Arpit’s notebook (plus Compact and Slanted), SE field notes, SE assignment print, Assignment small caps, Letter cursive, Storybook hand, Margin print, Drafting notes, Notebook print, Flowing cursive and Journal hand. Every pen, paper and realism setting applies to them.

### Assignment content
- **Tables**: write rows as `a | b | c`. Columns fill the page, cells wrap, borders are drawn by hand and the header row repeats on each new page.
- **Diagrams**: Insert diagram traces the dark lines of a PNG, JPG or WebP graph into ink, keeping its shapes and labels; a slider adds a slight hand-drawn wobble.
- **Corrections**: `[[teh=>the]]` crosses out the first word and writes the fix beside it. **Page breaks**: a line with `[page break]`.

### Pens & ink
Ballpoint, gel, fountain pen (with ink pooling), HB pencil and felt-tip — with adjustable colour, stroke thickness, pressure variation, ink show-through and smudging.

### Paper
College, narrow and wide ruled, yellow legal pad, graph, dot grid and plain; margins, punch holes, page numbers, header fields (name, subject, date, title), paper tones, fold creases, wrinkles, stains and worn edges.

- **Assignment paper (photo)** and a **bordered assignment** sheet from Penroom: pages alternate between two photographed sheets, or sit inside a printed border with a Page No. line.

### Capture look
Clean **scan** or skewed **phone photo** mode with perspective, shadows, lighting, glare, sensor noise, dust and JPEG artefacts.

### Export
One-click **PNG** (single page or all pages) and a **multi-page A4 PDF** written by a tiny dependency-free PDF writer.

### UI
Preset looks (Personal letter, Journal, Invitation, Neat, Everyday, Rushed, Classroom, Phone photo, Pencil notes), a tabbed studio panel (Text · Writing · Paper · Realism · Export), a handwriting picker where every style previews itself, a live sample strip in your chosen hand, ink and paper swatches, live page preview, zoom, warm light/dark theme, settings persisted locally.

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| Markup / styling | HTML5, modern CSS (custom properties, `color-mix`, dark mode) |
| Logic | Vanilla JavaScript (ES2020), no framework, no bundler |
| Rendering | Canvas 2D API, seeded PRNG for reproducible variations |
| Font builder OCR | [Transformers.js](https://github.com/huggingface/transformers.js) running `Xenova/trocr-small-handwritten` |
| PDF input | [PDF.js](https://mozilla.github.io/pdf.js/) (vendored, Apache-2.0) |
| PDF output | Custom minimal PDF writer (`pdf.js`) |
| Storage | `localStorage` (settings), `IndexedDB` (custom fonts) |
| Hosting / CI | GitHub Pages via GitHub Actions |

## 🏁 Quick start

Use it online: **https://clankclankclankclank.github.io/inkhand/**

Or run it locally — there is nothing to install:

```bash
git clone https://github.com/clankclankclankclank/inkhand
cd inkhand
python3 -m http.server 8000
# open http://localhost:8000
```

## 🖋️ Build a font from your handwriting

1. Open **Handwriting → Build a font from my handwriting**.
2. Upload a PDF / scan / photo of a page you wrote (the first 2 pages are used by default).
3. Inkhand deskews the page, removes ruled lines, segments lines → words → letters, aligns them to the recognised text and builds the font.
4. Save it — it's stored in your browser and can be exported as `.inkfont`.

The first run downloads a ~60 MB OCR model once (cached afterwards). Your pages are never uploaded.

## 📁 Project structure

```
inkhand/
├── index.html        # app shell, theme toggle, meta tags
├── style.css         # design tokens, light/dark UI
├── app.js            # settings, layout engine, pens, paper, realism, export
├── builder.js        # font builder: OCR, segmentation, glyph banks
├── builder-ui.js     # font builder modal
├── pdf.js            # minimal PDF writer
├── fonts/            # 18 self-hosted handwriting fonts (OFL)
├── vendor/           # PDF.js (Apache-2.0)
├── assets/           # logo, social preview
├── docs/             # README images
└── .github/workflows/pages.yml   # GitHub Pages deploy
```

## 🌐 Deployment

Every push to `main` deploys to GitHub Pages through `.github/workflows/pages.yml`. In a fork, enable **Settings → Pages → Source: GitHub Actions**.

## 🗺️ Roadmap

- [ ] More paper templates (Cornell, A5, notebooks with covers)
- [ ] Left-handed smudge model
- [ ] Per-paragraph style overrides
- [ ] Faster font-builder OCR with WebGPU
- [ ] Shareable settings links

## 🙏 Credits

The traced alphabets in `penroom/` come from [Penroom](https://github.com/dokja-5149/hand-written-) by dokja-5149 and are used with permission. They are not covered by Inkhand's MIT license; see [NOTICE](NOTICE).

## ⚖️ Responsible use

Inkhand is meant for notes, letters, journals, greeting cards, design mock-ups, game props, teaching material and accessibility experiments. Please don't use it to pass generated pages off as your own work where handwritten authorship is required, such as graded coursework or legal documents.

## 📜 Licenses & credits

- Code: [MIT](LICENSE)
- Handwriting fonts: SIL Open Font License (via Google Fonts)
- PDF.js: Apache-2.0 (`vendor/PDFJS-LICENSE.txt`)
- Transformers.js (Apache-2.0) and `trocr-small-handwritten` (MIT)

Started from a private prototype and rebuilt as Inkhand. If this is useful, a ⭐ helps others find it.

## Alphabet photos and saved documents

Choose **Scan handwriting** and write the rows below on plain paper in dark ink.
Leave space between letters, keep each line level, and photograph the paper from above.

```
ABCDEFGHIJKLM
NOPQRSTUVWXYZ
abcdefghijklm
nopqrstuvwxyz
0123456789
```

Use the first two rows for small caps, four for mixed case, or all five for digits.
Select one image and press **Scan alphabet**. This uses the order on the sheet.
Check the labelled preview before saving. Joined letters or extra marks can shift
the labels. For other sequences enter the exact letters and digits in reading order.
Repeated letters provide variations. Freehand mode remains available for prose.

Choose **Save & use this font**, open **Text**, and type or paste your work.
Documents, settings and diagrams autosave in IndexedDB in this browser.
Use **Copy** before experimenting. Custom fonts are shared across documents.
Download .inkfont and PDF copies before clearing site storage or changing browsers.
