import { build } from 'esbuild'
import { Resvg } from '@resvg/resvg-js'
import pngToIco from 'png-to-ico'
import fs from 'node:fs'

const dir = 'src/settings/'
await build({
  entryPoints: [dir + 'view.js'],
  bundle: true,
  format: 'esm',
  outfile: dir + 'bundle.js',
  legalComments: 'inline',
  minify: true,
  target: 'chrome140',
})

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="7" fill="#070b12" stroke="#7dd3fc" stroke-width="1.4"/>
  <circle cx="16" cy="16" r="10.2" fill="none" stroke="#7dd3fc" stroke-width="1.4" stroke-dasharray="14 6"/>
  <path d="M16 7.5 L21.8 21.5 L16 18.6 L10.2 21.5 Z" fill="#c8c8c8" stroke="#7dd3fc" stroke-width="0.9"/>
</svg>`
fs.writeFileSync(dir + 'mark.svg', svg)

const images = [16, 24, 32, 48, 64, 128, 256].map(width =>
  new Resvg(svg, { font: { loadSystemFonts: false }, fitTo: { mode: 'width', value: width } }).render().asPng()
)
fs.writeFileSync(dir + 'app.ico', await pngToIco(images))

const notices = ['THIRD_PARTY_NOTICES.txt', 'LICENSE', 'sdk/NOTICE', 'sdk/LICENSE']
  .filter(file => fs.existsSync(file))
  .map(file => fs.readFileSync(file, 'utf8'))

for (const pkg of ['electron', '@grpc/grpc-js', '@grpc/proto-loader', 'koffi', 'three']) {
  const base = 'node_modules/' + pkg
  if (!fs.existsSync(base)) continue
  const license = fs.readdirSync(base).find(f => /^licen[cs]e(\.(md|txt))?$/i.test(f))
  if (license) notices.push(pkg, fs.readFileSync(base + '/' + license, 'utf8'))
}
fs.writeFileSync(dir + 'LICENSES.txt', notices.join('\n\n'))
