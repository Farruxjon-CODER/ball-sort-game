'use strict';

/* Matematika poygasi: 60 soniyada iloji boricha ko‘p misol yeching */
(() => {
  const TIME = 60;
  const LEVELS = ['easy', 'medium', 'hard'];

  let stage, level, q, correct, wrong, streak, left, timer, state;

  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  /* Misol yaratish: qiyinlik va to‘g‘ri javoblar soniga qarab kattalashadi */
  function makeQuestion() {
    const grow = Math.min(correct, 30);
    const ops = level === 'easy' ? ['+', '-'] : level === 'medium' ? ['+', '-', '×'] : ['+', '-', '×', '÷'];
    const op = ops[Math.floor(Math.random() * ops.length)];
    const max = (level === 'easy' ? 10 : level === 'medium' ? 20 : 50) + grow * 2;
    let a, b, ans;
    if (op === '+') { a = rnd(1, max); b = rnd(1, max); ans = a + b; }
    else if (op === '-') { a = rnd(2, max); b = rnd(1, a); ans = a - b; }
    else if (op === '×') { a = rnd(2, level === 'hard' ? 12 + grow / 3 : 9); b = rnd(2, 9); ans = a * b; }
    else { b = rnd(2, 12); ans = rnd(2, 12); a = b * ans; }
    const opts = new Set([ans]);
    while (opts.size < 4) {
      const d = rnd(1, Math.max(3, Math.ceil(ans * 0.2)));
      const v = ans + (Math.random() < 0.5 ? -d : d);
      if (v >= 0) opts.add(v);
    }
    q = { text: `${a} ${op} ${b}`, ans, opts: shuffle([...opts]) };
  }

  function newGame(l = level) {
    clearInterval(timer);
    level = l;
    Store.set('math:level', level);
    correct = 0;
    wrong = 0;
    streak = 0;
    left = TIME;
    state = 'ready';
    makeQuestion();
    render();
  }

  function start() {
    state = 'run';
    timer = setInterval(() => {
      left--;
      if (left <= 0) finish();
      else render();
    }, 1000);
  }

  function answer(v, btn) {
    if (state === 'over') return;
    if (state === 'ready') start();
    const ok = v === q.ans;
    if (ok) {
      correct++;
      streak++;
      Sound.tone(660 + Math.min(streak, 10) * 40, 0.07, 'triangle');
      if (streak % 5 === 0) { left += 3; UI.toast(t('math.bonus')); } // ketma-ket 5 ta → +3 soniya
      if (correct >= 30) Achievements.unlock('math_30');
    } else {
      wrong++;
      streak = 0;
      Sound.error();
      btn && btn.classList.add('wrong');
    }
    makeQuestion();
    setTimeout(render, ok ? 0 : 150);
  }

  function finish() {
    clearInterval(timer);
    state = 'over';
    left = 0;
    const key = 'math:best:' + level;
    const best = Store.get(key, 0);
    const record = correct > best;
    if (record) Store.set(key, correct);
    if (correct >= 15) Stats.win('math');
    Wallet.add(correct);
    render();
    Sound.win();
    UI.modal({
      title: '⏱ ' + t('math.timeUp'),
      text: t('math.result', { c: correct, w: wrong }) + (record ? ' ' + t('ui.newRecord') : ''),
      share: t('math.share', { c: correct }),
      buttons: [{ label: t('ui.again'), primary: true, onClick: () => newGame() }]
    });
  }

  function render() {
    if (!stage) return;
    UI.stats([
      ['✅', correct], ['❌', wrong], ['🔥', streak],
      [t('ui.time'), left + 's'], [t('ui.record'), Store.get('math:best:' + level, 0)]
    ]);
    UI.controls([
      ...LEVELS.map(k => ({ label: t('ui.' + k), active: k === level, onClick: () => newGame(k) })),
      { label: t('ui.restart'), onClick: () => newGame() }
    ]);
    const bar = h('div', { class: 'math-bar' }, h('span', { style: `width:${Math.min(100, (left / TIME) * 100)}%` }));
    const card = h('div', { class: 'math-card' },
      h('div', { class: 'math-q' }, state === 'ready' ? t('math.ready') : q.text + ' = ?'));
    const opts = h('div', { class: 'math-opts' }, ...q.opts.map(v => {
      const b = h('button', { class: 'btn math-opt', onclick: () => answer(v, b) }, String(v));
      return b;
    }));
    stage.replaceChildren(h('div', { class: 'math-wrap' }, bar, card, opts));
  }

  function onKey(e) {
    if (UI.modalOpen()) return;
    const k = Number(e.key);
    if (k >= 1 && k <= 4) answer(q.opts[k - 1], stage.querySelectorAll('.math-opt')[k - 1]);
  }

  I18n.add({
    uz: { 'math.title': 'Matematika', 'math.desc': '60 soniyada eng ko‘p misolni yeching',
          'math.help': 'To‘g‘ri javobni bosing (yoki 1–4 tugmalari). Ketma-ket 5 ta to‘g‘ri javob +3 soniya beradi. Bolalar uchun "Oson" rejim.',
          'math.ready': 'Boshlash uchun javobni tanlang', 'math.bonus': '🔥 +3 soniya', 'math.timeUp': 'Vaqt tugadi!',
          'math.result': 'To‘g‘ri: {c} · Xato: {w}.', 'math.share': 'Matematika poygasida 60 soniyada {c} ta misol yechdim!', 'math.best': '{n} ta to‘g‘ri' },
    ru: { 'math.title': 'Математика', 'math.desc': 'Решите как можно больше примеров за 60 секунд',
          'math.help': 'Нажмите верный ответ (или клавиши 1–4). 5 верных подряд — +3 секунды. Режим «Легко» подходит детям.',
          'math.ready': 'Выберите ответ, чтобы начать', 'math.bonus': '🔥 +3 секунды', 'math.timeUp': 'Время вышло!',
          'math.result': 'Верно: {c} · Ошибки: {w}.', 'math.share': 'Решил {c} примеров за 60 секунд!', 'math.best': '{n} верных' },
    en: { 'math.title': 'Math Race', 'math.desc': 'Solve as many sums as you can in 60 seconds',
          'math.help': 'Tap the right answer (or keys 1–4). 5 correct in a row gives +3 seconds. "Easy" suits kids.',
          'math.ready': 'Pick an answer to start', 'math.bonus': '🔥 +3 seconds', 'math.timeUp': 'Time\'s up!',
          'math.result': 'Correct: {c} · Wrong: {w}.', 'math.share': 'I solved {c} sums in 60 seconds in Math Race!', 'math.best': '{n} correct' }
  });

  App.register({
    id: 'math',
    title: () => t('math.title'),
    icon: '➗',
    color: '#eab308',
    desc: () => t('math.desc'),
    best: () => { const b = Store.get('math:best:medium', 0) || Store.get('math:best:easy', 0); return b ? t('math.best', { n: b }) : null; },
    mount(el) {
      stage = el;
      UI.help(t('math.help'));
      document.addEventListener('keydown', onKey);
      newGame(Store.get('math:level', 'easy'));
    },
    pause() { if (state === 'run') { clearInterval(timer); state = 'ready'; render(); } },
    unmount() {
      clearInterval(timer);
      document.removeEventListener('keydown', onKey);
      stage = null;
    }
  });
})();
