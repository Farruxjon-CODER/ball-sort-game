'use strict';

/* Minalar: minalarni bosmasdan barcha kataklarni oching (+ kunlik topshiriq) */
(() => {
  const LEVELS = {
    easy:   { w: 9,  h: 9,  m: 10 },
    medium: { w: 12, h: 12, m: 24 },
    hard:   { w: 16, h: 16, m: 40 }
  };

  let stage, lvl, daily, cells, placed, over, flagMode, seconds, timer, opened, flags;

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

  function reset(l = lvl, isDaily = false) {
    clearInterval(timer);
    timer = null;
    daily = isDaily;
    lvl = isDaily ? 'medium' : l;
    if (!isDaily) Store.set('mines:level', lvl);
    const { w, h: hh } = cfg();
    cells = Array.from({ length: w * hh }, () => ({ mine: false, open: false, flag: false, n: 0 }));
    placed = false;
    over = false;
    seconds = 0;
    opened = 0;
    flags = 0;
    if (daily) placeMines(null); // kunlik maydon oldindan belgilangan
    render();
  }

  /* Oddiy rejimda birinchi bosilgan katak va atrofi xavfsiz.
     Kunlikda maydon sanaga bog‘liq; o‘rtadagi katak doim bo‘sh. */
  function placeMines(safe) {
    const { w, h: hh } = cfg();
    const center = idx(Math.floor(w / 2), Math.floor(hh / 2));
    const s = safe === null ? center : safe;
    const banned = new Set([s, ...neighbors(s)]);
    const rnd = daily ? Daily.rng('mines') : Math.random;
    const pool = shuffle(cells.map((_, i) => i).filter(i => !banned.has(i)), rnd);
    pool.slice(0, cfg().m).forEach(i => { cells[i].mine = true; });
    cells.forEach((c, i) => { c.n = neighbors(i).filter(j => cells[j].mine).length; });
    placed = true;
    if (daily) cells[center].hint = true;
  }

  function startTimer() {
    if (!timer) timer = setInterval(() => { seconds++; stats(); }, 1000);
  }

  function reveal(i) {
    if (over) return;
    const c = cells[i];
    if (flagMode && !c.open) return toggleFlag(i);
    if (c.flag) return;
    if (!placed) placeMines(i);
    startTimer();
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
    Sound.vibrate(15);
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
      title: '💥 ' + t('mines.boom'),
      text: t('mines.tryAgain'),
      buttons: [{ label: t('ui.newGame'), primary: true, onClick: () => reset(lvl, daily) }]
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
    const record = !daily && (best === null || seconds < best);
    if (record) Store.set(key, seconds);
    Stats.win('minesweeper', { easy: 10, medium: 25, hard: 60 }[lvl]);
    if (lvl === 'hard') Achievements.unlock('mines_hard');
    const dailyNew = daily && Daily.complete('minesweeper');
    setTimeout(() => {
      Sound.win();
      UI.modal({
        title: '🎉 ' + t('mines.win'),
        text: t('mines.time', { t: fmtTime(seconds) }) + (record ? ' ' + t('ui.newRecord') : '') + (dailyNew ? ' ' + t('ui.dailyDone') : ''),
        share: t('mines.share', { l: t('ui.' + lvl), t: fmtTime(seconds) }),
        buttons: [{ label: t('ui.newGame'), primary: true, onClick: () => reset(Store.get('mines:level', 'easy')) }]
      });
    }, 300);
  }

  function stats() {
    const best = Store.get('mines:best:' + lvl, null);
    UI.stats([
      ['💣', cfg().m - flags],
      [t('ui.time'), fmtTime(seconds)],
      [t('ui.record'), best === null ? '—' : fmtTime(best)]
    ]);
  }

  function render() {
    if (!stage) return;
    stats();
    UI.controls([
      ...Object.keys(LEVELS).map(k => ({ label: t('ui.' + k), active: !daily && k === lvl, onClick: () => reset(k) })),
      { label: t('ui.daily') + (Daily.done('minesweeper') ? ' ✓' : ''), active: daily, onClick: () => reset(lvl, true) },
      { label: flagMode ? '🚩 ' + t('mines.flagOn') : '⛏ ' + t('mines.dig'), active: flagMode, onClick: () => { flagMode = !flagMode; render(); } },
      { label: t('ui.restart'), onClick: () => reset(lvl, daily) }
    ]);
    const grid = h('div', { class: 'mines-board', style: `--cols:${cfg().w}` });
    cells.forEach((c, i) => {
      let content = '', cls = 'mcell';
      if (c.open) {
        cls += ' open';
        if (c.mine) { content = '💣'; if (c.boom) cls += ' boom'; }
        else if (c.n) { content = String(c.n); cls += ' n' + c.n; }
      } else if (c.flag) content = '🚩';
      else if (c.hint) cls += ' hint';
      let press;
      grid.append(h('button', {
        class: cls,
        onclick: () => reveal(i),
        oncontextmenu: e => { e.preventDefault(); toggleFlag(i); },
        ontouchstart: () => { press = setTimeout(() => { press = 'done'; toggleFlag(i); }, 450); },
        ontouchend: e => { if (press === 'done') e.preventDefault(); else clearTimeout(press); },
        ontouchmove: () => clearTimeout(press)
      }, content));
    });
    stage.replaceChildren(h('div', { class: 'mines-wrap' }, grid));
  }

  I18n.add({
    uz: { 'mines.title': 'Minalar', 'mines.desc': 'Raqamlarga qarab minalarni aniqlang',
          'mines.help': 'Bosish — ochish. O‘ng tugma yoki uzoq bosish — bayroq. Raqamni bosish — atrofini ochish. Kunlikda yashil katakdan boshlang.',
          'mines.boom': 'Mina portladi!', 'mines.tryAgain': 'Yana urinib ko‘ring.', 'mines.win': 'Barcha minalar topildi!',
          'mines.time': 'Vaqt: {t}.', 'mines.flagOn': 'Bayroq', 'mines.dig': 'Ochish', 'mines.share': 'Minalar ({l}) — {t} da yechdim!',
          'mines.best': '{t} (oson)' },
    ru: { 'mines.title': 'Сапёр', 'mines.desc': 'Найдите все мины по цифрам',
          'mines.help': 'Нажатие — открыть. Правая кнопка или долгое нажатие — флажок. Нажатие на цифру открывает соседей. В ежедневном начните с зелёной клетки.',
          'mines.boom': 'Мина взорвалась!', 'mines.tryAgain': 'Попробуйте ещё раз.', 'mines.win': 'Все мины найдены!',
          'mines.time': 'Время: {t}.', 'mines.flagOn': 'Флажок', 'mines.dig': 'Открыть', 'mines.share': 'Прошёл «Сапёр» ({l}) за {t}!',
          'mines.best': '{t} (легко)' },
    en: { 'mines.title': 'Minesweeper', 'mines.desc': 'Use the numbers to find every mine',
          'mines.help': 'Tap to open. Right-click or long-press to flag. Tap a number to open its neighbours. In daily mode start from the green cell.',
          'mines.boom': 'Boom!', 'mines.tryAgain': 'Try again.', 'mines.win': 'All mines found!',
          'mines.time': 'Time: {t}.', 'mines.flagOn': 'Flag', 'mines.dig': 'Dig', 'mines.share': 'I cleared Minesweeper ({l}) in {t}!',
          'mines.best': '{t} (easy)' }
  });

  App.register({
    id: 'minesweeper',
    title: () => t('mines.title'),
    icon: '💣',
    color: '#3b82f6',
    daily: true,
    desc: () => t('mines.desc'),
    best: () => { const b = Store.get('mines:best:easy', null); return b === null ? null : t('mines.best', { t: fmtTime(b) }); },
    mount(el) {
      stage = el;
      flagMode = false;
      UI.help(t('mines.help'));
      reset(Store.get('mines:level', 'easy'));
    },
    unmount() { clearInterval(timer); stage = null; }
  });
})();
