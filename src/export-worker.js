import JSZip from 'jszip'
import { addCameraExif } from './exif.js'
import { canvas, createRenderer, drawTransformed } from './grade.js'

async function encode(surface, type, quality) {
  const result = await surface.convertToBlob({ type, quality })
  if (result.type !== type) throw new Error(`This browser cannot encode ${type.replace('image/', '').toUpperCase()}.`)
  return result
}

self.onmessage = async ({ data: { photos, entries, profile, snippet, single } }) => {
  const source = canvas()
  const output = canvas()
  const renderer = createRenderer()
  const zip = single ? null : new JSZip()
  const total = photos.length
  try {
    for (let i = 0; i < total; i++) {
      const { input, orientation, name, exif, settings, transform } = photos[i]
      const { url, thumbUrl } = entries[i]
      self.postMessage({ progress: i / total * 90, message: single ? `Exporting ${name}…` : `Processing ${i + 1} of ${total} · ${name}` })
      const bitmap = await createImageBitmap(input, { imageOrientation: 'from-image' })
      try {
        if (!single) {
          drawTransformed(bitmap, source, profile.thumbEdge, orientation, transform)
          renderer.invalidate()
          const isWebP = profile.thumbFormat === 'webp'
          renderer.render(source, output, settings, !isWebP)
          zip.file(thumbUrl, await (await encode(output, isWebP ? 'image/webp' : 'image/jpeg', .8)).arrayBuffer())
        }
        drawTransformed(bitmap, source, profile.fullEdge, orientation, transform)
      } finally {
        bitmap.close()
      }
      renderer.invalidate()
      renderer.render(source, output, settings, true)
      const full = addCameraExif(await encode(output, 'image/jpeg', .85), exif, output.width, output.height)
      if (single) {
        self.postMessage({ progress: 100, blob: full, filename: url.split('/').pop() })
        return
      }
      zip.file(url, await full.arrayBuffer())
      self.postMessage({ progress: (i + 1) / total * 90, message: `Processed ${i + 1} of ${total}` })
    }
    zip.file('galleryData-snippet.js', snippet)
    const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE', streamFiles: true }, ({ percent }) =>
      self.postMessage({ progress: 90 + percent / 10, message: 'Packing your ZIP…' }))
    self.postMessage({ blob, filename: 'fg-studio-photos.zip' })
  } catch (error) {
    self.postMessage({ error: error.message })
  } finally {
    renderer.release()
    source.width = output.width = 1
    source.height = output.height = 1
  }
}
