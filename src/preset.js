export const controls = [
  ['exposure', 'Exposure', -5, 5, 0.1],
  ['contrast', 'Contrast', -100, 100, 1],
  ['highlights', 'Highlights', -100, 100, 1],
  ['shadows', 'Shadows', -100, 100, 1],
  ['whites', 'Whites', -100, 100, 1],
  ['blacks', 'Blacks', -100, 100, 1],
  ['temperature', 'Temperature', -100, 100, 0.1],
  ['tint', 'Tint', -100, 100, 0.1],
  ['saturation', 'Saturation', -100, 100, 1],
  ['grain', 'Grain', 0, 100, 1],
  ['vignette', 'Vignette', -100, 100, 1],
]

export const channels = ['reds', 'oranges', 'yellows', 'greens', 'aquas', 'blues', 'purples', 'magentas']
export const curveNames = ['luma', 'red', 'green', 'blue']
export const tones = ['shadows', 'midtones', 'highlights']
const aliases = { exposure: 'brightness', grain: 'grainAmount', vignette: 'vignetteAmount' }

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const numeric = (value, fallback = 0, min = -100, max = 100) =>
  Number.isFinite(value) ? clamp(value, min, max) : fallback

export const vintage = {
  name: 'Vintage Film',
  subtitle: 'Built-in · Classic warm film',
  builtIn: true,
  adjustments: {
    exposure: 0.6, contrast: 0, highlights: -40, shadows: 15, whites: -35, blacks: 0,
    temperature: 10.3, tint: 17.3, saturation: 0, grain: 40, vignette: 0,
    grainSize: 25, grainRoughness: 50, matte: 0.042, filmBase: '#ff8800',
    hsl: { blues: { saturation: 27 }, greens: { saturation: -40 }, oranges: { saturation: -55 }, yellows: { saturation: -20 } },
  },
}

export const vintageSlide = {
  name: 'Vintage Slide',
  subtitle: 'Built-in · Landscapes & nature',
  builtIn: true,
  adjustments: {
    exposure: 0.1, contrast: 18, highlights: -24, shadows: 12, whites: 10, blacks: -14,
    temperature: 4.5, tint: 2.0, saturation: 12, vibrance: 16, grain: 22, vignette: -18,
    grainSize: 18, grainRoughness: 42, vignetteMidpoint: 55, vignetteFeather: 62,
    matte: 0.012, filmBase: '#ffd49c',
    hsl: {
      reds: { hue: 4, saturation: 14, luminance: -4 },
      yellows: { hue: -6, saturation: 8, luminance: 2 },
      greens: { hue: 14, saturation: -14, luminance: -8 },
      aquas: { hue: 8, saturation: 10, luminance: -6 },
      blues: { hue: -8, saturation: 22, luminance: -12 },
    },
    grade: {
      balance: 8, blending: 55,
      shadows: { hue: 215, saturation: 14, luminance: -2 },
      midtones: { hue: 38, saturation: 6, luminance: 0 },
      highlights: { hue: 44, saturation: 16, luminance: 2 },
    },
  },
}

export const vintageCinema = {
  name: 'Vintage 800T',
  subtitle: 'Built-in · Urban, dusk & night',
  builtIn: true,
  adjustments: {
    exposure: 0.0, contrast: 14, highlights: -32, shadows: 22, whites: -18, blacks: -6,
    temperature: -11.5, tint: 6.5, saturation: -6, vibrance: 14, grain: 52, vignette: -28,
    grainSize: 36, grainRoughness: 58, vignetteMidpoint: 48, vignetteFeather: 65,
    matte: 0.036, filmBase: '#2d9da8',
    hsl: {
      reds: { hue: 8, saturation: 16, luminance: 2 },
      oranges: { hue: -6, saturation: 18, luminance: 4 },
      yellows: { hue: -14, saturation: -18, luminance: 0 },
      greens: { hue: 22, saturation: -34, luminance: -6 },
      aquas: { hue: -6, saturation: 24, luminance: -4 },
      blues: { hue: -10, saturation: 14, luminance: -8 },
    },
    grade: {
      balance: -12, blending: 60,
      shadows: { hue: 192, saturation: 32, luminance: 0 },
      midtones: { hue: 198, saturation: 10, luminance: 0 },
      highlights: { hue: 34, saturation: 28, luminance: 2 },
    },
  },
}

