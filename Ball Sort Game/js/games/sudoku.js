'use strict';

/* Sudoku: har qator, ustun va 3×3 qutida 1–9 bir martadan */
(() => {
  const CLUES = { easy: 40, medium: 32, hard: 26 };
  const REWARD = { easy: 15, medium: 30, hard: 60 };
  const MAX_HINTS = 3;

  let stage, diff, daily, puzzle, solution, values, notes, given, selected, notesMode,
      mistakes, hintsLeft, seconds, timer, finished;

  const row = i => Math.floor(i / 9), col = i => i % 9;
  const box = i => Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3);
  const PEERS = Array.from({ length: 81 }, (_, i) => {
    const s = new Set();
    for (let j = 0; j < 81; j++) if (j !== i && (row(j) === row(i) || col(j) === col(i) || box(j) === box(i))) s.add(j);
    return [...s];
  });

  /* Katak uchun mumkin bo‘lgan raqamlar (bit maska) */
  function candidates(g, i) {
    let used = 0;
    for (const p of PEERS[i]) if (g[p]) used |= 1 << g[p];
    return ~used & 0b1111111110;
  }

  /* Yechimlar sonini sanaydi (limitgacha) */
  function countSolutions(g, limit = 2) {
    let best = -1, bestMask = 0, bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = candidates(g, i);
      let c = 0;
      for (let v = m; v; v &= v - 1) c++;
      if (c < bestCount) { best = i; bestMask = m; bestCount = c; if (c <= 1) break; }
    }
    if (best === -1) return 1;
    if (bestCount === 0) return 0;
    let total = 0;
    for (let d = 1; d <= 9; d++) {
      if (!(bestMask & (1 << d))) continue;
      g[best] = d;
      total += countSolutions(g, limit - total);
      g[best] = 0;
      if (total >= limit) break;
    }
    return total;
  }

  function fillGrid(g, rnd, i = 0) {
    if (i === 81) return true;
    if (g[i]) return fillGrid(g, rnd, i + 1);
    const m = candidates(g, i);
    for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rnd)) {
      if (!(m & (1 << d))) continue;
      g[i] = d;
      if (fillGrid(g, rnd, i + 1)) return true;
    }
    g[i] = 0;
    return false;
  }

  function generate(level, rnd) {
    const full = Array(81).fill(0);
    fillGrid(full, rnd);
    const p = full.slice();
    let clues = 81;
    for (const i of shuffle([...Array(81).keys()], rnd)) {
      if (clues <= CLUES[level]) break;
      const backup = p[i];
      p[i] = 0;
      if (countSolutions(p.slice()) !== 1) p[i] = backup;
      else clues--;
    }
    return { puzzle: p, solution: full };
  }

  function newGame(level = diff, isDaily = false) {
    clearInterval(timer);
    timer = null;
    daily = isDaily;
    diff = isDaily ? 'medium' : level;
    if (!isDaily) Store.set('sudoku:diff', diff);
    ({ puzzle, solution } = generate(diff, isDaily ? Daily.rng('sudoku') : Math.random));
    values = puzzle.slice();
    given = puzzle.map(Boolean);
    notes = Array(81).fill(0);
    selected = values.findIndex(v => !v);
    notesMode = false;
    mistakes = 0;
    hintsLeft = MAX_HINTS;
    seconds = 0;
    finished = false;
    render();
  }

  function startTimer() {
    if (!timer && !finished) timer = setInterval(() => { seconds++; stats(); }, 1000);
  }

  function input(d) {
    if (finished || selected < 0 || given[selected]) return;
    startTimer();
    if (notesMode && d) {
      if (values[selected]) return;
      notes[selected] ^= 1 << d;
      Sound.tone(500 + d * 30, 0.04, 'triangle', 0.06);
    } else {
      if (d && d !== solution[selected]) {
        mistakes++;
        Sound.error();
      } else if (d) {
        Sound.pop();
        PEERS[selected].forEach(p => { notes[p] &= ~(1 << d); }); // eslatmalarni tozalaydi
      }
      values[selected] = d;
      notes[selected] = 0;
    }
    render();
    if (values.every((v, i) => v === solution[i])) finish();
  }

  function hint() {
    if (finished) return;
    if (hintsLeft <= 0) return Sound.error();
    let i = selected >= 0 && values[selected] !== solution[selected] ? selected : values.findIndex((v, k) => v !== solution[k]);
    if (i < 0) return;
    hintsLeft--;
    selected = i;
    values[i] = solution[i];
    given[i] = true;
    notes[i] = 0;
    Sound.tone(740, 0.1);
    render();
    if (values.every((v, k) => v === solution[k])) finish();
  }

  function finish() {
    finished = true;
    clearInterval(timer);
    const key = 'sudoku:best:' + diff;
    const best = Store.get(key, null);
    const record = !daily && (best === null || seconds < best);
    if (record) Store.set(key, seconds);
    Stats.win('sudoku', REWARD[diff]);
    if (diff === 'hard') Achievements.unlock('sudoku_hard');
    const dailyNew = daily && Daily.complete('sudoku');
    render();
    setTimeout(() => {
      Sound.win();
      UI.modal({
        title: t('ui.win'),
        text: t('sdk.result', { t: fmtTime(seconds), m: mistakes }) + (record ? ' ' + t('ui.newRecord') : '') + (dailyNew ? ' ' + t('ui.dailyDone') : ''),
        share: t('sdk.share', { l: t('ui.' + diff), t: fmtTime(seconds) }),
        buttons: [{ label: t('ui.newGame'), primary: true, onClick: () => newGame(Store.get('sudoku:diff', 'easy')) }]
      });
    }, 300);
  }

  function stats() {
    const best = Store.get('sudoku:best:' + diff, null);
    UI.stats([
      [t('ui.time'), fmtTime(seconds)],
      [t('sdk.mistakes'), mistakes],
      ['💡', hintsLeft],
      [t('ui.record'), best === null ? '—' : fmtTime(best)]
    ]);
  }

  function render() {
    if (!stage) return;
    stats();
    UI.controls([
      ...Object.keys(CLUES).map(k => ({ label: t('ui.' + k), active: !daily && k === diff, onClick: () => newGame(k) })),
      { label: t('ui.daily') + (Daily.done('sudoku') ? ' ✓' : ''), active: daily, onClick: () => newGame(diff, true) }
    ]);
    const sel = selected >= 0 ? values[selected] : 0;
    const board = h('div', { class: 'sudoku-board' });
    values.forEach((v, i) => {
      const related = selected >= 0 && (i === selected || PEERS[selected].includes(i));
      const cls = ['sdk-cell',
        given[i] ? 'given' : '', i === selected ? 'sel' : related ? 'rel' : '',
        v && sel && v === sel ? 'same' : '', v && v !== solution[i] ? 'wrong' : '',
        col(i) % 3 === 2 && col(i) < 8 ? 'br' : '', row(i) % 3 === 2 && row(i) < 8 ? 'bb' : ''].filter(Boolean).join(' ');
      let content = v ? String(v) : '';
      if (!v && notes[i]) {
        content = h('span', { class: 'notes' }, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => h('i', {}, notes[i] & (1 << d) ? String(d) : '')));
      }
      board.append(h('button', { class: cls, onclick: () => { selected = i; Sound.click(); render(); } }, content));
    });
    const counts = Array(10).fill(0);
    values.forEach((v, i) => { if (v && v === solution[i]) counts[v]++; });
    const pad = h('div', { class: 'sdk-pad' },
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => h('button', {
        class: 'btn sdk-num', disabled: counts[d] >= 9, onclick: () => input(d)
      }, String(d))),
      h('button', { class: 'btn sdk-tool', onclick: () => input(0) }, '⌫'),
      h('button', { class: 'btn sdk-tool' + (notesMode ? ' active' : ''), onclick: () => { notesMode = !notesMode; Sound.click(); render(); } }, '✏️ ' + t('sdk.notes')),
      h('button', { class: 'btn sdk-tool', disabled: !hintsLeft, onclick: hint }, '💡 ' + t('sdk.hint')));
    stage.replaceChildren(board, pad);
  }

  function onKey(e) {
    if (UI.modalOpen()) return;
    if (/^[1-9]$/.test(e.key)) input(Number(e.key));
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') input(0);
    else if (e.key === 'n' || e.key === 'N') { notesMode = !notesMode; render(); }
    else if (KEY_DIR[e.key] && e.key.startsWith('Arrow')) {
      e.preventDefault();
      if (selected < 0) selected = 0;
      const d = KEY_DIR[e.key];
      const r = row(selected) + (d === 'down') - (d === 'up'), c = col(selected) + (d === 'right') - (d === 'left');
      if (r >= 0 && r < 9 && c >= 0 && c < 9) { selected = r * 9 + c; render(); }
    }
  }

  I18n.add({
    uz: { 'sdk.title': 'Sudoku', 'sdk.desc': 'Har qator, ustun va qutida 1–9 bir martadan',
          'sdk.help': 'Katakni tanlang va raqamni bosing. ✏️ — qalam bilan eslatma. Qizil — xato raqam. Kunlik jumboq hamma uchun bir xil.',
          'sdk.notes': 'Eslatma', 'sdk.hint': 'Yordam', 'sdk.mistakes': 'Xatolar',
          'sdk.result': 'Vaqt: {t}, xatolar: {m}.', 'sdk.share': 'Sudoku ({l}) — {t} da yechdim!', 'sdk.best': '{t} (oson)' },
    ru: { 'sdk.title': 'Судоку', 'sdk.desc': 'Цифры 1–9 по одному разу в строке, столбце и квадрате',
          'sdk.help': 'Выберите клетку и нажмите цифру. ✏️ — заметки карандашом. Красная цифра — ошибка. Ежедневная головоломка одинакова для всех.',
          'sdk.notes': 'Заметки', 'sdk.hint': 'Подсказка', 'sdk.mistakes': 'Ошибки',
          'sdk.result': 'Время: {t}, ошибок: {m}.', 'sdk.share': 'Решил судоку ({l}) за {t}!', 'sdk.best': '{t} (легко)' },
    en: { 'sdk.title': 'Sudoku', 'sdk.desc': '1–9 once in every row, column and box',
          'sdk.help': 'Pick a cell and tap a number. ✏️ toggles pencil notes. Red means a wrong number. The daily puzzle is the same for everyone.',
          'sdk.notes': 'Notes', 'sdk.hint': 'Hint', 'sdk.mistakes': 'Mistakes',
          'sdk.result': 'Time: {t}, mistakes: {m}.', 'sdk.share': 'I solved a {l} Sudoku in {t}!', 'sdk.best': '{t} (easy)' }
  });

  App.register({
    id: 'sudoku',
    title: () => t('sdk.title'),
    icon: '🧩',
    color: '#0ea5e9',
    daily: true,
    desc: () => t('sdk.desc'),
    best: () => { const b = Store.get('sudoku:best:easy', null); return b === null ? null : t('sdk.best', { t: fmtTime(b) }); },
    mount(el) {
      stage = el;
      UI.help(t('sdk.help'));
      document.addEventListener('keydown', onKey);
      newGame(Store.get('sudoku:diff', 'easy'));
    },
    pause() { clearInterval(timer); timer = null; },
    unmount() {
      clearInterval(timer);
      document.removeEventListener('keydown', onKey);
      stage = null;
    }
  });
})();
