import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const bundles = await build({
  build: {
    write: false,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
  },
})
const outputs = (Array.isArray(bundles) ? bundles : [bundles]).flatMap(bundle => bundle.output)
const page = outputs.find(output => output.fileName === 'index.html')
const entry = outputs.find(output => output.type === 'chunk' && output.isEntry)
const style = outputs.find(output => output.fileName.endsWith('.css'))
const favicon = outputs.find(output => output.type === 'asset' && /\/studio-mark-.+\.png$/.test(output.fileName))

if (!page || !entry || !style || !favicon || outputs.length !== 4) {
  throw new Error('Expected one portable page, one JavaScript bundle, one stylesheet, and one favicon.')
}

const html = String(page.source)
const scriptTag = `<script type="module" crossorigin src="./${entry.fileName}"></script>`
const styleTag = `<link rel="stylesheet" crossorigin href="./${style.fileName}">`
const faviconPath = `href="./${favicon.fileName}"`
if (!html.includes(scriptTag) || !html.includes(styleTag) || !html.includes(faviconPath)) {
  throw new Error('Could not find the script, stylesheet, and favicon in the portable template.')
}

const script = entry.code.replace(/<\/script/gi, '<\\/script')
const scriptHash = createHash('sha256').update(script).digest('base64')
const policy = `default-src 'none'; script-src 'sha256-${scriptHash}'; style-src 'unsafe-inline'; img-src blob: data:; connect-src data:; worker-src blob: data:; base-uri 'none'; form-action 'none'`
const standalone = html
  .replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]*/, (_match, start) => start + policy)
  .replace(/\s*<script id="open-local">[^<]*<\/script>/, '')
  .replace(/\s*<link rel="manifest"[^>]*>/, '')
  .replace(/<p id="open-local-link">[^]*?<\/p>/, '<noscript>Enable JavaScript to open FG Studio.</noscript>')
  .replace(faviconPath, `href="data:image/png;base64,${Buffer.from(favicon.source).toString('base64')}"`)
  .replace(scriptTag, () => `<script type="module">${script}</script>`)
  .replace(styleTag, () => `<style>${style.source}</style>`)

const target = new URL('../portable/index.html', import.meta.url)
await mkdir(new URL('.', target), { recursive: true })
await writeFile(target, standalone)
console.log(`Portable app written to portable/index.html (${Math.round(Buffer.byteLength(standalone) / 1024)} KiB).`)
