const { gameRect } = require('./game-window.cjs')
const keyState = require('koffi').load('user32.dll').func('int16_t __stdcall GetAsyncKeyState(int)')

// The game may be foreground without Electron receiving a global shortcut.
// Only sample this one chord while its own window is active.
function replayPressed() {
  return !!gameRect() && keyState(0x11) < 0 && keyState(0x12) < 0 && keyState(0x77) < 0
}

function watchReplayKey(repeat, pressed = replayPressed) {
  let held = false
  const timer = setInterval(() => {
    const down = pressed()
    const fire = down && !held
    held = down
    if (fire) repeat()
  }, 16)
  return () => clearInterval(timer)
}

module.exports = { watchReplayKey }
