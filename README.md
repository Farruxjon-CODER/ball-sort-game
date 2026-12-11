# 🎮 O‘yinlar Markazi — Ball Sort and more

A collection of 7 browser games that work **offline** and install on Android as an app. Written in plain JavaScript with no libraries, styled with a "liquid glass" look.

**🔗 Play:** https://farruxjon-coder.github.io/ball-sort-game/Ball%20Sort%20Game/

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)

## 🕹 Games

| Game | Description |
|------|-------------|
| 🧪 **Ball Sort** | Sort colored balls into glass tubes. Levels from 4 to 12 colors, undo, one extra tube per level, move records |
| 🏎️ **Poyga** | Top-down racing on a 3-lane road: dodge traffic, collect coins, speed keeps rising |
| 🔢 **2048** | Merge equal tiles to reach 2048. Arrow keys / WASD / swipe, undo, best score |
| ❌ **X-O** | Tic-tac-toe vs an easy or unbeatable (minimax) bot, or two players |
| 🃏 **Xotira** | Memory card pairs, 4×4 or 6×6, timer and records |
| 🐍 **Ilon** | Snake with increasing speed, swipe and on-screen D-pad on phones |
| 💣 **Minalar** | Minesweeper in 3 sizes, safe first click, flags via right-click / long press |

## ✨ Features

- Works without internet after the first visit (service worker + web app manifest, installable as an app)
- Progress and records saved in `localStorage`
- Every game has its own music track, generated live with the Web Audio API (no music files, works offline)
- Sound effects and vibration feedback, each with its own toggle
- Built for Android: installable from Chrome ("📲 O‘rnatish"), PNG + maskable icons, safe-area layout, hardware back button returns to the menu, screen stays awake while playing, games pause when the app goes to the background
- Keyboard, mouse and touch controls, responsive layout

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
│   └── games/      # one file per game
└── MP3/            # win sound
```

## 👤 Author

**Farruxjon Yusupjanov**, full-stack developer · [GitHub](https://github.com/Farruxjon-CODER)
