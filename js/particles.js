/* ============================================================
   particles.js — lightweight particle system for juice
   ============================================================ */

class Particles {
  constructor() { this.list = []; }

  spawn(opts) {
    this.list.push(Object.assign({
      x: 0, y: 0, vx: 0, vy: 0, life: 0.5, maxLife: 0.5,
      size: 2, color: '#fff', grav: 0, drag: 0.98, shape: 'rect',
      rot: 0, vrot: 0, fade: true,
    }, opts));
  }

  burst(x, y, n, o) {
    o = o || {};
    for (let i = 0; i < n; i++) {
      const a = o.dir != null ? o.dir + rand(-(o.spread || 1), (o.spread || 1))
                              : rand(0, TAU);
      const spd = rand(o.speedMin || 20, o.speedMax || 80);
      this.spawn({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        life: rand(o.lifeMin || 0.3, o.lifeMax || 0.7),
        maxLife: 0.7, size: o.size || rand(1, 2.5),
        color: o.color || '#fff', grav: o.grav != null ? o.grav : 120,
        drag: o.drag != null ? o.drag : 0.94, shape: o.shape || 'rect',
        vrot: rand(-8, 8),
      });
    }
  }

  // decorative drifting snow (screen-space)
  spawnSnow(w, h) {
    this.spawn({
      x: rand(0, w), y: -2, vx: rand(-6, 6), vy: rand(8, 20),
      life: 20, maxLife: 20, size: rand(1, 2), color: '#dfeaff',
      grav: 0, drag: 1, shape: 'snow', screen: true, wob: rand(0, TAU),
    });
  }

  star(x, y) {
    this.spawn({
      x, y, vx: rand(-10, 10), vy: rand(-30, -50), life: 0.6, maxLife: 0.6,
      size: 2.5, color: '#ffe066', grav: 60, shape: 'star', vrot: rand(-10, 10),
    });
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) { this.list.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      p.vx *= p.drag; p.vy *= p.drag;
      if (p.shape === 'snow') {
        p.wob += dt * 2;
        p.x += (p.vx + Math.sin(p.wob) * 8) * dt;
        p.y += p.vy * dt;
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      p.rot += p.vrot * dt;
    }
  }

  // draw world-space particles (call inside camera transform)
  drawWorld(ctx) {
    for (const p of this.list) {
      if (p.screen) continue;
      this._draw(ctx, p);
    }
  }
  // draw screen-space particles (call outside camera transform)
  drawScreen(ctx) {
    for (const p of this.list) {
      if (!p.screen) continue;
      this._draw(ctx, p);
    }
  }

  _draw(ctx, p) {
    const a = p.fade ? clamp(p.life / p.maxLife, 0, 1) : 1;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.shape === 'rect' || p.shape === 'snow') {
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else if (p.shape === 'circle') {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
    } else if (p.shape === 'star') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillRect(-p.size, -0.5, p.size * 2, 1);
      ctx.fillRect(-0.5, -p.size, 1, p.size * 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  clear() { this.list.length = 0; }
}
