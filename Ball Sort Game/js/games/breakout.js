'use strict';

/* G‘isht: platforma bilan to‘pni qaytarib, barcha g‘ishtlarni sindiring */
(() => {
  const COLS = 8;
  const COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7'];

  let stage, canvas, ctx, W, H, raf, last, state, paddle, ball, bricks, lives, level, score, keys, drops;

  function layout() {
    W = Math.floor(Math.min(stage.clientWidth || window.innerWidth, 440));
    H = Math.floor(Math.max(380, Math.min(window.innerHeight - 260, W * 1.45)));
    const dpr = canvasDPR();
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function buildLevel() {
    bricks = [];
    const rows = Math.min(4 + level, 9);
    const bw = (W - 20) / COLS, bh = Math.max(14, H * 0.035);
    for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
      if (level >= 2 && (r + c + level) % 7 === 0) continue; // naqsh uchun bo‘shliqlar
      const hp = level >= 3 && r < Math.floor(level / 2) ? 2 : 1;
      bricks.push({ x: 10 + c * bw + 2, y: 50 + r * (bh + 4), w: bw - 4, h: bh, hp, color: COLORS[r % COLORS.length] });
    }
    resetBall();
  }

  function resetBall() {
    paddle = { x: W / 2, w: W * 0.24, h: 12, y: H - 34 };
    const sp = H * (0.55 + level * 0.06);
    ball = { x: W / 2, y: paddle.y - 12, r: 7, vx: sp * 0.5, vy: -sp, stuck: true };
    drops = [];
  }

  function newGame() {
    cancelAnimationFrame(raf);
    level = 1;
    lives = 3;
    score = 0;
    state = 'ready';
    keys = { left: false, right: false };
    buildLevel();
    stats();
    controls();
    draw();
  }

  function launch() {
    if (UI.modalOpen() || state === 'over') return;
    if (state !== 'run') {
      state = 'run';
      last = performance.now();
      controls();
      raf = requestAnimationFrame(loop);
    }
    ball.stuck = false;
  }

  function pause() {
    if (state !== 'run') return;
    state = 'paused';
    cancelAnimationFrame(raf);
    controls();
    draw();
  }

  function loop(now) {
    const dt = Math.min(0.03, (now - last) / 1000);
    last = now;
    // tez harakatda g‘ishtdan o‘tib ketmaslik uchun kichik qadamlar
    for (let i = 0; i < 3 && state === 'run'; i++) update(dt / 3);
    draw();
    if (state === 'run') raf = requestAnimationFrame(loop);
  }

  function update(dt) {
    const pv = W * 1.4;
    if (keys.left) paddle.x -= pv * dt;
    if (keys.right) paddle.x += pv * dt;
    paddle.x = Math.max(paddle.w / 2, Math.min(W - paddle.w / 2, paddle.x));
    if (ball.stuck) { ball.x = paddle.x; ball.y = paddle.y - ball.r - 2; return; }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); Sound.tone(300, 0.03); }
    if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); Sound.tone(300, 0.03); }
    if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); Sound.tone(300, 0.03); }

    // platforma: urilgan joyga qarab burchak o‘zgaradi
    if (ball.vy > 0 && ball.y + ball.r >= paddle.y && ball.y + ball.r <= paddle.y + paddle.h + 8 &&
        Math.abs(ball.x - paddle.x) <= paddle.w / 2 + ball.r) {
      const sp = Math.hypot(ball.vx, ball.vy);
      const k = (ball.x - paddle.x) / (paddle.w / 2);
      const ang = k * 1.05;
      ball.vx = sp * Math.sin(ang);
      ball.vy = -sp * Math.cos(ang);
      ball.y = paddle.y - ball.r;
      Sound.tone(440, 0.04, 'triangle');
    }

    for (const b of bricks) {
      if (b.hp <= 0) continue;
      const nx = Math.max(b.x, Math.min(ball.x, b.x + b.w)), ny = Math.max(b.y, Math.min(ball.y, b.y + b.h));
      if ((ball.x - nx) ** 2 + (ball.y - ny) ** 2 > ball.r ** 2) continue;
      const overlapX = Math.min(ball.x + ball.r - b.x, b.x + b.w - (ball.x - ball.r));
      const overlapY = Math.min(ball.y + ball.r - b.y, b.y + b.h - (ball.y - ball.r));
      if (overlapX < overlapY) ball.vx = -ball.vx; else ball.vy = -ball.vy;
      b.hp--;
      score += 10;
      Sound.tone(600 + (b.y % 200), 0.05, 'square', 0.05);
      if (b.hp <= 0 && Math.random() < 0.1) drops.push({ x: b.x + b.w / 2, y: b.y, kind: Math.random() < 0.5 ? 'wide' : 'life' });
      stats();
      break;
    }

    drops.forEach(d => { d.y += H * 0.35 * dt; });
    drops = drops.filter(d => {
      if (d.y > paddle.y - 6 && d.y < paddle.y + paddle.h && Math.abs(d.x - paddle.x) < paddle.w / 2 + 10) {
        if (d.kind === 'wide') paddle.w = Math.min(W * 0.4, paddle.w * 1.3);
        else lives = Math.min(5, lives + 1);
        Sound.pop();
        stats();
        return false;
      }
      return d.y < H;
    });

    if (bricks.every(b => b.hp <= 0)) return levelUp();
    if (ball.y - ball.r > H) {
      lives--;
      Sound.error();
      stats();
      if (lives <= 0) return gameOver();
      resetBall();
    }
  }

  function levelUp() {
    level++;
    Wallet.add(10);
    if (level >= 3) Achievements.unlock('breakout_3');
    Stats.win('breakout');
    Sound.fanfare();
    UI.toast('🧱 ' + t('br.level', { n: level }));
    buildLevel();
    stats();
  }

  function gameOver() {
    state = 'over';
    cancelAnimationFrame(raf);
    Sound.lose();
    const best = Store.get('breakout:best', 0);
    const record = score > best;
    if (record) Store.set('breakout:best', score);
    controls();
    draw();
    setTimeout(() => UI.modal({
      title: t('ui.gameOver'),
      text: t('br.result', { s: score, l: level }) + (record ? ' ' + t('ui.newRecord') : ''),
      share: t('br.share', { s: score, l: level }),
      buttons: [{ label: t('ui.again'), primary: true, onClick: newGame }]
    }), 400);
  }

  function draw() {
    if (!ctx) return;
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1e1b4b');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    bricks.forEach(b => {
      if (b.hp <= 0) return;
      ctx.fillStyle = b.color;
      ctx.globalAlpha = b.hp > 1 ? 1 : 0.85;
      roundRectPath(ctx, b.x, b.y, b.w, b.h, 4); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      roundRectPath(ctx, b.x + 2, b.y + 2, b.w - 4, b.h * 0.35, 3); ctx.fill();
      if (b.hp > 1) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; roundRectPath(ctx, b.x, b.y, b.w, b.h, 4); ctx.stroke(); }
    });
    drops.forEach(d => {
      ctx.font = '18px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(d.kind === 'wide' ? '↔️' : '❤️', d.x, d.y);
    });
    const pg = ctx.createLinearGradient(0, paddle.y, 0, paddle.y + paddle.h);
    pg.addColorStop(0, '#e0e7ff');
    pg.addColorStop(1, '#818cf8');
    ctx.fillStyle = pg;
    roundRectPath(ctx, paddle.x - paddle.w / 2, paddle.y, paddle.w, paddle.h, 6); ctx.fill();
    // nur halqasi (shadowBlur mobil telefonlarda har kadrda juda qimmat)
    ctx.fillStyle = 'rgba(165,180,252,0.25)';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
    if (state !== 'run' || ball.stuck) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `bold ${Math.round(W * 0.05)}px system-ui, sans-serif`;
      if (state === 'paused') ctx.fillText(t('ui.paused'), W / 2, H * 0.6);
      else if (state !== 'over') ctx.fillText(t('br.launch'), W / 2, H * 0.6);
    }
  }

  function stats() {
    UI.stats([[t('ui.level'), level], [t('ui.score'), score], ['❤️', lives], [t('ui.record'), Store.get('breakout:best', 0)]]);
  }

  function controls() {
    UI.controls([
      { label: state === 'paused' ? t('ui.resume') : t('ui.pause'), onClick: () => (state === 'paused' ? launch() : pause()), disabled: state === 'ready' || state === 'over' },
      { label: t('ui.newGame'), onClick: newGame }
    ]);
  }

  /* Barmoq yoki sichqoncha bilan platformani surish */
  function onPointer(e) {
    const r = canvas.getBoundingClientRect();
    paddle.x = Math.max(paddle.w / 2, Math.min(W - paddle.w / 2, e.clientX - r.left));
    if (state === 'paused' || state === 'ready') draw();
  }

  function onKey(e) {
    const d = KEY_DIR[e.key];
    if (d === 'left' || d === 'right') { e.preventDefault(); keys[d] = e.type === 'keydown'; if (e.type === 'keydown' && state === 'ready') launch(); }
    else if (e.type === 'keydown' && (e.key === ' ' || d === 'up')) { e.preventDefault(); launch(); }
    else if (e.type === 'keydown' && (e.key === 'p' || e.key === 'P')) pause();
  }

  I18n.add({
    uz: { 'br.title': 'G‘isht', 'br.desc': 'To‘pni qaytarib, barcha g‘ishtlarni sindiring',
          'br.help': 'Platformani barmoq yoki sichqoncha bilan suring, teging — to‘p uchadi. ↔️ platformani kengaytiradi, ❤️ jon beradi.',
          'br.launch': 'To‘pni otish uchun teging', 'br.level': '{n}-daraja!',
          'br.result': 'Hisob: {s} · Daraja: {l}.', 'br.share': 'G‘isht o‘yinida {l}-darajaga yetib, {s} ochko oldim!', 'br.best': '{n} ochko' },
    ru: { 'br.title': 'Кирпичи', 'br.desc': 'Отбивайте мяч и разбейте все кирпичи',
          'br.help': 'Двигайте платформу пальцем или мышью, нажмите — мяч полетит. ↔️ расширяет платформу, ❤️ даёт жизнь.',
          'br.launch': 'Нажмите, чтобы запустить мяч', 'br.level': 'Уровень {n}!',
          'br.result': 'Счёт: {s} · Уровень: {l}.', 'br.share': 'Дошёл до {l} уровня в «Кирпичах» и набрал {s}!', 'br.best': '{n} очков' },
    en: { 'br.title': 'Bricks', 'br.desc': 'Bounce the ball and break every brick',
          'br.help': 'Move the paddle with your finger or mouse, tap to launch. ↔️ widens the paddle, ❤️ gives a life.',
          'br.launch': 'Tap to launch the ball', 'br.level': 'Level {n}!',
          'br.result': 'Score: {s} · Level: {l}.', 'br.share': 'I reached level {l} in Bricks with {s} points!', 'br.best': '{n} pts' }
  });

  App.register({
    id: 'breakout',
    title: () => t('br.title'),
    icon: '🧱',
    color: '#6366f1',
    desc: () => t('br.desc'),
    best: () => { const b = Store.get('breakout:best', 0); return b ? t('br.best', { n: b }) : null; },
    mount(el) {
      stage = el;
      canvas = h('canvas', { class: 'game-canvas' });
      ctx = canvas.getContext('2d');
      stage.replaceChildren(canvas);
      layout();
      canvas.addEventListener('pointermove', onPointer);
      canvas.addEventListener('pointerdown', e => { e.preventDefault(); onPointer(e); launch(); });
      document.addEventListener('keydown', onKey);
      document.addEventListener('keyup', onKey);
      UI.help(t('br.help'));
      newGame();
    },
    pause,
    unmount() {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKey);
      stage = canvas = ctx = null;
    }
  });
})();
