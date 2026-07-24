/* ============================================================
   penguin.js — evil penguin guard enemy
   Dies from: belly-flop from above, a fast roll/spin, or a
   fast-moving money ball. Damages the seal on plain contact.
   ============================================================ */

const PEN = {
  GRAV: 900, SPEED: 34, CHASE: 66, RANGE: 90, MAX_FALL: 460,
};

class Penguin {
  constructor(x, y) {
    this.w = 11; this.h = 15;
    this.x = x + (TS - this.w) / 2;
    this.y = y + (TS - this.h);
    this.vx = 0; this.vy = 0;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.facing = this.dir;
    this.state = 'patrol';   // patrol | chase | dead
    this.t = Math.random() * 10;
    this.grounded = false;
    this.deadTimer = 0;
    this.alive = true;
    this.homeX = this.x;
    this.squash = 1; this.stretch = 1;
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  kill(dirX, game) {
    if (this.state === 'dead') return;
    this.state = 'dead';
    this.deadTimer = 1.2;
    Sound.fx.squash();
    game.particles.burst(this.cx, this.cy, 14, { color: '#2c2b3a', speedMax: 120, grav: 300 });
    game.particles.burst(this.cx, this.cy, 8, { color: '#eef0f7', speedMax: 90, grav: 200 });
    for (let i = 0; i < 4; i++) game.particles.star(this.cx + rand(-4, 4), this.cy - 4);
    game.camera.shake(3, 0.18);
    game.addScore(150, this.cx, this.cy - 8, '+150');
    game.penguinsDefeated++;
  }

  update(dt, world, game) {
    this.t += dt;

    if (this.state === 'dead') {
      this.deadTimer -= dt;
      // squashed remains slide a touch then fade handled by game removal
      if (this.deadTimer <= 0) this.alive = false;
      return;
    }

    // squash easing back to 1
    this.squash = approach(this.squash, 1, dt * 3);
    this.stretch = approach(this.stretch, 1, dt * 3);

    // AI: chase the seal if close & roughly level
    const seal = game.seal;
    const dx = seal.cx - this.cx;
    const dy = seal.cy - this.cy;
    let speed = PEN.SPEED;
    if (Math.abs(dx) < PEN.RANGE && Math.abs(dy) < 40 && !seal.isDead) {
      this.state = 'chase';
      this.dir = dx > 0 ? 1 : -1;
      speed = PEN.CHASE;
    } else {
      this.state = 'patrol';
    }
    this.facing = this.dir;
    this.vx = this.dir * speed;

    // gravity
    this.vy += PEN.GRAV * dt;
    this.vy = clamp(this.vy, -PEN.MAX_FALL, PEN.MAX_FALL);

    // X move
    this.x += this.vx * dt;
    const fx = Physics.resolveX(this, world);
    if (fx.wallL || fx.wallR) this.dir *= -1;

    // Y move
    const prevBottom = this.y + this.h;
    this.y += this.vy * dt;
    const fy = Physics.resolveY(this, world, prevBottom, false);
    this.grounded = fy.ground;
    if (fy.ground) this.vy = 0;
    if (fy.ceil) this.vy = 0;

    // ledge guard: if grounded and no floor ahead, turn around
    if (this.grounded) {
      const aheadX = this.dir > 0 ? this.x + this.w + 2 : this.x - 2;
      const footTy = Math.floor((this.y + this.h + 2) / TS);
      const aheadTx = Math.floor(aheadX / TS);
      if (!world.isSolidTile(aheadTx, footTy) && !world.isOneWay(aheadTx, footTy)) {
        this.dir *= -1;
      }
    }

    // fell in a pit
    if (this.y > world.killY) this.alive = false;
  }

  draw(ctx) {
    PenguinArt.draw(ctx, this.cx, this.cy, {
      facing: this.facing, t: this.t, squash: this.squash, stretch: this.stretch,
      pose: this.state === 'dead' ? 'dead' : (this.state === 'chase' ? 'chase' : 'walk'),
    });
  }
}
