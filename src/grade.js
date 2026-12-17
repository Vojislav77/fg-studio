import { channels, clamp, curveNames, tones } from './preset.js'

export function fit(width, height, edge) {
  const scale = Math.min(1, edge / Math.max(width, height))
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))]
}

export const canvas = () => typeof OffscreenCanvas === 'function'
  ? new OffscreenCanvas(1, 1)
  : document.createElement('canvas')

const unit = n => clamp(n, 0, 1)
const mix = (a, b, t) => a + (b - a) * t
const smooth = (a, b, n) => { const t = unit((n - a) / (b - a)); return t * t * (3 - 2 * t) }
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b
const linear = n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4
const srgb = n => n <= 0.0031308 ? n * 12.92 : 1.055 * n ** (1 / 2.4) - 0.055
const side = 33

function hueRGB(h) {
  const channel = n => {
    const k = (n + 12 + h / 30) % 12
    return .5 - .5 * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [channel(0), channel(8), channel(4)]
}

function hslToRGB(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s
  return hueRGB(h).map(primary => l + c * (primary - 0.5))
}

function applyHSL(r, g, b, hsl) {
  const high = Math.max(r, g, b)
  const low = Math.min(r, g, b)
  const span = high - low
  if (span < 0.0001) return [r, g, b]
  const hue = ((high === r ? (g - b) / span : high === g ? 2 + (b - r) / span : 4 + (r - g) / span) * 60 + 360) % 360
  const light = (high + low) / 2
  const sat = span / (1 - Math.abs(2 * light - 1))
  const anchors = [0, 30, 60, 120, 180, 240, 280, 320, 360]
  let band = 0
  while (hue >= anchors[band + 1]) band++
  const t = smooth(anchors[band], anchors[band + 1], hue)
  const a = hsl[channels[band]]
  const z = hsl[channels[(band + 1) % channels.length]]
  const value = key => mix(a?.[key] ?? 0, z?.[key] ?? 0, t)
  return hslToRGB((hue + value('hue') + 360) % 360,
    unit(sat * (1 + value('saturation') / 100)), unit(light + value('luminance') * sat / 150))
}

function curveTable(points) {
  if (!points) return null
  let segment = 0
  return Float32Array.from({ length: 256 }, (_, x) => {
    while (segment < points.length - 2 && x > points[segment + 1][0]) segment++
    const [a, b] = [points[segment], points[segment + 1]]
    return mix(a[1], b[1], unit((x - a[0]) / (b[0] - a[0]))) / 255
  })
}

function curveAt(table, n) {
  if (!table) return n
  const i = unit(n) * 255
  return mix(table[Math.floor(i)], table[Math.ceil(i)], i % 1)
}

export function gradingLUT(a) {
  const lut = new Uint8Array(side ** 3 * 4)
  const curves = Object.fromEntries(curveNames.map(key => [key, curveTable(a.curves?.[key])]))
  const warm = a.temperature / 100
  const tint = a.tint / 100
  const gains = [1 + warm * .22 + tint * .08, 1 - tint * .16, 1 - warm * .28 + tint * .09]
  const exposure = 2 ** a.exposure
  const contrast = 2 ** (a.contrast / 100)
  const film = a.filmBase ? a.filmBase.slice(1).match(/../g).map(v => parseInt(v, 16) / 255) : null
  const gradeColors = tones.map(t => hueRGB(a.grade?.[t]?.hue ?? 0))
  const input = Array.from({ length: side }, (_, i) => linear(i / (side - 1)) * exposure)
  let index = 0
  for (let bi = 0; bi < side; bi++) for (let gi = 0; gi < side; gi++) for (let ri = 0; ri < side; ri++) {
    let r = srgb(input[ri] * gains[0])
    let g = srgb(input[gi] * gains[1])
    let b = srgb(input[bi] * gains[2])
    let y = luma(r, g, b)
    const tonal = (y - .45) * (contrast - 1)
      + a.shadows * .0027 * (1 - smooth(0, .62, y)) * smooth(0, .17, y)
      + a.highlights * .0025 * smooth(.32, .95, y)
      + a.blacks * .0020 * (1 - smooth(0, .37, y))
      + a.whites * .0025 * smooth(.61, 1, y)
      + (a.matte ?? 0) * (1 - smooth(0, .40, y))
    r = unit(r + tonal)
    g = unit(g + tonal)
    b = unit(b + tonal)
    if (a.hsl) [r, g, b] = applyHSL(r, g, b, a.hsl)
    y = luma(r, g, b)
    const saturation = 1 + (a.saturation + (a.vibrance ?? 0) * (1 - (Math.max(r, g, b) - Math.min(r, g, b)))) / 100
    const delta = curveAt(curves.luma, y) - y
    let color = [r, g, b].map((v, i) => curveAt(curves[curveNames[i + 1]], mix(y, v, saturation) + delta))
    if (film) color = color.map((v, i) => v + (film[i] - .5) * .069 * smooth(.16, .85, y))
    if (a.grade) {
      const center = unit(y + a.grade.balance / 300)
      const blend = .14 + a.grade.blending * .0029
      const weights = [1 - smooth(0, .30 + blend, center),
        1 - smooth(.03, .23 + blend, Math.abs(center - .5)), smooth(.70 - blend, 1, center)]
      for (let j = 0; j < tones.length; j++) {
        const tone = a.grade[tones[j]]
        color = color.map((v, i) => v + weights[j] * ((gradeColors[j][i] - .5) * tone.saturation * .0022 + tone.luminance * .002))
      }
    }
    for (const v of color) lut[index++] = Math.round(unit(v) * 255)
    lut[index++] = 255
  }
  return lut
}

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0, 1);
}`

const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D source;
uniform highp sampler3D colorLUT;
uniform vec4 effects;
uniform vec4 shape;
uniform vec2 resolution;
in vec2 uv;
out vec4 pixel;
float noise(vec2 p) {
  uvec2 n = uvec2(p);
  uint h = (n.x * 747796405u) ^ (n.y * 2891336453u);
  h = (h ^ (h >> 16u)) * 2246822519u;
  return float(h & 65535u) / 65535.0 - .5;
}
void main() {
  vec4 original = texture(source, uv);
  vec3 color = texture(colorLUT, original.rgb * (32.0 / 33.0) + .5 / 33.0).rgb;
  vec2 point = uv * 2.0 - 1.0;
  point.y *= shape.z;
  float edge = smoothstep(shape.x, shape.y, length(point) * .72);
  vec2 position = uv * resolution * (1600.0 / max(resolution.x, resolution.y));
  float grain = mix(noise(floor(position / effects.z)), noise(floor(position)), effects.w);
  float vig = edge * effects.y;
  color = vig < 0.0 ? color * max(0.0, 1.0 + vig) : color + vec3(vig);
  float lum = dot(clamp(color, 0.0, 1.0), vec3(0.2126, 0.7152, 0.0722));
  float grainMask = 0.25 + 0.75 * clamp(4.0 * lum * (1.0 - lum), 0.0, 1.0);
  color += vec3(grain * shape.w * grainMask);
  pixel = vec4(mix(original.rgb, clamp(color, 0.0, 1.0), effects.x), original.a);
}`

