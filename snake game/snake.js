const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
 
const GRID = 20;
const COLS = canvas.width / GRID;
const ROWS = canvas.height / GRID;
 
// Audio
const bgMusic = document.getElementById('bgMusic');
const gameOverSound = document.getElementById('gameOverSound');
const countdownSound = document.getElementById('countdownSound');
bgMusic.volume = 0.35;
gameOverSound.volume = 0.7;
countdownSound.volume = 0.6;
 
let muted = false;
document.getElementById('muteBtn').addEventListener('click', () => {
  muted = !muted;
  bgMusic.muted = muted;
  gameOverSound.muted = muted;
  countdownSound.muted = muted;
  document.getElementById('muteBtn').textContent = muted ? '🔇' : '🔊';
});
 
function playMusic() { if (!muted) { bgMusic.currentTime = 0; bgMusic.play().catch(()=>{}); } }
function stopMusic() { bgMusic.pause(); bgMusic.currentTime = 0; }
function playGameOver() { stopMusic(); if (!muted) { gameOverSound.currentTime = 0; gameOverSound.play().catch(()=>{}); } }
function playCountdown() { if (!muted) { countdownSound.currentTime = 0; countdownSound.play().catch(()=>{}); } }
 
// Game state
let snake, dir, nextDir, food, score, best, gameLoop, running, paused, level, foodEaten;
 
best = parseInt(localStorage.getItem('snakeBest') || '0');
document.getElementById('bestDisplay').textContent = best;
 
function randomFood(snakeArr) {
  let pos;
  do {
    pos = {
      x: Math.floor(Math.random() * COLS),
      y: Math.floor(Math.random() * ROWS)
    };
  } while (snakeArr.some(s => s.x === pos.x && s.y === pos.y));
  return pos;
}
 
function calcSpeed(lvl) {
  return Math.max(60, 150 - (lvl - 1) * 10);
}
 
function getLevel(eaten) {
  return Math.floor(eaten / 5) + 1;
}
 
function updateUI() {
  document.getElementById('scoreDisplay').textContent = score;
  document.getElementById('bestDisplay').textContent = best;
  document.getElementById('levelLabel').textContent = 'LVL ' + level;
  document.getElementById('speedLabel').textContent = 'SPEED x' + level;
  const pct = (foodEaten % 5) / 5 * 100;
  document.getElementById('levelFill').style.width = pct + '%';
}
 
function drawRoundRect(x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}
 
let eatAnim = 0;
 
