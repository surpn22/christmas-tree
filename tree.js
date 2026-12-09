/* ฉากต้นคริสต์มาสพิกเซล 3D
 * ทุกอย่างคำนวณจากเวลา t และมุม angle เท่านั้น (ไม่มี state สะสม)
 * จึงส่งออกวิดีโอ/GIF ได้ตรงกับที่เห็นบนจอทุกเฟรม
 */
(function (global) {
  'use strict';

  const BUILD = 8;   // วินาทีที่ใช้สร้างต้นไม้
  const LOOP = 8;    // วินาทีต่อการหมุน 1 รอบ (เอฟเฟกต์ทุกอย่างวนครบรอบพอดี)
  const TAU = Math.PI * 2;

  const FORMATS = {
    '9:16': { w: 180, h: 320, video: 6, gif: 3 },
    '1:1':  { w: 216, h: 216, video: 5, gif: 3 },
    '16:9': { w: 320, h: 180, video: 6, gif: 3 },
  };

  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;

  // ---------- สร้างโมเดล (หน่วย: ความสูงต้นไม้ ≈ 100) ----------
  const KIND = { LEAF: 0, SOLID: 1, LIGHT: 2, GOLD: 3, GROUND: 4 };

  function buildModel() {
    const R = rng(1225);
    const pts = [];
    function add(x, y, z, color, kind, at, nx, ny, nz) {
      pts.push({ x, y, z, c: color, k: kind, at, nx: nx || 0, ny: ny || 0, nz: nz || 0, p: R() });
    }
    const revealY = (y) => 0.9 + clamp(y / 100, 0, 1) * 4.6;

    // วงแหวนพื้น
    [62, 58, 50, 40, 29].forEach((r, i) => {
      const n = Math.floor(r * 9);
      for (let j = 0; j < n; j++) {
        const a = (j / n) * TAU;
        if (Math.sin(a * (9 + i * 4) + i) < -0.35) continue;
        const col = i < 2 ? [226, 196, 92] : [150, 142, 104];
        add(Math.cos(a) * r, 0, Math.sin(a) * r, col, KIND.GROUND, 0.05 + i * 0.12 + (j / n) * 0.7);
      }
    });
    // ละอองหิมะบนพื้น
    for (let i = 0; i < 500; i++) {
      const r = Math.sqrt(R()) * 56, a = R() * TAU;
      add(Math.cos(a) * r, 0, Math.sin(a) * r, [120, 130, 150], KIND.GROUND, 0.2 + R());
    }

    // ลำต้น
    for (let i = 0; i < 1300; i++) {
      const y = R() * 20, a = R() * TAU, r = 5.2 - y * 0.06;
      const stripe = Math.sin(a * 9) > 0.2 ? 1 : 0.7;
      add(Math.cos(a) * r, y, Math.sin(a) * r, [118 * stripe, 74 * stripe, 44 * stripe],
        KIND.SOLID, 0.4 + (y / 20) * 0.7, Math.cos(a), 0, Math.sin(a));
    }

    // ใบสน: เป็นชั้น ๆ แต่ละชั้นประกอบด้วยกิ่ง
    const tiers = 11;
    const profile = [];
    for (let t = 0; t < tiers; t++) {
      const k = t / (tiers - 1);
      const y = lerp(17, 88, k);
      const rad = lerp(39, 6.5, Math.pow(k, 0.92));
      const branches = Math.round(lerp(17, 7, k));
      profile.push({ y, rad });
      for (let b = 0; b < branches; b++) {
        const a0 = (b / branches) * TAU + t * 0.7 + (R() - 0.5) * 0.2;
        const len = rad * (0.86 + R() * 0.24);
        const needles = Math.round(len * 8.5);
        for (let i = 0; i < needles; i++) {
          const u = Math.pow(R(), 0.65);               // 0 = โคนกิ่ง, 1 = ปลายกิ่ง
          const spread = (1 - u * 0.75) * (TAU / branches) * 0.85;
          const a = a0 + (R() - 0.5) * spread;
          const r = u * len;
          const droop = (1 - u) * (1 - u) * lerp(15, 8, k) - u * 1.5 + Math.pow(u, 5) * 3;
          const py = y + droop + (R() - 0.5) * 3.2;
          const shade = 0.38 + u * 0.72 + (R() - 0.5) * 0.25;
          const tip = u > 0.88 && R() > 0.45;
          const col = tip ? [168, 232, 116] : [38 * shade, 158 * shade, 78 * shade];
          add(Math.cos(a) * r, py, Math.sin(a) * r, col, KIND.LEAF, revealY(py) + R() * 0.25,
            Math.cos(a) * 0.9, 0.45, Math.sin(a) * 0.9);
        }
      }
    }
    // ยอดต้นและแกนกลาง (กันมองทะลุ)
    for (let i = 0; i < 3200; i++) {
      const y = 18 + Math.pow(R(), 1.25) * 80;
      const r = Math.max(0.4, (100 - y) * 0.2) * Math.sqrt(R());
      const a = R() * TAU, s = y > 88 ? 0.95 : 0.45;
      add(Math.cos(a) * r, y, Math.sin(a) * r, [36 * s, 140 * s, 72 * s], KIND.LEAF,
        revealY(y), Math.cos(a), 0.4, Math.sin(a));
    }

    const radiusAt = (y) => {
      if (y >= profile[tiers - 1].y) return Math.max(1, (100 - y) * 0.55);
      for (let i = 1; i < tiers; i++) {
        if (y <= profile[i].y) {
          const a = profile[i - 1], b = profile[i];
          return lerp(a.rad, b.rad, clamp((y - a.y) / (b.y - a.y), 0, 1));
        }
      }
      return 3;
    };

    // สายประดับ 2 เส้น (ทอง และ เงิน)
    [[0, [255, 206, 84]], [Math.PI, [214, 226, 255]]].forEach(([off, col]) => {
      const n = 460;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        const y = lerp(20, 82, k) - Math.abs(Math.sin(k * 46)) * 2.6;
        const a = off + k * TAU * 2.8;
        const r = radiusAt(y) * 1.02 + 0.6;
        add(Math.cos(a) * r, y, Math.sin(a) * r, col, KIND.GOLD, 4.6 + k * 1.5);
      }
    });

    // ไฟกระพริบ
    const bulbs = [[255, 70, 80], [255, 214, 90], [80, 190, 255], [255, 120, 220], [255, 250, 225]];
    for (let i = 0; i < 105; i++) {
      const k = i / 105;
      const y = lerp(19, 90, Math.pow(k, 1.25));
      const a = i * 2.39996;
      const r = radiusAt(y) * (0.93 + R() * 0.12) + 0.8;
      const col = bulbs[i % bulbs.length];
      const at = 5.6 + k * 1.1;
      add(Math.cos(a) * r, y, Math.sin(a) * r, col, KIND.LIGHT, at);
      add(Math.cos(a) * r, y + 0.8, Math.sin(a) * r, col, KIND.LIGHT, at);
    }

    // ทรงกลม (ลูกบอล / หิมะ)
    function sphere(cx, cy, cz, rad, col, at, n) {
      for (let i = 0; i < n; i++) {
        const ny = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - ny * ny), a = i * 2.39996;
        const nx = Math.cos(a) * r, nz = Math.sin(a) * r;
        add(cx + nx * rad, cy + ny * rad, cz + nz * rad, col, KIND.SOLID, at, nx, ny, nz);
      }
    }
    const ballCols = [[232, 42, 60], [255, 190, 50], [60, 140, 255], [222, 72, 196], [226, 234, 248]];
    for (let i = 0; i < 36; i++) {
      const k = (i + 0.5) / 36;
      const y = lerp(19, 80, Math.pow(k, 1.2));
      const a = i * 2.39996 + 1.1;
      const rad = lerp(3.1, 1.5, k);
      const r = radiusAt(y) * 0.96 + 1.2;
      sphere(Math.cos(a) * r, y, Math.sin(a) * r, rad, ballCols[(i * 3) % ballCols.length],
        5.2 + R() * 1.4, Math.round(rad * rad * 18));
    }

    // ลูกกวาดไม้เท้า
    for (let i = 0; i < 7; i++) {
      const y = 24 + i * 7, a = i * 2.1 + 0.4, r = radiusAt(y) + 1.6;
      const cx = Math.cos(a) * r, cz = Math.sin(a) * r, tx = -Math.sin(a), tz = Math.cos(a);
      for (let s = 0; s < 44; s++) {
        const q = s / 43;
        let u = 0, v = q * 9 - 4;
        if (q > 0.65) { const th = ((q - 0.65) / 0.35) * Math.PI; u = (1 - Math.cos(th)) * 1.8; v = 1.85 + Math.sin(th) * 1.8; }
        const col = Math.floor(s / 4) % 2 ? [245, 245, 245] : [230, 36, 52];
        for (let j = 0; j < 2; j++) {
          add(cx + tx * (u + j * 0.7), y + v, cz + tz * (u + j * 0.7), col, KIND.SOLID, 6 + i * 0.08);
        }
      }
    }

    // กล่องของขวัญ
    function gift(cx, cz, w, h, rot, col, ribbon, at) {
      const co = Math.cos(rot), si = Math.sin(rot), hw = w / 2, step = 0.62;
      const put = (lx, ly, lz, nx, ny, nz, isRibbon) => add(
        cx + lx * co - lz * si, ly, cz + lx * si + lz * co,
        isRibbon ? ribbon : col, isRibbon ? KIND.GOLD : KIND.SOLID, at + (ly / h) * 0.35,
        nx * co - nz * si, ny, nx * si + nz * co);
      for (let u = -hw; u <= hw; u += step) {
        const band = Math.abs(u) < w * 0.11;
        for (let v = 0; v <= h; v += step) {
          put(u, v, hw, 0, 0, 1, band); put(u, v, -hw, 0, 0, -1, band);
          put(hw, v, u, 1, 0, 0, band); put(-hw, v, u, -1, 0, 0, band);
        }
        for (let v = -hw; v <= hw; v += step) put(u, h, v, 0, 1, 0, band || Math.abs(v) < w * 0.11);
      }
      for (let i = 0; i < 90; i++) {      // โบว์
        const q = (i / 90) * TAU, s = Math.sin(q), c = Math.cos(q);
        put(s * w * 0.34, h + Math.abs(s * c) * w * 0.5 + 0.5, s * c * w * 0.2, 0, 1, 0, true);
        put(s * c * w * 0.2, h + Math.abs(s * c) * w * 0.4 + 0.5, s * w * 0.28, 0, 1, 0, true);
      }
    }
    gift(24, 22, 13, 12, 0.4, [214, 34, 56], [255, 212, 90], 6.2);
    gift(-31, 14, 10, 14, -0.3, [190, 44, 150], [255, 224, 130], 6.4);
    gift(-12, 36, 8, 7, 0.8, [240, 170, 40], [220, 40, 60], 6.55);
    gift(36, -12, 11, 9, 1.1, [44, 150, 90], [240, 244, 255], 6.7);
    gift(-20, -30, 12, 10, 0.2, [48, 100, 220], [240, 244, 255], 6.85);
    gift(10, -37, 8, 8, -0.7, [214, 34, 56], [240, 244, 255], 7.0);

    // ตุ๊กตาหิมะ
    const sx = -43, sz = -12, snow = [225, 235, 250];
    sphere(sx, 6, sz, 6, snow, 6.6, 900);
    sphere(sx, 14.5, sz, 4.3, snow, 6.8, 500);
    sphere(sx, 21, sz, 3.1, snow, 7.0, 300);
    sphere(sx, 18, sz, 3.2, [220, 40, 60], 7.1, 130);
    for (let y = 23.5; y < 29; y += 0.55) {
      const r = y < 24.4 ? 3.8 : 2.3;
      for (let a = 0; a < TAU; a += 0.2) add(sx + Math.cos(a) * r, y, sz + Math.sin(a) * r,
        y < 25.6 && y > 24.4 ? [220, 40, 60] : [70, 74, 96], KIND.SOLID, 7.2, Math.cos(a), 0, Math.sin(a));
    }
    [-1, 1].forEach((s) => sphere(sx + s * 1.2, 22, sz + 3, 0.6, [20, 20, 30], 7.2, 12));
    for (let i = 0; i < 8; i++) add(sx, 20.8, sz + 3 + i * 0.45, [255, 140, 30], KIND.GOLD, 7.25);
    sphere(sx, 21, sz - 0.2, 0.1, snow, 7.0, 1);

    return pts;
  }

  // ดาวยอดต้น
  function buildStar() {
    const out = [];
    const verts = [];
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? 3.1 : 7.4;
      verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const inside = (x, y) => {
      let c = false;
      for (let i = 0, j = 9; i < 10; j = i++) {
        const [xi, yi] = verts[i], [xj, yj] = verts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    for (let x = -7.5; x <= 7.5; x += 0.55)
      for (let y = -7.5; y <= 7.5; y += 0.55)
        if (inside(x, y)) {
          const d = Math.hypot(x, y) / 7.4;
          for (const z of [-0.9, 0, 0.9])
            out.push([x, y + 102, z, [255, lerp(252, 190, d), lerp(210, 50, d)]]);
        }
    return out;
  }

  // ---------- ตัววาด ----------
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  const model = buildModel();
  const star = buildStar();

  // จุดประกายวิ้ง ๆ บนผิวต้นไม้
  const sparkSites = (() => {
    const R = rng(77);
    const tips = model.filter((p) => p.k === KIND.LEAF && Math.hypot(p.x, p.z) > (100 - p.y) * 0.26);
    return Array.from({ length: 110 }, () => {
      const p = tips[Math.floor(R() * tips.length)];
      return { x: p.x * 1.05, y: p.y, z: p.z * 1.05, phase: R(), rate: 2 + Math.floor(R() * 4), gold: R() > 0.5 };
    });
  })();

  const sky = (() => {
    const R = rng(404);
    return {
      stars: Array.from({ length: 220 }, () => ({ x: R(), y: R() * 0.85, p: R(), r: 1 + Math.floor(R() * 5), b: 60 + R() * 150 })),
      snow: Array.from({ length: 170 }, () => ({ x: R(), y: R(), p: R(), v: 1 + Math.floor(R() * 2), s: R() > 0.93 ? 2 : 1, d: 0.01 + R() * 0.03 })),
    };
  })();

  const ASCII = '+=*oxO%#&@';
  const BLOCK = { led: 2, ascii: 3 };   // จำนวนช่องต่อ 1 เม็ดไฟ / 1 ตัวอักษร

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { willReadFrequently: false });
      this.style = 'pixel';
      this.message = '';
      this.titleStyle = 'gold';
      this.zoom = 1;
      this.pitch = 0.36;
      this.setSize('9:16', FORMATS['9:16'].video);
    }

    setSize(format, cell) {
      const f = FORMATS[format];
      this.format = format;
      this.cell = cell;
      const W = (this.W = f.w), H = (this.H = f.h);
      this.canvas.width = W * cell;
      this.canvas.height = H * cell;
      this.grid = makeCanvas(W, H);
      this.gctx = this.grid.getContext('2d');
      this.img = this.gctx.createImageData(W, H);
      this.glow = makeCanvas(W, H);
      this.glctx = this.glow.getContext('2d');
      this.glImg = this.glctx.createImageData(W, H);
      this.glowA = makeCanvas(W >> 1, H >> 1);
      this.glowB = makeCanvas(W >> 2, H >> 2);
      this.layer = makeCanvas(W * cell, H * cell);
      this.lctx = this.layer.getContext('2d');
      this.depth = new Float32Array(W * H);
      this.makeMasks();
    }

    makeMasks() {
      const c = this.cell;
      const shape = (size, draw) => { const m = makeCanvas(size, size); draw(m.getContext('2d')); return m; };
      const gap = c >= 4 ? 1 : 0;
      const led = c * BLOCK.led, chr = c * BLOCK.ascii;
      this.stamp = {
        pixel: shape(c, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, c - gap, c - gap); }),
        led: shape(led, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(led / 2, led / 2, led * 0.41, 0, TAU); g.fill(); }),
      };
      this.patterns = {
        pixel: this.lctx.createPattern(this.stamp.pixel, 'repeat'),
        led: this.lctx.createPattern(this.stamp.led, 'repeat'),
      };
      this.glyphs = Array.from(ASCII, (ch) => shape(chr, (g) => {
        g.fillStyle = '#fff';
        g.font = `bold ${Math.round(chr * 1.18)}px Menlo, Consolas, monospace`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(ch, chr / 2, chr / 2);
      }));
    }

    // ย่อ n×n ช่องให้เหลือจุดเดียว โดยใช้สีของจุดที่อยู่ใกล้ผู้ชมที่สุด
    blocks(n) {
      const { W, H } = this;
      const bw = Math.ceil(W / n), bh = Math.ceil(H / n);
      if (!this.small || this.small.width !== bw || this.small.height !== bh) this.small = makeCanvas(bw, bh);
      const g = this.small.getContext('2d');
      const out = g.createImageData(bw, bh);
      const src = this.img.data, glow = this.glImg.data;
      const boost = n === BLOCK.ascii ? 1.45 : 1.15;   // ตัวอักษร/วงกลมมีเนื้อที่น้อยกว่า จึงเพิ่มความสว่าง
      for (let by = 0, o = 0; by < bh; by++) {
        for (let bx = 0; bx < bw; bx++, o += 4) {
          let best = -1, near = 1e9, count = 0, shine = false;
          for (let y = by * n; y < Math.min(H, by * n + n); y++) {
            for (let x = bx * n; x < Math.min(W, bx * n + n); x++) {
              const i = y * W + x;
              if (!src[i * 4 + 3]) continue;
              count++;
              if (glow[i * 4 + 3]) shine = true;
              if (this.depth[i] < near) { near = this.depth[i]; best = i * 4; }
            }
          }
          if (best < 0 || (count < 2 && !shine)) continue;
          out.data[o] = src[best] * boost;
          out.data[o + 1] = src[best + 1] * boost;
          out.data[o + 2] = src[best + 2] * boost;
          out.data[o + 3] = 255;
        }
      }
      g.putImageData(out, 0, 0);
      return out;
    }

    plot(x, y, d, r, g, b, glow) {
      if (x < 0 || y < 0 || x >= this.W || y >= this.H) return;
      const i = y * this.W + x;
      if (d > this.depth[i]) return;
      this.depth[i] = d;
      const o = i * 4, px = this.img.data, gl = this.glImg.data;
      px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 255;
      gl[o] = r * glow; gl[o + 1] = g * glow; gl[o + 2] = b * glow; gl[o + 3] = glow > 0 ? 255 : 0;
    }

    // ประกายรูปกากบาท
    cross(x, y, len, col, alpha) {
      const g = this.ctx, c = this.cell;
      g.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
      for (let i = -len; i <= len; i++) {
        g.globalAlpha = alpha * (1 - Math.abs(i) / (len + 1));
        g.fillRect((x + i) * c, y * c, c, c);
        if (i) g.fillRect(x * c, (y + i) * c, c, c);
      }
      g.globalAlpha = 1;
    }

    render(t, angle) {
      const { W, H, cell, ctx } = this;
      this.img.data.fill(0);
      this.glImg.data.fill(0);
      this.depth.fill(1e9);

      const ca = Math.cos(angle), sa = Math.sin(angle);
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      const base = Math.min(W / 136, H / (this.format === '9:16' ? 172 : 195));
      const fit = base * this.zoom;
      const cx = W / 2;
      // ซูมโดยยึดดาวไว้ที่เดิม จะได้ไม่ขึ้นไปทับซานต้า
      const cy = H * (this.format === '9:16' ? 0.58 : 0.585) + 52 * base * (this.zoom - 1);
      const CAM = 330;
      const project = (x, y, z) => {
        const rx = x * ca - z * sa, rz = x * sa + z * ca;
        const yy = y - 50;
        const ry = yy * cp - rz * sp;      // z บวก = เข้าหาผู้ชม
        const near = rz * cp + yy * sp;
        const s = (CAM / (CAM - near)) * fit;
        return [Math.round(cx + rx * s), Math.round(cy - ry * s), -near, s];
      };

      const lp = (t % LOOP) / LOOP;       // เฟส 0..1 ที่วนซ้ำได้

      // ---- จุดของโมเดล ----
      for (let i = 0; i < model.length; i++) {
        const p = model[i];
        const age = t - p.at;
        if (age < 0) continue;
        let x = p.x, y = p.y, z = p.z, flash = 0;
        if (age < 0.55) {                 // บินหมุนเข้าประจำที่
          const k = 1 - age / 0.55, e = k * k;
          const tw = e * 2.2, c = Math.cos(tw), s = Math.sin(tw), grow = 1 + e * (0.5 + p.p);
          x = (p.x * c - p.z * s) * grow;
          z = (p.x * s + p.z * c) * grow;
          y = p.y + (p.k === KIND.GROUND ? 0 : e * (p.p * 16 - 5));
          flash = e;
        }
        const q = project(x, y, z);
        let [r, g, b] = p.c, glow = 0, bright = 1;

        if (p.k === KIND.LEAF || p.k === KIND.SOLID) {
          if (p.nx || p.ny || p.nz) {
            const nrx = p.nx * ca - p.nz * sa, nrz = p.nx * sa + p.nz * ca;
            const lit = nrx * -0.55 + p.ny * 0.5 + nrz * 0.67;
            bright = 0.5 + Math.max(0, lit) * 0.68;
            if (p.k === KIND.SOLID && lit > 0.92) flash = Math.max(flash, (lit - 0.92) * 11);
          }
        } else if (p.k === KIND.GOLD) {
          const tw = Math.sin((lp * 4 + p.p) * TAU);
          bright = 0.82 + tw * 0.18;
          glow = tw > 0.9 ? 0.8 : 0.12;
        } else if (p.k === KIND.LIGHT) {
          const wave = Math.sin((lp * 8 - p.y / 22 + Math.floor(p.p * 3) / 3) * TAU);
          bright = wave > -0.2 ? 1.1 : 0.45;
          glow = wave > -0.2 ? 1 : 0.15;
        } else {                          // พื้น: มีคลื่นแสงวิ่งรอบวง
          const a = Math.atan2(p.z, p.x) / TAU;
          const wave = Math.pow(0.5 + 0.5 * Math.cos((a * 3 - lp * 3) * TAU), 6);
          bright = 0.6 + wave * 0.7;
          glow = wave * 0.45;
        }
        r = Math.min(255, r * bright); g = Math.min(255, g * bright); b = Math.min(255, b * bright);
        if (flash > 0) {
          const f = Math.min(1, flash);
          r = lerp(r, 255, f); g = lerp(g, 238, f); b = lerp(b, 180, f);
          glow = Math.max(glow, f * 0.7);
        }
        this.plot(q[0], q[1], q[2], r, g, b, glow);
        if (p.k === KIND.LIGHT) this.plot(q[0] + 1, q[1], q[2], r, g, b, glow);
      }

      // ---- ดาว ----
      const starAge = t - 6.9;
      if (starAge > 0) {
        const k = Math.min(1, starAge / 0.7);
        const pop = 1 + Math.sin(k * Math.PI) * 0.5;
        const pulse = 0.9 + Math.sin(lp * TAU * 4) * 0.1;
        for (const [x, y, z, c] of star) {
          const q = project(x * k * pop, 102 + (y - 102) * k * pop, z);
          this.plot(q[0], q[1], q[2], c[0] * pulse, c[1] * pulse, c[2] * pulse, 0.75);
        }
      }

      // ---- ส่งขึ้นจอ ----
      this.gctx.putImageData(this.img, 0, 0);
      this.glctx.putImageData(this.glImg, 0, 0);

      const bg = ctx.createLinearGradient(0, 0, 0, H * cell);
      bg.addColorStop(0, '#04060f');
      bg.addColorStop(0.62, '#0c1226');
      bg.addColorStop(1, '#161a2c');
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W * cell, H * cell);

      for (const s of sky.stars) {
        const a = 0.55 + 0.45 * Math.sin((lp * s.r + s.p) * TAU);
        ctx.fillStyle = `rgba(${s.b},${s.b},${s.b + 40},${a})`;
        ctx.fillRect(Math.floor(s.x * W) * cell, Math.floor(s.y * H) * cell, cell - 1, cell - 1);
      }

      // เลเยอร์พิกเซล: วาดรูปทรง แล้วย้อมสีจาก grid
      const l = this.lctx;
      l.globalCompositeOperation = 'source-over';
      l.clearRect(0, 0, W * cell, H * cell);
      l.imageSmoothingEnabled = false;
      const n = BLOCK[this.style] || 1;
      const size = n * cell;
      const data = n > 1 ? this.blocks(n) : null;
      const colors = n > 1 ? this.small : this.grid;
      const cw = colors.width * size, ch = colors.height * size;
      if (this.style === 'ascii') {
        for (let y = 0, o = 0; y < data.height; y++) {
          for (let x = 0; x < data.width; x++, o += 4) {
            if (!data.data[o + 3]) continue;
            const lum = Math.max(data.data[o], data.data[o + 1], data.data[o + 2]) / 256;
            l.drawImage(this.glyphs[Math.floor(lum * ASCII.length)], x * size, y * size);
          }
        }
        l.globalCompositeOperation = 'source-in';
        l.drawImage(colors, 0, 0, cw, ch);
      } else {
        l.drawImage(colors, 0, 0, cw, ch);
        l.globalCompositeOperation = 'destination-in';
        l.fillStyle = this.patterns[this.style];
        l.fillRect(0, 0, W * cell, H * cell);
      }
      ctx.drawImage(this.layer, 0, 0);

      // แสงเรือง (ย่อแล้วขยายให้ฟุ้ง ใช้ได้ทุกเบราว์เซอร์)
      const a = this.glowA.getContext('2d'), b = this.glowB.getContext('2d');
      a.clearRect(0, 0, this.glowA.width, this.glowA.height);
      a.drawImage(this.glow, 0, 0, this.glowA.width, this.glowA.height);
      b.clearRect(0, 0, this.glowB.width, this.glowB.height);
      b.drawImage(this.glowA, 0, 0, this.glowB.width, this.glowB.height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingEnabled = true;
      const soft = n > 1 ? 0.6 : 1;
      ctx.globalAlpha = 0.5 * soft;
      ctx.drawImage(this.glowA, 0, 0, W * cell, H * cell);
      ctx.globalAlpha = 0.85 * soft;
      ctx.drawImage(this.glowB, 0, 0, W * cell, H * cell);
      ctx.globalAlpha = 1;

      // ---- ประกายระหว่างสร้าง: วงแหวนแสงไต่ขึ้น ----
      if (t > 0.9 && t < 5.9) {
        const h = ((t - 0.9) / 4.6) * 100;
        const rad = Math.max(3, (100 - h) * 0.42) + 3;
        for (let i = 0; i < 46; i++) {
          const ang = (i / 46) * TAU * 2 + t * 5;
          const q = project(Math.cos(ang) * rad, Math.min(h, 100) + (i / 46) * 5, Math.sin(ang) * rad);
          if (i % 7 === 0) this.cross(q[0], q[1], 3, [255, 232, 150], 0.9);
          else { ctx.fillStyle = `rgba(255,220,130,${i / 46})`; ctx.fillRect(q[0] * cell, q[1] * cell, cell, cell); }
        }
      }

      // ---- วิ้ง ๆ บนต้น ----
      for (const s of sparkSites) {
        if (t < 0.9 + (s.y / 100) * 4.6 + 0.6) continue;
        const k = (lp * s.rate + s.phase) % 1;
        if (k > 0.28) continue;
        const v = Math.sin((k / 0.28) * Math.PI);
        const q = project(s.x, s.y, s.z);
        const di = q[1] * W + q[0];
        if (di >= 0 && di < this.depth.length && q[2] > this.depth[di] + 8) continue; // อยู่หลังต้น
        this.cross(q[0], q[1], 1 + Math.round(v * 3), s.gold ? [255, 226, 130] : [220, 240, 255], v);
      }

      // ---- รัศมีดาว ----
      if (starAge > 0) {
        const q = project(0, 102, 0);
        const k = Math.min(1, starAge / 0.7);
        const x = (q[0] + 0.5) * cell, y = (q[1] + 0.5) * cell;
        const R = (30 + Math.sin(lp * TAU * 2) * 4) * fit * cell * k;
        const halo = ctx.createRadialGradient(x, y, 0, x, y, R);
        halo.addColorStop(0, 'rgba(255,225,140,0.55)');
        halo.addColorStop(1, 'rgba(255,190,80,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(x - R, y - R, R * 2, R * 2);
        const burst = starAge < 1.2 ? (1 - starAge / 1.2) * 26 : 0;
        this.cross(q[0], q[1], Math.round((17 + Math.sin(lp * TAU * 4) * 4 + burst) * fit * k), [255, 240, 190], 0.85);
        if (burst) {
          for (let i = 0; i < 28; i++) {
            const ang = (i / 28) * TAU, d = starAge * (38 + (i % 3) * 14) * fit;
            this.cross(q[0] + Math.round(Math.cos(ang) * d), q[1] + Math.round(Math.sin(ang) * d),
              2, [255, 228, 140], 1 - starAge / 1.2);
          }
        }
      }

      window.Santa.draw(this, t);

      // ---- หิมะ ----
      ctx.fillStyle = '#dfe9ff';
      for (const s of sky.snow) {
        const y = (s.y + lp * s.v) % 1;
        const x = s.x + Math.sin((lp * 2 + s.p) * TAU) * s.d;
        ctx.globalAlpha = 0.3 + s.p * 0.55;
        ctx.fillRect(Math.floor(x * W) * cell, Math.floor(y * H) * cell, s.s * cell - 1, s.s * cell - 1);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      window.Title.draw(this, t);
    }
  }

  global.Tree = { Renderer, FORMATS, BUILD, LOOP };
})(window);