function compile(gl, kind, text) {
  const shader = gl.createShader(kind)
  gl.shaderSource(shader, text)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
  return shader
}

function makeGL() {
  const surface = canvas()
  const gl = surface.getContext('webgl2', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true })
  if (!gl) return null
  const program = gl.createProgram()
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const uniform = name => gl.getUniformLocation(program, name)
  const textures = [gl.TEXTURE_2D, gl.TEXTURE_3D].map((target, i) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    const texture = gl.createTexture()
    gl.bindTexture(target, texture)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (i) gl.texParameteri(target, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE)
    return texture
  })
  gl.uniform1i(uniform('source'), 0)
  gl.uniform1i(uniform('colorLUT'), 1)
  const locations = ['effects', 'shape', 'resolution'].map(uniform)
  let lastSource
  let lastLUT
  return {
    draw(source, lut, e, shape) {
      const { width, height } = source
      if (gl.isContextLost() || width > gl.getParameter(gl.MAX_TEXTURE_SIZE) || height > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return null
      if (surface.width !== width || surface.height !== height) {
        surface.width = width
        surface.height = height
        gl.viewport(0, 0, width, height)
      }
      if (lastSource !== source) {
        gl.activeTexture(gl.TEXTURE0)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
        lastSource = source
      }
      if (lastLUT !== lut) {
        gl.activeTexture(gl.TEXTURE1)
        gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA, side, side, side, 0, gl.RGBA, gl.UNSIGNED_BYTE, lut)
        lastLUT = lut
      }
      gl.uniform4fv(locations[0], e)
      gl.uniform4fv(locations[1], shape)
      gl.uniform2f(locations[2], width, height)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      return surface
    },
    invalidate() { lastSource = null },
    release() {
      for (const texture of textures) gl.deleteTexture(texture)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      surface.width = 1
      surface.height = 1
    },
  }
}

