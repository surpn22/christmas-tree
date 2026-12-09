/* ควบคุมหน้าเว็บ: เล่นแอนิเมชัน, ลากหมุน, ส่งออกวิดีโอ/GIF */
(function () {
  'use strict';
  const { Renderer, FORMATS, BUILD, LOOP } = window.Tree;
  const $ = (id) => document.getElementById(id);
  const canvas = $('stage');
  const view = new Renderer(canvas);
  const SPIN = (Math.PI * 2) / LOOP;

  let t = 0, offset = 0, velocity = 0, spinning = true, spinAngle = 0;
  let last = null, dragging = false, px = 0, py = 0, busy = false, waiting = false;

  // พารามิเตอร์สำหรับเปิดข้ามไปดูช่วงเวลาที่ต้องการ เช่น ?t=10&style=ascii
  const q = new URLSearchParams(location.search);
  if (q.has('format') && FORMATS[q.get('format')]) $('format').value = q.get('format');
  if (q.has('style')) $('style').value = q.get('style');
  if (q.has('title')) $('title').value = q.get('title');
  if (q.has('msg')) $('message').value = q.get('msg');
  const frozen = q.has('t');
  if (frozen) { t = +q.get('t'); spinAngle = t * SPIN; }

  const touch = matchMedia('(pointer: coarse)').matches;
  const phone = touch && Math.min(screen.width, screen.height) < 600;
  if (phone) $('gifsize').value = 'md';   // มือถือ: ประหยัดหน่วยความจำและเน็ต
  // iOS: ให้เพลงดังแม้เปิดโหมดเงียบ (Safari รุ่นที่รองรับ)
  if (navigator.audioSession) navigator.audioSession.type = 'playback';

  function apply() {
    const full = FORMATS[$('format').value].video;
    view.setSize($('format').value, phone ? Math.max(4, full - 2) : full);
    fit();
    view.style = $('style').value;
    view.message = $('message').value.trim();
    view.titleStyle = $('title').value;
  }

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    if (busy) return;
    if (!frozen && !waiting) {
      t += dt;
      if (spinning && !dragging) spinAngle += dt * SPIN;
      if (!dragging) { offset += velocity; velocity *= 0.93; }
    }
    view.render(t, spinAngle + offset);
  }

  // ลากหนึ่งนิ้ว = หมุน/ก้มเงย, สองนิ้ว = ซูม, ล้อเมาส์ = ซูม
  const pointers = new Map();
  let pinch = 0;
  const setZoom = (z) => { view.zoom = Math.max(0.6, Math.min(1.25, z)); };
  const spread = () => {
    const [a, b] = Array.from(pointers.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  canvas.addEventListener('pointerdown', (e) => {
    closePanels();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    dragging = true; velocity = 0; px = e.clientX; py = e.clientY;
    if (pointers.size === 2) pinch = spread();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size > 1) {
      const now = spread();
      if (pinch) setZoom(view.zoom * (now / pinch));
      pinch = now;
      return;
    }
    velocity = (e.clientX - px) * 0.01;
    offset += velocity;
    view.pitch = Math.max(0.02, Math.min(0.7, view.pitch + (e.clientY - py) * 0.004));
    px = e.clientX; py = e.clientY;
  });
  const release = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    pinch = 0;
    dragging = pointers.size > 0;
    if (dragging) {                     // เหลือนิ้วเดียว: เริ่มลากใหม่จากตรงนั้น ภาพจะไม่กระโดด
      const [p] = Array.from(pointers.values());
      px = p.x; py = p.y; velocity = 0;
    }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    setZoom(view.zoom - e.deltaY * 0.001);
  }, { passive: false });

  // ---------- เมนู ----------
  function showPanel(id) {
    if (id && !busy) $('status').textContent = '';
    for (const b of document.querySelectorAll('.opener')) {
      const on = b.dataset.panel === id;
      b.setAttribute('aria-expanded', on);
      $(b.dataset.panel).classList.toggle('open', on);
    }
  }
  function closePanels() { showPanel(null); }
  for (const b of document.querySelectorAll('.opener'))
    b.onclick = () => showPanel(b.getAttribute('aria-expanded') === 'true' ? null : b.dataset.panel);
  for (const b of document.querySelectorAll('.close')) b.onclick = closePanels;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanels(); });
  $('message').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });

  // ปรับขนาดภาพให้พอดีพื้นที่ที่เหลือ
  function fit() {
    const box = $('viewport');
    const scale = Math.min(box.clientWidth / canvas.width, box.clientHeight / canvas.height);
    canvas.style.width = `${Math.floor(canvas.width * scale)}px`;
    canvas.style.height = `${Math.floor(canvas.height * scale)}px`;
  }
  new ResizeObserver(fit).observe($('viewport'));

  function setLabel(id, icon, text) {
    $(id).querySelector('.ico').textContent = icon;
    $(id).querySelector('.label').textContent = text;
  }

  let musicOn = !frozen;   // เปิดเพลงเป็นค่าเริ่มต้น
  const syncMusic = () => { if (musicOn) window.Music.play(t); };
  $('replay').onclick = () => { t = 0; spinAngle = 0; offset = 0; velocity = 0; syncMusic(); };
  $('music').onclick = () => {
    musicOn = !musicOn;
    setLabel('music', musicOn ? '🔊' : '🔇', musicOn ? 'ปิดเพลง' : 'เปิดเพลง');
    $('music').setAttribute('aria-pressed', musicOn);
    if (musicOn) syncMusic(); else window.Music.stop();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) window.Music.stop(); else if (!busy) syncMusic(); });
  $('title').onchange = apply;
  $('spin').onclick = () => { spinning = !spinning; setLabel('spin', spinning ? '⏸' : '▶️', spinning ? 'หยุดหมุน' : 'หมุนต่อ'); };
  // มือถือมักพักเสียงเมื่อสลับแอป: แตะครั้งถัดไปให้กลับมาดัง
  document.addEventListener('pointerup', () => { if (musicOn && !waiting) window.Music.context(); });
  $('format').onchange = apply;
  $('style').onchange = apply;
  $('message').oninput = () => { view.message = $('message').value.trim(); };

  // ---------- ส่งออก ----------
  function setBusy(on, text) {
    busy = on;
    for (const el of document.querySelectorAll('button, select, input')) el.disabled = on;
    $('status').textContent = text || '';
  }

  let shareFile = null;
  function deliver(blob, name, message) {
    const a = $('link');
    if (a.href) URL.revokeObjectURL(a.href);
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.textContent = `ดาวน์โหลด ${name} (${(blob.size / 1048576).toFixed(1)} MB)`;
    shareFile = new File([blob], name, { type: blob.type.split(';')[0] });
    // ปุ่มแชร์ใช้ได้เฉพาะเว็บที่เปิดผ่าน https
    $('share').hidden = !(touch && navigator.canShare && navigator.canShare({ files: [shareFile] }));
    $('done').textContent = message;
    $('result').hidden = false;
    if (!touch) a.click();              // คอมพิวเตอร์ดาวน์โหลดให้เลย มือถือให้ผู้ใช้กดเอง
    showPanel('save');
    $('result').scrollIntoView({ block: 'nearest' });
  }
  $('share').onclick = () => navigator.share({ files: [shareFile] }).catch((err) => {
    if (err.name !== 'AbortError') $('done').textContent = 'แชร์ไม่สำเร็จ ให้กดลิงก์ดาวน์โหลดแทน';
  });

  // ช่วงเวลาที่จะส่งออก: มีฉากสร้างต้น + หมุน 1 รอบ หรือเฉพาะรอบหมุนที่วนต่อเนื่อง
  function range() {
    return $('clip').value === 'loop' ? { start: LOOP * 2, length: LOOP } : { start: 0, length: BUILD + LOOP };
  }
  const angleAt = (time) => time * SPIN + offset;

  // ทำให้แต่ละช่องพิกเซลเป็นสีเดียวกัน (ตามรูปทรงของสไตล์) ภาพยังคมเหมือนเดิมแต่บีบอัดได้ดีขึ้นมาก
  function flattenCells(data, w, h, stamp) {
    const n = stamp.width;
    const mask = stamp.getContext('2d').getImageData(0, 0, n, n).data;
    const px = new Uint32Array(data.buffer);
    const mid = n >> 1;
    for (let y = 0; y < h; y += n) {
      for (let x = 0; x < w; x += n) {
        const inside = px[(y + mid) * w + x + mid], outside = px[(y + n - 1) * w + x + n - 1];
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) px[(y + j) * w + x + i] = mask[(j * n + i) * 4 + 3] > 127 ? inside : outside;
      }
    }
  }

  // พิกเซลที่เปลี่ยนสีน้อยจนมองไม่ออก ให้คงสีเดิม เฟรมถัดไปจะได้ไม่ต้องบันทึกซ้ำ
  function steady(data, shown, limit) {
    for (let o = 0; o < data.length; o += 4) {
      if (Math.abs(data[o] - shown[o]) <= limit && Math.abs(data[o + 1] - shown[o + 1]) <= limit && Math.abs(data[o + 2] - shown[o + 2]) <= limit) {
        data[o] = shown[o]; data[o + 1] = shown[o + 1]; data[o + 2] = shown[o + 2];
      } else {
        shown[o] = data[o]; shown[o + 1] = data[o + 1]; shown[o + 2] = data[o + 2];
      }
    }
  }

  async function exportGif() {
    const quality = $('gifsize').value;
    // delay หน่วยเป็น 1/100 วินาที
    const delay = quality === 'hd' ? 10 : 8, fps = 100 / delay;
    const { start, length } = range();
    const frames = Math.round(length * fps);
    const format = $('format').value;
    const off = document.createElement('canvas');
    const r = new Renderer(off);
    const size = FORMATS[format];
    r.setSize(format, { hd: size.video, md: Math.max(4, size.video - 2), sm: size.gif }[quality]);
    Object.assign(r, { style: view.style, message: view.message, titleStyle: view.titleStyle, zoom: view.zoom, pitch: view.pitch });
    const g = off.getContext('2d');
    // สไตล์ ASCII และตัวอักษรแบบเรียบมีเส้นละเอียดกว่าช่องพิกเซล จึงไม่ปรับ
    const flat = r.style === 'pixel' && r.titleStyle !== 'classic';
    const grab = (time) => {
      r.render(time, angleAt(time));
      const data = g.getImageData(0, 0, off.width, off.height).data;
      if (flat) flattenCells(data, off.width, off.height, r.stamp[r.style]);
      return data;
    };

    closePanels();
    $('result').hidden = true;
    setBusy(true, 'กำลังเตรียมสี…');
    try {
      await new Promise((f) => setTimeout(f, 30));
      const samples = [0.15, 0.4, 0.6, 0.8, 0.97].map((k) => grab(start + length * k));
      const enc = new window.GifEncoder(off.width, off.height, window.buildPalette(samples, quality === 'hd' ? 127 : 255));
      let shown = null;
      for (let i = 0; i < frames; i++) {
        const frame = grab(start + i / fps);
        if (shown) steady(frame, shown, 10); else shown = frame.slice();
        enc.addFrame(frame, delay);
        $('status').textContent = `กำลังสร้าง GIF ${Math.round(((i + 1) / frames) * 100)}%`;
        await new Promise((f) => setTimeout(f, 0));
      }
      syncMusic();
      setBusy(false);
      deliver(enc.finish(), 'christmas-tree.gif', 'สร้าง GIF เสร็จแล้ว');
    } catch (err) {
      setBusy(false, 'สร้าง GIF ไม่สำเร็จ: ' + err.message);
    }
  }

  async function exportVideo() {
    if (!window.MediaRecorder || !canvas.captureStream) {
      closePanels();
      $('status').textContent = 'เบราว์เซอร์นี้อัดวิดีโอไม่ได้ ลอง Chrome หรือ Safari รุ่นใหม่';
      return;
    }
    const wantSound = $('sound').value === 'on';
    const type = (wantSound
      ? ['video/mp4;codecs=avc1.64002A,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/webm;codecs=vp9,opus']
      : ['video/mp4;codecs=avc1.64002A', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9'])
      .concat('video/webm', 'video/mp4')
      .find((m) => MediaRecorder.isTypeSupported(m));
    const { start, length } = range();
    closePanels();
    $('result').hidden = true;
    setBusy(true, 'กำลังอัดวิดีโอ… เปิดแท็บนี้ค้างไว้');
    let interrupted = false, lock = null;
    const watch = () => { if (document.hidden) interrupted = true; };
    document.addEventListener('visibilitychange', watch);
    try {
      // เสียง: เตรียมเพลงให้เสร็จก่อนเริ่มอัด
      const ac = window.Music.context();
      window.Music.stop();
      await window.Music.render();
      // ถ้าระบบเสียงไม่ทำงาน ห้ามใส่แทร็กเสียง เพราะจะได้ไฟล์เปล่า
      await Promise.race([ac.resume(), new Promise((f) => setTimeout(f, 1000))]);
      const sound = wantSound && ac.state === 'running';
      const audio = ac.createMediaStreamDestination();
      view.render(start, angleAt(start));
      const stream = canvas.captureStream(30);
      if (sound) audio.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
      const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6 });
      const chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const stopped = new Promise((ok, fail) => { rec.onstop = ok; rec.onerror = (e) => fail(e.error); });
      // คลิปวนใช้ครึ่งหลังของเพลง เพราะจบลงคอร์ดพอดี
      if (sound) await window.Music.play(start === 0 ? 0 : window.Music.LENGTH / 2, [audio, ac.destination]);
      rec.start();
      // กันหน้าจอมือถือดับระหว่างอัด
      if (navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { lock = l; }, () => {});
      await new Promise((done) => {
        const t0 = performance.now();
        const step = () => {
          const el = (performance.now() - t0) / 1000;
          if (el >= length) return done();
          view.render(start + el, angleAt(start + el));
          $('status').textContent = `กำลังอัดวิดีโอ ${Math.round((el / length) * 100)}% (เปิดแท็บนี้ค้างไว้)`;
          requestAnimationFrame(step);
        };
        step();
      });
      rec.stop();
      await stopped;
      stream.getTracks().forEach((track) => track.stop());
      const ext = type.startsWith('video/mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type });
      if (interrupted) throw new Error('มีการสลับหน้าจอระหว่างอัด ลองใหม่อีกครั้ง');
      if (!blob.size) throw new Error('ได้ไฟล์เปล่า ลองใหม่อีกครั้ง');
      window.Music.stop();
      syncMusic();
      setBusy(false);
      deliver(blob, `christmas-tree.${ext}`, sound ? 'อัดวิดีโอเสร็จแล้ว (มีเพลง)'
        : wantSound ? 'อัดวิดีโอเสร็จแล้ว แต่ไม่มีเสียง (เบราว์เซอร์บล็อกเสียง)' : 'อัดวิดีโอเสร็จแล้ว (ไม่มีเพลง)');
    } catch (err) {
      window.Music.stop();
      syncMusic();
      setBusy(false, 'อัดวิดีโอไม่สำเร็จ: ' + err.message);
    } finally {
      document.removeEventListener('visibilitychange', watch);
      if (lock) lock.release();
    }
  }

  // เริ่มพร้อมเพลง: ถ้าเบราว์เซอร์บล็อกเสียงอัตโนมัติ ให้รอผู้ใช้แตะก่อน
  function begin() {
    waiting = false;
    $('start').hidden = true;
    t = 0; spinAngle = 0;
    syncMusic();
  }

  async function autoStart() {
    waiting = true;
    try {
      await window.Music.render();
      const ac = window.Music.context();
      await Promise.race([ac.resume(), new Promise((f) => setTimeout(f, 300))]);
      if (ac.state === 'running') return begin();
      $('start').hidden = false;
    } catch (err) {          // เครื่องไม่รองรับเสียง: เล่นภาพต่อได้ตามปกติ
      waiting = false;
    }
  }
  $('start').onclick = begin;

  $('gif').onclick = exportGif;
  $('video').onclick = exportVideo;

  apply();
  if (!frozen) autoStart();
  requestAnimationFrame(tick);
})();
