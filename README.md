# 🦭 Seal Heist — *a very slippery robbery*

A cute 2D pixel-art **physics platformer**. You're a chubby, expressive seal
pulling off the ultimate heist: steal the money sealed inside a **heavy loot
ball**, sneak past a squad of **evil penguin guards**, dodge spikes and spinning
saws, flip switches, and **escape with the loot without dropping it**.

Move smoothly, jump, slide, roll, spin, belly-flop, and hurl the loot ball to
smash your way to the exit. Squash guards **flat** with your fat belly.

![Seal Heist title](docs/title.png)

## ▶️ Play

No build step, no dependencies. Just open the game:

```bash
# option A: double-click index.html

# option B: serve it (recommended, so browser audio unlocks cleanly)
python3 -m http.server 8000
# then visit http://localhost:8000
```

Click the game once so the sound can start, then **press any key to steal**.

## 🎮 Controls

| Action | Keys |
| --- | --- |
| Move | `←` `→` / `A` `D` |
| Jump (hold for higher) | `Space` / `W` / `↑` |
| Slide (on ground) | `↓` while running |
| Belly-flop (crush guards!) | `↓` in mid-air |
| Roll / spin (bowl through guards) | hold `Shift` |
| Grab / throw the loot | `J` (or `E`) |
| Set the loot down (to free your flippers) | `↓` + `J` |
| Aim a throw | hold `↑` / `↓` while throwing |
| Pause · Restart · Mute | `P` · `R` · `M` |

## 🧊 How to heist

- **Grab the loot ball** (`J`) and carry it to the glowing **EXIT** hatch. You
  can carry it, or **throw** it ahead through gaps — you just have to arrive
  together.
- The ball is **heavy**: it slows you down and rolls with real momentum. Drop it
  into a pit and security whisks it back to safe ground — but it costs you.
- **Evil penguins** patrol and chase. Take them out three ways:
  - **Belly-flop** onto them from above (`↓` in the air) — an area-of-effect
    crush.
  - **Stomp** them by landing on their heads.
  - **Roll** into them at speed (`Shift`), or **throw the loot ball** at them.
- **Switches & gates:** a locked gate blocks the way? Set the loot down
  (`↓`+`J`), flip the nearby switch (`J`) — or just chuck the ball at it — then
  grab the loot and go.
- Watch for **spikes** and **spinning saws**. Grab **coins** for score, and beat
  the clock for a time bonus.

## 🗺️ Levels

1. **Cold Feet** — learn the ropes on the ice.
2. **Vault Break** — switches, gates, and a saw in the vault.
3. **The Big Chill** — two-gate puzzles, spikes, saws, and a guard-packed run to
   the getaway.

Escape all three with the loot for a **clean getaway**.

## 🛠️ How it's built

Pure vanilla **HTML5 Canvas + JavaScript** — no engine, no libraries, no assets
on disk. Everything is generated at runtime:

- **Art** is drawn parametrically into a low-resolution buffer and upscaled with
  nearest-neighbor for a crisp retro look, with squash-&-stretch, rotation, and
  flipper-wiggle animation for juice (`js/sprites.js`, `js/tiles.js`).
- **Sound** is synthesized with the Web Audio API — chiptune-y SFX and a looping
  arpeggio, zero audio files (`js/audio.js`).
- **Physics** is tile-based swept AABB collision with one-way platforms, coyote
  time, jump buffering, and variable-height jumps (`js/physics.js`, `js/seal.js`).

### Source layout

```
index.html          # entry point (loads scripts in order)
css/style.css       # page shell / letterboxing
js/
  utils.js          # math + constants (TS = tile size)
  input.js          # keyboard, with press/hold/release + buffering
  audio.js          # procedural Web Audio SFX + music
  sprites.js        # seal / penguin / ball / coin art
  tiles.js          # ice / vault / stone tile rendering
  particles.js      # dust, snow, sparkles, shockwaves
  physics.js        # tile AABB collision resolution
  world.js          # level parsing, collision queries, backgrounds
  camera.js         # smooth follow + screen shake
  ball.js           # the heavy money ball
  penguin.js        # evil penguin guard AI
  objects.js        # coins, plates, levers, doors, saws, exit
  seal.js           # the hero + full moveset
  levels.js         # level builder + the three levels
  game.js           # states, combat, HUD, screens
  main.js           # bootstrap + fixed-timestep loop
```

Runs on a fixed 60 Hz timestep for stable physics; the canvas renders at
384×216 and scales to fit the window with pixel-perfect (nearest-neighbor)
sampling.

---

*Now go get that loot, you magnificent thief.* 🦭💰
