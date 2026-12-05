const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const coinsEl = document.getElementById('coins');
const livesEl = document.getElementById('lives');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayText = document.getElementById('overlay-text');

const W = canvas.width;
const H = canvas.height;
const GRAVITY = 0.6;
const JUMP = -12;
const SPEED = 4.5;

const keys = {};
let gameState = 'playing'; // playing | over | win
let coins = 0;
let lives = 3;

const player = {
    x: 50, y: 300, w: 28, h: 40,
    vx: 0, vy: 0,
    onGround: false,
    facing: 1,
    invulnerable: 0
};

// Платформы (x, y, w, h)
const platforms = [
    { x: 0, y: 360, w: 400, h: 40 },
    { x: 460, y: 360, w: 340, h: 40 },
    { x: 200, y: 270, w: 120, h: 20 },
    { x: 500, y: 220, w: 100, h: 20 },
    { x: 650, y: 300, w: 100, h: 20 },
];

// Монеты
const coinItems = [
    { x: 240, y: 220, r: 12, taken: false },
    { x: 540, y: 170, r: 12, taken: false },
    { x: 700, y: 250, r: 12, taken: false },
    { x: 350, y: 320, r: 12, taken: false },
];

// Враги (гумбы)
const enemies = [
    { x: 300, y: 330, w: 28, h: 28, vx: -1.5, alive: true },
    { x: 600, y: 330, w: 28, h: 28, vx: 1.5, alive: true },
];

// Финишный флаг
const flag = { x: 760, y: 260, w: 10, h: 100 };

// --- Управление ---
document.addEventListener('keydown', e => {
    keys[e.key.toLowerCase()] = true;
    if (e.key.toLowerCase() === 'r' && gameState !== 'playing') reset();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) {
        e.preventDefault();
    }
});
document.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// --- Утилиты коллизий ---
function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
}

// --- Обновление игрока ---
function updatePlayer() {
    player.vx = 0;
    if (keys['arrowleft'] || keys['a']) { player.vx = -SPEED; player.facing = -1; }
    if (keys['arrowright'] || keys['d']) { player.vx = SPEED; player.facing = 1; }
    if ((keys[' '] || keys['arrowup'] || keys['w']) && player.onGround) {
        player.vy = JUMP;
        player.onGround = false;
    }

    // Гравитация
    player.vy += GRAVITY;

    // Движение по X
    player.x += player.vx;
    for (const p of platforms) {
        if (rectsOverlap(player, p)) {
            if (player.vx > 0) player.x = p.x - player.w;
            if (player.vx < 0) player.x = p.x + p.w;
        }
    }

    // Движение по Y
    player.onGround = false;
    player.y += player.vy;
    for (const p of platforms) {
        if (rectsOverlap(player, p)) {
            if (player.vy > 0) {
                player.y = p.y - player.h;
                player.vy = 0;
                player.onGround = true;
            } else if (player.vy < 0) {
                player.y = p.y + p.h;
                player.vy = 0;
            }
        }
    }

    // Границы мира
    if (player.x < 0) player.x = 0;
    if (player.x + player.w > W) player.x = W - player.w;

    // Падение в пропасть
    if (player.y > H) {
        lives--;
        livesEl.textContent = lives;
        if (lives <= 0) gameOver();
        else respawn();
    }

    if (player.invulnerable > 0) player.invulnerable--;
}

function respawn() {
    player.x = 50;
    player.y = 300;
    player.vx = 0;
    player.vy = 0;
    player.invulnerable = 90;
}

// --- Обновление врагов ---
function updateEnemies() {
    for (const e of enemies) {
        if (!e.alive) continue;
        e.x += e.vx;

        // Простая коллизия с землёй и краями — патрулирование
        let onPlatform = false;
        for (const p of platforms) {
            if (rectsOverlap(e, p)) {
                if (e.vx > 0) e.x = p.x + p.w - e.w;
                else e.x = p.x;
                e.vx *= -1;
                onPlatform = true;
            }
        }

        // Столкновение с игроком
        if (player.invulnerable <= 0 && rectsOverlap(player, e)) {
            // Если прыгаем сверху — враг умирает
            if (player.vy > 0 && player.y + player.h - player.vy <= e.y) {
                e.alive = false;
                player.vy = JUMP * 0.6;
            } else {
                lives--;
                livesEl.textContent = lives;
                if (lives <= 0) gameOver();
                else respawn();
            }
        }
    }
}

// --- Монеты и победа ---
function updateCoins() {
    for (const c of coinItems) {
        if (c.taken) continue;
        const dx = (player.x + player.w/2) - c.x;
        const dy = (player.y + player.h/2) - c.y;
        if (Math.hypot(dx, dy) < c.r + 20) {
            c.taken = true;
            coins++;
            coinsEl.textContent = coins;
        }
    }

    // Финиш
    if (rectsOverlap(player, flag)) {
        gameState = 'win';
        overlayTitle.textContent = '🏆 Победа!';
        overlayText.textContent = `Монет собрано: ${coins}. Нажмите R для рестарта`;
        overlay.classList.remove('hidden');
    }
}

