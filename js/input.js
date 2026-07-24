/* ============================================================
   input.js — keyboard + gamepad-ish input with buffering
   ============================================================ */

const Input = (function () {
  const down = new Set();       // keys currently held
  const pressed = new Set();    // keys pressed this frame
  const released = new Set();    // keys released this frame

  // Logical actions -> physical keys
  const bindings = {
    left:   ['ArrowLeft', 'KeyA'],
    right:  ['ArrowRight', 'KeyD'],
    up:     ['ArrowUp', 'KeyW'],
    down:   ['ArrowDown', 'KeyS'],
    jump:   ['Space', 'KeyW', 'ArrowUp', 'KeyK'],
    roll:   ['ShiftLeft', 'ShiftRight', 'KeyL'],
    action: ['KeyJ', 'KeyE', 'Enter'],   // grab / throw
    pause:  ['KeyP', 'Escape'],
    restart:['KeyR'],
    confirm:['Space', 'Enter', 'KeyJ'],
  };

  function code(e) { return e.code; }

  window.addEventListener('keydown', function (e) {
    // prevent scrolling on arrows/space
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    if (!down.has(e.code)) pressed.add(e.code);
    down.add(e.code);
  }, { passive: false });

  window.addEventListener('keyup', function (e) {
    down.delete(e.code);
    released.add(e.code);
  });

  window.addEventListener('blur', function () { down.clear(); });

  function anyDown(codes) { for (const c of codes) if (down.has(c)) return true; return false; }
  function anyPressed(codes) { for (const c of codes) if (pressed.has(c)) return true; return false; }
  function anyReleased(codes) { for (const c of codes) if (released.has(c)) return true; return false; }

  return {
    held:     (a) => anyDown(bindings[a]),
    pressed:  (a) => anyPressed(bindings[a]),
    released: (a) => anyReleased(bindings[a]),
    // clear per-frame sets (call at end of frame)
    endFrame() { pressed.clear(); released.clear(); },
    // -1 / 0 / 1 horizontal axis
    axisX() { return (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0); },
    axisY() { return (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0); },
    anyKeyPressed() { return pressed.size > 0; },
  };
})();
