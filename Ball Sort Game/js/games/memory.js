'use strict';

/* Xotira: juft kartalarni toping (4×4, 6×6 va kunlik topshiriq) */
(() => {
  const EMOJI = ['🍎', '🍋', '🍇', '🍉', '🍒', '🥝', '🍑', '🍍', '🥥', '🍓', '🥕', '🌽', '🍄', '🌶️', '🥑', '🍌', '🫐', '🍐'];
  const SIZES = { small: { cols: 4, pairs: 8, label: '4×4' }, big: { cols: 6, pairs: 18, label: '6×6' } };

  let stage, cards, open, moves, found, size, daily, seconds, timer, lock;

  function startTimer() {
    if (timer) return;
    timer = setInterval(() => { seconds++; stats(); }, 1000);
  }
  function stopTimer() { clearInterval(timer); timer = null; }

  function reset(s = size, isDaily = false) {
    stopTimer();
    daily = isDaily;
    size = isDaily ? 'big' : s;
    if (!isDaily) Store.set('memory:size', size);
    const rnd = isDaily ? Daily.rng('memory') : Math.random;
    const pairs = SIZES[size].pairs;
    const picks = shuffle(EMOJI.slice(), rnd).slice(0, pairs);
    cards = shuffle([...picks, ...picks], rnd).map(e => ({ e, up: false, done: false }));
    open = [];
    moves = 0;
    found = 0;
    seconds = 0;
    lock = false;
    render();
  }

  function flip(i) {
    const c = cards[i];
    if (lock || c.up || c.done) return;
    startTimer();
    c.up = true;
    open.push(i);
    Sound.click();
    if (open.length === 2) {
      moves++;
      const [a, b] = open.map(k => cards[k]);
      if (a.e === b.e) {
        a.done = b.done = true;
        found++;
        open = [];
        Sound.pop();
        if (found === SIZES[size].pairs) finish();
      } else {
        lock = true;
        setTimeout(() => {
          a.up = b.up = false;
          open = [];
          lock = false;
          render();
        }, 800);
      }
    }
    render();
  }

  function finish() {
    stopTimer();
    const key = 'memory:best:' + size;
    const best = Store.get(key, null);
    const record = !best || moves < best.moves || (moves === best.moves && seconds < best.time);
    if (record) Store.set(key, { moves, time: seconds });
    Stats.win('memory', size === 'big' ? 25 : 10);
    if (size === 'big') Achievements.unlock('memory_big');
    const dailyNew = daily && Daily.complete('memory');
    setTimeout(() => {
      Sound.win();
      UI.modal({
        title: '🎉 ' + t('mem.done'),
        text: t('mem.result', { m: moves, t: fmtTime(seconds) }) + (record ? ' ' + t('ui.newRecord') : '') + (dailyNew ? ' ' + t('ui.dailyDone') : ''),
        share: t('mem.share', { m: moves, t: fmtTime(seconds), s: SIZES[size].label }),
        buttons: [{ label: t('ui.again'), primary: true, onClick: () => reset(Store.get('memory:size', 'small')) }]
      });
    }, 400);
  }

  function stats() {
    const best = Store.get('memory:best:' + size, null);
    UI.stats([
      [t('mem.tries'), moves],
      [t('mem.pairs'), `${found}/${SIZES[size].pairs}`],
      [t('ui.time'), fmtTime(seconds)],
      [t('ui.record'), best ? best.moves : '—']
    ]);
  }

  function render() {
    if (!stage) return;
    stats();
    UI.controls([
      ...Object.entries(SIZES).map(([k, v]) => ({ label: v.label, active: !daily && k === size, onClick: () => reset(k) })),
      { label: t('ui.daily') + (Daily.done('memory') ? ' ✓' : ''), active: daily, onClick: () => reset(size, true) },
      { label: t('ui.restart'), onClick: () => reset(size, daily) }
    ]);
    const grid = h('div', { class: 'memory-board', style: `--cols:${SIZES[size].cols}` });
    cards.forEach((c, i) => grid.append(h('button', {
      class: 'mem-card' + (c.up || c.done ? ' up' : '') + (c.done ? ' done' : ''),
      'aria-label': c.up || c.done ? c.e : '?',
      onclick: () => flip(i)
    }, h('span', { class: 'mem-front' }, '?'), h('span', { class: 'mem-back' }, c.e))));
    stage.replaceChildren(grid);
  }

  I18n.add({
    uz: { 'mem.title': 'Xotira', 'mem.desc': 'Kartalarni ochib, bir xil juftlarni toping',
          'mem.help': 'Ikki kartani oching. Bir xil bo‘lsa ochiq qoladi. Kunlik topshiriq hamma uchun bir xil.',
          'mem.done': 'Barcha juftlar topildi!', 'mem.result': '{m} ta urinish, {t} vaqt.', 'mem.tries': 'Urinish', 'mem.pairs': 'Juftlar',
          'mem.share': 'Xotira o‘yinida ({s}) {m} urinishda, {t} da yutdim!', 'mem.best': '{n} urinish' },
    ru: { 'mem.title': 'Память', 'mem.desc': 'Открывайте карты и находите пары',
          'mem.help': 'Откройте две карты. Одинаковые остаются открытыми. Ежедневное задание одинаково для всех.',
          'mem.done': 'Все пары найдены!', 'mem.result': '{m} попыток, время {t}.', 'mem.tries': 'Попытки', 'mem.pairs': 'Пары',
          'mem.share': 'Прошёл «Память» ({s}) за {m} попыток и {t}!', 'mem.best': '{n} попыток' },
    en: { 'mem.title': 'Memory', 'mem.desc': 'Flip cards and find matching pairs',
          'mem.help': 'Flip two cards. Matching pairs stay open. The daily challenge is the same for everyone.',
          'mem.done': 'All pairs found!', 'mem.result': '{m} tries, time {t}.', 'mem.tries': 'Tries', 'mem.pairs': 'Pairs',
          'mem.share': 'I cleared Memory ({s}) in {m} tries and {t}!', 'mem.best': '{n} tries' }
  });

  App.register({
    id: 'memory',
    title: () => t('mem.title'),
    icon: '🃏',
    color: '#22c55e',
    daily: true,
    desc: () => t('mem.desc'),
    best: () => { const b = Store.get('memory:best:small', null); return b ? t('mem.best', { n: b.moves }) : null; },
    mount(el) {
      stage = el;
      UI.help(t('mem.help'));
      reset(Store.get('memory:size', 'small'));
    },
    unmount() { stopTimer(); stage = null; }
  });
})();
