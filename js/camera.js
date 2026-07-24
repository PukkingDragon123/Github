/* ============================================================
   camera.js — smooth follow camera with look-ahead + shake
   ============================================================ */

class Camera {
  constructor(vw, vh) {
    this.x = 0; this.y = 0;
    this.vw = vw; this.vh = vh;
    this.shakeT = 0; this.shakeMag = 0;
    this.ox = 0; this.oy = 0; // shake offset
  }

  shake(mag, dur) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = Math.max(this.shakeT, dur);
  }

  follow(target, world, dt, lookAhead) {
    const tx = target.x + target.w / 2 + (lookAhead || 0);
    const ty = target.y + target.h / 2;
    const goalX = tx - this.vw / 2;
    const goalY = ty - this.vh / 2 - 8;
    // smooth
    this.x = lerp(this.x, goalX, 1 - Math.pow(0.001, dt));
    this.y = lerp(this.y, goalY, 1 - Math.pow(0.0015, dt));
    // clamp
    this.x = clamp(this.x, 0, Math.max(0, world.w - this.vw));
    this.y = clamp(this.y, 0, Math.max(0, world.h - this.vh));

    // shake
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const m = this.shakeMag * (this.shakeT > 0 ? 1 : 0);
      this.ox = rand(-m, m);
      this.oy = rand(-m, m);
      if (this.shakeT <= 0) { this.ox = 0; this.oy = 0; this.shakeMag = 0; }
    } else { this.ox = 0; this.oy = 0; }
  }

  get renderX() { return Math.round(this.x + this.ox); }
  get renderY() { return Math.round(this.y + this.oy); }

  apply(ctx) { ctx.translate(-this.renderX, -this.renderY); }
}
