'use strict';

/* Minalar: minalarni bosmasdan barcha kataklarni oching */
(() => {
  const LEVELS = {
    easy:   { w: 9,  h: 9,  m: 10, label: 'Oson' },
    medium: { w: 12, h: 12, m: 24, label: 'O‘rta' },
    hard:   { w: 16, h: 16, m: 40, label: 'Qiyin' }
  };

  let stage, lvl, cells, placed, over, flagMode, seconds, timer, opened, flags;

  const cfg = () => LEVELS[lvl];
  const idx = (x, y) => y * cfg().w + x;

  function neighbors(i) {
    const { w, h: hh } = cfg();
    const x = i % w, y = Math.floor(i / w), out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < hh) out.push(idx(nx, ny));
    }
    return out;
  }

  function reset(l = lvl) {
    clearInterval(timer);
    timer = null;
    lvl = l;
    Store.set('mines:level', l);
    const { w, h: hh } = cfg();
    cells = Array.from({ length: w * hh }, () => ({ mine: false, open: false, flag: false, n: 0 }));
    placed = false;
    over = false;
    seconds = 0;
    opened = 0;
    flags = 0;
    render();
  }

  /* Birinchi bosilgan katak va uning atrofi har doim xavfsiz */
  function placeMines(safe) {
    const banned = new Set([safe, ...neighbors(safe)]);
    const pool = shuffle(cells.map((_, i) => i).filter(i => !banned.has(i)));
    pool.slice(0, cfg().m).forEach(i => { cells[i].mine = true; });
    cells.forEach((c, i) => { c.n = neighbors(i).filter(j => cells[j].mine).length; });
    placed = true;
    timer = setInterval(() => { seconds++; stats(); }, 1000);
  }

  function reveal(i) {
    if (over) return;
    const c = cells[i];
    if (flagMode && !c.open) return toggleFlag(i);
    if (c.flag) return;
    if (!placed) placeMines(i);
    if (c.open) return chord(i);
    if (c.mine) return lose(i);
    flood(i);
    Sound.click();
    checkWin();
    render();
  }

  function flood(start) {
    const stack = [start];
    while (stack.length) {
      const i = stack.pop(), c = cells[i];
      if (c.open || c.flag) continue;
      c.open = true;
      opened++;
      if (c.n === 0) neighbors(i).forEach(j => { if (!cells[j].open) stack.push(j); });
    }
  }

  /* Ochiq raqamni bossangiz, bayroqlar soni teng bo‘lsa atrofni ochadi */
  function chord(i) {
    const c = cells[i];
    if (!c.n) return;
    const nb = neighbors(i);
    if (nb.filter(j => cells[j].flag).length !== c.n) return;
    for (const j of nb) {
      const d = cells[j];
      if (d.flag || d.open) continue;
      if (d.mine) return lose(j);
      flood(j);
    }
    Sound.click();
    checkWin();
    render();
  }

  function toggleFlag(i) {
    const c = cells[i];
    if (over || c.open) return;
    c.flag = !c.flag;
    flags += c.flag ? 1 : -1;
    Sound.tone(c.flag ? 760 : 380, 0.05, 'triangle');
    render();
  }

  function lose(i) {
    over = true;
    clearInterval(timer);
    cells.forEach(c => { if (c.mine) c.open = true; });
    cells[i].boom = true;
    Sound.lose();
    render();
    setTimeout(() => UI.modal({
      title: '💥 Mina portladi!',
      text: 'Yana urinib ko‘ring.',
      buttons: [{ label: '🔄 Yangi o‘yin', primary: true, onClick: () => reset() }]
    }), 600);
  }

  function checkWin() {
    if (opened !== cells.length - cfg().m) return;
    over = true;
    clearInterval(timer);
    cells.forEach(c => { if (c.mine) c.flag = true; });
    flags = cfg().m;
    const key = 'mines:best:' + lvl;
    const best = Store.get(key, null);
    const record = best === null || seconds < best;
    if (record) Store.set(key, seconds);
    setTimeout(() => {
      Sound.win();
      UI.modal({
        title: '🎉 Barcha minalar topildi!',
        text: `Vaqt: ${fmtTime(seconds)}.` + (record ? ' Yangi rekord!' : ''),
        buttons: [{ label: '🔄 Yangi o‘yin', primary: true, onClick: () => reset() }]
      });
    }, 300);
  }

  function stats() {
    const best = Store.get('mines:best:' + lvl, null);
    UI.stats([
      ['Minalar', cfg().m - flags],
      ['Vaqt', fmtTime(seconds)],
      ['Rekord', best === null ? '—' : fmtTime(best)]
    ]);
  }

  function render() {
    if (!stage) return;
    stats();
    UI.controls([
      ...Object.entries(LEVELS).map(([k, v]) => ({ label: v.label, active: k === lvl, onClick: () => reset(k) })),
      { label: flagMode ? '🚩 Bayroq: yoqiq' : '⛏ Ochish rejimi', active: flagMode, onClick: () => { flagMode = !flagMode; render(); } },
      { label: '🔄 Qayta', onClick: () => reset() }
    ]);
    const grid = h('div', { class: 'mines-board', style: `--cols:${cfg().w}` });
    cells.forEach((c, i) => {
      let content = '', cls = 'mcell';
      if (c.open) {
        cls += ' open';
        if (c.mine) { content = '💣'; if (c.boom) cls += ' boom'; }
        else if (c.n) { content = String(c.n); cls += ' n' + c.n; }
      } else if (c.flag) content = '🚩';
      let press;
      grid.append(h('button', {
        class: cls,
        onclick: () => reveal(i),
        oncontextmenu: e => { e.preventDefault(); toggleFlag(i); },
        // uzoq bosish → bayroq (telefon uchun)
        ontouchstart: () => { press = setTimeout(() => { press = 'done'; toggleFlag(i); }, 450); },
        ontouchend: e => { if (press === 'done') e.preventDefault(); else clearTimeout(press); },
        ontouchmove: () => clearTimeout(press)
      }, content));
    });
    stage.replaceChildren(h('div', { class: 'mines-wrap' }, grid));
  }

  App.register({
    id: 'minesweeper',
    title: 'Minalar',
    icon: '💣',
    color: '#3b82f6',
    desc: 'Raqamlarga qarab minalarni aniqlang',
    best: () => { const b = Store.get('mines:best:easy', null); return b === null ? null : `${fmtTime(b)} (oson)`; },
    mount(el) {
      stage = el;
      flagMode = false;
      UI.help('Bosish — ochish. O‘ng tugma yoki uzoq bosish — bayroq. Raqamni bosish — atrofini ochish.');
      reset(Store.get('mines:level', 'easy'));
    },
    unmount() { clearInterval(timer); stage = null; }
  });
})();
