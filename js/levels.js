/* ============================================================
   levels.js — level construction. A tiny builder stamps floors,
   walls, platforms, spikes and entity markers into a char grid,
   then emits the string rows the World parser consumes.

   Placement APIs:
     set(x, y, c)  — low-level cell write (used by rect/floor/…)
     put(c, x, y)  — place a marker/tile by its character

   Design rules that keep every level beatable while carrying the
   heavy loot ball:
     • pits the player must jump while carrying are <= 2 tiles wide
     • spike clusters on the ground are <= 2 tiles wide
     • gates (doors) sit on solid floor with a wall above, never
       over a pit, and their switch is always reachable *before*
       the gate
     • climbs are 1 tile per step
   ============================================================ */

function makeGrid(w, h) {
  const g = [];
  for (let y = 0; y < h; y++) g.push(new Array(w).fill('.'));
  const inb = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  return {
    w, h, g,
    set(x, y, c) { if (inb(x, y)) g[y][x] = c; },
    put(c, x, y) { if (inb(x, y)) g[y][x] = c; },
    get(x, y) { return inb(x, y) ? g[y][x] : '#'; },
    rect(x, y, ww, hh, c) { for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) this.set(x + i, y + j, c); },
    hline(x, y, len, c) { for (let i = 0; i < len; i++) this.set(x + i, y, c); },
    vline(x, y, len, c) { for (let j = 0; j < len; j++) this.set(x, y + j, c); },
    floor(x, len, topY) { for (let i = 0; i < len; i++) this.vline(x + i, topY, this.h - topY, '#'); },
    // a solid gate frame: wall from the ceiling down to the door opening
    gateWall(col, topY, floorY) { this.rect(col, topY, 1, floorY - 3 - topY, '#'); },
    coins(list) { list.forEach(([x, y]) => this.put('C', x, y)); },
    strings() { return this.g.map(r => r.join('')); }
  };
}

const LEVELS = [];

/* ------------------------- LEVEL 1 : COLD FEET ------------------------- */
(function () {
  const W = 64, H = 18, FY = 14;
  const b = makeGrid(W, H);

  b.floor(0, 18, FY);              // 0..17
  b.floor(20, 14, FY);             // 20..33   (pit 18,19)
  b.floor(36, 28, FY);             // 36..63   (pit 34,35)

  // spikes to hop on the middle ground
  b.put('^', 27, FY - 1); b.put('^', 28, FY - 1);

  // one-way platform with a little coin stash
  b.hline(9, FY - 4, 4, '=');

  // gentle contiguous staircase up to the exit ledge (1 tile per step)
  b.rect(56, FY - 1, 3, H - (FY - 1), '#');
  b.rect(59, FY - 2, 5, H - (FY - 2), '#');

  b.put('S', 3, FY - 1);
  b.put('O', 6, FY - 1);
  b.put('P', 25, FY - 1);
  b.put('G', 61, FY - 3);

  b.coins([[9, 9], [11, 9], [10, 8], [24, 10], [30, 10], [40, 11], [46, 10], [52, 9], [61, 8]]);

  LEVELS.push({
    name: 'COLD FEET',
    theme: 'ice',
    tip: 'Grab the loot with J. Belly-flop guards from above — hold DOWN in mid-air to crush them flat!',
    map: b.strings(),
    objects: [],
  });
})();

