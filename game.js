const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

const coinsEl = document.getElementById('coins');
const livesEl = document.getElementById('lives');
const timerEl = document.getElementById('timer');
const levelEl = document.getElementById('level');
const scoreEl = document.getElementById('score');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayText = document.getElementById('overlay-text');

const GRAVITY = 0.7;
const JUMP = -13;
const SPEED = 4.5;
const TILE = 32;

const keys = {};
let state = 'playing'; // playing | dead | gameover | win | paused
let currentLevel = 0;
let coins = 0;
let lives = 3;
let score = 0;
let timeLeft = 300;
let timerAccum = 0;
let camera = 0;
let level = null;

const player = {
    x: 50, y: 400, w: 28, h: 40,
    vx: 0, vy: 0, onGround: false,
    facing: 1,
    big: false,
    fire: false,
    starTime: 0,
    invuln: 0,
    crouching: false,
    fireCooldown: 0,
};

let entities = [];
let fireballs = [];
let particles = [];

document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'r' && (state === 'gameover' || state === 'win')) resetGame();
    if (k === 'r' && state === 'dead') respawn();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    // Огонь
    if (k === 'x' && player.fire && player.fireCooldown <= 0) shootFireball();
});
document.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// === Коллизии ===
function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
}

// === Загрузка уровня ===
function loadLevel(index) {
    currentLevel = index;
    const data = LEVELS[index];
    level = JSON.parse(JSON.stringify(data));
    level.blocks = [];      // кирпичи и ?-блоки
    level.platforms = [];   // падающие и обычные платформы
    level.pipes = data.pipes || [];
    level.flag = data.flag;

    // Разворачиваем блоки
    for (const p of data.platforms) {
        if (p.type === 'brick' || p.type === 'question') {
            level.blocks.push({ ...p, hit: false, item: p.item || null, bumpY: 0 });
        } else {
            level.platforms.push({ ...p, falling: false, fallVy: 0 });
        }
    }

    entities = [];
    for (const e of data.enemies) {
        const base = { x: e.x, y: e.y, w: 32, h: 32, vx: 0, vy: 0, alive: true, type: e.type, ...e };
        if (e.type === 'goomba') { base.vx = -1.2; }
        if (e.type === 'koopa') { base.vx = -1.0; base.state = 'walk'; }
        if (e.type === 'piranha') { base.w = 32; base.h = 48; base.timer = Math.random()*100; base.open = false; }
        if (e.type === 'buzzy') { base.vx = -1.5; base.vy = 0; base.patrol = true; }
        entities.push(base);
    }

    // Монеты
    level.coins = data.coins.map(c => ({ x: c.x, y: c.y, r: 12, taken: false }));

    // Игрок
    player.x = 50; player.y = 400; player.vx = 0; player.vy = 0;
    player.starTime = 0; player.invuln = 0;
    fireballs = [];
    particles = [];

    timeLeft = data.time;
    timerAccum = 0;
    camera = 0;
    levelEl.textContent = data.name;
    state = 'playing';
    overlay.classList.add('hidden');
    // Сброс не сбрасывает жизни и монеты (они глобальные)
    if (index === 0) {
        coins = 0; lives = 3; score = 0;
        coinsEl.textContent = 0; livesEl.textContent = 3; scoreEl.textContent = 0;
    }
    updateHUD();
}

// === HUD ===
function updateHUD() {
    coinsEl.textContent = coins;
    livesEl.textContent = lives;
    timerEl.textContent = Math.ceil(timeLeft);
    scoreEl.textContent = score;
}

// === Игрок ===
function updatePlayer() {
    if (state !== 'playing') return;

    const speed = player.crouching ? 0 : SPEED;
    player.vx = 0;
    if (keys['arrowleft'] || keys['a']) { player.vx = -speed; player.facing = -1; }
    if (keys['arrowright'] || keys['d']) { player.vx = speed; player.facing = 1; }

    // Присесть (большой)
    player.crouching = player.big && (keys['arrowdown'] || keys['s']) && player.onGround;

    // Прыжок
    if ((keys[' '] || keys['arrowup'] || keys['w']) && player.onGround) {
        player.vy = JUMP;
        player.onGround = false;
    }

    // Гравитация
    player.vy += GRAVITY;
    if (player.vy > 18) player.vy = 18;

    // Движение X
    player.x += player.vx;
    resolveX();

    // Движение Y
    player.onGround = false;
    player.y += player.vy;
    resolveY();

    // Границы уровня
    if (player.x < 0) player.x = 0;
    if (player.x + player.w > level.width) player.x = level.width - player.w;

    // Падение
    if (player.y > H + 100) {
        loseLife();
    }

    // Таймеры
    if (player.starTime > 0) player.starTime--;
    if (player.invuln > 0) player.invuln--;
    if (player.fireCooldown > 0) player.fireCooldown--;

    // Финиш
    if (level.flag && overlap(player, { x: level.flag.x - 10, y: level.flag.y, w: 30, h: level.flag.h })) {
        winLevel();
    }
}

