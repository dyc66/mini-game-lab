const TILE = 48;
const SCREEN_WIDTH = 960;
const SCREEN_HEIGHT = 540;
const FPS = 60;

const COLORS = {
  sky: "#66beeb",
  cloud: "#f2f9ff",
  grass: "#46aa4c",
  brick: "#b85c36",
  brickDark: "#843a23",
  player: "#e84040",
  playerDark: "#882020",
  coin: "#ffd440",
  coinDark: "#b27a1c",
  enemy: "#684496",
  flag: "#2dba5c",
  flagPole: "#69523f",
  mountain: "#539669",
};

const LEVEL = [
  "........................................................................",
  "........................................................................",
  "........................................................................",
  ".....................C..................................................",
  "...................XXXX.................C...............................",
  ".......................................XXXX.............................",
  "...........C..............................................C.............",
  ".........XXXX.....................C....................XXXX.............",
  "...............................XXXX.....................................",
  "...................................................C....................",
  "....P...............E..................E...........XXXX..........F......",
  "XXXXXXXX....XXXXXXXXXXXXXXXX....XXXXXXXXXXXXXXXX...........XXXXXXXXXXXXX",
];

class Rect {
  constructor(x, y, width, height) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }

  get left() {
    return this.x;
  }

  set left(value) {
    this.x = value;
  }

  get right() {
    return this.x + this.width;
  }

  set right(value) {
    this.x = value - this.width;
  }

  get top() {
    return this.y;
  }

  set top(value) {
    this.y = value;
  }

  get bottom() {
    return this.y + this.height;
  }

  set bottom(value) {
    this.y = value - this.height;
  }

  get centerX() {
    return this.x + this.width / 2;
  }

  get centerY() {
    return this.y + this.height / 2;
  }

  intersects(other) {
    return (
      this.left < other.right &&
      this.right > other.left &&
      this.top < other.bottom &&
      this.bottom > other.top
    );
  }
}

class Player {
  constructor(x, y) {
    this.spawn = { x, y };
    this.rect = new Rect(x, y, 34, 42);
    this.vel = { x: 0, y: 0 };
    this.onGround = false;
    this.facing = 1;
    this.coins = 0;
    this.lives = 3;
    this.won = false;
  }

  resetPosition() {
    this.rect.x = this.spawn.x;
    this.rect.y = this.spawn.y;
    this.vel.x = 0;
    this.vel.y = 0;
    this.onGround = false;
  }
}

class Enemy {
  constructor(x, y) {
    this.rect = new Rect(x, y + 12, 36, 30);
    this.velX = -1.2;
    this.alive = true;
  }
}

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const coinsEl = document.querySelector("#coins");
const livesEl = document.querySelector("#lives");
const messageEl = document.querySelector("#message");
const restartButton = document.querySelector("#restart");
const keys = new Set();

let player;
let solids;
let coins;
let enemies;
let flagRect;
let worldWidth;
let cameraX = 0;
let lastTime = performance.now();
let accumulator = 0;

function loadLevel() {
  const nextSolids = [];
  const nextCoins = [];
  const nextEnemies = [];
  let playerPos = { x: TILE, y: SCREEN_HEIGHT - 3 * TILE };
  let nextFlagRect = new Rect(0, 0, 18, 96);

  LEVEL.forEach((line, row) => {
    [...line].forEach((char, col) => {
      const x = col * TILE;
      const y = row * TILE;

      if (char === "X") {
        nextSolids.push(new Rect(x, y, TILE, TILE));
      } else if (char === "C") {
        nextCoins.push(new Rect(x + 14, y + 14, 20, 20));
      } else if (char === "E") {
        nextEnemies.push(new Enemy(x + 6, y + 6));
      } else if (char === "P") {
        playerPos = { x: x + 7, y: y + 6 };
      } else if (char === "F") {
        nextFlagRect = new Rect(x + 28, y - TILE, 14, TILE * 2);
      }
    });
  });

  player = new Player(playerPos.x, playerPos.y);
  solids = nextSolids;
  coins = nextCoins;
  enemies = nextEnemies;
  flagRect = nextFlagRect;
  worldWidth = LEVEL[0].length * TILE;
  cameraX = 0;
  updateHud();
  updateOverlay();
}

