import piexif from 'piexifjs'

const ifd0Tags = [0x010f, 0x0110]
const cameraTags = [0x829a, 0x829d, 0x8827, 0x8833, 0x9003, 0x9011,
  0x9201, 0x9202, 0x920a, 0x9291, 0xa405, 0xa433, 0xa434]
const ascii = bytes => String.fromCharCode(...bytes)
const bytesAt = async (file, offset, length) => new Uint8Array(await file.slice(offset, offset + length).arrayBuffer())

async function jpegExif(file) {
  let offset = 2
  while (offset + 4 <= file.size) {
    const [prefix, marker, hi, lo] = await bytesAt(file, offset, 4)
    if (prefix !== 255 || marker === 0xda || marker === 0xd9) break
    if (marker === 255) { offset++; continue }
    if (marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) { offset += 2; continue }
    const length = hi * 256 + lo
    if (length < 2 || offset + length + 2 > file.size) break
    if (marker === 0xe1 && length > 8) {
      const signature = await bytesAt(file, offset + 4, 6)
      if (ascii(signature) === 'Exif\0\0') return bytesAt(file, offset + 4, length - 2)
    }
    offset += length + 2
  }
  return null
}

async function chunkExif(file, png) {
  let offset = png ? 8 : 12
  while (offset + 8 <= file.size) {
    const bytes = await bytesAt(file, offset, 8)
    const view = new DataView(bytes.buffer)
    const type = ascii(bytes.subarray(png ? 4 : 0, png ? 8 : 4))
    const length = view.getUint32(png ? 0 : 4, !png)
    if (length > file.size - offset - 8 || type === 'IEND') break
    if (type === (png ? 'eXIf' : 'EXIF')) {
      if (length > 4_194_304) return null
      return { bytes: await bytesAt(file, offset + 8, length), offset: offset + 8 }
    }
    offset += length + (png ? 12 : 8 + (length % 2))
  }
  return null
}

function orientationField(bytes, tiffStart) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const little = view.getUint16(tiffStart) === 0x4949
  const firstIFD = tiffStart + view.getUint32(tiffStart + 4, little)
  const count = view.getUint16(firstIFD, little)
  for (let i = 0; i < count; i++) {
    const entry = firstIFD + 2 + i * 12
    if (view.getUint16(entry, little) === 0x0112 && view.getUint16(entry + 2, little) === 3
      && view.getUint32(entry + 4, little) === 1) return { at: entry + 8, little }
  }
  return null
}

export async function preparePhoto(file) {
  const original = { input: file, orientation: 1, exif: null }
  try {
    const header = await bytesAt(file, 0, 12)
    const jpeg = header[0] === 255 && header[1] === 216
    const png = header[0] === 137 && ascii(header.subarray(1, 4)) === 'PNG'
    const webp = ascii(header.subarray(0, 4)) === 'RIFF' && ascii(header.subarray(8, 12)) === 'WEBP'
    const block = jpeg ? { bytes: await jpegExif(file) } : (png || webp) ? await chunkExif(file, png) : null
    const bytes = block?.bytes
    if (!bytes?.length) return original
    // TIFF readers expect an EXIF signature. Convert in bounded pieces even for large source metadata.
    const tiffStart = ascii(bytes.subarray(0, 6)) === 'Exif\0\0' ? 6 : 0
    let data = tiffStart ? '' : 'Exif\0\0'
    for (let i = 0; i < bytes.length; i += 8192) data += ascii(bytes.subarray(i, i + 8192))
    const parsed = piexif.load(data)
    const exif = { '0th': pick(parsed['0th'], ifd0Tags), Exif: pick(parsed.Exif, cameraTags) }
    const orientation = parsed['0th']?.[0x0112]
    if (webp && Number.isInteger(orientation) && orientation > 1 && orientation <= 8) {
      // WebP EXIF orientation is inconsistently honored by image decoders.
      // Neutralize it in a small Blob splice and apply the original transform at draw time.
      const field = orientationField(bytes, tiffStart)
      if (field) {
        const at = block.offset + field.at
        const tag = new Uint8Array(field.little ? [1, 0] : [0, 1])
        const input = new Blob([file.slice(0, at), tag, file.slice(at + 2)], { type: 'image/webp' })
        return { input, orientation, exif }
      }
    }
    return { ...original, exif }
  } catch {
    return original
  }
}

