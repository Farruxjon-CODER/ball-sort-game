'use strict';

/* X-O (Tic-Tac-Toe): kompyuterga qarshi yoki ikki kishilik */
(() => {
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const MODES = { easy: 'Oson bot', hard: 'Kuchli bot', pvp: '2 o‘yinchi' };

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
    let idx;
    if (mode === 'easy' && Math.random() < 0.55) idx = free[Math.floor(Math.random() * free.length)];
    else idx = minimax(board.slice(), 'O', 0).idx;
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
    if (w.who === 'draw') { title = '🤝 Durang'; Sound.move(); }
    else if (mode === 'pvp') { title = `🎉 ${w.who} yutdi!`; Sound.win(); }
    else if (w.who === 'X') { title = '🎉 Siz yutdingiz!'; Sound.win(); }
    else { title = '🤖 Bot yutdi'; Sound.lose(); }
    setTimeout(() => UI.modal({
      title,
      text: `Hisob — X: ${score.X} · O: ${score.O} · Durang: ${score.draw}`,
      buttons: [{ label: '▶ Keyingi raund', primary: true, onClick: newRound }]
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
    const status = finished ? 'Tugadi' : (mode === 'pvp' ? `${turn} navbati` : (turn === 'X' ? 'Sizning navbat' : 'Bot o‘ylayapti…'));
    UI.stats([['Rejim', MODES[mode]], ['X', score.X], ['O', score.O], ['Durang', score.draw], ['Holat', status]]);
    UI.controls([
      ...Object.entries(MODES).map(([k, label]) => ({ label, active: k === mode, onClick: () => setMode(k) })),
      { label: '🔄 Raund', onClick: newRound }
    ]);
    const grid = h('div', { class: 'ttt-board' });
    board.forEach((v, i) => grid.append(h('button', {
      class: 'ttt-cell' + (v ? ' ' + v.toLowerCase() : '') + (winLine.includes(i) ? ' win' : ''),
      'aria-label': `Katak ${i + 1}`,
      onclick: () => {
        if (mode !== 'pvp' && turn === 'O') return;
        play(i);
      }
    }, v || '')));
    stage.replaceChildren(grid);
  }

  App.register({
    id: 'tictactoe',
    title: 'X-O',
    icon: '❌',
    color: '#ef4444',
    desc: 'Klassik X-O: botga qarshi yoki do‘stingiz bilan',
    best: null,
    mount(el) {
      stage = el;
      UI.help('Bir qatorga, ustunga yoki diagonalga 3 ta belgini birinchi bo‘lib qo‘ying.');
      setMode(Store.get('ttt:mode', 'hard'));
    },
    unmount() { clearTimeout(aiTimer); stage = null; }
  });
})();
