'use strict';

/* X-O (Tic-Tac-Toe): kompyuterga qarshi yoki ikki kishilik */
(() => {
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const MODES = ['easy', 'hard', 'pvp'];

  let stage, board, turn, mode, score, winLine, finished, starter, aiTimer;

  function winner(b) {
    for (const l of LINES) {
      const [a, c, d] = l;
      if (b[a] && b[a] === b[c] && b[a] === b[d]) return { who: b[a], line: l };
    }
    return b.every(Boolean) ? { who: 'draw', line: [] } : null;
  }

  /* Minimax: O — bot, X — odam */
  function minimax(b, player, depth) {
    const w = winner(b);
    if (w) return { score: w.who === 'O' ? 10 - depth : w.who === 'X' ? depth - 10 : 0 };
    let best = { score: player === 'O' ? -Infinity : Infinity, idx: -1 };
    for (let i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = player;
      const r = minimax(b, player === 'O' ? 'X' : 'O', depth + 1);
      b[i] = null;
      if (player === 'O' ? r.score > best.score : r.score < best.score) best = { score: r.score, idx: i };
    }
    return best;
  }

  function aiMove() {
    const free = board.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
    const idx = mode === 'easy' && Math.random() < 0.55
      ? free[Math.floor(Math.random() * free.length)]
      : minimax(board.slice(), 'O', 0).idx;
    play(idx);
  }

  function play(i) {
    if (finished || board[i]) return;
    board[i] = turn;
    Sound.tone(turn === 'X' ? 600 : 420, 0.07, 'triangle');
    const w = winner(board);
    if (w) return end(w);
    turn = turn === 'X' ? 'O' : 'X';
    render();
    if (mode !== 'pvp' && turn === 'O') aiTimer = setTimeout(aiMove, 380);
  }

  function end(w) {
    finished = true;
    winLine = w.line;
    score[w.who]++;
    render();
    let title;
    if (w.who === 'draw') {
      title = '🤝 ' + t('ttt.draw');
      Sound.move();
      if (mode === 'hard') Achievements.unlock('ttt_draw');
    } else if (mode === 'pvp') {
      title = '🎉 ' + t('ttt.wins', { p: w.who });
      Sound.win();
    } else if (w.who === 'X') {
      title = '🎉 ' + t('ttt.youWin');
      Sound.win();
      Stats.win('tictactoe', mode === 'hard' ? 30 : 5);
    } else {
      title = '🤖 ' + t('ttt.botWins');
      Sound.lose();
    }
    setTimeout(() => UI.modal({
      title,
      text: t('ttt.score', { x: score.X, o: score.O, d: score.draw }),
      buttons: [{ label: t('ttt.nextRound'), primary: true, onClick: newRound }]
    }), 500);
  }

  function newRound() {
    clearTimeout(aiTimer);
    board = Array(9).fill(null);
    winLine = [];
    finished = false;
    starter = starter === 'X' ? 'O' : 'X'; // navbat bilan boshlanadi
    turn = starter;
    render();
    if (mode !== 'pvp' && turn === 'O') aiTimer = setTimeout(aiMove, 450);
  }

  function setMode(m) {
    mode = m;
    Store.set('ttt:mode', m);
    score = { X: 0, O: 0, draw: 0 };
    starter = 'O';
    newRound();
  }

  function render() {
    const status = finished ? t('ttt.finished')
      : mode === 'pvp' ? t('ttt.turnOf', { p: turn })
      : turn === 'X' ? t('ttt.yourTurn') : t('ttt.thinking');
    UI.stats([['X', score.X], ['O', score.O], [t('ttt.draw'), score.draw], ['', status]]);
    UI.controls([
      ...MODES.map(k => ({ label: t('ttt.mode.' + k), active: k === mode, onClick: () => setMode(k) })),
      { label: t('ttt.round'), onClick: newRound }
    ]);
    const grid = h('div', { class: 'ttt-board' });
    board.forEach((v, i) => grid.append(h('button', {
      class: 'ttt-cell' + (v ? ' ' + v.toLowerCase() : '') + (winLine.includes(i) ? ' win' : ''),
      'aria-label': String(i + 1),
      onclick: () => { if (mode === 'pvp' || turn === 'X') play(i); }
    }, v || '')));
    stage.replaceChildren(grid);
  }

  I18n.add({
    uz: { 'ttt.title': 'X-O', 'ttt.desc': 'Klassik X-O: botga qarshi yoki do‘stingiz bilan',
          'ttt.help': 'Bir qatorga, ustunga yoki diagonalga 3 ta belgini birinchi bo‘lib qo‘ying.',
          'ttt.mode.easy': 'Oson bot', 'ttt.mode.hard': 'Kuchli bot', 'ttt.mode.pvp': '2 o‘yinchi', 'ttt.round': '🔄 Raund',
          'ttt.draw': 'Durang', 'ttt.wins': '{p} yutdi!', 'ttt.youWin': 'Siz yutdingiz!', 'ttt.botWins': 'Bot yutdi',
          'ttt.score': 'Hisob — X: {x} · O: {o} · Durang: {d}', 'ttt.nextRound': '▶ Keyingi raund',
          'ttt.finished': 'Tugadi', 'ttt.turnOf': '{p} navbati', 'ttt.yourTurn': 'Sizning navbat', 'ttt.thinking': 'Bot o‘ylayapti…' },
    ru: { 'ttt.title': 'Крестики-нолики', 'ttt.desc': 'Классика: против бота или вдвоём',
          'ttt.help': 'Первым поставьте 3 знака в ряд, столбец или по диагонали.',
          'ttt.mode.easy': 'Лёгкий бот', 'ttt.mode.hard': 'Сильный бот', 'ttt.mode.pvp': '2 игрока', 'ttt.round': '🔄 Раунд',
          'ttt.draw': 'Ничья', 'ttt.wins': '{p} победил!', 'ttt.youWin': 'Вы победили!', 'ttt.botWins': 'Бот победил',
          'ttt.score': 'Счёт — X: {x} · O: {o} · Ничьи: {d}', 'ttt.nextRound': '▶ Следующий раунд',
          'ttt.finished': 'Конец', 'ttt.turnOf': 'Ход {p}', 'ttt.yourTurn': 'Ваш ход', 'ttt.thinking': 'Бот думает…' },
    en: { 'ttt.title': 'Tic-Tac-Toe', 'ttt.desc': 'The classic: vs a bot or a friend',
          'ttt.help': 'Be the first to get 3 in a row, column or diagonal.',
          'ttt.mode.easy': 'Easy bot', 'ttt.mode.hard': 'Strong bot', 'ttt.mode.pvp': '2 players', 'ttt.round': '🔄 Round',
          'ttt.draw': 'Draw', 'ttt.wins': '{p} wins!', 'ttt.youWin': 'You win!', 'ttt.botWins': 'Bot wins',
          'ttt.score': 'Score — X: {x} · O: {o} · Draws: {d}', 'ttt.nextRound': '▶ Next round',
          'ttt.finished': 'Finished', 'ttt.turnOf': '{p} to move', 'ttt.yourTurn': 'Your turn', 'ttt.thinking': 'Bot is thinking…' }
  });

  App.register({
    id: 'tictactoe',
    title: () => t('ttt.title'),
    icon: '❌',
    color: '#f43f5e',
    desc: () => t('ttt.desc'),
    best: null,
    mount(el) {
      stage = el;
      UI.help(t('ttt.help'));
      setMode(Store.get('ttt:mode', 'hard'));
    },
    unmount() { clearTimeout(aiTimer); stage = null; }
  });
})();
