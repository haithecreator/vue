// Sunset Run — amber Mario-style platformer
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

// ─── Palette ────────────────────────────────────────────────────────────────
const C = {
  sky1:       '#0d0503',
  sky2:       '#3b0e00',
  sky3:       '#8b2500',
  horizon:    '#d45b00',
  moon:       '#c0341a',
  moonGlow:   '#ff6a0044',
  ground:     '#1a0800',
  groundEdge: '#3d1200',
  platform:   '#2b0f00',
  platEdge:   '#7a2e00',
  playerBody: '#c86820',
  playerShad: '#7a3a08',
  coin:       '#ffb347',
  coinGlow:   '#ffd70066',
  fireBall:   '#ff4500',
  fireGlow:   '#ff450044',
  ember:      '#ff8c00',
  text:       '#ffb347',
  flagPole:   '#5a1f00',
  flag:       '#ff6a00',
  house:      '#1f0800',
  houseGlow:  '#ffb34766',
  silTree:    '#0f0400',
};

// ─── State ───────────────────────────────────────────────────────────────────
let score = 0;
let lives = 3;
let gameState = 'title'; // title | playing | dead | win
let level = 0;
let cameraX = 0;
let frameCount = 0;

// ─── Input ───────────────────────────────────────────────────────────────────
const keys = {};
document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (gameState === 'title' && (e.code === 'Space' || e.code === 'Enter')) startGame();
  if (gameState === 'dead' && e.code === 'Space') respawn();
  if (gameState === 'win' && e.code === 'Space') { level = (level + 1) % levels.length; startGame(); }
});
document.addEventListener('keyup', e => { keys[e.code] = false; });

// ─── Levels ──────────────────────────────────────────────────────────────────
function makePlatform(x, y, w, h = 18) {
  return { x, y, w, h };
}

const LEVEL_W = 3200;

const levels = [
  {
    width: LEVEL_W,
    platforms: [
      makePlatform(0,   H - 40, 400),
      makePlatform(440, H - 40, 200),
      makePlatform(700, H - 40, 300),
      makePlatform(1060,H - 40, 250),
      makePlatform(1380,H - 40, 300),
      makePlatform(1740,H - 40, 400),
      makePlatform(2200,H - 40, 350),
      makePlatform(2610,H - 40, 300),
      makePlatform(2960,H - 40, 240),
      // upper platforms
      makePlatform(200, H - 130, 100),
      makePlatform(500, H - 170, 120),
      makePlatform(780, H - 150, 100),
      makePlatform(900, H - 230, 90),
      makePlatform(1100,H - 180, 110),
      makePlatform(1280,H - 130, 90),
      makePlatform(1480,H - 200, 120),
      makePlatform(1700,H - 160, 80),
      makePlatform(1900,H - 220, 100),
      makePlatform(2100,H - 150, 130),
      makePlatform(2350,H - 180, 110),
      makePlatform(2580,H - 240, 90),
      makePlatform(2750,H - 160, 100),
      makePlatform(2900,H - 200, 120),
    ],
    coins: buildCoins([
      [220,H-160],[260,H-160],[500,H-200],[560,H-200],[800,H-180],
      [910,H-260],[950,H-260],[1110,H-210],[1160,H-210],[1490,H-230],
      [1540,H-230],[1710,H-190],[1910,H-250],[1960,H-250],[2110,H-180],
      [2360,H-210],[2590,H-270],[2760,H-190],[2910,H-230],[2960,H-230],
      [150,H-70],[300,H-70],[600,H-70],[900,H-70],[1200,H-70],
      [1500,H-70],[1800,H-70],[2100,H-70],[2400,H-70],[2700,H-70],
    ]),
    enemies: [
      { x: 650, y: H-80, vx: -0.8, patrol: [440, 980] },
      { x: 1150, y: H-80, vx: 0.8, patrol: [1060,1600] },
      { x: 1600, y: H-80, vx: -0.8, patrol: [1380,1700] },
      { x: 2000, y: H-80, vx: 0.8, patrol: [1740,2520] },
      { x: 2400, y: H-80, vx: -0.8, patrol: [2200,2920] },
      { x: 2800, y: H-80, vx: 0.8, patrol: [2610,3100] },
    ],
    flagX: LEVEL_W - 80,
    spawn: { x: 60, y: H - 110 },
  },
];

function buildCoins(arr) {
  return arr.map(([x, y]) => ({ x, y, collected: false, animT: Math.random() * Math.PI * 2 }));
}

