import './style.css'
import sampleURL from './assets/dolomites.jpg'
import studioMark from './assets/studio-mark.png?inline'
import ExportWorker from './export-worker.js?worker&inline'
import { icon } from './icons.js'
import { builtInPresets, controls, clamp, exportPreset, isModified, neutral, parsePresets, settingsFor, vintage } from './preset.js'
import { canvas, cloneTransform, createRenderer, defaultTransform, drawSized, drawTransformed, fit, isDefaultTransform, photoSize, rotatedSize, transformedSize } from './grade.js'
import { displayExif, preparePhoto } from './exif.js'
import { categories, defaults, manifest, photoTitle, slug, snippet } from './gallery.js'
import { clearLocalSession, createProjectArchive, loadLocalSession, readProjectArchive, saveLocalSession } from './session.js'

const $ = id => document.getElementById(id)
const app = $('app')
const fields = [
  ['title', 'Title · English'], ['titleSr', 'Title · Serbian'], ['alt', 'Alt text'], ['place', 'Place'],
  ['category', 'Category'], ['time', 'Date & time'], ['camera', 'Camera'], ['lens', 'Lens'],
  ['iso', 'ISO'], ['aperture', 'Aperture'], ['shutter', 'Shutter speed'],
]
const sliders = controls.map(([key, label, min, max, step]) => `
  <div class="adjustment">
    <div><label for="grade-${key}" title="Double-click to reset">${label}</label><output id="value-${key}" for="grade-${key}"></output></div>
    <input type="range" id="grade-${key}" data-grade="${key}" min="${min}" max="${max}" step="${step}" title="Double-click to reset">
  </div>`).join('')
const galleryFields = fields.map(([key, label]) => `<label class="field" for="field-${key}">${label}
  ${key === 'category' ? `<select id="field-${key}" data-field="${key}">${categories.map(c => `<option value="${c}">${c[0].toUpperCase() + c.slice(1)}</option>`).join('')}</select>`
    : key === 'alt' ? `<textarea id="field-${key}" data-field="${key}" rows="2"></textarea>`
    : `<input id="field-${key}" data-field="${key}" type="text">`}
  </label>`).join('')
const svgButton = (id, name, label) => `<button id="${id}" class="icon-button" title="${label}" aria-label="${label}" type="button">${icon(name)}</button>`

app.innerHTML = `
  <header class="site-header">
    <div class="header-inner">
      <div class="identity"><span class="brand-icon"><img src="${studioMark}" width="40" height="40" alt=""></span>
        <div><strong>FG <span>Studio</span></strong><small>fotogalerija.xyz</small></div>
      </div>
      <div class="header-actions">
        <span class="local">${icon('lock', 14)} Local processing</span>
        <div class="project-actions">
          <button id="open-project" class="button outline" type="button" title="Open saved project (.fgstudio) (Ctrl+O)">${icon('folderOpen', 16)} <span>Open</span></button>
          <button id="save-project" class="button outline" type="button" title="Save current edits as project (.fgstudio) (Ctrl+S)">${icon('save', 16)} <span>Save</span></button>
        </div>
        <div class="history-actions">
          ${svgButton('undo', 'undo', 'Undo (Ctrl+Z)')}
          ${svgButton('redo', 'redo', 'Redo (Ctrl+Shift+Z)')}
        </div>
        ${svgButton('theme', 'moon', 'Switch to dark theme')}
        <button id="top-export" class="button primary" type="button" aria-label="Export ZIP">${icon('download', 17)} <span>Export ZIP</span></button>
      </div>
    </div>
  </header>
  <main class="page">
    <header class="intro">
      <div><h1>Photo workshop<span>.</span></h1>
      <p>Color-grade and prepare your photos for the portfolio.</p></div>
      <button id="top-add" class="button outline" type="button">${icon('plus', 18)} Add photos</button>
    </header>
    <div class="workspace" id="workspace">
      <aside class="left" aria-labelledby="queue-title">
        <div class="queue-panel">
          <div class="panel-heading"><h2 id="queue-title">Photo queue</h2><span id="count" class="count">0</span></div>
          <button id="drop" class="drop-card" type="button">
            <span class="drop-icon">${icon('upload', 18)}</span>
            <strong>Drop photos here</strong>
            <span>or click to browse</span>
            <small>JPEG, PNG, WebP</small>
          </button>
          <input id="file-picker" class="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" tabindex="-1">
          <input id="preset-picker" class="sr-only" type="file" multiple accept=".rrpreset,application/json" tabindex="-1">
          <input id="project-picker" class="sr-only" type="file" accept=".fgstudio,application/zip" tabindex="-1">
          <div id="queue" class="queue"><p class="queue-empty">Your photos will appear here.</p></div>
        </div>
        <div class="exif">
          <div class="panel-heading"><h2>${icon('camera', 17)} Photo info</h2><span class="micro">EXIF</span></div>
          <dl id="exif"></dl>
        </div>
      </aside>

      <section class="viewer" id="viewer" aria-label="Photo preview">
        <div class="viewer-toolbar">
          <span class="viewer-label">${icon('image', 16)} Preview</span>
          <div class="viewer-actions">
            <button id="crop-toggle" class="viewer-button" type="button" aria-pressed="false" title="Crop &amp; rotate (C)">${icon('crop', 16)} <span>Crop</span></button>
            <button id="histogram-toggle" class="viewer-button" type="button" aria-pressed="false" title="Toggle histogram (H)">${icon('histogram', 16)} <span>Histogram</span></button>
            <button id="zoom" class="viewer-button" type="button" aria-pressed="false" title="Toggle 100% zoom (Z)">${icon('zoomIn', 16)} <span>100%</span></button>
            <button id="compare" class="viewer-button" type="button" aria-pressed="true">${icon('split', 17)} <span>Compare</span></button>
            <span class="viewer-divider"></span>
            ${svgButton('fullscreen', 'expand', 'Toggle fullscreen preview')}
          </div>
        </div>
        <div class="crop-bar" id="crop-bar" hidden>
          <div class="crop-group">
            <button id="rotate-left" class="viewer-button crop-icon-btn" type="button" title="Rotate 90° counter-clockwise" aria-label="Rotate 90 degrees left">${icon('rotateLeft', 15)}</button>
            <button id="rotate-right" class="viewer-button crop-icon-btn" type="button" title="Rotate 90° clockwise" aria-label="Rotate 90 degrees right">${icon('rotateRight', 15)}</button>
            <button id="flip-h" class="viewer-button crop-icon-btn" type="button" aria-pressed="false" title="Flip horizontal" aria-label="Flip horizontal">${icon('flipH', 15)}</button>
            <button id="flip-v" class="viewer-button crop-icon-btn" type="button" aria-pressed="false" title="Flip vertical" aria-label="Flip vertical">${icon('flipV', 15)}</button>
          </div>
          <label class="crop-straighten" for="straighten" title="Drag slider or drag image with mouse · Double-click to reset">
            <span>Straighten</span>
            <input type="range" id="straighten" min="-45" max="45" step="0.1" value="0">
            <output id="value-straighten" for="straighten">0.0°</output>
          </label>
          <button id="rotate-drag" class="viewer-button" type="button" aria-pressed="false" title="Grab &amp; drag photo to rotate (R) · Hold Shift for 1° steps">${icon('freeRotate', 15)} <span>Free rotate</span></button>
          <div class="crop-group">
            <select id="crop-aspect" class="crop-aspect" aria-label="Crop aspect ratio">
              <option value="free">Free</option>
              <option value="original">Original</option>
              <option value="1:1">1:1</option>
              <option value="4:3">4:3</option>
              <option value="3:2">3:2</option>
              <option value="16:9">16:9</option>
              <option value="4:5">4:5</option>
              <option value="9:16">9:16</option>
            </select>
            <button id="crop-reset" class="viewer-button" type="button" title="Reset crop and rotation">${icon('reset', 14)} <span>Reset</span></button>
            <button id="crop-done" class="viewer-button crop-done" type="button" title="Apply crop (Enter)">${icon('check', 15)} <span>Done</span></button>
          </div>
        </div>
        <div class="stage" id="stage">
          <div class="placeholder" id="placeholder">${icon('image', 32)}<strong>Open a photo to begin</strong><span>Drag it into the workspace or use Add photos.</span></div>
          <div class="picture" id="picture" hidden>
            <canvas id="after" aria-label="Graded photo" role="img"></canvas>
            <canvas id="before" aria-label="Original photo" role="img"></canvas>
            <span class="compare-tag tag-before">Before</span><span class="compare-tag tag-after">After</span>
            <span class="slide-divider" aria-hidden="true"><span>${icon('arrows', 21)}</span></span>
            <input type="range" class="split" id="split" min="0" max="100" value="50" aria-label="Before and after split">
            <div class="crop-overlay" id="crop-overlay" hidden>
              <div class="crop-box" id="crop-box">
                <span class="crop-grid" aria-hidden="true"></span>
                <span class="crop-handle nw" data-handle="nw"></span>
                <span class="crop-handle n" data-handle="n"></span>
                <span class="crop-handle ne" data-handle="ne"></span>
                <span class="crop-handle e" data-handle="e"></span>
                <span class="crop-handle se" data-handle="se"></span>
                <span class="crop-handle s" data-handle="s"></span>
                <span class="crop-handle sw" data-handle="sw"></span>
                <span class="crop-handle w" data-handle="w"></span>
              </div>
              <span class="rotate-badge" id="rotate-badge" aria-hidden="true" hidden>0.0°</span>
            </div>
          </div>
          <div class="histogram-box" id="histogram-box" hidden><canvas id="histogram" width="256" height="84" aria-label="Color histogram"></canvas></div>
        </div>
        <div class="viewer-footer">
          <span id="image-status">No photo selected</span>
          <span class="space-hint"><kbd>Space</kbd> Hold for original</span>
        </div>
      </section>

      <aside class="right" aria-label="Editor">
        <div class="tabs" role="tablist" aria-label="Editor panels">
          <button role="tab" id="tab-adjust" aria-controls="panel-adjust" aria-selected="true" type="button">Adjust</button>
          <button role="tab" id="tab-gallery" aria-controls="panel-gallery" aria-selected="false" tabindex="-1" type="button">Gallery data</button>
          <button role="tab" id="tab-export" aria-controls="panel-export" aria-selected="false" tabindex="-1" type="button">Export</button>
        </div>
        <section class="panel right-scroll" role="tabpanel" id="panel-adjust" aria-labelledby="tab-adjust">
          <div class="preset-area">
            <div class="section-heading">
              <h2>Preset</h2>
              <div class="heading-actions">
                <button id="save-preset" class="button text-button" type="button" title="Save current adjustments as .rrpreset">${icon('save', 14)} Save</button>
                <button id="delete-preset" class="button text-button danger" type="button" title="Remove imported preset" hidden>${icon('trash', 14)} Remove</button>
                <button id="import" class="button text-button" type="button">${icon('upload', 14)} Import</button>
              </div>
            </div>
            <div class="preset-card">
              <span class="film-icon">${icon('film', 22)}</span>
              <label class="preset-select"><span class="sr-only">Color preset</span><select id="presets"></select><small id="preset-label">Built-in preset</small></label>
              ${icon('chevron', 15)}
            </div>
            <p id="preset-note" class="help" hidden></p>
            <div class="adjustment strength">
              <div><label for="strength" title="Double-click to reset">Preset strength</label><output id="value-strength" for="strength">100%</output></div>
              <input type="range" id="strength" min="0" max="100" value="100" title="Double-click to reset">
            </div>
          </div>
          <div class="adjustment-area">
            <div class="section-heading"><h2>${icon('sliders', 16)} Adjustments</h2><button id="reset" class="button text-button" type="button">${icon('reset', 14)} Reset</button></div>
            <fieldset id="grade-sliders">${sliders}</fieldset>
          </div>
          <div class="adjust-footer"><button id="apply-all" class="button outline" type="button">${icon('stack', 16)} Apply to all photos</button></div>
        </section>
        <section class="panel right-scroll" role="tabpanel" id="panel-gallery" aria-labelledby="tab-gallery" hidden>
          <div class="form-panel">
            <h2>Gallery entry</h2>
            <p class="help">Edit the selected photo’s portfolio details.</p>
            <div class="meta-copy-row">
              <button id="copy-meta" class="button outline" type="button" title="Copy this photo’s gallery data">${icon('copy', 15)} Copy data</button>
              <button id="paste-meta" class="button outline" type="button" disabled title="Paste copied gallery data into this photo">${icon('paste', 15)} Paste data</button>
            </div>
            <fieldset id="gallery-fields">${galleryFields}</fieldset>
            <button id="apply-meta-all" class="button outline wide" type="button">${icon('stack', 16)} Apply place &amp; category to all</button>
            <button id="gallery-copy" class="button outline wide" type="button">${icon('copy', 16)} Copy galleryData snippet</button>
          </div>
        </section>
        <section class="panel right-scroll" role="tabpanel" id="panel-export" aria-labelledby="tab-export" hidden>
          <div class="form-panel export-panel">
            <h2>Export profiles</h2>
            <div class="profile">
              <div class="section-heading"><h3>Main preview</h3><code>thumbUrl</code></div>
              <label class="field">Longest edge (px)<input id="thumb-edge" type="number" min="800" max="1200" step="1" value="1200"></label>
              <label class="field">Format<select id="thumb-format"><option value="webp">WebP</option><option value="jpeg">JPEG</option></select></label>
              <p class="help">Quality 80 · sRGB · Metadata stripped</p>
            </div>
            <div class="profile">
              <div class="section-heading"><h3>Full size</h3><code>url</code></div>
              <label class="field">Longest edge (px)<input id="full-edge" type="number" min="1600" max="2400" step="1" value="2400"></label>
              <p class="help">JPEG · Quality 85 · sRGB · Camera EXIF</p>
            </div>
            <div class="profile">
              <div class="section-heading"><h3>Sequence</h3><code>galleryData</code></div>
              <label class="field">Start numbering at<input id="start-index" type="number" min="1" max="9999" step="1" value="1"></label>
            </div>
            <p class="help" id="output-sizes"></p>
            <button id="export" class="button primary wide" type="button">${icon('download', 17)} Download ZIP</button>
            <button id="export-single" class="button outline wide" type="button">${icon('download', 16)} Export current photo</button>
            <button id="copy" class="button outline wide" type="button">${icon('copy', 16)} Copy galleryData snippet</button>
          </div>
        </section>
      </aside>
    </div>
    <footer class="page-footer">
      <span>${icon('lock', 13)} Your photos stay on this device.<span id="session-status" class="session-status" hidden></span></span><span id="engine"></span>
    </footer>
  </main>
  <div id="drop-overlay" class="drop-overlay" hidden><div>${icon('upload', 34)}<strong>Drop to open</strong><span>Photos, projects (.fgstudio) or RapidRAW presets</span></div></div>
  <div id="toast" class="toast" role="status" hidden></div>
  <div id="progress-card" class="progress-card" hidden>
    <div><strong>Exporting photos</strong><button id="cancel" class="button text-button" type="button">Cancel</button></div>
    <progress id="progress" aria-label="ZIP export progress" max="100" value="0"></progress>
    <span id="progress-message" role="status"></span>
  </div>
  <dialog id="snippet-dialog">
    <form method="dialog"><button class="icon-button close" aria-label="Close snippet">${icon('x')}</button></form>
    <h2>Gallery snippet</h2><p>Select and copy these entries into your galleryData object.</p>
    <textarea readonly id="snippet-content" aria-label="Gallery snippet"></textarea>
  </dialog>`