function noise(x, y) {
  const h = Math.imul(x, 747796405) ^ Math.imul(y, 2891336453)
  return (Math.imul(h ^ (h >>> 16), 2246822519) & 65535) / 65535 - .5
}

function drawCPU(source, ctx, lut, e, shape) {
  const { width, height } = source
  ctx.drawImage(source, 0, 0)
  const frame = ctx.getImageData(0, 0, width, height)
  const bytes = frame.data
  const max = side - 1
  const scale = 1600 / Math.max(width, height)
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) {
    const r = bytes[i] * max / 255, g = bytes[i + 1] * max / 255, b = bytes[i + 2] * max / 255
    const x0 = r | 0, y0 = g | 0, z0 = b | 0
    const dx = x0 < max ? 4 : 0, dy = y0 < max ? side * 4 : 0, dz = z0 < max ? side ** 2 * 4 : 0
    const radius = Math.hypot((x + .5) / width * 2 - 1, ((y + .5) / height * 2 - 1) * shape[2]) * .72
    const grain = mix(noise(x * scale / e[2] | 0, y * scale / e[2] | 0), noise(x * scale | 0, y * scale | 0), e[3])
    const vig = smooth(shape[0], shape[1], radius) * e[1]
    const grainOffset = grain * shape[3] * 255
    let j = (x0 + y0 * side + z0 * side ** 2) * 4
    const rgb = [0, 0, 0]
    for (let c = 0; c < 3; c++, j++) {
      const near = mix(mix(lut[j], lut[j + dx], r - x0), mix(lut[j + dy], lut[j + dy + dx], r - x0), g - y0)
      const far = mix(mix(lut[j + dz], lut[j + dz + dx], r - x0), mix(lut[j + dz + dy], lut[j + dz + dy + dx], r - x0), g - y0)
      const base = mix(near, far, b - z0)
      rgb[c] = vig < 0 ? base * Math.max(0, 1 + vig) : base + vig * 255
    }
    const lum = luma(clamp(rgb[0], 0, 255), clamp(rgb[1], 0, 255), clamp(rgb[2], 0, 255)) / 255
    const grainMask = 0.25 + 0.75 * unit(4 * lum * (1 - lum))
    for (let c = 0; c < 3; c++) {
      bytes[i + c] = mix(bytes[i + c], clamp(rgb[c] + grainOffset * grainMask, 0, 255), e[0])
    }
  }
  ctx.putImageData(frame, 0, 0)
}

function lutSignature(a) {
  return [a.exposure, a.contrast, a.highlights, a.shadows, a.whites, a.blacks,
    a.temperature, a.tint, a.saturation, a.vibrance ?? 0, a.matte ?? 0, a.filmBase ?? ''].join('|')
}