function collideAxis(rect, solidRects, dx = 0, dy = 0) {
  rect.x += dx;
  rect.y += dy;
  let hit = false;

  for (const tile of solidRects) {
    if (!rect.intersects(tile)) {
      continue;
    }

    hit = true;
    if (dx > 0) {
      rect.right = tile.left;
    } else if (dx < 0) {
      rect.left = tile.right;
    }

    if (dy > 0) {
      rect.bottom = tile.top;
    } else if (dy < 0) {
      rect.top = tile.bottom;
    }
  }

  return hit;
}

function pressed(...names) {
  return names.some((name) => keys.has(name));
}

function updatePlayer() {
  const speed = 4.2;
  const accel = 0.75;
  const friction = 0.82;

  let move = 0;
  if (pressed("ArrowLeft", "KeyA")) {
    move -= 1;
  }
  if (pressed("ArrowRight", "KeyD")) {
    move += 1;
  }

  if (move !== 0) {
    player.vel.x += move * accel;
    player.facing = move;
  } else {
    player.vel.x *= friction;
  }

  player.vel.x = Math.max(-speed, Math.min(speed, player.vel.x));

  if (pressed("Space", "ArrowUp", "KeyW") && player.onGround) {
    player.vel.y = -12.5;
    player.onGround = false;
  }

  player.vel.y = Math.min(player.vel.y + 0.55, 15);

  collideAxis(player.rect, solids, Math.round(player.vel.x), 0);
  const hitVertical = collideAxis(player.rect, solids, 0, Math.round(player.vel.y));
  if (hitVertical) {
    if (player.vel.y > 0) {
      player.onGround = true;
    }
    player.vel.y = 0;
  } else {
    player.onGround = false;
  }

  coins = coins.filter((coin) => {
    if (player.rect.intersects(coin)) {
      player.coins += 1;
      updateHud();
      return false;
    }
    return true;
  });

  for (const enemy of enemies) {
    if (!enemy.alive || !player.rect.intersects(enemy.rect)) {
      continue;
    }

    if (player.vel.y > 0 && player.rect.bottom <= enemy.rect.top + 16) {
      enemy.alive = false;
      player.vel.y = -8.5;
    } else {
      player.lives -= 1;
      updateHud();
      player.resetPosition();
      if (player.lives <= 0) {
        loadLevel();
        return;
      }
    }
  }

  if (player.rect.top > SCREEN_HEIGHT + TILE) {
    player.lives -= 1;
    updateHud();
    player.resetPosition();
    if (player.lives <= 0) {
      loadLevel();
      return;
    }
  }

  if (player.rect.intersects(flagRect)) {
    player.won = true;
    updateOverlay();
  }
}

function updateEnemies() {
  for (const enemy of enemies) {
    if (!enemy.alive) {
      continue;
    }

    const step = Math.trunc(enemy.velX);
    enemy.rect.x += step;
    const blocked = solids.some((tile) => enemy.rect.intersects(tile));
    const footX = enemy.velX < 0 ? enemy.rect.left : enemy.rect.right;
    const footProbe = new Rect(footX, enemy.rect.bottom + 2, 4, 8);
    const hasFloor = solids.some((tile) => footProbe.intersects(tile));

    if (blocked || !hasFloor) {
      enemy.rect.x -= step;
      enemy.velX *= -1;
    }
  }
}

function updateCamera() {
  const target = player.rect.centerX - SCREEN_WIDTH / 2;
  cameraX += (target - cameraX) * 0.12;
  cameraX = Math.max(0, Math.min(cameraX, worldWidth - SCREEN_WIDTH));
}

function updateHud() {
  coinsEl.textContent = `Coins: ${player.coins}`;
  livesEl.textContent = `Lives: ${player.lives}`;
}

function updateOverlay() {
  messageEl.hidden = !player.won;
}

function drawRoundedRect(x, y, width, height, radius) {
  const safeRadius = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + safeRadius, y);
  ctx.lineTo(x + width - safeRadius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + safeRadius);
  ctx.lineTo(x + width, y + height - safeRadius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height);
  ctx.lineTo(x + safeRadius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - safeRadius);
  ctx.lineTo(x, y + safeRadius);
  ctx.quadraticCurveTo(x, y, x + safeRadius, y);
  ctx.closePath();
}

