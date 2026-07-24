/* ============================================================
   game.js — main controller: states, level loading, combat,
   HUD and screen overlays.
   ============================================================ */

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.VW = canvas.width;
    this.VH = canvas.height;
    this.ctx.imageSmoothingEnabled = false;

    this.camera = new Camera(this.VW, this.VH);
    this.particles = new Particles();

    this.state = 'title';   // title | intro | play | complete | win | gameover | paused
    this.levelIndex = 0;
    this.score = 0;
    this.totalCoins = 0;
    this.snowTimer = 0;
    this.tGlobal = 0;
    this.flash = 0;
    this.failReason = '';
    this.transition = 0;

    // build a static snowy title backdrop world stand-in
    this.switches = {};
  }

  /* ---------------- level lifecycle ---------------- */
  loadLevel(i) {
    this.levelIndex = i;
    const def = LEVELS[i];
    this.world = new World(def);
    this.def = def;

    this.seal = new Seal(this.world.spawns.seal.x, this.world.spawns.seal.y);
    this.ball = new Ball(this.world.spawns.ball.x, this.world.spawns.ball.y);
    this.penguins = this.world.spawns.penguins.map(s => new Penguin(s.x, s.y));
    this.coins = this.world.spawns.coins.map(s => new Coin(s.x, s.y));
    this.exit = new Exit(this.world.spawns.goal.x, this.world.spawns.goal.y);

    this.plates = []; this.levers = []; this.doors = []; this.saws = [];
    for (const o of (def.objects || [])) {
      if (o.type === 'plate') this.plates.push(new Plate(o));
      else if (o.type === 'lever') this.levers.push(new Lever(o));
      else if (o.type === 'door') this.doors.push(new Door(o, this.world));
      else if (o.type === 'saw') this.saws.push(new Saw(o));
    }

    this.popups = [];
    this.switches = {};
    this.levelTime = 0;
    this.levelCoins = 0;
    this.levelPenguins = 0;
    this.penguinsDefeated = 0;
    this.coinsCollected = 0;
    this.failReason = '';

    // snap camera
    this.camera.x = clamp(this.seal.cx - this.VW / 2, 0, Math.max(0, this.world.w - this.VW));
    this.camera.y = clamp(this.seal.cy - this.VH / 2, 0, Math.max(0, this.world.h - this.VH));

    this.state = 'intro';
    this.introT = 0;
  }

  resetLevel() {
    // keep run score; reload current level fresh
    this.loadLevel(this.levelIndex);
  }

  nextLevel() {
    if (this.levelIndex + 1 < LEVELS.length) {
      this.loadLevel(this.levelIndex + 1);
    } else {
      this.state = 'win';
      Sound.fx.win();
    }
  }

  startRun() {
    this.score = 0;
    this.loadLevel(0);
    Sound.resume();
    Sound.startMusic();
  }

  /* ---------------- scoring / events ---------------- */
  addScore(pts, x, y, text) {
    this.score += pts;
    if (text) this.popups.push(new ScorePopup(x, y, text));
  }

  bellyImpact(x, y) {
    // shockwave ring
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      this.particles.spawn({ x, y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 40 - 20, life: 0.4, maxLife: 0.4, size: 2, color: '#eaf2fa', grav: 200, drag: 0.9 });
    }
    this.flash = 0.12;
    const R = 28;
    for (const p of this.penguins) {
      if (p.state === 'dead' || !p.alive) continue;
      if (Math.abs(p.cx - x) < R && Math.abs(p.cy - y) < 22) {
        p.kill(sign(p.cx - x) || 1, this);
      }
    }
  }

  onSealDied() {
    this.failReason = this.seal.hearts <= 0 ? 'BUSTED!' : 'OW!';
  }

  /* ---------------- main update ---------------- */
  update(dt, realDt) {
    this.tGlobal += realDt;
    if (this.flash > 0) this.flash -= realDt;

    // ambient snow everywhere
    this.snowTimer -= realDt;
    if (this.snowTimer <= 0) { this.snowTimer = 0.09; this.particles.spawnSnow(this.VW, this.VH); }
    this.particles.update(realDt);

    switch (this.state) {
      case 'title': this.updateTitle(); break;
      case 'intro': this.updateIntro(realDt); break;
      case 'play': this.updatePlay(dt); break;
      case 'paused': if (Input.pressed('pause') || Input.pressed('confirm')) { this.state = 'play'; Sound.fx.menu(); } break;
      case 'complete': if (Input.pressed('confirm')) { Sound.fx.menu(); this.nextLevel(); } break;
      case 'gameover': if (Input.pressed('confirm') || Input.pressed('restart')) { Sound.fx.menu(); this.resetLevel(); } break;
      case 'win': if (Input.pressed('confirm')) { Sound.fx.menu(); this.state = 'title'; } break;
    }
  }

  updateTitle() {
    if (Input.anyKeyPressed()) { this.startRun(); }
  }

  updateIntro(dt) {
    this.introT += dt;
    this.exit.update(dt);
    if (this.introT > 0.4 && (Input.pressed('confirm') || Input.axisX() !== 0 || Input.pressed('jump'))) {
      this.state = 'play';
    }
    if (this.introT > 4.5) this.state = 'play';
  }

  updatePlay(dt) {
    if (Input.pressed('pause')) { this.state = 'paused'; Sound.fx.menu(); return; }
    if (Input.pressed('restart')) { this.resetLevel(); return; }

    this.levelTime += dt;

    // reset per-frame switch OR-accumulator
    this.switches = {};
    for (const p of this.plates) p.update(dt, this.world, this);
    for (const l of this.levers) l.update(dt, this.world, this);
    for (const d of this.doors) d.update(dt, this.world, this);
    for (const s of this.saws) s.update(dt, this.world, this);

    this.ball.update(dt, this.world, this);
    for (const p of this.penguins) p.update(dt, this.world, this);
    for (const c of this.coins) c.update(dt, this.world, this);
    this.exit.update(dt);
    this.seal.update(dt, this.world, this);

    this.checkCombat();

    // cull dead penguins
    this.penguins = this.penguins.filter(p => p.alive);

    // popups
    this.popups = this.popups.filter(p => p.update(dt));

    // camera follows seal, look ahead in facing dir
    this.camera.follow(this.seal, this.world, dt, this.seal.facing * 24 + this.seal.vx * 0.15);

    // ---- fumbled the loot into a pit: recovered with a penalty ----
    if (this.ball.justFumbled) {
      this.ball.justFumbled = false;
      this.score = Math.max(0, this.score - 100);
      this.popups.push(new ScorePopup(this.ball.cx, this.ball.cy - 8, "DON'T DROP IT! -100", '#e8556b'));
      this.camera.shake(3, 0.2);
      this.flash = 0.1;
      Sound.fx.hurt();
    }

    // ---- lose: seal death sequence finished ----
    if (this.seal.dead && this.seal.deathTimer <= 0) {
      if (!this.failReason) this.failReason = 'BUSTED!';
      Sound.fx.lose();
      this.state = 'gameover';
      return;
    }

    // ---- win: reach exit with the loot ----
    const ballHome = this.seal.carrying || this.exit.contains(this.ball);
    if (!this.seal.dead && this.exit.contains(this.seal) && ballHome) {
      this.onLevelComplete();
    }
  }

  onLevelComplete() {
    Sound.fx.win();
    // bonuses
    const timeBonus = Math.max(0, Math.round(600 - this.levelTime * 8));
    const heartBonus = this.seal.hearts * 200;
    this.lastStats = {
      time: this.levelTime,
      timeBonus, heartBonus,
      coins: this.coinsCollected,
      penguins: this.penguinsDefeated,
    };
    this.score += timeBonus + heartBonus;
    for (let i = 0; i < 30; i++) this.particles.star(this.seal.cx + rand(-20, 20), this.seal.cy + rand(-16, 8));
    this.state = 'complete';
  }

  checkCombat() {
    const s = this.seal;
    if (s.dead) return;
    for (const p of this.penguins) {
      if (p.state === 'dead' || !p.alive) continue;
      if (!aabb(s.x, s.y, s.w, s.h, p.x, p.y, p.w, p.h)) continue;

      // stomp from above
      if (s.vy > 40 && (s.y + s.h) < p.cy + 4) {
        p.kill(sign(s.vx) || s.facing, this);
        s.bounceOff();
        continue;
      }
      // rolling / spinning / belly contact
      if (s.isDamaging) {
        p.kill(sign(p.cx - s.cx) || s.facing, this);
        continue;
      }
      // otherwise the guard catches the seal
      if (s.invuln <= 0) s.hurt(p.cx, this);
    }

    // dangerous ball squashes guards
    const b = this.ball;
    if (b.dangerous) {
      for (const p of this.penguins) {
        if (p.state === 'dead' || !p.alive) continue;
        if (aabb(b.x, b.y, b.w, b.h, p.x, p.y, p.w, p.h)) {
          p.kill(sign(b.vx) || 1, this);
          b.vx *= -0.3; b.vy = -120;
          this.camera.shake(2, 0.12);
        }
      }
    }
  }

  /* ---------------- rendering ---------------- */
  render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.VW, this.VH);

    if (this.state === 'title') { this.renderTitle(); return; }

    this.world.drawBackground(ctx, this.camera, this.VW, this.VH, this.tGlobal);

    ctx.save();
    this.camera.apply(ctx);

    this.world.drawTiles(ctx, this.camera, this.VW, this.VH);
    for (const d of this.doors) d.draw(ctx);
    this.exit.draw(ctx);
    for (const c of this.coins) c.draw(ctx);
    for (const pl of this.plates) pl.draw(ctx);
    for (const lv of this.levers) lv.draw(ctx);
    for (const sw of this.saws) sw.draw(ctx);

    this.ball.draw(ctx);
    for (const p of this.penguins) p.draw(ctx);
    this.particles.drawWorld(ctx);
    this.seal.draw(ctx);
    for (const pp of this.popups) pp.draw(ctx);

    ctx.restore();

    // screen-space snow
    this.particles.drawScreen(ctx);

    // white flash
    if (this.flash > 0) {
      ctx.globalAlpha = clamp(this.flash * 4, 0, 0.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, this.VW, this.VH);
      ctx.globalAlpha = 1;
    }

    this.drawHUD();

    if (this.state === 'intro') this.drawIntro();
    else if (this.state === 'paused') this.drawPaused();
    else if (this.state === 'complete') this.drawComplete();
    else if (this.state === 'gameover') this.drawGameOver();
    else if (this.state === 'win') this.drawWin();
  }

  /* ---------------- HUD ---------------- */
  drawHeart(ctx, x, y, filled) {
    ctx.fillStyle = filled ? '#e8556b' : '#3a2c38';
    ctx.fillRect(x + 1, y, 2, 1); ctx.fillRect(x + 5, y, 2, 1);
    ctx.fillRect(x, y + 1, 8, 2);
    ctx.fillRect(x + 1, y + 3, 6, 1);
    ctx.fillRect(x + 2, y + 4, 4, 1);
    ctx.fillRect(x + 3, y + 5, 2, 1);
    if (filled) { ctx.fillStyle = '#ff90a0'; ctx.fillRect(x + 1, y + 1, 2, 1); }
  }

  drawHUD() {
    const ctx = this.ctx;
    // panel
    ctx.fillStyle = 'rgba(15,16,30,0.55)';
    ctx.fillRect(0, 0, this.VW, 14);

    // hearts
    for (let i = 0; i < this.seal.maxHearts; i++) this.drawHeart(ctx, 5 + i * 11, 4, i < this.seal.hearts);

    // score
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('$' + this.score.toLocaleString(), this.VW - 6, 7);

    // loot indicator
    ctx.textAlign = 'center';
    const lootCarried = this.seal.carrying;
    ctx.fillStyle = lootCarried ? '#7fe08a' : '#e0b060';
    ctx.font = 'bold 7px monospace';
    ctx.fillText(lootCarried ? 'LOOT SECURED' : 'GRAB THE LOOT', this.VW / 2, 7);

    // level name (top-left below hearts, faint)
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(200,220,255,0.5)';
    ctx.font = '6px monospace';
    ctx.fillText('LVL ' + (this.levelIndex + 1) + '  ' + this.def.name, 5, 19);

    // mute hint
    if (Sound.isMuted()) {
      ctx.fillStyle = '#c33b4a'; ctx.textAlign = 'right';
      ctx.fillText('MUTED (M)', this.VW - 6, 19);
    }
  }

  /* ---------------- overlays ---------------- */
  panel(ctx, y, h) {
    ctx.fillStyle = 'rgba(10,12,24,0.72)';
    ctx.fillRect(0, y, this.VW, h);
    ctx.fillStyle = '#7fa8d8';
    ctx.fillRect(0, y, this.VW, 1);
    ctx.fillRect(0, y + h - 1, this.VW, 1);
  }

  drawCenteredText(ctx, text, y, size, color, align) {
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px monospace';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, align === 'left' ? 20 : this.VW / 2, y);
  }

  drawIntro() {
    const ctx = this.ctx;
    const a = clamp(this.introT < 0.3 ? this.introT / 0.3 : (this.introT > 4 ? (4.5 - this.introT) / 0.5 : 1), 0, 1);
    ctx.globalAlpha = a;
    this.panel(ctx, this.VH / 2 - 34, 68);
    this.drawCenteredText(ctx, 'LEVEL ' + (this.levelIndex + 1), this.VH / 2 - 20, 8, '#7fa8d8');
    this.drawCenteredText(ctx, this.def.name, this.VH / 2 - 6, 12, '#ffe066');
    ctx.fillStyle = '#cfe0f5';
    ctx.font = '6px monospace'; ctx.textAlign = 'center';
    this.wrapText(ctx, this.def.tip, this.VW / 2, this.VH / 2 + 10, this.VW - 40, 8);
    this.drawCenteredText(ctx, 'press any key', this.VH / 2 + 28, 6, 'rgba(200,220,255,0.6)');
    ctx.globalAlpha = 1;
  }

  wrapText(ctx, text, cx, y, maxW, lh) {
    const words = text.split(' ');
    let line = '', yy = y;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, cx, yy); line = w; yy += lh; }
      else line = test;
    }
    if (line) ctx.fillText(line, cx, yy);
  }

  drawPaused() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(6,8,18,0.6)';
    ctx.fillRect(0, 0, this.VW, this.VH);
    this.drawCenteredText(ctx, 'PAUSED', this.VH / 2 - 10, 16, '#ffe066');
    this.drawCenteredText(ctx, 'P / SPACE to resume   ·   R to restart', this.VH / 2 + 12, 7, '#cfe0f5');
    this.drawCenteredText(ctx, 'M to mute', this.VH / 2 + 24, 6, 'rgba(200,220,255,0.6)');
  }

  drawComplete() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(6,8,18,0.65)';
    ctx.fillRect(0, 0, this.VW, this.VH);
    const st = this.lastStats || {};
    this.drawCenteredText(ctx, 'LOOT SECURED!', this.VH / 2 - 44, 15, '#7fe08a');
    ctx.font = '8px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#cfe0f5';
    const lx = this.VW / 2 - 66; let ly = this.VH / 2 - 22;
    const line = (a, b, col) => { ctx.fillStyle = '#9fb4d0'; ctx.fillText(a, lx, ly); ctx.fillStyle = col || '#ffe066'; ctx.textAlign = 'right'; ctx.fillText(b, lx + 132, ly); ctx.textAlign = 'left'; ly += 12; };
    line('TIME', st.time != null ? st.time.toFixed(1) + 's' : '-', '#cfe0f5');
    line('TIME BONUS', '+' + (st.timeBonus || 0));
    line('GUARDS CRUSHED', '' + (st.penguins || 0), '#e8a0b0');
    line('COINS', '' + (st.coins || 0), '#f4c430');
    line('HEART BONUS', '+' + (st.heartBonus || 0), '#e8556b');
    this.drawCenteredText(ctx, 'TOTAL  $' + this.score.toLocaleString(), this.VH / 2 + 40, 11, '#ffe066');
    this.drawCenteredText(ctx, 'press SPACE to continue the heist', this.VH / 2 + 58, 6, 'rgba(200,220,255,0.7)');
  }

  drawGameOver() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(20,6,10,0.7)';
    ctx.fillRect(0, 0, this.VW, this.VH);
    this.drawCenteredText(ctx, this.failReason || 'BUSTED!', this.VH / 2 - 12, 16, '#e8556b');
    this.drawCenteredText(ctx, 'press SPACE / R to try again', this.VH / 2 + 12, 7, '#cfe0f5');
  }

  drawWin() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(6,10,20,0.72)';
    ctx.fillRect(0, 0, this.VW, this.VH);
    this.drawCenteredText(ctx, 'CLEAN GETAWAY!', this.VH / 2 - 34, 16, '#ffe066');
    this.drawCenteredText(ctx, 'You escaped with all the loot,', this.VH / 2 - 8, 8, '#cfe0f5');
    this.drawCenteredText(ctx, 'you magnificent thief.', this.VH / 2 + 4, 8, '#cfe0f5');
    this.drawCenteredText(ctx, 'FINAL HAUL  $' + this.score.toLocaleString(), this.VH / 2 + 24, 12, '#7fe08a');
    this.drawCenteredText(ctx, 'press SPACE for the title', this.VH / 2 + 46, 6, 'rgba(200,220,255,0.7)');
  }

  renderTitle() {
    const ctx = this.ctx;
    // icy gradient
    const g = ctx.createLinearGradient(0, 0, 0, this.VH);
    g.addColorStop(0, '#0e1f3a'); g.addColorStop(1, '#274d80');
    ctx.fillStyle = g; ctx.fillRect(0, 0, this.VW, this.VH);
    this.particles.drawScreen(ctx);

    // big seal mascot bouncing
    const t = this.tGlobal;
    const by = this.VH * 0.60 + Math.sin(t * 2) * 4;
    ctx.save();
    ctx.translate(this.VW / 2, by);
    ctx.scale(3.2, 3.2);
    SealArt.draw(ctx, 0, 0, { facing: 1, t, pose: 'carry', squash: 1 + Math.sin(t * 2 + 1) * 0.04, stretch: 1 });
    ctx.restore();
    // the loot ball above its head
    BallArt.draw(ctx, this.VW / 2 + 6, by - 24 + Math.sin(t * 2) * 2, 9, t * 2, true);

    // title
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0a0a14';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('SEAL HEIST', this.VW / 2 + 1, this.VH * 0.26 + 1);
    ctx.fillStyle = '#ffe066';
    ctx.fillText('SEAL HEIST', this.VW / 2, this.VH * 0.26);
    ctx.fillStyle = '#7fd0f0';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('a very slippery robbery', this.VW / 2, this.VH * 0.26 + 18);

    ctx.fillStyle = (Math.floor(t * 2) % 2 === 0) ? '#ffffff' : '#9fb4d0';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('PRESS ANY KEY TO STEAL', this.VW / 2, this.VH * 0.86);

    ctx.fillStyle = 'rgba(200,220,255,0.7)';
    ctx.font = '6px monospace';
    ctx.fillText('move: ARROWS/WASD   jump: SPACE   slide/flop: DOWN', this.VW / 2, this.VH * 0.93);
    ctx.fillText('roll/spin: SHIFT   grab/throw: J   pause: P   mute: M', this.VW / 2, this.VH * 0.97);
  }
}