const renderer = createRenderer()
$('engine').textContent = renderer.mode + ' preview'
const photoQueue = []
const presets = [...builtInPresets]
let defaultPreset = vintage
let activePhoto
let compare = true
let compareBeforeCrop = true
let cropping = false
let rotateMode = false
let original = false
let showHistogram = false
let zoomed = false
let panX = 0
let panY = 0
let draggedIndex = -1
let worker
let importChain = Promise.resolve()
let pendingImports = 0
let previewChain = Promise.resolve()
let pendingPreview = 0
let frame
let transformFrame
let dragDepth = 0
let toastTimer
let sessionSaveTimer
let savingProject = false
let restoringSession = false
let autosaveSupported = false
let hasUnsavedProject = false
let copiedGalleryData = null
const undoStack = []
const redoStack = []
let sliderCaptured = false
const stage = $('stage')
const picture = $('picture')
const before = $('before')
const after = $('after')
const sourceCanvas = canvas()
const thumbCanvas = canvas()
const histCanvas = canvas()
const previewEdge = () => Math.min(2048, Math.round(1400 * Math.min(window.devicePixelRatio || 1, 1.5)))

function snapshot() {
  return {
    queue: photoQueue.map(photo => ({
      photo,
      settings: { preset: photo.settings.preset, strength: photo.settings.strength, adjustments: { ...photo.settings.adjustments } },
      transform: cloneTransform(photo.transform),
      data: { ...photo.data },
    })),
    activePhoto,
  }
}

function syncHistory() {
  $('undo').disabled = !undoStack.length
  $('redo').disabled = !redoStack.length
}

function pushUndo() {
  undoStack.push(snapshot())
  if (undoStack.length > 40) undoStack.shift()
  redoStack.length = 0
  syncHistory()
  scheduleSessionSave()
}

function restoreSnapshot(snap) {
  const prevActive = activePhoto
  photoQueue.length = 0
  for (const item of snap.queue) {
    item.photo.settings = { preset: item.settings.preset, strength: item.settings.strength, adjustments: { ...item.settings.adjustments } }
    item.photo.transform = cloneTransform(item.transform)
    item.photo.data = { ...item.data }
    photoQueue.push(item.photo)
  }
  const nextActive = snap.activePhoto && photoQueue.includes(snap.activePhoto) ? snap.activePhoto : photoQueue[0]
  if (nextActive !== prevActive) selectPhoto(nextActive)
  else {
    applyPreviewTransform()
    syncCropControls()
    syncCropBox()
    refreshThumbnail(activePhoto)
    drawQueue()
    syncPanels()
  }
  syncHistory()
  scheduleSessionSave()
}

function undo() {
  if (!undoStack.length) return
  redoStack.push(snapshot())
  restoreSnapshot(undoStack.pop())
  notify('Undone.')
}

function redo() {
  if (!redoStack.length) return
  undoStack.push(snapshot())
  restoreSnapshot(redoStack.pop())
  notify('Redone.')
}