function pick(source, ids) {
  return Object.fromEntries(ids.filter(id => source?.[id] !== undefined).map(id => [id, source[id]]))
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December']
const clean = text => typeof text === 'string' ? text.replace(/\0/g, '').trim() : ''
const rational = value => Array.isArray(value) ? Number(value[0]) / Number(value[1]) : Number(value)

export function displayExif(raw) {
  const image = raw?.['0th'] ?? {}
  const exif = raw?.Exif ?? {}
  const make = clean(image[0x010f])
  const model = clean(image[0x0110])
  const camera = make && model.toLowerCase().startsWith(make.toLowerCase()) ? model : [make, model].filter(Boolean).join(' ')
  const lens = clean(exif[0xa434])
  const rawIso = exif[0x8827] ?? exif[0x8833]
  const iso = String(Array.isArray(rawIso) ? rawIso[0] ?? '' : rawIso ?? '')
  const fNumber = rational(exif[0x829d] ?? 2 ** (rational(exif[0x9202]) / 2))
  const exposure = rational(exif[0x829a] ?? 2 ** -rational(exif[0x9201]))
  const date = /^([0-9]{4})[:-]([0-9]{2})[:-]([0-9]{2})[ T]([0-9]{2}):([0-9]{2})/.exec(clean(exif[0x9003]))
  let time = '', dateTaken = ''
  if (date && months[Number(date[2]) - 1] && Number(date[4]) < 24 && Number(date[5]) < 60) {
    const [, year, month, day, hours, min] = date
    const hour = Number(hours)
    const clock = `${String(hour % 12 || 12).padStart(2, '0')}:${min} ${hour < 12 ? 'AM' : 'PM'}`
    time = `${months[Number(month) - 1]} ${year}, ${clock}`
    dateTaken = `${Number(day)} ${months[Number(month) - 1]} ${year}, ${clock}`
  }
  return {
    camera, lens, iso, time, dateTaken,
    aperture: Number.isFinite(fNumber) && fNumber > 0 ? `f/${fNumber.toFixed(1)}` : '',
    shutter: !Number.isFinite(exposure) || exposure <= 0 ? '' : exposure < .25
      ? `1/${Math.round(1 / exposure)}s` : `${Number(exposure.toFixed(3))}s`,
  }
}

function injectExif(jpeg, data) {
  const payload = piexif.dump(data)
  // Pad the TIFF payload for readers that expect a next-IFD word on the final Exif IFD.
  const length = payload.length + 6
  if (length > 65535) throw new Error('Camera EXIF is too large for JPEG.')
  const segment = new Uint8Array(length + 2)
  segment.set([255, 225, length >> 8, length & 255])
  for (let i = 0; i < payload.length; i++) segment[i + 4] = payload.charCodeAt(i)
  return new Blob([jpeg.slice(0, 2), segment, jpeg.slice(2)], { type: 'image/jpeg' })
}

export function addCameraExif(jpeg, raw, width, height) {
  try {
    return injectExif(jpeg, {
      '0th': { ...raw?.['0th'], 0x0112: 1 },
      Exif: { ...raw?.Exif, 0xa001: 1, 0xa002: width, 0xa003: height },
    })
  } catch {
    try {
      return injectExif(jpeg, {
        '0th': { 0x0112: 1 },
        Exif: { 0xa001: 1, 0xa002: width, 0xa003: height },
      })
    } catch {
      return jpeg
    }
  }
}
