/* ============================================================
   sprites.js — parametric pixel-ish character art
   Everything is drawn into a low-res buffer and upscaled with
   nearest-neighbor, giving a chunky retro look while still
   allowing squash / stretch / rotation for juicy animation.
   ============================================================ */

function ellipseFill(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}
function circleFill(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/* ---------------- THE SEAL (hero) ---------------- */
const SealArt = {
  C: {
    out:   '#20223a',
    body:  '#7d8fb0',
    bodyD: '#58698d',
    belly: '#eaf2fa',
    bellyD:'#c6d6e8',
    nose:  '#20223a',
    glint: '#ffffff',
    cheek: '#eda0ad',
    flip:  '#637392',
  },

  draw(ctx, cx, cy, o) {
    o = o || {};
    const C = this.C;
    const face = o.facing || 1;
    const sq = o.squash != null ? o.squash : 1;
    const st = o.stretch != null ? o.stretch : 1;
    const rot = o.rot || 0;
    const t = o.t || 0;
    const pose = o.pose || 'idle';
    const blink = !!o.blink;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(st * face, sq);

    const rollish = (pose === 'roll');
    const bodyRx = rollish ? 8.2 : 9.0;
    const bodyRy = rollish ? 7.6 : 6.2;

    // --- tail flippers (back / left) ---
    ctx.fillStyle = C.out;
    ctx.beginPath();
    ctx.moveTo(-bodyRx + 1, 0);
    ctx.lineTo(-bodyRx - 4, -3.5);
    ctx.lineTo(-bodyRx - 4.5, 0.5);
    ctx.lineTo(-bodyRx - 4, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.body;
    ctx.beginPath();
    ctx.moveTo(-bodyRx + 1, 0);
    ctx.lineTo(-bodyRx - 3, -2.6);
    ctx.lineTo(-bodyRx - 3.4, 0.4);
    ctx.lineTo(-bodyRx - 3, 2.6);
    ctx.closePath();
    ctx.fill();

    // --- body outline blob ---
    ctx.fillStyle = C.out;
    ellipseFill(ctx, 0, 0, bodyRx + 1, bodyRy + 1);

    // --- body ---
    ctx.fillStyle = C.body;
    ellipseFill(ctx, 0, 0, bodyRx, bodyRy);

    // subtle back spots
    ctx.fillStyle = C.bellyD;
    ctx.globalAlpha = 0.35;
    circleFill(ctx, -3, -2.5, 0.9);
    circleFill(ctx, -5.5, -0.5, 0.7);
    circleFill(ctx, -1, -3.5, 0.6);
    ctx.globalAlpha = 1;

    // --- belly ---
    ctx.fillStyle = C.belly;
    if (rollish) {
      ellipseFill(ctx, 0, 1.6, bodyRx - 1.5, bodyRy - 1.8);
    } else {
      ellipseFill(ctx, 1.4, 1.9, bodyRx - 2.6, bodyRy - 2.4);
    }

    // --- front flipper (animates for walk/idle) ---
    const wig = Math.sin(t * (pose === 'walk' ? 14 : 4)) * (pose === 'walk' ? 2.2 : 0.6);
    ctx.fillStyle = C.bodyD;
    if (pose === 'carry') {
      // arms raised
      ctx.save(); ctx.translate(3.2, -3.5); ctx.rotate(-0.5);
      ellipseFill(ctx, 0, 0, 2.4, 1.4); ctx.restore();
    } else if (pose === 'belly') {
      ellipseFill(ctx, 3.5, 3.2, 3.0, 1.4);
      ellipseFill(ctx, -3.5, 3.2, 3.0, 1.4);
    } else {
      ellipseFill(ctx, 2.8, 3.4 + wig * 0.3, 2.6, 1.5);
    }

    // --- head details on the front-right ---
    // snout
    ctx.fillStyle = C.body;
    ellipseFill(ctx, bodyRx - 2.2, 0.6, 3.2, 2.8);
    // nose
    ctx.fillStyle = C.nose;
    circleFill(ctx, bodyRx + 0.4, 0.3, 1.15);
    ctx.fillStyle = C.glint;
    circleFill(ctx, bodyRx + 0.1, -0.1, 0.4);

    // cheek blush
    ctx.fillStyle = C.cheek;
    ctx.globalAlpha = 0.8;
    circleFill(ctx, bodyRx - 3.4, 1.7, 1.0);
    ctx.globalAlpha = 1;

    // whiskers
    ctx.strokeStyle = C.belly;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      ctx.moveTo(bodyRx - 0.5, 1.0 + i * 0.2);
      ctx.lineTo(bodyRx + 3.4, 0.4 + i * 1.3);
    }
    ctx.stroke();

    // eyes
    const ex = bodyRx - 3.3, ey = -2.2;
    if (pose === 'hurt') {
      ctx.strokeStyle = C.nose; ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(ex - 1, ey - 1); ctx.lineTo(ex + 1, ey + 1);
      ctx.moveTo(ex + 1, ey - 1); ctx.lineTo(ex - 1, ey + 1);
      ctx.stroke();
    } else if (blink || pose === 'slide') {
      ctx.strokeStyle = C.nose; ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(ex - 1.3, ey); ctx.quadraticCurveTo(ex, ey + 1, ex + 1.3, ey);
      ctx.stroke();
    } else {
      ctx.fillStyle = C.glint;
      circleFill(ctx, ex, ey, 1.9);
      ctx.fillStyle = C.nose;
      const look = (pose === 'walk' || pose === 'roll') ? 0.5 : 0;
      circleFill(ctx, ex + 0.4 + look, ey + 0.2, 1.25);
      ctx.fillStyle = C.glint;
      circleFill(ctx, ex + 0.9 + look, ey - 0.4, 0.45);
    }

    // eyebrow for determined look while carrying / rolling
    if (pose === 'carry' || pose === 'roll') {
      ctx.strokeStyle = C.nose; ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(ex - 1.4, ey - 2.4);
      ctx.lineTo(ex + 1.4, ey - 1.7);
      ctx.stroke();
    }

    ctx.restore();
  }
};

/* ---------------- EVIL PENGUIN (enemy) ---------------- */
const PenguinArt = {
  C: {
    out:  '#181622',
    body: '#2c2b3a',
    bodyD:'#1e1d29',
    belly:'#eef0f7',
    bellyD:'#cdd4e3',
    beak: '#f0902f',
    beakD:'#c96f1e',
    foot: '#f0902f',
    eye:  '#ffffff',
    pupil:'#c8324b',
  },

  draw(ctx, cx, cy, o) {
    o = o || {};
    const C = this.C;
    const face = o.facing || 1;
    const t = o.t || 0;
    const pose = o.pose || 'walk';   // walk | chase | stun | dead
    const sq = o.squash != null ? o.squash : 1;
    const st = o.stretch != null ? o.stretch : 1;

    ctx.save();
    ctx.translate(cx, cy);

    if (pose === 'dead') {
      // squashed flat pancake
      ctx.scale(1.5, 0.35);
      ctx.fillStyle = C.out; ellipseFill(ctx, 0, 8, 9, 4);
      ctx.fillStyle = C.body; ellipseFill(ctx, 0, 8, 8, 3.2);
      ctx.fillStyle = C.belly; ellipseFill(ctx, 0, 9, 5, 2);
      // x eyes
      ctx.strokeStyle = C.belly; ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-3, 6.5); ctx.lineTo(-1.5, 8); ctx.moveTo(-1.5, 6.5); ctx.lineTo(-3, 8);
      ctx.moveTo(3, 6.5); ctx.lineTo(1.5, 8); ctx.moveTo(1.5, 6.5); ctx.lineTo(3, 8);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const waddle = Math.sin(t * (pose === 'chase' ? 16 : 9)) * 0.12;
    ctx.rotate(waddle);
    ctx.scale(st * face, sq);

    // feet
    ctx.fillStyle = C.foot;
    const step = Math.sin(t * (pose === 'chase' ? 16 : 9));
    ellipseFill(ctx, -2.2, 8 + Math.max(0, step) * -1.2, 2.2, 1.2);
    ellipseFill(ctx, 2.2, 8 + Math.max(0, -step) * -1.2, 2.2, 1.2);

    // body outline
    ctx.fillStyle = C.out;
    ellipseFill(ctx, 0, 0, 7, 8.5);
    // body
    ctx.fillStyle = C.body;
    ellipseFill(ctx, 0, 0, 6, 7.6);
    // belly
    ctx.fillStyle = C.belly;
    ellipseFill(ctx, 0.6, 1.6, 4, 5.6);

    // wings
    ctx.fillStyle = C.bodyD;
    const flap = Math.sin(t * 10) * (pose === 'chase' ? 1.5 : 0.4);
    ctx.save(); ctx.translate(-5.5, -0.5); ctx.rotate(0.3 + flap * 0.1);
    ellipseFill(ctx, 0, 0, 1.6, 4.2); ctx.restore();
    ctx.save(); ctx.translate(5.5, -0.5); ctx.rotate(-0.3 - flap * 0.1);
    ellipseFill(ctx, 0, 0, 1.6, 4.2); ctx.restore();

    // head (part of body ellipse top) — eyes
    const eo = 2.1; // eye offset
    ctx.fillStyle = C.eye;
    circleFill(ctx, -eo, -3.8, 1.8);
    circleFill(ctx, eo, -3.8, 1.8);
    ctx.fillStyle = C.pupil;
    const px = face * 0.5 + (pose === 'chase' ? face * 0.5 : 0);
    circleFill(ctx, -eo + px, -3.6, 0.9);
    circleFill(ctx, eo + px, -3.6, 0.9);

    // ANGRY eyebrows (evil)
    ctx.strokeStyle = C.out; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-eo - 1.8, -5.9); ctx.lineTo(-eo + 1.2, -4.7);
    ctx.moveTo(eo + 1.8, -5.9); ctx.lineTo(eo - 1.2, -4.7);
    ctx.stroke();

    // beak
    ctx.fillStyle = C.beak;
    ctx.beginPath();
    ctx.moveTo(0, -2.2);
    ctx.lineTo(3.4 * (pose === 'chase' ? 1.15 : 1), -1.4);
    ctx.lineTo(0, -0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = C.beakD; ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.moveTo(0, -1.3); ctx.lineTo(3.2, -1.3); ctx.stroke();

    if (pose === 'stun') {
      // dizzy stars handled by particles; draw swirly eyes
      ctx.fillStyle = C.eye;
      circleFill(ctx, -eo, -3.8, 1.8); circleFill(ctx, eo, -3.8, 1.8);
      ctx.strokeStyle = C.out; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.arc(-eo, -3.8, 1.1, 0, TAU * 0.8); ctx.stroke();
      ctx.beginPath(); ctx.arc(eo, -3.8, 1.1, 0, TAU * 0.8); ctx.stroke();
    }

    ctx.restore();
  }
};

/* ---------------- THE MONEY BALL ---------------- */
const BallArt = {
  draw(ctx, cx, cy, r, rot, hasMoney) {
    ctx.save();
    ctx.translate(cx, cy);
    // shadow ring / outline
    ctx.fillStyle = '#181622';
    circleFill(ctx, 0, 0, r + 0.8);
    // metal sphere
    ctx.rotate(rot);
    const base = hasMoney ? '#d9a533' : '#8b8fa3';
    const dark = hasMoney ? '#9c6f1c' : '#5c6076';
    const light = hasMoney ? '#f4d878' : '#c2c6d6';
    ctx.fillStyle = base;
    circleFill(ctx, 0, 0, r);
    // banding (rotates so it reads as rolling)
    ctx.fillStyle = dark;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      ctx.save(); ctx.rotate(a);
      ctx.fillRect(-0.6, -r, 1.2, r * 2);
      ctx.restore();
    }
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU); ctx.arc(0, 0, r - 1.4, 0, TAU, true);
    ctx.fill();
    // dollar sign (counter-rotate so it stays upright-ish? keep rotating for spin read)
    ctx.fillStyle = light;
    ctx.font = 'bold ' + (r * 1.3) + 'px monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 0.5);
    // glossy highlight (does not rotate)
    ctx.rotate(-rot);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    circleFill(ctx, -r * 0.35, -r * 0.4, r * 0.28);
    ctx.restore();

    if (hasMoney) {
      // faint glow
      ctx.save();
      ctx.globalAlpha = 0.25 + Math.sin(performance.now() / 200) * 0.08;
      ctx.fillStyle = '#ffe08a';
      circleFill(ctx, cx, cy, r + 3);
      ctx.restore();
    }
  }
};

/* ---------------- COIN (score pickups) ---------------- */
const CoinArt = {
  draw(ctx, cx, cy, t) {
    const w = Math.abs(Math.cos(t * 4)) * 3 + 0.6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#8a5a12';
    ellipseFill(ctx, 0, 0, w + 0.7, 3.6);
    ctx.fillStyle = '#f4c430';
    ellipseFill(ctx, 0, 0, w, 3.0);
    if (w > 1.6) {
      ctx.fillStyle = '#c98f16';
      ctx.font = 'bold 4px monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 0.5);
    }
    ctx.restore();
  }
};
