'use strict';

/* ================= Saqlash (localStorage) ================= */
const Store = {
  get(key, def) {
    try {
      const v = localStorage.getItem('gh:' + key);
      return v === null ? def : JSON.parse(v);
    } catch { return def; }
  },
  set(key, val) {
    try { localStorage.setItem('gh:' + key, JSON.stringify(val)); } catch { /* xotira to‘la */ }
  },
  clearAll() {
    Object.keys(localStorage).filter(k => k.startsWith('gh:')).forEach(k => localStorage.removeItem(k));
  }
};

/* ================= Tillar ================= */
const LANGS = { uz: 'O‘zbekcha', uzc: 'Ўзбекча', ru: 'Русский', en: 'English' };

/* O‘zbek lotin → kirill (alohida tarjima yozmaslik uchun) */
function toCyrillic(s) {
  const map = { a: 'а', b: 'б', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м',
    n: 'н', o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', x: 'х', y: 'й', z: 'з' };
  const pairs = [['o‘', 'ў'], ["o'", 'ў'], ['oʻ', 'ў'], ['g‘', 'ғ'], ["g'", 'ғ'], ['gʻ', 'ғ'],
    ['sh', 'ш'], ['ch', 'ч'], ['yo', 'ё'], ['yu', 'ю'], ['ya', 'я'], ['ye', 'е']];
  const isLetter = c => c && /[A-Za-z‘ʻ']/.test(c);
  let out = '';
  for (let i = 0; i < s.length;) {
    let done = false;
    for (const [lat, cyr] of pairs) {
      const chunk = s.substr(i, lat.length);
      if (chunk.toLowerCase() !== lat) continue;
      if (lat === 'yo' && /[‘'ʻ]/.test(s[i + 2] || '')) continue; // yo‘l → йўл
      out += chunk[0] !== chunk[0].toLowerCase() ? cyr.toUpperCase() : cyr;
      i += lat.length;
      done = true;
      break;
    }
    if (done) continue;
    const ch = s[i], low = ch.toLowerCase();
    if (low === 'e' && !isLetter(s[i - 1])) out += ch === low ? 'э' : 'Э';
    else if (map[low]) out += ch === low ? map[low] : map[low].toUpperCase();
    else if (ch === '’' || ch === 'ʼ') out += 'ъ';
    else out += ch;
    i++;
  }
  return out;
}

const I18n = {
  lang: Store.get('lang', 'uz'),
  dicts: { uz: {}, ru: {}, en: {} },
  add(d) { for (const l in d) Object.assign(this.dicts[l], d[l]); },
  raw(key) {
    const base = this.lang === 'uzc' ? 'uz' : this.lang;
    return this.dicts[base][key] ?? this.dicts.uz[key];
  },
  t(key, vars) {
    let s = this.raw(key);
    if (s == null) return key;
    if (Array.isArray(s)) return this.lang === 'uzc' ? s.map(toCyrillic) : s;
    if (this.lang === 'uzc') s = s.split(/(\{\w+\})/).map(p => (p.startsWith('{') ? p : toCyrillic(p))).join('');
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
    return s;
  },
  set(lang) {
    this.lang = lang;
    Store.set('lang', lang);
    document.documentElement.lang = lang === 'uzc' ? 'uz-Cyrl' : lang;
    App.refreshLang();
  }
};
const t = (k, v) => I18n.t(k, v);
const val = x => (typeof x === 'function' ? x() : x);

/* ================= Ovoz effektlari + tebranish ================= */
const Sound = {
  ctx: null,
  sfxOn: Store.get('sound', true),
  musicOn: Store.get('music', true),
  sfxVol: Store.get('sfxVol', 0.8),
  musicVol: Store.get('musicVol', 0.6),
  vibrateOn: Store.get('vibrate', true),

  ac() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
    return this.ctx;
  },

  tone(freq, dur = 0.08, type = 'sine', vol = 0.12, delay = 0) {
    if (!this.sfxOn || !this.sfxVol) return;
    const ctx = this.ac();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(vol * this.sfxVol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  },
  vibrate(pattern) {
    if (this.vibrateOn && window.AndroidApp) { AndroidApp.vibrate([].concat(pattern).reduce((a, b) => a + b, 0)); return; }
    if (this.vibrateOn && navigator.vibrate) { try { navigator.vibrate(pattern); } catch { /* ruxsat yo‘q */ } }
  },
  click() { this.tone(520, 0.05, 'triangle'); this.vibrate(8); },
  move()  { this.tone(660, 0.07); },
  pop()   { this.tone(880, 0.06, 'triangle', 0.1); this.vibrate(12); },
  coin()  { this.tone(988, 0.06, 'square', 0.05); this.tone(1319, 0.12, 'square', 0.05, 0.06); },
  error() { this.tone(150, 0.15, 'sawtooth', 0.06); this.vibrate([30, 40, 30]); },
  lose()  {
    this.tone(320, 0.18, 'square', 0.06);
    this.tone(200, 0.3, 'square', 0.06, 0.18);
    this.vibrate([80, 60, 160]);
  },
  win() {
    this.vibrate([40, 50, 40, 50, 120]);
    if (!this.sfxOn) return;
    const w = document.getElementById('win-sound');
    if (w) { w.volume = this.sfxVol; w.currentTime = 0; w.play().catch(() => this.fanfare()); }
    else this.fanfare();
  },
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.12, i * 0.12)); },

  toggle(kind) {
    if (kind === 'music') {
      this.musicOn = !this.musicOn;
      Store.set('music', this.musicOn);
      this.musicOn ? Music.resume() : Music.stop();
    } else {
      this.sfxOn = !this.sfxOn;
      Store.set('sound', this.sfxOn);
    }
    App.refreshToggles();
  },
  setVolume(kind, v) {
    if (kind === 'music') { this.musicVol = v; Store.set('musicVol', v); Music.applyVolume(); }
    else { this.sfxVol = v; Store.set('sfxVol', v); }
  }
};

/* ================= Yordamchilar ================= */
const $ = (sel, root = document) => root.querySelector(sel);

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(c));
  }
  return el;
}

