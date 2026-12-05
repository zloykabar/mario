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
            e.state = 'moving';
            player.vy = JUMP * 0.4;
        }
    } else if (e.type === 'shell' && e.state === 'moving') {
        e.vx = 0;
        e.state = 'shell';
        player.vy = JUMP * 0.4;
    } else if (e.type === 'buzzy') {
        // На Баззи нельзя прыгать - только ранить
        hurtPlayer();
    } else if (e.type === 'piranha') {
        hurtPlayer();
    }
}

function updateWalker(e) {
    e.vy += GRAVITY;
    if (e.vy > 15) e.vy = 15;

    e.x += e.vx;
    // Коллизии по X
    for (const s of [...level.ground, ...level.blocks, ...level.platforms, ...level.pipes]) {
        if (overlap(e, s)) {
            if (e.vx > 0) e.x = s.x - e.w;
            else e.x = s.x + s.w;
            e.vx *= -1;
        }
    }

    // Y
    e.onGround = false;
    e.y += e.vy;
    for (const s of [...level.ground, ...level.blocks, ...level.platforms, ...level.pipes]) {
        if (overlap(e, s)) {
            if (e.vy > 0) {
                e.y = s.y - e.h;
                e.vy = 0;
                e.onGround = true;
            } else if (e.vy < 0) {
                e.y = s.y + s.h;
                e.vy = 0;
            }
        }
    }

    // Если панцирь движется и столкнулся с другим врагом — убиваем
    if (e.type === 'shell' && e.state === 'moving') {
        for (const other of entities) {
            if (other === e || !other.alive) continue;
            if (other.type.startsWith('item_')) continue;
            if (overlap(e, other)) {
                other.alive = false;
                spawnParticles(other.x + 16, other.y + 16, 6, '#dc2626');
                score += 100;
            }
        }
    }

    // Упал с края
    if (e.y > H + 100) e.alive = false;
}

function updatePiranha(e) {
    e.timer++;
    const cx = e.pipeX !== undefined ? e.pipeX + 16 : e.x + 16;
    const distToPlayer = Math.abs((player.x + player.w/2) - cx);
    // Не выходит, если игрок близко
    e.open = distToPlayer > 60 && (e.timer % 200) < 120;
    if (distToPlayer > 60 && (e.timer % 200) < 120) {
        e.y = Math.max(e.y - 0.5, (e.pipeX ? 416 - 48 : 400));
    } else {
        e.y = Math.min(e.y + 0.5, (e.pipeX ? 416 : 400) + 32);
    }
}

function updateBuzzy(e) {
    e.vy += GRAVITY * 0.3;
    e.y += e.vy;
    e.x += e.vx;

    // Патруль — меняем направление у края платформы
    const groundBelow = [...level.ground, ...level.blocks, ...level.platforms].some(s =>
        player.x < s.x + s.w && player.x + player.w > s.x && e.y + e.h >= s.y - 5 && e.y + e.h <= s.y + 10
    );
    if (e.patrol) {
        e.vx *= -1; // маятник над игроком
    }
    if (e.y > H + 100) e.alive = false;
}

function updateItem(e) {
    if (e.taken) return;
    e.vy += GRAVITY;
    e.y += e.vy;
    e.x += e.vx;
    for (const s of [...level.ground, ...level.blocks, ...level.platforms]) {
        if (overlap(e, s)) {
            if (e.vy > 0) { e.y = s.y - e.h; e.vy = 0; }
            else if (e.vy < 0) { e.y = s.y + s.h; e.vy = 0; }
        }
    }
    if (overlap(player, e)) {
        e.taken = true;
        e.alive = false;
        collectItem(e);
    }
    if (e.y > H + 100) e.alive = false;
}

function collectItem(e) {
    if (e.type === 'item_mushroom') {
        if (!player.big) { player.big = true; player.h = 56; player.y -= 16; }
        score += 1000;
    } else if (e.type === 'item_flower') {
        player.fire = true;
        if (!player.big) { player.big = true; player.h = 56; player.y -= 16; }
        score += 1000;
    } else if (e.type === 'item_star') {
        player.starTime = 600;
        score += 1000;
    }
    updateHUD();
}

// === Огонь ===
function shootFireball() {
    player.fireCooldown = 20;
    fireballs.push({
        x: player.x + player.w/2, y: player.y + player.h/2,
        vx: player.facing * 8, vy: 0, r: 8, bounce: 0
    });
}

