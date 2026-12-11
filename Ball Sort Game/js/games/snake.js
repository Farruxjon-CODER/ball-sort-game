'use strict';

/* Ilon: olmalarni yeb, uzunroq bo‘ling. Rejimlar: klassik, devorsiz, to‘siqli */
(() => {
  const G = 20;
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const MODES = ['classic', 'wrap', 'walls'];

  let stage, canvas, ctx, snake, dir, queue, food, walls, score, speed, timer, state, mode, offSwipe;
  /* Silliq harakat: mantiq qadamba-qadam, chizish esa har kadrda qadamlar oralig‘ida */
  let prev = null, tickAt = 0, raf = 0, bg = null;

  const bestKey = () => 'snake:best' + (mode === 'classic' ? '' : ':' + mode);
  const isWall = (x, y) => walls.some(w => w.x === x && w.y === y);

  /* To‘siqli xarita: burchaklarda to‘rtta "L" shakl va o‘rtada chiziq */
  function buildWalls() {
    walls = [];
    if (mode !== 'walls') return;
    const add = (x, y) => { if (!isWall(x, y)) walls.push({ x, y }); };
    for (let i = 0; i < 5; i++) {
      add(3 + i, 3); add(3, 3 + i);
      add(16 - i, 3); add(16, 3 + i);
      add(3 + i, 16); add(3, 16 - i);
      add(16 - i, 16); add(16, 16 - i);
    }
    for (let x = 8; x <= 11; x++) add(x, 9);
  }

  function placeFood() {
    const free = [];
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++)
      if (!snake.some(s => s.x === x && s.y === y) && !isWall(x, y)) free.push({ x, y });
    food = free[Math.floor(Math.random() * free.length)];
  }

  function reset(m = mode) {
    clearTimeout(timer);
    stopLoop();
    prev = null;
    bg = null;
    mode = m;
    Store.set('snake:mode', mode);
    buildWalls();
    snake = [{ x: 8, y: 12 }, { x: 7, y: 12 }, { x: 6, y: 12 }];
    dir = 'right';
    queue = [];
    score = 0;
    speed = 150;
    state = 'ready';
    placeFood();
    render();
    draw();
  }

  function turn(d) {
    if (UI.modalOpen()) return;
    if (state === 'ready') { state = 'run'; render(); tick(); }
    else if (state === 'paused') togglePause();
    const last = queue.length ? queue[queue.length - 1] : dir;
    if (d !== last && d !== OPP[last] && queue.length < 3) queue.push(d);
  }

  function startLoop() {
    if (raf) return;
    const loop = () => { draw(); raf = state === 'run' ? requestAnimationFrame(loop) : 0; };
    raf = requestAnimationFrame(loop);
  }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }

  function togglePause() {
    if (state === 'run') { state = 'paused'; clearTimeout(timer); stopLoop(); prev = null; }
    else if (state === 'paused') { state = 'run'; tick(); }
    render();
    draw();
  }

  function tick() {
    if (state !== 'run') return;
    if (queue.length) dir = queue.shift();
    const [dx, dy] = VEC[dir];
    let head = { x: snake[0].x + dx, y: snake[0].y + dy };
    if (mode === 'wrap') head = { x: (head.x + G) % G, y: (head.y + G) % G };
    const ate = head.x === food.x && head.y === food.y;
    const body = ate ? snake : snake.slice(0, -1);
    prev = snake.map(p => ({ x: p.x, y: p.y }));
    if (head.x < 0 || head.y < 0 || head.x >= G || head.y >= G || isWall(head.x, head.y) ||
        body.some(s => s.x === head.x && s.y === head.y)) {
      return gameOver();
    }
    snake.unshift(head);
    if (ate) {
      score++;
      speed = Math.max(60, speed - 3);
      Sound.pop();
      if (score > Store.get(bestKey(), 0)) Store.set(bestKey(), score);
      if (score >= 30) Achievements.unlock('snake_30');
      if (snake.length + walls.length >= G * G) return gameOver(true);
      placeFood();
      render();
    } else snake.pop();
    tickAt = performance.now();
    startLoop();
    timer = setTimeout(tick, speed);
  }

  function gameOver(full) {
    state = 'over';
    clearTimeout(timer);
    stopLoop();
    prev = null;
    draw();
    full ? Sound.win() : Sound.lose();
    if (score >= 10) Stats.win('snake');
    Wallet.add(Math.floor(score / 2));
    render();
    UI.modal({
      title: full ? '🏆 ' + t('snake.full') : '💥 ' + t('ui.gameOver'),
      text: t('snake.result', { s: score, b: Store.get(bestKey(), 0) }),
      share: t('snake.share', { s: score }),
      buttons: [{ label: t('ui.again'), primary: true, onClick: () => reset() }]
    });
  }

  function draw() {
    if (!ctx) return;
    const s = canvas.width / G;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!bg) {
      bg = document.createElement('canvas');
      bg.width = canvas.width; bg.height = canvas.height;
      const b = bg.getContext('2d');
      for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
        b.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.07)';
        b.fillRect(x * s, y * s, s, s);
      }
    }
    ctx.drawImage(bg, 0, 0);
    if (mode === 'wrap') {
      ctx.strokeStyle = 'rgba(56,189,248,0.6)';
      ctx.setLineDash([s / 2, s / 2]);
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#64748b';
    walls.forEach(w => { roundRectPath(ctx, w.x * s + 1, w.y * s + 1, s - 2, s - 2, s * 0.2); ctx.fill(); });
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc((food.x + 0.5) * s, (food.y + 0.5) * s, s * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc((food.x + 0.36) * s, (food.y + 0.36) * s, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
    // qadamlar orasidagi ulush (0..1): har kadrda segmentlar oldingi joyidan yangisiga suriladi
    const f = state === 'run' && prev ? Math.min(1, (performance.now() - tickAt) / speed) : 1;
    const pos = snake.map((c, i) => {
      const o = prev && prev[i];
      if (!o || Math.abs(o.x - c.x) > 1 || Math.abs(o.y - c.y) > 1) return c; // devorsiz rejimda chetdan sakrash
      return { x: o.x + (c.x - o.x) * f, y: o.y + (c.y - o.y) * f };
    });
    snake.forEach((_, i) => {
      const p = pos[i];
      const k = i / snake.length;
      ctx.fillStyle = `hsl(${140 - k * 40}, 75%, ${55 - k * 20}%)`;
      const pad = i === 0 ? 1 : 2;
      roundRectPath(ctx, p.x * s + pad, p.y * s + pad, s - pad * 2, s - pad * 2, s * 0.3);
      ctx.fill();
    });
    const hd = pos[0], [dx, dy] = VEC[dir];
    ctx.fillStyle = '#111';
    [-1, 1].forEach(a => {
      const ex = (hd.x + 0.5 + dx * 0.18 + (dy ? a * 0.2 : 0)) * s;
      const ey = (hd.y + 0.5 + dy * 0.18 + (dx ? a * 0.2 : 0)) * s;
      ctx.beginPath(); ctx.arc(ex, ey, s * 0.08, 0, Math.PI * 2); ctx.fill();
    });
    if (state === 'ready' || state === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(s * 0.9)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(state === 'ready' ? t('snake.start') : t('ui.paused'), canvas.width / 2, canvas.height / 2);
    }
  }

  function render() {
    UI.stats([[t('ui.score'), score], [t('ui.record'), Store.get(bestKey(), 0)], [t('snake.speed'), Math.round((160 - speed) / 3) + 1]]);
    UI.controls([
      ...MODES.map(m => ({ label: t('snake.mode.' + m), active: m === mode, onClick: () => reset(m) })),
      { label: state === 'paused' ? t('ui.resume') : t('ui.pause'), onClick: togglePause, disabled: state === 'ready' || state === 'over' },
      { label: t('ui.restart'), onClick: () => reset() }
    ]);
  }

  function onKey(e) {
    const d = KEY_DIR[e.key];
    if (d) { e.preventDefault(); turn(d); }
    else if (e.key === ' ' || e.key === 'p' || e.key === 'P') { e.preventDefault(); togglePause(); }
  }

  I18n.add({
    uz: { 'snake.title': 'Ilon', 'snake.desc': 'Olmalarni yeng, devorga va o‘zingizga urilmang',
          'snake.help': 'O‘qlar / WASD, surish yoki pastdagi tugmalar. Devorsiz rejimda chetdan o‘tib, narigi tomondan chiqasiz.',
          'snake.start': 'Yo‘nalish tugmasini bosing', 'snake.full': 'Maydon to‘ldi!', 'snake.speed': 'Tezlik',
          'snake.result': 'Hisob: {s} · Rekord: {b}', 'snake.share': 'Ilon o‘yinida {s} ta olma yedim!', 'snake.best': '{n} olma',
          'snake.mode.classic': 'Klassik', 'snake.mode.wrap': 'Devorsiz', 'snake.mode.walls': 'To‘siqli' },
    ru: { 'snake.title': 'Змейка', 'snake.desc': 'Ешьте яблоки, не врезайтесь в стены и в себя',
          'snake.help': 'Стрелки / WASD, свайп или кнопки внизу. В режиме без стен змейка проходит сквозь край.',
          'snake.start': 'Нажмите стрелку', 'snake.full': 'Поле заполнено!', 'snake.speed': 'Скорость',
          'snake.result': 'Счёт: {s} · Рекорд: {b}', 'snake.share': 'Съел {s} яблок в «Змейке»!', 'snake.best': '{n} яблок',
          'snake.mode.classic': 'Классика', 'snake.mode.wrap': 'Без стен', 'snake.mode.walls': 'Препятствия' },
    en: { 'snake.title': 'Snake', 'snake.desc': 'Eat apples, avoid walls and yourself',
          'snake.help': 'Arrows / WASD, swipe or the buttons below. In no-walls mode you pass through the edge.',
          'snake.start': 'Press a direction', 'snake.full': 'Board full!', 'snake.speed': 'Speed',
          'snake.result': 'Score: {s} · Best: {b}', 'snake.share': 'I ate {s} apples in Snake!', 'snake.best': '{n} apples',
          'snake.mode.classic': 'Classic', 'snake.mode.wrap': 'No walls', 'snake.mode.walls': 'Obstacles' }
  });

  App.register({
    id: 'snake',
    title: () => t('snake.title'),
    icon: '🐍',
    color: '#10b981',
    desc: () => t('snake.desc'),
    best: () => { const b = Store.get('snake:best', 0); return b ? t('snake.best', { n: b }) : null; },
    mount(el) {
      stage = el;
      const px = Math.min(400, Math.floor(window.innerWidth * 0.9 / G) * G);
      const dpr = canvasDPR();
      canvas = h('canvas', { class: 'snake-canvas', width: px * dpr, height: px * dpr, style: `width:${px}px;height:${px}px` });
      ctx = canvas.getContext('2d');
      const pad = h('div', { class: 'dpad' },
        ...['up', 'left', 'down', 'right'].map(d => h('button', {
          class: 'btn dpad-' + d, 'aria-label': d, onclick: () => turn(d)
        }, { up: '▲', left: '◀', down: '▼', right: '▶' }[d])));
      stage.replaceChildren(canvas, pad);
      UI.help(t('snake.help'));
      document.addEventListener('keydown', onKey);
      offSwipe = onSwipe(canvas, turn, 20);
      reset(Store.get('snake:mode', 'classic'));
    },
    pause() { if (state === 'run') togglePause(); },
    unmount() {
      clearTimeout(timer);
      stopLoop();
      document.removeEventListener('keydown', onKey);
      offSwipe && offSwipe();
      stage = canvas = ctx = null;
    }
  });
})();
