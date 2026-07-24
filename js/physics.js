/* ============================================================
   physics.js — tile-based AABB collision resolution
   Bodies are { x, y, w, h, vx, vy }  (x,y = top-left, px units)
   ============================================================ */

const Physics = {
  // Resolve horizontal movement against solid tiles.
  resolveX(b, world) {
    const flags = { wallL: false, wallR: false };
    if (b.vx === 0) return flags;
    const y0 = Math.floor(b.y / TS);
    const y1 = Math.floor((b.y + b.h - 0.001) / TS);
    if (b.vx > 0) {
      const tx = Math.floor((b.x + b.w - 0.001) / TS);
      for (let ty = y0; ty <= y1; ty++) {
        if (world.isSolidTile(tx, ty)) {
          b.x = tx * TS - b.w - 0.001;
          b.vx = 0; flags.wallR = true; break;
        }
      }
    } else {
      const tx = Math.floor(b.x / TS);
      for (let ty = y0; ty <= y1; ty++) {
        if (world.isSolidTile(tx, ty)) {
          b.x = (tx + 1) * TS + 0.001;
          b.vx = 0; flags.wallL = true; break;
        }
      }
    }
    return flags;
  },

  // Resolve vertical movement. Handles one-way platforms.
  // prevBottom = body bottom before this frame's Y move.
  resolveY(b, world, prevBottom, dropThrough) {
    const flags = { ground: false, ceil: false, onOneWay: false };
    const x0 = Math.floor(b.x / TS);
    const x1 = Math.floor((b.x + b.w - 0.001) / TS);
    if (b.vy > 0) {
      const ty = Math.floor((b.y + b.h - 0.001) / TS);
      for (let tx = x0; tx <= x1; tx++) {
        if (world.isSolidTile(tx, ty)) {
          b.y = ty * TS - b.h - 0.001;
          b.vy = 0; flags.ground = true; break;
        }
        // one-way platform: land only if feet were above it and not dropping
        if (!dropThrough && world.isOneWay(tx, ty)) {
          const top = ty * TS;
          if (prevBottom <= top + 1.5 && b.y + b.h >= top) {
            b.y = top - b.h - 0.001;
            b.vy = 0; flags.ground = true; flags.onOneWay = true; break;
          }
        }
      }
    } else if (b.vy < 0) {
      const ty = Math.floor(b.y / TS);
      for (let tx = x0; tx <= x1; tx++) {
        if (world.isSolidTile(tx, ty)) {
          b.y = (ty + 1) * TS + 0.001;
          b.vy = 0; flags.ceil = true; break;
        }
      }
    }
    return flags;
  },

  // Is the body resting on ground right now (probe 1px below)?
  onGround(b, world, dropThrough) {
    const y = b.y + b.h + 1;
    const ty = Math.floor(y / TS);
    const x0 = Math.floor((b.x + 1) / TS);
    const x1 = Math.floor((b.x + b.w - 1.001) / TS);
    for (let tx = x0; tx <= x1; tx++) {
      if (world.isSolidTile(tx, ty)) return true;
      if (!dropThrough && world.isOneWay(tx, ty)) {
        const top = ty * TS;
        if (b.y + b.h <= top + 1.5) return true;
      }
    }
    return false;
  },

  // Does the body currently overlap any spike/hazard tile?
  spikeOverlap(b, world) {
    const x0 = Math.floor((b.x + 2) / TS);
    const x1 = Math.floor((b.x + b.w - 2.001) / TS);
    const y0 = Math.floor((b.y + 2) / TS);
    const y1 = Math.floor((b.y + b.h - 2.001) / TS);
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++)
        if (world.isSpike(tx, ty)) return true;
    return false;
  },
};