/* ------------------------- LEVEL 2 : VAULT BREAK ------------------------- */
(function () {
  const W = 76, H = 20, FY = 15;
  const b = makeGrid(W, H);

  b.rect(0, 0, W, 2, '#');         // ceiling band

  b.floor(0, 24, FY);              // 0..23
  b.floor(26, 18, FY);             // 26..43   (pit 24,25)
  b.floor(46, 30, FY);             // 46..75   (pit 44,45)

  // switch (lever) then a locked gate on the same solid floor
  b.gateWall(20, 2, FY);           // wall above the gate opening at col 20

  // spikes on the vault floor
  b.put('^', 34, FY - 1); b.put('^', 35, FY - 1);

  // coin perches
  b.hline(50, FY - 3, 3, '=');
  b.hline(54, FY - 5, 3, '=');

  // exit stronghold — contiguous staircase
  b.rect(60, FY - 1, 3, H - (FY - 1), '#');
  b.rect(63, FY - 2, 3, H - (FY - 2), '#');
  b.rect(66, FY - 3, 10, H - (FY - 3), '#');

  b.put('S', 3, FY - 1);
  b.put('O', 6, FY - 1);
  b.put('P', 30, FY - 1);
  b.put('P', 50, FY - 1);
  b.put('G', 71, FY - 4);

  b.coins([[9, 10], [15, 10], [30, 11], [34, 9], [51, 11], [55, 9], [40, 11], [70, 8], [72, 8]]);

  LEVELS.push({
    name: 'VAULT BREAK',
    theme: 'vault',
    tip: 'A gate blocks the way! Set the loot down (DOWN+J), flip the switch (J), then grab it again. Throw the loot (J) to smash guards.',
    map: b.strings(),
    objects: [
      { type: 'lever', tx: 10, ty: FY - 1, link: 'gate' },
      { type: 'door', tx: 20, ty: FY - 3, h: 3, link: 'gate' },
      // saw sweeps a clear stretch of the exit floor — time it, don't fall
      { type: 'saw', ax: 50, ay: FY - 1, bx: 56, by: FY - 1, r: 8, speed: 1.3 },
    ],
  });
})();

/* ------------------------- LEVEL 3 : THE BIG CHILL ------------------------- */
(function () {
  const W = 92, H = 22, FY = 17;
  const b = makeGrid(W, H);

  b.rect(0, 0, W, 2, '#');

  b.floor(0, 28, FY);              // 0..27
  b.floor(30, 25, FY);             // 30..54   (pit 28,29)
  b.floor(57, 35, FY);             // 57..91   (pit 55,56)

  // two switch → gate puzzles
  b.gateWall(22, 2, FY);
  b.gateWall(48, 2, FY);

  // spikes (kept clear of pit landing zones)
  b.put('^', 42, FY - 1); b.put('^', 43, FY - 1);

  // coin perches
  b.hline(62, FY - 4, 3, '=');
  b.hline(68, FY - 6, 3, '=');

  // exit stronghold — contiguous staircase
  b.rect(74, FY - 1, 3, H - (FY - 1), '#');
  b.rect(77, FY - 2, 3, H - (FY - 2), '#');
  b.rect(80, FY - 3, 3, H - (FY - 3), '#');
  b.rect(83, FY - 4, 9, H - (FY - 4), '#');

  b.put('S', 3, FY - 1);
  b.put('O', 6, FY - 1);
  b.put('P', 15, FY - 1);
  b.put('P', 51, FY - 1);
  b.put('P', 71, FY - 1);
  b.put('G', 86, FY - 5);

  b.coins([[9, 12], [18, 12], [26, 11], [37, 12], [52, 12], [63, FY - 5], [69, FY - 7], [70, 11], [85, 9], [87, 9]]);

  LEVELS.push({
    name: 'THE BIG CHILL',
    theme: 'stone',
    tip: 'Roll with SHIFT to bowl straight through guards at speed. Two switches, two gates, and spinning saws. Get the loot home!',
    map: b.strings(),
    objects: [
      { type: 'lever', tx: 10, ty: FY - 1, link: 'g1' },
      { type: 'door', tx: 22, ty: FY - 3, h: 3, link: 'g1' },
      { type: 'lever', tx: 34, ty: FY - 1, link: 'g2' },
      { type: 'door', tx: 48, ty: FY - 3, h: 3, link: 'g2' },
      // a single saw on a clear stretch, well past the pit landing
      { type: 'saw', ax: 61, ay: FY - 1, bx: 67, by: FY - 1, r: 9, speed: 1.5 },
    ],
  });
})();
