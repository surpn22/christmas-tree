/* ตัวเข้ารหัส GIF89a ขนาดเล็ก (พาเลตต์ 255 สี + บันทึกเฉพาะพิกเซลที่เปลี่ยน) */
(function (global) {
  'use strict';

  const key = (r, g, b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

  // median cut จากพิกเซลตัวอย่าง (array ของ RGBA)
  function buildPalette(samples, size) {
    const hist = new Uint32Array(32768);
    for (const d of samples)
      for (let i = 0; i < d.length; i += 4) hist[key(d[i], d[i + 1], d[i + 2])]++;
    const colors = [];
    for (let k = 0; k < 32768; k++)
      if (hist[k]) colors.push([(k >> 10) * 8 + 4, ((k >> 5) & 31) * 8 + 4, (k & 31) * 8 + 4, hist[k]]);

    const measure = (list) => {
      let best = 0, ch = 0, n = 0;
      for (let c = 0; c < 3; c++) {
        let lo = 255, hi = 0;
        for (const col of list) { if (col[c] < lo) lo = col[c]; if (col[c] > hi) hi = col[c]; }
        if (hi - lo > best) { best = hi - lo; ch = c; }
      }
      for (const col of list) n += col[3];
      return { list, ch, n, score: list.length > 1 ? best * Math.sqrt(n) : 0 };
    };

    const boxes = [measure(colors)];
    while (boxes.length < size) {
      let bi = 0;
      for (let i = 1; i < boxes.length; i++) if (boxes[i].score > boxes[bi].score) bi = i;
      const box = boxes[bi];
      if (!box.score) break;
      box.list.sort((a, b) => a[box.ch] - b[box.ch]);
      let acc = 0, cut = 0;
      while (cut < box.list.length - 1 && acc < box.n / 2) acc += box.list[cut++][3];
      boxes.splice(bi, 1, measure(box.list.slice(0, cut)), measure(box.list.slice(cut)));
    }
    return boxes.map((b) => {
      let r = 0, g = 0, bl = 0;
      for (const c of b.list) { r += c[0] * c[3]; g += c[1] * c[3]; bl += c[2] * c[3]; }
      return [Math.round(r / b.n), Math.round(g / b.n), Math.round(bl / b.n)];
    });
  }

  function lzw(pixels, out) {
    const MIN = 8, CLEAR = 256, EOI = 257;
    let size = MIN + 1, next = EOI + 1, cur = 0, bits = 0;
    const bytes = [];
    const dict = new Map();
    const emit = (code) => {
      cur |= code << bits;
      bits += size;
      while (bits >= 8) { bytes.push(cur & 255); cur >>>= 8; bits -= 8; }
    };
    emit(CLEAR);
    let prefix = pixels[0];
    for (let i = 1; i < pixels.length; i++) {
      const px = pixels[i], k = (prefix << 8) | px;
      const hit = dict.get(k);
      if (hit !== undefined) { prefix = hit; continue; }
      emit(prefix);
      if (next < 4096) {
        if (next === 1 << size) size++;
        dict.set(k, next++);
      } else {
        emit(CLEAR);
        dict.clear();
        size = MIN + 1;
        next = EOI + 1;
      }
      prefix = px;
    }
    emit(prefix);
    emit(EOI);
    if (bits > 0) bytes.push(cur & 255);
    out.push(MIN);
    for (let i = 0; i < bytes.length; i += 255) {
      const n = Math.min(255, bytes.length - i);
      out.push(n);
      for (let j = 0; j < n; j++) out.push(bytes[i + j]);
    }
    out.push(0);
  }

  class GifEncoder {
    constructor(width, height, palette) {
      this.w = width;
      this.h = height;
      this.pal = palette.slice(0, 255);   // ช่อง 255 = โปร่งใส
      this.cache = new Int16Array(32768).fill(-1);
      this.prev = null;
      this.parts = [];
      const head = [71, 73, 70, 56, 57, 97, width & 255, width >> 8, height & 255, height >> 8, 0xf7, 0, 0];
      for (let i = 0; i < 256; i++) head.push(...(this.pal[i] || [0, 0, 0]));
      head.push(0x21, 0xff, 11, ...Array.from('NETSCAPE2.0', (c) => c.charCodeAt(0)), 3, 1, 0, 0, 0);
      this.parts.push(new Uint8Array(head));
    }

    nearest(r, g, b) {
      const k = key(r, g, b);
      if (this.cache[k] >= 0) return this.cache[k];
      let best = 0, bd = Infinity;
      for (let i = 0; i < this.pal.length; i++) {
        const p = this.pal[i];
        const d = 2 * (p[0] - r) ** 2 + 4 * (p[1] - g) ** 2 + 3 * (p[2] - b) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      return (this.cache[k] = best);
    }

    addFrame(rgba, delayCs) {
      const n = this.w * this.h;
      const idx = new Uint8Array(n);
      for (let i = 0, o = 0; i < n; i++, o += 4) idx[i] = this.nearest(rgba[o], rgba[o + 1], rgba[o + 2]);
      const send = this.prev ? idx.map((v, i) => (v === this.prev[i] ? 255 : v)) : idx;
      this.prev = idx;
      const out = [
        0x21, 0xf9, 4, 0x05, delayCs & 255, delayCs >> 8, 255, 0,
        0x2c, 0, 0, 0, 0, this.w & 255, this.w >> 8, this.h & 255, this.h >> 8, 0,
      ];
      lzw(send, out);
      this.parts.push(new Uint8Array(out));
    }

    finish() {
      this.parts.push(new Uint8Array([0x3b]));
      return new Blob(this.parts, { type: 'image/gif' });
    }
  }

  global.GifEncoder = GifEncoder;
  global.buildPalette = buildPalette;
})(typeof window !== 'undefined' ? window : globalThis);
