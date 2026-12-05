(function() {
'use strict';

// ========== Инициализация ==========
const canvas = document.getElementById('gameCanvas');
if (!canvas) { alert('Canvas не найден!'); return; }
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

const $ = id => document.getElementById(id);
const coinsEl = $('coins'), livesEl = $('lives'), timerEl = $('timer');
const levelEl = $('level'), scoreEl = $('score');
const overlay = $('overlay'), overlayTitle = $('overlay-title'), overlayText = $('overlay-text');

// Проверка зависимостей
if (!window.Sprites) { console.error('sprites.js не загружен!'); }
if (!window.LEVELS) { console.error('levels.js не загружен!'); }

const GRAVITY = 0.7;
const JUMP = -13;
const SPEED = 4.5;

const keys = {};
let state = 'playing';
let currentLevel = 0;
let coins = 0, lives = 3, score = 0;
let timeLeft = 300, timerAccum = 0;
let camera = 0;
let level = null;
let entities = [];
let fireballs = [];
let particles = [];

const player = {
    x: 50, y: 400, w: 28, h: 40,
    vx: 0, vy: 0, onGround: false,
    facing: 1, big: false, fire: false,
    starTime: 0, invuln: 0, crouching: false, fireCooldown: 0,
};

// ========== Управление ==========
document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'r') {
        if (state === 'gameover' || state === 'win') resetGame();
        else if (state === 'dead') respawn();
    }
    if ([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k)) e.preventDefault();
    if (k === 'x' && player.fire && player.fireCooldown <= 0 && state === 'playing') shootFireball();
});
document.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// ========== Утилиты ==========
function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
}

function getSolids() {
    if (!level) return [];
    return [...level.ground, ...level.blocks, ...level.platforms, ...level.pipes];
}

// ========== Загрузка уровня ==========
function loadLevel(index) {
    try {
        currentLevel = index;
        const data = window.LEVELS[index];
        if (!data) throw new Error('Уровень ' + index + ' не найден');
        level = JSON.parse(JSON.stringify(data));
        level.blocks = [];
        level.platforms = [];
        level.pipes = data.pipes || [];
        level.flag = data.flag;

        for (const p of data.platforms) {
            if (p.type === 'brick' || p.type === 'question') {
                level.blocks.push({ ...p, hit: false, item: p.item || null, bumpY: 0 });
            } else {
                level.platforms.push({ ...p, falling: false, fallVy: 0 });
            }
        }

        entities = [];
        for (const e of data.enemies) {
            const base = { ...e, w: 32, h: 32, vx: 0, vy: 0, alive: true, onGround: false };
            if (e.type === 'goomba') base.vx = -1.2;
            if (e.type === 'koopa') { base.vx = -1.0; base.state = 'walk'; }
            if (e.type === 'piranha') { base.w = 32; base.h = 48; base.timer = Math.random()*100; base.open = false; }
            if (e.type === 'buzzy') { base.vx = -1.5; base.patrol = true; }
            entities.push(base);
        }

        level.coins = data.coins.map(c => ({ x: c.x, y: c.y, r: 12, taken: false }));

        player.x = 50; player.y = 400; player.vx = 0; player.vy = 0;
        player.starTime = 0; player.invuln = 0;
        fireballs = [];
        particles = [];
        timeLeft = data.time;
        timerAccum = 0;
        camera = 0;
        state = 'playing';

        if (index === 0) {
            coins = 0; lives = 3; score = 0;
        }

        levelEl.textContent = data.name;
        overlay.classList.add('hidden');
        updateHUD();
        console.log('✅ Уровень загружен:', data.name);
    } catch (err) {
        console.error('❌ Ошибка загрузки уровня:', err);
        alert('Ошибка загрузки уровня: ' + err.message);
    }
}

function updateHUD() {
    coinsEl.textContent = coins;
    livesEl.textContent = lives;
    timerEl.textContent = Math.max(0, Math.ceil(timeLeft));
    scoreEl.textContent = score;
}