export function createRenderer() {
  let gpu
  try { gpu = makeGL() } catch (error) { console.warn('Using Canvas 2D grading.', error) }
  let lut
  let prevSig, prevHsl, prevGrade, prevCurves
  return {
    mode: gpu ? 'WebGL2' : 'Canvas 2D',
    invalidate: () => gpu?.invalidate(),
    release: () => gpu?.release(),
    render(source, target, { adjustments: a, strength }, whiteBackground = false) {
      if (target.width !== source.width) target.width = source.width
      if (target.height !== source.height) target.height = source.height
      const ctx = target.getContext('2d', { colorSpace: 'srgb', willReadFrequently: !gpu })
      ctx.clearRect(0, 0, target.width, target.height)
      if (strength === 0) ctx.drawImage(source, 0, 0)
      else {
        const sig = lutSignature(a)
        if (!lut || sig !== prevSig || prevHsl !== a.hsl || prevGrade !== a.grade || prevCurves !== a.curves) {
          lut = gradingLUT(a)
          prevSig = sig
          prevHsl = a.hsl
          prevGrade = a.grade
          prevCurves = a.curves
        }
        const edge = .17 + (a.vignetteMidpoint ?? 50) * .0056
        const vigAmount = a.vignette < 0 ? a.vignette * .006 : a.vignette * .0038
        const effects = [strength / 100, vigAmount, .65 + (a.grainSize ?? 25) * .038,
          (a.grainRoughness ?? 50) / 100]
        const shape = [edge, edge + .10 + (a.vignetteFeather ?? 50) * .007, 1 + (a.vignetteRoundness ?? 0) * .005, a.grain * .0016]
        const graded = gpu?.draw(source, lut, effects, shape)
        if (graded) ctx.drawImage(graded, 0, 0)
        else drawCPU(source, ctx, lut, effects, shape)
      }
      if (whiteBackground) {
        ctx.globalCompositeOperation = 'destination-over'
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, target.width, target.height)
        ctx.globalCompositeOperation = 'source-over'
      }
    },
  }
}

export const photoSize = (bitmap, orientation) => orientation >= 5
  ? [bitmap.height, bitmap.width] : [bitmap.width, bitmap.height]

export const defaultTransform = () => ({
  rotate90: 0,
  straighten: 0,
  flipH: false,
  flipV: false,
  aspect: 'free',
  crop: { x: 0, y: 0, w: 1, h: 1 },
})

export const cloneTransform = t => {
  if (!t) return defaultTransform()
  return {
    rotate90: ((Math.round(t.rotate90 || 0) % 360) + 360) % 360,
    straighten: clamp(Number(t.straighten) || 0, -45, 45),
    flipH: !!t.flipH,
    flipV: !!t.flipV,
    aspect: t.aspect || 'free',
    crop: {
      x: clamp(t.crop?.x ?? 0, 0, 0.98),
      y: clamp(t.crop?.y ?? 0, 0, 0.98),
      w: clamp(t.crop?.w ?? 1, 0.02, 1),
      h: clamp(t.crop?.h ?? 1, 0.02, 1),
    },
  }
}

export function isDefaultTransform(t) {
  if (!t) return true
  const c = t.crop ?? { x: 0, y: 0, w: 1, h: 1 }
  return !(t.rotate90 % 360) && !t.straighten && !t.flipH && !t.flipV
    && Math.abs(c.x) < 1e-4 && Math.abs(c.y) < 1e-4
    && Math.abs(c.w - 1) < 1e-4 && Math.abs(c.h - 1) < 1e-4
}

export function rotatedSize(width, height, transform) {
  const rot = ((Math.round(transform?.rotate90 || 0) % 360) + 360) % 360
  return rot === 90 || rot === 270 ? [height, width] : [width, height]
}

export function transformedSize(width, height, transform) {
  const [rotW, rotH] = rotatedSize(width, height, transform)
  const crop = transform?.crop
  if (!crop) return [rotW, rotH]
  return [
    Math.max(1, Math.round(rotW * clamp(crop.w, 0.02, 1))),
    Math.max(1, Math.round(rotH * clamp(crop.h, 0.02, 1))),
  ]
}

