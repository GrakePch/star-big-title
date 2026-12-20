const assert = require('node:assert/strict')
const asar = require('@electron/asar')
const path = require('node:path')
const file = path.resolve(process.argv[2] || 'dist','win-unpacked/resources/app.asar')
const files = asar.listPackage(file).map(p=>p.replaceAll('\\','/'))
const manifest = JSON.parse(asar.extractFile(file,'package.json'))
assert.equal(manifest.main,'src/release.cjs')
assert.equal(manifest.productName,'Star Big Title')
assert.equal(manifest.license,'MIT')
const notices = asar.extractFile(file,path.join('src','settings','LICENSES.txt')).toString('utf8')
for (const name of ['LICENSE','THIRD_PARTY_NOTICES.txt','sdk/NOTICE','sdk/LICENSE']) {
  const text = require('node:fs').readFileSync(name,'utf8')
  assert.equal(asar.extractFile(file,path.normalize(name)).toString('utf8'),text)
  assert.ok(notices.includes(text),name)
}
const forbidden = /^\/(?:\.agents|recordings|tests|build|release)\/|(?:passphrase\.bin|\.jsonl|\.csv|settings\.json)$/i
assert.deepEqual(files.filter(p=>forbidden.test(p)),[])
const inputs = require('../build/windows.cjs').files.filter(pattern=>pattern.startsWith('src/'))
for (const file of files.filter(p=>p.startsWith('/src/') && p.includes('.'))) {
  assert.ok(inputs.some(pattern=>path.posix.matchesGlob(file.slice(1),pattern)),file)
}
for (const path of ['src/settings/bundle.js','src/overlay.html','src/release.cjs','src/title-options.cjs',
  'src/settings/LICENSES.txt','sdk/LICENSE','sdk/NOTICE','src/data/locations.json','src/stream.cjs','src/quantum-zoom.cjs']) {
  assert.ok(files.includes('/'+path),path)
}
assert.ok(files.some(p=>p.endsWith('/koffi.node')))
assert.deepEqual(files.filter(p=>/\.(wav|mp3|ogg|flac)$/i.test(p)),['/src/arrival.wav'])
const cue = path.join('src','arrival.wav')
assert.ok(asar.extractFile(file,cue).equals(require('node:fs').readFileSync(cue)))
assert.ok(!files.includes('/src/settings/horizon.png'))
for (const name of ['mark.svg','app.ico','crusader.webp']) {
  const asset = path.join('src','settings',name)
  assert.ok(asar.extractFile(file,asset).equals(require('node:fs').readFileSync(asset)),asset)
}
assert.ok(asar.extractFile(file,path.join('src','settings','mark.svg')).includes(require('@mdi/js').mdiStarShooting))
console.log('Verified release entry, runtime files, licenses and exclusions')
