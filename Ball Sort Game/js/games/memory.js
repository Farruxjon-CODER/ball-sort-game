'use strict';

/* Xotira: juft kartalarni toping */
(() => {
  const EMOJI = ['🍎', '🍋', '🍇', '🍉', '🍒', '🥝', '🍑', '🍍', '🥥', '🍓', '🥕', '🌽', '🍄', '🌶️', '🥑', '🍌', '🫐', '🍐'];
  const SIZES = { small: { cols: 4, pairs: 8, label: '4×4' }, big: { cols: 6, pairs: 18, label: '6×6' } };

  let stage, cards, open, moves, found, size, seconds, timer, lock;

  function startTimer() {
    if (timer) return;
    timer = setInterval(() => { seconds++; stats(); }, 1000);
  }
  function stopTimer() { clearInterval(timer); timer = null; }

  function reset(s = size) {
    stopTimer();
    size = s;
    Store.set('memory:size', s);
    const pairs = SIZES[s].pairs;
    const picks = shuffle(EMOJI.slice()).slice(0, pairs);
    cards = shuffle([...picks, ...picks]).map(e => ({ e, up: false, done: false }));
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
    setTimeout(() => {
      Sound.win();
      UI.modal({
        title: '🎉 Barcha juftlar topildi!',
        text: `${moves} ta urinish, ${fmtTime(seconds)} vaqt.` + (record ? ' Yangi rekord!' : ''),
        buttons: [{ label: '🔄 Yana o‘ynash', primary: true, onClick: () => reset() }]
      });
    }, 400);
  }

  function stats() {
    const best = Store.get('memory:best:' + size, null);
    UI.stats([
      ['Urinish', moves],
      ['Juftlar', `${found}/${SIZES[size].pairs}`],
      ['Vaqt', fmtTime(seconds)],
      ['Rekord', best ? `${best.moves} urinish` : '—']
    ]);
  }

  function render() {
    if (!stage) return;
    stats();
    UI.controls([
      ...Object.entries(SIZES).map(([k, v]) => ({ label: v.label, active: k === size, onClick: () => reset(k) })),
      { label: '🔄 Qayta', onClick: () => reset() }
    ]);
    const grid = h('div', { class: 'memory-board', style: `--cols:${SIZES[size].cols}` });
    cards.forEach((c, i) => grid.append(h('button', {
      class: 'mem-card' + (c.up || c.done ? ' up' : '') + (c.done ? ' done' : ''),
      'aria-label': c.up || c.done ? c.e : 'Yopiq karta',
      onclick: () => flip(i)
    }, h('span', { class: 'mem-front' }, '?'), h('span', { class: 'mem-back' }, c.e))));
    stage.replaceChildren(grid);
  }

  App.register({
    id: 'memory',
    title: 'Xotira',
    icon: '🃏',
    color: '#22c55e',
    desc: 'Kartalarni ochib, bir xil juftlarni toping',
    best: () => { const b = Store.get('memory:best:small', null); return b ? `${b.moves} urinish` : null; },
    mount(el) {
      stage = el;
      UI.help('Ikki kartani oching. Bir xil bo‘lsa ochiq qoladi.');
      reset(Store.get('memory:size', 'small'));
    },
    unmount() { stopTimer(); stage = null; }
  });
})();
