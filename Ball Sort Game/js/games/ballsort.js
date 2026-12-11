'use strict';

/* Ball Sort: har bir naychada faqat bitta rang qolsin */
(() => {
  const PALETTE = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#ec4899', '#f97316',
                   '#a855f7', '#06b6d4', '#84cc16', '#f5f5f4', '#92400e', '#1e3a8a'];
  const CAP = 4;
  const MAX_LEVEL_COLORS = PALETTE.length;

  let stage, tubes, selected, history, moves, level, extraUsed, won;

  const top = t => t[t.length - 1];
  const colorsFor = lvl => Math.min(3 + lvl, MAX_LEVEL_COLORS); // 1-daraja: 4 rang

  function isSolved() {
    return tubes.every(t => t.length === 0 || (t.length === CAP && t.every(b => b === t[0])));
  }

  function newLevel() {
    const n = colorsFor(level);
    const balls = [];
    for (let c = 0; c < n; c++) for (let i = 0; i < CAP; i++) balls.push(c);
    do {
      shuffle(balls);
      tubes = [];
      for (let c = 0; c < n; c++) tubes.push(balls.slice(c * CAP, (c + 1) * CAP));
      tubes.push([], []);
    } while (isSolved() || tubes.some(t => t.length === CAP && t.every(b => b === t[0])));
    selected = null;
    history = [];
    moves = 0;
    extraUsed = false;
    won = false;
    render();
  }

  function canMove(from, to) {
    if (from === to) return false;
    const a = tubes[from], b = tubes[to];
    if (!a.length || b.length >= CAP) return false;
    return !b.length || top(b) === top(a);
  }

  /* Bir xil rangdagi ustki sharlarni sig‘gancha ko‘chiradi */
  function doMove(from, to) {
    const a = tubes[from], b = tubes[to];
    const color = top(a);
    let count = 0;
    while (a.length && top(a) === color && b.length < CAP) {
      b.push(a.pop());
      count++;
    }
    history.push({ from, to, count });
    moves++;
  }

  function undo() {
    const last = history.pop();
    if (!last) return Sound.error();
    for (let i = 0; i < last.count; i++) tubes[last.from].push(tubes[last.to].pop());
    moves++; // ortga qaytish ham yurish hisoblanadi
    selected = null;
    render();
  }

  function addTube() {
    if (extraUsed) return Sound.error();
    extraUsed = true;
    tubes.push([]);
    render();
  }

  function clickTube(i) {
    if (won) return;
    if (selected === null) {
      if (!tubes[i].length) return Sound.error();
      selected = i;
      Sound.click();
    } else if (selected === i) {
      selected = null;
    } else if (canMove(selected, i)) {
      doMove(selected, i);
      selected = null;
      Sound.move();
      if (isSolved()) return finish();
    } else if (tubes[i].length) {
      selected = i; // boshqa naychani tanlash
      Sound.click();
    } else {
      Sound.error();
      selected = null;
    }
    render();
  }

  function finish() {
    won = true;
    render();
    const key = 'ballsort:best:' + level;
    const prevBest = Store.get(key, null);
    const record = prevBest === null || moves < prevBest;
    if (record) Store.set(key, moves);
    Store.set('ballsort:level', Math.max(Store.get('ballsort:level', 1), level + 1));
    setTimeout(() => {
      Sound.win();
      UI.modal({
        title: '🎉 G‘alaba!',
        text: `${level}-daraja ${moves} ta yurishda yechildi.` + (record ? ' Yangi rekord!' : ''),
        buttons: [
          { label: '➡ Keyingi daraja', primary: true, onClick: () => { level++; newLevel(); } },
          { label: '🔄 Yana o‘ynash', onClick: newLevel }
        ]
      });
    }, 350);
  }

  function render() {
    const best = Store.get('ballsort:best:' + level, null);
    UI.stats([
      ['Daraja', level],
      ['Ranglar', colorsFor(level)],
      ['Yurishlar', moves],
      ['Rekord', best === null ? '—' : best]
    ]);
    UI.controls([
      { label: '↶ Ortga', onClick: undo, disabled: !history.length || won },
      { label: '➕ Naycha', onClick: addTube, disabled: extraUsed || won },
      { label: '🔄 Qayta', onClick: newLevel },
      { label: '⏮ Oldingi', onClick: () => { level--; newLevel(); }, disabled: level <= 1 },
      { label: '⏭ Keyingi', onClick: () => { level++; newLevel(); }, disabled: level >= Store.get('ballsort:level', 1) }
    ]);

    stage.replaceChildren(...tubes.map((t, i) => {
      const done = t.length === CAP && t.every(b => b === t[0]);
      const tube = h('button', {
        class: 'tube' + (i === selected ? ' selected' : '') + (done ? ' done' : ''),
        'aria-label': `Naycha ${i + 1}`,
        onclick: () => clickTube(i)
      });
      t.forEach((c, j) => {
        const lifted = i === selected && j === t.length - 1;
        tube.append(h('span', { class: 'ball' + (lifted ? ' lift' : ''), style: `--c:${PALETTE[c]}` }));
      });
      return tube;
    }));
  }

  App.register({
    id: 'ballsort',
    title: 'Ball Sort',
    icon: '🧪',
    color: '#a855f7',
    desc: 'Sharchalarni rangi bo‘yicha naychalarga ajrating',
    best: () => {
      const lvl = Store.get('ballsort:level', 1);
      return lvl > 1 ? `${lvl}-daraja ochiq` : null;
    },
    mount(el) {
      stage = el;
      level = Store.get('ballsort:level', 1);
      UI.help('Naychani bosing, keyin boshqasini. Shar faqat bo‘sh naychaga yoki o‘sha rang ustiga tushadi.');
      newLevel();
    },
    unmount() { stage = null; }
  });
})();
