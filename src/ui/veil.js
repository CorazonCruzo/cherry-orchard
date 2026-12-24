// Завеса-увертюра в стиле акварельной литографии «Мира искусства» (Сомов / Добужинский / Ривьер, 1904)
// по триаде Матюшина (ЗОРВЕД / ВХУТЕМАС, 1932):
// Среда — глубокий спокойный усадебный селадон #5B8075 (Таблица № 3), без рамок и угловых орнаментов;
// Основной — нежно-розовый вишнёвый цвет #F7DFDD / #FFFBF5 (Таблица № 11) с румянцем бутонов #D58C90.
// Минимум слоёв, только 2D GPU-композитор (transform + opacity) — плавно даже во время компиляции сцены.

const f = n => Number(n.toFixed(2));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function rng(seed) {
  let s = seed >>> 0;
  const r = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0) / 4294967296);
  r.range = (a, b) => a + (b - a) * r();
  return r;
}

/** 9 невесомых акварельных лепестков: единый 2D-спрайт (без 3D-слоёв, градиентов и фильтров). */
function buildPetals(host) {
  const r = rng(1904);
  for (let i = 0; i < 9; i++) {
    const far = i < 3, fromBranch = !far && i < 7;
    const w = far ? r.range(11, 15) : r.range(16, 23);
    const x0 = fromBranch ? r.range(14, 62) : r.range(4, 90);
    const y0 = fromBranch ? r.range(18, 46) : -6;
    const dur = far ? r.range(17, 23) : r.range(12, 17);
    const swayDur = r.range(4.2, 6.4);
    const delay = i < 7 ? -r.range(.6, dur) : r.range(.2, 3.5);
    const drift = r.range(12, 26);
    const amp = r.range(14, 34) * (r() < .5 ? 1 : -1);
    const op = far ? r.range(.38, .58) : r.range(.72, .92);

    const fall = document.createElement('span');
    fall.className = 'vp-fall';
    fall.style.cssText = `--x:${f(x0)}vw;--y:${f(y0)}vh;--dx:${f(drift)}vw;--dur:${f(dur)}s;--del:${f(delay)}s;--op:${f(op)}`;

    const sway = document.createElement('span');
    sway.className = `vp-sway vp-t${i % 3}`;
    sway.style.cssText = `--w:${f(w)}px;--amp:${f(amp)}px;--sdur:${f(swayDur)}s;--sdel:${f(-r.range(0, swayDur))}s;--r0:${f(r.range(-40, 40))}deg;--r1:${f(r.range(80, 210) * (r() < .5 ? 1 : -1))}deg`;

    fall.append(sway);
    host.append(fall);
  }
}

class Veil {
  constructor() {
    this.el = document.getElementById('veil');
    this.bar = document.getElementById('veil-bar');
    this.bud = document.getElementById('veil-bud');
    this.note = document.getElementById('veil-note');
    this.petalHost = document.getElementById('veil-petals');
    this.value = 0;
    this.offTimer = null;
    this.hold = null;

    if (!this.el) return;
    const q = new URLSearchParams(location.search);
    if (q.has('veil')) {
      const v = parseFloat(q.get('veil'));
      this.hold = Number.isFinite(v) ? clamp(v, 0, 1) : .72;
    }
    if (this.petalHost && !this.petalHost.childElementCount) buildPetals(this.petalHost);
    this.progress(this.hold ?? .03, this.hold !== null ? 'накрываем на стол' : undefined, true);
  }

  progress(k, text, force = false) {
    if (!this.el) return;
    if (this.hold !== null && !force) return;
    const p = clamp(k, 0, 1);
    this.value = Math.max(this.value, p);
    const v = this.value;
    // Только GPU-трансформы без layout-пересчёта left/width
    if (this.bar) this.bar.style.transform = `scaleX(${v.toFixed(4)})`;
    if (this.bud) this.bud.style.transform = `translate3d(${((v - 1) * 100).toFixed(2)}%, 0, 0)`;
    if (text && this.note && this.note.textContent !== text) {
      this.note.textContent = text;
    }
  }

  hide(instant = false) {
    if (!this.el || this.hold !== null) return;
    this.progress(1);
    clearTimeout(this.offTimer);
    this.el.classList.add('gone');
    if (instant) {
      this.el.classList.add('off');
      return;
    }
    this.offTimer = setTimeout(() => {
      if (this.el.classList.contains('gone')) this.el.classList.add('off');
    }, 2400);
  }

  show(text) {
    if (!this.el) return;
    clearTimeout(this.offTimer);
    this.el.classList.remove('off', 'gone');
    if (text && this.note) this.note.textContent = text;
  }
}

export const veil = new Veil();
