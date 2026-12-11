'use strict';

/* Sozlamalar, do‘kon va yutuqlar sahifalari */

/* Poyga uchun mashinalar (do‘konda sotiladi) */
const CARS = [
  { id: 'red', color: '#ef4444', price: 0 },
  { id: 'blue', color: '#3b82f6', price: 100 },
  { id: 'green', color: '#22c55e', price: 150 },
  { id: 'taxi', color: '#facc15', price: 250 },
  { id: 'black', color: '#1f2937', price: 350 },
  { id: 'police', color: '#f8fafc', price: 500 }
];

function section(title, ...children) {
  return h('section', { class: 'panel' }, h('h3', {}, title), ...children);
}

function choiceRow(items) {
  return h('div', { class: 'choice-row' }, ...items.map(it =>
    h('button', { class: 'btn' + (it.active ? ' active' : ''), onclick: () => { Sound.click(); it.onClick(); } }, it.label)));
}

function slider(value, onInput) {
  const out = h('span', { class: 'slider-val' }, Math.round(value * 100) + '%');
  const input = h('input', {
    type: 'range', min: 0, max: 100, value: Math.round(value * 100), class: 'slider',
    oninput: e => { const v = e.target.value / 100; out.textContent = e.target.value + '%'; onInput(v); }
  });
  return h('div', { class: 'slider-row' }, input, out);
}

App.registerPage('settings', {
  title: () => '⚙️ ' + t('ui.settings'),
  render(body) {
    const rerender = () => App.openPage('settings');
    body.append(
      section('🌐 ' + t('set.lang'), choiceRow(Object.entries(LANGS).map(([k, label]) => ({
        label, active: I18n.lang === k, onClick: () => I18n.set(k)
      })))),
      section('🎨 ' + t('set.theme'), choiceRow([
        { label: '🌙 ' + t('set.dark'), active: Store.get('theme', 'dark') === 'dark', onClick: () => { Store.set('theme', 'dark'); Theme.apply(); rerender(); } },
        { label: '☀️ ' + t('set.light'), active: Store.get('theme', 'dark') === 'light', onClick: () => { Store.set('theme', 'light'); Theme.apply(); rerender(); } }
      ]),
      h('div', { class: 'swatches' }, ...ACCENTS.map(a => {
        const owned = !a.price || Theme.owned('accent', a.id);
        return h('button', {
          class: 'swatch' + (Store.get('accent', 'violet') === a.id ? ' active' : '') + (owned ? '' : ' locked'),
          style: `--sw:${a.color}`,
          title: owned ? '' : `🪙 ${a.price}`,
          onclick: () => {
            if (!owned) { location.hash = 'shop'; return; }
            Store.set('accent', a.id); Theme.apply(); Sound.click(); rerender();
          }
        }, owned ? '' : '🔒');
      }))),
      section('🎵 ' + t('set.musicVol'), slider(Sound.musicVol, v => Sound.setVolume('music', v)),
        choiceRow([{ label: Sound.musicOn ? '🎵 ' + t('set.on') : '🔇 ' + t('set.off'), active: Sound.musicOn, onClick: () => { Sound.toggle('music'); rerender(); } }])),
      section('🔊 ' + t('set.sfxVol'), slider(Sound.sfxVol, v => { Sound.setVolume('sfx', v); Sound.pop(); }),
        choiceRow([{ label: Sound.sfxOn ? '🔊 ' + t('set.on') : '🔈 ' + t('set.off'), active: Sound.sfxOn, onClick: () => { Sound.toggle('sound'); rerender(); } }])),
      section('⏱ ' + t('set.fps'), choiceRow([
        { label: t('set.on'), active: FPS.on, onClick: () => { FPS.set(true); rerender(); } },
        { label: t('set.off'), active: !FPS.on, onClick: () => { FPS.set(false); rerender(); } }
      ])),
      section('📳 ' + t('set.vibrate'), choiceRow([
        { label: t('set.on'), active: Sound.vibrateOn, onClick: () => { Sound.vibrateOn = true; Store.set('vibrate', true); Sound.vibrate(60); rerender(); } },
        { label: t('set.off'), active: !Sound.vibrateOn, onClick: () => { Sound.vibrateOn = false; Store.set('vibrate', false); rerender(); } }
      ])),
      section('🗑 ' + t('set.reset'), h('p', { class: 'muted' }, t('set.resetHint')),
        h('button', { class: 'btn danger', onclick: () => UI.confirm(t('set.resetConfirm'), () => { Store.clearAll(); location.reload(); }) }, t('set.resetBtn')))
    );
  }
});