function fillRoundedRect(x, y, width, height, radius, color) {
  ctx.fillStyle = color;
  drawRoundedRect(x, y, width, height, radius);
  ctx.fill();
}

function drawBlock(rect) {
  const x = rect.x - cameraX;
  ctx.fillStyle = COLORS.brick;
  ctx.fillRect(x, rect.y, rect.width, rect.height);
  ctx.strokeStyle = COLORS.brickDark;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(x, rect.y, TILE, 8);
}

function drawPlayer() {
  const x = player.rect.x - cameraX;
  const y = player.rect.y;
  fillRoundedRect(x, y, player.rect.width, player.rect.height, 7, COLORS.player);
  fillRoundedRect(x + 6, y + 8, 8, 8, 2, COLORS.playerDark);

  const eyeX = player.facing > 0 ? x + player.rect.width - 12 : x + 8;
  ctx.fillStyle = "#fff5dc";
  ctx.beginPath();
  ctx.arc(eyeX, y + 14, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawEnemy(enemy) {
  if (!enemy.alive) {
    return;
  }

  const x = enemy.rect.x - cameraX;
  const y = enemy.rect.y;
  fillRoundedRect(x, y, enemy.rect.width, enemy.rect.height, 12, COLORS.enemy);
  ctx.fillStyle = "#fafafa";
  ctx.beginPath();
  ctx.arc(x + 11, y + 10, 3, 0, Math.PI * 2);
  ctx.arc(x + enemy.rect.width - 11, y + 10, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawBackground() {
  ctx.fillStyle = COLORS.sky;
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

  for (let i = 0; i < 8; i += 1) {
    const x = ((i * 360 - cameraX * 0.35) % (SCREEN_WIDTH + 220)) - 120;
    const y = 70 + (i % 3) * 45;
    ctx.fillStyle = COLORS.cloud;
    ctx.beginPath();
    ctx.ellipse(x + 60, y + 18, 60, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 83, y + 5, 45, 22.5, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 141, y + 17, 55, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 10; i += 1) {
    const x = ((i * 260 - cameraX * 0.18) % (SCREEN_WIDTH + 180)) - 90;
    const baseY = SCREEN_HEIGHT - 96;
    ctx.fillStyle = COLORS.mountain;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x + 120, baseY - 150);
    ctx.lineTo(x + 240, baseY);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCoins(now) {
  const pulse = Math.sin(now / 180) * 2;
  for (const coin of coins) {
    const x = coin.centerX - cameraX;
    const y = coin.centerY + pulse;
    ctx.fillStyle = COLORS.coin;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.coinDark;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawFlag() {
  const x = flagRect.x - cameraX;
  const y = flagRect.y;
  ctx.fillStyle = COLORS.flagPole;
  ctx.fillRect(x, y, flagRect.width, flagRect.height);
  ctx.fillStyle = COLORS.flag;
  ctx.beginPath();
  ctx.moveTo(x + flagRect.width, y + 4);
  ctx.lineTo(x + flagRect.width + 62, y + 20);
  ctx.lineTo(x + flagRect.width, y + 38);
  ctx.closePath();
  ctx.fill();
}

function drawGame(now) {
  drawBackground();

  for (const block of solids) {
    const screenX = block.x - cameraX;
    if (screenX >= -TILE && screenX <= SCREEN_WIDTH) {
      drawBlock(block);
    }
  }

  drawCoins(now);
  drawFlag();

  for (const enemy of enemies) {
    drawEnemy(enemy);
  }

  drawPlayer();
}

function fixedUpdate() {
  if (!player.won) {
    updatePlayer();
    updateEnemies();
  }
  updateCamera();
}

function frame(now) {
  accumulator += Math.min(now - lastTime, 100);
  lastTime = now;

  const stepMs = 1000 / FPS;
  while (accumulator >= stepMs) {
    fixedUpdate();
    accumulator -= stepMs;
  }

  drawGame(now);
  requestAnimationFrame(frame);
}

window.addEventListener("keydown", (event) => {
  keys.add(event.code);

  if (event.code === "KeyR") {
    loadLevel();
  } else if (event.code === "Escape") {
    keys.clear();
  }

  if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(event.code)) {
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

restartButton.addEventListener("click", () => {
  loadLevel();
  canvas.focus();
});

loadLevel();
requestAnimationFrame(frame);