function notify(message) {
  $('toast').textContent = message
  $('toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { $('toast').hidden = true }, 4600)
}

function values() {
  const profile = {}
  for (const [id, key, min, max] of [
    ['thumb-edge', 'thumbEdge', 800, 1200],
    ['full-edge', 'fullEdge', 1600, 2400],
    ['start-index', 'startIndex', 1, 9999],
  ]) {
    const input = $(id)
    profile[key] = clamp(Math.round(Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : defaults[key]), min, max)
    input.value = profile[key]
  }
  profile.thumbFormat = $('thumb-format').value
  return profile
}

function paintRange(input) {
  input.style.setProperty('--level', (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100 + '%')
}

function syncPresetLabel() {
  const current = activePhoto?.settings ?? settingsFor(defaultPreset)
  const { preset } = current
  const baseLabel = preset.subtitle ?? 'Imported RapidRAW preset'
  $('preset-label').textContent = activePhoto && isModified(current) ? `${baseLabel} · Edited` : baseLabel
}

function syncControls() {
  const current = activePhoto?.settings ?? settingsFor(defaultPreset)
  const { preset, adjustments, strength } = current
  $('presets').replaceChildren(...presets.map((p, i) => new Option(p.name, i)))
  $('presets').value = Math.max(0, presets.indexOf(preset))
  syncPresetLabel()
  $('delete-preset').hidden = !!preset.builtIn
  $('save-preset').disabled = !activePhoto
  $('preset-note').hidden = !preset.omitted?.length
  $('preset-note').textContent = preset.omitted?.length ? 'Skipped: ' + preset.omitted.join(', ') + '.' : ''
  $('strength').value = strength
  $('value-strength').value = strength + '%'
  paintRange($('strength'))
  for (const [key] of controls) {
    const input = $('grade-' + key)
    const value = adjustments[key] ?? 0
    input.value = value
    showAdjustment(input, key)
  }
}

function showAdjustment(input, key) {
  const value = input.valueAsNumber
  $('value-' + key).value = (value > 0 && key !== 'grain' ? '+' : '') + (key === 'exposure' ? value.toFixed(1) + ' EV' : value)
  paintRange(input)
}

function syncProfile() {
  const { thumbEdge, fullEdge, startIndex } = values()
  const idx = activePhoto ? photoQueue.indexOf(activePhoto) : -1
  const key = idx >= 0 ? `img${startIndex + idx} · ` : ''
  $('output-sizes').textContent = activePhoto
    ? `${key}Preview ${targetDims(activePhoto, thumbEdge)} · Full ${targetDims(activePhoto, fullEdge)}` : ''
}

function targetDims(photo, edge) {
  const [w, h] = transformedSize(photo.width, photo.height, photo.transform)
  return fit(w, h, edge).join(' × ')
}

function syncPanels() {
  const item = activePhoto
  const dims = item ? transformedSize(item.width, item.height, item.transform) : null
  $('count').textContent = photoQueue.length
  $('gallery-fields').disabled = !item
  $('grade-sliders').disabled = !item
  for (const id of ['reset', 'apply-all', 'apply-meta-all', 'copy-meta', 'crop-toggle', 'compare', 'zoom', 'histogram-toggle']) $(id).disabled = !item
  $('paste-meta').disabled = !item || !copiedGalleryData
  syncActions()
  syncHistory()
  $('strength').disabled = !item
  $('image-status').textContent = item
    ? `${item.file.name} · ${dims[0]} × ${dims[1]} px` : 'No photo selected'
  $('exif').replaceChildren(...[
    ['Camera', item?.meta.camera], ['Lens', item?.meta.lens], ['ISO', item?.meta.iso],
    ['Aperture', item?.meta.aperture], ['Shutter', item?.meta.shutter], ['Date taken', item?.meta.dateTaken],
    ['Dimensions', dims && `${dims[0]} × ${dims[1]} px`],
  ].flatMap(([label, value]) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd')
    dt.textContent = label
    dd.textContent = value || '—'
    dd.title = value || ''
    return [dt, dd]
  }))
  for (const [key] of fields) $('field-' + key).value = item?.data[key] ?? (key === 'category' ? categories[0] : '')
  syncControls()
  syncProfile()
}

function syncActions() {
  const ready = photoQueue.length > 0 && !pendingImports
  for (const id of ['copy', 'gallery-copy']) $(id).disabled = !ready
  for (const id of ['top-export', 'export']) $(id).disabled = !ready || !!worker
  $('export-single').disabled = !activePhoto || pendingImports > 0 || !!worker
  $('save-project').disabled = !ready || savingProject
  $('open-project').disabled = pendingImports > 0 || savingProject || restoringSession
  $('queue').setAttribute('aria-busy', pendingImports > 0 || restoringSession)
}

function setSessionStatus(text) {
  const el = $('session-status')
  if (!el) return
  el.textContent = text ? ` · ${text}` : ''
  el.hidden = !text
}

function getSessionState() {
  return { photoQueue, activePhoto, presets, defaultPreset, profile: values() }
}

function hasSessionWorthSaving() {
  return photoQueue.some(photo =>
    !photo.demo || isModified(photo.settings) || !isDefaultTransform(photo.transform)
    || photo.settings.preset !== vintage || photo.settings.strength !== 100
    || photo.data.title !== 'Dolomites at Dawn' || !!photo.data.titleSr || !!photo.data.alt || !!photo.data.place
  )
}

async function flushSessionSave() {
  clearTimeout(sessionSaveTimer)
  sessionSaveTimer = 0
  if (restoringSession || pendingImports > 0) return
  if (!photoQueue.length || !hasSessionWorthSaving()) {
    await clearLocalSession()
    setSessionStatus('')
    return
  }
  const ok = await saveLocalSession(getSessionState())
  if (ok) {
    autosaveSupported = true
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    setSessionStatus(`Auto-saved ${time}`)
  }
}

function scheduleSessionSave() {
  if (restoringSession) return
  hasUnsavedProject = true
  clearTimeout(sessionSaveTimer)
  sessionSaveTimer = setTimeout(() => { flushSessionSave() }, 900)
}

async function saveProjectToFile() {
  if (!photoQueue.length || pendingImports || savingProject) return
  savingProject = true
  syncActions()
  try {
    const { blob, filename } = await createProjectArchive(getSessionState())
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    hasUnsavedProject = false
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    setSessionStatus(`Saved ${time}`)
    notify(`Saved project ${filename} (${photoQueue.length} photo${photoQueue.length === 1 ? '' : 's'}).`)
  } catch (error) {
    notify(error.message || 'Could not save project.')
  } finally {
    savingProject = false
    syncActions()
  }
}

async function restoreSession(payload, sourceLabel = 'project') {
  if (!payload?.photos?.length) return false
  restoringSession = true
  clearTimeout(sessionSaveTimer)
  sessionSaveTimer = 0
  syncActions()
  try {
    if (cropping) setCropMode(false, false)
    if (zoomed) { zoomed = false; panX = panY = 0; syncZoom() }

    if (Array.isArray(payload.customPresets)) {
      for (const next of payload.customPresets) {
        if (!next?.name) continue
        const clean = {
          name: next.name,
          subtitle: next.subtitle,
          builtIn: false,
          adjustments: { ...(next.adjustments ?? {}) },
          omitted: Array.isArray(next.omitted) ? [...next.omitted] : [],
        }
        const dup = presets.findIndex(p => !p.builtIn && p.name.toLowerCase() === clean.name.toLowerCase())
        if (dup >= 0) presets[dup] = clean
        else presets.push(clean)
      }
    }

    const findPreset = name => presets.find(p => p.name === name) ?? vintage
    defaultPreset = findPreset(payload.defaultPresetName)

    if (payload.profile) {
      if (payload.profile.thumbEdge) $('thumb-edge').value = payload.profile.thumbEdge
      if (payload.profile.fullEdge) $('full-edge').value = payload.profile.fullEdge
      if (payload.profile.thumbFormat) $('thumb-format').value = payload.profile.thumbFormat
      if (payload.profile.startIndex) $('start-index').value = payload.profile.startIndex
    }

    for (const old of photoQueue) {
      if (old.thumbnail) URL.revokeObjectURL(old.thumbnail)
    }
    photoQueue.length = 0
    activePhoto = null
    undoStack.length = 0
    redoStack.length = 0

    for (const entry of payload.photos) {
      const { input, orientation, exif } = await preparePhoto(entry.file)
      const bitmap = await createImageBitmap(input, { imageOrientation: 'from-image' })
      const [width, height] = photoSize(bitmap, orientation)
      const transform = cloneTransform(entry.transform)
      try {
        drawTransformed(bitmap, thumbCanvas, 128, orientation, transform)
      } finally { bitmap.close() }
      const thumbnailBlob = typeof thumbCanvas.convertToBlob === 'function'
        ? await thumbCanvas.convertToBlob({ type: 'image/jpeg', quality: .76 })
        : await new Promise(resolve => thumbCanvas.toBlob(resolve, 'image/jpeg', .76))
      const meta = displayExif(exif)
      const matchedPreset = findPreset(entry.settings?.presetName)
      const baseSettings = settingsFor(matchedPreset)
      const settings = {
        preset: matchedPreset,
        strength: Number.isFinite(entry.settings?.strength) ? clamp(entry.settings.strength, 0, 100) : baseSettings.strength,
        adjustments: { ...baseSettings.adjustments, ...(entry.settings?.adjustments ?? {}) },
      }
      photoQueue.push({
        file: entry.file,
        input,
        orientation,
        width,
        height,
        exif,
        meta,
        demo: !!entry.demo,
        settings,
        transform,
        thumbnail: URL.createObjectURL(thumbnailBlob),
        data: {
          ...meta,
          title: entry.demo ? 'Dolomites at Dawn' : photoTitle(entry.file.name),
          titleSr: '',
          alt: '',
          place: '',
          category: 'landscapes',
          ...(entry.data ?? {}),
        },
      })
    }

    const idx = clamp(Number.isInteger(payload.activeIndex) ? payload.activeIndex : 0, 0, Math.max(0, photoQueue.length - 1))
    selectPhoto(photoQueue[idx])
    drawQueue()
    syncPanels()
    hasUnsavedProject = false
    if (sourceLabel === 'project') {
      notify(`Opened project (${photoQueue.length} photo${photoQueue.length === 1 ? '' : 's'}).`)
    } else {
      notify(`Restored your last session (${photoQueue.length} photo${photoQueue.length === 1 ? '' : 's'}).`)
    }
    return true
  } finally {
    restoringSession = false
    syncActions()
  }
}

function openProjectFile(file) {
  if (!file) return
  pendingImports++
  syncActions()
  importChain = importChain.then(async () => {
    const payload = await readProjectArchive(file)
    await restoreSession(payload, 'project')
    await flushSessionSave()
  }).catch(error => {
    notify(error.message || 'Could not open project file.')
  }).finally(() => {
    pendingImports--
    syncActions()
  })
}

function movePhoto(from, to) {
  if (from === to || from < 0 || to < 0 || from >= photoQueue.length || to >= photoQueue.length) return
  pushUndo()
  const [moved] = photoQueue.splice(from, 1)
  photoQueue.splice(to, 0, moved)
  drawQueue()
  syncProfile()
}

function drawQueue() {
  const queue = $('queue')
  if (!photoQueue.length) {
    const empty = document.createElement('p')
    empty.className = 'queue-empty'
    empty.textContent = 'Your photos will appear here.'
    queue.replaceChildren(empty)
    return
  }
  queue.replaceChildren(...photoQueue.map((photo, i) => {
    const row = document.createElement('div')
    row.className = 'queue-row'
    row.draggable = photoQueue.length > 1
    row.addEventListener('dragstart', event => {
      draggedIndex = i
      row.classList.add('dragging')
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', String(i))
    })
    row.addEventListener('dragend', () => {
      draggedIndex = -1
      row.classList.remove('dragging')
      queue.querySelectorAll('.drop-before, .drop-after').forEach(el => el.classList.remove('drop-before', 'drop-after'))
    })
    row.addEventListener('dragover', event => {
      if (draggedIndex < 0 || draggedIndex === i) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      const rect = row.getBoundingClientRect()
      const afterMid = event.clientY > rect.top + rect.height / 2
      row.classList.toggle('drop-before', !afterMid)
      row.classList.toggle('drop-after', afterMid)
    })
    row.addEventListener('dragleave', () => row.classList.remove('drop-before', 'drop-after'))
    row.addEventListener('drop', event => {
      if (draggedIndex < 0) return
      event.preventDefault()
      const rect = row.getBoundingClientRect()
      const afterMid = event.clientY > rect.top + rect.height / 2
      row.classList.remove('drop-before', 'drop-after')
      let target = afterMid ? i + 1 : i
      if (draggedIndex < target) target--
      movePhoto(draggedIndex, target)
      draggedIndex = -1
    })
    const select = document.createElement('button')
    select.type = 'button'
    select.className = 'queue-select'
    if (photo === activePhoto) select.setAttribute('aria-current', 'true')
    select.innerHTML = '<img alt=""><span class="queue-name"><strong></strong><small></small></span>'
    select.querySelector('img').src = photo.thumbnail
    select.querySelector('strong').textContent = photo.file.name
    const [pw, ph] = transformedSize(photo.width, photo.height, photo.transform)
    select.querySelector('small').textContent = photo.demo && isDefaultTransform(photo.transform) ? 'Sample photo' : `${pw} × ${ph} px`
    select.title = photo.file.name
    select.addEventListener('click', () => selectPhoto(photo))
    const actions = document.createElement('div')
    actions.className = 'queue-actions'
    if (photoQueue.length > 1) {
      const moveStack = document.createElement('span')
      moveStack.className = 'queue-move-stack'
      const up = document.createElement('button')
      up.type = 'button'
      up.className = 'queue-move'
      up.disabled = i === 0
      up.setAttribute('aria-label', 'Move up ' + photo.file.name)
      up.innerHTML = icon('up', 12)
      up.addEventListener('click', () => movePhoto(i, i - 1))
      const down = document.createElement('button')
      down.type = 'button'
      down.className = 'queue-move'
      down.disabled = i === photoQueue.length - 1
      down.setAttribute('aria-label', 'Move down ' + photo.file.name)
      down.innerHTML = icon('down', 12)
      down.addEventListener('click', () => movePhoto(i, i + 1))
      moveStack.append(up, down)
      actions.append(moveStack)
    }
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'queue-remove'
    remove.setAttribute('aria-label', 'Remove ' + photo.file.name)
    remove.innerHTML = icon('x', 15)
    remove.addEventListener('click', () => {
      pushUndo()
      photoQueue.splice(i, 1)
      if (photo === activePhoto) selectPhoto(photoQueue[Math.min(i, photoQueue.length - 1)])
      else { drawQueue(); syncPanels() }
    })
    actions.append(remove)
    row.append(select, actions)
    return row
  }))
}

function applyPreviewTransform() {
  if (!activePhoto || !sourceCanvas.width || !sourceCanvas.height) return
  const t = cropping
    ? { ...activePhoto.transform, crop: { x: 0, y: 0, w: 1, h: 1 } }
    : activePhoto.transform
  drawTransformed(sourceCanvas, before, previewEdge(), 1, t)
  renderer.invalidate()
  renderPhoto()
  resizePicture()
  if (cropping) syncCropBox()
}

function scheduleTransformRender() {
  scheduleSessionSave()
  if (transformFrame) return
  transformFrame = requestAnimationFrame(() => {
    transformFrame = 0
    if (!picture.hidden) applyPreviewTransform()
  })
}

async function refreshThumbnail(photo) {
  if (!photo || photo !== activePhoto || !sourceCanvas.width || !sourceCanvas.height) return
  try {
    drawTransformed(sourceCanvas, thumbCanvas, 128, 1, photo.transform)
    const blob = typeof thumbCanvas.convertToBlob === 'function'
      ? await thumbCanvas.convertToBlob({ type: 'image/jpeg', quality: .76 })
      : await new Promise(resolve => thumbCanvas.toBlob(resolve, 'image/jpeg', .76))
    if (!blob) return
    const nextUrl = URL.createObjectURL(blob)
    const oldUrl = photo.thumbnail
    photo.thumbnail = nextUrl
    const idx = photoQueue.indexOf(photo)
    const img = $('queue').children[idx]?.querySelector('img')
    if (img) img.src = nextUrl
    if (oldUrl) URL.revokeObjectURL(oldUrl)
  } catch { /* Non-critical thumbnail refresh failure. */ }
}

function selectPhoto(photo) {
  if (activePhoto === photo && photo) return
  if (cropping) setCropMode(false, false)
  activePhoto = photo
  if (zoomed) { zoomed = false; panX = panY = 0; syncZoom() }
  drawQueue()
  syncPanels()
  if (!restoringSession && photoQueue.length) scheduleSessionSave()
  const token = ++pendingPreview
  picture.hidden = true
  $('histogram-box').hidden = true
  $('placeholder').hidden = false
  $('placeholder').querySelector('strong').textContent = photo ? 'Loading photo…' : 'Open a photo to begin'
  if (!photo) {
    sourceCanvas.width = sourceCanvas.height = before.width = before.height = after.width = after.height = 1
    return
  }
  previewChain = previewChain.then(async () => {
    if (token !== pendingPreview) return
    const bitmap = await createImageBitmap(photo.input, { imageOrientation: 'from-image' })
    try {
      if (token !== pendingPreview) return
      drawSized(bitmap, sourceCanvas, previewEdge(), photo.orientation)
      applyPreviewTransform()
      picture.hidden = false
      $('placeholder').hidden = true
      $('histogram-box').hidden = !showHistogram
      resizePicture()
      drawHistogram()
    } finally {
      bitmap.close()
    }
  }).catch(error => {
    if (token === pendingPreview) {
      $('placeholder').querySelector('strong').textContent = 'Preview unavailable'
      notify(error.message)
    }
  })
}

function drawHistogram() {
  if (!showHistogram || !activePhoto || picture.hidden) return
  const src = original ? before : after
  if (!src.width || !src.height) return
  const [w, h] = fit(src.width, src.height, 160)
  histCanvas.width = w
  histCanvas.height = h
  const sctx = histCanvas.getContext('2d', { willReadFrequently: true })
  sctx.drawImage(src, 0, 0, w, h)
  const data = sctx.getImageData(0, 0, w, h).data
  const r = new Uint32Array(256), g = new Uint32Array(256), b = new Uint32Array(256), l = new Uint32Array(256)
  for (let i = 0; i < data.length; i += 4) {
    const rv = data[i], gv = data[i + 1], bv = data[i + 2]
    r[rv]++; g[gv]++; b[bv]++
    l[Math.round(0.2126 * rv + 0.7152 * gv + 0.0722 * bv)]++
  }
  let peak = 1
  for (let i = 2; i < 254; i++) peak = Math.max(peak, r[i], g[i], b[i], l[i])
  const out = $('histogram')
  const ctx = out.getContext('2d')
  const cw = out.width, ch = out.height
  ctx.clearRect(0, 0, cw, ch)
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 1
  for (const x of [cw * .25, cw * .5, cw * .75]) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke()
  }
  const drawChannel = (bins, color) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, ch)
    for (let i = 0; i < 256; i++) {
      const y = ch - Math.min(1, bins[i] / peak) * (ch - 4)
      ctx.lineTo(i, y)
    }
    ctx.lineTo(cw, ch)
    ctx.closePath()
    ctx.fill()
  }
  drawChannel(r, 'rgba(235, 95, 80, 0.42)')
  drawChannel(g, 'rgba(95, 200, 120, 0.42)')
  drawChannel(b, 'rgba(95, 155, 240, 0.42)')
  drawChannel(l, 'rgba(245, 242, 232, 0.52)')
}

