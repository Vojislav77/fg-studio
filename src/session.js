import JSZip from 'jszip'
import { cloneTransform } from './grade.js'

const DB_NAME = 'fg-studio'
const DB_VERSION = 1
const STORE_NAME = 'session'
const SESSION_KEY = 'current'
const PROJECT_VERSION = 1

function serializePreset(preset) {
  return {
    name: preset.name,
    subtitle: preset.subtitle,
    builtIn: false,
    adjustments: JSON.parse(JSON.stringify(preset.adjustments ?? {})),
    omitted: Array.isArray(preset.omitted) ? [...preset.omitted] : [],
  }
}

function serializePhotoMeta(photo, id) {
  return {
    id,
    name: photo.file.name,
    type: photo.file.type || 'image/jpeg',
    lastModified: photo.file.lastModified || Date.now(),
    demo: !!photo.demo,
    settings: {
      presetName: photo.settings.preset?.name ?? 'Vintage Film',
      strength: Number.isFinite(photo.settings.strength) ? photo.settings.strength : 100,
      adjustments: JSON.parse(JSON.stringify(photo.settings.adjustments ?? {})),
    },
    transform: cloneTransform(photo.transform),
    data: { ...photo.data },
  }
}

export function buildSessionPayload({ photoQueue, activePhoto, presets, defaultPreset, profile }) {
  const customPresets = presets.filter(p => !p.builtIn).map(serializePreset)
  const activeIndex = Math.max(0, photoQueue.indexOf(activePhoto))
  const photos = photoQueue.map((photo, index) => ({
    ...serializePhotoMeta(photo, String(index).padStart(3, '0')),
    file: photo.file,
  }))
  return {
    version: PROJECT_VERSION,
    savedAt: new Date().toISOString(),
    activeIndex,
    defaultPresetName: defaultPreset?.name ?? 'Vintage Film',
    profile: { ...profile },
    customPresets,
    photos,
  }
}

export async function createProjectArchive(state) {
  const payload = buildSessionPayload(state)
  const zip = new JSZip()
  const manifestPhotos = []

  for (const item of payload.photos) {
    const ext = (item.name.match(/\.[a-z0-9]+$/i)?.[0] || '.jpg').toLowerCase()
    const path = `photos/${item.id}${ext}`
    zip.file(path, item.file, { compression: 'STORE' })
    const { file: _file, ...meta } = item
    manifestPhotos.push({ ...meta, path })
  }

  const projectJson = {
    version: payload.version,
    savedAt: payload.savedAt,
    activeIndex: payload.activeIndex,
    defaultPresetName: payload.defaultPresetName,
    profile: payload.profile,
    customPresets: payload.customPresets,
    photos: manifestPhotos,
  }
  zip.file('project.json', JSON.stringify(projectJson, null, 2), { compression: 'DEFLATE' })

  const blob = await zip.generateAsync({ type: 'blob' })
  const date = new Date().toISOString().slice(0, 10)
  return { blob, filename: `fg-studio-project-${date}.fgstudio` }
}

export async function readProjectArchive(file) {
  const zip = await JSZip.loadAsync(file)
  const manifestFile = zip.file('project.json')
  if (!manifestFile) throw new Error('Not a valid FG Studio project (.fgstudio).')
  const parsed = JSON.parse(await manifestFile.async('string'))
  if (!parsed || !Array.isArray(parsed.photos)) {
    throw new Error('Project file is damaged or unreadable.')
  }
  const photos = []
  for (const item of parsed.photos) {
    const entry = item.path && zip.file(item.path)
    if (!entry) continue
    const blob = await entry.async('blob')
    const restoredFile = new File([blob], item.name || 'photo.jpg', {
      type: item.type || blob.type || 'image/jpeg',
      lastModified: item.lastModified || Date.now(),
    })
    photos.push({ ...item, file: restoredFile })
  }
  if (!photos.length) throw new Error('This project file contains no photos.')
  return {
    version: parsed.version ?? PROJECT_VERSION,
    savedAt: parsed.savedAt,
    activeIndex: Number.isInteger(parsed.activeIndex) ? parsed.activeIndex : 0,
    defaultPresetName: parsed.defaultPresetName || 'Vintage Film',
    profile: parsed.profile || {},
    customPresets: Array.isArray(parsed.customPresets) ? parsed.customPresets : [],
    photos,
  }
}

function openSessionDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'))
      return
    }
    const timer = setTimeout(() => reject(new Error('Session database timeout')), 1500)
    const done = (fn, val) => { clearTimeout(timer); fn(val) }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME)
    }
    request.onsuccess = () => done(resolve, request.result)
    request.onerror = () => done(reject, request.error || new Error('Could not open session database'))
    request.onblocked = () => done(reject, new Error('Session database blocked'))
  })
}

export async function saveLocalSession(state) {
  let db
  try {
    db = await openSessionDb()
    const payload = buildSessionPayload(state)
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(payload, SESSION_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error || new Error('Session save aborted'))
    })
    return true
  } catch {
    return false
  } finally {
    db?.close()
  }
}

export async function loadLocalSession() {
  let db
  try {
    db = await openSessionDb()
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(SESSION_KEY)
      req.onsuccess = () => resolve(req.result ?? null)
      req.onerror = () => reject(req.error)
    })
    if (!record || !Array.isArray(record.photos) || !record.photos.length) return null
    const photos = record.photos
      .filter(item => item?.file)
      .map(item => ({
        ...item,
        file: item.file instanceof File
          ? item.file
          : new File([item.file], item.name || 'photo.jpg', {
            type: item.type || item.file.type || 'image/jpeg',
            lastModified: item.lastModified || Date.now(),
          }),
      }))
    if (!photos.length) return null
    return { ...record, photos }
  } catch {
    return null
  } finally {
    db?.close()
  }
}

export async function clearLocalSession() {
  let db
  try {
    db = await openSessionDb()
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(SESSION_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    return true
  } catch {
    return false
  } finally {
    db?.close()
  }
}