function updateFireballs() {
    for (const f of fireballs) {
        f.vy += GRAVITY * 0.6;
        f.x += f.vx;
        f.y += f.vy;

        // Отскок от земли
        for (const s of [...level.ground, ...level.platforms, ...level.pipes]) {
            if (overlap({x: f.x - f.r, y: f.y - f.r, w: f.r*2, h: f.r*2}, s)) {
                if (f.vy > 0) { f.y = s.y - f.r; f.vy = -6; }
                else { f.y = s.y + s.h + f.r; f.vy = 0; }
            }
        }

        // Столкновение с врагами
        for (const e of entities) {
            if (!e.alive) continue;
            if (e.type.startsWith('item_')) continue;
            if (overlap({x: f.x - f.r, y: f.y - f.r, w: f.r*2, h: f.r*2}, e)) {
                e.alive = false;
                spawnParticles(e.x + 16, e.y + 16, 8, '#fb923c');
                score += 200;
                f.dead = true;
            }
        }

        if (f.x < camera - 100 || f.x > camera + W + 100 || f.y > H) f.dead = true;
    }
    fireballs = fireballs.filter(f => !f.dead);
}

// === Урон игроку ===
function hurtPlayer() {
    if (player.invuln > 0 || player.starTime > 0) return;
    if (player.fire) {
        player.fire = false;
        player.invuln = 90;
    } else if (player.big) {
        player.big = false;
        player.h = 40;
        player.y += 16;
        player.invuln = 90;
    } else {
        loseLife();
    }
}

function loseLife() {
    lives--;
    livesEl.textContent = lives;
    state = 'dead';
    overlayTitle.textContent = '💀';
    overlayText.textContent = 'Нажмите R для продолжения';
    overlay.classList.remove('hidden');
    if (lives <= 0) {
        state = 'gameover';
        overlayTitle.textContent = '💀 Game Over';
        overlayText.textContent = `Очки: ${score} · Нажмите R`;
    }
}

function respawn() {
    if (lives <= 0) { resetGame(); return; }
    loadLevel(currentLevel);
}

function winLevel() {
    state = 'win';
    if (currentLevel < LEVELS.length - 1) {
        overlayTitle.textContent = '🏁 Уровень пройден!';
        overlayText.textContent = `Очки: ${score} · Нажмите R для следующего уровня`;
        overlay.classList.remove('hidden');
        setTimeout(() => {
            if (state === 'win') loadLevel(currentLevel + 1);
        }, 1500);
    } else {
        overlayTitle.textContent = '🏆 ПОБЕДА!';
        overlayText.textContent = `Финальный счёт: ${score} · Нажмите R для рестарта`;
        overlay.classList.remove('hidden');
    }
}

function resetGame() {
    loadLevel(0);
}

// === Обновление ===
function update() {
    if (state === 'playing') {
        updatePlayer();
        updateEnemies();
        updateFireballs();

        // Падающие платформы
        for (const p of level.platforms) {
            if (p.type === 'falling') {
                if (player.onGround && overlap(player, { x: p.x, y: p.y - 2, w: p.w, h: 4 })) {
                    p.falling = true;
                }
                if (p.falling) {
                    p.fallVy += 0.5;
                    p.y += p.fallVy;
                }
            }
            // Пружина
            if (p.type === 'spring' && player.vy > 0 && overlap(player, { x: p.x, y: p.y - 6, w: p.w, h: 8 })) {
                player.vy = JUMP * 1.8;
                player.onGround = false;
            }
        }

        // Монеты
        for (const c of level.coins) {
            if (c.taken) continue;
            if (Math.hypot((player.x + player.w/2) - c.x, (player.y + player.h/2) - c.y) < c.r + 18) {
                c.taken = true;
                coins++;
                score += 50;
                if (coins >= 100) { coins -= 100; lives++; }
                updateHUD();
            }
        }

        // Восстановление блоков
        for (const b of level.blocks) {
            if (b.bumpY < 0) b.bumpY = Math.min(0, b.bumpY + 1);
        }

        // Частицы
        for (const p of particles) {
            p.vy += 0.4;
            p.x += p.vx;
            p.y += p.vy;
            p.life--;
        }
        particles = particles.filter(p => p.life > 0);

        // Таймер
        timerAccum += 1/60;
        if (timerAccum >= 1) {
            timerAccum = 0;
            timeLeft--;
            updateHUD();
            if (timeLeft <= 0) {
                timeLeft = 0;
                loseLife();
            }
        }

        // Камера
        const targetCam = player.x - W/2 + player.w/2;
        camera += (targetCam - camera) * 0.1;
        camera = Math.max(0, Math.min(camera, level.width - W));
    }
}