function renderPhoto() {
  if (activePhoto) {
    renderer.render(before, after, activePhoto.settings)
    drawHistogram()
  }
}

function scheduleRender() {
  scheduleSessionSave()
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    if (!picture.hidden) renderPhoto()
  })
}

function applyPan() {
  if (!zoomed) {
    picture.style.removeProperty('--pan-x')
    picture.style.removeProperty('--pan-y')
    return
  }
  const rect = stage.getBoundingClientRect()
  const maxX = Math.max(0, (before.width - rect.width) / 2 + 24)
  const maxY = Math.max(0, (before.height - rect.height) / 2 + 24)
  panX = clamp(panX, -maxX, maxX)
  panY = clamp(panY, -maxY, maxY)
  picture.style.setProperty('--pan-x', panX + 'px')
  picture.style.setProperty('--pan-y', panY + 'px')
}

function syncZoom() {
  const btn = $('zoom')
  btn.setAttribute('aria-pressed', zoomed)
  btn.innerHTML = `${icon(zoomed ? 'zoomOut' : 'zoomIn', 16)} <span>${zoomed ? 'Fit' : '100%'}</span>`
  stage.classList.toggle('zoomed', zoomed)
  resizePicture()
}

function resizePicture() {
  if (picture.hidden) return
  if (zoomed) {
    picture.style.width = before.width + 'px'
    picture.style.height = before.height + 'px'
    applyPan()
    return
  }
  const available = stage.getBoundingClientRect()
  const style = getComputedStyle(stage)
  const width = available.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  const height = available.height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
  const scale = Math.min(width / before.width, height / before.height, 1.2)
  picture.style.width = Math.max(1, before.width * scale) + 'px'
  picture.style.height = Math.max(1, before.height * scale) + 'px'
  applyPan()
}