// ========== Игрок ==========
function updatePlayer() {
    if (state !== 'playing' || !level) return;

    const speed = player.crouching ? 0 : SPEED;
    player.vx = 0;
    if (keys['arrowleft'] || keys['a']) { player.vx = -speed; player.facing = -1; }
    if (keys['arrowright'] || keys['d']) { player.vx = speed; player.facing = 1; }

    player.crouching = player.big && (keys['arrowdown'] || keys['s']) && player.onGround;

    if ((keys[' '] || keys['arrowup'] || keys['w']) && player.onGround) {
        player.vy = JUMP;
        player.onGround = false;
    }

    player.vy += GRAVITY;
    if (player.vy > 18) player.vy = 18;

    // X
    player.x += player.vx;
    for (const s of getSolids()) {
        if (overlap(player, s)) {
            if (player.vx > 0) player.x = s.x - player.w;
            else if (player.vx < 0) player.x = s.x + s.w;
        }
    }

    // Y
    player.onGround = false;
    player.y += player.vy;
    for (const s of getSolids()) {
        if (overlap(player, s)) {
            if (player.vy > 0) {
                player.y = s.y - player.h;
                player.vy = 0;
                player.onGround = true;
            } else if (player.vy < 0) {
                player.y = s.y + s.h;
                player.vy = 0;
                if (level.blocks.includes(s)) hitBlock(s);
            }
        }
    }

    if (player.x < 0) player.x = 0;
    if (player.x + player.w > level.width) player.x = level.width - player.w;
    if (player.y > H + 100) loseLife();

    if (player.starTime > 0) player.starTime--;
    if (player.invuln > 0) player.invuln--;
    if (player.fireCooldown > 0) player.fireCooldown--;

    if (level.flag && overlap(player, { x: level.flag.x - 10, y: level.flag.y, w: 30, h: level.flag.h })) {
        winLevel();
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
    entities.push({
        x: block.x, y: block.y - 32, w: 28, h: 28,
        vx: 0, vy: -4, type: 'item_' + block.item, alive: true, taken: false, onGround: false
    });
}

function spawnParticles(x, y, n, color) {
    for (let i = 0; i < n; i++) {
        particles.push({ x, y, vx: (Math.random()-0.5)*8, vy: -Math.random()*8-2, life: 30, color, size: 4 });
    }
}

// ========== Враги ==========
function updateEnemies() {
    if (!level) return;
    for (const e of entities) {
        if (!e.alive) continue;
        if (e.type === 'goomba' || e.type === 'koopa' || e.type === 'shell') updateWalker(e);
        else if (e.type === 'piranha') updatePiranha(e);
        else if (e.type === 'buzzy') updateBuzzy(e);
        else if (e.type.startsWith && e.type.startsWith('item_')) updateItem(e);

        if (e.alive && !e.type.startsWith('item_') && player.invuln <= 0 && overlap(player, e)) {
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

function stompEnemy(e) {
    if (e.type === 'goomba') {
        e.alive = false;
        player.vy = JUMP * 0.6;
        score += 100;
        spawnParticles(e.x + 16, e.y + 16, 6, '#8b4513');
    } else if (e.type === 'koopa') {
        if (e.state === 'walk') {
            e.state = 'shell'; e.type = 'shell';
            e.w = 28; e.h = 24; e.vx = 0;
            player.vy = JUMP * 0.6;
            score += 100;
        } else {
            e.vx = player.facing * 8; e.state = 'moving';
            player.vy = JUMP * 0.4;
        }
    } else if (e.type === 'shell') {
        if (e.state === 'moving') { e.vx = 0; e.state = 'shell'; }
        else { e.vx = player.facing * 8; e.state = 'moving'; }
        player.vy = JUMP * 0.4;
    } else {
        hurtPlayer();
    }
}

function updateWalker(e) {
    e.vy += GRAVITY;
    if (e.vy > 15) e.vy = 15;

    e.x += e.vx;
    for (const s of getSolids()) {
        if (overlap(e, s)) {
            if (e.vx > 0) e.x = s.x - e.w;
            else e.x = s.x + s.w;
            e.vx *= -1;
        }
    }

    e.onGround = false;
    e.y += e.vy;
    for (const s of getSolids()) {
        if (overlap(e, s)) {
            if (e.vy > 0) { e.y = s.y - e.h; e.vy = 0; e.onGround = true; }
            else if (e.vy < 0) { e.y = s.y + s.h; e.vy = 0; }
        }
    }

    if (e.type === 'shell' && e.state === 'moving') {
        for (const o of entities) {
            if (o === e || !o.alive || (o.type.startsWith && o.type.startsWith('item_'))) continue;
            if (overlap(e, o)) {
                o.alive = false;
                spawnParticles(o.x + 16, o.y + 16, 6, '#dc2626');
                score += 100;
            }
        }
    }

    if (e.y > H + 100) e.alive = false;
}

function updatePiranha(e) {
    e.timer++;
    const cx = e.pipeX !== undefined ? e.pipeX + 16 : e.x + 16;
    const dist = Math.abs((player.x + player.w/2) - cx);
    const baseY = e.pipeX !== undefined ? 416 : 400;
    const show = dist > 60 && (e.timer % 200) < 120;
    if (show) { e.y = Math.max(e.y - 0.5, baseY - 48); e.open = true; }
    else { e.y = Math.min(e.y + 0.5, baseY + 32); e.open = false; }
}

function updateBuzzy(e) {
    e.vy += GRAVITY * 0.3;
    e.y += e.vy;
    e.x += e.vx;
    if (e.patrol) e.vx *= -1;
    if (e.y > H + 100) e.alive = false;
}

function updateItem(e) {
    if (e.taken) return;
    e.vy += GRAVITY;
    e.y += e.vy;
    e.x += e.vx;
    for (const s of getSolids()) {
        if (overlap(e, s)) {
            if (e.vy > 0) { e.y = s.y - e.h; e.vy = 0; }
            else if (e.vy < 0) { e.y = s.y + s.h; e.vy = 0; }
        }
    }
    if (overlap(player, e)) {
        e.taken = true; e.alive = false;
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

// ========== Огонь ==========
function shootFireball() {
    player.fireCooldown = 20;
    fireballs.push({
        x: player.x + player.w/2, y: player.y + player.h/2,
        vx: player.facing * 8, vy: 0, r: 8, dead: false
    });
}

function updateFireballs() {
    for (const f of fireballs) {
        f.vy += GRAVITY * 0.6;
        f.x += f.vx;
        f.y += f.vy;
        for (const s of getSolids()) {
            const box = { x: f.x-f.r, y: f.y-f.r, w: f.r*2, h: f.r*2 };
            if (overlap(box, s)) {
                if (f.vy > 0) { f.y = s.y - f.r; f.vy = -6; }
                else { f.y = s.y + s.h + f.r; f.vy = 0; }
            }
        }
        for (const e of entities) {
            if (!e.alive || (e.type.startsWith && e.type.startsWith('item_'))) continue;
            if (overlap({x:f.x-f.r, y:f.y-f.r, w:f.r*2, h:f.r*2}, e)) {
                e.alive = false;
                spawnParticles(e.x+16, e.y+16, 8, '#fb923c');
                score += 200;
                f.dead = true;
            }
        }
        if (f.x < camera - 100 || f.x > camera + W + 100 || f.y > H) f.dead = true;
    }
    fireballs = fireballs.filter(f => !f.dead);
}

// ========== Урон ==========
function hurtPlayer() {
    if (player.invuln > 0 || player.starTime > 0) return;
    if (player.fire) { player.fire = false; player.invuln = 90; }
    else if (player.big) { player.big = false; player.h = 40; player.y += 16; player.invuln = 90; }
    else loseLife();
}

function loseLife() {
    lives--;
    updateHUD();
    state = 'dead';
    overlayTitle.textContent = '💀';
    overlayText.textContent = 'Нажмите R для продолжения';
    overlay.classList.remove('hidden');
    if (lives <= 0) {
        state = 'gameover';
        overlayTitle.textContent = '💀 Game Over';
        overlayText.textContent = 'Очки: ' + score + ' · Нажмите R';
    }
}

function respawn() {
    if (lives <= 0) { resetGame(); return; }
    loadLevel(currentLevel);
}

function winLevel() {
    state = 'win';
    if (currentLevel < window.LEVELS.length - 1) {
        overlayTitle.textContent = '🏁 Уровень пройден!';
        overlayText.textContent = 'Очки: ' + score + ' · Нажмите R';
        overlay.classList.remove('hidden');
        setTimeout(() => { if (state === 'win') loadLevel(currentLevel + 1); }, 1500);
    } else {
        overlayTitle.textContent = '🏆 ПОБЕДА!';
        overlayText.textContent = 'Счёт: ' + score + ' · Нажмите R';
        overlay.classList.remove('hidden');
    }
}

function resetGame() { loadLevel(0); }

// ========== Update ==========
function update() {
    if (state !== 'playing' || !level) return;
    updatePlayer();
    updateEnemies();
    updateFireballs();

    for (const p of level.platforms) {
        if (p.type === 'falling') {
            if (player.onGround && overlap(player, { x: p.x, y: p.y-2, w: p.w, h: 4 })) p.falling = true;
            if (p.falling) { p.fallVy += 0.5; p.y += p.fallVy; }
        }
        if (p.type === 'spring' && player.vy > 0 && overlap(player, { x: p.x, y: p.y-6, w: p.w, h: 8 })) {
            player.vy = JUMP * 1.8;
            player.onGround = false;
        }
    }

    for (const c of level.coins) {
        if (c.taken) continue;
        if (Math.hypot((player.x+player.w/2)-c.x, (player.y+player.h/2)-c.y) < c.r + 18) {
            c.taken = true;
            coins++;
            score += 50;
            if (coins >= 100) { coins -= 100; lives++; }
            updateHUD();
        }
    }

    for (const b of level.blocks) if (b.bumpY < 0) b.bumpY = Math.min(0, b.bumpY + 1);

    for (const p of particles) { p.vy += 0.4; p.x += p.vx; p.y += p.vy; p.life--; }
    particles = particles.filter(p => p.life > 0);

    timerAccum += 1/60;
    if (timerAccum >= 1) {
        timerAccum = 0;
        timeLeft--;
        updateHUD();
        if (timeLeft <= 0) { timeLeft = 0; loseLife(); }
    }

    const targetCam = player.x - W/2 + player.w/2;
    camera += (targetCam - camera) * 0.1;
    camera = Math.max(0, Math.min(camera, level.width - W));
}

// ========== Draw ==========
function draw() {
    // Фон
    if (level && level.theme === 'underground') {
        ctx.fillStyle = '#111';
    } else {
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#5c94fc');
        grad.addColorStop(1, '#a8d8ff');
        ctx.fillStyle = grad;
    }
    ctx.fillRect(0, 0, W, H);

    if (!level) return;

    ctx.save();
    ctx.translate(-Math.floor(camera), 0);

    if (level.theme === 'day') {
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 5; i++) drawCloud(200 + i*600 - (camera*0.3)%600, 80 + (i%2)*40);
    }

    for (const g of level.ground) {
        ctx.fillStyle = level.theme === 'underground' ? '#333' : '#8b4513';
        ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.fillStyle = level.theme === 'underground' ? '#555' : '#3cb043';
        ctx.fillRect(g.x, g.y, g.w, 8);
    }

    for (const b of level.blocks) {
        if (b.hit && b.type === 'brick') continue;
        const by = b.y + b.bumpY;
        if (b.type === 'question' && !b.hit) {
            ctx.fillStyle = '#fbbf24'; ctx.fillRect(b.x, by, b.w, b.h);
            ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
            ctx.strokeRect(b.x+1, by+1, b.w-2, b.h-2);
            ctx.fillStyle = '#fff'; ctx.font = 'bold 22px monospace';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('?', b.x + b.w/2, by + b.h/2 + 1);
        } else {
            ctx.fillStyle = b.hit ? '#6b7280' : '#c2410c';
            ctx.fillRect(b.x, by, b.w, b.h);
            ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2;
            ctx.strokeRect(b.x+1, by+1, b.w-2, b.h-2);
        }
    }

    for (const p of level.platforms) {
        if (p.type === 'brick') {
            ctx.fillStyle = '#c2410c'; ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2; ctx.strokeRect(p.x, p.y, p.w, p.h);
        } else if (p.type === 'falling') {
            ctx.fillStyle = p.falling ? '#9ca3af' : '#eab308';
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.strokeRect(p.x, p.y, p.w, p.h);
        } else if (p.type === 'spring') {
            ctx.fillStyle = '#dc2626'; ctx.fillRect(p.x+4, p.y+p.h-8, p.w-8, 8);
            ctx.fillStyle = '#999';
            for (let i = 0; i < 3; i++) ctx.fillRect(p.x+6, p.y+4+i*7, p.w-12, 3);
            ctx.fillStyle = '#dc2626'; ctx.fillRect(p.x+4, p.y, p.w-8, 6);
        }
    }

    for (const p of level.pipes) {
        ctx.fillStyle = '#15803d'; ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#166534'; ctx.fillRect(p.x-4, p.y, p.w+8, 16);
        ctx.fillStyle = '#22c55e'; ctx.fillRect(p.x, p.y+4, p.w, 4);
    }

    for (const c of level.coins) if (!c.taken) Sprites.coin(ctx, c.x, c.y, c.r);

    if (level.flag) Sprites.flag(ctx, level.flag.x, level.flag.y, level.flag.w, level.flag.h);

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

    for (const f of fireballs) Sprites.fireball(ctx, f.x, f.y, f.r);

    for (const p of particles) {
        ctx.globalAlpha = p.life / 30;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x-p.size/2, p.y-p.size/2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    if (player.invuln <= 0 || Math.floor(player.invuln/4) % 2 === 0) {
        Sprites.mario(ctx, player.x, player.y, player.w, player.h, player.facing,
            !player.big, player.fire, player.starTime > 0);
    }

    ctx.restore();
}

function drawCloud(x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI*2);
    ctx.arc(x+25, y, 25, 0, Math.PI*2);
    ctx.arc(x+50, y, 20, 0, Math.PI*2);
    ctx.fill();
}

// ========== Цикл ==========
function loop() {
    try {
        update();
        draw();
    } catch (err) {
        console.error('❌ Ошибка в цикле:', err);
    }
    requestAnimationFrame(loop);
}

// ========== Старт ==========
console.log('🎮 Mario game initializing...');
loadLevel(0);
loop();
console.log('🎮 Mario game started!');

})();
