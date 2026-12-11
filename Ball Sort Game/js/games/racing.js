'use strict';

/* Poyga: 3 qatorli yo‘lda mashinalardan qoching, tangalarni yig‘ing */
(() => {
  const LANES = 3;
  const TRAFFIC_COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#e5e7eb', '#a855f7', '#06b6d4', '#f97316'];
  const REL = 0.55; // boshqa mashinalar sizdan sekinroq yuradi

  let stage, canvas, ctx, W, H, roadL, laneW, carW, carH;
  let raf, last, state, player, traffic, coins, speed, dist, coinCount, roadOff, spawnCD, coinCD, frame, crashAt;

  const laneX = i => roadL + laneW * (i + 0.5);
  const score = () => Math.floor(dist / (carH * 0.5));

  function layout() {
    const maxW = Math.min(stage.clientWidth || window.innerWidth, 440);
    W = Math.floor(maxW);
    const avail = window.innerHeight - 320; // statistika, tugmalar sig‘sin
    H = Math.floor(Math.max(340, Math.min(avail, W * 1.7)));
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const margin = W * 0.09;
    roadL = margin;
    laneW = (W - margin * 2) / LANES;
    carW = laneW * 0.58;
    carH = carW * 1.8;
  }

  function reset() {
    cancelAnimationFrame(raf);
    player = { lane: 1, x: laneX(1) };
    traffic = [];
    coins = [];
    speed = H * 0.6;
    dist = 0;
    coinCount = 0;
    roadOff = 0;
    spawnCD = carH;
    coinCD = carH * 2;
    frame = 0;
    crashAt = null;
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

  function steer(d) {
    if (UI.modalOpen()) return;
    if (state === 'ready' || state === 'paused') start();
    if (state !== 'run') return;
    const lane = Math.max(0, Math.min(LANES - 1, player.lane + d));
    if (lane !== player.lane) {
      player.lane = lane;
      Sound.tone(300, 0.05, 'triangle', 0.06);
    }
  }

  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    update(dt);
    draw();
    if (state === 'run') raf = requestAnimationFrame(loop);
  }

  function laneBusy(lane, y, range) {
    return traffic.some(c => c.lane === lane && Math.abs(c.y - y) < range);
  }

  function update(dt) {
    frame++;
    speed = Math.min(H * 1.9, speed + dt * H * 0.018);
    const move = speed * dt;
    dist += move;
    roadOff = (roadOff + move) % (carH * 0.9);
    player.x += (laneX(player.lane) - player.x) * Math.min(1, dt * 14);

    // yangi mashinalar
    spawnCD -= move * REL;
    if (spawnCD <= 0) {
      const lanes = shuffle([0, 1, 2]);
      const count = Math.random() < 0.3 + Math.min(0.3, dist / (H * 400)) ? 2 : 1; // bitta qator doim bo‘sh
      lanes.slice(0, count).forEach(lane => traffic.push({
        lane, y: -carH, color: TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)]
      }));
      spawnCD = carH * (2.4 + Math.random() * 1.2);
    }
    // tangalar
    coinCD -= move * REL;
    if (coinCD <= 0) {
      const lane = Math.floor(Math.random() * LANES);
      if (!laneBusy(lane, -carH, carH * 1.6)) coins.push({ lane, y: -carH * 0.5 });
      coinCD = carH * (1.5 + Math.random() * 2);
    }

    traffic.forEach(c => { c.y += move * REL; });
    coins.forEach(c => { c.y += move * REL; });
    traffic = traffic.filter(c => c.y < H + carH);
    coins = coins.filter(c => c.y < H + carH && !c.taken);

    // to‘qnashuv
    const py = H - carH * 1.25;
    const shrinkX = carW * 0.12, shrinkY = carH * 0.08;
    for (const c of traffic) {
      const cx = laneX(c.lane);
      if (Math.abs(cx - player.x) < carW - shrinkX * 2 && Math.abs(c.y - py) < carH - shrinkY * 2) {
        return crash();
      }
    }
    for (const c of coins) {
      if (Math.abs(laneX(c.lane) - player.x) < carW * 0.7 && Math.abs(c.y - py) < carH * 0.7) {
        c.taken = true;
        coinCount++;
        Sound.pop();
      }
    }
    if (frame % 10 === 0) stats();
  }

  function crash() {
    state = 'over';
    crashAt = { x: player.x, y: H - carH * 1.25 };
    cancelAnimationFrame(raf);
    Sound.lose();
    const s = score() + coinCount * 10;
    const best = Store.get('racing:best', 0);
    const record = s > best;
    if (record) Store.set('racing:best', s);
    Store.set('racing:coins', Store.get('racing:coins', 0) + coinCount);
    stats();
    controls();
    draw();
    setTimeout(() => UI.modal({
      title: '💥 Avariya!',
      text: `Masofa: ${score()} m · Tangalar: ${coinCount} · Jami ochko: ${s}` + (record ? ' — yangi rekord!' : ''),
      buttons: [{ label: '🔄 Yana', primary: true, onClick: reset }]
    }), 500);
  }

  /* ---------- Chizish ---------- */
  function rr(x, y, w, hh, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + hh, r);
    ctx.arcTo(x + w, y + hh, x, y + hh, r);
    ctx.arcTo(x, y + hh, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCar(cx, cy, color, isPlayer) {
    const x = cx - carW / 2, y = cy - carH / 2;
    // soya
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(x + 3, y + 5, carW, carH, carW * 0.25); ctx.fill();
    // g‘ildiraklar
    ctx.fillStyle = '#111';
    const ww = carW * 0.16, wh = carH * 0.2;
    [[x - ww * 0.4, y + carH * 0.14], [x + carW - ww * 0.6, y + carH * 0.14],
     [x - ww * 0.4, y + carH * 0.66], [x + carW - ww * 0.6, y + carH * 0.66]]
      .forEach(([wx, wy]) => { rr(wx, wy, ww, wh, 3); ctx.fill(); });
    // kuzov
    const grad = ctx.createLinearGradient(x, 0, x + carW, 0);
    grad.addColorStop(0, color);
    grad.addColorStop(0.5, '#ffffff55');
    grad.addColorStop(0.52, color);
    grad.addColorStop(1, color);
    ctx.fillStyle = grad;
    rr(x, y, carW, carH, carW * 0.28); ctx.fill();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.6;
    rr(x, y, carW, carH, carW * 0.28); ctx.fill();
    ctx.globalAlpha = 1;
    // oynalar (o‘yinchi yuqoriga, boshqalar ham yuqoriga yuradi)
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    rr(x + carW * 0.15, y + carH * 0.22, carW * 0.7, carH * 0.18, 5); ctx.fill();
    rr(x + carW * 0.18, y + carH * 0.66, carW * 0.64, carH * 0.12, 5); ctx.fill();
    // tom
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(x + carW * 0.2, y + carH * 0.42, carW * 0.6, carH * 0.22, 6); ctx.fill();
    // chiroqlar
    ctx.fillStyle = '#fef9c3';
    rr(x + carW * 0.1, y + 2, carW * 0.22, carH * 0.05, 3); ctx.fill();
    rr(x + carW * 0.68, y + 2, carW * 0.22, carH * 0.05, 3); ctx.fill();
    ctx.fillStyle = '#dc2626';
    rr(x + carW * 0.1, y + carH - carH * 0.06, carW * 0.22, carH * 0.045, 3); ctx.fill();
    rr(x + carW * 0.68, y + carH - carH * 0.06, carW * 0.22, carH * 0.045, 3); ctx.fill();
    if (isPlayer) {
      ctx.fillStyle = '#fff';
      rr(cx - carW * 0.06, y + carH * 0.02, carW * 0.12, carH * 0.96, 3); // poyga chizig‘i
      ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1;
    }
  }

  function draw() {
    if (!ctx) return;
    // o‘t
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#15803d';
    const stripe = carH * 0.9;
    for (let y = -stripe + roadOff; y < H; y += stripe) {
      ctx.fillRect(0, y, roadL, stripe / 2);
      ctx.fillRect(W - roadL, y, roadL, stripe / 2);
    }
    // yo‘l
    ctx.fillStyle = '#2b2f3a';
    ctx.fillRect(roadL, 0, W - roadL * 2, H);
    // chekka (qizil-oq)
    const kerb = 6;
    for (let y = -stripe + roadOff, k = 0; y < H; y += stripe / 2, k++) {
      ctx.fillStyle = k % 2 ? '#ef4444' : '#f8fafc';
      ctx.fillRect(roadL - kerb, y, kerb, stripe / 2);
      ctx.fillRect(W - roadL, y, kerb, stripe / 2);
    }
    // qator chiziqlari
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 1; i < LANES; i++) {
      const x = roadL + laneW * i - 2;
      for (let y = -stripe + roadOff; y < H; y += stripe) ctx.fillRect(x, y, 4, stripe * 0.5);
    }
    // tangalar
    coins.forEach(c => {
      const cx = laneX(c.lane), r = carW * 0.26;
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(cx, c.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a16207'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, c.y, r * 0.65, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.arc(cx - r * 0.35, c.y - r * 0.35, r * 0.2, 0, Math.PI * 2); ctx.fill();
    });
    traffic.forEach(c => drawCar(laneX(c.lane), c.y, c.color, false));
    drawCar(player.x, H - carH * 1.25, '#ef4444', true);

    if (crashAt) {
      ctx.font = `${carW}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💥', crashAt.x, crashAt.y - carH * 0.3);
    }
    if (state === 'ready' || state === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold ${Math.round(W * 0.06)}px system-ui, sans-serif`;
      ctx.fillText(state === 'ready' ? 'Boshlash uchun teging' : '⏸ Pauza', W / 2, H / 2 - 16);
      ctx.font = `${Math.round(W * 0.04)}px system-ui, sans-serif`;
      ctx.fillText('Chap / o‘ng tomonga teging', W / 2, H / 2 + 18);
    }
  }

  function stats() {
    UI.stats([
      ['Masofa', score() + ' m'],
      ['Tangalar', coinCount],
      ['Tezlik', Math.round(speed / H * 100) + ' km/soat'],
      ['Rekord', Store.get('racing:best', 0)]
    ]);
  }

  function controls() {
    UI.controls([
      { label: state === 'paused' ? '▶ Davom' : '⏸ Pauza', onClick: () => (state === 'paused' ? start() : pause()), disabled: state === 'ready' || state === 'over' },
      { label: '🔄 Qayta', onClick: reset }
    ]);
  }

  function onKey(e) {
    const d = KEY_DIR[e.key];
    if (d === 'left' || d === 'right') { e.preventDefault(); steer(d === 'left' ? -1 : 1); }
    else if ((d === 'up' || e.key === ' ') && state !== 'run' && state !== 'over') { e.preventDefault(); start(); }
    else if (e.key === 'p' || e.key === 'P' || e.key === ' ') { e.preventDefault(); pause(); }
  }

  function onPointer(e) {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    steer(e.clientX - r.left < r.width / 2 ? -1 : 1);
  }

  App.register({
    id: 'racing',
    title: 'Poyga',
    icon: '🏎️',
    color: '#ef4444',
    desc: 'Mashinalardan qochib, tangalarni yig‘ing',
    best: () => { const b = Store.get('racing:best', 0); return b ? `${b} ochko` : null; },
    mount(el) {
      stage = el;
      canvas = h('canvas', { class: 'race-canvas' });
      ctx = canvas.getContext('2d');
      const pad = h('div', { class: 'race-pad' },
        h('button', { class: 'btn race-btn', 'aria-label': 'Chapga', onpointerdown: e => { e.preventDefault(); steer(-1); } }, '◀'),
        h('button', { class: 'btn race-btn', 'aria-label': 'O‘ngga', onpointerdown: e => { e.preventDefault(); steer(1); } }, '▶'));
      stage.replaceChildren(canvas, pad);
      layout();
      canvas.addEventListener('pointerdown', onPointer);
      document.addEventListener('keydown', onKey);
      UI.help('Ekranning chap yoki o‘ng tomoniga teging, ◀ ▶ tugmalar yoki klaviatura o‘qlari. Har bir tanga +10 ochko.');
      reset();
    },
    pause,
    unmount() {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      stage = canvas = ctx = null;
    }
  });
})();
