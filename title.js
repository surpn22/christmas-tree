/* ข้อความอวยพรแบบพิกเซล: ทองมีหิมะเกาะ / ลูกกวาด / นีออน / เรียบ
 * แปลงข้อความเป็นตารางพิกเซลจากฟอนต์ในเครื่อง จึงใช้ภาษาไทยได้
 */
(function (global) {
  'use strict';
  const START = 7.2;
  const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const FONT = '"Arial Rounded MT Bold", "Arial Black", "Thonburi", sans-serif';

  let cacheKey = '', cached = null;

  // คืนรายการพิกเซลของตัวอักษร (ตัดเป็น 2 บรรทัดในภาพแนวตั้ง)
  function layout(text, W, H, format) {
    const key = [text, W, H].join('|');
    if (key === cacheKey) return cached;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });

    let lines = [text];
    const words = text.split(/\s+/);
    if (format === '9:16' && words.length > 1) {
      let cut = 1, best = Infinity;
      for (let i = 1; i < words.length; i++) {
        const diff = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
        if (diff < best) { best = diff; cut = i; }
      }
      lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
    }
    let size = format === '9:16' ? 24 : format === '1:1' ? 20 : 18;
    const widest = () => {
      g.font = `bold ${size}px ${FONT}`;
      return Math.max(...lines.map((l) => g.measureText(l).width + l.length));
    };
    while (size > 9 && widest() > W - 14) size--;

    const first = format === '9:16' ? H * 0.075 : H * 0.085;
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    if ('letterSpacing' in g) g.letterSpacing = '1px';
    g.textAlign = 'center';
    lines.forEach((l, i) => g.fillText(l, W / 2, first + i * size * 1.08));

    const data = g.getImageData(0, 0, W, H).data;
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && data[(y * W + x) * 4 + 3] > 120;
    const fill = [], edge = new Set();
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!on(x, y)) continue;
        const row = Math.max(0, Math.round((y - first) / (size * 1.08)));
        const v = clamp((y - (first + row * size * 1.08 - size * 0.4)) / (size * 0.8));
        fill.push({ x, y, v, top: !on(x, y - 1), seed: Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 });
        for (let dx = -1; dx <= 1; dx++)
          for (let dy = -1; dy <= 2; dy++)
            if (!on(x + dx, y + dy)) edge.add((y + dy) * W + x + dx);
      }
    }
    const left = Math.min(...fill.map((p) => p.x)), right = Math.max(...fill.map((p) => p.x));
    const topY = Math.min(...fill.map((p) => p.y)), bottom = Math.max(...fill.map((p) => p.y));
    cacheKey = key;
    cached = {
      fill, left, right, top: topY, bottom, size, lines, first,
      edge: Array.from(edge, (i) => ({ x: i % W, y: Math.floor(i / W) })),
    };
    return cached;
  }

  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

  function classic(view, text, age) {
    const { ctx, cell, W, H } = view;
    const size = Math.min(W, H) * cell * 0.075;
    ctx.globalAlpha = clamp(age / 0.8);
    ctx.font = `bold ${size}px "Courier New", "Thonburi", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ff6fa0';
    ctx.shadowBlur = size * 0.5;
    ctx.fillStyle = '#ffe9f1';
    ctx.fillText(text, (W * cell) / 2, H * cell * (view.format === '9:16' ? 0.13 : 0.07), W * cell * 0.92);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  function draw(view, t) {
    const text = view.message;
    const age = t - START;
    if (!text || age < 0) return;
    const style = view.titleStyle;
    if (style === 'classic') return classic(view, text, age);

    const { LOOP } = global.Tree;
    const { ctx, cell, W, H } = view;
    const lp = (t % LOOP) / LOOP;
    const art = layout(text, W, H, view.format);
    if (!art.fill.length) return;
    const span = art.right - art.left || 1;
    const gap = cell >= 4 ? 1 : 0;

    // พิกเซลร่วงลงประกอบเป็นตัวอักษร ไล่จากซ้ายไปขวา
    const arrive = (p) => clamp((age - ((p.x - art.left) / span) * 0.9 - (p.seed || 0) * 0.15) / 0.35);
    const dot = (x, y, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x * cell, y * cell, cell - gap, cell - gap);
    };

    // เรืองแสงด้านหลัง
    const glowColor = { gold: '255,170,60', candy: '255,80,100', neon: '255,60,170' }[style];
    const cx = ((art.left + art.right) / 2) * cell, cy = ((art.top + art.bottom) / 2) * cell;
    const rx = (span * 0.72) * cell, ry = (art.bottom - art.top) * 0.95 * cell;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    halo.addColorStop(0, `rgba(${glowColor},${0.2 * clamp(age)})`);
    halo.addColorStop(1, `rgba(${glowColor},0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();

    if (style !== 'neon') {
      ctx.globalAlpha = clamp((age - 0.9) / 0.4);
      const outline = style === 'gold' ? '#6e0f24' : '#0d3b26';
      for (const p of art.edge) dot(p.x, p.y, outline);
      ctx.globalAlpha = 1;
    }

    const sweep = ((lp * 2) % 1) * (span + 90) + art.left - 45;   // แถบแสงวิ่งผ่าน
    const flicker = Math.floor(lp * 96) % 31 === 7 ? 0.55 : 1;

    for (const p of art.fill) {
      const k = arrive(p);
      if (!k) continue;
      const y = p.y - Math.round((1 - k) * (1 - k) * (10 + p.seed * 14));
      let col;
      if (style === 'gold') {
        col = p.v < 0.5 ? mix([255, 250, 200], [255, 200, 60], p.v * 2) : mix([255, 200, 60], [214, 104, 24], p.v * 2 - 1);
      } else if (style === 'candy') {
        col = Math.floor((p.x + p.y + Math.floor(lp * 48)) / 4) % 2 ? [255, 250, 250] : [232, 40, 62];
      } else {
        col = mix([30, 10, 40], mix([255, 120, 200], [150, 225, 255], (p.x - art.left) / span), flicker);
      }
      const shine = Math.abs(p.x + (p.y - art.top) * 0.6 - sweep);
      if (shine < 4) col = mix(col, [255, 255, 255], 1 - shine / 4);
      if (k < 1) col = mix(col, [255, 255, 220], 1 - k);
      dot(p.x, y, rgb(col));
    }

    // หิมะเกาะบนตัวอักษร
    if (style !== 'neon') {
      ctx.globalAlpha = clamp((age - 1.3) / 0.5);
      for (const p of art.fill) {
        if (!p.top) continue;
        dot(p.x, p.y - 1, '#ffffff');
        dot(p.x, p.y, '#e4f0ff');
        if (p.seed > 0.82) dot(p.x, p.y + 1, '#c8dcff');
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.16 * flicker;
      for (const p of art.fill) {
        if (arrive(p) < 1) continue;
        ctx.fillStyle = p.x - art.left < span / 2 ? '#ff3ca0' : '#3cb4ff';
        ctx.fillRect((p.x - 1) * cell, (p.y - 1) * cell, cell * 3, cell * 3);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    // ประกายรอบข้อความ
    if (age > 1) {
      for (let i = 0; i < 9; i++) {
        const k = (lp * 4 + i * 0.37) % 1;
        if (k > 0.45) continue;
        const v = Math.sin((k / 0.45) * Math.PI);
        const p = art.fill[Math.floor(((i * 0.618) % 1) * art.fill.length)];
        view.cross(p.x, p.y, 1 + Math.round(v * 3), [255, 255, 235], v);
      }
    }
  }

  global.Title = { draw };
})(window);