export const vintageSunfade = {
  name: 'Vintage Sunfade',
  subtitle: 'Built-in · Golden hour & travel',
  builtIn: true,
  adjustments: {
    exposure: 0.3, contrast: -12, highlights: -38, shadows: 28, whites: -24, blacks: 10,
    temperature: 16.5, tint: 9.0, saturation: -10, vibrance: 8, grain: 32, vignette: -12,
    grainSize: 28, grainRoughness: 46, vignetteMidpoint: 58, vignetteFeather: 70,
    matte: 0.055, filmBase: '#ffbe78',
    hsl: {
      reds: { hue: 6, saturation: -12, luminance: 6 },
      oranges: { hue: -4, saturation: -16, luminance: 10 },
      yellows: { hue: -10, saturation: -24, luminance: 6 },
      greens: { hue: -16, saturation: -38, luminance: 4 },
      blues: { hue: -12, saturation: -22, luminance: 8 },
    },
    grade: {
      balance: 18, blending: 64,
      shadows: { hue: 28, saturation: 16, luminance: 3 },
      midtones: { hue: 36, saturation: 14, luminance: 0 },
      highlights: { hue: 46, saturation: 22, luminance: 2 },
    },
  },
}

export const vintageMono = {
  name: 'Vintage Mono',
  subtitle: 'Built-in · Classic B&W film',
  builtIn: true,
  adjustments: {
    exposure: 0.1, contrast: 26, highlights: -18, shadows: 10, whites: 18, blacks: -16,
    temperature: 0, tint: 0, saturation: -100, grain: 58, vignette: -24,
    grainSize: 42, grainRoughness: 64, vignetteMidpoint: 52, vignetteFeather: 64,
    matte: 0.028,
    curves: {
      luma: [[0, 8], [58, 46], [128, 128], [198, 212], [255, 248]],
    },
  },
}

export const vintageForest = {
  name: 'Vintage Forest',
  subtitle: 'Built-in · Woodland & overcast',
  builtIn: true,
  adjustments: {
    exposure: 0.2, contrast: 8, highlights: -26, shadows: 24, whites: -14, blacks: -6,
    temperature: -4.0, tint: 5.5, saturation: -8, vibrance: 10, grain: 30, vignette: -18,
    grainSize: 24, grainRoughness: 48, vignetteMidpoint: 52, vignetteFeather: 66,
    matte: 0.032, filmBase: '#8fb8a6',
    hsl: {
      yellows: { hue: -12, saturation: -26, luminance: -4 },
      greens: { hue: 18, saturation: -18, luminance: -10 },
      aquas: { hue: 10, saturation: -12, luminance: -4 },
      blues: { hue: -6, saturation: -14, luminance: -6 },
    },
    grade: {
      balance: -8, blending: 62,
      shadows: { hue: 168, saturation: 20, luminance: 1 },
      midtones: { hue: 155, saturation: 8, luminance: 0 },
      highlights: { hue: 48, saturation: 12, luminance: 1 },
    },
  },
}

export const vintageCoastal = {
  name: 'Vintage Coastal',
  subtitle: 'Built-in · Sea, sky & summer',
  builtIn: true,
  adjustments: {
    exposure: 0.35, contrast: 10, highlights: -22, shadows: 18, whites: 8, blacks: -4,
    temperature: 6.5, tint: -2.5, saturation: 6, vibrance: 18, grain: 20, vignette: -8,
    grainSize: 18, grainRoughness: 40, vignetteMidpoint: 60, vignetteFeather: 70,
    matte: 0.018, filmBase: '#ffe3b8',
    hsl: {
      oranges: { hue: 4, saturation: 8, luminance: 6 },
      yellows: { hue: -6, saturation: -8, luminance: 4 },
      greens: { hue: 10, saturation: -22, luminance: 0 },
      aquas: { hue: -8, saturation: 24, luminance: 4 },
      blues: { hue: -10, saturation: 18, luminance: 2 },
    },
    grade: {
      balance: 10, blending: 58,
      shadows: { hue: 205, saturation: 14, luminance: 2 },
      midtones: { hue: 40, saturation: 8, luminance: 0 },
      highlights: { hue: 44, saturation: 18, luminance: 2 },
    },
  },
}