// ─── Player ──────────────────────────────────────────────────────────────────
const GRAVITY   = 0.45;
const JUMP_VEL  = -10.5;
const SPEED     = 3.6;
const PLAYER_W  = 28;
const PLAYER_H  = 38;

let player = {};

function resetPlayer(spawn) {
  player = {
    x: spawn.x, y: spawn.y,
    vx: 0, vy: 0,
    onGround: false,
    facingRight: true,
    dead: false,
    deathT: 0,
    runFrame: 0,
    runTimer: 0,
    stomping: false,
  };
}

// ─── Particles ───────────────────────────────────────────────────────────────
let particles = [];
function spawnEmbers(x, y, count = 8) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * 3;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      life: 1,
      decay: 0.025 + Math.random() * 0.03,
      size: 2 + Math.random() * 3,
      color: Math.random() > 0.5 ? C.fireBall : C.ember,
    });
  }
}

function updateParticles() {
  particles = particles.filter(p => p.life > 0);
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.1;
    p.life -= p.decay;
  });
}

function drawParticles() {
  particles.forEach(p => {
    ctx.save();
    ctx.globalAlpha = p.life * 0.9;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(p.x - cameraX, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

// ─── Enemy helpers ──────────────────────────────────────────────────────────
const ENEMY_W = 30;
const ENEMY_H = 30;

function updateEnemies(lv) {
  lv.enemies.forEach(e => {
    if (e.dead) {
      e.deadT = (e.deadT || 0) + 1;
      return;
    }
    e.x += e.vx;
    if (e.x <= e.patrol[0] || e.x + ENEMY_W >= e.patrol[1]) e.vx *= -1;
    // gravity — keep on ground platform
    e.y = H - 40 - ENEMY_H;
  });
}

// ─── Collision helpers ───────────────────────────────────────────────────────
function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function resolvePlayerPlatforms(lv) {
  player.onGround = false;
  lv.platforms.forEach(p => {
    if (rectOverlap(player.x, player.y, PLAYER_W, PLAYER_H, p.x, p.y, p.w, p.h)) {
      const overlapLeft   = (player.x + PLAYER_W) - p.x;
      const overlapRight  = (p.x + p.w) - player.x;
      const overlapTop    = (player.y + PLAYER_H) - p.y;
      const overlapBottom = (p.y + p.h) - player.y;
      const minH = Math.min(overlapLeft, overlapRight);
      const minV = Math.min(overlapTop, overlapBottom);
      if (minV < minH) {
        if (overlapTop < overlapBottom) {
          player.y = p.y - PLAYER_H;
          if (player.vy > 0) { player.vy = 0; player.onGround = true; }
        } else {
          player.y = p.y + p.h;
          if (player.vy < 0) player.vy = 0;
        }
      } else {
        if (overlapLeft < overlapRight) {
          player.x = p.x - PLAYER_W;
        } else {
          player.x = p.x + p.w;
        }
        player.vx = 0;
      }
    }
  });
}

// ─── Game init ───────────────────────────────────────────────────────────────
let currentLevel = null;

function startGame() {
  currentLevel = JSON.parse(JSON.stringify(levels[level]));
  // reset enemy dead state
  currentLevel.enemies.forEach(e => { e.dead = false; e.deadT = 0; });
  resetPlayer(currentLevel.spawn);
  cameraX = 0;
  particles = [];
  gameState = 'playing';
  updateHUD();
}

function respawn() {
  if (lives <= 0) { gameState = 'title'; lives = 3; score = 0; updateHUD(); return; }
  resetPlayer(currentLevel.spawn);
  particles = [];
  gameState = 'playing';
}

function updateHUD() {
  document.getElementById('score-display').textContent = `Score: ${score}`;
  document.getElementById('lives-display').textContent = `Lives: ${lives}`;
}

// ─── Update ──────────────────────────────────────────────────────────────────
function update() {
  frameCount++;
  if (gameState !== 'playing') return;
  const lv = currentLevel;

  // ── Player movement ──
  const left  = keys['ArrowLeft']  || keys['KeyA'];
  const right = keys['ArrowRight'] || keys['KeyD'];
  const jump  = keys['ArrowUp']    || keys['KeyW'] || keys['Space'];

  if (left)  { player.vx = -SPEED; player.facingRight = false; }
  else if (right) { player.vx = SPEED; player.facingRight = true; }
  else player.vx *= 0.7;

  if (jump && player.onGround) {
    player.vy = JUMP_VEL;
    player.onGround = false;
    spawnEmbers(player.x + PLAYER_W / 2, player.y + PLAYER_H, 4);
  }

  player.vy += GRAVITY;
  player.x += player.vx;
  player.y += player.vy;

  resolvePlayerPlatforms(lv);

  // ── Camera ──
  const targetCam = player.x - W / 3;
  cameraX += (targetCam - cameraX) * 0.1;
  cameraX = Math.max(0, Math.min(cameraX, lv.width - W));

  // ── Bounds ──
  if (player.x < 0) player.x = 0;
  if (player.x + PLAYER_W > lv.width) player.x = lv.width - PLAYER_W;

  // ── Fall death ──
  if (player.y > H + 60 && !player.dead) {
    killPlayer();
    return;
  }

  // ── Run animation ──
  if (Math.abs(player.vx) > 0.3) {
    player.runTimer++;
    if (player.runTimer > 8) { player.runFrame = (player.runFrame + 1) % 4; player.runTimer = 0; }
  } else {
    player.runFrame = 0;
  }

  // ── Coins ──
  lv.coins.forEach(c => {
    if (!c.collected && rectOverlap(player.x, player.y, PLAYER_W, PLAYER_H, c.x - 8, c.y - 8, 16, 16)) {
      c.collected = true;
      score += 100;
      spawnEmbers(c.x, c.y, 6);
      updateHUD();
    }
    c.animT += 0.05;
  });

  // ── Enemies ──
  updateEnemies(lv);
  lv.enemies.forEach(e => {
    if (e.dead) return;
    if (rectOverlap(player.x, player.y, PLAYER_W, PLAYER_H, e.x, e.y, ENEMY_W, ENEMY_H)) {
      const stompTop = player.y + PLAYER_H;
      const enemyTop = e.y;
      if (stompTop < enemyTop + 12 && player.vy > 0) {
        // stomp
        e.dead = true;
        e.deadT = 0;
        player.vy = JUMP_VEL * 0.6;
        score += 200;
        spawnEmbers(e.x + ENEMY_W / 2, e.y, 12);
        updateHUD();
      } else {
        killPlayer();
      }
    }
  });

  // ── Flag / goal ──
  if (player.x + PLAYER_W >= lv.flagX && player.x <= lv.flagX + 20) {
    score += 1000;
    updateHUD();
    gameState = 'win';
  }

  updateParticles();

  // ambient embers
  if (frameCount % 12 === 0) {
    const ex = cameraX + Math.random() * W;
    const ey = H - 40 + Math.random() * 20;
    spawnEmbers(ex, ey, 2);
  }
}

function killPlayer() {
  if (player.dead) return;
  player.dead = true;
  player.deathT = 0;
  lives--;
  updateHUD();
  spawnEmbers(player.x + PLAYER_W / 2, player.y + PLAYER_H / 2, 20);
  setTimeout(() => {
    gameState = 'dead';
  }, 800);
}

// ─── Draw helpers ────────────────────────────────────────────────────────────
function drawSky() {
  // gradient sky
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.75);
  grad.addColorStop(0,   C.sky1);
  grad.addColorStop(0.3, C.sky2);
  grad.addColorStop(0.7, C.sky3);
  grad.addColorStop(1,   C.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

function drawMoon() {
  const mx = 620 - cameraX * 0.05; // parallax
  const my = 70;
  const r  = 100;

  // outer glow
  const glow = ctx.createRadialGradient(mx, my, r * 0.6, mx, my, r * 1.8);
  glow.addColorStop(0, '#c0341a55');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(mx, my, r * 1.8, 0, Math.PI * 2);
  ctx.fill();

  // moon body
  const moonGrad = ctx.createRadialGradient(mx - 20, my - 20, 10, mx, my, r);
  moonGrad.addColorStop(0, '#d44020');
  moonGrad.addColorStop(0.5, '#9a1a08');
  moonGrad.addColorStop(1, '#3d0800');
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(mx, my, r, 0, Math.PI * 2);
  ctx.fill();

  // lava texture blobs
  ctx.save();
  ctx.globalAlpha = 0.4;
  const blobs = [[-15,-30,25],[ 20,-10,18],[-30,15,20],[10,30,15],[-5,5,30],[30,-30,12]];
  blobs.forEach(([bx, by, br]) => {
    ctx.fillStyle = '#ff4500';
    ctx.beginPath();
    ctx.arc(mx + bx, my + by, br, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawSilhouetteTrees() {
  const treePositions = [80, 220, 380, 510, 700, 850, 1050, 1300, 1550, 1750, 2000, 2250, 2500, 2750, 3050];
  treePositions.forEach(tx => {
    const sx = tx - cameraX * 0.3; // mid parallax
    if (sx < -60 || sx > W + 60) return;
    const h = 60 + (tx % 40);
    const w = 18 + (tx % 10);
    ctx.fillStyle = C.silTree;
    // trunk
    ctx.fillRect(sx - 4, H - 40 - h, 8, h);
    // canopy (dead bare branches feel)
    ctx.beginPath();
    ctx.moveTo(sx, H - 40 - h);
    ctx.lineTo(sx - w, H - 40 - h + 20);
    ctx.lineTo(sx + w, H - 40 - h + 20);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx, H - 40 - h - 15);
    ctx.lineTo(sx - w * 0.6, H - 40 - h + 5);
    ctx.lineTo(sx + w * 0.6, H - 40 - h + 5);
    ctx.closePath();
    ctx.fill();
  });
}

function drawHouse(wx, wy) {
  const sx = wx - cameraX * 0.3;
  if (sx < -100 || sx > W + 100) return;
  // body
  ctx.fillStyle = C.house;
  ctx.fillRect(sx, wy - 45, 55, 45);
  // roof
  ctx.fillStyle = '#120500';
  ctx.beginPath();
  ctx.moveTo(sx - 5, wy - 45);
  ctx.lineTo(sx + 27, wy - 75);
  ctx.lineTo(sx + 60, wy - 45);
  ctx.closePath();
  ctx.fill();
  // glowing window
  ctx.save();
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#ffd060';
  ctx.fillRect(sx + 18, wy - 35, 18, 16);
  ctx.restore();
}

function drawGround(lv) {
  lv.platforms.forEach(p => {
    const sx = p.x - cameraX;
    if (sx + p.w < 0 || sx > W) return;
    // main body
    const grad = ctx.createLinearGradient(sx, p.y, sx, p.y + p.h);
    grad.addColorStop(0, C.groundEdge);
    grad.addColorStop(0.3, C.ground);
    grad.addColorStop(1, '#0a0200');
    ctx.fillStyle = grad;
    ctx.fillRect(sx, p.y, p.w, p.h);
    // top edge glow
    ctx.fillStyle = C.platEdge;
    ctx.fillRect(sx, p.y, p.w, 3);
    // cracks
    ctx.strokeStyle = '#0a0200';
    ctx.lineWidth = 1;
    for (let cx = sx + 20; cx < sx + p.w - 10; cx += 40) {
      ctx.beginPath();
      ctx.moveTo(cx, p.y + 4);
      ctx.lineTo(cx + 8, p.y + 14);
      ctx.stroke();
    }
  });
}

function drawCoins(lv) {
  lv.coins.forEach(c => {
    if (c.collected) return;
    const sx = c.x - cameraX;
    if (sx < -20 || sx > W + 20) return;
    const bob = Math.sin(c.animT) * 3;
    const scale = Math.abs(Math.cos(c.animT * 0.7)) * 0.8 + 0.2;

    ctx.save();
    ctx.shadowColor = C.coin;
    ctx.shadowBlur = 12;
    ctx.translate(sx, c.y + bob);
    ctx.scale(scale, 1);
    ctx.fillStyle = C.coin;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8e0';
    ctx.beginPath();
    ctx.arc(-2, -2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawEnemy(e) {
  if (e.dead) {
    if ((e.deadT || 0) > 40) return;
    // squished
    ctx.save();
    ctx.globalAlpha = 1 - (e.deadT || 0) / 40;
    const sx = e.x - cameraX;
    ctx.fillStyle = '#3d0800';
    ctx.fillRect(sx, e.y + ENEMY_H - 8, ENEMY_W, 8);
    ctx.restore();
    e.deadT++;
    return;
  }

  const sx = e.x - cameraX;
  if (sx + ENEMY_W < -10 || sx > W + 10) return;

  // fire wisp body
  const pulse = Math.sin(frameCount * 0.12 + e.x * 0.01) * 3;
  ctx.save();
  ctx.shadowColor = C.fireBall;
  ctx.shadowBlur = 18;

  // body
  const grad = ctx.createRadialGradient(sx + ENEMY_W/2, e.y + ENEMY_H/2, 3, sx + ENEMY_W/2, e.y + ENEMY_H/2, 18);
  grad.addColorStop(0, '#ffcc00');
  grad.addColorStop(0.4, '#ff4500');
  grad.addColorStop(1, '#3d0800');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(sx + ENEMY_W/2, e.y + ENEMY_H/2 + pulse, 14, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // flame tips
  ctx.fillStyle = '#ff8c00';
  const tips = [[-6,-18],[0,-22],[6,-18]];
  tips.forEach(([tx, ty]) => {
    ctx.beginPath();
    ctx.ellipse(sx + ENEMY_W/2 + tx, e.y + ty + pulse, 4, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // eyes
  ctx.fillStyle = '#ffeeaa';
  ctx.beginPath();
  ctx.arc(sx + ENEMY_W/2 - 5, e.y + ENEMY_H/2 - 2, 4, 0, Math.PI * 2);
  ctx.arc(sx + ENEMY_W/2 + 5, e.y + ENEMY_H/2 - 2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a0000';
  ctx.beginPath();
  ctx.arc(sx + ENEMY_W/2 - 4, e.y + ENEMY_H/2 - 2, 2, 0, Math.PI * 2);
  ctx.arc(sx + ENEMY_W/2 + 6, e.y + ENEMY_H/2 - 2, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer() {
  if (player.dead) return;
  const sx = player.x - cameraX;
  const dir = player.facingRight ? 1 : -1;
  const bobY = player.onGround && Math.abs(player.vx) > 0.5 ? Math.sin(player.runFrame * 1.5) * 2 : 0;

  ctx.save();
  ctx.translate(sx + PLAYER_W / 2, player.y + bobY);
  ctx.scale(dir, 1);

  // shadow on ground
  if (player.onGround) {
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, PLAYER_H + 4, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // legs
  const legSwing = player.onGround ? Math.sin(player.runFrame * 1.5) * 6 : 0;
  ctx.fillStyle = '#d4900a';
  ctx.fillRect(-10, PLAYER_H - 14, 8, 14); // left leg static
  ctx.save();
  ctx.translate(-2, PLAYER_H - 14);
  ctx.rotate(legSwing * 0.12);
  ctx.fillRect(-8, 0, 8, 14);
  ctx.restore();
  ctx.save();
  ctx.translate(2, PLAYER_H - 14);
  ctx.rotate(-legSwing * 0.12);
  ctx.fillRect(0, 0, 8, 14);
  ctx.restore();

  // body
  ctx.fillStyle = C.playerBody;
  ctx.beginPath();
  ctx.roundRect(-12, PLAYER_H - 30, 24, 18, 4);
  ctx.fill();

  // scarf
  ctx.fillStyle = '#8b1a00';
  ctx.beginPath();
  ctx.roundRect(-13, PLAYER_H - 32, 26, 7, 3);
  ctx.fill();
  // scarf tail
  ctx.fillStyle = '#6b1000';
  ctx.fillRect(6, PLAYER_H - 30, 5, 12);

  // head
  ctx.fillStyle = '#e8904a';
  ctx.beginPath();
  ctx.arc(0, PLAYER_H - 36, 12, 0, Math.PI * 2);
  ctx.fill();

  // hair
  ctx.fillStyle = '#c86010';
  ctx.beginPath();
  ctx.arc(0, PLAYER_H - 44, 10, Math.PI, 0);
  ctx.fill();

  // eye
  ctx.fillStyle = '#1a0500';
  ctx.beginPath();
  ctx.arc(5, PLAYER_H - 36, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(5.5, PLAYER_H - 36.5, 1, 0, Math.PI * 2);
  ctx.fill();

  // arm
  const armSwing = player.onGround ? -legSwing : (player.vy < 0 ? -20 : 5);
  ctx.save();
  ctx.translate(12, PLAYER_H - 26);
  ctx.rotate(armSwing * 0.05);
  ctx.fillStyle = C.playerBody;
  ctx.fillRect(0, -4, 10, 7);
  ctx.restore();

  ctx.restore();
}

function drawFlag(lv) {
  const sx = lv.flagX - cameraX;
  if (sx < -20 || sx > W + 20) return;

  // pole
  ctx.fillStyle = C.flagPole;
  ctx.fillRect(sx, H - 200, 6, 160);

  // flag wave
  ctx.save();
  ctx.fillStyle = C.flag;
  ctx.shadowColor = C.flag;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  const waveAmt = Math.sin(frameCount * 0.1) * 4;
  ctx.moveTo(sx + 6, H - 195);
  ctx.bezierCurveTo(sx + 25 + waveAmt, H - 188, sx + 25 - waveAmt, H - 178, sx + 6, H - 172);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFireOnHorizon() {
  for (let i = 0; i < 3; i++) {
    const bx = 520 + i * 110 - (cameraX * 0.08) % 400;
    const by = H - 42;
    const flicker = Math.sin(frameCount * 0.18 + i * 2) * 5;
    ctx.save();
    ctx.shadowColor = '#ff4500';
    ctx.shadowBlur = 30;
    const fg = ctx.createRadialGradient(bx, by, 0, bx, by - 18, 22);
    fg.addColorStop(0, '#ffcc00');
    fg.addColorStop(0.4, '#ff4500');
    fg.addColorStop(1, 'transparent');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(bx, by, 14, 22 + flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ─── Screens ─────────────────────────────────────────────────────────────────
function drawTitleScreen() {
  drawSky();
  drawMoon();
  drawFireOnHorizon();

  // ground silhouette
  ctx.fillStyle = C.ground;
  ctx.fillRect(0, H - 40, W, 40);

  // title text
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ff6a00';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 52px Courier New';
  ctx.fillText('SUNSET RUN', W / 2, H / 2 - 40);

  ctx.font = '18px Courier New';
  ctx.fillStyle = '#ff8c40';
  ctx.shadowBlur = 12;
  ctx.fillText('Arrow Keys / WASD to move   Space to jump', W / 2, H / 2 + 10);

  ctx.font = 'bold 20px Courier New';
  ctx.fillStyle = '#ffcc88';
  ctx.shadowBlur = 20;
  const blink = Math.floor(frameCount / 30) % 2 === 0;
  if (blink) ctx.fillText('PRESS SPACE TO START', W / 2, H / 2 + 50);

  ctx.restore();
}

function drawDeadScreen() {
  ctx.save();
  ctx.fillStyle = '#00000088';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ff2200';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ff5533';
  ctx.font = 'bold 44px Courier New';
  ctx.fillText(lives > 0 ? 'YOU FELL...' : 'GAME OVER', W / 2, H / 2 - 20);
  ctx.font = '18px Courier New';
  ctx.fillStyle = '#ffaa55';
  ctx.shadowBlur = 10;
  ctx.fillText(lives > 0 ? `Lives remaining: ${lives}` : 'No lives left', W / 2, H / 2 + 20);
  const blink = Math.floor(frameCount / 30) % 2 === 0;
  if (blink) ctx.fillText('SPACE to continue', W / 2, H / 2 + 55);
  ctx.restore();
}

function drawWinScreen() {
  ctx.save();
  ctx.fillStyle = '#00000088';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffcc55';
  ctx.font = 'bold 44px Courier New';
  ctx.fillText('STAGE CLEAR!', W / 2, H / 2 - 20);
  ctx.font = '20px Courier New';
  ctx.fillStyle = '#ff9933';
  ctx.shadowBlur = 14;
  ctx.fillText(`Score: ${score}`, W / 2, H / 2 + 18);
  const blink = Math.floor(frameCount / 30) % 2 === 0;
  if (blink) {
    ctx.font = '18px Courier New';
    ctx.fillStyle = '#ffddaa';
    ctx.fillText('SPACE to play again', W / 2, H / 2 + 55);
  }
  ctx.restore();
}

// ─── Main render ─────────────────────────────────────────────────────────────
function draw() {
  if (gameState === 'title') { drawTitleScreen(); return; }

  const lv = currentLevel;

  // sky
  drawSky();

  // parallax moon
  drawMoon();

  // far background house silhouettes
  drawHouse(300, H - 40);
  drawHouse(1200, H - 40);
  drawHouse(2100, H - 40);

  // mid silhouette trees
  drawSilhouetteTrees();

  // horizon fire
  drawFireOnHorizon();

  // ground platforms
  drawGround(lv);

  // flag
  drawFlag(lv);

  // coins
  drawCoins(lv);

  // enemies
  lv.enemies.forEach(e => drawEnemy(e));

  // player
  drawPlayer();

  // particles
  drawParticles();

  // overlays
  if (gameState === 'dead') drawDeadScreen();
  if (gameState === 'win')  drawWinScreen();
}

// ─── Loop ────────────────────────────────────────────────────────────────────
function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

loop();
