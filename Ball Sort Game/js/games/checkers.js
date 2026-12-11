'use strict';

/* Shashka (rus qoidalari): urish majburiy, ketma-ket urish, oddiy dona orqaga ham uradi,
   damka istalgan masofaga yuradi. Oqlar (pastda) — siz, qoralar — bot. */
(() => {
  const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const MODES = ['easy', 'hard', 'pvp'];
  const DEPTH = { easy: 2, hard: 5 };

  let stage, board, turn, mode, selected, moves, lastMove, finished, aiTimer, history;

  const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const side = p => Math.sign(p);           // 1 — oq, -1 — qora
  const isKing = p => Math.abs(p) === 2;
  const forward = s => (s === 1 ? -1 : 1); // oq yuqoriga yuradi
  const lastRow = s => (s === 1 ? 0 : 7);

  function initial() {
    const b = Array.from({ length: 8 }, () => Array(8).fill(0));
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 0) continue;
      if (r < 3) b[r][c] = -1;
      if (r > 4) b[r][c] = 1;
    }
    return b;
  }

  /* Bitta donadan barcha to‘liq urish zanjirlari */
  function captureChains(b, r, c, piece, captured, path, out) {
    const s = side(piece);
    let extended = false;
    for (const [dr, dc] of DIRS) {
      if (isKing(piece)) {
        let rr = r + dr, cc = c + dc;
        while (inside(rr, cc) && b[rr][cc] === 0) { rr += dr; cc += dc; }
        if (!inside(rr, cc) || side(b[rr][cc]) !== -s || captured.some(([y, x]) => y === rr && x === cc)) continue;
        const er = rr, ec = cc;
        rr += dr; cc += dc;
        while (inside(rr, cc) && b[rr][cc] === 0) {
          extended = true;
          captureChains(b, rr, cc, piece, [...captured, [er, ec]], [...path, [rr, cc]], out);
          rr += dr; cc += dc;
        }
      } else {
        const er = r + dr, ec = c + dc, lr = r + 2 * dr, lc = c + 2 * dc;
        if (!inside(lr, lc) || b[lr][lc] !== 0 || side(b[er][ec]) !== -s) continue;
        if (captured.some(([y, x]) => y === er && x === ec)) continue;
        extended = true;
        const promoted = lr === lastRow(s) ? 2 * s : piece; // damkaga aylansa, damka bo‘lib davom etadi
        captureChains(b, lr, lc, promoted, [...captured, [er, ec]], [...path, [lr, lc]], out);
      }
    }
    if (!extended && captured.length) out.push({ path, caps: captured });
  }

  function legalMoves(b, s) {
    const caps = [], quiet = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (side(p) !== s) continue;
      // urish paytida dona o‘z joyini bo‘sh deb hisoblashi kerak
      b[r][c] = 0;
      const out = [];
      captureChains(b, r, c, p, [], [[r, c]], out);
      b[r][c] = p;
      caps.push(...out);
      if (caps.length) continue;
      for (const [dr, dc] of DIRS) {
        if (isKing(p)) {
          let rr = r + dr, cc = c + dc;
          while (inside(rr, cc) && b[rr][cc] === 0) { quiet.push({ path: [[r, c], [rr, cc]], caps: [] }); rr += dr; cc += dc; }
        } else if (dr === forward(s) && inside(r + dr, c + dc) && b[r + dr][c + dc] === 0) {
          quiet.push({ path: [[r, c], [r + dr, c + dc]], caps: [] });
        }
      }
    }
    return caps.length ? caps : quiet;
  }

  function apply(b, m) {
    const n = b.map(row => row.slice());
    const [sr, sc] = m.path[0];
    let p = n[sr][sc];
    n[sr][sc] = 0;
    for (const [r] of m.path) if (r === lastRow(side(p)) && !isKing(p)) p *= 2;
    m.caps.forEach(([r, c]) => { n[r][c] = 0; });
    const [er, ec] = m.path[m.path.length - 1];
    n[er][ec] = p;
    return n;
  }

  /* Baholash: qora (bot) uchun musbat */
  function evaluate(b) {
    let s = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p) continue;
      let v = isKing(p) ? 300 : 100;
      if (!isKing(p)) v += (side(p) === -1 ? r : 7 - r) * 4; // oldinga intilish
      if (c >= 2 && c <= 5 && r >= 2 && r <= 5) v += 6;      // markaz
      s += side(p) === -1 ? v : -v;
    }
    return s;
  }

  function search(b, depth, alpha, beta, s) {
    const ms = legalMoves(b, s);
    if (!ms.length) return { score: s === -1 ? -10000 - depth : 10000 + depth };
    if (depth === 0) return { score: evaluate(b) };
    let best = null;
    for (const m of shuffle(ms.slice())) {
      const sc = search(apply(b, m), depth - 1, alpha, beta, -s).score;
      if (s === -1 ? (!best || sc > best.score) : (!best || sc < best.score)) best = { score: sc, move: m };
      if (s === -1) alpha = Math.max(alpha, sc); else beta = Math.min(beta, sc);
      if (beta <= alpha) break;
    }
    return best;
  }

  function newGame(m = mode) {
    clearTimeout(aiTimer);
    mode = m;
    Store.set('checkers:mode', mode);
    board = initial();
    turn = 1;
    selected = null;
    lastMove = null;
    finished = false;
    history = [];
    moves = legalMoves(board, turn);
    render();
  }

  function play(m) {
    history.push({ board, turn, lastMove });
    board = apply(board, m);
    lastMove = m;
    selected = null;
    m.caps.length ? (Sound.pop(), Sound.vibrate(20)) : Sound.move();
    turn = -turn;
    moves = legalMoves(board, turn);
    render();
    if (!moves.length) return end(-turn);
    if (mode !== 'pvp' && turn === -1) aiTimer = setTimeout(aiMove, 350);
  }

  function aiMove() {
    const res = search(board, DEPTH[mode], -Infinity, Infinity, -1);
    if (res && res.move) play(res.move);
  }

  function undo() {
    if (!history.length || finished) return Sound.error();
    clearTimeout(aiTimer);
    // botga qarshi o‘yinda ikkala yurishni qaytaradi
    let st = history.pop();
    if (mode !== 'pvp' && st.turn === -1 && history.length) st = history.pop();
    ({ board, turn, lastMove } = st);
    selected = null;
    moves = legalMoves(board, turn);
    render();
  }

  function end(winner) {
    finished = true;
    render();
    const youWon = mode === 'pvp' || winner === 1;
    if (mode !== 'pvp' && winner === 1) {
      Stats.win('checkers', mode === 'hard' ? 80 : 25);
      if (mode === 'hard') Achievements.unlock('checkers_win');
    }
    setTimeout(() => {
      youWon ? Sound.win() : Sound.lose();
      UI.modal({
        title: mode === 'pvp' ? t(winner === 1 ? 'chk.whiteWins' : 'chk.blackWins') : winner === 1 ? t('ui.win') : '🤖 ' + t('chk.botWins'),
        text: t('chk.noMoves'),
        share: mode !== 'pvp' && winner === 1 ? t('chk.share', { l: t('chk.mode.' + mode) }) : null,
        buttons: [{ label: t('ui.newGame'), primary: true, onClick: () => newGame() }]
      });
    }, 400);
  }

  function clickCell(r, c) {
    if (finished || (mode !== 'pvp' && turn === -1)) return;
    const mine = moves.filter(m => m.path[0][0] === r && m.path[0][1] === c);
    if (mine.length) { selected = [r, c]; Sound.click(); return render(); }
    if (selected) {
      const m = moves.find(mv => mv.path[0][0] === selected[0] && mv.path[0][1] === selected[1] &&
        mv.path[mv.path.length - 1][0] === r && mv.path[mv.path.length - 1][1] === c);
      if (m) return play(m);
    }
    if (side(board[r][c]) === turn && moves.length && moves[0].caps.length) UI.toast(t('chk.mustCapture'));
    Sound.error();
  }

  function render() {
    if (!stage) return;
    let white = 0, black = 0;
    board.forEach(row => row.forEach(p => { if (side(p) === 1) white++; else if (side(p) === -1) black++; }));
    const status = finished ? t('ttt.finished') : mode === 'pvp' ? t(turn === 1 ? 'chk.whiteTurn' : 'chk.blackTurn')
      : turn === 1 ? t('ttt.yourTurn') : t('ttt.thinking');
    UI.stats([['⚪', white], ['⚫', black], ['', status]]);
    UI.controls([
      ...MODES.map(k => ({ label: t('chk.mode.' + k), active: k === mode, onClick: () => newGame(k) })),
      { label: t('ui.undo'), onClick: undo, disabled: !history.length || finished },
      { label: t('ui.newGame'), onClick: () => newGame() }
    ]);
    const targets = new Set(), movable = new Set();
    moves.forEach(m => {
      movable.add(m.path[0].join());
      if (selected && m.path[0][0] === selected[0] && m.path[0][1] === selected[1]) targets.add(m.path[m.path.length - 1].join());
    });
    const lastSquares = new Set(lastMove ? lastMove.path.map(p => p.join()) : []);
    const grid = h('div', { class: 'checkers-board' });
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const dark = (r + c) % 2 === 1, p = board[r][c], k = r + ',' + c;
      const cell = h('button', {
        class: 'chk-cell' + (dark ? ' dark' : '') + (lastSquares.has(k) ? ' last' : '') + (targets.has(k) ? ' target' : ''),
        disabled: !dark,
        onclick: () => clickCell(r, c)
      });
      if (p) {
        cell.append(h('span', {
          class: 'chk-piece ' + (side(p) === 1 ? 'white' : 'black') + (isKing(p) ? ' king' : '') +
            (selected && selected[0] === r && selected[1] === c ? ' sel' : '') +
            (!finished && movable.has(k) && (mode === 'pvp' || turn === 1) ? ' can' : '')
        }, isKing(p) ? '♛' : ''));
      }
      grid.append(cell);
    }
    stage.replaceChildren(grid);
  }

  I18n.add({
    uz: { 'chk.title': 'Shashka', 'chk.desc': 'Rus shashkasi: botga qarshi yoki ikki kishilik',
          'chk.help': 'Donani bosing, so‘ng yashil katakni. Urish majburiy, ketma-ket urish mumkin. Oxirgi qatorga yetgan dona damka bo‘ladi.',
          'chk.mode.easy': 'Oson bot', 'chk.mode.hard': 'Kuchli bot', 'chk.mode.pvp': '2 o‘yinchi',
          'chk.whiteWins': '⚪ Oqlar yutdi!', 'chk.blackWins': '⚫ Qoralar yutdi!', 'chk.botWins': 'Bot yutdi',
          'chk.noMoves': 'Raqibning yurishi qolmadi.', 'chk.whiteTurn': 'Oqlar navbati', 'chk.blackTurn': 'Qoralar navbati',
          'chk.mustCapture': 'Urish majburiy!', 'chk.share': 'Shashkada botni yutdim ({l})!' },
    ru: { 'chk.title': 'Шашки', 'chk.desc': 'Русские шашки: против бота или вдвоём',
          'chk.help': 'Нажмите шашку, затем зелёную клетку. Бить обязательно, можно бить несколько раз. Дошедшая до края шашка становится дамкой.',
          'chk.mode.easy': 'Лёгкий бот', 'chk.mode.hard': 'Сильный бот', 'chk.mode.pvp': '2 игрока',
          'chk.whiteWins': '⚪ Белые победили!', 'chk.blackWins': '⚫ Чёрные победили!', 'chk.botWins': 'Бот победил',
          'chk.noMoves': 'У соперника нет ходов.', 'chk.whiteTurn': 'Ход белых', 'chk.blackTurn': 'Ход чёрных',
          'chk.mustCapture': 'Бить обязательно!', 'chk.share': 'Победил бота в шашки ({l})!' },
    en: { 'chk.title': 'Checkers', 'chk.desc': 'Russian checkers vs a bot or a friend',
          'chk.help': 'Tap a piece, then a green square. Capturing is mandatory and can chain. A piece reaching the far row becomes a flying king.',
          'chk.mode.easy': 'Easy bot', 'chk.mode.hard': 'Strong bot', 'chk.mode.pvp': '2 players',
          'chk.whiteWins': '⚪ White wins!', 'chk.blackWins': '⚫ Black wins!', 'chk.botWins': 'Bot wins',
          'chk.noMoves': 'The opponent has no moves left.', 'chk.whiteTurn': 'White to move', 'chk.blackTurn': 'Black to move',
          'chk.mustCapture': 'You must capture!', 'chk.share': 'I beat the bot at Checkers ({l})!' }
  });

  App.register({
    id: 'checkers',
    title: () => t('chk.title'),
    icon: '⚫',
    color: '#78716c',
    desc: () => t('chk.desc'),
    best: () => { const s = Stats.all().checkers; return s && s.wins ? '🏆 × ' + s.wins : null; },
    mount(el) {
      stage = el;
      UI.help(t('chk.help'));
      newGame(Store.get('checkers:mode', 'easy'));
    },
    unmount() { clearTimeout(aiTimer); stage = null; }
  });
})();