function draw() {
  // Background
  ctx.fillStyle = '#0d1b0f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
 
  // Subtle grid
  ctx.strokeStyle = 'rgba(74,222,128,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath(); ctx.moveTo(x * GRID, 0); ctx.lineTo(x * GRID, canvas.height); ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath(); ctx.moveTo(0, y * GRID); ctx.lineTo(canvas.width, y * GRID); ctx.stroke();
  }
 
  // Food pulse animation
  eatAnim = (eatAnim + 0.1) % (Math.PI * 2);
  const pulse = 1 + Math.sin(eatAnim) * 0.15;
  const fx = food.x * GRID + GRID / 2;
  const fy = food.y * GRID + GRID / 2;
  const fr = (GRID / 2 - 2) * pulse;
 
  // Food glow
  const grd = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr * 2);
  grd.addColorStop(0, 'rgba(239,68,68,0.6)');
  grd.addColorStop(1, 'rgba(239,68,68,0)');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(fx, fy, fr * 2, 0, Math.PI * 2);
  ctx.fill();
 
  // Food
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(fx, fy, fr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fca5a5';
  ctx.beginPath();
  ctx.arc(fx - fr * 0.2, fy - fr * 0.2, fr * 0.35, 0, Math.PI * 2);
  ctx.fill();
 
  // Snake
  for (let i = snake.length - 1; i >= 0; i--) {
    const seg = snake[i];
    const isHead = i === 0;
    const t = i / snake.length;
 
    const px = seg.x * GRID + 1;
    const py = seg.y * GRID + 1;
    const sw = GRID - 2;
    const sh = GRID - 2;
 
    if (isHead) {
      const hg = ctx.createRadialGradient(px + sw/2, py + sh/2, 0, px + sw/2, py + sh/2, sw);
      hg.addColorStop(0, 'rgba(74,222,128,0.4)');
      hg.addColorStop(1, 'rgba(74,222,128,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(px - 4, py - 4, sw + 8, sh + 8);
 
      drawRoundRect(px, py, sw, sh, 5, '#4ade80', 'rgba(134,239,172,0.5)');
 
      // Eyes
      const eyeSize = 3;
      const eyeOffset = 4;
      let e1x, e1y, e2x, e2y;
      if (dir.x === 1)       { e1x = px+sw-eyeOffset; e1y = py+eyeOffset;    e2x = px+sw-eyeOffset; e2y = py+sh-eyeOffset; }
      else if (dir.x === -1) { e1x = px+eyeOffset;    e1y = py+eyeOffset;    e2x = px+eyeOffset;    e2y = py+sh-eyeOffset; }
      else if (dir.y === -1) { e1x = px+eyeOffset;    e1y = py+eyeOffset;    e2x = px+sw-eyeOffset; e2y = py+eyeOffset;    }
      else                   { e1x = px+eyeOffset;    e1y = py+sh-eyeOffset; e2x = px+sw-eyeOffset; e2y = py+sh-eyeOffset; }
 
      ctx.fillStyle = '#0d1b0f';
      ctx.beginPath(); ctx.arc(e1x, e1y, eyeSize, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(e2x, e2y, eyeSize, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = 'white';
      ctx.beginPath(); ctx.arc(e1x-1, e1y-1, eyeSize*0.4, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(e2x-1, e2y-1, eyeSize*0.4, 0, Math.PI*2); ctx.fill();
 
    } else {
      const g = 1 - t * 0.7;
      const r = Math.round(34 * g);
      const gv = Math.round(197 * g);
      const b = Math.round(94 * g);
      drawRoundRect(px, py, sw, sh, 3, `rgb(${r},${gv},${b})`, 'rgba(74,222,128,0.1)');
 
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(74,222,128,0.2)';
        ctx.beginPath();
        ctx.arc(px + sw/2, py + sh/2, 2, 0, Math.PI*2);
        ctx.fill();
      }
    }
  }
 
  // Pause overlay
  if (paused) {
    ctx.fillStyle = 'rgba(10,15,10,0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#4ade80';
    ctx.font = "bold 14px 'Press Start 2P'";
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', canvas.width/2, canvas.height/2 - 10);
    ctx.font = "8px 'Press Start 2P'";
    ctx.fillStyle = '#86efac';
    ctx.fillText('PRESS SPACE TO RESUME', canvas.width/2, canvas.height/2 + 20);
  }
}
 
function step() {
  if (paused) return;
 
  const head = { x: snake[0].x + nextDir.x, y: snake[0].y + nextDir.y };
  dir = { ...nextDir };
 
  // Wall collision
  if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
    endGame(); return;
  }
 
  // Self collision
  if (snake.some(s => s.x === head.x && s.y === head.y)) {
    endGame(); return;
  }
 
  snake.unshift(head);
 
  // Food eaten
  if (head.x === food.x && head.y === food.y) {
    score += 10 * level;
    foodEaten++;
    const newLevel = getLevel(foodEaten);
    if (newLevel > level) {
      level = newLevel;
      clearInterval(gameLoop);
      gameLoop = setInterval(step, calcSpeed(level));
    }
    if (score > best) {
      best = score;
      localStorage.setItem('snakeBest', best);
    }
    food = randomFood(snake);
    updateUI();
  } else {
    snake.pop();
  }
 
  draw();
}
 
function endGame() {
  clearInterval(gameLoop);
  running = false;
  playGameOver();
  document.getElementById('finalScore').textContent = 'SCORE: ' + score;
  document.getElementById('newBestMsg').style.display = (score >= best && score > 0) ? 'block' : 'none';
  document.getElementById('gameOverScreen').classList.remove('hidden');
}
 
function startCountdown(cb) {
  const overlay = document.getElementById('countdownOverlay');
  const num = document.getElementById('countdownNum');
  overlay.classList.remove('hidden');
  playCountdown();
  let count = 3;
  num.textContent = count;
 
  const tick = setInterval(() => {
    count--;
    if (count <= 0) {
      clearInterval(tick);
      overlay.classList.add('hidden');
      cb();
    } else {
      num.textContent = count;
      num.style.animation = 'none';
      void num.offsetWidth;
      num.style.animation = '';
    }
  }, 1000);
}
 
function initGame() {
  snake = [
    { x: 10, y: 10 },
    { x: 9,  y: 10 },
    { x: 8,  y: 10 }
  ];
  dir = { x: 1, y: 0 };
  nextDir = { x: 1, y: 0 };
  score = 0;
  foodEaten = 0;
  level = 1;
  food = randomFood(snake);
  paused = false;
  updateUI();
  draw();
}
 
function startGame() {
  initGame();
  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('gameOverScreen').classList.add('hidden');
 
  startCountdown(() => {
    running = true;
    playMusic();
    gameLoop = setInterval(step, calcSpeed(level));
  });
}
 
// Keyboard controls
document.addEventListener('keydown', e => {
  const key = e.key;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','w','a','s','d','W','A','S','D'].includes(key)) {
    e.preventDefault();
  }
  if (!running) return;
 
  if (key === ' ') {
    paused = !paused;
    if (paused) { bgMusic.pause(); } else { if (!muted) bgMusic.play().catch(()=>{}); }
    draw();
    return;
  }
 
  if ((key === 'ArrowUp'    || key === 'w' || key === 'W') && dir.y !== 1)  nextDir = {x:0,  y:-1};
  if ((key === 'ArrowDown'  || key === 's' || key === 'S') && dir.y !== -1) nextDir = {x:0,  y:1};
  if ((key === 'ArrowLeft'  || key === 'a' || key === 'A') && dir.x !== 1)  nextDir = {x:-1, y:0};
  if ((key === 'ArrowRight' || key === 'd' || key === 'D') && dir.x !== -1) nextDir = {x:1,  y:0};
});
 
// Buttons
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);
 
// Draw initial state
initGame();
 