'use strict';

/* ---------- Har bir o‘yin uchun alohida musiqa ----------
   Musiqa fayl emas: WebAudio orqali shu yerning o‘zida yaratiladi,
   shuning uchun internetsiz ham chalinadi va ilova hajmi kichik.
   Belgilar: nota (C5, F#4, Bb2), "." — pauza, "-" — oldingi notani cho‘zish.
   Barabanlar: k — kick, s — snare, h — hi-hat. Har qadam = 1/8 nota. */
const TRACKS = {
  menu: {
    bpm: 96,
    voices: [
      { wave: 'triangle', vol: 0.09, seq: 'E5 - G5 - A5 - G5 E5 D5 - - - C5 - - - E5 - G5 - A5 - C6 - B5 - G5 - A5 - - -' },
      { wave: 'sine', vol: 0.15, seq: 'C3 - - - - - - - A2 - - - - - - - F2 - - - - - - - G2 - - - - - - -' },
      { drum: true, vol: 0.5, seq: 'k . h . s . h . k . h . s . h h' }
    ]
  },
  ballsort: {
    bpm: 84,
    voices: [
      { wave: 'sine', vol: 0.07, len: 1.6, seq: 'C5 E5 G5 B5 C6 B5 G5 E5 A4 C5 E5 G5 A5 G5 E5 C5 F4 A4 C5 E5 F5 E5 C5 A4 G4 B4 D5 F5 G5 F5 D5 B4' },
      { wave: 'triangle', vol: 0.12, seq: 'C3 - - - - - - - A2 - - - - - - - F2 - - - - - - - G2 - - - - - - -' },
      { drum: true, vol: 0.25, seq: 'h . . . h . . .' }
    ]
  },
  racing: {
    bpm: 150,
    voices: [
      { wave: 'sawtooth', vol: 0.06, len: 0.7, seq: 'E2 E2 E3 E2 E2 E2 E3 E2 C2 C2 C3 C2 D2 D2 D3 D2' },
      { wave: 'square', vol: 0.04, seq: 'E5 . G5 . B5 . A5 G5 . . E5 . D5 . E5 . E5 . G5 . B5 . D6 . C6 - B5 - A5 - G5 -' },
      { drum: true, vol: 0.6, seq: 'k . h . s . h k k . h . s . h h' }
    ]
  },
  2048: {
    bpm: 120,
    voices: [
      { wave: 'square', vol: 0.04, len: 0.5, seq: 'C5 . A4 . C5 . F5 . E5 . C5 . D5 . . . C5 . A4 . C5 . G5 . F5 . E5 . F5 . . .' },
      { wave: 'triangle', vol: 0.14, len: 0.6, seq: 'F2 . C3 . F2 . C3 . Bb2 . F3 . C3 . G2 .' },
      { drum: true, vol: 0.45, seq: 'k . h . s . h .' }
    ]
  },
  tictactoe: {
    bpm: 112,
    voices: [
      { wave: 'triangle', vol: 0.09, seq: 'G4 B4 D5 . B4 . G4 . A4 C5 E5 . C5 . A4 . F#4 A4 D5 . A4 . F#4 . G4 . B4 . G4 - - -' },
      { wave: 'sine', vol: 0.15, seq: 'G2 . . . D3 . . . A2 . . . E3 . . . D3 . . . A2 . . . G2 . . . D3 . . .' },
      { drum: true, vol: 0.4, seq: 'k . . h s . . h' }
    ]
  },
  memory: {
    bpm: 90,
    voices: [
      { wave: 'sine', vol: 0.08, seq: 'A4 - C5 - E5 - D5 - C5 - B4 - A4 - - - F4 - A4 - C5 - B4 - A4 - G#4 - A4 - - -' },
      { wave: 'triangle', vol: 0.12, seq: 'A2 - - - - - - - D3 - - - - - - - F2 - - - - - - - E2 - - - - - - -' },
      { drum: true, vol: 0.2, seq: 'h . . . h . . .' }
    ]
  },
  snake: {
    bpm: 140,
    voices: [
      { wave: 'square', vol: 0.04, len: 0.6, seq: 'A4 C5 E5 A5 G5 E5 C5 E5 F4 A4 C5 F5 E5 C5 A4 C5 G4 B4 D5 G5 F5 D5 B4 D5 E4 G#4 B4 E5 D5 B4 G#4 B4' },
      { wave: 'triangle', vol: 0.14, len: 0.8, seq: 'A2 . A3 . A2 . A3 . F2 . F3 . F2 . F3 . G2 . G3 . G2 . G3 . E2 . E3 . E2 . E3 .' },
      { drum: true, vol: 0.5, seq: 'k . h . s . h . k k h . s . h h' }
    ]
  },
  sudoku: {
    bpm: 80,
    voices: [
      { wave: 'sine', vol: 0.07, len: 1.4, seq: 'E5 . B4 . C5 . G4 . A4 . E5 . D5 - - . C5 . G4 . A4 . E4 . F4 . A4 . G4 - - .' },
      { wave: 'triangle', vol: 0.11, seq: 'C3 - - - - - - - A2 - - - - - - - F2 - - - - - - - G2 - - - - - - -' }
    ]
  },
  checkers: {
    bpm: 92,
    voices: [
      { wave: 'triangle', vol: 0.08, seq: 'D5 . F5 . A5 . F5 . E5 . G5 . Bb5 - A5 . G5 . E5 . C5 . D5 . F5 . E5 . D5 - - .' },
      { wave: 'sine', vol: 0.14, seq: 'D3 . A2 . D3 . A2 . C3 . G2 . C3 . G2 . Bb2 . F2 . Bb2 . F2 . A2 . E2 . A2 . A2 .' },
      { drum: true, vol: 0.25, seq: 'k . . . h . . . s . . . h . . .' }
    ]
  },
  words: {
    bpm: 104,
    voices: [
      { wave: 'triangle', vol: 0.08, len: 0.6, seq: 'C5 D5 E5 G5 . E5 D5 . F5 E5 D5 C5 . D5 E5 . A4 C5 D5 E5 . G5 E5 . D5 C5 D5 E5 C5 - - .' },
      { wave: 'sine', vol: 0.14, seq: 'C3 . . . G2 . . . F2 . . . G2 . . . A2 . . . E2 . . . F2 . . . G2 . . .' },
      { drum: true, vol: 0.3, seq: 'k . h . s . h .' }
    ]
  },
  flappy: {
    bpm: 128,
    voices: [
      { wave: 'square', vol: 0.035, len: 0.5, seq: 'G5 . E5 . C5 . E5 . G5 . A5 . G5 - . . F5 . D5 . B4 . D5 . F5 . G5 . F5 - . .' },
      { wave: 'triangle', vol: 0.14, len: 0.6, seq: 'C3 . G3 . C3 . G3 . A2 . E3 . A2 . E3 . F2 . C3 . F2 . C3 . G2 . D3 . G2 . D3 .' },
      { drum: true, vol: 0.45, seq: 'k . h . s . h . k . h k s . h h' }
    ]
  },
  breakout: {
    bpm: 136,
    voices: [
      { wave: 'square', vol: 0.04, len: 0.5, seq: 'A4 . E5 . A5 . E5 . G4 . D5 . G5 . D5 . F4 . C5 . F5 . C5 . E4 . B4 . E5 . G#5 .' },
      { wave: 'sawtooth', vol: 0.05, len: 0.7, seq: 'A2 A2 A3 A2 G2 G2 G3 G2 F2 F2 F3 F2 E2 E2 E3 E2' },
      { drum: true, vol: 0.55, seq: 'k . h . s . h . k k h . s . h h' }
    ]
  },
  math: {
    bpm: 118,
    voices: [
      { wave: 'triangle', vol: 0.08, len: 0.6, seq: 'C5 E5 G5 E5 F5 A5 G5 . E5 G5 C6 G5 A5 F5 G5 . D5 F5 A5 F5 E5 G5 C6 . B5 G5 D5 G5 C6 - - .' },
      { wave: 'sine', vol: 0.14, seq: 'C3 . . . F2 . . . C3 . . . F2 . . . D3 . . . C3 . . . G2 . . . C3 . . .' },
      { drum: true, vol: 0.4, seq: 'k . h h s . h .' }
    ]
  },
  minesweeper: {
    bpm: 100,
    voices: [
      { wave: 'triangle', vol: 0.07, len: 0.5, seq: 'D5 . . F5 . . E5 . D5 . . A4 . . . . D5 . . F5 . . G5 . A5 . . G5 . F5 E5 .' },
      { wave: 'sawtooth', vol: 0.045, len: 0.9, seq: 'D2 - - - - - - - D2 - - - - - - - Bb1 - - - - - - - A1 - - - - - - -' },
      { drum: true, vol: 0.4, seq: 'k . . . . . h . k . . . s . . .' }
    ]
  }
};

