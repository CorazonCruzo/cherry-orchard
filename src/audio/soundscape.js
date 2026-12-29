// Звук сада целиком синтезируется: ветер и листва слушают то же поле порывов, что и трава;
// самовар поёт и кипит по температуре воды; струя меняет тон по мере наполнения чашки.
// Две шины: «сад» и «дом». За порогом сад звучит сквозь стены — глуше и тише; шаги, половицы и часы живут в доме.
import { clamp, damp, smooth, rng } from '../core/util.js';

export class Soundscape {
  constructor() { this.ctx = null; this.on = false; this.volume = .42; this.t = 0; this.mixSynced = false; this.next = { bird: .35, cuckoo: 9, thunder: 2.2, cricket: .25, pop: 0, stovePop: 0, bubble: 0, night: 2.0, string: 90 }; this.mix = { birds: 1, crickets: 0, thunder: 0 }; this.r = rng(Date.now() & 0xffff); }
  start() {
    if (this.ctx) return this.ctx.resume?.().catch(() => {});
    const C = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!C) return; const c = this.ctx = new C({ latencyHint: 'interactive' });
    this.master = c.createGain(); this.master.gain.value = 0; const comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 2.2; comp.attack.value = .012; comp.release.value = .32; this.master.connect(comp).connect(c.destination);
    this.out = c.createGain(); this.wall = c.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.Q.value = .3; this.wall.frequency.value = 18000; this.out.connect(this.wall).connect(this.master); this.home = c.createGain(); this.home.connect(this.master); const box = c.createConvolver(), bw = c.createGain(); this.muff = 0;
    this.white = this.noise(4, 0); this.pink = this.noise(6, 1); this.brown = this.noise(6, 2); this.hall = c.createConvolver(); this.hall.buffer = this.impulse(3.4); const wet = this.wet = c.createGain(); wet.gain.value = .5; this.hall.connect(wet).connect(this.out); box.buffer = this.impulse(.55); bw.gain.value = .42; this.home.connect(box).connect(bw).connect(this.master); this.clockPan = this.panner(.7, 1.5, this.home);
    { const s = this.loop(this.brown, .5), g = this.roomG = c.createGain(), b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 170; g.gain.value = 0; s.connect(b).connect(g).connect(this.master); } // тишина деревянного дома
    // Ветер: низкий гул, средний шум крон, высокий шелест листа — два плана слева и справа
    this.windV = [-.6, .55].map((pan, i) => { const p = c.createStereoPanner(); p.pan.value = pan; p.connect(this.out); const v = {}; for (const [k, buf, type, f, q] of [['low', this.brown, 'lowpass', 260, .4], ['mid', this.pink, 'bandpass', 620, .55], ['leaf', this.white, 'bandpass', 4300, .5]]) { const s = this.loop(buf, .92 + i * .13), b = c.createBiquadFilter(), g = c.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(p); v[k] = { b, g }; } return v; });
    // Самовар: пение — узкие резонансы пузырьков на горячей стенке, кипение — низкое бормотание
    const at = this.samPan = this.panner(1.0, 1.1); this.sing = [[1180, 26], [1735, 34], [2390, 30], [3320, 22]].map(([f, q], i) => { const s = this.loop(this.white, .8 + i * .11), b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(at); return { b, g, f }; }); const bs = this.loop(this.brown, 1.7), bb = c.createBiquadFilter(); this.boilG = c.createGain(); bb.type = 'bandpass'; bb.frequency.value = 330; bb.Q.value = .8; this.boilG.gain.value = 0; bs.connect(bb).connect(this.boilG).connect(at); const hs = this.loop(this.white, 1.2), hb = c.createBiquadFilter(); this.hissG = c.createGain(); hb.type = 'highpass'; hb.frequency.value = 5200; this.hissG.gain.value = 0; hs.connect(hb).connect(this.hissG).connect(at);
    this.pourPan = this.panner(.8, 1);
    this.buildPour();
    // Пчёлы в цвету: еле слышный гул
    const o = c.createOscillator(), o2 = c.createOscillator(), bf = c.createBiquadFilter(); this.beeG = c.createGain(); o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = 212; o2.frequency.value = 227; bf.type = 'bandpass'; bf.frequency.value = 460; bf.Q.value = 1.1; this.beeG.gain.value = 0; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .37; lg.gain.value = 14; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); const bp = this.panner(3, 1); this.place(bp, 1.2, 1.4, -5.6); o.connect(bf); o2.connect(bf); bf.connect(this.beeG).connect(bp); o.start(); o2.start(); lfo.start();
    return c.state === 'suspended' ? c.resume?.().catch(() => {}) : Promise.resolve();
  }
  get running() { return this.on && this.ctx?.state === 'running'; }
  set enabled(v) {
    if (v) this.start();
    this.on = v;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(v ? this.volume : 0, now, v ? .22 : .18);
      if (v && this.t < .05) {
        this.next.bird = Math.min(this.next.bird, .35);
        this.next.cricket = Math.min(this.next.cricket, .25);
        this.next.night = Math.min(this.next.night, 2.0);
        this.next.thunder = Math.min(this.next.thunder, 2.2);
      }
    }
  }
  noise(sec, kind) { const c = this.ctx, n = sec * c.sampleRate | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0, l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 0) d[i] = w * .5; else if (kind === 1) { b0 = .99765 * b0 + w * .0990460; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .14; } else { l = (l + .02 * w) / 1.02; d[i] = l * 3.2; } } const f = Math.min(n >> 3, c.sampleRate * .2 | 0); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * Math.sqrt(k) + d[n - f + i] * Math.sqrt(1 - k); } const out = c.createBuffer(1, n - f, c.sampleRate); out.copyToChannel(d.subarray(0, n - f), 0); return out; }
  impulse(sec) { const c = this.ctx, n = sec * c.sampleRate | 0, b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; for (let i = 0; i < n; i++) { const k = i / n, w = Math.random() * 2 - 1, a = .5 - .42 * k; l += (w - l) * a; d[i] = l * Math.pow(1 - k, 2.6) * .5; } } return b; }
  loop(buf, rate) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * buf.duration); return s; }
  panner(ref = 1, roll = 1, bus = this.out) { const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.connect(bus); return p; }
  place(p, x, y, z) { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); }
  /** Короткие, органично затухающие пузырьки Миннаэрта горячей воды (тонкая струйка из самовара в фарфоровую чашку):
   * естественный разброс R = 0.45..2.15 мм, мягкое затухание 2.4..4.8 периода и лёгкий подъём тона при всплытии —
   * живое журчание воды в чашке без синтетических «писков» и без однообразного шума душа. */
  bubbles() {
    const c = this.ctx, hz = c.sampleRate, r = this.r;
    const buffer = c.createBuffer(1, Math.round(hz * 6.8), hz), data = buffer.getChannelData(0);
    const k = Math.sqrt(3 * 1.4 * 101325 / 980) / (2 * Math.PI);
    for (let t = 0; t < data.length; t += 1 + Math.floor(-Math.log(1 - r()) * hz / 96)) {
      const size = clamp(1.02 * Math.exp(.38 * r.gauss()), .46, 2.05);
      const burst = r.int(1, 4);
      for (let j = 0; j < burst; j++) {
        const radius = clamp(size * r.range(.65, 1.22), .42, 2.25);
        const f0 = k * 1000 / radius;
        const start = t + Math.floor(j * hz * r.range(.0005, .0032));
        const cycles = r.range(2.3, 4.6);
        const decay = cycles / f0, attack = .00028 + .38 / f0;
        const amp = .036 * Math.pow(radius, .62) * r.range(.26, 1) / Math.sqrt(burst);
        const glide = r.range(.09, .20) / Math.max(decay * hz, 1);
        let ph = r() * 2 * Math.PI, w = 2 * Math.PI * f0 / hz;
        const loss = Math.exp(-1 / (hz * decay)), onset = Math.exp(-1 / (hz * attack));
        let env = amp, gate = 1, at = start % data.length;
        const len = Math.min(Math.ceil(decay * 7 * hz), 2200);
        for (let i = 0; i < len; i++) {
          data[at] += (1 - gate) * env * Math.sin(ph);
          if (++at === data.length) at = 0;
          ph += w * (1 + glide * i);
          env *= loss; gate *= onset;
        }
      }
    }
    return buffer;
  }
  buildPour() {
    const c = this.ctx, bus = c.createGain(), drops = this.loop(this.bubbles(), 1);
    bus.gain.value = 0;
    bus.connect(this.pourPan);
    const band = (source, type, hz, Q, amount) => {
      const filter = c.createBiquadFilter(), gain = c.createGain();
      filter.type = type; filter.frequency.value = hz; filter.Q.value = Q;
      gain.gain.value = amount;
      source.connect(filter).connect(gain).connect(bus);
      return { filter, gain: gain.gain };
    };

    // Живая тонкая струя с неровным органическим дыханием (без ровного «шума крана»)
    const air = this.loop(this.pink, .96), hissSrc = this.loop(this.white, 1.08), midSrc = this.loop(this.pink, 1.23);
    const flutter = c.createGain(); flutter.gain.value = 1;
    const mod = c.createOscillator(), modG = c.createGain();
    mod.frequency.value = 5.3; modG.gain.value = .16;
    mod.connect(modG).connect(flutter.gain); mod.start();
    const mod2 = c.createOscillator(), modG2 = c.createGain();
    mod2.frequency.value = 11.7; modG2.gain.value = .11;
    mod2.connect(modG2).connect(flutter.gain); mod2.start();
    const stream = band(air, 'bandpass', 540, .85, .055);
    midSrc.connect(flutter);
    const splash = band(flutter, 'bandpass', 2100, .88, .085);
    const hiss = band(hissSrc, 'bandpass', 4900, .92, .038);
    // Мягкая россыпь пузырьков тонкой струи (влажный перелив без резких «бульков»)
    const direct = band(drops, 'bandpass', 2700, .58, .58);
    // Отчётливый тёплый резонанс воздушной полости фарфоровой чашки — слышно, как чашка наполняется!
    const drive = c.createGain(), airDrive = c.createGain(), dropDrive = c.createGain();
    airDrive.gain.value = .28; dropDrive.gain.value = .62;
    air.connect(airDrive).connect(drive);
    drops.connect(dropDrive).connect(drive);
    const cavity = band(drive, 'bandpass', 920, 3.25, .86);
    const cavity2 = band(drive, 'bandpass', 2400, 2.3, .22);
    // Деликатный звон тонкого фарфора в начале налива, затихающий по мере наполнения
    const rim = band(drops, 'bandpass', 3620, 10.5, .14);
    this.pour = { bus: bus.gain, drops, stream, splash, hiss, direct, cavity, cavity2, rim };
  }
  pourWater(tap, brew, level, now) {
    const p = this.pour, flow = clamp(Math.max(tap, brew)), fill = clamp(level);
    const set = (param, value, tau = .065) => param.setTargetAtTime(value, now, tau);
    set(p.bus, flow * (1 - .36 * brew), .024);
    if (flow < .001) return;
    // Плавный подъём тона полости чашки от пустого дна к краю (~780 Гц → ~2250 Гц)
    const depth = .052 - .044 * fill;
    const fCav = 345 / (4 * (depth + .029));
    set(p.cavity.filter.frequency, fCav, .085);
    set(p.cavity.gain, (.92 - .26 * fill) * (1 - .20 * brew));
    set(p.cavity2.filter.frequency, fCav * 2.35, .085);
    set(p.cavity2.gain, (.24 - .09 * fill) * (1 - .24 * brew));
    set(p.rim.filter.frequency, 3680 - 560 * fill);
    set(p.rim.gain, (.16 - .125 * fill) * (1 - .35 * brew));
    set(p.stream.filter.frequency, 440 + 230 * fill - 60 * brew);
    set(p.stream.gain, (.058 - .014 * fill) * (1 - .26 * brew));
    set(p.splash.filter.frequency, 1850 + 950 * fill - 260 * brew);
    set(p.splash.gain, (.088 - .020 * fill) * (1 - .34 * brew));
    set(p.hiss.gain, (.040 - .014 * fill) * (1 - .42 * brew));
    set(p.direct.gain, (.44 + .32 * smooth(0, .32, fill)) * (1 - .30 * brew));
    set(p.drops.playbackRate, .93 + .09 * flow + .10 * fill - .14 * brew);
  }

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
  /** В момент удара о колосник. Два коротких удара дерева, вздох тяги и россыпь тресков. */
  stoveThrowLog() {
    if (!this.on || !this.ctx) return;
    const p = this.home, r = this.r, pitch = r.range(.90, 1.10);
    for (const [at, k] of [[0, 1], [r.range(.060, .090), .46]]) {
      this.burst(this.brown, { f: 295 * pitch, f1: 118, q: 2, a: .002, d: .115, gain: .44 * k, p, at });
      this.burst(this.pink, { f: 890 * pitch, f1: 490, q: 3.5, a: .001, d: .052, gain: .48 * k, p, at });
      this.burst(this.white, { f: 2340, q: 9, a: .001, d: .078, gain: .105 * k, p, at });
    }
    this.burst(this.pink, { f: 240, f1: 820, q: .72, a: .19, d: 1.08, gain: .21, p, at: .03 });
    for (let i = 0; i < 15; i++) {
      const t = r();
      this.burst(this.white, { f: r.range(1350, 5100), q: r.range(1.6, 4), a: .0007,
        d: r.range(.008, .042), gain: r.range(.065, .17) * (1 - .36 * t), p, at: .12 + 2.6 * t * t });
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
  update(dt, { camera, wind, samovar, cup, samPos, pourPos, mix, area = null, clock = null, stove = null }) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    const c = this.ctx, now = c.currentTime, set = (p, v, k = .12) => p.setTargetAtTime(v, now, k);
    this.t += dt;
    if (!this.mixSynced) {
      this.mixSynced = true;
      for (const k in this.mix) this.mix[k] = mix[k] ?? 0;
    } else {
      for (const k in this.mix) this.mix[k] = damp(this.mix[k], mix[k] ?? 0, .5, dt);
    }
    const L = c.listener, p = camera.position, e = camera.matrixWorld.elements; if (L.positionX) { set(L.positionX, p.x, .05); set(L.positionY, p.y, .05); set(L.positionZ, p.z, .05); L.forwardX.value = -e[8]; L.forwardY.value = -e[9]; L.forwardZ.value = -e[10]; L.upX.value = e[4]; L.upY.value = e[5]; L.upZ.value = e[6]; } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
    const wallOf = { dining: .52, kitchen: .74, seni: .46, nursery: .66, study: .92 }; this.muff = damp(this.muff, area ? wallOf[area] * smooth(2.4, 3.8, p.z) : 0, 2.2, dt); const m = this.muff; set(this.wall.frequency, 18000 * Math.pow(620 / 18000, m), .1); set(this.out.gain, 1 - .42 * m, .1); set(this.roomG.gain, .065 * smooth(0, .5, m), .3); if (clock) { this.place(this.clockPan, ...clock.at); const k = Math.floor(clock.t + .5); if (k !== this.beat) { this.beat = k; if (m > .2) this.tick(k & 1, area === 'study' ? 1 : .15); } }
    this.windV.forEach((v, i) => { const s = wind.level * (.22 + .95 * wind.gust(p.x + (i ? 5 : -5), p.z - 4)), k = 1; set(v.low.g.gain, s * .14 * k); set(v.mid.g.gain, s * .085 * k); set(v.leaf.g.gain, Math.pow(s, 1.45) * .065); set(v.mid.b.frequency, 460 + s * 520); set(v.leaf.b.frequency, 3400 + s * 1900); });
    this.place(this.samPan, ...samPos); this.place(this.pourPan, ...pourPos); const T = samovar.temp, S = samovar.singing, B = samovar.boiling; this.sing.forEach((v, i) => { const wob = 1 + .012 * Math.sin(this.t * (1.3 + i * .7)) + .006 * Math.sin(this.t * 6.1 + i); set(v.b.frequency, v.f * (.80 + .34 * smooth(45, 97, T)) * wob); set(v.g.gain, S * [.50, .42, .26, .16][i] * (.7 + .3 * Math.sin(this.t * (.9 + i * .37) + i))); }); set(this.boilG.gain, B * .40 * (.8 + .2 * Math.sin(this.t * 5.3))); set(this.hissG.gain, (B * .026 + S * .009)); set(this.beeG.gain, .009 * this.mix.birds * (1 - .8 * wind.level));
    const on = Math.max(samovar.uPour.value, samovar.uBrew.value);
    this.pourWater(samovar.uPour.value, samovar.uBrew.value, cup.level, now);
    const n = this.next, r = this.r, due = k => this.t > n[k], M = this.mix;
    if (B > .25 && on < .5 && due('bubble')) { const q = r.range(240, 520); this.burst(this.brown, { f: q, f1: q * 1.5, q: 7, a: .008, d: .05, gain: .35 * B, p: this.samPan }); n.bubble = this.t + r.range(.05, .22); } if (samovar.fire > .1 && due('pop')) { this.burst(this.white, { f: r.range(1600, 5200), q: 3, a: .001, d: r.range(.006, .03), gain: .11 * samovar.fire * r(), p: this.samPan }); n.pop = this.t + r.range(.12, 1.5) / (samovar.fire + .3); }
    if (stove?.isOpen && area === 'dining' && due('stovePop')) { this.burst(this.white, { f: r.range(1500, 4600), q: 3.2, a: .001, d: r.range(.006, .032), gain: .09 * stove.level * (.4 + .6 * r()), p: this.home }); n.stovePop = this.t + r.range(.14, .85) / Math.max(1, stove.level); }
    const dawn = clamp((M.birds - 1) * 3);
    if (due('bird')) {
      // Первая птица при старте звучит гарантированно (если в этом времени суток птицы поют), а не откладывается случайным промахом.
      if (M.birds > .25 && (this.t < 1.5 || r() < M.birds)) this.bird();
      if (r() < dawn * .5) this.bird();
      n.bird = this.t + r.range(1.4, 5.0) * (1 - .62 * dawn);
    } // на заре поют все сразу
    if (due('cuckoo')) { if (r() < M.birds * .75) this.cuckoo(); n.cuckoo = this.t + r.range(26, 70); } if (due('cricket')) { if (r() < M.crickets) this.cricket(); n.cricket = this.t + r.range(.25, 1.1); } if (due('night')) { if ((M.crickets > .7 && M.birds < .3) || r() < dawn * .55) this.nightingale(); n.night = this.t + r.range(5, 13); } if (due('thunder')) { if (M.thunder > .5) this.thunder(); n.thunder = this.t + r.range(15, 38); } if (due('string')) { if (M.crickets > .7 && r() < .5) this.string(); n.string = this.t + r.range(140, 300); }
  }
}
