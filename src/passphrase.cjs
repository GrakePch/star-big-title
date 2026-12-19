const fs = require('node:fs')
const path = require('node:path')

// Only the main process handles the encrypted file and its decrypted value.
class PassphraseCache {
  constructor(dir, storage) {
    this.file = path.join(dir, 'telemetry-passphrase.bin')
    this.storage = storage
    this.saved = fs.existsSync(this.file)
    this.version = 0
    this.warning = ''
  }

  async read() {
    const version = this.version
    try {
      const { result } = await this.storage.decryptStringAsync(fs.readFileSync(this.file))
      if (version === this.version) return result
    } catch {
      if (version === this.version) this.warning = '无法读取已保存的口令，请重新粘贴或清除口令。'
    }
  }

  async save(secret) {
    const version = ++this.version
    const temp = this.file + '.tmp'
    try {
      if (!await this.storage.isAsyncEncryptionAvailable()) throw Error('Encryption unavailable')
      const encrypted = await this.storage.encryptStringAsync(secret)
      if (version !== this.version) return
      fs.writeFileSync(temp, encrypted, { mode:0o600 })
      fs.renameSync(temp, this.file)
      this.saved = true
      this.warning = ''
    } catch {
      if (version !== this.version) return
      this.warning = '未能加密保存新口令，原有缓存未更改。'
      try { fs.rmSync(temp, { force:true }) } catch {}
    }
  }

  forget() {
    ++this.version
    try {
      fs.rmSync(this.file, { force:true })
      this.saved = false
      this.warning = ''
      fs.rmSync(this.file + '.tmp', { force:true })
    } catch {
      this.warning = '未能清除口令，请检查文件权限。'
    }
  }
}

module.exports = { PassphraseCache }