const Music = {
  id: null,        // hozir kerakli trek
  playing: null,   // hozir chalinayotgan trek
  unlocked: false, // birinchi teginishdan keyin true
  gain: null,
  timer: null,
  step: 0,
  nextTime: 0,
  noise: null,
  parsed: {},

  freq(note) {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(note);
    if (!m) return 0;
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
    const midi = base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
    return 440 * Math.pow(2, (midi - 69) / 12);
  },

  /* Matnni qadamlarga aylantiradi: [{f, steps}|null, ...] */
  parse(id) {
    if (this.parsed[id]) return this.parsed[id];
    const track = TRACKS[id];
    const voices = track.voices.map(v => {
      const toks = v.seq.trim().split(/\s+/);
      if (v.drum) return { ...v, steps: toks.map(t => (t === '.' ? null : t)) };
      const steps = toks.map((t, i) => {
        if (t === '.' || t === '-') return null;
        let n = 1;
        while (toks[(i + n) % toks.length] === '-' && n < toks.length) n++;
        return { f: this.freq(t), n };
      });
      return { ...v, steps };
    });
    return (this.parsed[id] = { bpm: track.bpm, voices });
  },

  play(id) {
    // Motor o‘yinida musiqa yo‘q: dvigatel ovozining o‘zi musiqa
    if (id === 'engine') { this.id = null; return this.stop(); }
    this.id = TRACKS[id] ? id : 'menu';
    if (this.unlocked && Sound.musicOn && this.playing !== this.id) this.start();
  },

  resume() {
    this.unlocked = true;
    if (Sound.musicOn && this.id && this.playing !== this.id) this.start();
  },

  start() {
    const ctx = Sound.ac();
    if (!ctx) return;
    this.stop();
    this.gain = ctx.createGain();
    this.gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.gain.gain.exponentialRampToValueAtTime(this.level(), ctx.currentTime + 0.6);
    this.gain.connect(ctx.destination);
    this.playing = this.id;
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.08;
    this.timer = setInterval(() => this.schedule(), 30);
  },

  level() { return Math.max(0.0001, 0.9 * Sound.musicVol); },

  applyVolume() {
    if (!this.gain || !Sound.ctx) return;
    const t0 = Sound.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(t0);
    this.gain.gain.setTargetAtTime(this.level(), t0, 0.05);
  },

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    this.playing = null;
    const g = this.gain;
    if (g && Sound.ctx) {
      const t = Sound.ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      setTimeout(() => g.disconnect(), 400);
    }
    this.gain = null;
  },

  schedule() {
    const ctx = Sound.ctx;
    if (!ctx || !this.playing || ctx.state !== 'running') return;
    const track = this.parse(this.playing);
    const stepDur = 60 / track.bpm / 2;
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05; // fondan qaytganda
    while (this.nextTime < ctx.currentTime + 0.15) {
      for (const v of track.voices) {
        const s = v.steps[this.step % v.steps.length];
        if (!s) continue;
        if (v.drum) this.drum(s, this.nextTime, v.vol);
        else this.note(s.f, this.nextTime, stepDur * s.n * (v.len || 0.9), v.wave, v.vol);
      }
      this.nextTime += stepDur;
      this.step++;
    }
  },

  note(f, t, dur, wave, vol) {
    const ctx = Sound.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(Math.max(vol * 0.5, 0.0002), t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.gain);
    o.start(t);
    o.stop(t + dur + 0.02);
  },

  drum(kind, t, vol) {
    const ctx = Sound.ctx;
    const g = ctx.createGain();
    g.connect(this.gain);
    if (kind === 'k') {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.14);
      g.gain.setValueAtTime(0.35 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.18);
      return;
    }
    if (!this.noise) {
      const len = ctx.sampleRate * 0.3;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = kind === 'h' ? 7000 : 1500;
    const dur = kind === 'h' ? 0.04 : 0.12;
    g.gain.setValueAtTime((kind === 'h' ? 0.06 : 0.12) * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g);
    src.start(t);
    src.stop(t + dur + 0.02);
  }
};