function shuffle(arr, rnd = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/* Kunlik topshiriq uchun bir xil tasodifiy sonlar (hamma uchun bir xil maydon) */
function seededRandom(seedStr) {
  let h1 = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h1 = Math.imul(h1 ^ seedStr.charCodeAt(i), 3432918353);
    h1 = (h1 << 13) | (h1 >>> 19);
  }
  let a = h1 >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const Daily = {
  key() {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  },
  rng(game) { return seededRandom(this.key() + ':' + game); },
  done(game) { return Store.get('daily:' + game) === this.key(); },
  complete(game) {
    if (this.done(game)) return false;
    Store.set('daily:' + game, this.key());
    Store.set('dailyCount', Store.get('dailyCount', 0) + 1);
    Wallet.add(50);
    Achievements.unlock('daily');
    return true;
  }
};

/* ================= Tangalar, statistika, yutuqlar ================= */
const Wallet = {
  get coins() { return Store.get('coins', 0); },
  add(n, silent) {
    n = Math.floor(n);
    if (n <= 0) return;
    Store.set('coins', this.coins + n);
    Store.set('coinsTotal', Store.get('coinsTotal', 0) + n);
    App.refreshCoins();
    if (!silent) { UI.toast(`🪙 +${n}`); Sound.coin(); }
    if (Store.get('coinsTotal', 0) >= 1000) Achievements.unlock('rich');
  },
  spend(n) {
    if (this.coins < n) return false;
    Store.set('coins', this.coins - n);
    App.refreshCoins();
    return true;
  }
};

const Stats = {
  all() { return Store.get('stats', {}); },
  update(id, fn) {
    const s = this.all();
    s[id] = s[id] || { played: 0, wins: 0, time: 0 };
    fn(s[id]);
    Store.set('stats', s);
  },
  played(id) {
    this.update(id, s => { s.played++; });
    if (App.games.every(g => this.all()[g.id])) Achievements.unlock('explorer');
  },
  time(id, sec) { this.update(id, s => { s.time += sec; }); },
  /* O‘yinda g‘alaba: statistika + tanga + umumiy yutuqlar */
  win(id, coins = 0) {
    this.update(id, s => { s.wins++; });
    Achievements.unlock('first_win');
    const wins = Object.values(this.all()).reduce((a, s) => a + s.wins, 0);
    if (wins >= 50) Achievements.unlock('wins_50');
    if (coins) Wallet.add(coins);
  }
};

const ACHIEVEMENTS = [
  { id: 'first_win', icon: '🎉', reward: 20 },
  { id: 'explorer', icon: '🧭', reward: 50 },
  { id: 'daily', icon: '📅', reward: 30 },
  { id: 'wins_50', icon: '🏆', reward: 100 },
  { id: 'rich', icon: '💰', reward: 0 },
  { id: 'bs_10', icon: '🧪', reward: 50 },
  { id: 'bs_3stars', icon: '⭐', reward: 20 },
  { id: 'race_1000', icon: '🏎️', reward: 50 },
  { id: 't2048', icon: '🔢', reward: 100 },
  { id: 'ttt_draw', icon: '🤖', reward: 30 },
  { id: 'memory_big', icon: '🃏', reward: 40 },
  { id: 'snake_30', icon: '🐍', reward: 50 },
  { id: 'mines_hard', icon: '💣', reward: 80 },
  { id: 'sudoku_hard', icon: '🧩', reward: 80 },
  { id: 'checkers_win', icon: '⚫', reward: 60 },
  { id: 'words_done', icon: '🔤', reward: 30 },
  { id: 'flappy_20', icon: '🎈', reward: 40 },
  { id: 'breakout_3', icon: '🧱', reward: 50 },
  { id: 'math_30', icon: '➗', reward: 40 },
  { id: 'engine_win', icon: '🔊', reward: 40 }
];

const Achievements = {
  has(id) { return Store.get('ach', []).includes(id); },
  unlock(id) {
    if (this.has(id)) return;
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (!a) return;
    Store.set('ach', [...Store.get('ach', []), id]);
    setTimeout(() => {
      UI.toast(`${a.icon} ${t('ach.unlocked')}: ${t('ach.' + id)}`, 3200);
      Sound.fanfare();
      if (a.reward) Wallet.add(a.reward, true);
    }, 600);
  }
};

/* ================= Natijani ulashish ================= */
const Share = {
  url() {
    // Android ilovasi ichida havola sifatida ochiq saytni beramiz
    if (window.AndroidApp) return 'https://farruxjon-coder.github.io/ball-sort-game/Ball%20Sort%20Game/';
    return location.origin + location.pathname;
  },

  card(text) {
    return new Promise(resolve => {
      const c = document.createElement('canvas');
      c.width = c.height = 1080;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 1080, 1080);
      g.addColorStop(0, '#6d28d9');
      g.addColorStop(1, '#0284c7');
      x.fillStyle = g;
      x.fillRect(0, 0, 1080, 1080);
      x.fillStyle = 'rgba(255,255,255,0.14)';
      x.beginPath(); x.roundRect ? x.roundRect(90, 220, 900, 640, 60) : x.rect(90, 220, 900, 640); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = 4; x.stroke();
      x.fillStyle = '#fff';
      x.textAlign = 'center';
      x.font = 'bold 64px system-ui, sans-serif';
      x.fillText('🎮 ' + t('app.title'), 540, 150);
      const game = App.current;
      if (game) {
        x.font = '150px system-ui, sans-serif';
        x.fillText(game.icon, 540, 420);
        x.font = 'bold 72px system-ui, sans-serif';
        x.fillText(val(game.title), 540, 530);
      }
      x.font = '48px system-ui, sans-serif';
      const words = text.split(' ');
      let line = '', y = 640;
      for (const w of words) {
        if (x.measureText(line + w).width > 820) { x.fillText(line.trim(), 540, y); line = ''; y += 62; }
        line += w + ' ';
      }
      x.fillText(line.trim(), 540, y);
      x.font = '36px system-ui, sans-serif';
      x.fillStyle = 'rgba(255,255,255,0.8)';
      x.fillText(this.url().replace(/^https?:\/\//, ''), 540, 990);
      c.toBlob(b => resolve(b), 'image/png');
    });
  },

  async result(text) {
    const full = `${text} — ${t('app.title')}`;
    if (window.AndroidApp) { // Android ulashish oynasi (rasm bilan)
      const blob = await this.card(text).catch(() => null);
      const b64 = blob ? await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); }) : '';
      AndroidApp.share(full + '\n' + this.url(), b64 || '');
      return;
    }
    try {
      const blob = await this.card(text);
      const file = blob && new File([blob], 'natija.png', { type: 'image/png' });
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: full + '\n' + this.url() });
        return;
      }
      if (navigator.share) { await navigator.share({ text: full, url: this.url() }); return; }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    window.open('https://t.me/share/url?url=' + encodeURIComponent(this.url()) + '&text=' + encodeURIComponent(full), '_blank', 'noopener');
  }
};

