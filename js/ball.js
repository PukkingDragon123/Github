/* ============================================================
   ball.js — the heavy money ball (objective + weapon + weight)
   ============================================================ */

const BALL = {
  GRAV: 820, RESTY: 0.42, RESTX: 0.45, BOUNCE_MIN: 90,
  GROUND_FRIC: 150, MAX_FALL: 520, R: 6.5,
};

class Ball {
  constructor(x, y) {
    this.w = 13; this.h = 13;
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.r = BALL.R;
    this.rot = 0;
    this.state = 'free';       // free | carried | thrown
    this.hasMoney = true;
    this.grounded = false;
    this.restTimer = 0;
    this.thrownTimer = 0;
    this.lost = false;
    this.justFumbled = false;
    this.safeX = x; this.safeY = y;   // last spot it rested on solid ground
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  get speed() { return Math.hypot(this.vx, this.vy); }

  carryTo(px, py) {
    this.state = 'carried';
    this.x = px - this.w / 2;
    this.y = py - this.h / 2;
    this.vx = 0; this.vy = 0;
    this.rot = 0;
  }

  throwIt(dx, dy, power) {
    this.state = 'thrown';
    this.vx = dx * power;
    this.vy = dy * power;
    this.thrownTimer = 0.5;
    Sound.fx.throw();
  }

  update(dt, world, game) {
    if (this.state === 'carried') {
      // while carried, the seal's grounded footing is the safe spot
      if (game.seal && game.seal.grounded) { this.safeX = game.seal.x; this.safeY = game.seal.y - 4; }
      return;
    }
    if (this.thrownTimer > 0) this.thrownTimer -= dt;

    this.vy += BALL.GRAV * dt;
    this.vy = clamp(this.vy, -BALL.MAX_FALL, BALL.MAX_FALL);

    // X
    const vxb = this.vx;
    this.x += this.vx * dt;
    const fx = Physics.resolveX(this, world);
    if (fx.wallL || fx.wallR) {
      this.vx = -vxb * BALL.RESTX;
      if (Math.abs(vxb) > 80) { Sound.fx.bounce(); game.particles.burst(this.cx, this.cy, 4, { color: '#c2c6d6', speedMax: 60 }); }
    }

    // Y
    const vyb = this.vy;
    const prevBottom = this.y + this.h;
    this.y += this.vy * dt;
    const fy = Physics.resolveY(this, world, prevBottom, false);
    this.grounded = fy.ground;
    if (fy.ground) {
      if (vyb > BALL.BOUNCE_MIN) {
        this.vy = -vyb * BALL.RESTY;
        Sound.fx.bounce();
        game.particles.burst(this.cx, this.y + this.h, 6, { color: '#dfeaff', dir: -Math.PI / 2, spread: 1, speedMax: 90, grav: 200 });
      } else {
        this.vy = 0;
      }
    }
    if (fy.ceil) this.vy = 0;

    // ground friction + roll
    if (this.grounded && Math.abs(this.vy) < 20) {
      this.vx = approach(this.vx, 0, BALL.GROUND_FRIC * dt);
      if (Math.abs(this.vx) < 4) this.vx = 0;
      // resting on solid ground: remember it as a safe recovery spot
      if (Math.abs(this.vx) < 6) { this.safeX = this.x; this.safeY = this.y; }
    }
    // rolling rotation from horizontal speed
    this.rot += (this.vx / this.r) * dt;

    // transition thrown -> free once slow / grounded
    if (this.state === 'thrown' && this.thrownTimer <= 0 && this.grounded && Math.abs(this.vx) < 40) {
      this.state = 'free';
    }

    // fumbled into a pit -> security recovers it to the last safe spot
    // (a setback, not an instant loss — keeps the heist tense but fair)
    if (this.y > world.killY) {
      this.x = this.safeX; this.y = this.safeY - 2;
      this.vx = 0; this.vy = 0;
      this.state = 'free';
      this.justFumbled = true;
    }
  }

  // is this ball dangerous to enemies right now?
  get dangerous() {
    return this.speed > 110 || (this.state === 'thrown' && this.speed > 60);
  }

  draw(ctx) {
    BallArt.draw(ctx, this.cx, this.cy, this.r, this.rot, this.hasMoney);
  }
}
