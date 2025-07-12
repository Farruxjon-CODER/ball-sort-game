const container = document.getElementById('game-container');
let tubes = [];
let selectedTube = null;

const colors = ['red', 'blue', 'green', 'yellow', 'pink', 'orange', 'purple', 'cyan'];
let ballData = [];

const music = document.getElementById('bg-music');
const winSound = document.getElementById('win-sound');
let musicOn = false;

function toggleMusic() {
  if (musicOn) {
    music.pause();
  } else {
    music.play();
  }
  musicOn = !musicOn;
}

function startGame() {
  document.getElementById('start-screen').style.display = 'none';
  document.getElementById('game-ui').style.display = 'block';
  createGame();
  music.play();
  musicOn = true;
}

function generateBalls() {
  ballData = [];
  colors.forEach(color => {
    for (let i = 0; i < 4; i++) {
      ballData.push(color);
    }
  });

  for (let i = ballData.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ballData[i], ballData[j]] = [ballData[j], ballData[i]];
  }
}

function createGame() {
  container.innerHTML = '';
  tubes = [];
  selectedTube = null;

  generateBalls();

  for (let i = 0; i < 10; i++) {
    const tube = document.createElement('div');
    tube.classList.add('tube');
    tube.dataset.index = i;

    if (i < 8) {
      for (let j = 0; j < 4; j++) {
        const color = ballData.pop();
        const ball = document.createElement('div');
        ball.classList.add('ball');
        ball.style.backgroundColor = color;
        tube.appendChild(ball);
      }
    }

    tube.addEventListener('click', () => handleTubeClick(i));
    tubes.push(tube);
    container.appendChild(tube);
  }
}

function handleTubeClick(index) {
  const clickedTube = tubes[index];

  if (!selectedTube && clickedTube.children.length > 0) {
    selectedTube = clickedTube;
    clickedTube.classList.add('selected');
    return;
  }

  if (selectedTube === clickedTube) {
    selectedTube.classList.remove('selected');
    selectedTube = null;
    return;
  }

  if (selectedTube && clickedTube.children.length < 4) {
    const movingBall = selectedTube.lastElementChild;
    selectedTube.removeChild(movingBall);
    clickedTube.appendChild(movingBall);
  }

  if (selectedTube) selectedTube.classList.remove('selected');
  selectedTube = null;

  checkWin();
}

function checkWin() {
  let win = true;
  for (let tube of tubes) {
    if (tube.children.length === 0) continue;
    const firstColor = tube.children[0].style.backgroundColor;
    for (let ball of tube.children) {
      if (ball.style.backgroundColor !== firstColor || tube.children.length !== 4) {
        win = false;
        break;
      }
    }
  }

  if (win) {
    setTimeout(() => {
      winSound.play();
      document.getElementById("victory-modal").style.display = "flex";
    }, 300);
  }
}

function restartGame() {
  createGame();
}

function restartVictory() {
  document.getElementById("victory-modal").style.display = "none";
  restartGame();
}
