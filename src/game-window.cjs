// Only public Win32 window attributes. Never open the game process.
const koffi = require('koffi')
const user = koffi.load('user32.dll')
const foreground = user.func('uintptr_t __stdcall GetForegroundWindow()')
const className = user.func('int __stdcall GetClassNameW(uintptr_t, void *, int)')
const title = user.func('int __stdcall GetWindowTextW(uintptr_t, void *, int)')
const getRect = user.func('int __stdcall GetClientRect(uintptr_t, void *)')
const toScreen = user.func('int __stdcall ClientToScreen(uintptr_t, void *)')

function stringOf(read, handle) {
  const bytes = Buffer.alloc(512)
  return bytes.toString('utf16le', 0, read(handle, bytes, 256) * 2).trim()
}

function gameRect(handle = foreground()) {
  if (!handle || stringOf(className, handle) !== 'CryENGINE' ||
      !/^Star Citizen\b/i.test(stringOf(title, handle))) return null
  const rect = Buffer.alloc(16)
  if (!getRect(handle, rect) || !toScreen(handle, rect)) return null
  const [x,y,width,height] = [0,4,8,12].map(i => rect.readInt32LE(i))
  return width > 0 && height > 0 ? { x,y,width,height } : null
}

module.exports = { gameRect }
