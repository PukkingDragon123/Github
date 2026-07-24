/* ============================================================
   tiles.js — environment tile rendering (ice vault theme)
   ============================================================ */

const Tiles = {
  themes: {
    ice: {
      base: '#3a5b8c', mid: '#4d72a8', light: '#7fa8d8', cap: '#e8f4ff',
      dark: '#2b4468', accent: '#9fd0f0',
    },
    vault: {
      base: '#3b3a4d', mid: '#4a4960', light: '#6f6e8a', cap: '#8f8ea8',
      dark: '#2a2936', accent: '#d9a533',
    },
    stone: {
      base: '#4a4a55', mid: '#5c5c69', light: '#7a7a88', cap: '#9a9aa8',
      dark: '#343440', accent: '#8a8a98',
    }
  },

  // deterministic pseudo-random for texture speckles
  speck(tx, ty, i) {
    const n = Math.sin((tx * 12.9898 + ty * 78.233 + i * 3.77)) * 43758.5453;
    return n - Math.floor(n);
  },

  drawSolid(ctx, type, tx, ty, TS, open, theme) {
    const th = this.themes[theme] || this.themes.ice;
    const x = tx * TS, y = ty * TS;

    // base
    ctx.fillStyle = th.base;
    ctx.fillRect(x, y, TS, TS);
    // inner block gradient (blocky, not smooth)
    ctx.fillStyle = th.mid;
    ctx.fillRect(x + 1, y + 1, TS - 2, TS - 2);
    ctx.fillStyle = th.dark;
    ctx.fillRect(x + 1, y + TS - 3, TS - 2, 2);
    ctx.fillRect(x + TS - 3, y + 1, 2, TS - 2);

    // texture speckles
    for (let i = 0; i < 3; i++) {
      const sx = x + 2 + Math.floor(this.speck(tx, ty, i) * (TS - 4));
      const sy = y + 2 + Math.floor(this.speck(tx, ty, i + 9) * (TS - 4));
      ctx.fillStyle = this.speck(tx, ty, i) > 0.5 ? th.light : th.dark;
      ctx.fillRect(sx, sy, 1, 1);
    }

    // top cap / highlight when nothing above
    if (open.up) {
      ctx.fillStyle = th.cap;
      ctx.fillRect(x, y, TS, 3);
      ctx.fillStyle = th.light;
      ctx.fillRect(x, y + 3, TS, 1);
      // little drip / icicle occasionally
      if (theme === 'ice' && this.speck(tx, ty, 5) > 0.72) {
        ctx.fillStyle = th.cap;
        const dx = x + 3 + Math.floor(this.speck(tx, ty, 6) * (TS - 6));
        ctx.fillRect(dx, y + 4, 1, 3);
      }
    } else {
      // subtle top edge
      ctx.fillStyle = th.light;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x, y, TS, 1);
      ctx.globalAlpha = 1;
    }
    // side highlights when exposed
    if (open.left) { ctx.fillStyle = th.light; ctx.globalAlpha = 0.3; ctx.fillRect(x, y, 1, TS); ctx.globalAlpha = 1; }

    // vault theme: add a rivet
    if (theme === 'vault' && !open.up) {
      ctx.fillStyle = th.accent;
      ctx.fillRect(x + TS / 2 - 1, y + TS / 2 - 1, 2, 2);
    }
  },

  drawPlatform(ctx, tx, ty, TS, theme) {
    const th = this.themes[theme] || this.themes.ice;
    const x = tx * TS, y = ty * TS;
    ctx.fillStyle = th.dark;
    ctx.fillRect(x, y, TS, 5);
    ctx.fillStyle = th.mid;
    ctx.fillRect(x, y, TS, 4);
    ctx.fillStyle = th.cap;
    ctx.fillRect(x, y, TS, 2);
    ctx.fillStyle = th.accent;
    ctx.globalAlpha = 0.5;
    for (let i = 2; i < TS; i += 5) ctx.fillRect(x + i, y + 3, 2, 1);
    ctx.globalAlpha = 1;
  },

  drawSpike(ctx, tx, ty, TS, dir) {
    // dir: 'up','down','left','right'
    const x = tx * TS, y = ty * TS;
    const n = 4, w = TS / n;
    ctx.fillStyle = '#20223a';
    // base plate
    if (dir === 'up') ctx.fillRect(x, y + TS - 3, TS, 3);
    else if (dir === 'down') ctx.fillRect(x, y, TS, 3);
    else if (dir === 'left') ctx.fillRect(x, y, 3, TS);
    else ctx.fillRect(x + TS - 3, y, 3, TS);

    for (let i = 0; i < n; i++) {
      ctx.fillStyle = '#c7d4e6';
      ctx.beginPath();
      if (dir === 'up') {
        ctx.moveTo(x + i * w, y + TS - 2);
        ctx.lineTo(x + i * w + w / 2, y + 2);
        ctx.lineTo(x + i * w + w, y + TS - 2);
      } else if (dir === 'down') {
        ctx.moveTo(x + i * w, y + 2);
        ctx.lineTo(x + i * w + w / 2, y + TS - 2);
        ctx.lineTo(x + i * w + w, y + 2);
      } else if (dir === 'left') {
        ctx.moveTo(x + 2, y + i * w);
        ctx.lineTo(x + TS - 2, y + i * w + w / 2);
        ctx.lineTo(x + 2, y + i * w + w);
      } else {
        ctx.moveTo(x + TS - 2, y + i * w);
        ctx.lineTo(x + 2, y + i * w + w / 2);
        ctx.lineTo(x + TS - 2, y + i * w + w);
      }
      ctx.closePath();
      ctx.fill();
      // glint
      ctx.fillStyle = '#ffffff';
      if (dir === 'up') ctx.fillRect(x + i * w + w / 2, y + 3, 1, 3);
    }
  },
};
