'use strict';

/* Shar: havo shari ustunlar orasidagi tirqishdan o‘tadi. Teging — yuqoriga ko‘tariladi */
(() => {
  let stage, canvas, ctx, W, H, raf, last, state, ball, pillars, clouds, score, spawnX, speed, frame;

  function layout() {
    W = Math.floor(Math.min(stage.clientWidth || window.innerWidth, 440));
    H = Math.floor(Math.max(360, Math.min(window.innerHeight - 260, W * 1.5)));
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reset() {
    cancelAnimationFrame(raf);
    ball = { x: W * 0.28, y: H * 0.45, vy: 0, r: Math.max(14, W * 0.045) };
    pillars = [];
    clouds = Array.from({ length: 5 }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.6, s: 0.5 + Math.random() }));
    score = 0;
    spawnX = 0;
    speed = W * 0.38;
    frame = 0;
    state = 'ready';
    stats();
    controls();
    draw();
  }

  function flap() {
    if (UI.modalOpen() || state === 'over') return;
    if (state !== 'run') { state = 'run'; last = performance.now(); controls(); raf = requestAnimationFrame(loop); }
    ball.vy = -H * 0.75;
    Sound.tone(520, 0.06, 'sine', 0.07);
  }

  function pause() {
    if (state !== 'run') return;
    state = 'paused';
    cancelAnimationFrame(raf);
    controls();
    draw();
  }

  function loop(now) {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    if (state === 'run') raf = requestAnimationFrame(loop);
  }

  function update(dt) {
    frame++;
    ball.vy += H * 2.1 * dt;
    ball.y += ball.vy * dt;
    const gap = Math.max(H * 0.25, H * 0.34 - score * 2);
    spawnX -= speed * dt;
    if (spawnX <= 0) {
      const top = H * 0.12 + Math.random() * (H * 0.76 - gap);
      pillars.push({ x: W + 10, top, gap, w: W * 0.16, passed: false });
      spawnX = W * 0.55;
    }
    pillars.forEach(p => { p.x -= speed * dt; });
    pillars = pillars.filter(p => p.x + p.w > -10);
    clouds.forEach(c => { c.x -= speed * 0.25 * c.s * dt; if (c.x < -80) { c.x = W + 40; c.y = Math.random() * H * 0.6; } });

    for (const p of pillars) {
      if (!p.passed && p.x + p.w < ball.x) {
        p.passed = true;
        score++;
        speed = Math.min(W * 0.7, speed + W * 0.006);
        Sound.pop();
        if (score >= 20) Achievements.unlock('flappy_20');
        stats();
      }
      const inX = ball.x + ball.r * 0.8 > p.x && ball.x - ball.r * 0.8 < p.x + p.w;
      if (inX && (ball.y - ball.r * 0.8 < p.top || ball.y + ball.r * 0.8 > p.top + p.gap)) return gameOver();
    }
    if (ball.y + ball.r > H || ball.y - ball.r < 0) gameOver();
  }

  function gameOver() {
    state = 'over';
    cancelAnimationFrame(raf);
    Sound.lose();
    const best = Store.get('flappy:best', 0);
    const record = score > best;
    if (record) Store.set('flappy:best', score);
    if (score >= 10) Stats.win('flappy');
    Wallet.add(Math.floor(score / 2));
    stats();
    controls();
    draw();
    setTimeout(() => UI.modal({
      title: '💥 ' + t('ui.gameOver'),
      text: t('fl.result', { s: score }) + (record ? ' ' + t('ui.newRecord') : ''),
      share: t('fl.share', { s: score }),
      buttons: [{ label: t('ui.again'), primary: true, onClick: reset }]
    }), 400);
  }

  function draw() {
    if (!ctx) return;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(1, '#c7d2fe');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    clouds.forEach(c => {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 34 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 20 * c.s, c.y - 8 * c.s, 22 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    // shisha ustunlar
    pillars.forEach(p => {
      [[0, p.top], [p.top + p.gap, H - p.top - p.gap]].forEach(([y, hh]) => {
        const g = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
        g.addColorStop(0, 'rgba(255,255,255,0.65)');
        g.addColorStop(0.3, 'rgba(255,255,255,0.25)');
        g.addColorStop(1, 'rgba(255,255,255,0.5)');
        ctx.fillStyle = 'rgba(99,102,241,0.55)';
        roundRectPath(ctx, p.x, y, p.w, hh, 10); ctx.fill();
        ctx.fillStyle = g;
        roundRectPath(ctx, p.x, y, p.w, hh, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
        roundRectPath(ctx, p.x, y, p.w, hh, 10); ctx.stroke();
      });
    });
    // havo shari
    const { x, y, r } = ball;
    const tilt = Math.max(-0.4, Math.min(0.4, ball.vy / H * 0.5));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.strokeStyle = 'rgba(30,41,59,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, r); ctx.quadraticCurveTo(-6, r * 1.6, 2, r * 2.2); ctx.stroke();
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#fecaca');
    g.addColorStop(0.4, '#f43f5e');
    g.addColorStop(1, '#9f1239');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.9, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 4;
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(W * 0.11)}px system-ui, sans-serif`;
    ctx.strokeText(score, W / 2, H * 0.14);
    ctx.fillText(score, W / 2, H * 0.14);
    if (state === 'ready' || state === 'paused') {
      ctx.fillStyle = 'rgba(15,23,42,0.4)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(W * 0.06)}px system-ui, sans-serif`;
      ctx.fillText(state === 'ready' ? t('ui.tapToStart') : t('ui.paused'), W / 2, H / 2 + 50);
    }
  }

  function stats() { UI.stats([[t('ui.score'), score], [t('ui.record'), Store.get('flappy:best', 0)]]); }

  function controls() {
    UI.controls([
      { label: state === 'paused' ? t('ui.resume') : t('ui.pause'), onClick: () => (state === 'paused' ? flap() : pause()), disabled: state === 'ready' || state === 'over' },
      { label: t('ui.restart'), onClick: reset }
    ]);
  }

  function onKey(e) {
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); flap(); }
    else if (e.key === 'p' || e.key === 'P') pause();
  }

  I18n.add({
    uz: { 'fl.title': 'Shar', 'fl.desc': 'Havo sharini ustunlar orasidan uchiring',
          'fl.help': 'Ekranga teging yoki bo‘sh joy tugmasini bosing — shar yuqoriga ko‘tariladi.',
          'fl.result': '{s} ta to‘siqdan o‘tdingiz.', 'fl.share': 'Shar o‘yinida {s} ta to‘siqdan o‘tdim!', 'fl.best': '{n} to‘siq' },
    ru: { 'fl.title': 'Шарик', 'fl.desc': 'Проведите воздушный шар между колоннами',
          'fl.help': 'Нажмите на экран или пробел — шар поднимается.',
          'fl.result': 'Пройдено препятствий: {s}.', 'fl.share': 'Пролетел {s} препятствий в «Шарике»!', 'fl.best': '{n} препятствий' },
    en: { 'fl.title': 'Balloon', 'fl.desc': 'Fly the balloon between the pillars',
          'fl.help': 'Tap the screen or press space to lift the balloon.',
          'fl.result': 'You passed {s} gates.', 'fl.share': 'I passed {s} gates in Balloon!', 'fl.best': '{n} gates' }
  });

  App.register({
    id: 'flappy',
    title: () => t('fl.title'),
    icon: '🎈',
    color: '#f43f5e',
    desc: () => t('fl.desc'),
    best: () => { const b = Store.get('flappy:best', 0); return b ? t('fl.best', { n: b }) : null; },
    mount(el) {
      stage = el;
      canvas = h('canvas', { class: 'game-canvas' });
      ctx = canvas.getContext('2d');
      stage.replaceChildren(canvas);
      layout();
      canvas.addEventListener('pointerdown', e => { e.preventDefault(); flap(); });
      document.addEventListener('keydown', onKey);
      UI.help(t('fl.help'));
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
