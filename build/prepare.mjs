import { build } from 'esbuild'
import { Resvg } from '@resvg/resvg-js'
import { mdiStarShooting } from '@mdi/js'
import pngToIco from 'png-to-ico'
import fs from 'node:fs'

const dir = 'src/settings/'
await build({entryPoints:[dir+'view.js'],bundle:true,format:'esm',outfile:dir+'bundle.js',
  legalComments:'inline',minify:true,target:'chrome140'})
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="9" fill="#61baff"/>
  <path transform="translate(4 4)" fill="#052743" d="${mdiStarShooting}"/>
</svg>`
fs.writeFileSync(dir+'mark.svg',svg)
const images = [16,24,32,48,64,128,256].map(width =>
  new Resvg(svg,{font:{loadSystemFonts:false},fitTo:{mode:'width',value:width}}).render().asPng())
fs.writeFileSync(dir+'app.ico',await pngToIco(images))
const notices = ['THIRD_PARTY_NOTICES.txt','LICENSE','sdk/NOTICE','sdk/LICENSE']
  .map(file => fs.readFileSync(file,'utf8'))
for (const pkg of ['@mdi/js','@material/web','lit','lit-html','lit-element','@lit/reactive-element','tslib',
  '@fontsource-variable/google-sans','electron','@grpc/grpc-js','@grpc/proto-loader','koffi']) {
  const base = 'node_modules/'+pkg
  const license = fs.readdirSync(base).find(f=>/^licen[cs]e(\.(md|txt))?$/i.test(f))
  if (!license) throw new Error('Missing license for '+pkg)
  notices.push(pkg,fs.readFileSync(base+'/'+license,'utf8'))
}
fs.writeFileSync(dir+'LICENSES.txt',notices.join('\n\n'))