/* ================= UI ================= */
const UI = {
  stats(items) {
    $('#game-stats').replaceChildren(...items.map(([label, value]) =>
      h('div', { class: 'stat' }, h('span', { class: 'stat-label' }, label), h('b', {}, String(value)))
    ));
  },
  controls(buttons) {
    $('#game-controls').replaceChildren(...buttons.filter(Boolean).map(b =>
      h('button', {
        class: 'btn' + (b.active ? ' active' : '') + (b.primary ? ' btn-primary' : ''),
        disabled: !!b.disabled,
        onclick: () => { Sound.click(); b.onClick(); }
      }, b.label)
    ));
  },
  help(text) { $('#game-help').textContent = text || ''; },
  /** {title, text, buttons: [{label, onClick, primary}], share: 'matn'} */
  modal({ title, text, buttons, share }) {
    $('#modal-title').textContent = title;
    $('#modal-text').textContent = text || '';
    const btns = buttons.map(b =>
      h('button', {
        class: 'btn' + (b.primary ? ' btn-primary' : ''),
        onclick: () => { UI.closeModal(); b.onClick && b.onClick(); }
      }, b.label));
    if (share) btns.push(h('button', { class: 'btn', onclick: () => Share.result(share) }, '📤 ' + t('ui.share')));
    $('#modal-buttons').replaceChildren(...btns);
    $('#modal').hidden = false;
  },
  closeModal() { $('#modal').hidden = true; },
  modalOpen() { return !$('#modal').hidden; },
  confirm(text, onYes) {
    UI.modal({ title: text, text: '', buttons: [
      { label: t('ui.yes'), primary: true, onClick: onYes },
      { label: t('ui.no') }
    ] });
  },
  toast(msg, ms = 1800) {
    const box = $('#toasts');
    const el = h('div', { class: 'toast' }, msg);
    box.append(el);
    setTimeout(() => el.classList.add('hide'), ms);
    setTimeout(() => el.remove(), ms + 400);
  },
  stars(n, max = 3) { return '★'.repeat(n) + '☆'.repeat(max - n); }
};