App.registerPage('shop', {
  title: () => '🛒 ' + t('ui.shop'),
  render(body) {
    const rerender = () => App.openPage('shop');
    const item = (kind, it, selectedKey, preview) => {
      const owned = !it.price || Theme.owned(kind, it.id);
      const selected = Store.get(selectedKey, kind === 'car' ? 'red' : 'violet') === it.id;
      return h('div', { class: 'shop-item' + (selected ? ' selected' : '') },
        preview,
        h('b', {}, t(kind + '.' + it.id)),
        h('button', {
          class: 'btn' + (selected ? ' active' : owned ? '' : ' btn-primary'),
          onclick: () => {
            if (!owned && !Theme.buy(kind, it.id, it.price)) return;
            Store.set(selectedKey, it.id);
            if (kind === 'accent') Theme.apply();
            Sound.click();
            rerender();
          }
        }, selected ? '✓ ' + t('shop.selected') : owned ? t('shop.choose') : `🪙 ${it.price}`));
    };
    body.append(
      h('div', { class: 'balance' }, '🪙 ', h('b', { class: 'coin-count' }, Wallet.coins), ' — ' + t('shop.hint')),
      section('🏎️ ' + t('shop.cars'), h('div', { class: 'shop-grid' }, ...CARS.map(c =>
        item('car', c, 'racing:car', h('div', { class: 'car-preview', style: `--car:${c.color}` }, c.id === 'police' ? '🚨' : c.id === 'taxi' ? '🚕' : ''))))),
      section('🎨 ' + t('shop.colors'), h('div', { class: 'shop-grid' }, ...ACCENTS.map(a =>
        item('accent', a, 'accent', h('div', { class: 'color-preview', style: `--sw:${a.color}` })))))
    );
  }
});

App.registerPage('stats', {
  title: () => '🏆 ' + t('ui.stats'),
  render(body) {
    const stats = Stats.all();
    const unlocked = Store.get('ach', []);
    const totals = Object.values(stats).reduce((a, s) => ({
      played: a.played + s.played, wins: a.wins + s.wins, time: a.time + s.time
    }), { played: 0, wins: 0, time: 0 });
    const fmtLong = sec => {
      const hrs = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
      return hrs ? `${hrs} ${t('st.h')} ${m} ${t('st.m')}` : `${m} ${t('st.m')}`;
    };
    body.append(
      h('div', { class: 'summary' },
        ...[['🎮', t('st.played'), totals.played], ['🏆', t('st.wins'), totals.wins],
            ['⏱', t('st.time'), fmtLong(totals.time)], ['🪙', t('st.coinsTotal'), Store.get('coinsTotal', 0)],
            ['🏅', t('ui.stats'), `${unlocked.length}/${ACHIEVEMENTS.length}`], ['📅', t('st.daily'), Store.get('dailyCount', 0)]]
          .map(([i, label, v]) => h('div', { class: 'stat big' }, h('span', { class: 'stat-label' }, i + ' ' + label), h('b', {}, String(v))))),
      section('🏅 ' + t('ui.stats'), h('div', { class: 'ach-list' }, ...ACHIEVEMENTS.map(a => {
        const got = unlocked.includes(a.id);
        return h('div', { class: 'ach' + (got ? ' got' : '') },
          h('span', { class: 'ach-icon' }, got ? a.icon : '🔒'),
          h('div', {}, h('b', {}, t('ach.' + a.id)), h('small', {}, t('ach.' + a.id + '.d'))),
          a.reward ? h('span', { class: 'ach-reward' }, `🪙 ${a.reward}`) : null);
      }))),
      section('📊 ' + t('st.byGame'), h('div', { class: 'table-wrap' }, h('table', { class: 'stats-table' },
        h('tr', {}, h('th', {}, ''), h('th', {}, t('st.played')), h('th', {}, t('st.wins')), h('th', {}, t('st.time')), h('th', {}, t('ui.record'))),
        ...App.games.map(g => {
          const s = stats[g.id] || { played: 0, wins: 0, time: 0 };
          return h('tr', {}, h('td', {}, g.icon + ' ' + val(g.title)), h('td', {}, s.played), h('td', {}, s.wins),
            h('td', {}, fmtLong(s.time)), h('td', {}, (g.best && g.best()) || '—'));
        }))))
    );
  }
});

