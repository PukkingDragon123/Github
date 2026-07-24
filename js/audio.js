/* ============================================================
   audio.js — tiny procedural sound engine (Web Audio), no assets
   ============================================================ */

const Sound = (function () {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicGain = null;
  let musicTimer = null;

  function ensure() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
    } catch (e) { ctx = null; }
  }

  function resume() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); }

  // Basic tone with envelope
  function blip(freq, dur, type = 'square', vol = 0.3, slide = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol = 0.3, filterFreq = 1200) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt); filt.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur);
  }

  const fx = {
    jump()      { blip(420, 0.16, 'square', 0.25, 260); },
    doubleJump(){ blip(560, 0.16, 'square', 0.22, 300); },
    land()      { noise(0.08, 0.18, 900); },
    slide()     { noise(0.22, 0.12, 2200); },
    roll()      { blip(140, 0.1, 'sawtooth', 0.12, 30); },
    grab()      { blip(300, 0.1, 'triangle', 0.28, 200); },
    throw()     { blip(500, 0.14, 'sawtooth', 0.28, -260); },
    bounce()    { blip(240, 0.1, 'sine', 0.22, 120); },
    coin()      { blip(880, 0.07, 'square', 0.25); setTimeout(() => blip(1320, 0.09, 'square', 0.25), 60); },
    switchOn()  { blip(660, 0.08, 'square', 0.25); setTimeout(() => blip(990, 0.1, 'square', 0.25), 70); },
    hurt()      { blip(200, 0.24, 'sawtooth', 0.3, -120); noise(0.12, 0.16, 700); },
    bellyflop() { noise(0.18, 0.3, 500); blip(120, 0.2, 'sine', 0.25, -60); },
    squash()    { noise(0.16, 0.28, 1500); blip(180, 0.12, 'square', 0.2, -120); },
    win()       { [523,659,784,1046].forEach((f,i)=>setTimeout(()=>blip(f,0.18,'square',0.3),i*110)); },
    lose()      { [400,330,262,196].forEach((f,i)=>setTimeout(()=>blip(f,0.2,'sawtooth',0.28),i*140)); },
    menu()      { blip(700, 0.06, 'square', 0.2); },
  };

  // ---- very simple looping background music (arpeggio) ----
  const scale = [0, 3, 5, 7, 10, 12, 15]; // minor pentatonic-ish
  let step = 0;
  const bass = [0, 0, -5, -5, -7, -7, -3, -3];
  function noteFreq(semi) { return 220 * Math.pow(2, semi / 12); }

  function playMusicStep() {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    // arpeggio lead
    const semi = scale[(step * 2) % scale.length] + (step % 8 < 4 ? 12 : 7);
    const f = noteFreq(semi);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g); g.connect(musicGain);
    osc.start(t); osc.stop(t + 0.24);
    // bass every other step
    if (step % 2 === 0) {
      const bsemi = bass[(step / 2) % bass.length] + 0;
      const bf = noteFreq(bsemi) / 2;
      const bo = ctx.createOscillator();
      const bg = ctx.createGain();
      bo.type = 'triangle';
      bo.frequency.value = bf;
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(0.6, t + 0.02);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      bo.connect(bg); bg.connect(musicGain);
      bo.start(t); bo.stop(t + 0.42);
    }
    step = (step + 1) % 64;
  }

  function startMusic() {
    ensure();
    if (!ctx || musicTimer) return;
    musicTimer = setInterval(playMusicStep, 160);
  }
  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }
  function isMuted() { return muted; }

  return { resume, fx, startMusic, stopMusic, toggleMute, isMuted, ensure };
})();