/* Barmoq bilan surish */
function onSwipe(el, cb, min = 30) {
  let sx = 0, sy = 0, active = false;
  const start = e => { const p = e.touches[0]; sx = p.clientX; sy = p.clientY; active = true; };
  const end = e => {
    if (!active) return;
    active = false;
    const p = e.changedTouches[0];
    const dx = p.clientX - sx, dy = p.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < min) return;
    cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  };
  el.addEventListener('touchstart', start, { passive: true });
  el.addEventListener('touchend', end, { passive: true });
  return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchend', end); };
}

const KEY_DIR = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right'
};

/* Canvas uchun yumaloq to‘rtburchak */
/* Canvas piksel zichligi: 3x ekranlarda 2x yetarli — chizish 2 baravar yengil, ko‘rinish farqsiz */
const canvasDPR = () => Math.min(2, window.devicePixelRatio || 1);

/* FPS hisoblagich (Sozlamalarda yoqiladi): ekranning haqiqiy kadr tezligini ko‘rsatadi */
const FPS = {
  on: Store.get('showFps', false),
  el: null, frames: 0, since: 0, raf: 0,
  set(v) { this.on = v; Store.set('showFps', v); v ? this.start() : this.stop(); },
  start() {
    if (!this.el) { this.el = document.createElement('div'); this.el.className = 'fps-meter'; document.body.appendChild(this.el); }
    this.el.hidden = false;
    this.frames = 0; this.since = performance.now();
    const tick = now => {
      this.frames++;
      if (now - this.since >= 500) {
        const fps = Math.round(this.frames * 1000 / (now - this.since));
        this.el.textContent = fps + ' FPS';
        this.el.classList.toggle('low', fps < 55);
        this.frames = 0; this.since = now;
      }
      this.raf = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(tick);
  },
  stop() { cancelAnimationFrame(this.raf); if (this.el) this.el.hidden = true; }
};

function roundRectPath(ctx, x, y, w, hh, r) {
  r = Math.min(r, w / 2, hh / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + hh, r);
  ctx.arcTo(x + w, y + hh, x, y + hh, r);
  ctx.arcTo(x, y + hh, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ================= Mavzu va do‘kon ================= */
const ACCENTS = [
  { id: 'violet', color: '#8b5cf6', price: 0 },
  { id: 'blue', color: '#3b82f6', price: 0 },
  { id: 'green', color: '#22c55e', price: 100 },
  { id: 'pink', color: '#ec4899', price: 150 },
  { id: 'orange', color: '#f97316', price: 200 },
  { id: 'gold', color: '#eab308', price: 300 }
];

const Theme = {
  apply() {
    const light = Store.get('theme', 'dark') === 'light';
    document.body.classList.toggle('light', light);
    const acc = ACCENTS.find(a => a.id === Store.get('accent', 'violet')) || ACCENTS[0];
    document.documentElement.style.setProperty('--accent', acc.color);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = light ? '#eef1f8' : '#0b0d14';
  },
  owned(kind, id) { return Store.get('owned:' + kind, []).includes(id); },
  buy(kind, id, price) {
    if (price && !this.owned(kind, id)) {
      if (!Wallet.spend(price)) { Sound.error(); UI.toast(t('shop.noMoney')); return false; }
      Store.set('owned:' + kind, [...Store.get('owned:' + kind, []), id]);
      Sound.coin();
    }
    return true;
  }
};

/* ================= Ilova ================= */
const App = {
  games: [],
  pages: {},
  current: null,
  page: null,
  openedAt: 0,
  wakeLock: null,
  installPrompt: null,

  register(game) { this.games.push(game); },
  registerPage(id, page) { this.pages[id] = page; },

  init() {
    Theme.apply();
    document.documentElement.lang = I18n.lang === 'uzc' ? 'uz-Cyrl' : I18n.lang;
    $('#back-btn').addEventListener('click', () => { Sound.click(); this.goBack(); });
    $('#page-back').addEventListener('click', () => { Sound.click(); this.goBack(); });
    document.querySelectorAll('[data-toggle]').forEach(b =>
      b.addEventListener('click', () => Sound.toggle(b.dataset.toggle)));
    document.querySelectorAll('[data-page]').forEach(b =>
      b.addEventListener('click', () => { Sound.click(); location.hash = b.dataset.page; }));

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (UI.modalOpen()) UI.closeModal();
        else if (this.current || this.page) this.goBack();
      }
    });

    const unlock = () => {
      Sound.ac();
      Music.resume();
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.current && this.current.pause && this.current.pause();
        if (Sound.ctx) Sound.ctx.suspend().catch(() => {});
      } else {
        if (Sound.ctx) Sound.ctx.resume().catch(() => {});
        if (this.current) this.keepAwake(true);
      }
    });

    window.addEventListener('hashchange', () => this.route());
    this.refreshToggles();
    this.refreshCoins();
    this.refreshLang(true);
    this.setupInstall();
    this.registerOffline();
    if (FPS.on) FPS.start();
    this.route();
  },

  /* Android ilovasining orqaga tugmasi: true — ilova ichida ishlandi, false — ilovadan chiqish */
  androidBack() {
    if (UI.modalOpen()) { UI.closeModal(); return true; }
    if (location.hash.length > 1) { this.goBack(); return true; }
    return false;
  },

  goBack() {
    if (location.hash.length > 1 && history.length > 1 && this.navigated) history.back();
    else { history.replaceState(null, '', location.pathname); this.showMenu(); }
  },

  route() {
    const id = location.hash.slice(1);
    const game = this.games.find(g => g.id === id);
    this.navigated = this.navigated || !!this.routedOnce;
    this.routedOnce = true;
    if (game) { if (game !== this.current) this.open(game); }
    else if (this.pages[id]) this.openPage(id);
    else this.showMenu();
  },

  refreshToggles() {
    document.querySelectorAll('[data-toggle="music"]').forEach(b => {
      b.textContent = Sound.musicOn ? '🎵' : '🔇';
      b.classList.toggle('off', !Sound.musicOn);
    });
    document.querySelectorAll('[data-toggle="sound"]').forEach(b => {
      b.textContent = Sound.sfxOn ? '🔊' : '🔈';
      b.classList.toggle('off', !Sound.sfxOn);
    });
  },

  refreshCoins() {
    document.querySelectorAll('.coin-count').forEach(el => { el.textContent = Wallet.coins; });
  },

  /* Til o‘zgarganda hamma matnlarni yangilaydi */
  refreshLang(initial) {
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      el.title = t(el.dataset.i18nTitle);
      el.setAttribute('aria-label', el.title);
    });
    document.title = t('app.title');
    if (initial) return;
    if (this.current) { const g = this.current; this.current = null; this.open(g); }
    else if (this.page) this.openPage(this.page);
    else this.showMenu();
  },

  show(id) {
    ['menu', 'game-view', 'page-view'].forEach(s => { $('#' + s).hidden = s !== id; });
    // o‘yin paytida fon animatsiyasi to‘xtaydi: shisha effektlar har kadrda qayta hisoblanmaydi
    document.body.classList.toggle('playing', id === 'game-view');
    window.scrollTo(0, 0);
  },

  leaveGame() {
    if (this.current) {
      Stats.time(this.current.id, Math.round((Date.now() - this.openedAt) / 1000));
      this.current.unmount && this.current.unmount();
      this.current = null;
    }
    this.keepAwake(false);
    UI.closeModal();
  },

  showMenu() {
    this.leaveGame();
    this.page = null;
    const stats = Stats.all();
    $('#game-list').replaceChildren(...this.games.map((g, i) => {
      const best = g.best && g.best();
      const daily = g.daily && !Daily.done(g.id);
      return h('button', {
        class: 'game-card' + (stats[g.id] ? '' : ' is-new'),
        style: `--card:${g.color};animation-delay:${i * 30}ms`,
        onclick: () => { Sound.click(); location.hash = g.id; }
      },
        daily ? h('span', { class: 'card-chip' }, '📅') : null,
        !stats[g.id] ? h('span', { class: 'card-chip new' }, t('ui.new')) : null,
        h('span', { class: 'game-icon' }, g.icon),
        h('span', { class: 'game-name' }, val(g.title)),
        h('span', { class: 'game-desc' }, val(g.desc)),
        best ? h('span', { class: 'game-best' }, '🏆 ' + best) : null
      );
    }));
    this.show('menu');
    Music.play('menu');
  },

  open(game) {
    this.leaveGame();
    this.page = null;
    this.current = game;
    this.openedAt = Date.now();
    Stats.played(game.id);
    $('#game-title').textContent = game.icon + ' ' + val(game.title);
    $('#game-stats').replaceChildren();
    $('#game-controls').replaceChildren();
    UI.help('');
    const stage = $('#game-stage');
    stage.replaceChildren();
    stage.className = 'stage fade-in stage-' + game.id;
    this.show('game-view');
    Music.play(game.id);
    this.keepAwake(true);
    game.mount(stage);
  },

  openPage(id) {
    this.leaveGame();
    this.page = id;
    const page = this.pages[id];
    $('#page-title').textContent = val(page.title);
    const body = $('#page-body');
    body.replaceChildren();
    body.className = 'page-body fade-in page-' + id;
    page.render(body);
    this.show('page-view');
    Music.play('menu');
  },

  async keepAwake(on) {
    if (window.AndroidApp) { AndroidApp.keepAwake(!!on); return; }
    try {
      if (on && 'wakeLock' in navigator && !document.hidden) {
        if (!this.wakeLock) {
          this.wakeLock = await navigator.wakeLock.request('screen');
          this.wakeLock.addEventListener('release', () => { this.wakeLock = null; });
        }
      } else if (!on && this.wakeLock) {
        await this.wakeLock.release();
        this.wakeLock = null;
      }
    } catch { /* qo‘llab-quvvatlanmaydi */ }
  },

  setupInstall() {
    const btn = $('#install-btn');
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      this.installPrompt = e;
      btn.hidden = false;
    });
    btn.addEventListener('click', async () => {
      if (!this.installPrompt) return;
      this.installPrompt.prompt();
      await this.installPrompt.userChoice.catch(() => {});
      this.installPrompt = null;
      btn.hidden = true;
    });
    window.addEventListener('appinstalled', () => { btn.hidden = true; });
  },

  registerOffline() {
    const status = $('#offline-status');
    const update = () => { status.textContent = navigator.onLine ? '' : '📴 ' + t('app.offline'); };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.AndroidApp) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }
};

