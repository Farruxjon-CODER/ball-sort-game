'use strict';

/* Ball Sort: har bir naychada faqat bitta rang qolsin */
(() => {
  const PALETTE = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#ec4899', '#f97316',
                   '#a855f7', '#06b6d4', '#84cc16', '#f5f5f4', '#92400e', '#1e3a8a'];
  const CAP = 4;
  const FREE_HINTS = 3;
  const HINT_PRICE = 10;

  let stage, tubes, selected, history, moves, level, extraUsed, won, par, hintsLeft, animating;

  const top = tb => tb[tb.length - 1];
  const colorsFor = lvl => Math.min(3 + lvl, PALETTE.length); // 1-daraja: 4 rang
  const uniformFull = tb => tb.length === CAP && tb.every(b => b === tb[0]);
  const solvedState = ts => ts.every(tb => tb.length === 0 || uniformFull(tb));

  function canMoveIn(ts, from, to) {
    if (from === to) return false;
    const a = ts[from], b = ts[to];
    if (!a.length || b.length >= CAP) return false;
    return !b.length || top(b) === top(a);
  }

  /* Nechta shar ko‘chadi (ustki bir xil rangdagilar, sig‘gancha) */
  function moveCount(ts, from, to) {
    const a = ts[from], b = ts[to], c = top(a);
    let n = 0;
    while (n < a.length && a[a.length - 1 - n] === c && b.length + n < CAP) n++;
    return n;
  }

  function applyMove(ts, from, to) {
    const n = moveCount(ts, from, to);
    for (let i = 0; i < n; i++) ts[to].push(ts[from].pop());
    return n;
  }

  /* Yechuvchi: chuqurlik bo‘yicha qidiruv, takror holatlarni tashlab o‘tadi */
  function solve(start, budget = 60000) {
    const seen = new Set();
    const path = [];
    let nodes = 0;
    const key = ts => ts.map(tb => tb.join('')).sort().join('|');
    function dfs(ts) {
      if (solvedState(ts)) return true;
      if (++nodes > budget) return false;
      const k = key(ts);
      if (seen.has(k)) return false;
      seen.add(k);
      const options = [];
      for (let f = 0; f < ts.length; f++) {
        const a = ts[f];
        if (!a.length || uniformFull(a)) continue;
        const aUniform = a.every(b => b === a[0]);
        let emptyTried = false;
        for (let d = 0; d < ts.length; d++) {
          if (!canMoveIn(ts, f, d)) continue;
          const empty = !ts[d].length;
          if (empty && (aUniform || emptyTried)) continue; // foydasiz yurishlar
          if (empty) emptyTried = true;
          const n = moveCount(ts, f, d);
          let score = empty ? 0 : 10 + n;
          if (!empty && ts[d].every(b => b === ts[d][0])) score += 5;
          if (n === a.length - a.findIndex((b, i) => a.slice(i).every(x => x === b))) score += 3; // ostidagi rang ochiladi
          options.push([score, f, d]);
        }
      }
      options.sort((x, y) => y[0] - x[0]);
      for (const [, f, d] of options) {
        const next = ts.map(tb => tb.slice());
        applyMove(next, f, d);
        path.push([f, d]);
        if (dfs(next)) return true;
        path.pop();
      }
      return false;
    }
    return dfs(start.map(tb => tb.slice())) ? path : null;
  }

  function newLevel() {
    const n = colorsFor(level);
    const balls = [];
    for (let c = 0; c < n; c++) for (let i = 0; i < CAP; i++) balls.push(c);
    let solution;
    do {
      shuffle(balls);
      tubes = [];
      for (let c = 0; c < n; c++) tubes.push(balls.slice(c * CAP, (c + 1) * CAP));
      tubes.push([], []);
      solution = tubes.some(uniformFull) ? null : solve(tubes, 30000);
    } while (!solution); // faqat yechimi bor darajalar
    par = Math.max(n * 2, Math.round(solution.length * 0.9));
    selected = null;
    history = [];
    moves = 0;
    extraUsed = false;
    won = false;
    hintsLeft = FREE_HINTS;
    render();
  }

  function undo() {
    const last = history.pop();
    if (!last) return Sound.error();
    for (let i = 0; i < last.count; i++) tubes[last.from].push(tubes[last.to].pop());
    moves++;
    selected = null;
    render();
  }

  function addTube() {
    if (extraUsed) return Sound.error();
    extraUsed = true;
    tubes.push([]);
    render();
  }

  function hint() {
    if (won) return;
    if (hintsLeft <= 0 && !Wallet.spend(HINT_PRICE)) { Sound.error(); return UI.toast(t('shop.noMoney')); }
    const sol = solve(tubes, 80000);
    if (!sol || !sol.length) { Sound.error(); return UI.toast(t('bs.noHint')); }
    if (hintsLeft > 0) hintsLeft--;
    const [f, d] = sol[0];
    selected = null;
    render();
    const els = stage.querySelectorAll('.tube');
    els[f].classList.add('hint-from');
    els[d].classList.add('hint-to');
    Sound.tone(740, 0.1, 'sine', 0.1);
  }

  /* Sharlar naychadan naychaga yoy bo‘ylab uchib o‘tadi */
  function flyBalls(from, to, count, srcRects) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tubesEl = stage.querySelectorAll('.tube');
    const dst = [...tubesEl[to].querySelectorAll('.ball')].slice(-count);
    const fromTop = tubesEl[from].getBoundingClientRect().top;
    const toTop = tubesEl[to].getBoundingClientRect().top;
    const liftY = Math.min(fromTop, toTop) - 40;
    animating = true;
    dst.forEach((ball, i) => {
      const s = srcRects[srcRects.length - 1 - i]; // eng ustki shar birinchi uchadi
      const e = ball.getBoundingClientRect();
      ball.style.visibility = 'hidden';
      const fly = h('span', { class: 'ball flying', style: `${ball.getAttribute('style')};left:${s.left}px;top:${s.top}px;width:${s.width}px;height:${s.height}px` });
      document.body.append(fly);
      const anim = fly.animate([
        { transform: 'translate(0,0)' },
        { transform: `translate(0,${liftY - s.top}px)`, offset: 0.3 },
        { transform: `translate(${e.left - s.left}px,${liftY - s.top}px)`, offset: 0.7 },
        { transform: `translate(${e.left - s.left}px,${e.top - s.top}px)` }
      ], { duration: 380, delay: i * 60, easing: 'ease-in-out', fill: 'forwards' });
      anim.onfinish = () => {
        fly.remove();
        ball.style.visibility = '';
        if (i === dst.length - 1) animating = false;
      };
    });
  }

  function clickTube(i) {
    if (won || animating) return;
    if (selected === null) {
      if (!tubes[i].length) return Sound.error();
      selected = i;
      Sound.click();
    } else if (selected === i) {
      selected = null;
    } else if (canMoveIn(tubes, selected, i)) {
      const from = selected;
      const count = moveCount(tubes, from, i);
      const srcRects = [...stage.querySelectorAll('.tube')[from].querySelectorAll('.ball')]
        .slice(-count).map(b => b.getBoundingClientRect());
      applyMove(tubes, from, i);
      history.push({ from, to: i, count });
      moves++;
      selected = null;
      Sound.move();
      render();
      flyBalls(from, i, count, srcRects);
      if (solvedState(tubes)) finish();
      return;
    } else if (tubes[i].length) {
      selected = i;
      Sound.click();
    } else {
      Sound.error();
      selected = null;
    }
    render();
  }

  function finish() {
    won = true;
    const stars = moves <= par ? 3 : moves <= par * 1.5 ? 2 : 1;
    const key = 'ballsort:best:' + level;
    const prevBest = Store.get(key, null);
    const record = prevBest === null || moves < prevBest;
    if (record) Store.set(key, moves);
    const starKey = 'ballsort:stars:' + level;
    Store.set(starKey, Math.max(Store.get(starKey, 0), stars));
    Store.set('ballsort:level', Math.max(Store.get('ballsort:level', 1), level + 1));
    Stats.win('ballsort', 5 + stars * 5);
    if (stars === 3) Achievements.unlock('bs_3stars');
    if (level + 1 >= 10) Achievements.unlock('bs_10');
    render();
    setTimeout(() => {
      Sound.win();
      UI.modal({
        title: `${t('ui.win')} ${UI.stars(stars)}`,
        text: t('bs.solved', { level, moves, par }) + (record ? ' ' + t('ui.newRecord') : ''),
        share: t('bs.share', { level, stars: UI.stars(stars), moves }),
        buttons: [
          { label: t('bs.nextLevel'), primary: true, onClick: () => { level++; newLevel(); } },
          { label: t('ui.again'), onClick: newLevel }
        ]
      });
    }, 500);
  }

  function render() {
    const best = Store.get('ballsort:best:' + level, null);
    const stars = Store.get('ballsort:stars:' + level, 0);
    UI.stats([
      [t('ui.level'), level],
      [t('ui.moves'), `${moves} / ${par}`],
      [t('ui.record'), best === null ? '—' : best],
      ['★', stars ? UI.stars(stars) : '—']
    ]);
    UI.controls([
      { label: t('ui.undo'), onClick: undo, disabled: !history.length || won },
      { label: hintsLeft > 0 ? `💡 ${t('bs.hint')} (${hintsLeft})` : `💡 ${t('bs.hint')} 🪙${HINT_PRICE}`, onClick: hint, disabled: won },
      { label: '➕ ' + t('bs.tube'), onClick: addTube, disabled: extraUsed || won },
      { label: t('ui.restart'), onClick: newLevel },
      { label: '⏮', onClick: () => { level--; newLevel(); }, disabled: level <= 1 },
      { label: '⏭', onClick: () => { level++; newLevel(); }, disabled: level >= Store.get('ballsort:level', 1) }
    ]);

    stage.replaceChildren(...tubes.map((tb, i) => {
      const tube = h('button', {
        class: 'tube' + (i === selected ? ' selected' : '') + (uniformFull(tb) ? ' done' : ''),
        'aria-label': t('bs.tubeN', { n: i + 1 }),
        onclick: () => clickTube(i)
      });
      tb.forEach((c, j) => {
        const lifted = i === selected && j === tb.length - 1;
        tube.append(h('span', { class: 'ball' + (lifted ? ' lift' : ''), style: `--c:${PALETTE[c]}` }));
      });
      return tube;
    }));
  }

  I18n.add({
    uz: {
      'bs.title': 'Ball Sort', 'bs.desc': 'Sharchalarni rangi bo‘yicha naychalarga ajrating',
      'bs.help': 'Naychani bosing, keyin boshqasini. Shar faqat bo‘sh naychaga yoki o‘sha rang ustiga tushadi. Yulduzlar yurishlar soniga qarab beriladi.',
      'bs.hint': 'Maslahat', 'bs.tube': 'Naycha', 'bs.tubeN': 'Naycha {n}', 'bs.nextLevel': '➡ Keyingi daraja',
      'bs.noHint': 'Bu holatdan yechim topilmadi — ortga qayting',
      'bs.solved': '{level}-daraja {moves} ta yurishda yechildi (maqsad: {par}).',
      'bs.share': 'Ball Sort {level}-darajani {moves} yurishda yechdim {stars}', 'bs.open': '{n}-daraja ochiq'
    },
    ru: {
      'bs.title': 'Сортировка шаров', 'bs.desc': 'Разложите шарики по колбам по цветам',
      'bs.help': 'Нажмите колбу, затем другую. Шар кладётся только в пустую колбу или на тот же цвет. Звёзды зависят от числа ходов.',
      'bs.hint': 'Подсказка', 'bs.tube': 'Колба', 'bs.tubeN': 'Колба {n}', 'bs.nextLevel': '➡ Следующий уровень',
      'bs.noHint': 'Из этой позиции решения нет — отмените ходы',
      'bs.solved': 'Уровень {level} пройден за {moves} ходов (цель: {par}).',
      'bs.share': 'Прошёл уровень {level} в Ball Sort за {moves} ходов {stars}', 'bs.open': 'открыт {n} уровень'
    },
    en: {
      'bs.title': 'Ball Sort', 'bs.desc': 'Sort the balls into tubes by color',
      'bs.help': 'Tap a tube, then another. A ball can only go into an empty tube or onto the same color. Stars depend on your move count.',
      'bs.hint': 'Hint', 'bs.tube': 'Tube', 'bs.tubeN': 'Tube {n}', 'bs.nextLevel': '➡ Next level',
      'bs.noHint': 'No solution from here — undo some moves',
      'bs.solved': 'Level {level} solved in {moves} moves (target: {par}).',
      'bs.share': 'I solved Ball Sort level {level} in {moves} moves {stars}', 'bs.open': 'level {n} unlocked'
    }
  });

  App.register({
    id: 'ballsort',
    title: () => t('bs.title'),
    icon: '🧪',
    color: '#a855f7',
    desc: () => t('bs.desc'),
    best: () => {
      const lvl = Store.get('ballsort:level', 1);
      return lvl > 1 ? t('bs.open', { n: lvl }) : null;
    },
    mount(el) {
      stage = el;
      animating = false;
      level = Store.get('ballsort:level', 1);
      UI.help(t('bs.help'));
      newLevel();
    },
    unmount() {
      document.querySelectorAll('.ball.flying').forEach(b => b.remove());
      stage = null;
    }
  });
})();
