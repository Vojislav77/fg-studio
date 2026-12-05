# Fotogalerija Studio

A fast, zero-framework, client-side photo color-grading studio and portfolio export workshop built for **fotogalerija.xyz**.

**Live App:** [vojislav77.github.io/fotogalerija-studio](https://vojislav77.github.io/fotogalerija-studio/)

![Fotogalerija Studio](./screenshot.png)

All image decoding, 3D LUT grading, EXIF handling, and ZIP packaging happen locally in your browser—no backend, no cloud uploads, no tracking, and no external CDN requests.

---

## Features

- **10 Built-In Presets (9 Vintage Film Stocks + Original):**
  - *Vintage Film* — Classic warm amber film base, lifted shadows, soft highlights
  - *Vintage Slide* — Landscapes & nature (crisp contrast, deeper skies, rich pine greens)
  - *Vintage 800T* — Urban, dusk & night (cool cyan-teal shadows, warm tungsten highlights)
  - *Vintage Sunfade* — Golden hour, architecture & travel (creamy warm highlights, faded pastels)
  - *Vintage Mono* — Classic B&W film (S-curve contrast, silver-gelatin matte lift, coarse grain)
  - *Vintage Forest* — Woodland & overcast (cool emerald-moss greens, misty shadows)
  - *Vintage Coastal* — Sea, sky & summer (bright airy blues/aquas, warm sand tones)
  - *Vintage Autumn* — Foliage, stone & dusk (rich copper/rust tones, deep shadows)
  - *Vintage Sepia* — Archival darkroom print (warm selenium/sepia monochrome)
  - *Original* — Neutral starting values
- **RapidRAW `.rrpreset` Import & Export:** Drag-and-drop or import single `.rrpreset` files and packs (supports tone, WB, saturation/vibrance, 8-channel HSL, 3-way color grading, curves, grain, and vignette), or save your own custom grades as `.rrpreset` JSON.
- **GPU-Accelerated Preview:** 33³ 3D LUT rendered via WebGL2 `sampler3D` with filmic multiplicative vignette and luminance-tapered grain, plus an automatic Canvas 2D fallback.
- **Precision Inspection Tools:** Interactive Before/After split slider, hold `Space` for original, toggleable RGB/Luma histogram, 100% zoom & drag-to-pan, HiDPI preview scaling, and fullscreen mode.
- **Batch Queue & Undo/Redo:** Drag-and-drop or button reordering, `Ctrl+Z` / `Ctrl+Shift+Z` undo/redo history, `Apply to all photos` for grades, `Apply place & category to all` for metadata, double-click any slider to reset, and tab-close protection.
- **Portfolio-Ready Export:**
  - Sequential Web Worker export to ZIP (`images/thumbs/`, `images/full/`, and `galleryData-snippet.js`) or direct single-photo JPEG export.
  - Configurable starting index (`img1`, `01-`, etc.) for appending to existing galleries.
  - Cyrillic/Serbian-aware filename slugification and bilingual (`title` / `titleSr`) metadata fields.
  - Camera EXIF preserved on full-size JPEGs (GPS stripped, orientation normalized to `1`); metadata stripped on preview thumbnails.
- **Two Deployment Modes:** Static web app (`dist/`) for hosting on GitHub Pages, plus a single-file offline bundle (`portable/index.html`) with a strict SHA-256 CSP.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Space` (hold) | View original ungraded photo |
| `H` | Toggle RGB/Luma histogram |
| `Z` | Toggle 100% zoom / Fit |
| `[` / `]` or `↑` / `↓` | Previous / next photo in queue |
| `Ctrl+Z` / `Cmd+Z` | Undo |
| `Ctrl+Shift+Z` / `Ctrl+Y` | Redo |
| Double-click slider | Reset that individual adjustment to preset baseline |

---

## Export Profiles

| Profile | Longest Edge | Format | Output Path | Notes |
| --- | --- | --- | --- | --- |
| **Main preview** (`thumbUrl`) | 1,200 px (800–1,200) | WebP or JPEG (Q80) | `images/thumbs/01-photo.webp` | sRGB, metadata stripped |
| **Full size** (`url`) | 2,400 px (1,600–2,400) | JPEG (Q85) | `images/full/01-photo.jpg` | sRGB, camera EXIF kept, GPS stripped |

Images keep their aspect ratio, auto-orient, and are never upscaled if smaller than the chosen cap.

---

## Local Development

Requires **Node.js 22.12+** (or current LTS).

```sh
npm install
npm run dev
```

### Build Commands

```sh
# Build both the static site (dist/) and the offline single-file app (portable/index.html)
npm run build

# Rebuild only the single-file portable version
npm run build:portable

# Preview the production dist/ build locally
npm run preview
```

> **Windows PowerShell note:** If script execution is restricted, use `npm.cmd install`, `npm.cmd run dev`, and `npm.cmd run build`.

---

## Tech Stack

- **Vanilla ES Modules + CSS** (zero UI framework dependencies)
- **WebGL2 / Canvas 2D** for real-time 3D LUT grading
- **Vite 8** for dev server and bundling
- **JSZip** for client-side ZIP generation
- **piexifjs** for reading and reinjecting sanitized camera EXIF

---

## License

This project is licensed under the [MIT License](./LICENSE).