function resolveX() {
    // Земля
    for (const g of level.ground) {
        if (overlap(player, g)) {
            if (player.vx > 0) player.x = g.x - player.w;
            if (player.vx < 0) player.x = g.x + g.w;
        }
    }
    // Блоки
    for (const b of level.blocks) {
        if (overlap(player, b)) {
            if (player.vx > 0) player.x = b.x - player.w;
            if (player.vx < 0) player.x = b.x + b.w;
        }
    }
    // Платформы
    for (const p of level.platforms) {
        if (overlap(player, p)) {
            if (player.vx > 0) player.x = p.x - player.w;
            if (player.vx < 0) player.x = p.x + p.w;
        }
    }
    // Трубы
    for (const p of level.pipes) {
        if (overlap(player, p)) {
            if (player.vx > 0) player.x = p.x - player.w;
            if (player.vx < 0) player.x = p.x + p.w;
        }
    }
}

function resolveY() {
    const solids = [...level.ground, ...level.blocks, ...level.platforms, ...level.pipes];
    for (const s of solids) {
        if (overlap(player, s)) {
            if (player.vy > 0) {
                player.y = s.y - player.h;
                player.vy = 0;
                player.onGround = true;
            } else if (player.vy < 0) {
                player.y = s.y + s.h;
                player.vy = 0;
                // Удар по блоку снизу
                if (level.blocks.includes(s)) hitBlock(s);
            }
        }
    }
}

function hitBlock(b) {
    if (b.hit) return;
    b.bumpY = -8;
    if (b.type === 'brick') {
        if (player.big) {
            b.hit = true;
            spawnParticles(b.x + 16, b.y + 16, 8, '#c2410c');
            score += 50;
        }
    } else if (b.type === 'question') {
        b.hit = true;
        if (b.item) spawnItem(b);
        else {
            coins++;
            score += 200;
            if (coins >= 100) { coins -= 100; lives++; }
        }
    }
    updateHUD();
}

function spawnItem(block) {
    const item = {
        x: block.x, y: block.y - 32, w: 28, h: 28,
        vx: 0, vy: -4, type: block.item, onGround: false, taken: false
    };
    entities.push({ ...item, type: 'item_' + block.item });
}

function spawnParticles(x, y, n, color) {
    for (let i = 0; i < n; i++) {
        particles.push({
            x, y, vx: (Math.random()-0.5)*8, vy: -Math.random()*8 - 2,
            life: 30, color, size: 4
        });
    }
}

// === Враги ===
function updateEnemies() {
    for (const e of entities) {
        if (!e.alive) continue;
        if (e.type === 'goomba' || e.type === 'koopa' || e.type === 'shell') {
            updateWalker(e);
        } else if (e.type === 'piranha') {
            updatePiranha(e);
        } else if (e.type === 'buzzy') {
            updateBuzzy(e);
        } else if (e.type.startsWith('item_')) {
            updateItem(e);
        }
        // Столкновение с игроком
        if (e.type !== 'item_mushroom' && e.type !== 'item_flower' && e.type !== 'item_star') {
            if (player.invuln <= 0 && overlap(player, e)) {
                if (player.starTime > 0) {
                    e.alive = false;
                    score += 100;
                } else if (player.vy > 0 && player.y + player.h - player.vy <= e.y + 10) {
                    stompEnemy(e);
                } else {
                    hurtPlayer();
                }
            }
        }
    }
}

function stompEnemy(e) {
    if (e.type === 'goomba') {
        e.alive = false;
        player.vy = JUMP * 0.6;
        score += 100;
        spawnParticles(e.x + 16, e.y + 16, 6, '#8b4513');
    } else if (e.type === 'koopa') {
        if (e.state === 'walk') {
            e.state = 'shell';
            e.type = 'shell';
            e.w = 28; e.h = 24;
            e.vx = 0;
            player.vy = JUMP * 0.6;
            score += 100;
        } else if (e.state === 'shell') {
            // Пинаем панцирь
            e.vx = player.facing * 8;
            e.state = 'moving