function syncCompare() {
  picture.style.setProperty('--split', $('split').value + '%')
  picture.classList.toggle('comparing', compare)
  picture.classList.toggle('original', original)
  $('compare').setAttribute('aria-pressed', compare)
  $('split').disabled = !compare || original
  drawHistogram()
}

function setPreset(preset, record = true) {
  if (record && activePhoto) pushUndo()
  defaultPreset = preset
  if (activePhoto) activePhoto.settings = settingsFor(preset)
  syncControls()
  scheduleRender()
}

function isPhoto(file) {
  return /^image\/(jpeg|png|webp)$/i.test(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name)
}

async function addFiles(files, demo) {
  let added = 0
  let imported = 0
  const failures = []
  let first
  for (const file of files) {
    try {
      if (/\.fgstudio$/i.test(file.name)) {
        const payload = await readProjectArchive(file)
        await restoreSession(payload, 'project')
        await flushSessionSave()
        return
      }
      if (/\.rrpreset$/i.test(file.name)) {
        const parsed = parsePresets(JSON.parse((await file.text()).replace(/^\uFEFF/, '')), file.name)
        for (const next of parsed) {
          const dup = presets.findIndex(p => !p.builtIn && p.name.toLowerCase() === next.name.toLowerCase())
          if (dup >= 0) presets[dup] = next
          else presets.push(next)
        }
        setPreset(parsed[0])
        imported += parsed.length
        continue
      }
      if (!isPhoto(file)) throw new Error('Choose a JPEG, PNG, WebP, .fgstudio or .rrpreset file.')
      if (demo && photoQueue.length) continue
      const { input, orientation, exif } = await preparePhoto(file)
      const bitmap = await createImageBitmap(input, { imageOrientation: 'from-image' })
      const [width, height] = photoSize(bitmap, orientation)
      try {
        drawSized(bitmap, thumbCanvas, 128, orientation)
      } finally { bitmap.close() }
      const thumbnail = typeof thumbCanvas.convertToBlob === 'function'
        ? await thumbCanvas.convertToBlob({ type: 'image/jpeg', quality: .76 })
        : await new Promise(resolve => thumbCanvas.toBlob(resolve, 'image/jpeg', .76))
      const meta = displayExif(exif)
      const photo = {
        file, input, orientation, width, height, exif, meta, demo, settings: settingsFor(defaultPreset),
        transform: defaultTransform(),
        thumbnail: URL.createObjectURL(thumbnail),
        data: { ...meta, title: demo ? 'Dolomites at Dawn' : photoTitle(file.name),
          titleSr: '', alt: '', place: '', category: 'landscapes' },
      }
      if (!added && !demo && photoQueue.length === 1 && photoQueue[0].demo) {
        URL.revokeObjectURL(photoQueue[0].thumbnail)
        photoQueue.length = 0
      }
      photoQueue.push(photo)
      first ??= photo
      added++
      if (!activePhoto || activePhoto.demo && !demo) selectPhoto(first)
      else { drawQueue(); $('count').textContent = photoQueue.length }
    } catch (error) {
      failures.push(`${file.name}: ${error.message}`)
    }
  }
  if (!demo && (added || imported)) scheduleSessionSave()
  if (!demo && (added || imported || failures.length)) {
    const result = [added && `Added ${added} photo${added === 1 ? '' : 's'}.`,
      imported && `Imported ${imported} preset${imported === 1 ? '' : 's'}.`,
      ...failures.slice(0, 2), failures.length > 2 && `+${failures.length - 2} more errors.`].filter(Boolean)
    notify(result.join(' '))
  }
}

function enqueue(files, demo = false) {
  if (!files.length) return
  pendingImports++
  syncActions()
  importChain = importChain.then(() => addFiles(files, demo)).catch(error => notify(error.message)).finally(() => {
    pendingImports--
    syncActions()
  })
}

function setTab(name) {
  for (const key of ['adjust', 'gallery', 'export']) {
    const selected = name === key
    $('tab-' + key).setAttribute('aria-selected', selected)
    $('tab-' + key).tabIndex = selected ? 0 : -1
    $('panel-' + key).hidden = !selected
  }
}

async function copySnippet() {
  if (!photoQueue.length || pendingImports) return
  const content = snippet(manifest(photoQueue, values()))
  try {
    await navigator.clipboard.writeText(content)
    notify('Gallery snippet copied.')
  } catch {
    $('snippet-content').value = content
    $('snippet-dialog').showModal()
    $('snippet-content').select()
  }
}

function exportZip(single = false) {
  const targetPhotos = single ? (activePhoto ? [activePhoto] : []) : photoQueue
  if (!targetPhotos.length || pendingImports || worker) return
  const profile = values()
  const entries = single
    ? [manifest(photoQueue, profile)[photoQueue.indexOf(activePhoto)]]
    : manifest(targetPhotos, profile)
  let exportWorker
  try {
    exportWorker = new ExportWorker()
  } catch (error) {
    notify(error.message)
    return
  }
  worker = exportWorker
  syncActions()
  $('progress-card').hidden = false
  $('progress').value = 0
  $('progress-message').textContent = single ? 'Exporting photo…' : 'Preparing photos…'
  const finish = () => {
    exportWorker.terminate()
    worker = null
    syncActions()
    $('progress-card').hidden = true
  }
  $('cancel').onclick = () => { finish(); notify('Export canceled.') }
  exportWorker.onmessage = ({ data }) => {
    if (data.error) { finish(); notify(data.error); return }
    if (data.blob) {
      const url = URL.createObjectURL(data.blob)
      const link = document.createElement('a')
      link.href = url
      link.download = data.filename || 'fg-studio-photos.zip'
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      finish()
      notify(single ? `Exported ${link.download}.` : `ZIP ready with ${entries.length} photo${entries.length === 1 ? '' : 's'}.`)
      return
    }
    $('progress').value = data.progress
    if ($('progress-message').textContent !== data.message) $('progress-message').textContent = data.message
  }
  exportWorker.onerror = event => { finish(); notify(event.message || 'Export worker could not start.') }
  exportWorker.postMessage({
    photos: targetPhotos.map(({ input, orientation, file, exif, settings, transform }) =>
      ({ input, orientation, name: file.name, exif, settings, transform })),
    entries, profile, snippet: single ? '' : snippet(entries), single,
  })
}