// === Отрисовка ===
function draw() {
    // Фон
    if (level.theme === 'underground') {
        ctx.fillStyle = '#111';
    } else {
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#5c94fc');
        grad.addColorStop(1, '#a8d8ff');
        ctx.fillStyle = grad;
    }
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(-Math.floor(camera), 0);

    // Облака/фон
    if (level.theme === 'day') {
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 5; i++) {
            drawCloud(200 + i * 600 - (camera * 0.3) % 600, 80 + (i % 2) * 40);
        }
    }

    // Земля
    for (const g of level.ground) {
        ctx.fillStyle = level.theme === 'underground' ? '#333' : '#8b4513';
        ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.fillStyle = level.theme === 'underground' ? '#555' : '#3cb043';
        ctx.fillRect(g.x, g.y, g.w, 8);
        ctx.fillStyle = 'rgba(0,0,0,.2)';
        for (let i = 0; i < g.w; i += 32) {
            ctx.fillRect(g.x + i, g.y + 8, 2, g.h - 8);
        }
    }

    // Блоки
    for (const b of level.blocks) {
        if (b.hit && b.type === 'brick') continue;
        const by = b.y + b.bumpY;
        if (b.type === 'question' && !b.hit) {
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(b.x, by, b.w, b.h);
            ctx.strokeStyle = '#92400e';
            ctx.lineWidth = 2;
            ctx.strokeRect(b.x + 1, by + 1, b.w - 2, b.h - 2);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 22px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', b.x + b.w/2, by + b.h/2 + 1);
        } else {
            ctx.fillStyle = b.hit ? '#6b7280' : '#c2410c';
            ctx.fillRect(b.x, by, b.w, b.h);
            ctx.strokeStyle = '#7c2d12';
            ctx.lineWidth = 2;
            ctx.strokeRect(b.x + 1, by + 1, b.w - 2, b.h - 2);
            // Кирпичный узор
            ctx.fillStyle = 'rgba(0,0,0,.2)';
            ctx.fillRect(b.x + 2, by + 14, b.w - 4, 2);
        }
    }

    // Платформы
    for (const p of level.platforms) {
        if (p.type === 'brick') {
            ctx.fillStyle = '#c2410c';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#7c2d12';
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);
        } else if (p.type === 'falling') {
            ctx.fillStyle = p.falling ? '#9ca3af' : '#eab308';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, p.y, p.w, p.h);
            if (!p.falling) {
                ctx.fillStyle = '#78350f';
                ctx.font = '10px monospace';
                ctx.textAlign = 'center';
                ctx.fillText('⚠', p.x + p.w/2, p.y + p.h/2 + 3);
            }
        } else if (p.type === 'spring') {
            // Пружина
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(p.x + 4, p.y + p.h - 8, p.w - 8, 8);
            ctx.fillStyle = '#999';
            for (let i = 0; i < 3; i++) {
                ctx.fillRect(p.x + 6, p.y + 4 + i * 7, p.w - 12, 3);
            }
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(p.x + 4, p.y, p.w - 8, 6);
        }
    }

    // Трубы
    for (const p of level.pipes) {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#166534';
        ctx.fillRect(p.x - 4, p.y, p.w + 8, 16);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(p.x, p.y + 4, p.w, 4);
        // Блик
        ctx.fillStyle = 'rgba(255,255,255,.2)';
        ctx.fillRect(p.x + 6, p.y + 16, 6, p.h - 16);
    }

    // Монеты
    for (const c of level.coins) {
        if (c.taken) continue;
        Sprites.coin(ctx, c.x, c.y, c.r);
    }

    // Финиш
    if (level.flag) Sprites.flag(ctx, level.flag.x, level.flag.y, level.flag.w, level.flag.h);

    // Враги
    for (const e of entities) {
        if (!e.alive) continue;
        if (e.type === 'goomba') Sprites.goomba(ctx, e.x, e.y, e.w, e.h);
        else if (e.type === 'koopa') Sprites.koopa(ctx, e.x, e.y, e.w, e.h, e.vx > 0 ? 1 : -1);
        else if (e.type === 'shell') Sprites.shell(ctx, e.x, e.y, e.w, e.h);
        else if (e.type === 'piranha') Sprites.piranha(ctx, e.x, e.y, e.w, e.h, e.open);
        else if (e.type === 'buzzy') Sprites.buzzy(ctx, e.x, e.y, e.w, e.h);
        else if (e.type === 'item_mushroom') Sprites.mushroom(ctx, e.x, e.y, e.w, e.h);
        else if (e.type === 'item_flower') Sprites.flower(ctx, e.x, e.y, e.w, e.h);
        else if (e.type === 'item_star') Sprites.star(ctx, e.x, e.y, e.w, e.h);
    }

    // Огненные шары
    for (const f of fireballs) Sprites.fireball(ctx, f.x, f.y, f.r);

    // Частицы
    for (const p of particles) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life / 30;
        ctx.fillRect(p.x - p.size/2, p.y - p.size/2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Игрок
    if (player.invuln <= 0 || Math.floor(player.invuln / 4) % 2 === 0) {
        Sprites.mario(ctx, player.x, player.y, player.w, player.h, player.facing,
            !player.big, player.fire, player.starTime > 0);
    }

    ctx.restore();
}

function drawCloud(x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI*2);
    ctx.arc(x + 25, y, 25, 0, Math.PI*2);
    ctx.arc(x + 50, y, 20, 0, Math.PI*2);
    ctx.fill();
}

// === Главный цикл ===
function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
}

loadLevel(0);
loop();
