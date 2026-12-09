/* เพลง Jingle Bells (สาธารณสมบัติ) สังเคราะห์เสียงแบบ 8-bit
 * ท่อนฮุก 16 ห้อง = 16 วินาทีพอดี ตรงกับคลิปเต็ม
 */
(function (global) {
  'use strict';
  const BEAT = 0.25, LENGTH = 16, RATE = 44100;
  const N = { G2: 43, A2: 45, B2: 47, C3: 48, D3: 50, E3: 52, F3: 53, G3: 55,
    G4: 67, C5: 72, D5: 74, E5: 76, F5: 77, G5: 79 };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // [โน้ต, จำนวนจังหวะ]
  const opening = 'E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 ' +
    'F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 ';
  const melody = (opening + 'E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 ' + opening + 'G5:1 G5:1 F5:1 D5:1 C5:4')
    .split(' ').map((s) => s.split(':'));
  // คอร์ดของแต่ละห้อง
  const bars = 'C C C C F C D G C C C C F C G C'.split(' ');
  const bass = { C: ['C3', 'G2'], F: ['F3', 'C3'], D: ['D3', 'A2'], G: ['G3', 'D3'] };

  function tone(ac, type, freq, at, dur, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.008);
    g.gain.linearRampToValueAtTime(vol * 0.55, at + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, at + dur * 0.95);
    o.connect(g).connect(ac.destination);
    o.start(at);
    o.stop(at + dur);
  }

  let cached = null;
  function render() {
    if (cached) return cached;
    const Offline = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    const ac = new Offline(1, RATE * LENGTH, RATE);

    let at = 0;
    for (const [name, beats] of melody) {
      const dur = beats * BEAT;
      tone(ac, 'square', hz(N[name]), at, dur, 0.16);
      at += dur;
    }
    bars.forEach((chord, bar) => {
      for (let b = 0; b < 4; b++) tone(ac, 'triangle', hz(N[bass[chord][b % 2]]), (bar * 4 + b) * BEAT, BEAT, 0.28);
    });

    // กระดิ่งเลื่อน: เสียงซ่าแหลมสั้น ๆ ทุกครึ่งจังหวะ
    const noise = ac.createBuffer(1, RATE * 0.12, RATE);
    const data = noise.getChannelData(0);
    let seed = 7;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 1073741823.5 - 1) * Math.exp(-i / (RATE * 0.025));
    }
    for (let i = 0; i < LENGTH / (BEAT / 2); i++) {
      const src = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = noise;
      hp.type = 'highpass';
      hp.frequency.value = 7000;
      g.gain.value = i % 2 ? 0.05 : 0.13;
      src.connect(hp).connect(g).connect(ac.destination);
      src.start(i * (BEAT / 2));
    }
    cached = ac.startRendering();
    return cached;
  }

  let live = null, source = null, token = 0;
  function context() {
    if (!live) live = new (global.AudioContext || global.webkitAudioContext)();
    live.resume();   // ต้องเรียกจากการคลิก ไม่เช่นนั้นเบราว์เซอร์จะบล็อกเสียง
    return live;
  }

  function stop() {
    token++;
    if (source) { source.stop(); source.disconnect(); source = null; }
  }

  // เล่นวนจากตำแหน่ง offset (วินาที) ไปยัง destination (ลำโพง หรือ ตัวอัดวิดีโอ)
  async function play(offset, destinations) {
    const ac = context();
    stop();
    const mine = token;
    const buffer = await render();
    if (mine !== token) return;      // มีคำสั่งใหม่เข้ามาระหว่างรอ
    source = ac.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    for (const d of destinations || [ac.destination]) source.connect(d);
    source.start(0, offset % LENGTH);
  }

  global.Music = { play, stop, context, render, LENGTH };
})(window);
