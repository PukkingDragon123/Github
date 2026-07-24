/* ============================================================
   main.js — bootstrap, fixed-resolution canvas, the RAF loop.
   ============================================================ */

(function () {
  const VW = 384, VH = 216;
  const canvas = document.getElementById('game');
  canvas.width = VW;
  canvas.height = VH;

  const game = new Game(canvas);

  // --- scale canvas to fit window, keep aspect, crisp pixels ---
  function resize() {
    const pad = 0;
    const scale = Math.max(1, Math.min(
      (window.innerWidth - pad) / VW,
      (window.innerHeight - pad) / VH
    ));
    canvas.style.width = Math.floor(VW * scale) + 'px';
    canvas.style.height = Math.floor(VH * scale) + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  // --- first-gesture audio unlock + mute toggle ---
  let unlocked = false;
  function unlock() { if (!unlocked) { unlocked = true; Sound.resume(); } }
  window.addEventListener('keydown', function (e) {
    unlock();
    if (e.code === 'KeyM') {
      const m = Sound.toggleMute();
      if (!m) Sound.startMusic();
    }
  });
  window.addEventListener('pointerdown', unlock);

  // --- main loop ---
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1; // avoid spiral after tab switch

    // fixed-step updates for stable physics
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      game.update(STEP, STEP);
      Input.endFrame();
      acc -= STEP;
      steps++;
    }
    game.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // expose for debugging
  window.__game = game;
})();
