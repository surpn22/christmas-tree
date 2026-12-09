/* ซานต้านั่งเลื่อน มีเรนเดียร์ 3 ตัวลาก บินผ่านท้องฟ้ารอบละ 1 ครั้งหลังต้นไม้สร้างเสร็จ */
(function (global) {
  'use strict';
  const COLORS = {
    b: '#b0713c', d: '#e0b878', w: '#f4efe6', n: '#2a1a12', e: '#140c08', r: '#ff3b4a',
    R: '#d8263c', W: '#ffffff', S: '#ffc9a0', K: '#241418', G: '#ffd35a', a: '#8f9f4a',
  };

  const DEER_BODY = [
    '............d..d..',
    '............dd.d..',
    '.............ddd..',
    '..............d...',
    '.............bbb..',
    '.............bebb.',
    '.............bbbbn',
    '............rrb...',
    '..w.bbbbbbbbbbb...',
    '..wbbbbbbbbbbbw...',
    '...bbbbbbbbbbbw...',
  ];
  const LEGS = [
    ['..bb.bb....bb.bb..', '.bb...bb..bb...bb.', '.d.....d..d.....d.'],
    ['....bbb....bbb....', '.....bb....bb.....', '.....d......d.....'],
  ];
  const SLEIGH = [
    '..............RR..........',
    '.............RRRR.........',
    '............WWRRR.........',
    '............W.WWWW........',
    '......aaa.....SSKS........',
    '.....aaGaaa...SSSSS.......',
    '....aaaaaaaa.WWWWWW.......',
    '....aaaaaGaa.RWWWWR.......',
    '.R..aaaaaaaaRRRWWRRR......',
    '.RR.aaaaaaaaRRRRRRRRWW....',
    '.RRRRRRRRRRRRRRRRRRRRR..R.',
    '.RRRRRRRRRRRRRRRRRRRRRRRR.',
    '..RRGGGGGGGGGGGGGGRRRRRR..',
    '...RRRRRRRRRRRRRRRRRRRR...',
    '.....G..........G.........',
    '..GGGGGGGGGGGGGGGGGGGG..G.',
    '.....................GGG..',
  ];

  const cache = new Map();
  function sprite(rows, cell, key, extra) {
    const id = key + cell;
    if (cache.has(id)) return cache.get(id);
    const c = document.createElement('canvas');
    c.width = rows[0].length * cell;
    c.height = rows.length * cell;
    const g = c.getContext('2d');
    const gap = cell >= 4 ? 1 : 0;
    rows.forEach((row, y) => Array.from(row).forEach((ch, x) => {
      const col = (extra && extra[ch]) || COLORS[ch];
      if (!col) return;
      g.fillStyle = col;
      g.fillRect(x * cell, y * cell, cell - gap, cell - gap);
    }));
    cache.set(id, c);
    return c;
  }

  const FLIGHT = 6.8;   // วินาทีที่ใช้บินข้ามจอ
  const WIDTH = 92;     // ความยาวทั้งขบวน (พิกเซลตาราง)

  function draw(view, t) {
    const { BUILD, LOOP } = global.Tree;
    if (t < BUILD) return;
    const time = (t - BUILD) % LOOP;
    if (time > FLIGHT) return;
    const { ctx, cell, W, H } = view;
    const u = time / FLIGHT;
    const top = H * { '9:16': 0.215, '1:1': 0.165, '16:9': 0.135 }[view.format];
    const headX = -4 + u * (W + WIDTH + 8);
    const height = (x) => top + Math.sin((x / W) * Math.PI * 2.2) * 2.5 - (x / W - 0.5) * 3;
    const bob = (x, k) => Math.round(height(x) + Math.sin(time * 7 - k * 1.3) * 1.6);
    const dot = (x, y, color, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x) * cell, Math.round(y) * cell, cell, cell);
    };

    // ละอองดาวตามหลังเลื่อน
    for (let i = 0; i < 70; i++) {
      const back = i * 1.3 + ((time * 23) % 1.3);
      const x = headX - WIDTH + 6 - back;
      const hash = Math.abs(Math.sin((i + 1) * 12.9898 + Math.floor(time * 12) * 78.233) * 43758.5453) % 1;
      const spread = (hash - 0.5) * (2 + back * 0.14);
      const life = 1 - i / 70;
      const y = height(x) + 12 + spread + back * 0.06;
      dot(x, y, i % 3 ? '#ffd86a' : '#ffffff', life);
      if (i % 11 === 3) view.cross(Math.round(x), Math.round(y), 2, [255, 236, 160], life);
    }
    ctx.globalAlpha = 1;

    // ตำแหน่ง: ตัวหน้าสุดคือ Rudolph
    const sleighX = headX - WIDTH + 2;
    const sleighY = bob(sleighX, 3);
    const deer = [0, 1, 2].map((k) => {
      const x = headX - 18 - k * 19;
      return { x: Math.round(x), y: bob(x, k), k };
    });

    // สายบังเหียน
    let from = { x: sleighX + 22, y: sleighY + 10 };
    for (let k = 2; k >= 0; k--) {
      const to = { x: deer[k].x + 12, y: deer[k].y + 8 };
      const steps = Math.max(1, Math.round(to.x - from.x));
      for (let i = 0; i <= steps; i++) {
        const q = i / steps;
        dot(from.x + (to.x - from.x) * q, from.y + (to.y - from.y) * q + Math.sin(q * Math.PI) * 1.5, '#c99a3a', 1);
      }
      from = to;
    }
    ctx.globalAlpha = 1;

    ctx.drawImage(sprite(SLEIGH, cell, 'sleigh'), Math.round(sleighX) * cell, sleighY * cell);
    for (let k = 2; k >= 0; k--) {
      const d = deer[k];
      const frame = (Math.floor(time * 9) + k) % 2;
      const nose = k === 0 ? { n: '#ff2030' } : null;
      ctx.drawImage(sprite(DEER_BODY.concat(LEGS[frame]), cell, `deer${frame}${k === 0}`, nose),
        d.x * cell, d.y * cell);
    }

    // จมูกแดงเรืองแสง
    const nx = (deer[0].x + 17.5) * cell, ny = (deer[0].y + 6.5) * cell, r = cell * 6;
    const halo = ctx.createRadialGradient(nx, ny, 0, nx, ny, r);
    halo.addColorStop(0, 'rgba(255,60,70,0.8)');
    halo.addColorStop(1, 'rgba(255,60,70,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(nx - r, ny - r, r * 2, r * 2);
  }

  global.Santa = { draw };
})(window);
