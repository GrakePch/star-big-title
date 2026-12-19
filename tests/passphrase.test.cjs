const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { PassphraseCache } = require('../src/passphrase.cjs')

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'title-cache-'))
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}))
  return dir
}

test('encryption failure leaves no plaintext or damaged replacement', async t => {
  const dir = tempDir(t)
  const cache = new PassphraseCache(dir, { isAsyncEncryptionAvailable:async () => false })
  await cache.save('dummy')
  assert.deepEqual(fs.readdirSync(dir),[])
  assert.ok(cache.warning)
  fs.writeFileSync(cache.file,'original')
  const previous = new PassphraseCache(dir,{
    isAsyncEncryptionAvailable:async () => true,
    encryptStringAsync:async () => { throw Error('dummy') },
    decryptStringAsync:async () => { throw Error('dummy') },
  })
  await previous.save('dummy')
  assert.ok(previous.saved)
  assert.equal(fs.readFileSync(cache.file,'utf8'),'original')
  assert.equal(await previous.read(),undefined)
  assert.ok(!previous.warning.includes('dummy'))
  previous.forget()
  assert.ok(!previous.saved)
})

test('forget wins against an unfinished save', async t => {
  const dir = tempDir(t)
  const cache = new PassphraseCache(dir,{
    isAsyncEncryptionAvailable:async () => true,
    encryptStringAsync:async () => Buffer.from('ciphertext'),
  })
  const save = cache.save('dummy')
  cache.forget()
  await save
  assert.deepEqual(fs.readdirSync(dir),[])
  assert.ok(!cache.saved)
})
