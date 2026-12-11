'use strict';

/* Ilon: olmalarni yeb, uzunroq bo‘ling */
(() => {
  const G = 20; // 20×20 katak
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  let stage, canvas, ctx, snake, dir, queue, food, score, speed, timer, state, offSwipe;

  function placeFood() {
    const free = [];
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++)
      if (!snake.some(s => s.x === x && s.y === y)) free.push({ x, y });
    food = free[Math.floor(Math.random() * free.length)];
  }

  function reset() {
    clearTimeout(timer);
    snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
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
    else if (state === 'paused') { togglePause(); }
    const last = queue.length ? queue[queue.length - 1] : dir;
    if (d !== last && d !== OPP[last] && queue.length < 3) queue.push(d);
  }

  function togglePause() {
    if (state === 'run') { state = 'paused'; clearTimeout(timer); }
    else if (state === 'paused') { state = 'run'; tick(); }
    render();
    draw();
  }

  function tick() {
    if (state !== 'run') return;
    if (queue.length) dir = queue.shift();
    const [dx, dy] = VEC[dir];
    const head = { x: snake[0].x + dx, y: snake[0].y + dy };
    const ate = head.x === food.x && head.y === food.y;
    const body = ate ? snake : snake.slice(0, -1);
    if (head.x < 0 || head.y < 0 || head.x >= G || head.y >= G || body.some(s => s.x === head.x && s.y === head.y)) {
      return gameOver();
    }
    snake.unshift(head);
    if (ate) {
      score++;
      speed = Math.max(60, speed - 3);
      Sound.pop();
      if (score > Store.get('snake:best', 0)) Store.set('snake:best', score);
      if (snake.length === G * G) return gameOver(true);
      placeFood();
      render();
    } else snake.pop();
    draw();
    timer = setTimeout(tick, speed);
  }

  function gameOver(full) {
    state = 'over';
    clearTimeout(timer);
    draw();
    full ? Sound.win() : Sound.lose();
    render();
    UI.modal({
      title: full ? '🏆 Maydon to‘ldi!' : '💥 O‘yin tugadi',
      text: `Hisob: ${score} · Rekord: ${Store.get('snake:best', 0)}`,
      buttons: [{ label: '🔄 Yana', primary: true, onClick: reset }]
    });
  }

  function draw() {
    if (!ctx) return;
    const s = canvas.width / G;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      ctx.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.07)';
      ctx.fillRect(x * s, y * s, s, s);
    }
    // olma
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc((food.x + 0.5) * s, (food.y + 0.5) * s, s * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc((food.x + 0.36) * s, (food.y + 0.36) * s, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
    // ilon
    snake.forEach((p, i) => {
      const t = i / snake.length;
      ctx.fillStyle = `hsl(${140 - t * 40}, 75%, ${55 - t * 20}%)`;
      const pad = i === 0 ? 1 : 2;
      roundRect(p.x * s + pad, p.y * s + pad, s - pad * 2, s - pad * 2, s * 0.3);
    });
    // ko‘zlar
    const hd = snake[0], [dx, dy] = VEC[dir];
    ctx.fillStyle = '#111';
    [[-1, 1], [1, 1]].forEach(([a]) => {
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
      ctx.fillText(state === 'ready' ? 'Yo‘nalish tugmasini bosing' : '⏸ Pauza', canvas.width / 2, canvas.height / 2);
    }
  }

  function roundRect(x, y, w, hh, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + hh, r);
    ctx.arcTo(x + w, y + hh, x, y + hh, r);
    ctx.arcTo(x, y + hh, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.fill();
  }

  function render() {
    UI.stats([['Hisob', score], ['Rekord', Store.get('snake:best', 0)], ['Tezlik', Math.round((160 - speed) / 3) + 1]]);
    UI.controls([
      { label: state === 'paused' ? '▶ Davom' : '⏸ Pauza', onClick: togglePause, disabled: state === 'ready' || state === 'over' },
      { label: '🔄 Qayta', onClick: reset }
    ]);
  }

  function onKey(e) {
    const d = KEY_DIR[e.key];
    if (d) { e.preventDefault(); turn(d); }
    else if (e.key === ' ' || e.key === 'p' || e.key === 'P') { e.preventDefault(); togglePause(); }
  }

  App.register({
    id: 'snake',
    title: 'Ilon',
    icon: '🐍',
    color: '#10b981',
    desc: 'Olmalarni yeng, devorga va o‘zingizga urilmang',
    best: () => { const b = Store.get('snake:best', 0); return b ? `${b} olma` : null; },
    mount(el) {
      stage = el;
      const px = Math.min(400, Math.floor(window.innerWidth * 0.9 / G) * G);
      const dpr = window.devicePixelRatio || 1;
      canvas = h('canvas', { class: 'snake-canvas', width: px * dpr, height: px * dpr, style: `width:${px}px;height:${px}px` });
      ctx = canvas.getContext('2d');
      const pad = h('div', { class: 'dpad' },
        ...['up', 'left', 'down', 'right'].map(d => h('button', {
          class: 'btn dpad-' + d, 'aria-label': d,
          onclick: () => turn(d)
        }, { up: '▲', left: '◀', down: '▼', right: '▶' }[d])));
      stage.replaceChildren(canvas, pad);
      UI.help('O‘qlar / WASD, barmoq bilan surish yoki pastdagi tugmalar. Bo‘sh joy — pauza.');
      document.addEventListener('keydown', onKey);
      offSwipe = onSwipe(canvas, turn, 20);
      reset();
    },
    pause() { if (state === 'run') togglePause(); },
    unmount() {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      offSwipe && offSwipe();
      stage = canvas = ctx = null;
    }
  });
})();
