// Все спрайты рисуются примитивами для простоты и скорости
const Sprites = {
    // Марио: small=true маленький, fire=true огненный, star=мигающий
    mario(ctx, x, y, w, h, facing = 1, small = true, fire = false, star = false) {
        const skin = '#f4c28c';
        const hat = star ? (Math.floor(Date.now()/80)%2 ? '#fff' : '#d62828') : (fire ? '#fff' : '#d62828');
        const shirt = star ? (Math.floor(Date.now()/80)%2 ? '#d62828' : '#fff') : (fire ? '#fff' : '#d62828');
        const overall = star ? '#fff' : (fire ? '#d62828' : '#1d4ed8');

        if (small) {
            // Шапка
            ctx.fillStyle = hat;
            ctx.fillRect(x + 4, y, w - 8, 8);
            ctx.fillRect(x + (facing > 0 ? w - 2 : -4), y + 6, 6, 3);
            // Лицо
            ctx.fillStyle = skin;
            ctx.fillRect(x + 4, y + 8, w - 8, 10);
            // Глаз
            ctx.fillStyle = '#000';
            ctx.fillRect(facing > 0 ? x + w - 10 : x + 6, y + 11, 3, 4);
            // Усы
            ctx.fillStyle = '#3b1f0f';
            ctx.fillRect(facing > 0 ? x + w - 12 : x + 4, y + 15, 8, 2);
            // Рубашка
            ctx.fillStyle = shirt;
            ctx.fillRect(x + 2, y + 18, w - 4, 10);
            // Комбинезон
            ctx.fillStyle = overall;
            ctx.fillRect(x + 2, y + 24, w - 4, 12);
            // Ноги
            ctx.fillStyle = '#3b1f0f';
            ctx.fillRect(x + 2, y + h - 4, 10, 4);
            ctx.fillRect(x + w - 12, y + h - 4, 10, 4);
        } else {
            // Большой Марио
            ctx.fillStyle = hat;
            ctx.fillRect(x + 4, y, w - 8, 12);
            ctx.fillRect(x + (facing > 0 ? w - 2 : -4), y + 9, 6, 4);
            ctx.fillStyle = skin;
            ctx.fillRect(x + 4, y + 12, w - 8, 14);
            ctx.fillStyle = '#000';
            ctx.fillRect(facing > 0 ? x + w - 12 : x + 8, y + 16, 4, 5);
            ctx.fillStyle = '#3b1f0f';
            ctx.fillRect(facing > 0 ? x + w - 14 : x + 6, y + 21, 10, 3);
            ctx.fillStyle = shirt;
            ctx.fillRect(x + 2, y + 26, w - 4, 14);
            ctx.fillStyle = overall;
            ctx.fillRect(x + 2, y + 36, w - 4, 20);
            ctx.fillStyle = '#3b1f0f';
            ctx.fillRect(x + 2, y + h - 6, 14, 6);
            ctx.fillRect(x + w - 16, y + h - 6, 14, 6);
        }
    },

    goomba(ctx, x, y, w, h) {
        ctx.fillStyle = '#8b4513';
        ctx.beginPath();
        ctx.ellipse(x + w/2, y + h/2, w/2, h/2, 0, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(x + 6, y + 8, 8, 10);
        ctx.fillRect(x + w - 14, y + 8, 8, 10);
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 8, y + 10, 4, 6);
        ctx.fillRect(x + w - 12, y + 10, 4, 6);
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 2, y + h - 4, 10, 4);
        ctx.fillRect(x + w - 12, y + h - 4, 10, 4);
    },

    koopa(ctx, x, y, w, h, facing = 1) {
        // Панцирь
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(x + w/2, y + h/2 + 2, w/2, h/2 - 4, 0, 0, Math.PI*2);
        ctx.fill();
        // Полоски
        ctx.strokeStyle = '#166534';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + w/2, y + 4);
        ctx.lineTo(x + w/2, y + h - 4);
        ctx.stroke();
        // Голова
        ctx.fillStyle = '#fde047';
        const hx = facing > 0 ? x + w - 10 : x - 2;
        ctx.fillRect(hx, y + 4, 12, 10);
        // Глаз
        ctx.fillStyle = '#000';
        ctx.fillRect(facing > 0 ? hx + 6 : hx + 2, y + 7, 3, 4);
        // Ноги
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x + 4, y + h - 4, 6, 4);
        ctx.fillRect(x + w - 10, y + h - 4, 6, 4);
    },

    shell(ctx, x, y, w, h) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(x + w/2, y + h/2, w/2, h/2, 0, 0, Math.PI*2);
        ctx.fill();
        ctx.strokeStyle = '#166534';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x + w/2, y + h/2, w/2 - 4, h/2 - 4, 0, 0, Math.PI*2);
        ctx.stroke();
    },

    piranha(ctx, x, y, w, h, open) {
        // Стебель
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(x + w/2 - 3, y + h/2, 6, h/2);
        // Голова
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.ellipse(x + w/2, y + h/3, w/2, h/3, 0, 0, Math.PI*2);
        ctx.fill();
        // Пасть
        if (open) {
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.ellipse(x + w/2, y + h/3, w/3, h/6, 0, 0, Math.PI*2);
            ctx.fill();
        }
        // Белые точки
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(x + 4, y + 6, 2, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + w - 4, y + 6, 2, 0, Math.PI*2); ctx.fill();
    },

    buzzy(ctx, x, y, w, h) {
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.ellipse(x + w/2, y + h/2, w/2, h/2, 0, 0, Math.PI*2);
        ctx.fill();
        // Крылья
        const flap = Math.sin(Date.now()/40) * 4;
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.beginPath();
        ctx.ellipse(x + w/2, y - 2 + flap, 10, 4, 0, 0, Math.PI*2);
        ctx.fill();
        // Глаза
        ctx.fillStyle = '#fff';
        ctx.fillRect(x + 4, y + 6, 5, 5);
        ctx.fillRect(x + w - 9, y + 6, 5, 5);
    },

    coin(ctx, x, y, r) {
        const pulse = 1 + Math.sin(Date.now()/200) * 0.1;
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(x, y, r * pulse, 0, Math.PI*2);
        ctx.fill();
        ctx.strokeStyle = '#b8860b';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#b8860b';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', x, y + 1);
    },

    mushroom(ctx, x, y, w, h) {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(x + w/2, y + h/3, w/2, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x + w/2, y + h/3, w/5, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(x + w/4, y + h/3, w/2, h*2/3);
    },

    flower(ctx, x, y, w, h) {
        const t = Date.now()/200;
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(x + w/2 - 2, y + h/2, 4, h/2);
        for (let i = 0; i < 4; i++) {
            const a = t + i * Math.PI/2;
            ctx.fillStyle = i % 2 ? '#dc2626' : '#fbbf24';
            ctx.beginPath();
            ctx.arc(x + w/2 + Math.cos(a)*6, y + h/3 + Math.sin(a)*6, 5, 0, Math.PI*2);
            ctx.fill();
        }
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(x + w/2, y + h/3, 4, 0, Math.PI*2);
        ctx.fill();
    },

    star(ctx, x, y, w, h) {
        const t = Date.now()/100;
        ctx.save();
        ctx.translate(x + w/2, y + h/2);
        ctx.rotate(Math.sin(t) * 0.2);
        ctx.fillStyle = ['#fbbf24','#fff','#dc2626'][Math.floor(t)%3];
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const r = i % 2 ? w/4 : w/2;
            const a = i * Math.PI/5 - Math.PI/2;
            ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    },

    fireball(ctx, x, y, r) {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(x, y, r/2, 0, Math.PI*2);
        ctx.fill();
    },

    flag(ctx, x, y, w, h) {
        ctx.fillStyle = '#ccc';
        ctx.fillRect(x, y, 4, h);
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.moveTo(x + 4, y);
        ctx.lineTo(x + 40, y + 15);
        ctx.lineTo(x + 4, y + 30);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('★', x + 14, y + 20);
    }
};
