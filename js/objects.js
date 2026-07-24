/* ============================================================
   objects.js — coins, pressure plates, levers, doors, saws,
   the escape hatch (goal), and floating score popups.
   ============================================================ */

class Coin {
  constructor(x, y) {
    this.x = x; this.y = y; this.w = 8; this.h = 8;
    this.t = Math.random() * 10;
    this.baseY = y;
    this.collected = false;
  }
  update(dt, world, game) {
    this.t += dt;
    this.y = this.baseY + Math.sin(this.t * 3) * 2;
    if (this.collected) return;
    const s = game.seal;
    if (aabb(s.x, s.y, s.w, s.h, this.x - 4, this.y - 4, 8, 8)) {
      this.collected = true;
      Sound.fx.coin();
      game.addScore(25, this.x, this.y - 6, '+25');
      game.coinsCollected++;
      game.particles.burst(this.x, this.y, 6, { color: '#f4c430', speedMax: 70, grav: 120 });
    }
  }
  draw(ctx) { if (!this.collected) CoinArt.draw(ctx, this.x, this.y, this.t); }
}

class Plate {
  constructor(o) {
    this.tx = o.tx; this.ty = o.ty; this.link = o.link || 'a';
    this.x = o.tx * TS; this.y = o.ty * TS + TS - 5;
    this.w = TS; this.h = 5;
    this.active = false; this.press = 0; this.wasActive = false;
  }
  update(dt, world, game) {
    const s = game.seal;
    const b = game.ball;
    let on = false;
    // seal standing on it
    if (aabb(s.x, s.y, s.w, s.h, this.x, this.y - 2, this.w, this.h + 4) && s.y + s.h <= this.y + this.h + 2) on = true;
    // ball resting on it
    if (aabb(b.x, b.y, b.w, b.h, this.x, this.y - 2, this.w, this.h + 4)) on = true;
    this.active = on;
    game.switches[this.link] = game.switches[this.link] || on;
    this.press = approach(this.press, on ? 1 : 0, dt * 8);
    if (on && !this.wasActive) Sound.fx.switchOn();
    this.wasActive = on;
  }
  draw(ctx) {
    const x = this.x, y = this.y;
    ctx.fillStyle = '#20223a';
    ctx.fillRect(x + 1, y + 3, TS - 2, 2);
    const d = this.press * 2;
    ctx.fillStyle = this.active ? '#7fe08a' : '#c33b4a';
    ctx.fillRect(x + 2, y + d, TS - 4, 3);
    ctx.fillStyle = this.active ? '#b6f5bd' : '#e0808a';
    ctx.fillRect(x + 2, y + d, TS - 4, 1);
  }
}

class Lever {
  constructor(o) {
    this.tx = o.tx; this.ty = o.ty; this.link = o.link || 'a';
    this.x = o.tx * TS; this.y = o.ty * TS;
    this.w = TS; this.h = TS;
    this.on = !!o.start;
    this.cool = 0; this.ang = this.on ? 0.7 : -0.7;
  }
  update(dt, world, game) {
    this.cool -= dt;
    const b = game.ball;
    const s = game.seal;
    let toggle = false;
    if (this.cool <= 0) {
      if (b.dangerous && aabb(b.x, b.y, b.w, b.h, this.x, this.y, this.w, this.h)) toggle = true;
      if (Input.pressed('action') && !s.carrying && aabb(s.x, s.y, s.w, s.h, this.x - 3, this.y, this.w + 6, this.h)) toggle = true;
    }
    if (toggle) {
      this.on = !this.on; this.cool = 0.4; Sound.fx.switchOn();
      game.particles.burst(this.x + TS / 2, this.y + TS / 2, 6, { color: '#ffe066', speedMax: 70 });
    }
    this.ang = approach(this.ang, this.on ? 0.7 : -0.7, dt * 12);
    game.switches[this.link] = game.switches[this.link] || this.on;
  }
  draw(ctx) {
    const cx = this.x + TS / 2, by = this.y + TS - 2;
    ctx.fillStyle = '#2a2936';
    ctx.fillRect(this.x + 3, by - 2, TS - 6, 4);
    ctx.strokeStyle = '#8f8ea8'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, by - 2);
    ctx.lineTo(cx + Math.sin(this.ang) * 7, by - 2 - Math.cos(this.ang) * 9);
    ctx.stroke();
    ctx.fillStyle = this.on ? '#7fe08a' : '#c33b4a';
    circleFill(ctx, cx + Math.sin(this.ang) * 7, by - 2 - Math.cos(this.ang) * 9, 2.2);
  }
}

