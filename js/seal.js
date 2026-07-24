/* ============================================================
   seal.js — the hero. Smooth accel-based movement with coyote
   time + jump buffering, plus slide, roll, air-spin, belly-flop,
   and carry/throw of the money ball.
   ============================================================ */

const SEAL = {
  GRAV: 900, MAX_FALL: 500,
  MAX_RUN: 108, MAX_ROLL: 158,
  ACCEL_G: 800, ACCEL_A: 540,
  FRICTION: 720, SLIDE_FRIC: 85, ROLL_FRIC: 50,
  JUMP_V: 288, JUMP_CUT: 0.45,
  COYOTE: 0.11, BUFFER: 0.12,
  BELLY_V: 470, SLIDE_BOOST: 46, SLIDE_MIN: 26,
  CARRY_RUN: 0.82, CARRY_JUMP: 0.92,
  INVULN: 1.1, HURT_TIME: 0.34,
  THROW_POWER: 305,
  H_STAND: 12, H_LOW: 8, H_BELLY: 9, W: 14,
};

class Seal {
  constructor(x, y) {
    this.w = SEAL.W; this.h = SEAL.H_STAND;
    this.spawnX = x; this.spawnY = y;
    this.reset();
  }

  reset() {
    this.x = this.spawnX; this.y = this.spawnY;
    this.vx = 0; this.vy = 0;
    this.facing = 1;
    this.mode = 'NORMAL';         // NORMAL SLIDE ROLL SPIN BELLY HURT DEAD
    this.h = SEAL.H_STAND;
    this.grounded = false;
    this.coyote = 0; this.jumpBuffer = 0; this.jumpCut = true;
    this.invuln = 0; this.stateTimer = 0; this.spinTimer = 0;
    this.maxHearts = 4;
    this.hearts = this.maxHearts;
    this.carrying = false;
    this.dead = false; this.deathTimer = 0;
    this.rollAngle = 0;
    this.t = 0; this.animT = 0;
    this.sx = 1; this.sy = 1;
    this.blink = false; this.blinkTimer = rand(1.5, 4);
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get isDead() { return this.dead; }

  get isDamaging() {
    if (this.mode === 'SPIN') return true;
    if (this.mode === 'ROLL' && Math.abs(this.vx) > 55) return true;
    if (this.mode === 'BELLY') return true;
    return false;
  }

  /* ---------------- update ---------------- */
  update(dt, world, game) {
    this.t += dt; this.animT += dt;
    this.invuln -= dt; this.stateTimer -= dt;
    this.sx = approach(this.sx, 1, dt * 7);
    this.sy = approach(this.sy, 1, dt * 7);
    this.blinkTimer -= dt;
    if (this.blinkTimer < 0) { this.blink = true; if (this.blinkTimer < -0.12) { this.blink = false; this.blinkTimer = rand(1.6, 4.2); } }

    if (this.mode === 'DEAD') { this.updateDead(dt); return; }

    const grounded0 = Physics.onGround(this, world, false);
    if (grounded0) this.coyote = SEAL.COYOTE; else this.coyote -= dt;

    if (this.mode === 'HURT') {
      this.applyGravity(dt);
      this.integrate(dt, world, game, false);
      if (this.stateTimer <= 0) this.mode = 'NORMAL';
      this.updateCarry(game);
      this.updatePose(dt);
      return;
    }

    // ---- input ----
    const ax = Input.axisX();
    const up = Input.held('up');
    const down = Input.held('down');
    const rollHeld = Input.held('roll');
    const rollPressed = Input.pressed('roll');
    if (Input.pressed('jump')) this.jumpBuffer = SEAL.BUFFER; else this.jumpBuffer -= dt;
    const jumpHeld = Input.held('jump');

    if (ax !== 0 && this.mode !== 'SLIDE' && this.mode !== 'BELLY') this.facing = ax > 0 ? 1 : -1;

    if (Input.pressed('action')) this.doAction(world, game);

    // belly-flop
    if (!grounded0 && down && this.mode !== 'BELLY') this.startBelly();

    // air spin
    if (!grounded0 && rollPressed && this.mode === 'NORMAL' && !this.carrying) {
      this.mode = 'SPIN'; this.spinTimer = 0.45; Sound.fx.roll();
    }
    if (this.mode === 'SPIN') { this.spinTimer -= dt; if (this.spinTimer <= 0 || grounded0) this.tryStand(world, 'NORMAL'); }

    // slide
    if (grounded0 && down && this.mode === 'NORMAL' && !this.carrying && Math.abs(this.vx) > 45) {
      this.mode = 'SLIDE'; this.vx += this.facing * SEAL.SLIDE_BOOST; Sound.fx.slide();
      game.particles.burst(this.cx, this.y + this.h, 6, { color: '#dfeaff', dir: -Math.PI / 2, spread: 0.8, speedMax: 60, grav: 200 });
    }
    if (this.mode === 'SLIDE' && (Math.abs(this.vx) < SEAL.SLIDE_MIN || !down || !grounded0)) this.tryStand(world, 'NORMAL');

    // roll
    if (grounded0 && rollHeld && !down && !this.carrying &&
        (this.mode === 'NORMAL' || this.mode === 'ROLL') && (ax !== 0 || this.mode === 'ROLL')) {
      if (this.mode !== 'ROLL') { this.mode = 'ROLL'; Sound.fx.roll(); }
    }
    if (this.mode === 'ROLL' && (!rollHeld || this.carrying || down)) this.tryStand(world, 'NORMAL');

    // hitbox height for current mode
    this.applyHeight(world);

    // movement
    this.move(dt, ax, grounded0);

    // jump
    this.tryJump(jumpHeld, game);
    if (!jumpHeld && this.vy < 0 && !this.jumpCut && this.mode !== 'BELLY') { this.vy *= SEAL.JUMP_CUT; this.jumpCut = true; }

    // gravity + integrate
    this.applyGravity(dt);
    const dropThrough = down && grounded0;
    this.integrate(dt, world, game, dropThrough);

    // hazards
    if (this.invuln <= 0 && Physics.spikeOverlap(this, world)) this.hurt(this.cx, game);
    if (this.y > world.killY) this.die(game);

    this.updateCarry(game);

    if (this.mode === 'ROLL') this.rollAngle += (this.vx / 6.5) * dt;
    else if (this.mode === 'SPIN') this.rollAngle += this.facing * 24 * dt;

    this.updatePose(dt);
  }

  updateDead(dt) {
    this.deathTimer -= dt;
    this.vy += SEAL.GRAV * dt;
    this.y += this.vy * dt;
    this.rollAngle += dt * 9;
  }

  /* ---------------- movement helpers ---------------- */
  applyGravity(dt) {
    this.vy += SEAL.GRAV * dt;
    if (this.vy > SEAL.MAX_FALL) this.vy = SEAL.MAX_FALL;
  }

  move(dt, ax, grounded) {
    if (this.mode === 'BELLY') {
      if (ax !== 0) this.vx = approach(this.vx, ax * SEAL.MAX_RUN * 0.8, 220 * dt);
      return;
    }
    if (this.mode === 'SLIDE') {
      if (ax !== 0) this.vx = approach(this.vx, ax * SEAL.MAX_RUN * 1.25, 130 * dt);
      else this.vx = approach(this.vx, 0, SEAL.SLIDE_FRIC * dt);
      return;
    }
    let maxs = SEAL.MAX_RUN, accel = grounded ? SEAL.ACCEL_G : SEAL.ACCEL_A, fric = SEAL.FRICTION;
    if (this.carrying) maxs *= SEAL.CARRY_RUN;
    if (this.mode === 'ROLL') { maxs = SEAL.MAX_ROLL; fric = SEAL.ROLL_FRIC; }
    if (ax !== 0) this.vx = approach(this.vx, ax * maxs, accel * dt);
    else this.vx = approach(this.vx, 0, (grounded ? fric : accel * 0.4) * dt);
  }

  tryJump(jumpHeld, game) {
    if (this.jumpBuffer > 0 && this.coyote > 0 && this.mode !== 'BELLY') {
      let jv = SEAL.JUMP_V;
      if (this.carrying) jv *= SEAL.CARRY_JUMP;
      this.vy = -jv;
      this.jumpBuffer = 0; this.coyote = 0; this.grounded = false; this.jumpCut = false;
      this.sx = 0.78; this.sy = 1.3;
      Sound.fx.jump();
      game.particles.burst(this.cx, this.y + this.h, 6, { color: '#dfeaff', dir: -Math.PI / 2, spread: 1, speedMax: 70, grav: 200 });
      if (this.mode === 'SLIDE' || this.mode === 'ROLL' || this.mode === 'SPIN') this.mode = 'NORMAL';
    }
  }

  integrate(dt, world, game, dropThrough) {
    const vyb = this.vy;
    this.x += this.vx * dt;
    Physics.resolveX(this, world);
    const prevBottom = this.y + this.h;
    this.y += this.vy * dt;
    const wasAir = !this.grounded;
    const fy = Physics.resolveY(this, world, prevBottom, dropThrough);
    this.grounded = fy.ground;
    if (fy.ground) {
      if (this.mode === 'BELLY') {
        this.bellyLand(game);
      } else if (vyb > 300) {
        game.particles.burst(this.cx, this.y + this.h, clamp((vyb / 40) | 0, 4, 12), { color: '#dfeaff', dir: -Math.PI / 2, spread: 1.3, speedMax: 110, grav: 260 });
        this.sx = 1.35; this.sy = 0.68;
        if (vyb > 380) Sound.fx.land();
        game.camera.shake(clamp(vyb / 320, 0, 2), 0.12);
      } else if (wasAir && vyb > 60) {
        Sound.fx.land(); this.sx = 1.14; this.sy = 0.88;
      }
      this.jumpCut = false;
    }
    if (fy.ceil) this.vy = 0;
  }

  /* ---------------- states ---------------- */
  startBelly() {
    this.mode = 'BELLY';
    this.vy = SEAL.BELLY_V;
    this.vx *= 0.35;
    this.jumpCut = true;
    this.sx = 0.72; this.sy = 1.28;
  }

  bellyLand(game) {
    Sound.fx.bellyflop();
    game.camera.shake(5, 0.3);
    game.bellyImpact(this.cx, this.y + this.h);
    game.particles.burst(this.cx, this.y + this.h, 18, { color: '#dfeaff', dir: -Math.PI / 2, spread: 1.5, speedMax: 150, grav: 300 });
    this.mode = 'NORMAL';
    this.sx = 1.7; this.sy = 0.48;
    this.vy = 0;
  }

  applyHeight(world) {
    const th = (this.mode === 'SLIDE' || this.mode === 'ROLL') ? SEAL.H_LOW
             : (this.mode === 'BELLY') ? SEAL.H_BELLY : SEAL.H_STAND;
    this.setHeight(th, world);
  }

  setHeight(th, world) {
    if (th === this.h) return;
    if (th > this.h) {
      const grow = th - this.h;
      const ny = this.y - grow;
      const x0 = Math.floor((this.x + 1) / TS), x1 = Math.floor((this.x + this.w - 1.001) / TS);
      const tyTop = Math.floor(ny / TS);
      for (let tx = x0; tx <= x1; tx++) if (world.isSolidTile(tx, tyTop)) return; // blocked, stay low
      this.y = ny; this.h = th;
    } else {
      this.y += (this.h - th); this.h = th;
    }
  }

  tryStand(world, mode) {
    const prev = this.mode;
    this.mode = mode;
    this.setHeight(SEAL.H_STAND, world);
    if (this.h < SEAL.H_STAND && (prev === 'ROLL' || prev === 'SLIDE')) this.mode = prev;
  }

  /* ---------------- ball actions ---------------- */
  doAction(world, game) {
    const b = game.ball;
    if (this.carrying) {
      if (Input.held('down')) this.placeBall(game);
      else this.throwBall(game);
      return;
    }
    if (b.state !== 'carried' && b.speed < 230 &&
        aabb(this.x - 5, this.y - 6, this.w + 10, this.h + 10, b.x, b.y, b.w, b.h)) {
      this.carrying = true; b.state = 'carried';
      Sound.fx.grab();
      game.particles.burst(b.cx, b.cy, 6, { color: '#ffe08a', speedMax: 60 });
      this.tryStand(world, 'NORMAL');
    }
  }

  throwBall(game) {
    this.carrying = false;
    const b = game.ball;
    let dx = this.facing, dy = -0.22;
    const up = Input.held('up'), dn = Input.held('down'), ax = Input.axisX();
    if (up && ax === 0) { dx = 0; dy = -1; }
    else if (up) { dx = this.facing * 0.7; dy = -0.8; }
    else if (dn) { dx = this.facing; dy = 0.4; }
    const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    b.x = this.cx + this.facing * 6 - b.w / 2;
    b.y = this.cy - 8 - b.h / 2;
    b.throwIt(dx, dy, SEAL.THROW_POWER);
    b.vx += this.vx * 0.3;
    this.vx -= this.facing * 40;
    game.particles.burst(b.cx, b.cy, 6, { color: '#ffe08a', speedMax: 80 });
  }

  // gently set the loot down at your feet (DOWN + action) so you can
  // free your flippers to flip switches, then grab it again.
  placeBall(game) {
    this.carrying = false;
    const b = game.ball;
    b.state = 'free';
    b.x = this.cx + this.facing * 10 - b.w / 2;
    b.y = this.y + this.h - b.h;
    b.vx = 0; b.vy = 0; b.rot = 0;
    Sound.fx.grab();
    game.particles.burst(b.cx, b.cy, 4, { color: '#ffe08a', speedMax: 40 });
  }

  updateCarry(game) {
    if (!this.carrying) return;
    const b = game.ball;
    b.carryTo(this.cx + this.facing * 2, this.y - 3);
  }

  /* ---------------- damage ---------------- */
  hurt(fromX, game) {
    if (this.invuln > 0 || this.dead) return;
    this.hearts--;
    Sound.fx.hurt();
    this.invuln = SEAL.INVULN;
    this.mode = 'HURT'; this.stateTimer = SEAL.HURT_TIME;
    const dir = this.cx < fromX ? -1 : 1;
    this.vx = dir * 130; this.vy = -160;
    this.h = SEAL.H_STAND;
    game.camera.shake(4, 0.22);
    game.particles.burst(this.cx, this.cy, 8, { color: '#eda0ad', speedMax: 110, grav: 200 });
    if (this.carrying) this.dropBall(game, dir);
    if (this.hearts <= 0) this.die(game);
  }

  dropBall(game, dir) {
    this.carrying = false;
    const b = game.ball;
    b.state = 'free';
    b.vx = dir * 40; b.vy = -90;
  }

  die(game) {
    if (this.dead) return;
    this.dead = true; this.mode = 'DEAD';
    this.deathTimer = 1.3; this.vy = -210;
    if (this.carrying) this.dropBall(game, this.facing);
    Sound.fx.hurt();
    game.camera.shake(5, 0.3);
    game.onSealDied();
  }

  bounceOff() { this.vy = -215; this.sx = 0.8; this.sy = 1.25; }

  /* ---------------- pose / draw ---------------- */
  updatePose(dt) {
    if (this.mode === 'BELLY') { this.pose = 'belly'; }
    else if (this.mode === 'SLIDE') { this.pose = 'slide'; }
    else if (this.mode === 'ROLL' || this.mode === 'SPIN') { this.pose = 'roll'; }
    else if (this.mode === 'HURT' || this.mode === 'DEAD') { this.pose = 'hurt'; }
    else if (this.carrying) { this.pose = 'carry'; }
    else if (!this.grounded) { this.pose = this.vy < -20 ? 'jump' : 'fall'; }
    else if (Math.abs(this.vx) > 16) { this.pose = 'walk'; }
    else { this.pose = 'idle'; }
  }

  draw(ctx) {
    // shadow
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#0a0a14';
    ellipseFill(ctx, this.cx, this.y + this.h + 1, this.w * 0.5, 2.4);
    ctx.restore();

    // invuln flicker
    if (this.invuln > 0 && !this.dead && (Math.floor(this.invuln * 20) % 2 === 0)) return;

    let st = this.sx, sq = this.sy, rot = 0;
    const pose = this.pose || 'idle';
    if (pose === 'belly') { st = 1.5 * this.sx; sq = 0.6 * this.sy; }
    else if (pose === 'slide') { st = 1.3 * this.sx; sq = 0.82 * this.sy; rot = this.facing * 0.14; }
    else if (pose === 'roll') { rot = this.rollAngle; }
    else if (this.mode === 'DEAD') { rot = this.rollAngle; }

    const drawY = this.cy + (pose === 'roll' ? 0 : 0);
    SealArt.draw(ctx, this.cx, drawY, {
      facing: this.facing, squash: sq, stretch: st, rot,
      pose, t: this.animT, blink: this.blink,
    });
  }
}