I18n.add({
  uz: {
    'set.lang': 'Til', 'set.theme': 'Mavzu va rang', 'set.dark': 'Qorong‘i', 'set.light': 'Yorug‘',
    'set.musicVol': 'Musiqa balandligi', 'set.sfxVol': 'Effektlar balandligi', 'set.vibrate': 'Tebranish', 'set.fps': 'FPS hisoblagich',
    'set.on': 'Yoqiq', 'set.off': 'O‘chiq', 'set.reset': 'Ma’lumotlar',
    'set.resetHint': 'Barcha rekordlar, tangalar va yutuqlar o‘chadi.', 'set.resetBtn': 'Hammasini tozalash',
    'set.resetConfirm': 'Rostdan hamma ma’lumotlar o‘chirilsinmi?',
    'shop.hint': 'tangalar o‘yinlarda g‘alaba va yutuqlar uchun beriladi',
    'shop.cars': 'Poyga mashinalari', 'shop.colors': 'Ilova rangi', 'shop.selected': 'Tanlangan', 'shop.choose': 'Tanlash',
    'car.red': 'Qizil', 'car.blue': 'Ko‘k', 'car.green': 'Yashil', 'car.taxi': 'Taksi', 'car.black': 'Qora', 'car.police': 'Politsiya',
    'accent.violet': 'Binafsha', 'accent.blue': 'Ko‘k', 'accent.green': 'Yashil', 'accent.pink': 'Pushti', 'accent.orange': 'To‘q sariq', 'accent.gold': 'Oltin',
    'st.played': 'O‘ynalgan', 'st.wins': 'G‘alabalar', 'st.time': 'Vaqt', 'st.coinsTotal': 'Jami tanga',
    'st.daily': 'Kunlik', 'st.byGame': 'O‘yinlar bo‘yicha', 'st.h': 'soat', 'st.m': 'daq'
  },
  ru: {
    'set.lang': 'Язык', 'set.theme': 'Тема и цвет', 'set.dark': 'Тёмная', 'set.light': 'Светлая',
    'set.musicVol': 'Громкость музыки', 'set.sfxVol': 'Громкость эффектов', 'set.vibrate': 'Вибрация', 'set.fps': 'Счётчик FPS',
    'set.on': 'Вкл', 'set.off': 'Выкл', 'set.reset': 'Данные',
    'set.resetHint': 'Удалятся все рекорды, монеты и достижения.', 'set.resetBtn': 'Сбросить всё',
    'set.resetConfirm': 'Точно удалить все данные?',
    'shop.hint': 'монеты даются за победы и достижения',
    'shop.cars': 'Машины для гонки', 'shop.colors': 'Цвет приложения', 'shop.selected': 'Выбрано', 'shop.choose': 'Выбрать',
    'car.red': 'Красная', 'car.blue': 'Синяя', 'car.green': 'Зелёная', 'car.taxi': 'Такси', 'car.black': 'Чёрная', 'car.police': 'Полиция',
    'accent.violet': 'Фиолетовый', 'accent.blue': 'Синий', 'accent.green': 'Зелёный', 'accent.pink': 'Розовый', 'accent.orange': 'Оранжевый', 'accent.gold': 'Золотой',
    'st.played': 'Сыграно', 'st.wins': 'Победы', 'st.time': 'Время', 'st.coinsTotal': 'Всего монет',
    'st.daily': 'Ежедневные', 'st.byGame': 'По играм', 'st.h': 'ч', 'st.m': 'мин'
  },
  en: {
    'set.lang': 'Language', 'set.theme': 'Theme and color', 'set.dark': 'Dark', 'set.light': 'Light',
    'set.musicVol': 'Music volume', 'set.sfxVol': 'Effects volume', 'set.vibrate': 'Vibration', 'set.fps': 'FPS counter',
    'set.on': 'On', 'set.off': 'Off', 'set.reset': 'Data',
    'set.resetHint': 'All records, coins and achievements will be erased.', 'set.resetBtn': 'Reset everything',
    'set.resetConfirm': 'Really erase all data?',
    'shop.hint': 'earn coins by winning games and unlocking achievements',
    'shop.cars': 'Racing cars', 'shop.colors': 'App color', 'shop.selected': 'Selected', 'shop.choose': 'Choose',
    'car.red': 'Red', 'car.blue': 'Blue', 'car.green': 'Green', 'car.taxi': 'Taxi', 'car.black': 'Black', 'car.police': 'Police',
    'accent.violet': 'Violet', 'accent.blue': 'Blue', 'accent.green': 'Green', 'accent.pink': 'Pink', 'accent.orange': 'Orange', 'accent.gold': 'Gold',
    'st.played': 'Played', 'st.wins': 'Wins', 'st.time': 'Time', 'st.coinsTotal': 'Total coins',
    'st.daily': 'Daily', 'st.byGame': 'By game', 'st.h': 'h', 'st.m': 'min'
  }
});
