export const categories = ['landscapes', 'architecture', 'people', 'nature', 'abstract']
export const textFields = ['title', 'titleSr', 'alt', 'place', 'time', 'camera', 'lens', 'iso', 'aperture', 'shutter', 'category']
export const defaults = { thumbEdge: 1200, fullEdge: 2400, thumbFormat: 'webp', startIndex: 1 }

const stem = filename => filename.replace(/\.[^.]+$/, '')
export function photoTitle(filename) {
  const title = stem(filename).replace(/^\d+[-_\s]+/, '').replace(/[-_]+/g, ' ').trim()
  return title ? title[0].toUpperCase() + title.slice(1) : 'Untitled photo'
}

export function slug(value) {
  const latin = 'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split(' ')
  const cyrillic = 'абвгдђежзијклљмнњопрстћуфхцчџш'
  return value.toLowerCase()
    .replace(/[а-яђјљњћџ]/g, c => latin[cyrillic.indexOf(c)] ?? c)
    .replace(/đ/g, 'dj').replace(/ł/g, 'l').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/ø/g, 'o')
    .normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90).replace(/-$/, '')
}

export function manifest(photos, profile) {
  const start = Math.max(1, Math.round(Number(profile.startIndex) || 1))
  return photos.map((photo, i) => {
    const num = start + i
    const n = String(num).padStart(2, '0')
    const name = `${n}-${slug(photo.data.title) || slug(stem(photo.file.name)) || 'photo'}`
    return {
      key: `img${num}`,
      url: `images/full/${name}.jpg`,
      thumbUrl: `images/thumbs/${name}.${profile.thumbFormat === 'webp' ? 'webp' : 'jpg'}`,
      ...Object.fromEntries(textFields.map(key => [key, String(photo.data[key] ?? '')])),
    }
  })
}

function quote(value) {
  const escapes = { "'": "\\'", '\\': '\\\\', '<': '\\x3c' }
  return "'" + value.replace(/['\\<\u0000-\u001f\u2028\u2029]/g,
    char => escapes[char] ?? ('\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'))) + "'"
}

export function snippet(entries) {
  return entries.map(({ key, ...entry }) =>
    `${key}: {\n${Object.entries(entry).map(([name, value]) => `  ${name}: ${quote(value)}`).join(',\n')}\n},`)
    .join('\n') + '\n'
}
