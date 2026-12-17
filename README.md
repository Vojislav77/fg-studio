# FG Studio

A fast, zero-framework, client-side photo color-grading studio and portfolio export workshop built for **fotogalerija.xyz**.

**Live App:** [vojislav77.github.io/fg-studio](https://vojislav77.github.io/fg-studio/)

![FG Studio](./screenshot.png)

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
- **Non-Destructive Crop & Rotate:** Interactive 8-handle crop overlay with rule-of-thirds grid, aspect-ratio presets (`Free`, `Original`, `1:1`, `4:3`, `3:2`, `16:9`, `4:5`, `9:16`), 90° rotate left/right, horizontal/vertical flip, `-45°` to `+45°` fine straighten slider, and direct mouse drag-to-rotate (`R` or drag outside the crop frame) with live degree readout and alignment grid. Transforms are per-photo, undoable, and applied at full native resolution on export.
- **Session Save & Resume:** Automatic local session restore (IndexedDB) plus manual `.fgstudio` project file Save (`Ctrl+S`) / Open (`Ctrl+O` or drag-and-drop) so you can pause editing and resume later.
- **Precision Inspection Tools:** Interactive Before/After split slider, hold `Space` for original, toggleable RGB/Luma histogram, 100% zoom & drag-to-pan, HiDPI preview scaling, and fullscreen mode.
- **Batch Queue & Undo/Redo:** Drag-and-drop or button reordering, `Ctrl+Z` / `Ctrl+Shift+Z` undo/redo history, `Apply to all photos` for grades, quick `Copy data` / `Paste data` and `Apply place & category to all` for gallery metadata, double-click any slider to reset, and tab-close protection.
- **Portfolio-Ready Export:**
  - Sequential Web Worker export to ZIP (`images/thumbs/`, `images/full/`, and `galleryData-snippet.js`) or direct single-photo JPEG export.
  - Configurable starting index (`img1`, `01-`, etc.) for appending to existing galleries.
  - Cyrillic/Serbian-aware filename slugification and bilingual (`title` / `titleSr`) metadata fields.
  - Camera EXIF preserved on full-size JPEGs (GPS stripped, orientation normalized to `1`); metadata stripped on preview thumbnails.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Space` (hold) | View original ungraded photo |
| `C` | Toggle Crop & Rotate mode |
| `R` | Toggle Free rotate drag mode (inside Crop mode) |
| `Enter` / `Esc` | Apply and exit Crop & Rotate mode |
| `Ctrl+S` / `Cmd+S` | Save current editing session as `.fgstudio` project |
| `Ctrl+O` / `Cmd+O` | Open a saved `.fgstudio` project |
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

## Tech Stack

- **Vanilla ES Modules + CSS** (zero UI framework dependencies)
- **WebGL2 / Canvas 2D** for real-time 3D LUT grading
- **Vite 8** for dev server and bundling
- **JSZip** for client-side ZIP generation
- **piexifjs** for reading and reinjecting sanitized camera EXIF

---

## License

This project is licensed under the [MIT License](./LICENSE).
