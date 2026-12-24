// Завеса-увертюра в стиле La Belle Époque (модерн / «Мир искусства» 1904) по триаде Матюшина (ЗОРВЕД / ВХУТЕМАС, 1932):
// Среда (6 долей) — усадебный селадон #5B8075 (Таблица № 3), Сцепляющий (1 доля) — фисташково-оливковый #D2E1A1 / #7EA870,
// Основной (3 доли) — нежно-розовый вишнёвый цвет #F7DFDD / #FFFBF5 (Таблица № 11) с румянцем бутонов #D58C90.
// Ветка цветёт с первой миллисекунды, а 16 лепестков кружатся на чистом GPU-композиторе без фильтров и без нагрузки на сборку.

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};
const f = n => Number(n.toFixed(2));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function rng(seed) {
  let s = seed >>> 0;
  const r = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0) / 4294967296);
  r.range = (a, b) => a + (b - a) * r();
  return r;
}

/** Четыре симметричных уголка-виньетки La Belle Époque (лёгкий векторный модерн в фисташково-золотистом сцепляющем тоне #D2E1A1). */
function buildFrameOrnaments(host) {
  const corners = [
    ['tl', ''],
    ['tr', 'scale(-1, 1)'],
    ['bl', 'scale(1, -1)'],
    ['br', 'scale(-1, -1)'],
  ];
  // Изящный ботанический завиток модерна с бутоном в уголке рамки
  const paths = [
    ['M2,64 C2,26 10,10 28,4 C44,-1 56,2 68,2', 1.3, .58],
    ['M8,54 C10,28 18,16 34,11 C46,7 54,9 60,9', .85, .38],
    ['M11,42 C18,36 22,26 16,20 C11,16 6,21 9,26 C11,29 15,28 16,25', .95, .48],
    ['M42,11 C36,18 26,22 20,16 C16,11 21,6 26,9 C29,11 28,15 25,16', .95, .48],
    ['M24,24 C30,30 38,30 42,24', .75, .34],
  ];
  for (const [cls, tf] of corners) {
    const svg = svgEl('svg', { viewBox: '0 0 72 72', class: `vf-corner vf-${cls}`, 'aria-hidden': 'true' });
    const g = svgEl('g', tf ? { transform: `translate(36 36) ${tf} translate(-36 -36)` } : {});
    for (const [d, sw, op] of paths) {
      g.append(svgEl('path', { d, fill: 'none', stroke: '#d2e1a1', 'stroke-width': sw, 'stroke-linecap': 'round', opacity: op }));
    }
    // Крошечный румяный вишнёвый бутончик-жемчужина в узле орнамента
    g.append(svgEl('circle', { cx: 15, cy: 15, r: 2.2, fill: '#f7dfdd', stroke: '#d58c90', 'stroke-width': '.7', opacity: '.72' }));
    svg.append(g);
    host.append(svg);
  }
}

/** 16 невесомых падающих лепестков: единый спрайт (без per-petal SVG-градиентов и CSS filter) — 100% GPU-композитор. */
function buildPetals(host) {
  const r = rng(1904);
  for (let i = 0; i < 16; i++) {
    const far = i < 6, fromBranch = !far && i < 12;
    const w = far ? r.range(11, 15) : r.range(16, 24);
    const x0 = fromBranch ? r.range(24, 72) : r.range(-4, 92);
    const y0 = fromBranch ? r.range(24, 44) : -7;
    const dur = far ? r.range(15, 21) : r.range(10, 15.5);
    const swayDur = r.range(3.6, 5.8);
    const delay = i < 11 ? -r.range(.5, dur) : r.range(.1, 3.8);
    const drift = r.range(10, 28);
    const amp = r.range(16, 40) * (r() < .5 ? 1 : -1);
    const op = far ? r.range(.45, .68) : r.range(.78, .96);

    const fall = document.createElement('span');
    fall.className = far ? 'vp-fall far' : 'vp-fall';
    fall.style.cssText = `--x:${f(x0)}vw;--y:${f(y0)}vh;--dx:${f(drift)}vw;--dur:${f(dur)}s;--del:${f(delay)}s;--op:${f(op)}`;

    const sway = document.createElement('span');
    sway.className = `vp-sway vp-t${i % 3}`;
    sway.style.cssText = `--w:${f(w)}px;--amp:${f(amp)}px;--sdur:${f(swayDur)}s;--sdel:${f(-r.range(0, swayDur))}s;--r0:${f(r.range(-45, 45))}deg;--r1:${f(r.range(90, 250) * (r() < .5 ? 1 : -1))}deg`;

    fall.append(sway);
    host.append(fall);
  }
}

class Veil {
  constructor() {
    this.el = document.getElementById('veil');
    this.bar = document.getElementById('veil-bar');
    this.note = document.getElementById('veil-note');
    this.frameHost = document.getElementById('veil-frame');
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
    if (this.frameHost && !this.frameHost.childElementCount) buildFrameOrnaments(this.frameHost);
    if (this.petalHost && !this.petalHost.childElementCount) buildPetals(this.petalHost);
    this.progress(this.hold ?? .03, this.hold !== null ? 'накрываем на стол' : undefined, true);
  }

  progress(k, text, force = false) {
    if (!this.el) return;
    if (this.hold !== null && !force) return;
    const p = clamp(k, 0, 1);
    this.value = Math.max(this.value, p);
    if (this.bar) this.bar.style.transform = `scaleX(${this.value.toFixed(4)})`;
    this.el.style.setProperty('--p', this.value.toFixed(3));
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
    // После плавного таяния снимаем композиторные слои целиком
    this.offTimer = setTimeout(() => {
      if (this.el.classList.contains('gone')) this.el.classList.add('off');
    }, 2600);
  }

  show(text) {
    if (!this.el) return;
    clearTimeout(this.offTimer);
    this.el.classList.remove('off', 'gone');
    if (text && this.note) this.note.textContent = text;
  }
}

export const veil = new Veil();
