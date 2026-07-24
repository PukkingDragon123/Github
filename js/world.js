/* ============================================================
   world.js — parses a level into a tile grid, answers collision
   queries, and renders the tiles + parallax background.
   ============================================================ */

const T = { AIR: 0, SOLID: 1, ONEWAY: 2, SPIKE_UP: 3, SPIKE_DOWN: 4 };

class World {
  constructor(level) {
    this.level = level;
    this.theme = level.theme || 'ice';
    this.rows = level.map.length;
    this.cols = Math.max(...level.map.map(r => r.length));
    this.w = this.cols * TS;
    this.h = this.rows * TS;
    this.killY = this.h + 40;

    this.grid = [];
    this.spawns = { seal: null, ball: null, penguins: [], coins: [], goal: null };

    // dynamic solids (doors): key "tx,ty" -> true when solid
    this.dynamic = new Map();

    for (let ty = 0; ty < this.rows; ty++) {
      const row = new Array(this.cols).fill(T.AIR);
      const src = level.map[ty] || '';
      for (let tx = 0; tx < this.cols; tx++) {
        const ch = src[tx] || ' ';
        switch (ch) {
          case '#': row[tx] = T.SOLID; break;
          case '=': row[tx] = T.ONEWAY; break;
          case '^': row[tx] = T.SPIKE_UP; break;
          case 'x': row[tx] = T.SPIKE_DOWN; break;
          case 'S': this.spawns.seal = { x: tx * TS, y: ty * TS }; break;
          case 'O': this.spawns.ball = { x: tx * TS + 2, y: ty * TS }; break;
          case 'P': this.spawns.penguins.push({ x: tx * TS, y: ty * TS }); break;
          case 'C': this.spawns.coins.push({ x: tx * TS + TS / 2, y: ty * TS + TS / 2 }); break;
          case 'G': this.spawns.goal = { x: tx * TS, y: ty * TS }; break;
          default: break;
        }
      }
      this.grid.push(row);
    }
  }

  tileAt(tx, ty) {
    if (ty < 0 || ty >= this.rows) return T.AIR;
    if (tx < 0 || tx >= this.cols) return T.SOLID; // solid side borders
    return this.grid[ty][tx];
  }

  key(tx, ty) { return tx + ',' + ty; }

  setDoorSolid(tx, ty, solid) { this.dynamic.set(this.key(tx, ty), solid); }

  isSolidTile(tx, ty) {
    const dyn = this.dynamic.get(this.key(tx, ty));
    if (dyn === true) return true;
    if (dyn === false) return false; // opened door overrides any static
    return this.tileAt(tx, ty) === T.SOLID;
  }
  isOneWay(tx, ty) { return this.tileAt(tx, ty) === T.ONEWAY; }
  isSpike(tx, ty) {
    const t = this.tileAt(tx, ty);
    return t === T.SPIKE_UP || t === T.SPIKE_DOWN;
  }

  /* ------------ rendering ------------ */

  drawBackground(ctx, cam, vw, vh, time) {
    const th = Tiles.themes[this.theme] || Tiles.themes.ice;
    // sky gradient
    let g = ctx.createLinearGradient(0, 0, 0, vh);
    if (this.theme === 'ice') {
      g.addColorStop(0, '#12294d'); g.addColorStop(0.6, '#1f3f6b'); g.addColorStop(1, '#2b568f');
    } else if (this.theme === 'vault') {
      g.addColorStop(0, '#151420'); g.addColorStop(1, '#26243a');
    } else {
      g.addColorStop(0, '#1a1d2e'); g.addColorStop(1, '#2a2e45');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw, vh);

    // parallax hills / structures
    ctx.save();
    const p1 = -cam.x * 0.2;
    ctx.fillStyle = this.theme === 'vault' ? '#201f30' : '#1c3a63';
    for (let i = -1; i < vw / 80 + 2; i++) {
      const bx = ((i * 80 + (p1 % 80) + 80) % (vw + 160)) - 80;
      const bh = 40 + ((i * 37) % 30);
      ctx.beginPath();
      ctx.moveTo(bx - 40, vh);
      ctx.lineTo(bx, vh - bh);
      ctx.lineTo(bx + 40, vh);
      ctx.closePath(); ctx.fill();
    }
    // nearer layer
    const p2 = -cam.x * 0.4;
    ctx.fillStyle = this.theme === 'vault' ? '#2a2840' : '#255188';
    for (let i = -1; i < vw / 60 + 2; i++) {
      const bx = ((i * 60 + (p2 % 60) + 60) % (vw + 120)) - 60;
      const bh = 30 + ((i * 53) % 40);
      ctx.fillRect(bx, vh - bh, 46, bh);
      // window lights for vault
      if (this.theme === 'vault') {
        ctx.fillStyle = '#d9a53355';
        for (let wy = vh - bh + 5; wy < vh - 4; wy += 8)
          for (let wx = bx + 4; wx < bx + 42; wx += 8)
            if ((wx + wy) % 3 === 0) ctx.fillRect(wx, wy, 3, 3);
        ctx.fillStyle = '#2a2840';
      }
    }
    ctx.restore();

    // moon / vault light
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = this.theme === 'vault' ? '#f0c65a' : '#dfe6f5';
    circleFill(ctx, vw - 50 - cam.x * 0.05 % vw, 40, 12);
    ctx.restore();
  }

  drawTiles(ctx, cam, vw, vh) {
    const x0 = Math.max(0, Math.floor(cam.x / TS));
    const x1 = Math.min(this.cols - 1, Math.floor((cam.x + vw) / TS));
    const y0 = Math.max(0, Math.floor(cam.y / TS));
    const y1 = Math.min(this.rows - 1, Math.floor((cam.y + vh) / TS));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = this.grid[ty][tx];
        if (t === T.SOLID) {
          const open = {
            up: this.tileAt(tx, ty - 1) !== T.SOLID,
            down: this.tileAt(tx, ty + 1) !== T.SOLID,
            left: this.tileAt(tx - 1, ty) !== T.SOLID,
            right: this.tileAt(tx + 1, ty) !== T.SOLID,
          };
          Tiles.drawSolid(ctx, t, tx, ty, TS, open, this.theme);
        } else if (t === T.ONEWAY) {
          Tiles.drawPlatform(ctx, tx, ty, TS, this.theme);
        } else if (t === T.SPIKE_UP) {
          Tiles.drawSpike(ctx, tx, ty, TS, 'up');
        } else if (t === T.SPIKE_DOWN) {
          Tiles.drawSpike(ctx, tx, ty, TS, 'down');
        }
      }
    }
  }
}
