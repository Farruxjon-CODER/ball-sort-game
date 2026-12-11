'use strict';

/* Motor: dvigatel ovozi simulyatori va 402 m drag-poyga.
   Garaj (dvigatelni tinglash), botga qarshi yoki 1v1 bitta telefonda.
   Ovoz Web Audio bilan jonli sintez qilinadi, mashinalar canvas'da chiziladi. */
(() => {
  /* ---------- Mashinalar ----------
     top — 6-uzatmadagi maksimal tezlik (m/s), peak — eng kuchli moment (RPM ulushi) */
  const CARS = {
    hatch:  { name: 'Shamol',  type: 'I4',     body: 'hatch',  color: '#ef4444', redline: 8000,  idle: 950,  cyl: 4,  power: 9.1, top: 64, peak: 0.74, turbo: false,
              snd: { tone: 'sawtooth', sub: 0.5, bright: 1.15, rattle: 0 } },
    turbo6: { name: 'Bo‘ron',  type: 'V6 Turbo', body: 'coupe', color: '#3b82f6', redline: 7300, idle: 850, cyl: 6, power: 8.2, top: 76, peak: 0.6, turbo: true,
              snd: { tone: 'sawtooth', sub: 0.6, bright: 1.0, rattle: 0 } },
    muscle: { name: 'Buqa',    type: 'V8',     body: 'muscle', color: '#f59e0b', redline: 6800,  idle: 750,  cyl: 8,  power: 9.4, top: 72, peak: 0.66, turbo: false,
              snd: { tone: 'sawtooth', sub: 0.95, bright: 0.78, rattle: 0 } },
    super:  { name: 'Chaqmoq', type: 'V12',    body: 'super',  color: '#10b981', redline: 9200,  idle: 1000, cyl: 12, power: 9.8, top: 88, peak: 0.78, turbo: false,
              snd: { tone: 'square', sub: 0.35, bright: 1.45, rattle: 0 } },
    rotary: { name: 'Girdob',  type: 'Rotor Turbo', body: 'coupe', color: '#a855f7', redline: 9500, idle: 1100, cyl: 4, power: 8.6, top: 78, peak: 0.7, turbo: true,
              snd: { tone: 'square', sub: 0.3, bright: 1.6, rattle: 0 } },
    diesel: { name: 'Tog‘',    type: 'Dizel Turbo', body: 'truck', color: '#64748b', redline: 4800, idle: 650, cyl: 6, power: 10.0, top: 56, peak: 0.45, turbo: true,
              snd: { tone: 'sawtooth', sub: 1.0, bright: 0.6, rattle: 1 } },
    moto:   { name: 'Burgut',  type: 'Moto',   body: 'bike',   color: '#e11d48', redline: 13000, idle: 1300, cyl: 4,  power: 10.4, top: 80, peak: 0.8, turbo: false,
              snd: { tone: 'sawtooth', sub: 0.2, bright: 1.7, rattle: 0 } }
  };
  const CAR_IDS = Object.keys(CARS);
  const RATIOS = [3.2, 2.1, 1.5, 1.16, 0.93, 0.76];
  const DIST = 402;
  const SHIFT_TIME = 0.16;
  const PERFECT = [0.88, 0.97], LAUNCH = [0.45, 0.75];
  const kOf = car => car.redline / (RATIOS[5] * car.top); // tezlik (m/s) → RPM

  let skyTile = null, stage, mode, players, state, raceT, goAt, endBy, raf, last, paused, sides, strip, cam, skyline, clock;

  /* ---------- Ovoz ---------- */
  let noise = null;
  function noiseBuffer(ctx) {
    if (noise) return noise;
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }

  function createAudio(car, pan) {
    const ctx = Sound.ac();
    if (!ctx) return null;
    const s = car.snd;
    const out = ctx.createGain();
    out.gain.value = 0;
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const dest = panner || ctx.destination;
    if (panner) { panner.pan.value = pan; panner.connect(ctx.destination); }
    out.connect(dest);

    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 3.2); }
    shaper.curve = curve;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 4;
    const am = ctx.createGain();
    am.gain.value = 0.75;
    shaper.connect(filter).connect(am).connect(out);

    const osc = (type, gain, target = shaper) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; g.gain.value = gain;
      o.connect(g).connect(target); o.start();
      return { o, g };
    };
    const main = osc(s.tone, 0.5), sub = osc('triangle', s.sub), high = osc('sawtooth', 0.16);
    high.o.detune.value = 14;
    // silindr urishlari: past aylanishda "puf-puf" pulsatsiya
    const lfo = osc('square', 0.25, am.gain);
    // havo so‘rilishi va dizel taqillashi
    const nz = ctx.createBufferSource();
    nz.buffer = noiseBuffer(ctx); nz.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    const nzG = ctx.createGain(); nzG.gain.value = 0;
    nz.connect(bp).connect(nzG).connect(out); nz.start();
    // turbina hushtagi
    const whistle = car.turbo ? osc('sine', 0, out) : null;

    const api = {
      update(rpm, throttle, cut, boost) {
        const t = ctx.currentTime, f = (rpm / 60) * (car.cyl / 2) * 0.5, r = rpm / car.redline;
        main.o.frequency.setTargetAtTime(f, t, 0.02);
        sub.o.frequency.setTargetAtTime(f / 2, t, 0.02);
        high.o.frequency.setTargetAtTime(f * 2, t, 0.02);
        lfo.o.frequency.setTargetAtTime(f / 2, t, 0.02);
        lfo.g.gain.setTargetAtTime((0.3 + 0.25 * s.rattle) * (1 - r), t, 0.05);
        filter.frequency.setTargetAtTime((350 + r * 2600 * (0.45 + 0.55 * throttle)) * s.bright, t, 0.03);
        bp.frequency.setTargetAtTime(s.rattle ? 1800 + r * 1200 : 800 + r * 3000, t, 0.05);
        nzG.gain.setTargetAtTime(0.05 * throttle * r + 0.05 * s.rattle * (1 - r * 0.5), t, 0.05);
        if (whistle) {
          whistle.o.frequency.setTargetAtTime(2200 + boost * 4200, t, 0.05);
          whistle.g.gain.setTargetAtTime(0.035 * boost * (0.4 + 0.6 * throttle), t, 0.05);
        }
        const vol = Sound.sfxOn ? (0.16 + 0.22 * throttle + 0.08 * r) * Sound.sfxVol * (cut ? 0.35 : 1) : 0;
        out.gain.setTargetAtTime(vol, t, cut ? 0.005 : 0.03);
      },
      /* Egzoz "pat"i: chegara va uzatma almashganda */
      pop() {
        if (!Sound.sfxOn) return;
        const t = ctx.currentTime, b = ctx.createBufferSource(), g = ctx.createGain(), hp = ctx.createBiquadFilter();
        b.buffer = noiseBuffer(ctx); hp.type = 'highpass'; hp.frequency.value = 500;
        g.gain.setValueAtTime(0.5 * Sound.sfxVol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        b.connect(hp).connect(g).connect(dest); b.start(t, Math.random() * 0.8); b.stop(t + 0.08);
      },
      /* Turbo "pshhh" (blow-off klapani) */
      blowoff(boost) {
        if (!Sound.sfxOn || !car.turbo || boost < 0.25) return;
        const t = ctx.currentTime, b = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        b.buffer = noiseBuffer(ctx); f.type = 'bandpass'; f.Q.value = 2;
        f.frequency.setValueAtTime(3500, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.4);
        g.gain.setValueAtTime(0.4 * boost * Sound.sfxVol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        b.connect(f).connect(g).connect(dest); b.start(t, Math.random() * 0.5); b.stop(t + 0.5);
      },
      mute() { out.gain.setTargetAtTime(0, ctx.currentTime, 0.02); if (whistle) whistle.g.gain.setTargetAtTime(0, ctx.currentTime, 0.02); },
      stop() {
        api.mute();
        setTimeout(() => {
          [main, sub, high, lfo, whistle].forEach(x => { if (x) try { x.o.stop(); } catch (e) {} });
          try { nz.stop(); } catch (e) {}
          out.disconnect();
          if (panner) panner.disconnect();
        }, 200);
      }
    };
    return api;
  }

  /* ---------- Fizika ---------- */
  function makePlayer(label, pan, bot, carId) {
    const car = CARS[carId] || CARS.muscle;
    return { label, bot, carId, car, pan, K: kOf(car), rpm: car.idle, gear: 0, v: 0, x: 0, acc: 0, boost: 0,
             gas: false, shiftT: 0, slip: 0, launchMul: 1, launchT: 0, cutT: 0, flame: 0, smoke: [],
             time: null, foul: false, dnf: false, react: null, perfects: 0, note: '', noteT: 0,
             audio: createAudio(car, pan), botShiftAt: 0 };
  }

  /* Bitta qadam: neytralda RPM erkin, uzatmada RPM tezlikka bog‘langan */
  function step(p, dt, throttle) {
    const c = p.car;
    const r0 = p.rpm / c.redline;
    if (c.turbo) {
      const target = throttle * Math.min(1, Math.max(0, (r0 - 0.3) / 0.45));
      p.boost += (target - p.boost) * dt * (target > p.boost ? 1.6 : 5);
    }
    if (p.gear === 0 || p.time !== null) {
      if (throttle && p.cutT <= 0) p.rpm += c.redline * 1.5 * dt * (1 - 0.5 * r0);
      else p.rpm -= (p.rpm - c.idle) * 2.4 * dt + 600 * dt;
      p.rpm = Math.max(c.idle, p.rpm);
      if (p.time !== null) { p.v = Math.max(0, p.v - 6 * dt); p.x += p.v * dt; }
      p.acc = 0;
    } else {
      const ratio = RATIOS[p.gear - 1];
      const torque = Math.max(0.35, 1 - ((r0 - c.peak) / 0.75) ** 2);
      const boostMul = c.turbo ? 0.72 + 0.5 * p.boost : 1;
      let a = 0;
      if (p.shiftT > 0) p.shiftT -= dt;
      else if (throttle && p.cutT <= 0) a = c.power * torque * boostMul * (ratio / RATIOS[0]) ** 0.85;
      if (p.launchT > 0) { a *= p.launchMul; p.launchT -= dt; }
      a -= 0.00042 * p.v * p.v + 0.15;
      p.acc = a;
      p.v = Math.max(0, p.v + a * dt);
      p.x += p.v * dt;
      const linked = p.v * ratio * p.K;
      p.slip = Math.max(0, p.slip - 3500 * dt);
      const target = Math.max(c.idle, linked, p.shiftT > 0 ? linked : p.slip);
      p.rpm += (target - p.rpm) * Math.min(1, dt * (p.shiftT > 0 ? 18 : 30));
    }
    // aylanish chegarasi: yoqilg‘i bir lahza uziladi
    if (p.rpm >= c.redline) { p.rpm = c.redline - 250; p.cutT = 0.06; p.flame = 0.12; p.audio && p.audio.pop(); }
  }

  /* ---------- O‘yin holati ---------- */
  function setup(m = mode) {
    stopAll();
    paused = false;
    mode = m;
    Store.set('engine:mode', mode);
    state = mode === 'garage' ? 'free' : 'ready';
    raceT = 0; goAt = 0; endBy = 0; clock = 0;
    const c1 = Store.get('engine:car1', 'muscle'), c2 = Store.get('engine:car2', 'super');
    players = [makePlayer(mode === 'pvp' ? '1' : t('eng.you'), mode === 'pvp' ? 0.6 : 0, false, c1)];
    if (mode === 'bot') players.push(makePlayer('🤖', -0.3, true, CAR_IDS[Math.floor(Math.random() * CAR_IDS.length)]));
    if (mode === 'pvp') players.push(makePlayer('2', -0.6, false, c2));
    cam = { x: 0, scale: 8 };
    build();
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function stopAll() {
    cancelAnimationFrame(raf);
    (players || []).forEach(p => p.audio && p.audio.stop());
    players = [];
  }

  function changeCar(side, dir) {
    if (state === 'pre' || state === 'go') return;
    const p = side.p;
    const i = (CAR_IDS.indexOf(p.carId) + dir + CAR_IDS.length) % CAR_IDS.length;
    Store.set(players.indexOf(p) === 0 ? 'engine:car1' : 'engine:car2', CAR_IDS[i]);
    if (state === 'done') return setup();
    const fresh = makePlayer(p.label, p.pan, false, CAR_IDS[i]);
    p.audio && p.audio.stop();
    Object.assign(p, fresh);
    side.name.textContent = carLabel(p.car);
    Sound.click();
    stats();
  }

  const carLabel = c => `${c.name} · ${c.type}`;
  function note(p, text) { p.note = text; p.noteT = 1.3; }

  function startRace() {
    if (state === 'done') return setup();
    if (state !== 'ready') return;
    state = 'pre';
    raceT = 0;
    goAt = 3 + Math.random() * 0.8; // 3 ta sariq chiroq, keyin tasodifiy kechikish bilan yashil
    Sound.click();
    controls();
    sides.forEach(s => s.pick.classList.add('locked'));
  }

  function shift(p) {
    if (p.time !== null || p.foul) return;
    if (state === 'free') { p.flame = 0.15; p.audio && (p.audio.pop(), p.audio.blowoff(p.boost)); p.boost *= 0.3; return; }
    if (state === 'pre') {
      p.foul = true; p.time = Infinity; note(p, t('eng.foul')); Sound.error();
      return checkEnd();
    }
    if (state !== 'go') return;
    if (p.gear === 0) {
      p.gear = 1;
      p.react = raceT - goAt;
      const r = p.rpm / p.car.redline;
      if (r < LAUNCH[0]) { p.launchMul = 0.55; note(p, t('eng.bog')); }
      else if (r > LAUNCH[1]) { p.launchMul = 0.7; note(p, t('eng.spin')); }
      else { p.launchMul = 1; note(p, t('eng.goodLaunch')); }
      p.launchT = p.launchMul === 0.7 ? 1.2 : 1;
      p.slip = p.rpm;
      return;
    }
    if (p.gear >= RATIOS.length || p.shiftT > 0) return;
    const r = p.rpm / p.car.redline;
    if (r >= PERFECT[0] && r <= PERFECT[1]) { p.perfects++; note(p, t('eng.perfect')); if (!p.bot) Sound.vibrate(15); }
    else if (r < 0.7) note(p, t('eng.early'));
    else note(p, t('eng.good'));
    p.gear++;
    p.shiftT = SHIFT_TIME;
    p.flame = 0.12;
    if (p.audio) { p.audio.pop(); p.audio.blowoff(p.boost); }
    p.boost *= 0.6;
  }

  function update(dt) {
    clock += dt;
    if (state === 'pre' || state === 'go') raceT += dt;
    if (state === 'go' && endBy && raceT > endBy) {
      players.forEach(p => { if (p.time === null) { p.time = Infinity; p.dnf = true; } });
      return checkEnd();
    }
    if (state === 'pre' && raceT >= goAt) { state = 'go'; Sound.tone(880, 0.25, 'square', 0.1); controls(); }
    players.forEach(p => {
      if (p.bot) botThink(p);
      p.noteT = Math.max(0, p.noteT - dt);
      p.cutT = Math.max(0, p.cutT - dt);
      p.flame = Math.max(0, p.flame - dt);
      const throttle = p.gas && p.time === null ? 1 : 0;
      const wasGas = p.wasGas;
      step(p, dt, throttle);
      if (wasGas && !throttle && p.audio) p.audio.blowoff(p.boost); // gazni qo‘yib yuborganda "pshh"
      p.wasGas = !!throttle;
      if (p.gear > 0 && p.time === null && p.x >= DIST) {
        p.time = raceT - goAt;
        note(p, p.time.toFixed(3) + ' s');
        checkEnd();
      }
      // shina tutuni: buksovka va start paytida
      const spinning = p.launchT > 0 && p.launchMul === 0.7;
      if ((spinning || (p.gear === 1 && p.v < 6 && throttle)) && Math.random() < 0.7) {
        p.smoke.push({ x: p.x, y: 0, vx: -2 - Math.random() * 3, vy: 1 + Math.random() * 2, r: 0.6, life: 1 });
      }
      p.smoke.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.r += dt * 2.2; s.life -= dt * 0.9; });
      p.smoke = p.smoke.filter(s => s.life > 0).slice(-60);
      p.audio && p.audio.update(p.rpm, throttle, p.cutT > 0, p.boost);
    });
  }

  function botThink(p) {
    const red = p.car.redline;
    if (state === 'pre' || (state === 'go' && p.gear === 0)) {
      p.gas = p.rpm < red * (p.botLaunch || (p.botLaunch = 0.5 + Math.random() * 0.2));
      if (state === 'go' && raceT - goAt >= (p.botReact || (p.botReact = 0.2 + Math.random() * 0.25))) shift(p);
      return;
    }
    if (state !== 'go' || p.time !== null) { p.gas = false; return; }
    p.gas = true;
    if (!p.botShiftAt) p.botShiftAt = 0.86 + Math.random() * 0.11;
    if (p.shiftT <= 0 && p.rpm / red >= p.botShiftAt && p.gear < RATIOS.length) { shift(p); p.botShiftAt = 0; }
  }

  function checkEnd() {
    if (mode === 'garage' || state === 'done') return;
    const done = players.every(p => p.time !== null);
    const someoneFoul = players.some(p => p.foul);
    if (!done && !someoneFoul) { if (!endBy) endBy = raceT + 8; return; }
    if (!done) players.forEach(p => { if (p.time === null) p.time = 0; });
    state = 'done';
    controls();
    setTimeout(showResult, 1000);
  }

  function showResult() {
    if (!stage || state !== 'done') return;
    const [a, b] = players;
    const winner = a.time < b.time ? a : b;
    const fmt = p => (p.foul ? t('eng.foul') : p.dnf ? t('eng.dnf') : p.time ? p.time.toFixed(3) + ' s' : '—') +
      (p.react !== null ? ' · ' + t('eng.react', { r: p.react.toFixed(2) }) : '');
    let title, share = null;
    if (mode === 'bot') {
      const won = winner === a && !a.foul;
      title = won ? t('ui.win') : '🤖 ' + t('eng.botWins');
      if (won) {
        Stats.win('engine', 25 + a.perfects * 3);
        Achievements.unlock('engine_win');
        share = t('eng.share', { t: a.time.toFixed(2), e: carLabel(a.car) });
      }
      won ? Sound.win() : Sound.lose();
    } else {
      title = t('eng.playerWins', { n: winner.label });
      Sound.win();
      share = t('eng.share1v1', { n: winner.label, t: isFinite(winner.time) && winner.time ? winner.time.toFixed(2) : '—' });
    }
    players.filter(p => !p.bot).forEach(p => {
      if (p.foul || p.dnf || !isFinite(p.time) || !p.time) return;
      const key = 'engine:best:' + p.carId, best = Store.get(key, null);
      if (best === null || p.time < best) Store.set(key, p.time);
    });
    UI.modal({
      title,
      text: players.map(p => `${p.label} (${p.car.name}): ${fmt(p)}`).join('\n'),
      share,
      buttons: [{ label: t('ui.again'), primary: true, onClick: () => setup() }]
    });
  }

  /* ---------- Ko‘rinish: tuzilma ---------- */
  function fitCanvas(canvas, w, hh) {
    const dpr = canvasDPR();
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(hh * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = hh + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function build() {
    const pvp = mode === 'pvp';
    const W = Math.min(440, (stage.clientWidth || window.innerWidth) - 12);
    sides = players.filter(p => !p.bot).map((p, i) => {
      const side = { p };
      const dash = h('canvas', { class: 'eng-dash' });
      side.info = h('div', { class: 'eng-info' });
      side.name = h('span', { class: 'eng-car-name' }, carLabel(p.car));
      side.pick = h('div', { class: 'eng-pick' },
        h('button', { class: 'btn', onclick: () => changeCar(side, -1) }, '◀'), side.name,
        h('button', { class: 'btn', onclick: () => changeCar(side, 1) }, '▶'));
      const gas = h('button', { class: 'eng-btn eng-gas' }, '⛽ ' + t('eng.gas'));
      const sh = h('button', { class: 'eng-btn eng-shift' }, mode === 'garage' ? '💥 ' + t('eng.pop') : '⬆ ' + t('eng.shift'));
      const press = v => e => { e.preventDefault(); if (v) wake(); p.gas = v; Sound.ac(); gas.classList.toggle('on', v); };
      gas.addEventListener('pointerdown', press(true));
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => gas.addEventListener(ev, press(false)));
      sh.addEventListener('pointerdown', e => { e.preventDefault(); wake(); shift(p); });
      side.el = h('div', { class: 'eng-side' + (pvp ? ' p' + (i + 1) : '') + (pvp && i === 1 ? ' flip' : '') },
        side.pick, dash, side.info, h('div', { class: 'eng-btns' }, gas, sh));
      side.w = W - 26;
      side.h = Math.round(pvp ? Math.min(112, side.w * 0.33) : Math.min(150, side.w * 0.44));
      side.ctx = fitCanvas(dash, side.w, side.h);
      return side;
    });
    const stripCanvas = h('canvas', { class: 'eng-strip' });
    strip = { w: W, h: pvp ? 128 : 190 };
    strip.ctx = fitCanvas(stripCanvas, strip.w, strip.h);
    skyline = Array.from({ length: 24 }, (_, i) => ({ x: i * 34, w: 22 + ((i * 37) % 17), h: 20 + ((i * 53) % 45), lit: (i * 7) % 5 }));
    const order = pvp ? [sides[1].el, stripCanvas, sides[0].el] : [stripCanvas, sides[0].el];
    stage.replaceChildren(h('div', { class: 'eng-wrap' + (pvp ? ' pvp' : '') }, ...order));
    stats();
    controls();
  }

  /* ---------- Mashina rasmlari (o‘zimizning, oddiy siluetlar) ---------- */
  const BODIES = {
    hatch:  { len: 1, ht: 0.4, body: [[0, .28], [0, .62], [.08, .68], [.2, .96], [.62, .98], [.8, .62], [1, .56], [1, .28]], win: [[.24, .67], [.3, .9], [.6, .92], [.74, .64]], wheels: [.2, .8], r: .11 },
    coupe:  { len: 1.05, ht: .33, body: [[0, .3], [0, .62], [.15, .68], [.36, .96], [.62, .96], [.78, .62], [1, .5], [1, .3]], win: [[.38, .69], [.43, .88], [.6, .88], [.72, .64]], wheels: [.2, .8], r: .105 },
    muscle: { len: 1.12, ht: .33, body: [[0, .28], [0, .7], [.25, .74], [.35, .98], [.58, .98], [.68, .74], [1, .68], [1, .28]], win: [[.37, .76], [.41, .93], [.56, .93], [.62, .76]], wheels: [.2, .8], r: .11 },
    super:  { len: 1.1, ht: .28, body: [[0, .32], [0, .66], [.28, .8], [.45, .96], [.6, .93], [.86, .55], [1, .42], [1, .3]], win: [[.46, .8], [.52, .9], [.6, .88], [.73, .64], [.52, .66]], wheels: [.2, .8], r: .1 },
    truck:  { len: 1.15, ht: .42, body: [[0, .25], [0, .62], [.55, .62], [.58, 1], [.82, 1], [.9, .66], [1, .6], [1, .25]], win: [[.61, .68], [.63, .93], [.8, .93], [.86, .68]], wheels: [.2, .8], r: .12 }
  };

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = c => Math.max(0, Math.min(255, Math.round(c * k)));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }

  function drawWheel(ctx, x, y, r, ang) {
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#475569'; ctx.lineWidth = Math.max(1, r * 0.14);
    for (let k = 0; k < 5; k++) {
      const a = ang + k * Math.PI * 2 / 5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5); ctx.stroke();
    }
  }

  function drawFlame(ctx, x, y, s, k) {
    const len = s * (0.25 + Math.random() * 0.2) * k;
    const g = ctx.createLinearGradient(x, y, x - len, y);
    g.addColorStop(0, 'rgba(96,165,250,0.95)');
    g.addColorStop(0.3, 'rgba(251,191,36,0.95)');
    g.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y - s * 0.04); ctx.lineTo(x - len, y); ctx.lineTo(x, y + s * 0.04); ctx.fill();
  }

  /* x0 — orqa bamper, gy — yer chizig‘i, L — uzunlik (px) */
  function drawCar(ctx, p, x0, gy, L, wheelAng, shake) {
    const c = p.car;
    if (c.body === 'bike') return drawBike(ctx, p, x0, gy, L * 0.8, wheelAng, shake);
    const B = BODIES[c.body];
    L *= B.len;
    const H = L * B.ht, r = L * B.r;
    const tilt = Math.max(-0.05, Math.min(0.08, p.acc * 0.007));
    ctx.save();
    ctx.translate(x0 + L * B.wheels[0], gy - r);
    ctx.rotate(-tilt);
    ctx.translate(-(x0 + L * B.wheels[0]), -(gy - r) + shake);
    // soya
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x0 + L / 2, gy + 2, L * 0.52, 4, 0, 0, Math.PI * 2); ctx.fill();
    const base = gy - r * 0.9;
    const pt = ([u, v]) => [x0 + u * L, base - v * H];
    const grad = ctx.createLinearGradient(0, base - H, 0, base);
    grad.addColorStop(0, shade(c.color, 1.35));
    grad.addColorStop(0.5, c.color);
    grad.addColorStop(1, shade(c.color, 0.55));
    ctx.fillStyle = grad;
    ctx.beginPath();
    B.body.forEach((q, i) => { const [X, Y] = pt(q); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    // oyna
    const wg = ctx.createLinearGradient(0, base - H, 0, base - H * 0.6);
    wg.addColorStop(0, 'rgba(186,230,253,0.95)');
    wg.addColorStop(1, 'rgba(30,58,138,0.9)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    B.win.forEach((q, i) => { const [X, Y] = pt(q); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
    ctx.closePath(); ctx.fill();
    // poyga chizig‘i, chiroqlar
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x0 + L * 0.04, base - H * 0.47, L * 0.9, Math.max(1.5, H * 0.06));
    ctx.fillStyle = '#fde68a'; ctx.fillRect(x0 + L - 4, base - H * 0.5, 4, H * 0.1);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(x0, base - H * 0.55, 3, H * 0.12);
    if (c.body === 'super' || c.body === 'coupe') { // qanot
      ctx.fillStyle = shade(c.color, 0.5);
      ctx.fillRect(x0 - 2, base - H * 0.82, L * 0.12, H * 0.06);
      ctx.fillRect(x0 + L * 0.04, base - H * 0.78, 2, H * 0.14);
    }
    if (p.flame > 0) drawFlame(ctx, x0, base - H * 0.32, L, 1);
    ctx.restore();
    B.wheels.forEach(u => drawWheel(ctx, x0 + u * L, gy - r, r, wheelAng));
  }

  function drawBike(ctx, p, x0, gy, L, wheelAng, shake) {
    const c = p.car, r = L * 0.2;
    const tilt = Math.max(-0.05, Math.min(0.14, p.acc * 0.012));
    const rx = x0 + r, fx = x0 + L - r;
    ctx.save();
    ctx.translate(rx, gy - r); ctx.rotate(-tilt); ctx.translate(-rx, -(gy - r) + shake);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x0 + L / 2, gy + 2, L * 0.5, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rx, gy - r); ctx.lineTo(x0 + L * 0.45, gy - r * 1.9); ctx.lineTo(fx, gy - r); ctx.stroke();
    const grad = ctx.createLinearGradient(0, gy - r * 3, 0, gy - r);
    grad.addColorStop(0, shade(c.color, 1.3)); grad.addColorStop(1, shade(c.color, 0.6));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0 + L * 0.18, gy - r * 1.8); ctx.lineTo(x0 + L * 0.35, gy - r * 2.5); ctx.lineTo(x0 + L * 0.72, gy - r * 2.7);
    ctx.lineTo(x0 + L * 0.88, gy - r * 2.1); ctx.lineTo(x0 + L * 0.7, gy - r * 1.6); ctx.closePath(); ctx.fill();
    // chavandoz
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.moveTo(x0 + L * 0.38, gy - r * 2.5); ctx.lineTo(x0 + L * 0.62, gy - r * 3.6); ctx.lineTo(x0 + L * 0.7, gy - r * 3.2); ctx.lineTo(x0 + L * 0.5, gy - r * 2.4); ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(x0 + L * 0.68, gy - r * 3.75, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(186,230,253,0.9)';
    ctx.fillRect(x0 + L * 0.7, gy - r * 3.9, r * 0.45, r * 0.25);
    if (p.flame > 0) drawFlame(ctx, x0 + L * 0.12, gy - r * 1.5, L, 0.8);
    ctx.restore();
    drawWheel(ctx, rx, gy - r, r, wheelAng);
    drawWheel(ctx, fx, gy - r, r, wheelAng);
  }

  /* ---------- Drag yo‘li ---------- */
  function drawStrip() {
    const { ctx, w: W, h: H } = strip;
    const light = document.body.classList.contains('light');
    // kamera: ikki mashina orasida, orasi uzoqlashsa uzoqlashadi
    const racers = players;
    const xs = racers.map(p => p.x);
    const lead = Math.max(...xs), tail = Math.min(...xs);
    const targetScale = mode === 'garage' ? 9 : Math.max(1.6, Math.min(9, (W * 0.5) / (lead - tail + 10)));
    const targetX = mode === 'garage' ? -2 : (lead + tail) / 2 - 1;
    cam.scale += (targetScale - cam.scale) * 0.08;
    cam.x += (targetX - cam.x) * 0.15;
    const sx = x => W / 2 + (x - cam.x) * cam.scale;
    const horizon = H * 0.42;

    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, light ? '#93c5fd' : '#0b1026');
    sky.addColorStop(1, light ? '#e0f2fe' : '#312e81');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon);
    // shahar siluetlari (parallaks)
    const off = (((cam.x * cam.scale * 0.12) % 816) + 816) % 816;
    // shahar siluetlari bir marta alohida canvas'ga chiziladi, keyin faqat suriladi
    const key = (light ? 'l' : 'd') + Math.round(horizon);
    if (!skyTile || skyTile.key !== key) {
      const c = document.createElement('canvas'), dpr = canvasDPR();
      c.width = 816 * dpr; c.height = Math.ceil(horizon * dpr);
      const b = c.getContext('2d');
      b.scale(dpr, dpr);
      skyline.forEach(bd => {
        b.fillStyle = light ? 'rgba(71,85,105,0.55)' : 'rgba(15,23,42,0.95)';
        b.fillRect(bd.x, horizon - bd.h, bd.w, bd.h);
        if (!light && bd.lit) {
          b.fillStyle = 'rgba(253,224,71,0.55)';
          for (let wy = horizon - bd.h + 5; wy < horizon - 4; wy += 8) for (let wx = bd.x + 3; wx < bd.x + bd.w - 3; wx += 6) if ((wx + wy) % 3 < 1.5) b.fillRect(wx, wy, 2, 3);
        }
      });
      skyTile = { c, key };
    }
    for (let x = -off; x < W; x += 816) ctx.drawImage(skyTile.c, x, 0, 816, horizon);
    // asfalt
    const road = ctx.createLinearGradient(0, horizon, 0, H);
    road.addColorStop(0, light ? '#64748b' : '#1f2937');
    road.addColorStop(1, light ? '#475569' : '#111827');
    ctx.fillStyle = road; ctx.fillRect(0, horizon, W, H - horizon);
    const lanes = racers.length > 1 ? [H * 0.93, H * 0.66] : [H * 0.86];
    // yo‘lak chiziqlari
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    const dash = 4;
    const from = Math.floor((cam.x - W / 2 / cam.scale) / dash) - 1, to = Math.ceil((cam.x + W / 2 / cam.scale) / dash) + 1;
    for (let k = from; k <= to; k++) if (k % 2 === 0) {
      const x = sx(k * dash);
      ctx.fillRect(x, (lanes[1] || lanes[0]) + (lanes[1] ? (lanes[0] - lanes[1]) / 2 : -40) - 1, dash * cam.scale, 2);
    }
    // chiroq ustunlari har 30 m
    for (let k = Math.floor(from * dash / 30); k <= Math.ceil(to * dash / 30); k++) {
      const x = sx(k * 30);
      if (x < -10 || x > W + 10) continue;
      ctx.fillStyle = light ? '#334155' : '#475569';
      ctx.fillRect(x - 1, horizon - 34, 2, 34);
      ctx.fillStyle = light ? '#fef9c3' : '#fde047';
      ctx.beginPath(); ctx.arc(x + 4, horizon - 34, 3, 0, Math.PI * 2); ctx.fill();
    }
    // start, masofa belgilari va marra
    const line = (x, checker) => {
      const X = sx(x);
      if (X < -20 || X > W + 20) return;
      if (checker) {
        const sz = 5;
        for (let y = horizon, row = 0; y < H; y += sz, row++) for (let c = 0; c < 2; c++) {
          ctx.fillStyle = (row + c) % 2 ? '#111' : '#fff';
          ctx.fillRect(X + c * sz, y, sz, sz);
        }
      } else { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(X, horizon, 3, H - horizon); }
    };
    line(0, false);
    [100, 200, 300].forEach(m => {
      const X = sx(m);
      if (X < -30 || X > W + 30) return;
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(X, horizon, 2, H - horizon);
      ctx.fillStyle = '#fff'; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(m + ' m', X, horizon - 4);
    });
    if (mode !== 'garage') line(DIST, true);

    // mashinalar: uzoqdagisi avval chiziladi
    const order = racers.map((p, i) => ({ p, i })).sort((a, b) => b.i - a.i);
    order.forEach(({ p, i }) => {
      const gy = lanes[i] ?? lanes[0];
      const scaleK = i === 0 ? 1 : 0.85;
      const L = Math.min(W * 0.28, 96) * scaleK;
      const front = sx(p.x);
      const shake = (state === 'free' || p.gear === 0) ? Math.sin(clock * p.rpm / 60) * (0.4 + (p.gas ? 0.8 : 0)) : 0;
      const wheelAng = p.x / 0.33;
      // tutun
      p.smoke.forEach(s => {
        ctx.fillStyle = `rgba(203,213,225,${Math.max(0, s.life) * 0.45})`;
        ctx.beginPath(); ctx.arc(sx(s.x) - L, gy - 6 - s.y * 6, s.r * 9 * scaleK, 0, Math.PI * 2); ctx.fill();
      });
      drawCar(ctx, p, front - L, gy, L, wheelAng, shake);
      if (racers.length > 1) {
        ctx.fillStyle = i === 0 ? '#38bdf8' : '#fb923c';
        ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(p.label, front - L / 2, gy - L * 0.5);
      }
      if (front < 8) { // ortda qolsa, chetda ko‘rsatkich
        ctx.fillStyle = i === 0 ? '#38bdf8' : '#fb923c';
        ctx.fillText('◀ ' + Math.round(lead - p.x) + ' m', 34, gy - 10);
      }
    });

    // start chiroqlari
    ctx.textAlign = 'center';
    if (mode !== 'garage' && state !== 'done') {
      const cx = W / 2, cy = 18;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRectPath(ctx, cx - 52, cy - 12, 104, 24, 12); ctx.fill();
      const n = state === 'pre' ? Math.min(3, Math.floor(raceT) + 1) : 0;
      const green = state === 'go';
      const fouled = players.some(p => p.foul);
      for (let k = 0; k < 4; k++) {
        let col = 'rgba(255,255,255,0.15)';
        if (k < 3 && (k < n || green)) col = green ? '#22c55e' : '#facc15';
        if (k === 3) col = fouled ? '#ef4444' : green ? '#22c55e' : 'rgba(255,255,255,0.15)';
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(cx - 36 + k * 24, cy, 7, 0, Math.PI * 2); ctx.fill();
      }
    }
    const msg = mode === 'garage' ? t('eng.garageHint') : state === 'ready' ? t('eng.pressStart')
      : state === 'go' && raceT - goAt < 1 ? t('eng.go') : '';
    if (msg) {
      ctx.font = `800 ${state === 'go' ? 26 : 14}px system-ui, sans-serif`;
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4;
      const y = mode === 'garage' ? 22 : 50;
      ctx.strokeText(msg, W / 2, y); ctx.fillText(msg, W / 2, y);
    }
  }

  /* ---------- Asboblar paneli ---------- */
  function dial(ctx, cx, cy, R, frac, max, step, label, fg, zones) {
    const A0 = Math.PI * 0.75, SW = Math.PI * 1.5;
    const ang = f => A0 + SW * Math.max(0, Math.min(1, f));
    const arc = (f0, f1, color, wdt) => { ctx.beginPath(); ctx.arc(cx, cy, R, ang(f0), ang(f1)); ctx.strokeStyle = color; ctx.lineWidth = wdt; ctx.stroke(); };
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, Math.PI * 2); ctx.fill();
    arc(0, 1, 'rgba(255,255,255,0.15)', 6);
    zones.forEach(([a, b, col]) => arc(a, b, col, 6));
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = `600 ${Math.max(8, Math.round(R * 0.17))}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let v = 0; v <= max + 0.001; v += step) {
      const a = ang(v / max);
      ctx.fillText(label(v), cx + Math.cos(a) * (R - R * 0.28), cy + Math.sin(a) * (R - R * 0.28));
    }
    const a = ang(frac);
    ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (R - 3), cy + Math.sin(a) * (R - 3)); ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  }

  function drawDash(s) {
    const { ctx, w: W, h: H, p } = s, c = p.car;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0f172a'); bg.addColorStop(1, '#1e293b');
    ctx.fillStyle = bg;
    roundRectPath(ctx, 0, 0, W, H, 16); ctx.fill();
    const r = p.rpm / c.redline;
    // shift chiroqlari
    const n = 10, flash = r >= PERFECT[0] && Math.floor(clock * 12) % 2 === 0;
    for (let k = 0; k < n; k++) {
      const on = r >= 0.6 + k * 0.035;
      const col = k < 4 ? '#22c55e' : k < 7 ? '#facc15' : '#ef4444';
      ctx.fillStyle = r >= PERFECT[0] ? (flash ? '#38bdf8' : 'rgba(56,189,248,0.2)') : on ? col : 'rgba(255,255,255,0.1)';
      ctx.beginPath(); ctx.arc(W / 2 - (n - 1) * 7 + k * 14, 10, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    const R = Math.min(W * 0.24, H * 0.4);
    const tx = W * 0.3, ty = H * 0.58;
    const max = Math.ceil(c.redline * 1.1 / 1000) * 1000;
    const zones = [[c.redline / max, 1, '#ef4444']];
    if (mode !== 'garage') {
      if (state === 'pre' || (state === 'go' && p.gear === 0) || state === 'ready') zones.push([LAUNCH[0] * c.redline / max, LAUNCH[1] * c.redline / max, '#38bdf8']);
      else zones.push([PERFECT[0] * c.redline / max, PERFECT[1] * c.redline / max, '#22c55e']);
    }
    dial(ctx, tx, ty, R, p.rpm / max, max, max > 10000 ? 2000 : 1000, v => v / 1000, '#fff', zones);
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${Math.round(R * 0.5)}px system-ui, sans-serif`;
    ctx.fillText(p.gear === 0 ? 'N' : p.gear, tx, ty + R * 0.42);
    ctx.font = `600 ${Math.round(R * 0.15)}px system-ui, sans-serif`;
    ctx.fillStyle = p.cutT > 0 ? '#ef4444' : 'rgba(255,255,255,0.65)';
    ctx.fillText('×1000 rpm', tx, ty + R * 0.82);
    // spidometr
    const R2 = R * 0.72, kx = W * 0.72, ky = H * 0.5;
    const kmh = p.v * 3.6;
    dial(ctx, kx, ky, R2, kmh / 300, 300, 100, v => v, '#fff', []);
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${Math.round(R2 * 0.4)}px system-ui, sans-serif`;
    ctx.fillText(Math.round(kmh), kx, ky + R2 * 0.5);
    ctx.font = `600 ${Math.round(R2 * 0.2)}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText('km/h', kx, ky + R2 * 0.85);
    // turbo bosimi
    if (c.turbo) {
      const bw = W * 0.26, bx = kx - bw / 2, by = H - 14;
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; roundRectPath(ctx, bx, by, bw, 6, 3); ctx.fill();
      ctx.fillStyle = '#38bdf8'; roundRectPath(ctx, bx, by, Math.max(4, bw * p.boost), 6, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '600 9px system-ui, sans-serif';
      ctx.fillText('TURBO ' + (p.boost * 1.4).toFixed(1) + ' bar', kx, by - 6);
    }
    if (p.noteT > 0) {
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillStyle = p.note === t('eng.perfect') ? '#22c55e' : '#fbbf24';
      ctx.fillText(p.note, W / 2, 26);
    }
  }

  function render() {
    drawStrip();
    sides.forEach(s => {
      drawDash(s);
      const p = s.p;
      s.info.textContent = mode === 'garage'
        ? `${p.car.type} · ${t('eng.redline')} ${p.car.redline} rpm`
        : `${Math.min(DIST, Math.round(p.x))} / ${DIST} m`;
    });
  }

  /* Pauzadan keyin birinchi tegish loopni qayta yoqadi */
  function wake() {
    if (!paused || !stage) return;
    paused = false;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    raf = requestAnimationFrame(loop);
  }

  function stats() {
    if (mode === 'pvp') return UI.stats([]); // 1v1 da ekran joyi tugmalarga kerak
    const p = players[0];
    const best = Store.get('engine:best:' + p.carId, null);
    UI.stats([[t('eng.car'), p.car.name], [t('ui.record'), best === null ? '—' : best.toFixed(3) + ' s']]);
  }

  function controls() {
    const btns = ['garage', 'bot', 'pvp'].map(m => ({ label: t('eng.mode.' + m), active: m === mode, onClick: () => setup(m) }));
    if (mode !== 'garage') btns.push({ label: state === 'done' ? t('ui.again') : '🚦 ' + t('eng.start'), primary: true, disabled: state === 'pre' || state === 'go', onClick: startRace });
    UI.controls(btns);
  }

  function onKey(e) {
    if (UI.modalOpen() || !players.length) return;
    const down = e.type === 'keydown';
    if (down) wake();
    const p1 = players[0], p2 = mode === 'pvp' ? players[1] : null;
    if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); p1.gas = down; }
    else if ((e.key === 'ArrowRight' || e.key === 'Enter') && down && !e.repeat) { e.preventDefault(); shift(p1); }
    else if (p2 && (e.key === 'w' || e.key === 'W')) p2.gas = down;
    else if (p2 && (e.key === 'd' || e.key === 'D') && down && !e.repeat) shift(p2);
    else if ((e.key === 's' || e.key === 'S') && down && mode !== 'garage') startRace();
  }

  I18n.add({
    uz: { 'eng.title': 'Motor', 'eng.desc': '7 xil dvigatel ovozi va 1v1 drag-poyga',
          'eng.help': '⛽ Gaz — bosib turing, ⬆ — uzatma. ◀ ▶ bilan mashina tanlang. Startda strelka ko‘k zonada bo‘lsin, yashil chiroqda ⬆ bosing. Chiroqlar ko‘k miltillaganda almashtiring — mukammal! Klaviatura: 1-o‘yinchi Space/→, 2-o‘yinchi W/D, S — start.',
          'eng.mode.garage': '🔧 Garaj', 'eng.mode.bot': '🤖 Botga qarshi', 'eng.mode.pvp': '👥 1v1',
          'eng.gas': 'Gaz', 'eng.shift': 'Uzatma', 'eng.pop': 'Pat', 'eng.start': 'Start', 'eng.go': 'KET!', 'eng.you': 'Siz',
          'eng.pressStart': 'Start tugmasini bosing, gazni ushlab turing', 'eng.garageHint': 'Gazni bosib turing va dvigatelni tinglang 🔊',
          'eng.foul': 'Erta start!', 'eng.dnf': 'Marraga yetmadi', 'eng.bog': 'Dvigatel bo‘g‘ildi', 'eng.spin': 'G‘ildirak buksovka qildi', 'eng.goodLaunch': 'Zo‘r start!',
          'eng.perfect': 'MUKAMMAL!', 'eng.good': 'Yaxshi', 'eng.early': 'Erta',
          'eng.react': 'reaksiya {r} s', 'eng.botWins': 'Bot yutdi', 'eng.playerWins': '🏆 {n}-o‘yinchi yutdi!',
          'eng.car': 'Mashina', 'eng.redline': 'chegara', 'eng.best': '402 m: {t} s',
          'eng.share': 'Motor o‘yinida 402 metrni {t} soniyada bosib o‘tdim ({e})!',
          'eng.share1v1': 'Motor 1v1 drag-poygasida {n}-o‘yinchi {t} s bilan yutdi!' },
    ru: { 'eng.title': 'Мотор', 'eng.desc': '7 звуков двигателей и драг-гонка 1 на 1',
          'eng.help': 'Держите ⛽ Газ, ⬆ — передача. ◀ ▶ — выбор машины. На старте стрелка в синей зоне, жмите ⬆ на зелёный. Переключайте, когда огни мигают синим — идеально! Клавиатура: игрок 1 Space/→, игрок 2 W/D, S — старт.',
          'eng.mode.garage': '🔧 Гараж', 'eng.mode.bot': '🤖 Против бота', 'eng.mode.pvp': '👥 1 на 1',
          'eng.gas': 'Газ', 'eng.shift': 'Передача', 'eng.pop': 'Выхлоп', 'eng.start': 'Старт', 'eng.go': 'ПОЕХАЛИ!', 'eng.you': 'Вы',
          'eng.pressStart': 'Нажмите «Старт» и держите газ', 'eng.garageHint': 'Держите газ и слушайте мотор 🔊',
          'eng.foul': 'Фальстарт!', 'eng.dnf': 'Не финишировал', 'eng.bog': 'Мотор захлебнулся', 'eng.spin': 'Пробуксовка', 'eng.goodLaunch': 'Отличный старт!',
          'eng.perfect': 'ИДЕАЛЬНО!', 'eng.good': 'Хорошо', 'eng.early': 'Рано',
          'eng.react': 'реакция {r} с', 'eng.botWins': 'Бот победил', 'eng.playerWins': '🏆 Победил игрок {n}!',
          'eng.car': 'Машина', 'eng.redline': 'отсечка', 'eng.best': '402 м: {t} с',
          'eng.share': 'Проехал 402 метра за {t} с в «Моторе» ({e})!',
          'eng.share1v1': 'В драг-гонке «Мотор» 1 на 1 победил игрок {n} — {t} с!' },
    en: { 'eng.title': 'Engine', 'eng.desc': '7 engine sounds and 1v1 drag racing',
          'eng.help': 'Hold ⛽ Gas, tap ⬆ to shift. Pick a car with ◀ ▶. Keep the needle in the blue zone at the start and tap ⬆ on green. Shift when the lights flash blue for a perfect shift! Keys: player 1 Space/→, player 2 W/D, S to start.',
          'eng.mode.garage': '🔧 Garage', 'eng.mode.bot': '🤖 Vs bot', 'eng.mode.pvp': '👥 1v1',
          'eng.gas': 'Gas', 'eng.shift': 'Shift', 'eng.pop': 'Pop', 'eng.start': 'Start', 'eng.go': 'GO!', 'eng.you': 'You',
          'eng.pressStart': 'Press Start and hold the gas', 'eng.garageHint': 'Hold the gas and listen to the engine 🔊',
          'eng.foul': 'Jump start!', 'eng.dnf': 'Did not finish', 'eng.bog': 'Engine bogged', 'eng.spin': 'Wheelspin', 'eng.goodLaunch': 'Great launch!',
          'eng.perfect': 'PERFECT!', 'eng.good': 'Good', 'eng.early': 'Early',
          'eng.react': 'reaction {r} s', 'eng.botWins': 'Bot wins', 'eng.playerWins': '🏆 Player {n} wins!',
          'eng.car': 'Car', 'eng.redline': 'redline', 'eng.best': '402 m: {t} s',
          'eng.share': 'I ran 402 m in {t} s in Engine ({e})!',
          'eng.share1v1': 'Player {n} won the Engine 1v1 drag race in {t} s!' }
  });

  App.register({
    id: 'engine',
    title: () => t('eng.title'),
    icon: '🔊',
    color: '#f97316',
    desc: () => t('eng.desc'),
    best: () => { const b = Store.get('engine:best:' + Store.get('engine:car1', 'muscle'), null); return b === null ? null : t('eng.best', { t: b.toFixed(2) }); },
    mount(el) {
      stage = el;
      UI.help(t('eng.help'));
      document.addEventListener('keydown', onKey);
      document.addEventListener('keyup', onKey);
      setup(Store.get('engine:mode', 'garage'));
    },
    pause() {
      if (paused) return;
      paused = true;
      cancelAnimationFrame(raf);
      players.forEach(p => { p.gas = false; p.audio && p.audio.mute(); });
    },
    unmount() {
      stopAll();
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKey);
      stage = null;
    },
    _sim: { CARS, step, makePlayer, RATIOS, PERFECT } // faqat sinov uchun
  });
})();