for (const id of ['top-add', 'drop']) $(id).onclick = () => $('file-picker').click()
$('import').onclick = () => $('preset-picker').click()
$('open-project').onclick = () => $('project-picker').click()
$('save-project').onclick = saveProjectToFile
$('project-picker').onchange = event => {
  const file = event.target.files?.[0]
  if (file) openProjectFile(file)
  event.target.value = ''
}
for (const id of ['file-picker', 'preset-picker']) $(id).onchange = event => {
  enqueue([...event.target.files])
  event.target.value = ''
}
for (const id of ['copy', 'gallery-copy']) $(id).onclick = copySnippet
for (const id of ['export', 'top-export']) $(id).onclick = () => exportZip(false)
$('export-single').onclick = () => exportZip(true)
$('undo').onclick = undo
$('redo').onclick = redo
for (const key of ['adjust', 'gallery', 'export']) $('tab-' + key).onclick = () => setTab(key)
document.querySelector('.tabs').addEventListener('keydown', event => {
  const keys = ['adjust', 'gallery', 'export']
  const at = keys.indexOf(event.target.id.replace('tab-', ''))
  if (at < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const index = event.key === 'Home' ? 0 : event.key === 'End' ? keys.length - 1
    : (at + (event.key === 'ArrowRight' ? 1 : -1) + keys.length) % keys.length
  setTab(keys[index])
  $('tab-' + keys[index]).focus()
})
$('presets').onchange = event => setPreset(presets[Number(event.target.value)])
$('save-preset').onclick = () => {
  if (!activePhoto) return
  const baseName = activePhoto.data.title.trim() || activePhoto.settings.preset.name || 'Custom'
  const name = isModified(activePhoto.settings) ? `${baseName} Grade` : activePhoto.settings.preset.name
  const blob = new Blob([exportPreset(name, activePhoto.settings.adjustments)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${slug(name) || 'custom-preset'}.rrpreset`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
  notify(`Saved ${link.download}.`)
}
$('delete-preset').onclick = () => {
  const current = activePhoto?.settings.preset ?? defaultPreset
  if (current.builtIn) return
  const index = presets.indexOf(current)
  if (index < 0) return
  presets.splice(index, 1)
  if (defaultPreset === current) defaultPreset = vintage
  for (const photo of photoQueue) {
    if (photo.settings.preset === current) photo.settings.preset = neutral
  }
  syncControls()
  scheduleSessionSave()
  notify(`Removed preset "${current.name}".`)
}
const captureSliderUndo = () => {
  if (activePhoto && !sliderCaptured) { pushUndo(); sliderCaptured = true }
}
const releaseSliderUndo = () => { sliderCaptured = false }
$('strength').addEventListener('pointerdown', captureSliderUndo)
$('strength').addEventListener('change', releaseSliderUndo)
$('strength').oninput = event => {
  if (!activePhoto) return
  captureSliderUndo()
  activePhoto.settings.strength = event.target.valueAsNumber
  $('value-strength').value = event.target.value + '%'
  paintRange(event.target)
  syncPresetLabel()
  scheduleRender()
}
document.querySelector('.strength').addEventListener('dblclick', () => {
  if (!activePhoto || activePhoto.settings.strength === 100) return
  pushUndo()
  activePhoto.settings.strength = 100
  syncControls()
  scheduleRender()
})
$('grade-sliders').addEventListener('pointerdown', ({ target }) => {
  if (target.dataset?.grade) captureSliderUndo()
})
$('grade-sliders').addEventListener('change', releaseSliderUndo)
$('grade-sliders').oninput = ({ target }) => {
  if (!activePhoto || !target.dataset.grade) return
  captureSliderUndo()
  const key = target.dataset.grade
  activePhoto.settings.adjustments = { ...activePhoto.settings.adjustments, [key]: target.valueAsNumber }
  showAdjustment(target, key)
  syncPresetLabel()
  scheduleRender()
}
$('grade-sliders').addEventListener('dblclick', ({ target }) => {
  if (!activePhoto) return
  const key = target.dataset?.grade || (target.tagName === 'LABEL' ? target.htmlFor.replace('grade-', '') : '')
  if (!key) return
  const baseline = activePhoto.settings.preset.adjustments[key] ?? 0
  if ((activePhoto.settings.adjustments[key] ?? 0) === baseline) return
  pushUndo()
  activePhoto.settings.adjustments = { ...activePhoto.settings.adjustments, [key]: baseline }
  syncControls()
  scheduleRender()
})
$('reset').onclick = () => {
  pushUndo()
  activePhoto.settings = settingsFor(activePhoto.settings.preset)
  syncControls()
  scheduleRender()
}
$('apply-all').onclick = () => {
  pushUndo()
  const { preset, strength, adjustments } = activePhoto.settings
  for (const photo of photoQueue) {
    if (photo !== activePhoto) photo.settings = { preset, strength, adjustments: { ...adjustments } }
  }
  notify(`Settings applied to ${photoQueue.length} photo${photoQueue.length === 1 ? '' : 's'}.`)
}
$('copy-meta').onclick = () => {
  if (!activePhoto) return
  copiedGalleryData = Object.fromEntries(fields.map(([key]) => [key, activePhoto.data[key] ?? '']))
  $('paste-meta').disabled = false
  notify('Gallery data copied.')
}
$('paste-meta').onclick = () => {
  if (!activePhoto || !copiedGalleryData) return
  pushUndo()
  for (const [key] of fields) {
    const val = copiedGalleryData[key]
    if (key === 'category' || (typeof val === 'string' && val.trim() !== '')) {
      activePhoto.data[key] = val
    }
  }
  syncPanels()
  drawQueue()
  scheduleSessionSave()
  notify('Gallery data pasted.')
}
$('apply-meta-all').onclick = () => {
  if (!activePhoto) return
  pushUndo()
  const { place, category } = activePhoto.data
  for (const photo of photoQueue) {
    if (photo !== activePhoto) {
      photo.data.place = place
      photo.data.category = category
    }
  }
  notify(`Place and category applied to ${photoQueue.length} photo${photoQueue.length === 1 ? '' : 's'}.`)
}
$('gallery-fields').oninput = ({ target }) => {
  if (activePhoto && target.dataset.field) {
    activePhoto.data[target.dataset.field] = target.value
    scheduleSessionSave()
  }
}
for (const id of ['thumb-edge', 'full-edge', 'thumb-format', 'start-index']) $(id).onchange = () => {
  syncProfile()
  scheduleSessionSave()
}
$('split').oninput = syncCompare
$('compare').onclick = () => {
  if (cropping) setCropMode(false)
  compare = !compare
  syncCompare()
}
$('histogram-toggle').onclick = () => {
  showHistogram = !showHistogram
  $('histogram-toggle').setAttribute('aria-pressed', showHistogram)
  $('histogram-box').hidden = !showHistogram || !activePhoto || picture.hidden
  drawHistogram()
}
$('zoom').onclick = () => {
  if (!activePhoto) return
  if (cropping) setCropMode(false)
  zoomed = !zoomed
  if (zoomed) {
    panX = panY = 0
    if (compare) { compare = false; syncCompare() }
  }
  syncZoom()
}

const aspectRatios = { '1:1': 1, '4:3': 4 / 3, '3:2': 3 / 2, '16:9': 16 / 9, '4:5': 4 / 5, '9:16': 9 / 16 }

function getTargetAspect(photo, aspectKey) {
  if (!photo || aspectKey === 'free') return null
  if (aspectKey === 'original') {
    const [rw, rh] = rotatedSize(photo.width, photo.height, photo.transform)
    return rw / rh
  }
  return aspectRatios[aspectKey] ?? null
}

function getNormAspect(photo) {
  const target = getTargetAspect(photo, photo.transform.aspect)
  if (!target) return null
  const [rw, rh] = rotatedSize(photo.width, photo.height, photo.transform)
  return target / (rw / rh)
}

function fitCropToAspect(photo, aspectKey) {
  const target = getTargetAspect(photo, aspectKey)
  if (!target) return
  const [rw, rh] = rotatedSize(photo.width, photo.height, photo.transform)
  const frameAspect = rw / rh
  let w, h
  if (frameAspect >= target) {
    h = 1
    w = target / frameAspect
  } else {
    w = 1
    h = frameAspect / target
  }
  photo.transform.crop = { x: (1 - w) / 2, y: (1 - h) / 2, w, h }
}

function isFullCrop(crop) {
  return !crop || (crop.w >= 0.999 && crop.h >= 0.999)
}

function formatAngle(deg) {
  const rounded = Math.abs(deg) < 0.05 ? 0 : deg
  return (rounded > 0 ? '+' : '') + rounded.toFixed(1) + '°'
}

function syncRotateMode() {
  $('rotate-drag').setAttribute('aria-pressed', cropping && rotateMode)
  stage.classList.toggle('cropping', cropping)
  picture.classList.toggle('rotate-mode', cropping && rotateMode)
  const canDragRotate = cropping && !!activePhoto && (rotateMode || isFullCrop(activePhoto.transform.crop))
  $('crop-box').classList.toggle('can-rotate', canDragRotate)
}

function syncCropControls() {
  const t = activePhoto?.transform ?? defaultTransform()
  $('flip-h').setAttribute('aria-pressed', !!t.flipH)
  $('flip-v').setAttribute('aria-pressed', !!t.flipV)
  $('straighten').value = t.straighten
  $('value-straighten').value = formatAngle(t.straighten)
  $('crop-aspect').value = t.aspect || 'free'
  $('crop-reset').disabled = !activePhoto || isDefaultTransform(t)
  syncRotateMode()
}

function syncCropBox() {
  if (!cropping || !activePhoto) return
  const { x, y, w, h } = activePhoto.transform.crop
  const box = $('crop-box')
  box.style.left = (x * 100) + '%'
  box.style.top = (y * 100) + '%'
  box.style.width = (w * 100) + '%'
  box.style.height = (h * 100) + '%'
}

function setCropMode(active, refresh = true) {
  if (cropping === active) return
  if (active && !activePhoto) return
  cropping = active
  if (!cropping) {
    rotateMode = false
    if (rotateDrag) {
      rotateDrag = null
      stage.classList.remove('rotating')
      picture.classList.remove('rotating')
      $('rotate-badge').hidden = true
    }
  }
  $('crop-toggle').setAttribute('aria-pressed', cropping)
  $('crop-bar').hidden = !cropping
  $('crop-overlay').hidden = !cropping
  picture.classList.toggle('cropping', cropping)
  syncRotateMode()
  if (cropping) {
    compareBeforeCrop = compare
    if (compare) { compare = false; syncCompare() }
    if (zoomed) { zoomed = false; panX = panY = 0; syncZoom() }
    syncCropControls()
    if (refresh) applyPreviewTransform()
    syncCropBox()
  } else {
    compare = compareBeforeCrop
    syncCompare()
    if (refresh && activePhoto) {
      applyPreviewTransform()
      syncPanels()
      drawQueue()
      refreshThumbnail(activePhoto)
    }
  }
}

function rotateCropBox(crop, dir) {
  const { x, y, w, h } = crop
  return dir > 0
    ? { x: clamp(1 - y - h, 0, 1 - h), y: clamp(x, 0, 1 - w), w: h, h: w }
    : { x: clamp(y, 0, 1 - h), y: clamp(1 - x - w, 0, 1 - w), w: h, h: w }
}

function rotatePhoto90(dir) {
  if (!activePhoto) return
  pushUndo()
  const t = activePhoto.transform
  t.rotate90 = (t.rotate90 + (dir > 0 ? 90 : 270)) % 360
  t.crop = rotateCropBox(t.crop, dir)
  if (t.aspect !== 'free' && t.aspect !== 'original') {
    const swap = { '4:3': '4:3', '3:2': '3:2', '16:9': '9:16', '9:16': '16:9', '4:5': '4:5', '1:1': '1:1' }
    t.aspect = swap[t.aspect] ?? 'free'
    fitCropToAspect(activePhoto, t.aspect)
  }
  syncCropControls()
  applyPreviewTransform()
  syncPanels()
  drawQueue()
  refreshThumbnail(activePhoto)
}

$('crop-toggle').onclick = () => setCropMode(!cropping)
$('crop-done').onclick = () => setCropMode(false)
$('rotate-drag').onclick = () => {
  if (!cropping || !activePhoto) return
  rotateMode = !rotateMode
  syncRotateMode()
}
$('rotate-left').onclick = () => rotatePhoto90(-1)
$('rotate-right').onclick = () => rotatePhoto90(1)
$('flip-h').onclick = () => {
  if (!activePhoto) return
  pushUndo()
  const t = activePhoto.transform
  t.flipH = !t.flipH
  t.crop = { ...t.crop, x: clamp(1 - t.crop.x - t.crop.w, 0, 1 - t.crop.w) }
  syncCropControls()
  applyPreviewTransform()
  refreshThumbnail(activePhoto)
}
$('flip-v').onclick = () => {
  if (!activePhoto) return
  pushUndo()
  const t = activePhoto.transform
  t.flipV = !t.flipV
  t.crop = { ...t.crop, y: clamp(1 - t.crop.y - t.crop.h, 0, 1 - t.crop.h) }
  syncCropControls()
  applyPreviewTransform()
  refreshThumbnail(activePhoto)
}
$('straighten').addEventListener('pointerdown', captureSliderUndo)
$('straighten').addEventListener('change', () => {
  releaseSliderUndo()
  if (activePhoto) refreshThumbnail(activePhoto)
})
$('straighten').oninput = event => {
  if (!activePhoto) return
  captureSliderUndo()
  activePhoto.transform.straighten = event.target.valueAsNumber
  syncCropControls()
  scheduleTransformRender()
}
document.querySelector('.crop-straighten').addEventListener('dblclick', () => {
  if (!activePhoto || activePhoto.transform.straighten === 0) return
  pushUndo()
  activePhoto.transform.straighten = 0
  syncCropControls()
  applyPreviewTransform()
  refreshThumbnail(activePhoto)
})
$('crop-aspect').onchange = event => {
  if (!activePhoto) return
  pushUndo()
  activePhoto.transform.aspect = event.target.value
  fitCropToAspect(activePhoto, event.target.value)
  syncCropControls()
  syncCropBox()
  syncPanels()
  drawQueue()
}
$('crop-reset').onclick = () => {
  if (!activePhoto || isDefaultTransform(activePhoto.transform)) return
  pushUndo()
  activePhoto.transform = defaultTransform()
  syncCropControls()
  applyPreviewTransform()
  syncPanels()
  drawQueue()
  refreshThumbnail(activePhoto)
}

let cropDrag
let rotateDrag
const minCrop = 0.06

function startRotateDrag(event) {
  if (!cropping || !activePhoto || event.button !== 0) return
  const rect = picture.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  event.preventDefault()
  event.stopPropagation()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const dist = Math.hypot(event.clientX - cx, event.clientY - cy)
  const t = activePhoto.transform
  rotateDrag = {
    id: event.pointerId,
    cx,
    cy,
    prevAngle: dist >= 10 ? Math.atan2(event.clientY - cy, event.clientX - cx) : null,
    startStraighten: t.straighten,
    accumulatedDeg: 0,
    flipSign: (!!t.flipH !== !!t.flipV) ? -1 : 1,
    pushedUndo: false,
  }
  stage.classList.add('rotating')
  picture.classList.add('rotating')
  const badge = $('rotate-badge')
  badge.textContent = formatAngle(t.straighten)
  badge.classList.toggle('snapped', Math.abs(t.straighten) < 0.05)
  badge.hidden = false
  stage.setPointerCapture(event.pointerId)
}

function moveRotateDrag(event) {
  if (!rotateDrag || event.pointerId !== rotateDrag.id || !activePhoto) return
  const dx = event.clientX - rotateDrag.cx
  const dy = event.clientY - rotateDrag.cy
  if (Math.hypot(dx, dy) < 10) return
  const angle = Math.atan2(dy, dx)
  if (rotateDrag.prevAngle === null) {
    rotateDrag.prevAngle = angle
    return
  }
  let delta = angle - rotateDrag.prevAngle
  if (delta > Math.PI) delta -= 2 * Math.PI
  else if (delta < -Math.PI) delta += 2 * Math.PI
  rotateDrag.prevAngle = angle
  rotateDrag.accumulatedDeg += (delta * 180 / Math.PI) * rotateDrag.flipSign

  const raw = clamp(rotateDrag.startStraighten + rotateDrag.accumulatedDeg, -45, 45)
  let next
  if (event.shiftKey) {
    next = Math.round(raw)
  } else {
    next = Math.round(raw * 10) / 10
    if (Math.abs(next) <= 0.3) next = 0
  }

  const badge = $('rotate-badge')
  badge.textContent = formatAngle(next)
  badge.classList.toggle('snapped', next === 0)

  if (next === activePhoto.transform.straighten) return
  if (!rotateDrag.pushedUndo) {
    pushUndo()
    rotateDrag.pushedUndo = true
  }
  activePhoto.transform.straighten = next
  syncCropControls()
  scheduleTransformRender()
}

function endRotateDrag(event) {
  if (!rotateDrag || event.pointerId !== rotateDrag.id) return
  const changed = rotateDrag.pushedUndo
  rotateDrag = null
  stage.classList.remove('rotating')
  picture.classList.remove('rotating')
  $('rotate-badge').hidden = true
  if (changed && activePhoto) refreshThumbnail(activePhoto)
}

$('crop-overlay').addEventListener('pointerdown', event => {
  if (event.target === $('crop-overlay')) startRotateDrag(event)
})

$('crop-box').addEventListener('pointerdown', event => {
  if (!cropping || !activePhoto || event.button !== 0) return
  const handle = event.target.dataset?.handle || 'move'
  if (handle === 'move' && (rotateMode || isFullCrop(activePhoto.transform.crop))) {
    startRotateDrag(event)
    return
  }
  event.preventDefault()
  event.stopPropagation()
  const rect = $('crop-overlay').getBoundingClientRect()
  if (!rect.width || !rect.height) return
  pushUndo()
  cropDrag = {
    id: event.pointerId,
    handle,
    rect,
    startX: event.clientX,
    startY: event.clientY,
    start: { ...activePhoto.transform.crop },
    normRatio: getNormAspect(activePhoto),
  }
  $('crop-box').setPointerCapture(event.pointerId)
})
$('crop-box').addEventListener('pointermove', event => {
  if (!cropDrag || event.pointerId !== cropDrag.id || !activePhoto) return
  const { handle, rect, startX, startY, start, normRatio } = cropDrag
  const dx = (event.clientX - startX) / rect.width
  const dy = (event.clientY - startY) / rect.height
  let { x, y, w, h } = start

  if (handle === 'move') {
    x = clamp(start.x + dx, 0, 1 - start.w)
    y = clamp(start.y + dy, 0, 1 - start.h)
  } else if (!normRatio) {
    let left = start.x, right = start.x + start.w
    let top = start.y, bottom = start.y + start.h
    if (handle.includes('w')) left = clamp(start.x + dx, 0, right - minCrop)
    if (handle.includes('e')) right = clamp(start.x + start.w + dx, left + minCrop, 1)
    if (handle.includes('n')) top = clamp(start.y + dy, 0, bottom - minCrop)
    if (handle.includes('s')) bottom = clamp(start.y + start.h + dy, top + minCrop, 1)
    x = left; y = top; w = right - left; h = bottom - top
  } else {
    const hasW = handle.includes('w'), hasE = handle.includes('e')
    const hasN = handle.includes('n'), hasS = handle.includes('s')
    const minW = Math.max(minCrop, minCrop * normRatio)
    const minH = Math.max(minCrop, minCrop / normRatio)
    if ((hasW || hasE) && (hasN || hasS)) {
      const anchorX = hasW ? start.x + start.w : start.x
      const anchorY = hasN ? start.y + start.h : start.y
      const maxW = hasW ? anchorX : 1 - anchorX
      const maxH = hasN ? anchorY : 1 - anchorY
      const rawW = hasW ? start.w - dx : start.w + dx
      const rawH = hasN ? start.h - dy : start.h + dy
      let nextW = Math.abs(dx) >= Math.abs(dy) ? rawW : rawH * normRatio
      nextW = clamp(nextW, minW, Math.min(maxW, maxH * normRatio))
      const nextH = nextW / normRatio
      w = nextW; h = nextH
      x = hasW ? anchorX - w : anchorX
      y = hasN ? anchorY - h : anchorY
    } else if (hasW || hasE) {
      const anchorX = hasW ? start.x + start.w : start.x
      const centerY = start.y + start.h / 2
      const maxW = hasW ? anchorX : 1 - anchorX
      const maxH = Math.min(centerY, 1 - centerY) * 2
      const rawW = hasW ? start.w - dx : start.w + dx
      w = clamp(rawW, minW, Math.min(maxW, maxH * normRatio))
      h = w / normRatio
      x = hasW ? anchorX - w : anchorX
      y = clamp(centerY - h / 2, 0, 1 - h)
    } else {
      const anchorY = hasN ? start.y + start.h : start.y
      const centerX = start.x + start.w / 2
      const maxH = hasN ? anchorY : 1 - anchorY
      const maxW = Math.min(centerX, 1 - centerX) * 2
      const rawH = hasN ? start.h - dy : start.h + dy
      h = clamp(rawH, minH, Math.min(maxH, maxW / normRatio))
      w = h * normRatio
      y = hasN ? anchorY - h : anchorY
      x = clamp(centerX - w / 2, 0, 1 - w)
    }
  }
  activePhoto.transform.crop = { x, y, w, h }
  syncCropControls()
  syncCropBox()
  syncPanels()
})
const endCropDrag = event => {
  if (!cropDrag || event.pointerId !== cropDrag.id) return
  cropDrag = null
  drawQueue()
  scheduleSessionSave()
}
$('crop-box').addEventListener('pointerup', endCropDrag)
$('crop-box').addEventListener('pointercancel', endCropDrag)
let panStart
stage.addEventListener('pointerdown', event => {
  if (cropping && activePhoto && event.button === 0) {
    startRotateDrag(event)
    return
  }
  if (!zoomed || event.button !== 0 || event.target === $('split')) return
  panStart = { id: event.pointerId, x: event.clientX - panX, y: event.clientY - panY }
  stage.classList.add('panning')
  stage.setPointerCapture(event.pointerId)
})
stage.addEventListener('pointermove', event => {
  if (rotateDrag) { moveRotateDrag(event); return }
  if (!panStart || event.pointerId !== panStart.id) return
  panX = event.clientX - panStart.x
  panY = event.clientY - panStart.y
  applyPan()
})
const endPan = event => {
  if (rotateDrag) { endRotateDrag(event); return }
  if (!panStart || event.pointerId !== panStart.id) return
  panStart = null
  stage.classList.remove('panning')
}
stage.addEventListener('pointerup', endPan)
stage.addEventListener('pointercancel', endPan)
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await $('viewer').requestFullscreen()
  } catch { notify('Fullscreen is unavailable in this browser.') }
}

function holdOriginal(value) {
  if (original === value) return
  original = value
  syncCompare()
}
document.addEventListener('keydown', event => {
  if ($('snippet-dialog').open) return
  const inField = !!event.target.closest('input, textarea, select, [contenteditable]')
  if ((event.ctrlKey || event.metaKey) && !event.altKey) {
    const key = event.key.toLowerCase()
    if (key === 's') { event.preventDefault(); saveProjectToFile(); return }
    if (key === 'o') { event.preventDefault(); $('project-picker').click(); return }
    if (!inField) {
      if (key === 'z' && !event.shiftKey) { event.preventDefault(); undo(); return }
      if ((key === 'z' && event.shiftKey) || key === 'y') { event.preventDefault(); redo(); return }
    }
  }
  if (event.key === 'Escape' && cropping) {
    event.preventDefault()
    setCropMode(false)
    return
  }
  if (event.key === 'Enter' && cropping && !inField) {
    event.preventDefault()
    setCropMode(false)
    return
  }
  if (event.altKey || event.ctrlKey || event.metaKey || inField || event.target.closest('button')) return
  if (event.code === 'Space' && activePhoto) {
    event.preventDefault()
    holdOriginal(true)
    return
  }
  if (!activePhoto) return
  if (event.key === '[' || event.key === 'ArrowUp') {
    const idx = photoQueue.indexOf(activePhoto)
    if (idx > 0) { event.preventDefault(); selectPhoto(photoQueue[idx - 1]) }
  } else if (event.key === ']' || event.key === 'ArrowDown') {
    const idx = photoQueue.indexOf(activePhoto)
    if (idx >= 0 && idx < photoQueue.length - 1) { event.preventDefault(); selectPhoto(photoQueue[idx + 1]) }
  } else if (event.key.toLowerCase() === 'c') {
    event.preventDefault()
    $('crop-toggle').click()
  } else if (event.key.toLowerCase() === 'r' && cropping) {
    event.preventDefault()
    $('rotate-drag').click()
  } else if (event.key.toLowerCase() === 'z') {
    event.preventDefault()
    $('zoom').click()
  } else if (event.key.toLowerCase() === 'h') {
    event.preventDefault()
    $('histogram-toggle').click()
  }
})
document.addEventListener('keyup', event => {
  if (event.code === 'Space' && original) { event.preventDefault(); holdOriginal(false) }
})
window.addEventListener('blur', () => { holdOriginal(false); dragDepth = 0; $('drop-overlay').hidden = true })
document.addEventListener('visibilitychange', () => {
  holdOriginal(false)
  if (document.visibilityState === 'hidden' && sessionSaveTimer) flushSessionSave()
})
window.addEventListener('pagehide', () => {
  if (sessionSaveTimer) flushSessionSave()
})
window.addEventListener('beforeunload', event => {
  if (photoQueue.some(p => !p.demo) && (hasUnsavedProject && (!autosaveSupported || !!sessionSaveTimer))) {
    event.preventDefault()
    event.returnValue = ''
  }
})

function theme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#222622' : '#f8f6f0')
  const title = dark ? 'Switch to light theme' : 'Switch to dark theme'
  $('theme').innerHTML = icon(dark ? 'sun' : 'moon')
  $('theme').title = title
  $('theme').setAttribute('aria-label', title)
}
try { theme(localStorage.getItem('studio-theme') === 'dark') } catch { theme(false) }
$('theme').onclick = () => {
  const dark = document.documentElement.dataset.theme !== 'dark'
  theme(dark)
  try { localStorage.setItem('studio-theme', dark ? 'dark' : 'light') } catch { /* Theme still works for this session. */ }
}
for (const name of ['dragenter', 'dragover', 'dragleave', 'drop']) window.addEventListener(name, event => {
  if (!Array.from(event.dataTransfer?.types ?? []).includes('Files')) return
  event.preventDefault()
  if (name === 'dragenter') dragDepth++
  if (name === 'dragleave') dragDepth = event.relatedTarget ? Math.max(0, dragDepth - 1) : 0
  if (name === 'dragover') event.dataTransfer.dropEffect = 'copy'
  if (name === 'drop') { dragDepth = 0; enqueue([...event.dataTransfer.files]) }
  $('drop-overlay').hidden = dragDepth === 0
})
window.addEventListener('dragend', () => { dragDepth = 0; $('drop-overlay').hidden = true })
new ResizeObserver(resizePicture).observe(stage)
syncPanels()
syncCompare()
;(async () => {
  const saved = await loadLocalSession()
  if (saved && await restoreSession(saved, 'autosave')) {
    autosaveSupported = true
    const time = saved.savedAt ? new Date(saved.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''
    setSessionStatus(time ? `Auto-saved ${time}` : 'Session restored')
    return
  }
  fetch(sampleURL).then(response => {
    if (!response.ok) throw new Error('Sample unavailable.')
    return response.blob()
  }).then(blob => enqueue([new File([blob], 'dolomites-at-dawn.jpg', { type: 'image/jpeg' })], true)).catch(() => {})
})()

