'use strict';

/* 2048: bir xil sonlarni qo‘shib 2048 ga yeting */
(() => {
  const N = 4;
  let stage, grid, score, prev, won, keepPlaying, over, fresh, merged, offSwipe;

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
          merged.add(line[res.length - 1][0] * N + line[res.length - 1][1]);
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
    if (score > Store.get('2048:best', 0)) Store.set('2048:best', score);
    spawn();
    render();

    if (!won && !keepPlaying && grid.some(r => r.includes(2048))) {
      won = true;
      setTimeout(() => {
        Sound.win();
        UI.modal({
          title: '🎉 2048!',
          text: `Siz 2048 ga yetdingiz! Hisob: ${score}`,
          buttons: [
            { label: '▶ Davom etish', primary: true, onClick: () => { keepPlaying = true; } },
            { label: '🔄 Yangi o‘yin', onClick: reset }
          ]
        });
      }, 250);
    } else if (!canMove()) {
      over = true;
      setTimeout(() => {
        Sound.lose();
        UI.modal({
          title: 'O‘yin tugadi',
          text: `Boshqa yurish yo‘q. Hisob: ${score}`,
          buttons: [{ label: '🔄 Yangi o‘yin', primary: true, onClick: reset }]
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

  function reset() {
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
    UI.stats([['Hisob', score], ['Rekord', Store.get('2048:best', 0)]]);
    UI.controls([
      { label: '↶ Ortga', onClick: undo, disabled: !prev },
      { label: '🔄 Yangi o‘yin', onClick: reset }
    ]);
    const board = h('div', { class: 'board-2048' });
    grid.forEach((r, y) => r.forEach((v, x) => {
      const idx = y * N + x;
      const cls = 'tile' + (v ? ' t' + Math.min(v, 4096) : '') +
        (idx === fresh ? ' new' : '') + (merged.has(idx) ? ' merged' : '');
      board.append(h('div', { class: cls }, v ? String(v) : ''));
    }));
    stage.replaceChildren(board);
  }

  function onKey(e) {
    const dir = KEY_DIR[e.key];
    if (dir) { e.preventDefault(); move(dir); }
  }

  App.register({
    id: '2048',
    title: '2048',
    icon: '🔢',
    color: '#f59e0b',
    desc: 'Bir xil sonlarni birlashtirib 2048 ga yeting',
    best: () => { const b = Store.get('2048:best', 0); return b ? `${b} ochko` : null; },
    mount(el) {
      stage = el;
      UI.help('Klaviatura o‘qlari / WASD yoki barmoq bilan suring.');
      document.addEventListener('keydown', onKey);
      offSwipe = onSwipe(el, move);
      reset();
    },
    unmount() {
      document.removeEventListener('keydown', onKey);
      offSwipe && offSwipe();
      stage = null;
    }
  });
})();