export const vintageAutumn = {
  name: 'Vintage Autumn',
  subtitle: 'Built-in · Foliage, stone & dusk',
  builtIn: true,
  adjustments: {
    exposure: 0.05, contrast: 16, highlights: -30, shadows: 14, whites: -10, blacks: -12,
    temperature: 14.0, tint: 8.5, saturation: 4, vibrance: 10, grain: 38, vignette: -24,
    grainSize: 30, grainRoughness: 54, vignetteMidpoint: 50, vignetteFeather: 62,
    matte: 0.026, filmBase: '#d96b27',
    hsl: {
      reds: { hue: 8, saturation: 18, luminance: -6 },
      oranges: { hue: -8, saturation: 22, luminance: -4 },
      yellows: { hue: -18, saturation: 10, luminance: -4 },
      greens: { hue: -28, saturation: -42, luminance: -10 },
      blues: { hue: -12, saturation: -30, luminance: -12 },
    },
    grade: {
      balance: 4, blending: 56,
      shadows: { hue: 220, saturation: 16, luminance: -2 },
      midtones: { hue: 26, saturation: 18, luminance: 0 },
      highlights: { hue: 38, saturation: 22, luminance: 0 },
    },
  },
}

export const vintageSepia = {
  name: 'Vintage Sepia',
  subtitle: 'Built-in · Archival darkroom print',
  builtIn: true,
  adjustments: {
    exposure: 0.1, contrast: 14, highlights: -24, shadows: 16, whites: -8, blacks: -8,
    temperature: 8.0, tint: 4.0, saturation: -100, grain: 44, vignette: -22,
    grainSize: 34, grainRoughness: 56, vignetteMidpoint: 52, vignetteFeather: 66,
    matte: 0.038, filmBase: '#c88c52',
    curves: {
      luma: [[0, 10], [64, 56], [192, 204], [255, 246]],
    },
    grade: {
      balance: 6, blending: 68,
      shadows: { hue: 28, saturation: 30, luminance: 0 },
      midtones: { hue: 34, saturation: 34, luminance: 0 },
      highlights: { hue: 40, saturation: 24, luminance: 2 },
    },
  },
}

export const neutral = {
  name: 'Original',
  subtitle: 'No preset',
  builtIn: true,
  adjustments: Object.fromEntries(controls.map(([key]) => [key, 0])),
}

export const builtInPresets = [
  vintage, vintageSlide, vintageCinema, vintageSunfade, vintageMono,
  vintageForest, vintageCoastal, vintageAutumn, vintageSepia, neutral,
]
export const settingsFor = preset => ({ preset, strength: 100, adjustments: { ...preset.adjustments } })

export function isModified(settings) {
  if (!settings) return false
  if (settings.strength !== 100) return true
  const base = settings.preset.adjustments
  return controls.some(([key]) => (settings.adjustments[key] ?? 0) !== (base[key] ?? 0))
}

export function exportPreset(name, adjustments) {
  const out = {}
  for (const [key] of controls) out[key] = adjustments[key] ?? 0
  for (const key of ['grainSize', 'grainRoughness', 'vignetteMidpoint', 'vignetteFeather', 'vignetteRoundness', 'vibrance', 'matte', 'filmBase']) {
    if (adjustments[key] !== undefined) out[key] = adjustments[key]
  }
  if (adjustments.hsl) out.hsl = adjustments.hsl
  if (adjustments.grade) out.colorGrading = adjustments.grade
  if (adjustments.curves) {
    const curves = {}
    for (const key of curveNames) {
      if (adjustments.curves[key]) curves[key] = adjustments.curves[key].map(([x, y]) => ({ x, y }))
    }
    if (Object.keys(curves).length) out.curves = curves
  }
  return JSON.stringify({ name, adjustments: out }, null, 2) + '\n'
}

