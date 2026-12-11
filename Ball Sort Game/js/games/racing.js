'use strict';

/* Poyga: 3 qatorli yo‘lda mashinalardan qoching, tanga va nitro yig‘ing */
(() => {
  const LANES = 3;
  const TRAFFIC_COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#e5e7eb', '#a855f7', '#06b6d4', '#f97316'];
  const REL = 0.55;          // boshqa mashinalar sizdan sekinroq
  const NITRO_TIME = 2.5;    // soniya
  const DAY_LEN = 1500;      // shuncha metrdan keyin kun/tun almashadi

  let stage, canvas, ctx, W, H, roadL, laneW, carW, carH, car;
  let raf, last, state, player, traffic, items, speed, dist, coinCount, smashed, roadOff;
  let spawnCD, itemCD, frame, crashAt, nitro, nitroLeft, night, tilt;

  const laneX = i => roadL + laneW * (i + 0.5);
  const meters = () => Math.floor(dist / (carH * 0.5));
  const points = () => meters() + coinCount * 10 + smashed * 5;

  function layout() {
    W = Math.floor(Math.min(stage.clientWidth || window.innerWidth, 440));
    H = Math.floor(Math.max(340, Math.min(window.innerHeight - 330, W * 1.7)));
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    roadL = W * 0.09;
    laneW = (W - roadL * 2) / LANES;
    carW = laneW * 0.58;
    carH = carW * 1.8;
  }

  function reset() {
    cancelAnimationFrame(raf);
    car = CARS.find(c => c.id === Store.get('racing:car', 'red')) || CARS[0];
    player = { lane: 1, x: laneX(1) };
    traffic = [];
    items = [];
    speed = H * 0.6;
    dist = 0;
    coinCount = 0;
    smashed = 0;
    roadOff = 0;
    spawnCD = carH;
    itemCD = carH * 2;
    frame = 0;
    crashAt = null;
    nitro = 1;
    nitroLeft = 0;
    night = 0;
    state = 'ready';
    stats();
    controls();
    draw();
  }

  function start() {
    state = 'run';
    last = performance.now();
    controls();
    raf = requestAnimationFrame(loop);
  }

  function pause() {
    if (state !== 'run') return;
    state = 'paused';
    cancelAnimationFrame(raf);
    controls();
    draw();
  }

  function setLane(lane) {
    if (UI.modalOpen()) return;
    if (state === 'ready' || state === 'paused') start();
    if (state !== 'run') return;
    lane = Math.max(0, Math.min(LANES - 1, lane));
    if (lane !== player.lane) {
      player.lane = lane;
      Sound.tone(300, 0.05, 'triangle', 0.06);
    }
  }
  const steer = d => setLane(player.lane + d);

  function useNitro() {
    if (state === 'ready') start();
    if (state !== 'run' || nitroLeft > 0 || nitro <= 0) return Sound.error();
    nitro--;
    nitroLeft = NITRO_TIME;
    Sound.tone(180, 0.4, 'sawtooth', 0.08);
    Sound.tone(360, 0.4, 'sawtooth', 0.05, 0.1);
    Sound.vibrate(60);
    controls();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    if (state === 'run') raf = requestAnimationFrame(loop);
  }

  const laneBusy = (lane, y, range) => traffic.some(c => c.lane === lane && Math.abs(c.y - y) < range);

  function update(dt) {
    frame++;
    speed = Math.min(H * 1.9, speed + dt * H * 0.018);
    if (nitroLeft > 0) { nitroLeft -= dt; if (nitroLeft <= 0) controls(); }
    const boost = nitroLeft > 0 ? 1.7 : 1;
    const move = speed * boost * dt;
    dist += move;
    roadOff = (roadOff + move) % (carH * 0.9);
    player.x += (laneX(player.lane) - player.x) * Math.min(1, dt * 14);

    // kun/tun: yumshoq o‘tish
    const targetNight = Math.floor(meters() / DAY_LEN) % 2;
    night += (targetNight - night) * Math.min(1, dt * 0.8);

    spawnCD -= move * REL;
    if (spawnCD <= 0) {
      const lanes = shuffle([0, 1, 2]);
      const count = Math.random() < 0.3 + Math.min(0.3, dist / (H * 400)) ? 2 : 1; // bitta qator doim bo‘sh
      lanes.slice(0, count).forEach(lane => traffic.push({
        lane, y: -carH, color: TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)]
      }));
      spawnCD = carH * (2.4 + Math.random() * 1.2);
    }
    itemCD -= move * REL;
    if (itemCD <= 0) {
      const lane = Math.floor(Math.random() * LANES);
      if (!laneBusy(lane, -carH, carH * 1.6)) items.push({ lane, y: -carH * 0.5, kind: Math.random() < 0.12 ? 'nitro' : 'coin' });
      itemCD = carH * (1.5 + Math.random() * 2);
    }

    traffic.forEach(c => {
      c.y += move * REL;
      if (c.hit) { c.vx = c.vx || (Math.random() < 0.5 ? -1 : 1) * W; c.dx = (c.dx || 0) + c.vx * dt; }
    });
    items.forEach(c => { c.y += move * REL; });
    traffic = traffic.filter(c => c.y < H + carH && Math.abs(c.dx || 0) < W);
    items = items.filter(c => c.y < H + carH && !c.taken);

    const py = H - carH * 1.25;
    for (const c of traffic) {
      if (c.hit) continue;
      if (Math.abs(laneX(c.lane) - player.x) < carW * 0.76 && Math.abs(c.y - py) < carH * 0.84) {
        if (nitroLeft > 0) { // nitro paytida mashinalar chetga uchib ketadi
          c.hit = true;
          smashed++;
          Sound.tone(120, 0.15, 'square', 0.08);
          Sound.vibrate(30);
        } else return crash();
      }
    }
    for (const c of items) {
      if (Math.abs(laneX(c.lane) - player.x) < carW * 0.7 && Math.abs(c.y - py) < carH * 0.7) {
        c.taken = true;
        if (c.kind === 'coin') { coinCount++; Sound.coin(); }
        else { nitro = Math.min(3, nitro + 1); Sound.pop(); controls(); }
      }
    }
    if (frame % 10 === 0) stats();
  }

  function crash() {
    state = 'over';
    crashAt = { x: player.x, y: H - carH * 1.25 };
    cancelAnimationFrame(raf);
    Sound.lose();
    const s = points();
    const best = Store.get('racing:best', 0);
    const record = s > best;
    if (record) Store.set('racing:best', s);
    if (coinCount) Wallet.add(coinCount);
    if (s >= 200) Stats.win('racing');
    if (s >= 1000) Achievements.unlock('race_1000');
    stats();
    controls();
    draw();
    setTimeout(() => UI.modal({
      title: '💥 ' + t('race.crash'),
      text: t('race.result', { m: meters(), c: coinCount, s }) + (record ? ' ' + t('ui.newRecord') : ''),
      share: t('race.share', { s, m: meters() }),
      buttons: [{ label: t('ui.again'), primary: true, onClick: reset }]
    }), 500);
  }

  /* ---------- Chizish ---------- */
  function rr(x, y, w, hh, r) { roundRectPath(ctx, x, y, w, hh, r); }

  function drawCar(cx, cy, color, isPlayer, dx = 0) {
    const x = cx - carW / 2 + dx, y = cy - carH / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(x + 3, y + 5, carW, carH, carW * 0.25); ctx.fill();
    ctx.fillStyle = '#111';
    const ww = carW * 0.16, wh = carH * 0.2;
    [[x - ww * 0.4, y + carH * 0.14], [x + carW - ww * 0.6, y + carH * 0.14],
     [x - ww * 0.4, y + carH * 0.66], [x + carW - ww * 0.6, y + carH * 0.66]]
      .forEach(([wx, wy]) => { rr(wx, wy, ww, wh, 3); ctx.fill(); });
    const grad = ctx.createLinearGradient(x, 0, x + carW, 0);
    grad.addColorStop(0, color);
    grad.addColorStop(0.45, color);
    grad.addColorStop(0.5, '#ffffff88');
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, color);
    ctx.fillStyle = grad;
    rr(x, y, carW, carH, carW * 0.28); ctx.fill();
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    rr(x + carW * 0.15, y + carH * 0.22, carW * 0.7, carH * 0.18, 5); ctx.fill();
    rr(x + carW * 0.18, y + carH * 0.66, carW * 0.64, carH * 0.12, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(x + carW * 0.2, y + carH * 0.42, carW * 0.6, carH * 0.22, 6); ctx.fill();
    ctx.fillStyle = '#fef9c3';
    rr(x + carW * 0.1, y + 2, carW * 0.22, carH * 0.05, 3); ctx.fill();
    rr(x + carW * 0.68, y + 2, carW * 0.22, carH * 0.05, 3); ctx.fill();
    ctx.fillStyle = '#dc2626';
    rr(x + carW * 0.1, y + carH * 0.94, carW * 0.22, carH * 0.045, 3); ctx.fill();
    rr(x + carW * 0.68, y + carH * 0.94, carW * 0.22, carH * 0.045, 3); ctx.fill();
    if (!isPlayer) return;
    if (car.id === 'police') {
      const on = Math.floor(frame / 8) % 2;
      ctx.fillStyle = on ? '#ef4444' : '#3b82f6';
      rr(x + carW * 0.2, y + carH * 0.47, carW * 0.28, carH * 0.08, 3); ctx.fill();
      ctx.fillStyle = on ? '#3b82f6' : '#ef4444';
      rr(x + carW * 0.52, y + carH * 0.47, carW * 0.28, carH * 0.08, 3); ctx.fill();
    } else if (car.id === 'taxi') {
      ctx.fillStyle = '#111';
      rr(x + carW * 0.3, y + carH * 0.48, carW * 0.4, carH * 0.07, 3); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      rr(cx - carW * 0.06, y + carH * 0.02, carW * 0.12, carH * 0.96, 3); ctx.fill();
    }
    if (nitroLeft > 0) { // olov
      const fl = carH * (0.25 + Math.random() * 0.15);
      const g = ctx.createLinearGradient(0, y + carH, 0, y + carH + fl);
      g.addColorStop(0, '#fde047'); g.addColorStop(0.5, '#f97316'); g.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = g;
      [0.28, 0.72].forEach(k => {
        ctx.beginPath();
        ctx.moveTo(x + carW * (k - 0.1), y + carH);
        ctx.lineTo(x + carW * k, y + carH + fl);
        ctx.lineTo(x + carW * (k + 0.1), y + carH);
        ctx.fill();
      });
    }
  }

  function draw() {
    if (!ctx) return;
    const stripe = carH * 0.9;
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#15803d';
    for (let y = -stripe + roadOff; y < H; y += stripe) {
      ctx.fillRect(0, y, roadL, stripe / 2);
      ctx.fillRect(W - roadL, y, roadL, stripe / 2);
    }
    ctx.fillStyle = '#2b2f3a';
    ctx.fillRect(roadL, 0, W - roadL * 2, H);
    for (let y = -stripe + roadOff, k = 0; y < H; y += stripe / 2, k++) {
      ctx.fillStyle = k % 2 ? '#ef4444' : '#f8fafc';
      ctx.fillRect(roadL - 6, y, 6, stripe / 2);
      ctx.fillRect(W - roadL, y, 6, stripe / 2);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 1; i < LANES; i++) {
      const x = roadL + laneW * i - 2;
      for (let y = -stripe + roadOff; y < H; y += stripe) ctx.fillRect(x, y, 4, stripe * 0.5);
    }
    items.forEach(c => {
      const cx = laneX(c.lane), r = carW * 0.26;
      if (c.kind === 'nitro') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(cx, c.y, r * 1.1, 0, Math.PI * 2); ctx.fill();
        ctx.font = `${r * 1.5}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⚡', cx, c.y + 1);
        return;
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(cx, c.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a16207'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, c.y, r * 0.65, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.arc(cx - r * 0.35, c.y - r * 0.35, r * 0.2, 0, Math.PI * 2); ctx.fill();
    });
    traffic.forEach(c => drawCar(laneX(c.lane), c.y, c.color, false, c.dx || 0));
    const py = H - carH * 1.25;
    drawCar(player.x, py, car.color, true);

    // tun: qorong‘ilik va fara nurlari
    if (night > 0.02) {
      ctx.fillStyle = `rgba(2,6,23,${0.62 * night})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, py - carH / 2, 0, py - carH * 3.1);
      g.addColorStop(0, `rgba(254,249,195,${0.32 * night})`);
      g.addColorStop(1, 'rgba(254,249,195,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(player.x - carW * 0.3, py - carH / 2);
      ctx.lineTo(player.x - carW * 0.9, py - carH * 3.1);
      ctx.lineTo(player.x + carW * 0.9, py - carH * 3.1);
      ctx.lineTo(player.x + carW * 0.3, py - carH / 2);
      ctx.fill();
      traffic.forEach(c => {
        ctx.fillStyle = `rgba(239,68,68,${0.5 * night})`;
        ctx.beginPath(); ctx.arc(laneX(c.lane) + (c.dx || 0), c.y + carH / 2, carW * 0.35, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalCompositeOperation = 'source-over';
    }

    if (crashAt) {
      ctx.font = `${carW}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('💥', crashAt.x, crashAt.y - carH * 0.3);
    }
    if (state === 'ready' || state === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `bold ${Math.round(W * 0.06)}px system-ui, sans-serif`;
      ctx.fillText(state === 'ready' ? t('ui.tapToStart') : t('ui.paused'), W / 2, H / 2 - 16);
      ctx.font = `${Math.round(W * 0.04)}px system-ui, sans-serif`;
      ctx.fillText(tilt ? t('race.tiltHint') : t('race.tapHint'), W / 2, H / 2 + 18);
    }
  }

  function stats() {
    UI.stats([
      [t('race.dist'), meters() + ' m'],
      ['🪙', coinCount],
      [t('race.speed'), Math.round(speed * (nitroLeft > 0 ? 1.7 : 1) / H * 100) + ' km/h'],
      [t('ui.record'), Store.get('racing:best', 0)]
    ]);
  }

  function controls() {
    UI.controls([
      { label: `⚡ ${t('race.nitro')} ×${nitro}`, onClick: useNitro, disabled: state === 'over' || nitro <= 0 || nitroLeft > 0 },
      { label: state === 'paused' ? t('ui.resume') : t('ui.pause'), onClick: () => (state === 'paused' ? start() : pause()), disabled: state === 'ready' || state === 'over' },
      { label: (tilt ? '📱✓ ' : '📱 ') + t('race.tilt'), active: tilt, onClick: toggleTilt },
      { label: t('ui.restart'), onClick: reset }
    ]);
  }

  function onTilt(e) {
    if (e.gamma == null || state !== 'run') return;
    setLane(e.gamma < -12 ? 0 : e.gamma > 12 ? 2 : 1);
  }

  /* Telefonni qiyshaytirib boshqarish */
  async function toggleTilt() {
    if (!tilt) {
      if (!('DeviceOrientationEvent' in window)) { UI.toast(t('race.noTilt')); return; }
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        try { if (await DeviceOrientationEvent.requestPermission() !== 'granted') return; } catch { return; }
      }
      tilt = true;
      window.addEventListener('deviceorientation', onTilt);
    } else {
      tilt = false;
      window.removeEventListener('deviceorientation', onTilt);
    }
    Store.set('racing:tilt', tilt);
    controls();
    draw();
  }

  function onKey(e) {
    const d = KEY_DIR[e.key];
    if (d === 'left' || d === 'right') { e.preventDefault(); steer(d === 'left' ? -1 : 1); }
    else if (d === 'up') { e.preventDefault(); useNitro(); }
    else if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      if (state === 'run') pause(); else if (state !== 'over') start();
    }
  }

  function onPointer(e) {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    steer(e.clientX - r.left < r.width / 2 ? -1 : 1);
  }

  I18n.add({
    uz: {
      'race.title': 'Poyga', 'race.desc': 'Mashinalardan qoching, tanga va nitro yig‘ing',
      'race.help': 'Chap/o‘ng tomonga teging yoki ◀ ▶. ⚡ Nitro tezlashtiradi va mashinalarni chetga uloqtiradi. Yangi mashinalar do‘konda.',
      'race.crash': 'Avariya!', 'race.result': 'Masofa: {m} m · Tangalar: {c} · Ochko: {s}.',
      'race.share': 'Poygada {s} ochko yig‘dim ({m} m)!', 'race.dist': 'Masofa', 'race.speed': 'Tezlik',
      'race.nitro': 'Nitro', 'race.tilt': 'Qiyshaytirish', 'race.noTilt': 'Bu qurilmada giroskop yo‘q',
      'race.tapHint': 'Chap / o‘ng tomonga teging', 'race.tiltHint': 'Telefonni chapga / o‘ngga qiyshaytiring',
      'race.points': '{n} ochko'
    },
    ru: {
      'race.title': 'Гонка', 'race.desc': 'Уворачивайтесь от машин, собирайте монеты и нитро',
      'race.help': 'Нажимайте слева/справа или ◀ ▶. ⚡ Нитро ускоряет и раскидывает машины. Новые машины — в магазине.',
      'race.crash': 'Авария!', 'race.result': 'Дистанция: {m} м · Монеты: {c} · Очки: {s}.',
      'race.share': 'Набрал {s} очков в гонке ({m} м)!', 'race.dist': 'Дистанция', 'race.speed': 'Скорость',
      'race.nitro': 'Нитро', 'race.tilt': 'Наклон', 'race.noTilt': 'На устройстве нет гироскопа',
      'race.tapHint': 'Нажимайте слева / справа', 'race.tiltHint': 'Наклоняйте телефон влево / вправо',
      'race.points': '{n} очков'
    },
    en: {
      'race.title': 'Racing', 'race.desc': 'Dodge cars, grab coins and nitro',
      'race.help': 'Tap left/right or use ◀ ▶. ⚡ Nitro speeds you up and knocks cars aside. Buy new cars in the shop.',
      'race.crash': 'Crash!', 'race.result': 'Distance: {m} m · Coins: {c} · Points: {s}.',
      'race.share': 'I scored {s} points in Racing ({m} m)!', 'race.dist': 'Distance', 'race.speed': 'Speed',
      'race.nitro': 'Nitro', 'race.tilt': 'Tilt', 'race.noTilt': 'This device has no gyroscope',
      'race.tapHint': 'Tap left / right', 'race.tiltHint': 'Tilt the phone left / right',
      'race.points': '{n} pts'
    }
  });

  App.register({
    id: 'racing',
    title: () => t('race.title'),
    icon: '🏎️',
    color: '#ef4444',
    desc: () => t('race.desc'),
    best: () => { const b = Store.get('racing:best', 0); return b ? t('race.points', { n: b }) : null; },
    mount(el) {
      stage = el;
      canvas = h('canvas', { class: 'race-canvas' });
      ctx = canvas.getContext('2d');
      const pad = h('div', { class: 'race-pad' },
        h('button', { class: 'btn race-btn', 'aria-label': '◀', onpointerdown: e => { e.preventDefault(); steer(-1); } }, '◀'),
        h('button', { class: 'btn race-btn nitro', 'aria-label': 'Nitro', onpointerdown: e => { e.preventDefault(); useNitro(); } }, '⚡'),
        h('button', { class: 'btn race-btn', 'aria-label': '▶', onpointerdown: e => { e.preventDefault(); steer(1); } }, '▶'));
      stage.replaceChildren(canvas, pad);
      layout();
      canvas.addEventListener('pointerdown', onPointer);
      document.addEventListener('keydown', onKey);
      tilt = false;
      if (Store.get('racing:tilt', false) && typeof DeviceOrientationEvent !== 'undefined' &&
          typeof DeviceOrientationEvent.requestPermission !== 'function') {
        tilt = true;
        window.addEventListener('deviceorientation', onTilt);
      }
      UI.help(t('race.help'));
      reset();
    },
    pause,
    unmount() {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('deviceorientation', onTilt);
      stage = canvas = ctx = null;
    }
  });
})();
