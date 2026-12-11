# 🎮 O‘yinlar Markazi — Ball Sort and more

A collection of 13 browser games that work **offline** and install on Android as an app. Written in plain JavaScript with no libraries, styled with a "liquid glass" look.

**🔗 Play:** https://farruxjon-coder.github.io/ball-sort-game/Ball%20Sort%20Game/

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)

## 🕹 Games

| Game | Description |
|------|-------------|
| 🧪 **Ball Sort** | Sort colored balls into glass tubes. 4 to 12 colors, every level checked to be solvable, hints, flying-ball animation, 1–3 stars by move count |
| 🏎️ **Poyga** | Top-down racing: dodge traffic, collect coins and ⚡ nitro, day/night cycle, tilt-to-steer, cars bought in the shop |
| 🧩 **Sudoku** | Generated puzzles with a single solution, 3 levels, pencil notes, hints, daily puzzle |
| ⚫ **Shashka** | Russian checkers: mandatory and chained captures, flying kings, easy/strong bot or two players |
| 🔢 **2048** | 4×4, 5×5 and 6×6 boards, undo, best score per size |
| 🔤 **So‘z topish** | Word search in the chosen language, drag across letters, easy and hard grids |
| 🎈 **Shar** | Tap to keep a balloon flying between glass pillars |
| 🧱 **G‘isht** | Breakout: paddle, levels, tougher bricks and power-ups |
| ➗ **Matematika** | 60-second mental math race with streak bonuses |
| ❌ **X-O** | Tic-tac-toe vs an easy or unbeatable bot, or two players |
| 🃏 **Xotira** | Memory pairs, 4×4 or 6×6, plus a daily board |
| 🐍 **Ilon** | Snake with classic, no-walls and obstacle modes |
| 💣 **Minalar** | Minesweeper in 3 sizes plus a daily board |

## ✨ Features

- **Languages:** O‘zbekcha (Latin), Ўзбекча (Cyrillic), Русский, English
- **Coins, shop and achievements:** win games to earn coins, spend them on racing cars and app accent colors, unlock 19 achievements
- **Stats page:** games played, wins, time spent and records for every game
- **Daily challenges** in Sudoku, Memory and Minesweeper (same board for everyone that day)
- **Dark and light themes**, accent colors, music and sound volume sliders
- **Share results** as an image card (Android share sheet) or to Telegram
- Works without internet after the first visit (service worker + web app manifest, installable as an app)
- Every game has its own music track, generated live with the Web Audio API
- Built for Android: installable from Chrome, maskable icons, safe-area layout, back button returns to the menu, screen stays awake, games pause in the background
- Keyboard, mouse and touch controls, responsive layout
- Play Market publishing guide: [ANDROID.md](ANDROID.md)

## 🚀 Run locally

Open `Ball Sort Game/index.html` in a browser. Offline mode needs a web server, for example:

```
python -m http.server 8000
```

then open http://localhost:8000/Ball%20Sort%20Game/

## 📁 Structure

```
Ball Sort Game/
├── index.html      # menu and game view
├── style.css       # liquid glass theme
├── sw.js           # offline cache
├── manifest.json   # installable app
├── icon.svg
├── icons/          # Android app icons (192, 512, maskable)
├── js/
│   ├── core.js     # menu, sound, storage, shared UI
│   ├── music.js    # per-game music tracks
│   ├── pages.js    # settings, shop, stats pages
│   └── games/      # one file per game
└── MP3/            # win sound
```

## 👤 Author

**Farruxjon Yusupjanov**, full-stack developer · [GitHub](https://github.com/Farruxjon-CODER)