function cleanCurve(points) {
  if (!Array.isArray(points)) return null
  const byX = new Map()
  for (const p of points) {
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      byX.set(clamp(p.x, 0, 255), clamp(p.y, 0, 255))
    }
  }
  return byX.size >= 2 ? [...byX].sort(([a], [b]) => a - b) : null
}

export function parsePresets(json, filename) {
  const entries = Array.isArray(json) ? json : json?.presets ?? [json]
  if (!Array.isArray(entries)) throw new Error('This RapidRAW file has an invalid preset list.')
  const presets = []
  for (const entry of entries) {
    const root = entry?.preset ?? entry
    const a = root?.adjustments ?? root
    if (typeof a !== 'object' || !a) continue
    const adjustments = {}
    let recognized = false
    for (const [key, , min, max] of controls) {
      const v = a[key] ?? a[aliases[key]]
      recognized ||= Number.isFinite(v)
      adjustments[key] = numeric(v, 0, min, max)
    }
    for (const [key, fallback, min, max] of [['grainSize', 25, 0, 100], ['grainRoughness', 50, 0, 100],
      ['vignetteMidpoint', 50, 0, 100], ['vignetteFeather', 50, 0, 100],
      ['vignetteRoundness', 0, -100, 100], ['vibrance', 0, -100, 100], ['matte', 0, 0, 0.5]]) {
      recognized ||= Number.isFinite(a[key])
      adjustments[key] = numeric(a[key], fallback, min, max)
    }
    if (typeof a.filmBase === 'string' && /^#[0-9a-f]{6}$/i.test(a.filmBase)) {
      adjustments.filmBase = a.filmBase
      recognized = true
    }
    if (a.hsl && typeof a.hsl === 'object') {
      adjustments.hsl = Object.fromEntries(channels.map(key => [key, {
        hue: numeric(a.hsl[key]?.hue, 0, -180, 180),
        saturation: numeric(a.hsl[key]?.saturation),
        luminance: numeric(a.hsl[key]?.luminance),
      }]))
      recognized = true
    }
    if (a.colorGrading && typeof a.colorGrading === 'object') {
      const grade = a.colorGrading
      adjustments.grade = {
        balance: numeric(grade.balance),
        blending: numeric(grade.blending, 50, 0, 100),
        ...Object.fromEntries(tones.map(key => [key, {
          hue: numeric(grade[key]?.hue ?? grade[key]?.h, 0, 0, 360),
          saturation: numeric(grade[key]?.saturation ?? grade[key]?.s, 0, 0, 100),
          luminance: numeric(grade[key]?.luminance ?? grade[key]?.lum),
        }])),
      }
      recognized = true
    }
    adjustments.curves = Object.fromEntries(curveNames.map(key => [key, cleanCurve(a.curves?.[key])]))
    recognized ||= Object.values(adjustments.curves).some(Boolean)
    const omitted = ['clarity', 'dehaze', 'structure', 'sharpness', 'lumaNoiseReduction', 'colorNoiseReduction',
      'chromaticAberrationBlueYellow', 'chromaticAberrationRedCyan'].filter(key => Number(a[key]))
    if (a.enableNegativeConversion) omitted.push('negative conversion')
    if (a.lutName || a.lutPath || a.lutSize) omitted.push('external LUT')
    if (recognized) presets.push({
      name: typeof root.name === 'string' && root.name.trim() ? root.name.trim() : filename.replace(/\.rrpreset$/i, ''),
      adjustments, omitted,
    })
  }
  if (!presets.length) throw new Error('No supported RapidRAW adjustments were found in this file.')
  return presets
}