class Door {
  constructor(o, world) {
    this.tx = o.tx; this.ty = o.ty; this.hTiles = o.h || 3;
    this.link = o.link || 'a';
    this.invert = !!o.invert;
    this.world = world;
    this.open = 0;      // 0 closed, 1 fully open
    this.x = o.tx * TS; this.y = o.ty * TS;
    this.w = TS; this.h = this.hTiles * TS;
  }
  update(dt, world, game) {
    let sw = !!game.switches[this.link];
    if (this.invert) sw = !sw;
    const target = sw ? 1 : 0;
    this.open = approach(this.open, target, dt * 3.5);
    // solid when not (mostly) open
    const solid = this.open < 0.75;
    for (let i = 0; i < this.hTiles; i++) world.setDoorSolid(this.tx, this.ty + i, solid);
  }
  draw(ctx) {
    const off = this.open * (this.h - 3);
    ctx.save();
    // frame
    ctx.fillStyle = '#20223a';
    ctx.fillRect(this.x - 1, this.y - 2, this.w + 2, 2);
    // door body slides up
    const top = this.y - off;
    for (let i = 0; i < this.hTiles; i++) {
      const yy = top + i * TS;
      if (yy + TS < this.y - 2) continue;
      ctx.fillStyle = '#5c6076';
      ctx.fillRect(this.x + 1, yy, TS - 2, TS - 1);
      ctx.fillStyle = '#8b8fa3';
      ctx.fillRect(this.x + 1, yy, TS - 2, 2);
      ctx.fillStyle = '#3b3a4d';
      ctx.fillRect(this.x + 3, yy + 4, TS - 6, 2);
      ctx.fillStyle = '#d9a533';
      ctx.fillRect(this.x + TS / 2 - 1, yy + TS / 2 - 1, 2, 2);
    }
    ctx.restore();
  }
}

class Saw {
  constructor(o) {
    this.ax = o.ax * TS + TS / 2; this.ay = o.ay * TS + TS / 2;
    this.bx = o.bx * TS + TS / 2; this.by = o.by * TS + TS / 2;
    this.speed = o.speed || 1;   // cycles factor
    this.r = o.r || 8;
    this.t = 0;
    this.x = this.ax; this.y = this.ay;
    this.rot = 0;
  }
  update(dt, world, game) {
    this.t += dt * this.speed;
    const k = (Math.sin(this.t) + 1) / 2;
    this.x = lerp(this.ax, this.bx, k);
    this.y = lerp(this.ay, this.by, k);
    this.rot += dt * 12;
    const s = game.seal;
    if (!s.isDead && s.invuln <= 0 &&
        dist2(this.x, this.y, s.cx, s.cy) < (this.r + 6) * (this.r + 6)) {
      s.hurt(this.x, game);
    }
  }
  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.fillStyle = '#c7d4e6';
    const n = 8;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU, a1 = ((i + 0.5) / n) * TAU;
      ctx.lineTo(Math.cos(a0) * this.r, Math.sin(a0) * this.r);
      ctx.lineTo(Math.cos(a1) * (this.r + 3), Math.sin(a1) * (this.r + 3));
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8595ad';
    circleFill(ctx, 0, 0, this.r * 0.55);
    ctx.fillStyle = '#20223a';
    circleFill(ctx, 0, 0, 1.6);
    ctx.restore();
  }
}

class Exit {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.zx = x - TS * 0.5; this.zy = y - TS * 0.5;
    this.zw = TS * 2; this.zh = TS * 2;
    this.t = 0;
  }
  contains(e) {
    const ecx = e.x + e.w / 2, ecy = e.y + e.h / 2;
    return ecx > this.zx && ecx < this.zx + this.zw && ecy > this.zy && ecy < this.zy + this.zh;
  }
  update(dt) { this.t += dt; }
  draw(ctx) {
    const cx = this.x + TS / 2, cy = this.y + TS;
    // glowing escape hatch (getaway hole in the ice / hatch)
    const pulse = 0.5 + Math.sin(this.t * 3) * 0.2;
    ctx.save();
    ctx.globalAlpha = 0.35 * pulse + 0.2;
    ctx.fillStyle = '#7fe0c0';
    circleFill(ctx, cx, cy, 16);
    ctx.restore();
    // hatch ring
    ctx.fillStyle = '#20223a';
    ellipseFill(ctx, cx, cy + 6, 13, 6);
    ctx.fillStyle = '#122a2a';
    ellipseFill(ctx, cx, cy + 6, 10, 4.5);
    // ladder / arrow
    ctx.fillStyle = '#7fe0c0';
    for (let i = 0; i < 3; i++) {
      const yy = cy - 6 - i * 5 - (this.t * 12 % 5);
      ctx.globalAlpha = 1 - i * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx - 4, yy); ctx.lineTo(cx, yy - 4); ctx.lineTo(cx + 4, yy);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // sign
    ctx.fillStyle = '#7fe0c0';
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', cx, cy - 26);
  }
}

class ScorePopup {
  constructor(x, y, text, color) {
    this.x = x; this.y = y; this.text = text; this.color = color || '#ffe066';
    this.life = 0.9; this.max = 0.9;
  }
  update(dt) { this.life -= dt; this.y -= dt * 22; return this.life > 0; }
  draw(ctx) {
    ctx.globalAlpha = clamp(this.life / this.max, 0, 1);
    ctx.fillStyle = this.color;
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(this.text, this.x, this.y);
    ctx.globalAlpha = 1;
  }
}