/* ================= Umumiy matnlar ================= */
I18n.add({
  uz: {
    'app.title': 'O‘yinlar Markazi',
    'app.offline': 'Internet yo‘q — o‘yinlar baribir ishlaydi',
    'ui.install': 'O‘rnatish', 'ui.back': 'Orqaga', 'ui.music': 'Musiqa', 'ui.sound': 'Ovoz effektlari',
    'ui.shop': 'Do‘kon', 'ui.stats': 'Yutuqlar', 'ui.settings': 'Sozlamalar',
    'ui.share': 'Ulashish', 'ui.yes': 'Ha', 'ui.no': 'Yo‘q', 'ui.new': 'Yangi',
    'ui.restart': '🔄 Qayta', 'ui.again': '🔄 Yana o‘ynash', 'ui.newGame': '🔄 Yangi o‘yin',
    'ui.undo': '↶ Ortga', 'ui.pause': '⏸ Pauza', 'ui.resume': '▶ Davom', 'ui.paused': '⏸ Pauza',
    'ui.next': '➡ Keyingi', 'ui.daily': '📅 Kunlik', 'ui.dailyDone': 'Kunlik topshiriq bajarildi! +50 🪙',
    'ui.dailyAlready': 'Bugungi topshiriq bajarilgan. Ertaga yangisi.',
    'ui.record': 'Rekord', 'ui.time': 'Vaqt', 'ui.score': 'Hisob', 'ui.moves': 'Yurishlar', 'ui.level': 'Daraja',
    'ui.newRecord': 'Yangi rekord!', 'ui.gameOver': 'O‘yin tugadi', 'ui.win': '🎉 G‘alaba!',
    'ui.easy': 'Oson', 'ui.medium': 'O‘rta', 'ui.hard': 'Qiyin', 'ui.lives': 'Jon', 'ui.coins': 'Tangalar',
    'ui.tapToStart': 'Boshlash uchun teging',
    'ach.unlocked': 'Yutuq ochildi',
    'ach.first_win': 'Birinchi g‘alaba', 'ach.first_win.d': 'Istalgan o‘yinda yuting',
    'ach.explorer': 'Sayohatchi', 'ach.explorer.d': 'Hamma o‘yinlarni o‘ynab ko‘ring',
    'ach.daily': 'Har kuni', 'ach.daily.d': 'Kunlik topshiriqni bajaring',
    'ach.wins_50': 'Chempion', 'ach.wins_50.d': 'Jami 50 marta yuting',
    'ach.rich': 'Boy', 'ach.rich.d': 'Jami 1000 tanga yig‘ing',
    'ach.bs_10': 'Rang ustasi', 'ach.bs_10.d': 'Ball Sort: 10-darajaga yeting',
    'ach.bs_3stars': 'Mukammal', 'ach.bs_3stars.d': 'Ball Sort: 3 yulduz oling',
    'ach.race_1000': 'Poygachi', 'ach.race_1000.d': 'Poyga: 1000 ochko to‘plang',
    'ach.t2048': '2048!', 'ach.t2048.d': '2048: 2048 katagini yig‘ing',
    'ach.ttt_draw': 'Botga teng', 'ach.ttt_draw.d': 'X-O: kuchli bot bilan durang qiling',
    'ach.memory_big': 'Fil xotirasi', 'ach.memory_big.d': 'Xotira: 6×6 maydonni yeching',
    'ach.snake_30': 'Uzun ilon', 'ach.snake_30.d': 'Ilon: 30 ta olma yeng',
    'ach.mines_hard': 'Sapyor', 'ach.mines_hard.d': 'Minalar: qiyin darajani yeching',
    'ach.sudoku_hard': 'Mantiq ustasi', 'ach.sudoku_hard.d': 'Sudoku: qiyin darajani yeching',
    'ach.checkers_win': 'Grossmeyster', 'ach.checkers_win.d': 'Shashka: botni yuting',
    'ach.words_done': 'So‘zamol', 'ach.words_done.d': 'So‘z topish: hamma so‘zlarni toping',
    'ach.flappy_20': 'Uchuvchi', 'ach.flappy_20.d': 'Shar: 20 ta to‘siqdan o‘ting',
    'ach.breakout_3': 'G‘isht buzar', 'ach.breakout_3.d': 'G‘isht: 3-darajaga yeting',
    'ach.math_30': 'Kalkulyator', 'ach.math_30.d': 'Matematika: 30 ta to‘g‘ri javob',
    'ach.engine_win': 'Drag qiroli', 'ach.engine_win.d': 'Motor: botni drag-poygada yuting',
    'shop.noMoney': 'Tanga yetarli emas'
  },
  ru: {
    'app.title': 'Центр игр',
    'app.offline': 'Нет интернета — игры всё равно работают',
    'ui.install': 'Установить', 'ui.back': 'Назад', 'ui.music': 'Музыка', 'ui.sound': 'Звуки',
    'ui.shop': 'Магазин', 'ui.stats': 'Достижения', 'ui.settings': 'Настройки',
    'ui.share': 'Поделиться', 'ui.yes': 'Да', 'ui.no': 'Нет', 'ui.new': 'Новое',
    'ui.restart': '🔄 Заново', 'ui.again': '🔄 Ещё раз', 'ui.newGame': '🔄 Новая игра',
    'ui.undo': '↶ Отмена', 'ui.pause': '⏸ Пауза', 'ui.resume': '▶ Дальше', 'ui.paused': '⏸ Пауза',
    'ui.next': '➡ Дальше', 'ui.daily': '📅 Ежедневно', 'ui.dailyDone': 'Ежедневное задание выполнено! +50 🪙',
    'ui.dailyAlready': 'Сегодняшнее задание выполнено. Завтра будет новое.',
    'ui.record': 'Рекорд', 'ui.time': 'Время', 'ui.score': 'Счёт', 'ui.moves': 'Ходы', 'ui.level': 'Уровень',
    'ui.newRecord': 'Новый рекорд!', 'ui.gameOver': 'Игра окончена', 'ui.win': '🎉 Победа!',
    'ui.easy': 'Легко', 'ui.medium': 'Средне', 'ui.hard': 'Сложно', 'ui.lives': 'Жизни', 'ui.coins': 'Монеты',
    'ui.tapToStart': 'Нажмите, чтобы начать',
    'ach.unlocked': 'Достижение',
    'ach.first_win': 'Первая победа', 'ach.first_win.d': 'Победите в любой игре',
    'ach.explorer': 'Путешественник', 'ach.explorer.d': 'Сыграйте во все игры',
    'ach.daily': 'Каждый день', 'ach.daily.d': 'Выполните ежедневное задание',
    'ach.wins_50': 'Чемпион', 'ach.wins_50.d': 'Победите 50 раз',
    'ach.rich': 'Богач', 'ach.rich.d': 'Соберите 1000 монет',
    'ach.bs_10': 'Мастер цвета', 'ach.bs_10.d': 'Ball Sort: дойдите до 10 уровня',
    'ach.bs_3stars': 'Идеально', 'ach.bs_3stars.d': 'Ball Sort: получите 3 звезды',
    'ach.race_1000': 'Гонщик', 'ach.race_1000.d': 'Гонка: наберите 1000 очков',
    'ach.t2048': '2048!', 'ach.t2048.d': '2048: соберите плитку 2048',
    'ach.ttt_draw': 'На равных', 'ach.ttt_draw.d': 'Крестики-нолики: ничья с сильным ботом',
    'ach.memory_big': 'Слоновья память', 'ach.memory_big.d': 'Память: решите поле 6×6',
    'ach.snake_30': 'Длинная змея', 'ach.snake_30.d': 'Змейка: съешьте 30 яблок',
    'ach.mines_hard': 'Сапёр', 'ach.mines_hard.d': 'Сапёр: пройдите сложный уровень',
    'ach.sudoku_hard': 'Мастер логики', 'ach.sudoku_hard.d': 'Судоку: решите сложное',
    'ach.checkers_win': 'Гроссмейстер', 'ach.checkers_win.d': 'Шашки: победите бота',
    'ach.words_done': 'Знаток слов', 'ach.words_done.d': 'Поиск слов: найдите все слова',
    'ach.flappy_20': 'Пилот', 'ach.flappy_20.d': 'Шар: пролетите 20 препятствий',
    'ach.breakout_3': 'Разрушитель', 'ach.breakout_3.d': 'Кирпичи: дойдите до 3 уровня',
    'ach.math_30': 'Калькулятор', 'ach.math_30.d': 'Математика: 30 верных ответов',
    'ach.engine_win': 'Король драга', 'ach.engine_win.d': 'Мотор: обгоните бота в драг-гонке',
    'shop.noMoney': 'Недостаточно монет'
  },
  en: {
    'app.title': 'Game Hub',
    'app.offline': 'No internet — the games still work',
    'ui.install': 'Install', 'ui.back': 'Back', 'ui.music': 'Music', 'ui.sound': 'Sound effects',
    'ui.shop': 'Shop', 'ui.stats': 'Achievements', 'ui.settings': 'Settings',
    'ui.share': 'Share', 'ui.yes': 'Yes', 'ui.no': 'No', 'ui.new': 'New',
    'ui.restart': '🔄 Restart', 'ui.again': '🔄 Play again', 'ui.newGame': '🔄 New game',
    'ui.undo': '↶ Undo', 'ui.pause': '⏸ Pause', 'ui.resume': '▶ Resume', 'ui.paused': '⏸ Paused',
    'ui.next': '➡ Next', 'ui.daily': '📅 Daily', 'ui.dailyDone': 'Daily challenge complete! +50 🪙',
    'ui.dailyAlready': 'Today\'s challenge is done. A new one comes tomorrow.',
    'ui.record': 'Best', 'ui.time': 'Time', 'ui.score': 'Score', 'ui.moves': 'Moves', 'ui.level': 'Level',
    'ui.newRecord': 'New record!', 'ui.gameOver': 'Game over', 'ui.win': '🎉 You win!',
    'ui.easy': 'Easy', 'ui.medium': 'Medium', 'ui.hard': 'Hard', 'ui.lives': 'Lives', 'ui.coins': 'Coins',
    'ui.tapToStart': 'Tap to start',
    'ach.unlocked': 'Achievement',
    'ach.first_win': 'First win', 'ach.first_win.d': 'Win any game',
    'ach.explorer': 'Explorer', 'ach.explorer.d': 'Play every game',
    'ach.daily': 'Every day', 'ach.daily.d': 'Finish a daily challenge',
    'ach.wins_50': 'Champion', 'ach.wins_50.d': 'Win 50 times in total',
    'ach.rich': 'Rich', 'ach.rich.d': 'Earn 1000 coins in total',
    'ach.bs_10': 'Color master', 'ach.bs_10.d': 'Ball Sort: reach level 10',
    'ach.bs_3stars': 'Perfect', 'ach.bs_3stars.d': 'Ball Sort: earn 3 stars',
    'ach.race_1000': 'Racer', 'ach.race_1000.d': 'Racing: score 1000 points',
    'ach.t2048': '2048!', 'ach.t2048.d': '2048: make the 2048 tile',
    'ach.ttt_draw': 'Even match', 'ach.ttt_draw.d': 'Tic-tac-toe: draw with the strong bot',
    'ach.memory_big': 'Elephant memory', 'ach.memory_big.d': 'Memory: clear the 6×6 board',
    'ach.snake_30': 'Long snake', 'ach.snake_30.d': 'Snake: eat 30 apples',
    'ach.mines_hard': 'Sapper', 'ach.mines_hard.d': 'Minesweeper: clear hard mode',
    'ach.sudoku_hard': 'Logic master', 'ach.sudoku_hard.d': 'Sudoku: solve a hard puzzle',
    'ach.checkers_win': 'Grandmaster', 'ach.checkers_win.d': 'Checkers: beat the bot',
    'ach.words_done': 'Wordsmith', 'ach.words_done.d': 'Word search: find every word',
    'ach.flappy_20': 'Pilot', 'ach.flappy_20.d': 'Balloon: pass 20 gates',
    'ach.breakout_3': 'Wrecker', 'ach.breakout_3.d': 'Bricks: reach level 3',
    'ach.math_30': 'Calculator', 'ach.math_30.d': 'Math: 30 correct answers',
    'ach.engine_win': 'Drag king', 'ach.engine_win.d': 'Engine: beat the bot in a drag race',
    'shop.noMoney': 'Not enough coins'
  }
});