export function drawSized(bitmap, target, edge, orientation = 1) {
  const [width, height] = photoSize(bitmap, orientation)
  const [w, h] = fit(width, height, edge)
  target.width = w
  target.height = h
  const ctx = target.getContext('2d', { colorSpace: 'srgb' })
  ctx.imageSmoothingQuality = 'high'
  const transforms = {
    2: [-1, 0, 0, 1, w, 0], 3: [-1, 0, 0, -1, w, h], 4: [1, 0, 0, -1, 0, h],
    5: [0, 1, 1, 0, 0, 0], 6: [0, 1, -1, 0, w, 0], 7: [0, -1, -1, 0, w, h],
    8: [0, -1, 1, 0, 0, h],
  }
  if (transforms[orientation]) ctx.setTransform(...transforms[orientation])
  const rotated = orientation >= 5
  ctx.drawImage(bitmap, 0, 0, rotated ? h : w, rotated ? w : h)
  ctx.resetTransform()
}

export function drawTransformed(bitmap, target, edge, orientation = 1, transform = null) {
  if (!transform || isDefaultTransform(transform)) {
    drawSized(bitmap, target, edge, orientation)
    return
  }
  const [baseW, baseH] = photoSize(bitmap, orientation)
  const rot = ((Math.round(transform.rotate90 || 0) % 360) + 360) % 360
  const [rotW, rotH] = rot === 90 || rot === 270 ? [baseH, baseW] : [baseW, baseH]
  const crop = {
    x: clamp(transform.crop?.x ?? 0, 0, 0.98),
    y: clamp(transform.crop?.y ?? 0, 0, 0.98),
    w: clamp(transform.crop?.w ?? 1, 0.02, 1),
    h: clamp(transform.crop?.h ?? 1, 0.02, 1),
  }
  crop.w = Math.min(crop.w, 1 - crop.x)
  crop.h = Math.min(crop.h, 1 - crop.y)

  const outW = Math.max(1, Math.round(rotW * crop.w))
  const outH = Math.max(1, Math.round(rotH * crop.h))
  const [tw, th] = fit(outW, outH, edge)
  target.width = tw
  target.height = th

  const ctx = target.getContext('2d', { colorSpace: 'srgb' })
  ctx.clearRect(0, 0, tw, th)
  ctx.imageSmoothingQuality = 'high'

  const scaleX = tw / (rotW * crop.w)
  const scaleY = th / (rotH * crop.h)
  const theta = clamp(Number(transform.straighten) || 0, -45, 45) * Math.PI / 180
  const absCos = Math.abs(Math.cos(theta))
  const absSin = Math.abs(Math.sin(theta))
  const zoom = absCos + absSin * Math.max(rotW / rotH, rotH / rotW)

  ctx.save()
  ctx.translate((0.5 - crop.x) * rotW * scaleX, (0.5 - crop.y) * rotH * scaleY)
  ctx.scale(scaleX, scaleY)
  if (transform.flipH || transform.flipV) ctx.scale(transform.flipH ? -1 : 1, transform.flipV ? -1 : 1)
  if (theta) {
    ctx.rotate(theta)
    ctx.scale(zoom, zoom)
  }
  if (rot) ctx.rotate(rot * Math.PI / 180)
  ctx.translate(-baseW / 2, -baseH / 2)

  const exifTransforms = {
    2: [-1, 0, 0, 1, baseW, 0], 3: [-1, 0, 0, -1, baseW, baseH], 4: [1, 0, 0, -1, 0, baseH],
    5: [0, 1, 1, 0, 0, 0], 6: [0, 1, -1, 0, baseW, 0], 7: [0, -1, -1, 0, baseW, baseH],
    8: [0, -1, 1, 0, 0, baseH],
  }
  if (exifTransforms[orientation]) ctx.transform(...exifTransforms[orientation])
  const exifRotated = orientation >= 5
  ctx.drawImage(bitmap, 0, 0, exifRotated ? baseH : baseW, exifRotated ? baseW : baseH)
  ctx.restore()
}
