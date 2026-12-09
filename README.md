<div align="center">

<img src="docs/banner.png" alt="Inkhand — realistic handwriting generator" width="100%">

# ✒️ Inkhand

**Turn typed text into realistic handwritten pages — entirely in your browser.**

18 handwriting fonts · 5 pen types · 7 paper styles · scan & phone-photo looks · build a font from your own handwriting · PNG / PDF export

[![Live demo](https://img.shields.io/badge/▶_Live_demo-open_app-6d5dfc?style=for-the-badge)](https://clankclankclankclank.github.io/inkhand/)
[![GitHub Pages](https://img.shields.io/badge/Hosted_on-GitHub_Pages-222?style=for-the-badge&logo=github)](https://clankclankclankclank.github.io/inkhand/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c1c3?style=for-the-badge)](LICENSE)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Canvas API](https://img.shields.io/badge/Canvas_2D-ff6f61?style=flat-square)
![Transformers.js](https://img.shields.io/badge/Transformers.js-FFD21E?style=flat-square&logo=huggingface&logoColor=black)
![PDF.js](https://img.shields.io/badge/PDF.js-b30b00?style=flat-square&logo=mozilla&logoColor=white)
![IndexedDB](https://img.shields.io/badge/IndexedDB-local--first-5b4cf0?style=flat-square)
![No build](https://img.shields.io/badge/build_step-none-2ea44f?style=flat-square)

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
- Per-letter shape variation, baseline wobble, letter rotation and size jitter, uneven word gaps, line drift and tilt.
- **Hand fatigue** (gets messier down the page), crossed-out words and caret insertions (`^`).

### Pens & ink
Ballpoint, gel, fountain pen (with ink pooling), HB pencil and felt-tip — with adjustable colour, stroke thickness, pressure variation, ink show-through and smudging.

### Paper
College, narrow and wide ruled, yellow legal pad, graph, dot grid and plain; margins, punch holes, page numbers, header fields (name, subject, date, title), paper tones, fold creases, wrinkles, stains and worn edges.

### Capture look
Clean **scan** or skewed **phone photo** mode with perspective, shadows, lighting, glare, sensor noise, dust and JPEG artefacts.

### Export
One-click **PNG** (single page or all pages) and a **multi-page A4 PDF** written by a tiny dependency-free PDF writer.

### UI
Preset styles (Neat, Everyday, Rushed, Classroom, Phone photo, Pencil notes), live preview, zoom, light/dark theme, settings persisted locally.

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

## ⚖️ Responsible use

Inkhand is meant for notes, letters, journals, greeting cards, design mock-ups, game props, teaching material and accessibility experiments. Please don't use it to pass generated pages off as your own work where handwritten authorship is required, such as graded coursework or legal documents.

## 📜 Licenses & credits

- Code: [MIT](LICENSE)
- Handwriting fonts: SIL Open Font License (via Google Fonts)
- PDF.js: Apache-2.0 (`vendor/PDFJS-LICENSE.txt`)
- Transformers.js (Apache-2.0) and `trocr-small-handwritten` (MIT)

Started from a private prototype and rebuilt as Inkhand. If this is useful, a ⭐ helps others find it.
