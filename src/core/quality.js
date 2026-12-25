// Плавность: ровный шаг кадров важнее их числа, а чёткость важнее обоих, пока шаг держится.
// Кадр показывается через равное число обновлений экрана (на 120 Гц — 60, 40 или 30 раз в секунду, на 60 Гц — 60 или 30). Если он
// опаздывает, рисуется чуть меньшая часть тех же буферов, потом реже становится шаг. Свет, туман, трава, боке и сглаживание 4× не трогаются,
// ни холст, ни буферы не пересоздаются: на ходу картинка не вспыхивает и не «перещёлкивается».
import { clamp } from './util.js';

const PIXELS = 2.6e6;                     // точек в кадре
const QUICK = 13, SLOW = 42;              // мс: чаще не нужно, реже нельзя
const SOFT = .86, LEAST = .8;             // доля кадра по стороне: мягкая уступка и последняя, ещё не мыльная
const LATE = .085, CALM = .04;            // доля опоздавших кадров: пора уступить; всё спокойно (терпим редкий одиночный джиттер VSync)

export class Quality {
  constructor({ pipeline, fixed = null }) {
    this.p = pipeline; this.fixed = fixed; this.T = 1000 / 60; this.n = 1; this.k = this.goal = 1; this.at = -1e9; this.age = 0; this.wait = 2.6; this.calm = 0; this.bad = 0; this.raised = null; this.cut = 0; this.deaf = false; this.settle = 2800; this.last = { median: 0, p95: 0, late: 0 }; this.ring = new Float32Array(256); this.clear();
    pipeline.opts.samples = fixed === 'low' ? 2 : 4; pipeline.share = 1;
  }
  clear() { this.count = this.late = this.sum = 0; }
  /** Холст и наибольший кадр: один размер, точка в точку. Нужен при открытии и когда меняется окно. */
  size() {
    const d = Math.min(2, Math.max(1, devicePixelRatio || 1)), w = innerWidth * d, h = innerHeight * d, most = this.fixed === 'high' ? 1e9 : PIXELS * (this.fixed === 'low' ? .5 : matchMedia('(pointer: coarse)').matches ? .6 : 1), k = Math.min(1, Math.sqrt(most / (w * h)));
    return [Math.max(64, Math.round(w * k)), Math.max(64, Math.round(h * k))];
  }
  /** Период обновления экрана по пустым кадрам, пока опущена завеса. */
  async learn() {
    if (document.hidden) return; const t = []; await new Promise(done => { const f = now => { t.push(now); t.length > 14 ? done() : requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(done, 900); });
    const d = t.slice(1).map((v, i) => v - t[i]).filter(v => v > 2).sort((a, b) => a - b); if (d.length > 5) this.T = clamp(d[d.length >> 1], 3.9, 34); this.n = this.first;
  }
  get first() { return Math.max(1, Math.ceil(QUICK / this.T - .05)); }
  get slowest() { return Math.max(this.first, Math.floor(SLOW / this.T + .05)); }
  /** Пора ли рисовать в этом обновлении экрана. */
  due(now) { const d = now - this.at; if (!this.fixed && d < (this.n - .5) * this.T) return false; this.at = now; if (!this.fixed && d < 250) this.note(d); else this.clear(); return true; }
  /** Новое место — новая работа: очищаем прошлую статистику, даём 350 мс на прогрев и быстро пробуем вернуть 60 FPS и полную чёткость. */
  moved() { this.clear(); this.bad = 0; this.calm = 0; this.raised = null; this.deaf = false; this.settle = 350; this.wait = 1.6; }
  /** Решение раз в 0.7–0.9 с. Считаются не средние, а опоздавшие кадры: именно их видно как рывок. Срединный и p95 — для наблюдения. */
  note(d) {
    if (this.settle > 0) { this.settle -= d; return; }
    if (this.k !== this.goal) { this.k += clamp(this.goal - this.k, -.016, .012); this.p.setShare(this.k); if (this.goal < this.k) return this.clear(); }   // пока доля убавляется, судить рано
    this.ring[this.count & 255] = d; this.age += d; this.sum += d; this.count++; if (d > (this.n + .5) * this.T) this.late++; if (this.sum < (this.age < 5000 ? 550 : 850)) return;
    const q = this.late / this.count, s = this.sum / 1000, mean = this.sum / this.count, r = this.ring.subarray(0, Math.min(256, this.count)).sort(); this.last.median = r[r.length >> 1]; this.last.p95 = r[r.length * .95 | 0]; this.last.late = q; this.clear();
    if (q > LATE) {
      this.calm = 0; if (this.raised) { ({ n: this.n, k: this.goal } = this.raised); this.raised = null; this.wait = Math.min(40, this.wait * 2); return; }   // вернули слишком рано: прежний набор целиком
      if (q < .25 && ++this.bad < 2) return; this.bad = 0;                                                                                              // одна заминка — ещё не повод
      const slower = () => { this.goal = 1; this.cut = 0; if (this.n < this.slowest && ((this.n + 1) * this.T < 36 || q > .2)) { this.n++; this.deaf = false; } else this.deaf = true; };   // реже 30 раз в секунду — только если иначе рывков много
      if (this.cut && mean > this.cut * .95) slower();                                // пикселей меньше, а кадр не короче: держит не видеокарта — чёткость возвращается
      else if (this.deaf) return;
      else if (this.goal > SOFT + .001) { this.cut = mean; this.goal = SOFT; } else if (this.n < this.slowest) slower(); else if (this.goal > LEAST) { this.cut = mean; this.goal = LEAST; } else this.cut = 0;
    } else {
      this.bad = this.cut = 0; if (q > CALM) return; this.calm += s; if (this.raised && this.calm > 2.2) { this.raised = null; this.wait = Math.max(2.0, this.wait / 2); }
      if (this.calm < this.wait || (this.goal >= 1 && this.n <= this.first)) return; this.calm = 0; this.deaf = false; this.raised = { n: this.n, k: this.goal };
      // Сначала пробуем вернуть частоту кадров (60 FPS) на текущем share — не сбрасывая чёткость, потом быстро добираем share до 1.0
      if (this.n > this.first) { this.n--; } else { this.goal = Math.min(1, this.goal + .14); }
    }
  }
}
