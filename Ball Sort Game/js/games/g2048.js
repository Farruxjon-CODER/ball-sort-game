'use strict';

/* 2048: bir xil sonlarni qo‘shib 2048 ga yeting (4×4, 5×5, 6×6) */
(() => {
  const SIZES = [4, 5, 6];
  let stage, N, grid, score, prev, won, keepPlaying, over, fresh, merged, offSwipe;

  const bestKey = () => '2048:best' + (N === 4 ? '' : ':' + N);
  const empty = () => Array.from({ length: N }, () => Array(N).fill(0));
  const clone = g => g.map(r => r.slice());

  function spawn() {
    const free = [];
    grid.forEach((r, y) => r.forEach((v, x) => { if (!v) free.push([y, x]); }));
    if (!free.length) return;
    const [y, x] = free[Math.floor(Math.random() * free.length)];
    grid[y][x] = Math.random() < 0.9 ? 2 : 4;
    fresh = y * N + x;
  }

  function lines(dir) {
    const out = [];
    for (let i = 0; i < N; i++) {
      const line = [];
      for (let j = 0; j < N; j++) {
        if (dir === 'left') line.push([i, j]);
        if (dir === 'right') line.push([i, N - 1 - j]);
        if (dir === 'up') line.push([j, i]);
        if (dir === 'down') line.push([N - 1 - j, i]);
      }
      out.push(line);
    }
    return out;
  }

  function canMove() {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = grid[y][x];
      if (!v) return true;
      if (x < N - 1 && grid[y][x + 1] === v) return true;
      if (y < N - 1 && grid[y + 1][x] === v) return true;
    }
    return false;
  }

  function move(dir) {
    if (over || UI.modalOpen()) return;
    const before = clone(grid), beforeScore = score;
    let moved = false, gained = 0;
    merged = new Set();
    for (const line of lines(dir)) {
      const vals = line.map(([y, x]) => grid[y][x]).filter(Boolean);
      const res = [];
      for (let k = 0; k < vals.length; k++) {
        if (vals[k] === vals[k + 1]) {
          res.push(vals[k] * 2);
          gained += vals[k] * 2;
          const [my, mx] = line[res.length - 1];
          merged.add(my * N + mx);
          k++;
        } else res.push(vals[k]);
      }
      line.forEach(([y, x], k) => {
        const v = res[k] || 0;
        if (grid[y][x] !== v) moved = true;
        grid[y][x] = v;
      });
    }
    if (!moved) return;
    prev = { grid: before, score: beforeScore };
    score += gained;
    gained ? Sound.pop() : Sound.move();
    if (score > Store.get(bestKey(), 0)) Store.set(bestKey(), score);
    spawn();
    render();

    if (!won && !keepPlaying && grid.some(r => r.includes(2048))) {
      won = true;
      Achievements.unlock('t2048');
      Stats.win('2048', 100);
      setTimeout(() => {
        Sound.win();
        UI.modal({
          title: '🎉 2048!',
          text: t('g2048.won', { s: score }),
          share: t('g2048.share', { s: score, n: N }),
          buttons: [
            { label: t('g2048.continue'), primary: true, onClick: () => { keepPlaying = true; } },
            { label: t('ui.newGame'), onClick: reset }
          ]
        });
      }, 250);
    } else if (!canMove()) {
      over = true;
      Wallet.add(Math.floor(score / 500));
      setTimeout(() => {
        Sound.lose();
        UI.modal({
          title: t('ui.gameOver'),
          text: t('g2048.over', { s: score }),
          share: t('g2048.share', { s: score, n: N }),
          buttons: [{ label: t('ui.newGame'), primary: true, onClick: reset }]
        });
      }, 250);
    }
  }

  function undo() {
    if (!prev) return Sound.error();
    grid = prev.grid;
    score = prev.score;
    prev = null;
    over = false;
    fresh = -1;
    merged = new Set();
    render();
  }

  function reset(size = N) {
    N = size;
    Store.set('2048:size', N);
    grid = empty();
    score = 0;
    prev = null;
    won = false;
    keepPlaying = false;
    over = false;
    merged = new Set();
    spawn();
    spawn();
    render();
  }

  function render() {
    UI.stats([[t('ui.score'), score], [t('ui.record'), Store.get(bestKey(), 0)]]);
    UI.controls([
      ...SIZES.map(s => ({ label: `${s}×${s}`, active: s === N, onClick: () => reset(s) })),
      { label: t('ui.undo'), onClick: undo, disabled: !prev },
      { label: t('ui.newGame'), onClick: () => reset() }
    ]);
    const board = h('div', { class: 'board-2048', style: `--n:${N}` });
    grid.forEach((r, y) => r.forEach((v, x) => {
      const idx = y * N + x;
      const cls = 'tile' + (v ? ' t' + Math.min(v, 4096) : '') + (v > 4096 ? ' t-big' : '') +
        (idx === fresh ? ' new' : '') + (merged.has(idx) ? ' merged' : '');
      board.append(h('div', { class: cls }, v ? String(v) : ''));
    }));
    stage.replaceChildren(board);
  }

  function onKey(e) {
    const dir = KEY_DIR[e.key];
    if (dir) { e.preventDefault(); move(dir); }
  }

  I18n.add({
    uz: { 'g2048.desc': 'Bir xil sonlarni birlashtirib 2048 ga yeting', 'g2048.help': 'Klaviatura o‘qlari / WASD yoki barmoq bilan suring. Kattaroq maydon — osonroq, lekin uzoqroq o‘yin.',
          'g2048.won': 'Siz 2048 ga yetdingiz! Hisob: {s}', 'g2048.over': 'Boshqa yurish yo‘q. Hisob: {s}', 'g2048.continue': '▶ Davom etish',
          'g2048.share': '2048 ({n}×{n}) o‘yinida {s} ochko to‘pladim!', 'g2048.pts': '{n} ochko' },
    ru: { 'g2048.desc': 'Соединяйте одинаковые числа и дойдите до 2048', 'g2048.help': 'Стрелки / WASD или свайп. Большое поле — легче, но дольше.',
          'g2048.won': 'Вы собрали 2048! Счёт: {s}', 'g2048.over': 'Ходов больше нет. Счёт: {s}', 'g2048.continue': '▶ Продолжить',
          'g2048.share': 'Набрал {s} очков в 2048 ({n}×{n})!', 'g2048.pts': '{n} очков' },
    en: { 'g2048.desc': 'Merge equal numbers to reach 2048', 'g2048.help': 'Arrow keys / WASD or swipe. Bigger boards are easier but longer.',
          'g2048.won': 'You reached 2048! Score: {s}', 'g2048.over': 'No moves left. Score: {s}', 'g2048.continue': '▶ Keep going',
          'g2048.share': 'I scored {s} in 2048 ({n}×{n})!', 'g2048.pts': '{n} pts' }
  });

  App.register({
    id: '2048',
    title: '2048',
    icon: '🔢',
    color: '#f59e0b',
    desc: () => t('g2048.desc'),
    best: () => { const b = Store.get('2048:best', 0); return b ? t('g2048.pts', { n: b }) : null; },
    mount(el) {
      stage = el;
      UI.help(t('g2048.help'));
      document.addEventListener('keydown', onKey);
      offSwipe = onSwipe(el, move);
      reset(Store.get('2048:size', 4));
    },
    unmount() {
      document.removeEventListener('keydown', onKey);
      offSwipe && offSwipe();
      stage = null;
    }
  });
})();
