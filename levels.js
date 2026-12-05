// Формат: тайлы рисуются по сетке 32px
// Символы: X=земля, B=кирпич(разбиваемый), ?=блок с бонусом, C=монета, P=труба,
// G=гумба, K=купа, R=пиранья, BZ=баззи, F=финиш, S=звезда-бонус, M=гриб, L=цветок,
// SP=пружина, FA=падающая платформа, W=вода-яма (пропасть)

const TILE = 32;

const LEVELS = [
    {
        name: '1-1',
        width: 3000,
        time: 300,
        theme: 'day',
        // Платформы (x,y,w,h) в пикселях
        ground: [
            { x: 0, y: 480, w: 700, h: 60 },
            { x: 800, y: 480, w: 600, h: 60 },
            { x: 1500, y: 480, w: 900, h: 60 },
            { x: 2500, y: 480, w: 500, h: 60 },
        ],
        platforms: [
            // Ступени из блоков
            { x: 1200, y: 400, w: 32, h: 32, type: 'brick' },
            { x: 1232, y: 400, w: 32, h: 32, type: 'question', item: 'mushroom' },
            { x: 1264, y: 400, w: 32, h: 32, type: 'brick' },
            // Пружина
            { x: 1600, y: 448, w: 32, h: 32, type: 'spring' },
            // Падающая платформа
            { x: 1800, y: 350, w: 96, h: 16, type: 'falling' },
            { x: 1950, y: 300, w: 64, h: 16, type: 'brick' },
            // Блок с цветком
            { x: 2100, y: 350, w: 32, h: 32, type: 'question', item: 'flower' },
        ],
        pipes: [
            { x: 600, y: 416, w: 64, h: 64, secret: true },  // секретная комната
            { x: 1400, y: 416, w: 64, h: 64, secret: false },
        ],
        coins: [
            { x: 250, y: 400 }, { x: 282, y: 400 }, { x: 314, y: 400 },
            { x: 1240, y: 350 },
            { x: 1810, y: 300 }, { x: 1840, y: 300 },
        ],
        enemies: [
            { type: 'goomba', x: 300, y: 448 },
            { type: 'goomba', x: 400, y: 448 },
            { type: 'koopa', x: 900, y: 448 },
            { type: 'piranha', x: 1432, y: 416, pipeX: 1400 },
            { type: 'buzzy', x: 1700, y: 300, patrol: true },
            { type: 'goomba', x: 2100, y: 448 },
            { type: 'koopa', x: 2300, y: 448 },
        ],
        flag: { x: 2900, y: 340, w: 4, h: 140 },
    },
    {
        name: '1-2',
        width: 3200,
        time: 300,
        theme: 'underground',
        ground: [
            { x: 0, y: 480, w: 900, h: 60 },
            { x: 1000, y: 480, w: 700, h: 60 },
            { x: 1800, y: 480, w: 1400, h: 60 },
        ],
        platforms: [
            { x: 400, y: 380, w: 200, h: 16, type: 'brick' },
            { x: 700, y: 300, w: 160, h: 16, type: 'falling' },
            { x: 1100, y: 400, w: 32, h: 32, type: 'question', item: 'star' },
            { x: 1300, y: 350, w: 96, h: 16, type: 'brick' },
            { x: 1500, y: 300, w: 32, h: 32, type: 'question', item: 'flower' },
            { x: 2000, y: 380, w: 200, h: 16, type: 'falling' },
            { x: 2300, y: 300, w: 64, h: 16, type: 'brick' },
        ],
        pipes: [
            { x: 500, y: 416, w: 64, h: 64, secret: false },
            { x: 2200, y: 416, w: 64, h: 64, secret: true },
        ],
        coins: [
            { x: 420, y: 340 }, { x: 452, y: 340 }, { x: 484, y: 340 },
            { x: 1120, y: 300 },
            { x: 2050, y: 340 }, { x: 2082, y: 340 },
        ],
        enemies: [
            { type: 'goomba', x: 200, y: 448 },
            { type: 'piranha', x: 532, y: 416, pipeX: 500 },
            { type: 'buzzy', x: 800, y: 250, patrol: true },
            { type: 'koopa', x: 1200, y: 448 },
            { type: 'piranha', x: 2232, y: 416, pipeX: 2200 },
            { type: 'goomba', x: 2500, y: 448 },
            { type: 'goomba', x: 2600, y: 448 },
        ],
        flag: { x: 3100, y: 340, w: 4, h: 140 },
    },
];
