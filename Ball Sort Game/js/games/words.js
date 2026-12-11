'use strict';

/* So‘z topish: harflar orasidan yashiringan so‘zlarni barmoq bilan chizib toping */
(() => {
  const LEVELS = {
    easy: { n: 9, words: 6, dirs: [[0, 1], [1, 0], [1, 1]] },
    hard: { n: 12, words: 10, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]] }
  };
  const ALPHABET = {
    uz: 'ABDEFGHIJKLMNOPQRSTUVXYZ',
    uzc: 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЧШЭЮЯЎҚҒҲ',
    ru: 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЫЭЮЯ',
    en: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  };
  const WORDS = {
    uz: ['OLMA', 'NON', 'KITOB', 'MAKTAB', 'QALAM', 'DARAXT', 'QUYOSH', 'YULDUZ', 'DENGIZ', 'TOSH', 'SHAHAR',
         'BOZOR', 'ANOR', 'UZUM', 'PAXTA', 'MASHINA', 'DAFTAR', 'ESHIK', 'DERAZA', 'BULUT', 'QOR', 'MUSIQA',
         'RASM', 'OILA', 'ILON', 'BAHOR', 'KUZ', 'YOZ', 'QISH', 'DARYO', 'SHAMOL', 'TULKI', 'ARSLON', 'BURGUT'],
    ru: ['ЯБЛОКО', 'ХЛЕБ', 'КНИГА', 'ШКОЛА', 'РУЧКА', 'ДЕРЕВО', 'СОЛНЦЕ', 'ЗВЕЗДА', 'МОРЕ', 'КАМЕНЬ', 'ГОРОД',
         'РЫНОК', 'ГРАНАТ', 'МАШИНА', 'ТЕТРАДЬ', 'ДВЕРЬ', 'ОКНО', 'ОБЛАКО', 'СНЕГ', 'МУЗЫКА', 'СЕМЬЯ', 'ДРУГ',
         'ЗМЕЯ', 'ВЕСНА', 'ОСЕНЬ', 'ЛЕТО', 'ЗИМА', 'ГОРА', 'РЕКА', 'ВЕТЕР', 'ЛИСА', 'ОРЁЛ', 'КОШКА'],
    en: ['APPLE', 'BREAD', 'BOOK', 'SCHOOL', 'PENCIL', 'TREE', 'SUN', 'STAR', 'SEA', 'STONE', 'CITY', 'MARKET',
         'GRAPE', 'CAR', 'PLANE', 'DOOR', 'WINDOW', 'CLOUD', 'SNOW', 'MUSIC', 'FAMILY', 'FRIEND', 'SNAKE',
         'SPRING', 'AUTUMN', 'SUMMER', 'WINTER', 'RIVER', 'WIND', 'FOX', 'EAGLE', 'LION']
  };

  let stage, level, n, grid, words, found, sel, startCell, seconds, timer, finished;

  const lang = () => I18n.lang;
  /* kirill o‘zbekchada so‘zlar lotindan o‘giriladi (sh → ш bitta harf) */
  const wordList = () => (lang() === 'uzc' ? WORDS.uz.map(toCyrillic) : WORDS[lang()] || WORDS.uz);

  function build() {
    const cfg = LEVELS[level];
    n = cfg.n;
    for (let attempt = 0; attempt < 50; attempt++) {
      grid = Array.from({ length: n }, () => Array(n).fill(''));
      words = [];
      const pool = shuffle(wordList().filter(w => [...w].length <= n));
      for (const w of pool) {
        if (words.length >= cfg.words) break;
        const letters = [...w];
        let placed = false;
        for (let tries = 0; tries < 80 && !placed; tries++) {
          const [dr, dc] = cfg.dirs[Math.floor(Math.random() * cfg.dirs.length)];
          const r0 = Math.floor(Math.random() * n), c0 = Math.floor(Math.random() * n);
          const cells = letters.map((_, k) => [r0 + dr * k, c0 + dc * k]);
          if (cells.some(([r, c]) => r < 0 || c < 0 || r >= n || c >= n)) continue;
          if (cells.some(([r, c], k) => grid[r][c] && grid[r][c] !== letters[k])) continue;
          cells.forEach(([r, c], k) => { grid[r][c] = letters[k]; });
          words.push({ w, cells });
          placed = true;
        }
      }
      if (words.length === cfg.words) break;
    }
    const abc = [...ALPHABET[lang()]];
    grid.forEach(row => row.forEach((v, c) => { if (!v) row[c] = abc[Math.floor(Math.random() * abc.length)]; }));
  }

  function newGame(l = level) {
    clearInterval(timer);
    timer = null;
    level = l;
    Store.set('words:level', level);
    build();
    found = new Set();
    sel = [];
    seconds = 0;
    finished = false;
    render();
  }

  /* Boshlang‘ich va joriy katak orasidagi to‘g‘ri chiziq (8 yo‘nalish) */
  function lineBetween([r0, c0], [r1, c1]) {
    const dr = r1 - r0, dc = c1 - c0;
    const len = Math.max(Math.abs(dr), Math.abs(dc));
    if (len === 0) return [[r0, c0]];
    if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
    const sr = Math.sign(dr), sc = Math.sign(dc);
    return Array.from({ length: len + 1 }, (_, k) => [r0 + sr * k, c0 + sc * k]);
  }

  function cellFromEvent(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || !el.dataset || el.dataset.r === undefined) return null;
    return [Number(el.dataset.r), Number(el.dataset.c)];
  }

  function onDown(e) {
    if (finished) return;
    const cell = cellFromEvent(e);
    if (!cell) return;
    e.preventDefault();
    if (!timer) timer = setInterval(() => { seconds++; stats(); }, 1000);
    startCell = cell;
    sel = [cell];
    paintSelection();
  }

  function onMove(e) {
    if (!startCell) return;
    const cell = cellFromEvent(e);
    if (!cell) return;
    const line = lineBetween(startCell, cell);
    if (line) { sel = line; paintSelection(); }
  }

  function onUp() {
    if (!startCell) return;
    startCell = null;
    const text = sel.map(([r, c]) => grid[r][c]).join('');
    const rev = [...text].reverse().join('');
    const hit = words.find(w => !found.has(w.w) && (w.w === text || w.w === rev) && w.cells.length === sel.length);
    if (hit) {
      found.add(hit.w);
      Sound.pop();
      if (found.size === words.length) finish();
    } else if (sel.length > 1) Sound.error();
    sel = [];
    render();
  }

  function paintSelection() {
    const keys = new Set(sel.map(p => p.join()));
    stage.querySelectorAll('.ws-cell').forEach(el => {
      el.classList.toggle('picking', keys.has(el.dataset.r + ',' + el.dataset.c));
    });
  }

  function finish() {
    finished = true;
    clearInterval(timer);
    const key = 'words:best:' + level;
    const best = Store.get(key, null);
    const record = best === null || seconds < best;
    if (record) Store.set(key, seconds);
    Stats.win('words', level === 'hard' ? 30 : 15);
    Achievements.unlock('words_done');
    setTimeout(() => {
      Sound.win();
      UI.modal({
        title: t('ui.win'),
        text: t('ws.result', { n: words.length, t: fmtTime(seconds) }) + (record ? ' ' + t('ui.newRecord') : ''),
        share: t('ws.share', { n: words.length, t: fmtTime(seconds) }),
        buttons: [{ label: t('ui.newGame'), primary: true, onClick: () => newGame() }]
      });
    }, 300);
  }

  function stats() {
    const best = Store.get('words:best:' + level, null);
    UI.stats([
      [t('ws.found'), `${found.size}/${words.length}`],
      [t('ui.time'), fmtTime(seconds)],
      [t('ui.record'), best === null ? '—' : fmtTime(best)]
    ]);
  }

  function render() {
    if (!stage) return;
    stats();
    UI.controls([
      ...Object.keys(LEVELS).map(k => ({ label: t('ui.' + k), active: k === level, onClick: () => newGame(k) })),
      { label: t('ui.newGame'), onClick: () => newGame() }
    ]);
    const colorOf = new Map();
    words.forEach((w, i) => { if (found.has(w.w)) w.cells.forEach(([r, c]) => colorOf.set(r + ',' + c, (i * 47) % 360)); });
    const board = h('div', { class: 'ws-board', style: `--n:${n}` });
    grid.forEach((row, r) => row.forEach((ch, c) => {
      const hue = colorOf.get(r + ',' + c);
      board.append(h('div', {
        class: 'ws-cell' + (hue !== undefined ? ' found' : ''),
        'data-r': r, 'data-c': c,
        style: hue !== undefined ? `--hue:${hue}` : ''
      }, ch));
    }));
    board.addEventListener('pointerdown', onDown);
    board.addEventListener('pointermove', onMove);
    const list = h('div', { class: 'ws-list' }, ...words.map(w => h('span', { class: found.has(w.w) ? 'done' : '' }, w.w)));
    stage.replaceChildren(board, list);
  }

  I18n.add({
    uz: { 'ws.title': 'So‘z topish', 'ws.desc': 'Harflar orasidan yashirin so‘zlarni toping',
          'ws.help': 'Birinchi harfdan oxirgisigacha barmoq bilan chizing. So‘zlar tanlangan tilda. Qiyin darajada so‘zlar teskari va qiyshiq ham bo‘ladi.',
          'ws.found': 'Topildi', 'ws.result': '{n} ta so‘z {t} da topildi.', 'ws.share': 'So‘z topishda {n} ta so‘zni {t} da topdim!' },
    ru: { 'ws.title': 'Поиск слов', 'ws.desc': 'Найдите спрятанные среди букв слова',
          'ws.help': 'Проведите пальцем от первой буквы до последней. Слова на выбранном языке. На сложном уровне слова идут и наоборот, и по диагонали.',
          'ws.found': 'Найдено', 'ws.result': '{n} слов найдено за {t}.', 'ws.share': 'Нашёл {n} слов за {t} в «Поиске слов»!' },
    en: { 'ws.title': 'Word Search', 'ws.desc': 'Find the words hidden among the letters',
          'ws.help': 'Drag from the first letter to the last. Words follow the chosen language. On hard, words also run backwards and diagonally.',
          'ws.found': 'Found', 'ws.result': '{n} words found in {t}.', 'ws.share': 'I found {n} words in {t} in Word Search!' }
  });

  App.register({
    id: 'words',
    title: () => t('ws.title'),
    icon: '🔤',
    color: '#14b8a6',
    desc: () => t('ws.desc'),
    best: () => { const b = Store.get('words:best:easy', null); return b === null ? null : fmtTime(b); },
    mount(el) {
      stage = el;
      UI.help(t('ws.help'));
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      newGame(Store.get('words:level', 'easy'));
    },
    unmount() {
      clearInterval(timer);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      stage = null;
    }
  });
})();