// --- Отрисовка ---
function drawBackground() {
    // Небо
    ctx.fillStyle = '#5c94fc';
    ctx.fillRect(0, 0, W, H);

    // Облака
    ctx.fillStyle = '#fff';
    drawCloud(100, 60);
    drawCloud(500, 100);
    drawCloud(700, 50);
}

function drawCloud(x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI*2);
    ctx.arc(x+25, y, 25, 0, Math.PI*2);
    ctx.arc(x+50, y, 20, 0, Math.PI*2);
    ctx.fill();
}

function drawPlatforms() {
    for (const p of platforms) {
        // Земля/блок
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        // Травка сверху
        ctx.fillStyle = '#3cb043';
        ctx.fillRect(p.x, p.y, p.w, 8);
        // Текстура
        ctx.fillStyle = 'rgba(0,0,0,.15)';
        for (let i = 0; i < p.w; i += 20) {
            ctx.fillRect(p.x + i, p.y + 8, 2, p.h - 8);
        }
    }
}

function drawPlayer() {
    if (player.invulnerable > 0 && Math.floor(player.invulnerable / 6) % 2 === 0) return;

    const px = player.x, py = player.y, pw = player.w, ph = player.h;

    // Шапка
    ctx.fillStyle = '#d62828';
    ctx.fillRect(px + 2, py, pw - 4, 10);
    // Козырёк
    ctx.fillRect(px + (player.facing > 0 ? pw - 4 : -2), py + 8, 8, 4);

    // Лицо
    ctx.fillStyle = '#f4c28c';
    ctx.fillRect(px + 2, py + 10, pw - 4, 12);

    // Глаз
    ctx.fillStyle = '#000';
    const eyeX = player.facing > 0 ? px + pw - 10 : px + 6;
    ctx.fillRect(eyeX, py + 14, 4, 4);

    // Усы
    ctx.fillStyle = '#4b2e1e';
    ctx.fillRect(eyeX - 2, py + 18, 8, 2);

    // Рубашка
    ctx.fillStyle = '#d62828';
    ctx.fillRect(px + 2, py + 22, pw - 4, 10);

    // Комбинезон
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(px + 2, py + 30, pw - 4, 8);

    // Ноги/ботинки
    ctx.fillStyle = '#3b1f0f';
    ctx.fillRect(px + 2, py + 36, 10, 4);
    ctx.fillRect(px + pw - 12, py + 36, 10, 4);
}

function drawCoins() {
    for (const c of coinItems) {
        if (c.taken) continue;
        // Пульсирующий эффект
        const pulse = 1 + Math.sin(Date.now() / 200 + c.x) * 0.1;
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#b8860b';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Символ $
        ctx.fillStyle = '#b8860b';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', c.x, c.y + 1);
    }
}

function drawEnemies() {
    for (const e of enemies) {
        if (!e.alive) continue;
        // Тело
        ctx.fillStyle = '#8b4513';
        ctx.beginPath();
        ctx.ellipse(e.x + e.w/2, e.y + e.h/2, e.w/2, e.h/2, 0, 0, Math.PI*2);
        ctx.fill();
        // Глаза
        ctx.fillStyle = '#fff';
        ctx.fillRect(e.x + 6, e.y + 6, 6, 8);
        ctx.fillRect(e.x + e.w - 12, e.y + 6, 6, 8);
        ctx.fillStyle = '#000';
        ctx.fillRect(e.x + 8, e.y + 8, 3, 4);
        ctx.fillRect(e.x + e.w - 10, e.y + 8, 3, 4);
        // Ножки
        ctx.fillStyle = '#000';
        ctx.fillRect(e.x + 2, e.y + e.h - 4, 8, 4);
        ctx.fillRect(e.x + e.w - 10, e.y + e.h - 4, 8, 4);
    }
}

function drawFlag() {
    // Шест
    ctx.fillStyle = '#ccc';
    ctx.fillRect(flag.x, flag.y, 4, flag.h);
    // Флаг
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(flag.x + 4, flag.y);
    ctx.lineTo(flag.x + 40, flag.y + 15);
    ctx.lineTo(flag.x + 4, flag.y + 30);
    ctx.closePath();
    ctx.fill();
    // Звезда
    ctx.fillStyle = '#fff';
    ctx.font = '12px monospace';
    ctx.fillText('★', flag.x + 12, flag.y + 20);
}

// --- Главный цикл ---
function loop() {
    if (gameState === 'playing') {
        updatePlayer();
        updateEnemies();
        updateCoins();
    }

    drawBackground();
    drawPlatforms();
    drawCoins();
    drawEnemies();
    drawFlag();
    drawPlayer();

    requestAnimationFrame(loop);
}

// --- Game Over / Reset ---
function gameOver() {
    gameState = 'over';
    overlayTitle.textContent = '💀 Game Over';
    overlayText.textContent = 'Нажмите R для рестарта';
    overlay.classList.remove('hidden');
}

function reset() {
    gameState = 'playing';
    coins = 0; lives = 3;
    coinsEl.textContent = '0';
    livesEl.textContent = '3';
    player.x = 50; player.y = 300;
    player.vx = 0; player.vy = 0;
    player.invulnerable = 0;
    enemies.forEach(e => e.alive = true);
    coinItems.forEach(c => c.taken = false);
    overlay.classList.add('hidden');
}

loop();
