'use strict';

/* ---------- Saqlash (localStorage) ---------- */
const Store = {
  get(key, def) {
    try {
      const v = localStorage.getItem('gh:' + key);
      return v === null ? def : JSON.parse(v);
    } catch { return def; }
  },
  set(key, val) {
    try { localStorage.setItem('gh:' + key, JSON.stringify(val)); } catch { /* xotira to‘la */ }
  }
};

/* ---------- Ovoz effektlari + tebranish (fayl kerak emas) ---------- */
const Sound = {
  ctx: null,
  sfxOn: Store.get('sound', true),
  musicOn: Store.get('music', true),

  /* Bitta umumiy AudioContext (Android brauzerlari ko‘pini yoqtirmaydi) */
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
    if (!this.sfxOn) return;
    const ctx = this.ac();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  },
  vibrate(pattern) {
    if (this.sfxOn && navigator.vibrate) { try { navigator.vibrate(pattern); } catch { /* ruxsat yo‘q */ } }
  },
  click() { this.tone(520, 0.05, 'triangle'); this.vibrate(8); },
  move()  { this.tone(660, 0.07); },
  pop()   { this.tone(880, 0.06, 'triangle', 0.1); this.vibrate(12); },
  error() { this.tone(150, 0.15, 'sawtooth', 0.06); this.vibrate([30, 40, 30]); },
  lose()  {
    this.tone(320, 0.18, 'square', 0.06);
    this.tone(200, 0.3, 'square', 0.06, 0.18);
    this.vibrate([80, 60, 160]);
  },
  win() {
    if (!this.sfxOn) return;
    this.vibrate([40, 50, 40, 50, 120]);
    const w = document.getElementById('win-sound');
    if (w) { w.currentTime = 0; w.play().catch(() => this.fanfare()); }
    else this.fanfare();
  },
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.12, i * 0.12)); },

  toggle(kind) {
    if (kind === 'music') {
      this.musicOn = !this.musicOn;
      Store.set('music', this.musicOn);
      this.musicOn ? Music.resume() : Music.stop(true);
    } else {
      this.sfxOn = !this.sfxOn;
      Store.set('sound', this.sfxOn);
    }
    App.refreshToggles();
  }
};

/* ---------- Umumiy UI yordamchilari ---------- */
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

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const UI = {
  /** items: [[label, value], ...] */
  stats(items) {
    $('#game-stats').replaceChildren(...items.map(([label, value]) =>
      h('div', { class: 'stat' }, h('span', { class: 'stat-label' }, label), h('b', {}, String(value)))
    ));
  },
  /** buttons: [{label, onClick, disabled, active}] */
  controls(buttons) {
    $('#game-controls').replaceChildren(...buttons.map(b =>
      h('button', {
        class: 'btn' + (b.active ? ' active' : ''),
        disabled: !!b.disabled,
        onclick: () => { Sound.click(); b.onClick(); }
      }, b.label)
    ));
  },
  help(text) { $('#game-help').textContent = text || ''; },
  /** {title, text, buttons: [{label, onClick, primary}]} */
  modal({ title, text, buttons }) {
    $('#modal-title').textContent = title;
    $('#modal-text').textContent = text || '';
    $('#modal-buttons').replaceChildren(...buttons.map(b =>
      h('button', {
        class: 'btn' + (b.primary ? ' btn-primary' : ''),
        onclick: () => { UI.closeModal(); b.onClick && b.onClick(); }
      }, b.label)
    ));
    $('#modal').hidden = false;
  },
  closeModal() { $('#modal').hidden = true; },
  modalOpen() { return !$('#modal').hidden; }
};

/* Barmoq bilan surish (swipe) aniqlovchi */
function onSwipe(el, cb, min = 30) {
  let sx = 0, sy = 0, active = false;
  const start = e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; active = true; };
  const end = e => {
    if (!active) return;
    active = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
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

/* ---------- Ilova: menyu va o‘yinlar orasida yurish ---------- */
const App = {
  games: [],
  current: null,
  wakeLock: null,
  installPrompt: null,

  register(game) { this.games.push(game); },

  init() {
    $('#back-btn').addEventListener('click', () => { Sound.click(); this.goBack(); });
    document.querySelectorAll('[data-toggle]').forEach(b =>
      b.addEventListener('click', () => Sound.toggle(b.dataset.toggle)));

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (UI.modalOpen()) UI.closeModal();
        else if (this.current) this.goBack();
      }
    });

    /* Brauzer ovozni faqat birinchi teginishdan keyin ruxsat beradi */
    const unlock = () => {
      Sound.ac();
      Music.resume();
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);

    /* Android: ilova fonga o‘tsa — pauza, musiqa to‘xtaydi */
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.current && this.current.pause && this.current.pause();
        if (Sound.ctx) Sound.ctx.suspend().catch(() => {});
      } else {
        if (Sound.ctx) Sound.ctx.resume().catch(() => {});
        if (this.current) this.keepAwake(true);
      }
    });

    /* Android "orqaga" tugmasi hash orqali ishlaydi */
    window.addEventListener('hashchange', () => this.route());

    this.refreshToggles();
    this.setupInstall();
    this.registerOffline();
    this.route();
  },

  goBack() {
    if (location.hash.length > 1 && history.length > 1 && this.openedFromMenu) history.back();
    else this.showMenu();
  },

  route() {
    const id = location.hash.slice(1);
    const game = this.games.find(g => g.id === id);
    if (game) { if (game !== this.current) this.open(game, false); }
    else if (this.current || $('#game-list').childElementCount === 0) this.showMenu(false);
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

  show(id) {
    ['menu', 'game-view'].forEach(s => { $('#' + s).hidden = s !== id; });
    window.scrollTo(0, 0);
  },

  showMenu(updateHash = true) {
    if (this.current) {
      this.current.unmount && this.current.unmount();
      this.current = null;
    }
    this.keepAwake(false);
    UI.closeModal();
    if (updateHash && location.hash) history.replaceState(null, '', location.pathname);
    $('#game-list').replaceChildren(...this.games.map((g, i) => {
      const best = g.best && g.best();
      return h('button', {
        class: 'game-card', style: `--accent:${g.color};animation-delay:${i * 40}ms`,
        onclick: () => { Sound.click(); this.openedFromMenu = true; this.open(g); }
      },
        h('span', { class: 'game-icon' }, g.icon),
        h('span', { class: 'game-name' }, g.title),
        h('span', { class: 'game-desc' }, g.desc),
        best ? h('span', { class: 'game-best' }, '🏆 ' + best) : null
      );
    }));
    this.show('menu');
    Music.play('menu');
  },

  open(game, updateHash = true) {
    if (this.current) this.current.unmount && this.current.unmount();
    UI.closeModal();
    this.current = game;
    if (updateHash) location.hash = game.id;
    $('#game-title').textContent = game.icon + ' ' + game.title;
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

  /* O‘yin paytida ekran o‘chmasin (Android Chrome) */
  async keepAwake(on) {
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

  /* "Ilovani o‘rnatish" tugmasi (Android Chrome) */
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

  /* Service worker: birinchi ochilgandan keyin internetsiz ishlaydi */
  registerOffline() {
    const status = $('#offline-status');
    const update = () => {
      status.textContent = navigator.onLine ? '' : '📴 Internet yo‘q — o‘yinlar baribir ishlaydi';
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }
};
