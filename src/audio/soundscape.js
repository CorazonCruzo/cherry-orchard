// Звук сада целиком синтезируется: ветер и листва слушают то же поле порывов, что и трава;
// самовар поёт и кипит по температуре воды; струя меняет тон по мере наполнения чашки.
// Две шины: «сад» и «дом». За порогом сад звучит сквозь стены — глуше и тише; шаги, половицы и часы живут в доме.
import { clamp, damp, smooth, rng } from '../core/util.js';

export class Soundscape {
  constructor() { this.ctx = null; this.on = false; this.volume = .8; this.t = 0; this.next = { bird: 2, cuckoo: 14, thunder: 6, cricket: 0, pop: 0, stovePop: 0, bubble: 0, night: 5, string: 90 }; this.mix = { birds: 1, crickets: 0, thunder: 0 }; this.r = rng(Date.now() & 0xffff); }
  start() {
    if (this.ctx) { this.ctx.resume(); return; } const C = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!C) return; const c = this.ctx = new C({ latencyHint: 'interactive' });
    this.master = c.createGain(); this.master.gain.value = 0; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .3; this.master.connect(comp).connect(c.destination);
    this.out = c.createGain(); this.wall = c.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.Q.value = .3; this.wall.frequency.value = 18000; this.out.connect(this.wall).connect(this.master); this.home = c.createGain(); this.home.connect(this.master); const box = c.createConvolver(), bw = c.createGain(); this.muff = 0;
    this.white = this.noise(4, 0); this.pink = this.noise(6, 1); this.brown = this.noise(6, 2); this.hall = c.createConvolver(); this.hall.buffer = this.impulse(3.4); const wet = this.wet = c.createGain(); wet.gain.value = .5; this.hall.connect(wet).connect(this.out); box.buffer = this.impulse(.55); bw.gain.value = .42; this.home.connect(box).connect(bw).connect(this.master); this.clockPan = this.panner(.7, 1.5, this.home);
    { const s = this.loop(this.brown, .5), g = this.roomG = c.createGain(), b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 170; g.gain.value = 0; s.connect(b).connect(g).connect(this.master); } // тишина деревянного дома
    // Ветер: низкий гул, средний шум крон, высокий шелест листа — два плана слева и справа
    this.windV = [-.6, .55].map((pan, i) => { const p = c.createStereoPanner(); p.pan.value = pan; p.connect(this.out); const v = {}; for (const [k, buf, type, f, q] of [['low', this.brown, 'lowpass', 260, .4], ['mid', this.pink, 'bandpass', 620, .55], ['leaf', this.white, 'bandpass', 4300, .5]]) { const s = this.loop(buf, .92 + i * .13), b = c.createBiquadFilter(), g = c.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(p); v[k] = { b, g }; } return v; });
    // Самовар: пение — узкие резонансы пузырьков на горячей стенке, кипение — низкое бормотание
    const at = this.samPan = this.panner(1.0, 1.1); this.sing = [[1180, 26], [1735, 34], [2390, 30], [3320, 22]].map(([f, q], i) => { const s = this.loop(this.white, .8 + i * .11), b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(at); return { b, g, f }; }); const bs = this.loop(this.brown, 1.7), bb = c.createBiquadFilter(); this.boilG = c.createGain(); bb.type = 'bandpass'; bb.frequency.value = 330; bb.Q.value = .8; this.boilG.gain.value = 0; bs.connect(bb).connect(this.boilG).connect(at); const hs = this.loop(this.white, 1.2), hb = c.createBiquadFilter(); this.hissG = c.createGain(); hb.type = 'highpass'; hb.frequency.value = 5200; this.hissG.gain.value = 0; hs.connect(hb).connect(this.hissG).connect(at);
    // Струя
    const pp = this.pourPan = this.panner(.8, 1); this.pour = [[900, 5, 1], [2300, 2.2, .35], [420, 7, .8]].map(([f, q, a]) => { const s = this.loop(this.white, 1.05), b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(pp); return { b, g, f, a }; });
    // Пчёлы в цвету: еле слышный гул
    const o = c.createOscillator(), o2 = c.createOscillator(), bf = c.createBiquadFilter(); this.beeG = c.createGain(); o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = 212; o2.frequency.value = 227; bf.type = 'bandpass'; bf.frequency.value = 460; bf.Q.value = 1.1; this.beeG.gain.value = 0; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .37; lg.gain.value = 14; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); const bp = this.panner(3, 1); this.place(bp, 1.2, 1.4, -5.6); o.connect(bf); o2.connect(bf); bf.connect(this.beeG).connect(bp); o.start(); o2.start(); lfo.start();
  }
  set enabled(v) { if (v) this.start(); this.on = v; if (this.ctx) this.master.gain.setTargetAtTime(v ? this.volume : 0, this.ctx.currentTime, v ? .9 : .25); }
  noise(sec, kind) { const c = this.ctx, n = sec * c.sampleRate | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0, l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 0) d[i] = w * .5; else if (kind === 1) { b0 = .99765 * b0 + w * .0990460; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .14; } else { l = (l + .02 * w) / 1.02; d[i] = l * 3.2; } } const f = Math.min(n >> 3, c.sampleRate * .2 | 0); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * Math.sqrt(k) + d[n - f + i] * Math.sqrt(1 - k); } const out = c.createBuffer(1, n - f, c.sampleRate); out.copyToChannel(d.subarray(0, n - f), 0); return out; }
  impulse(sec) { const c = this.ctx, n = sec * c.sampleRate | 0, b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; for (let i = 0; i < n; i++) { const k = i / n, w = Math.random() * 2 - 1, a = .5 - .42 * k; l += (w - l) * a; d[i] = l * Math.pow(1 - k, 2.6) * .5; } } return b; }
  loop(buf, rate) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * buf.duration); return s; }
  panner(ref = 1, roll = 1, bus = this.out) { const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.connect(bus); return p; }
  place(p, x, y, z) { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); }
  // ── Голоса ──
  chirp(notes, p, { gain = .05, wet = .35, type = 'sine' } = {}) { // notes: [t, f0, f1, длительность, сила]
    const c = this.ctx, t0 = c.currentTime + .03, o = c.createOscillator(), g = c.createGain(), w = c.createGain(); o.type = type; g.gain.value = 0; w.gain.value = wet; o.connect(g); g.connect(p); g.connect(w).connect(this.hall); let end = 0; for (const [t, f0, f1, d, a = 1] of notes) { const s = t0 + t; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + d); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(gain * a, s + Math.min(.012, d * .3)); g.gain.setTargetAtTime(0, s + d * .6, d * .16); end = Math.max(end, t + d); } o.start(t0); o.stop(t0 + end + .4); setTimeout(() => { p.disconnect(); }, (end + 1.4) * 1000);
  }
  spot(far = 14, y = 4) { const p = this.panner(5, .9), a = this.r() * Math.PI * 1.3 - .65 * Math.PI; this.place(p, Math.sin(a) * far, y, -Math.cos(a) * far); return p; }
  bird() {
    const r = this.r, k = r.int(0, 4), n = [], p = this.spot(r.range(7, 22), r.range(3, 9));
    if (k === 0) for (let i = 0, t = 0; i < r.int(5, 11); i++) { const h = r() < .5; n.push([t, h ? 4700 : 3900, h ? 4000 : 3500, .09]); t += r.range(.20, .26); } // пеночка-теньковка
    else if (k === 1) for (let i = 0, t = 0; i < r.int(3, 6); i++) { n.push([t, 5200, 5000, .10], [t + .15, 3700, 3650, .13]); t += .36; } // синица
    else if (k === 2) { let t = 0; const f = r.range(3000, 3600); for (let i = 0; i < 9; i++) { n.push([t, f * (1.5 - i * .05), f * (1.2 - i * .05), .07]); t += .105 - i * .004; } n.push([t, f * 1.5, f * .7, .16, 1.2], [t + .19, f * .9, f * 1.4, .12]); } // зяблик
    else if (k === 3) { let t = 0; for (let i = 0; i < r.int(3, 5); i++) { const f = r.range(1700, 2600); n.push([t, f, f * r.range(.8, 1.3), r.range(.12, .28)]); t += r.range(.2, .34); } n.push([t, 3400, 4600, .09, .5]); } // чёрный дрозд
    else { const f = r.range(6200, 7000); for (let i = 0; i < 16; i++) n.push([i * .055, f, f * .9, .035, .5]); } this.chirp(n, p, { gain: .055 * r.range(.5, 1) });
  }
  nightingale() { const r = this.r, n = [], p = this.spot(17, 4); let t = 0; const f = r.range(1900, 2500); for (let i = 0; i < r.int(3, 5); i++) { n.push([t, f, f * .97, .24, .3 + i * .16]); t += .31; } const m = r.int(7, 13), g = r.range(2300, 4100); for (let i = 0; i < m; i++) { n.push([t, g * 1.25, g * .72, .052]); t += .078; } n.push([t + .05, g * .8, g * 1.7, .12, .8]); this.chirp(n, p, { gain: .062, wet: .6 }); }
  cuckoo() { const p = this.spot(40, 8), n = [], k = this.r.int(3, 7); for (let i = 0; i < k; i++) n.push([i * 1.22, 690, 668, .17], [i * 1.22 + .36, 548, 532, .27, .9]); this.chirp(n, p, { gain: .20, wet: .9, type: 'triangle' }); }
  cricket() { const p = this.spot(this.r.range(4, 11), .2), f = this.r.range(4100, 4700), n = []; for (let j = 0; j < this.r.int(2, 5); j++) for (let i = 0; i < 4; i++) n.push([j * .42 + i * .034, f, f * .99, .018, .5 + i * .16]); this.chirp(n, p, { gain: .020, wet: .1 }); }
  burst(buf, { f = 800, f1 = f, q = 1, a = .005, d = .3, gain = .2, type = 'bandpass', p = this.out, wet = 0, at = 0, rate = 1 }) { const c = this.ctx, t = c.currentTime + .01 + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + a); g.gain.setTargetAtTime(0, t + a, d * .34); s.connect(b).connect(g); g.connect(p); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.hall); } s.start(t, Math.random() * Math.max(0, buf.duration - d * 3 - .1)); s.stop(t + a + d * 2.6); }
  thunder() { const r = this.r, k = r.range(.6, 1); for (let i = 0; i < 6; i++) this.burst(this.brown, { type: 'lowpass', f: r.range(120, 230), f1: 42, q: .5, a: r.range(.15, .6), d: r.range(1.4, 2.6), gain: .62 * k * r.range(.4, 1), wet: .7, at: i * r.range(.25, .75), rate: r.range(.5, .9) }); }
  ember() { if (!this.on || !this.ctx) return; for (let i = 0; i < 9; i++) this.burst(this.white, { f: this.r.range(1400, 4600), q: 3, a: .001, d: this.r.range(.01, .05), gain: this.r.range(.04, .16), p: this.samPan, at: this.r() * 1.3 }); this.burst(this.pink, { f: 380, f1: 900, q: .7, a: .5, d: .9, gain: .13, p: this.samPan }); this.metal(.05); }
  metal(gain = .06, p = this.samPan) { if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime + .01; [[1, 1], [2.71, .5], [4.9, .3], [7.3, .16]].forEach(([k, a]) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 905 * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * a, t + .002); g.gain.setTargetAtTime(0, t + .004, .11 / Math.sqrt(k)); o.connect(g).connect(p); o.start(t); o.stop(t + 1); }); }
  china(gain = .05) { if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime + .01; [[1, 1], [1.83, .5], [2.94, .4], [4.4, .2]].forEach(([k, a]) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 2140 * k; g.gain.setValueAtTime(gain * a, t); g.gain.setTargetAtTime(0, t + .002, .06 / k + .02); o.connect(g).connect(this.pourPan); o.start(t); o.stop(t + .6); }); }
  /** Шаг по доскам. В комнатах мягче, и старые половицы иногда отвечают скрипом. */
  wood(inside = false) { if (!this.on || !this.ctx) return; const p = inside ? this.home : this.out, r = this.r; this.burst(this.brown, { type: 'lowpass', f: inside ? 210 : 260, f1: 90, a: .004, d: .09, gain: inside ? .24 : .32, p }); if (r() < (inside ? .24 : .16)) { const f = r.range(380, 640); this.burst(this.pink, { f, f1: f * r.range(1.1, 1.5), q: 26, a: .06, d: .24, gain: .085, p, at: .03 }); if (inside && r() < .5) this.burst(this.pink, { f: f * 1.9, f1: f * 1.6, q: 30, a: .04, d: .13, gain: .035, p, at: .15 }); } }
  /** Ход напольных часов: «тик» выше, «так» ниже. Сквозь стену доходит только глухой удар. */
  tick(side, near) { if (!this.on || !this.ctx) return; const p = this.clockPan; this.burst(this.white, { f: side ? 2500 : 2050, q: 5, a: .0008, d: .012, gain: .10 * near, p }); this.burst(this.brown, { f: side ? 430 : 360, q: 6, a: .001, d: .035, gain: .34 * (.35 + .65 * near), p }); }
  /** Бой: пружинный гонг внутри корпуса. */
  strike(n = 1) { if (!this.on || !this.ctx) return; const c = this.ctx; for (let i = 0; i < n; i++) [[1, 1, 1.5], [2.76, .42, .8], [5.4, .22, .4], [.5, .22, 1.8]].forEach(([k, a, d]) => { const t = c.currentTime + .03 + i * 1.35, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 392 * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.10 * a, t + .004); g.gain.setTargetAtTime(0, t + .01, d * .55); o.connect(g).connect(this.clockPan); o.start(t); o.stop(t + d * 4); }); }
  grassStep() { if (!this.on || !this.ctx) return; this.burst(this.white, { f: 2600, f1: 1500, q: .6, a: .03, d: .12, gain: .035 }); }
  boughShake(at) {
    if (!this.on || !this.ctx) return;
    const p = this.panner(2.6, .85);
    this.place(p, at[0], at[1], at[2]);
    this.burst(this.pink, { f: 420, f1: 980, q: .7, a: .018, d: .24, gain: .18, p, wet: .28 });
    this.burst(this.white, { f: 2600, f1: 4200, q: .55, a: .02, d: .26, gain: .11, p, wet: .22 });
    this.burst(this.white, { f: 3400, f1: 2100, q: .65, a: .05, d: .32, gain: .085, p, wet: .24, at: .13 });
    this.burst(this.white, { f: 2900, f1: 1800, q: .6, a: .06, d: .28, gain: .055, p, wet: .20, at: .28 });
    setTimeout(() => { try { p.disconnect(); } catch {} }, 1800);
  }
  page() { if (!this.on || !this.ctx) return; this.burst(this.white, { f: 2400, f1: 5200, q: .8, a: .04, d: .16, gain: .035, p: this.samPan }); }
  /** Звук открытия чугунной дверцы голландской печи и живого берёзового огня в топке. */
  stoveFire(open = true) {
    if (!this.on || !this.ctx) return;
    const p = this.home;
    // Чугунный щелчок задвижки / дверцы
    this.burst(this.white, { f: open ? 1380 : 960, f1: 620, q: 4.5, a: .002, d: .045, gain: .14, p });
    this.burst(this.brown, { type: 'lowpass', f: 320, f1: 110, a: .004, d: .11, gain: .20, p });
    if (open) {
      // Тёплая тяга воздуха и первые трески берёзовых поленьев
      this.burst(this.pink, { f: 360, f1: 720, q: .8, a: .14, d: .75, gain: .11, p, at: .04 });
      for (let i = 0; i < 6; i++) this.burst(this.white, { f: this.r.range(1600, 4400), q: 3.2, a: .001, d: this.r.range(.008, .035), gain: this.r.range(.04, .12), p, at: .12 + this.r() * .85 });
    }
  }
  /** Мягкий деревянный стук отскока волчка от ножки мебели или плинтуса. */
  woodKnock(power = .6) {
    if (!this.on || !this.ctx) return;
    this.burst(this.brown, { f: 460 + 260 * power, f1: 220, q: 4.5, a: .001, d: .045, gain: .08 + .14 * power, p: this.home });
  }
  /** Звук детского волчка (сила запуска меняет высоту и длительность!) или поющей жестяной юлы. */
  spinTop(isYula = false, power = .65) {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + .01, p = this.home, kP = clamp(power, .2, 1);
    this.burst(this.pink, { f: isYula ? 1150 : 520 + 280 * kP, f1: isYula ? 1850 : 340, q: 2.2, a: .004, d: .07, gain: .10 + .08 * kP, p });
    const dur = isYula ? 6.4 : 2.8 + 6.4 * kP;
    const master = c.createGain();
    master.gain.setValueAtTime(0, t);
    master.gain.linearRampToValueAtTime((isYula ? .048 : .022 + .026 * kP), t + .16);
    master.gain.exponentialRampToValueAtTime(.0008, t + dur);
    master.connect(p);
    const ratios = isYula ? [[1, 1, 'triangle'], [1.5, .55, 'sine'], [2.0, .38, 'sine'], [2.98, .18, 'sine']] : [[1, 1, 'sine'], [2.02, .35, 'triangle']];
    const f0 = isYula ? 310 : 145 + 115 * kP, f1 = isYula ? 148 : 82 + 24 * kP;
    for (const [k, a, type] of ratios) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; g.gain.value = a;
      o.frequency.setValueAtTime(f0 * k, t);
      o.frequency.exponentialRampToValueAtTime(f1 * k, t + dur);
      o.connect(g).connect(master); o.start(t); o.stop(t + dur + .1);
    }
    this.burst(this.pink, { f: isYula ? 720 : 420 + 220 * kP, f1: 220, q: 2.6, a: .12, d: dur * .65, gain: isYula ? .035 : .035 + .035 * kP, p });
  }
  /** «Отдалённый звук, точно с неба, звук лопнувшей струны, замирающий, печальный». */
  string() { const c = this.ctx, t = c.currentTime + .05, p = this.spot(34, 26), g = c.createGain(), w = c.createGain(); w.gain.value = 1.5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .008); g.gain.setTargetAtTime(.10, t + .02, .25); g.gain.setTargetAtTime(0, t + .8, 1.9); g.connect(p); g.connect(w).connect(this.hall); [[1, 1, 'triangle'], [2.003, .42, 'sine'], [3.01, .26, 'sine'], [4.03, .15, 'sine'], [5.07, .09, 'sine']].forEach(([k, a, type]) => { const o = c.createOscillator(), q = c.createGain(); o.type = type; o.frequency.setValueAtTime(196 * k * 1.12, t); o.frequency.exponentialRampToValueAtTime(174 * k, t + .16); o.frequency.exponentialRampToValueAtTime(139 * k, t + 6); q.gain.value = a; o.connect(q).connect(g); o.start(t); o.stop(t + 9); }); this.burst(this.white, { f: 3100, f1: 700, q: 2, a: .001, d: .05, gain: .05, p, wet: 1 }); }
  axe() { const p = this.spot(38, 2); for (let i = 0; i < 5; i++) this.burst(this.brown, { type: 'bandpass', f: 330, f1: 180, q: 2.5, a: .002, d: .10, gain: 1.3, p, wet: 1.1, at: i * 1.45 + this.r() * .12 }); }
  cue(name) { if (!this.on || !this.ctx) return; ({ string: () => this.string(), axe: () => this.axe(), thunder: () => this.thunder(), cuckoo: () => this.cuckoo(), nightingale: () => this.nightingale() })[name]?.(); }
  // ── Кадр ──
  update(dt, { camera, wind, samovar, cup, samPos, mix, area = null, clock = null, stove = null }) {
    if (!this.ctx || !this.on) return; const c = this.ctx, now = c.currentTime, set = (p, v, k = .12) => p.setTargetAtTime(v, now, k); this.t += dt; for (const k in this.mix) this.mix[k] = damp(this.mix[k], mix[k] ?? 0, .5, dt);
    const L = c.listener, p = camera.position, e = camera.matrixWorld.elements; if (L.positionX) { set(L.positionX, p.x, .05); set(L.positionY, p.y, .05); set(L.positionZ, p.z, .05); L.forwardX.value = -e[8]; L.forwardY.value = -e[9]; L.forwardZ.value = -e[10]; L.upX.value = e[4]; L.upY.value = e[5]; L.upZ.value = e[6]; } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
    const wallOf = { dining: .52, kitchen: .74, seni: .46, nursery: .66, study: .92 }; this.muff = damp(this.muff, area ? wallOf[area] * smooth(2.4, 3.8, p.z) : 0, 2.2, dt); const m = this.muff; set(this.wall.frequency, 18000 * Math.pow(620 / 18000, m), .1); set(this.out.gain, 1 - .42 * m, .1); set(this.roomG.gain, .20 * smooth(0, .5, m), .3); if (clock) { this.place(this.clockPan, ...clock.at); const k = Math.floor(clock.t + .5); if (k !== this.beat) { this.beat = k; if (m > .2) this.tick(k & 1, area === 'study' ? 1 : .15); } }
    this.windV.forEach((v, i) => { const s = wind.level * (.22 + .95 * wind.gust(p.x + (i ? 5 : -5), p.z - 4)), k = 1; set(v.low.g.gain, s * .34 * k); set(v.mid.g.gain, s * .20 * k); set(v.leaf.g.gain, Math.pow(s, 1.35) * .105); set(v.mid.b.frequency, 460 + s * 520); set(v.leaf.b.frequency, 3400 + s * 1900); });
    this.place(this.samPan, ...samPos); this.place(this.pourPan, ...samPos); const T = samovar.temp, S = samovar.singing, B = samovar.boiling; this.sing.forEach((v, i) => { const wob = 1 + .012 * Math.sin(this.t * (1.3 + i * .7)) + .006 * Math.sin(this.t * 6.1 + i); set(v.b.frequency, v.f * (.80 + .34 * smooth(45, 97, T)) * wob); set(v.g.gain, S * [.50, .42, .26, .16][i] * (.7 + .3 * Math.sin(this.t * (.9 + i * .37) + i))); }); set(this.boilG.gain, B * .62 * (.8 + .2 * Math.sin(this.t * 5.3))); set(this.hissG.gain, (B * .030 + S * .010)); set(this.beeG.gain, .010 * this.mix.birds * (1 - .8 * wind.level));
    const on = samovar.uPour.value, f = clamp(cup.level); this.pour.forEach((v, i) => { set(v.b.frequency, v.f * (1 + (i === 0 ? 1.15 : i === 2 ? 1.5 : .2) * f) * (1 + .06 * Math.sin(this.t * 19 + i)), .05); set(v.g.gain, on * v.a * .16 * (.8 + .3 * Math.random()), .05); });
    const n = this.next, r = this.r, due = k => this.t > n[k], M = this.mix; if (on > .5 && due('bubble')) { const q = 620 + 900 * f + r.range(-180, 380); this.chirp([[0, q, q * r.range(1.15, 1.7), r.range(.018, .04)]], this.panner(.8, 1), { gain: .03, wet: 0 }); n.bubble = this.t + r.range(.03, .12); }
    if (B > .25 && on < .5 && due('bubble')) { const q = r.range(240, 520); this.burst(this.brown, { f: q, f1: q * 1.5, q: 7, a: .008, d: .05, gain: .35 * B, p: this.samPan }); n.bubble = this.t + r.range(.05, .22); } if (samovar.fire > .1 && due('pop')) { this.burst(this.white, { f: r.range(1600, 5200), q: 3, a: .001, d: r.range(.006, .03), gain: .11 * samovar.fire * r(), p: this.samPan }); n.pop = this.t + r.range(.12, 1.5) / (samovar.fire + .3); }
    if (stove?.isOpen && area === 'dining' && due('stovePop')) { this.burst(this.white, { f: r.range(1500, 4600), q: 3.2, a: .001, d: r.range(.006, .032), gain: .09 * stove.level * (.4 + .6 * r()), p: this.home }); n.stovePop = this.t + r.range(.14, .85); }
    const dawn = clamp((M.birds - 1) * 3); if (due('bird')) { if (r() < M.birds) this.bird(); if (r() < dawn * .5) this.bird(); n.bird = this.t + r.range(1.4, 5.5) * (1 - .62 * dawn); } // на заре поют все сразу
    if (due('cuckoo')) { if (r() < M.birds * .75) this.cuckoo(); n.cuckoo = this.t + r.range(26, 70); } if (due('cricket')) { if (r() < M.crickets) this.cricket(); n.cricket = this.t + r.range(.25, 1.1); } if (due('night')) { if ((M.crickets > .7 && M.birds < .3) || r() < dawn * .55) this.nightingale(); n.night = this.t + r.range(5, 13); } if (due('thunder')) { if (M.thunder > .5) this.thunder(); n.thunder = this.t + r.range(15, 38); } if (due('string')) { if (M.crickets > .7 && r() < .5) this.string(); n.string = this.t + r.range(140, 300); }
  }
}
