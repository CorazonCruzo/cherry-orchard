// Иконографическая завеса-эмблема по синтезу ЗОРВЕД / Матюшина (Тетрадь III «Закрытые глаза», Таблица № 17):
// Среда B = #3D395D, Сцепляющий I = #564D98 (между фоном и знаком), Основной M = #F6F1E6 (APCA −90).
// Чистый векторный SVG: 5 лепестков цветка вишни постепенно распускаются синхронно с орбитой прогресса.

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ARC_LEN = 2 * Math.PI * 84; // r = 84 в viewBox 240×240

class Veil {
  constructor() {
    this.el = document.getElementById('veil');
    this.bar = document.getElementById('veil-bar');
    this.arc = document.getElementById('veil-arc');
    this.note = document.getElementById('veil-note');
    this.pct = document.getElementById('veil-pct');
    this.heart = document.getElementById('veil-heart');
    this.petals = [...document.querySelectorAll('#veil-blossom .v-pet')];
    this.value = 0;
    this.offTimer = null;
    this.hold = null;

    if (!this.el) return;
    const q = new URLSearchParams(location.search);
    if (q.has('veil')) {
      const v = parseFloat(q.get('veil'));
      this.hold = Number.isFinite(v) ? clamp(v, 0, 1) : .68;
    }
    this.progress(this.hold ?? .03, this.hold !== null ? 'накрываем на стол' : undefined, true);
  }

  progress(k, text, force = false) {
    if (!this.el) return;
    if (this.hold !== null && !force) return;
    const p = clamp(k, 0, 1);
    this.value = Math.max(this.value, p);
    const v = this.value;

    if (this.bar) this.bar.style.transform = `scaleX(${v.toFixed(4)})`;
    if (this.arc) this.arc.style.strokeDashoffset = (ARC_LEN * (1 - v)).toFixed(2);
    if (this.pct) this.pct.textContent = `${String(Math.round(v * 100)).padStart(2, '0')}%`;

    // Пять лепестков последовательно и мягко раскрываются из бутона в полный цветок
    for (let i = 0; i < this.petals.length; i++) {
      const el = this.petals[i];
      const angle = i * 72;
      const open = clamp((v - i * .16) / .30, 0, 1);
      const ease = open * open * (3 - 2 * open);
      const scale = .68 + .32 * ease;
      const tilt = (1 - ease) * -10;
      el.style.transform = `rotate(${(angle + tilt).toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      el.style.opacity = (.22 + .78 * ease).toFixed(3);
      el.style.setProperty('--pf', (.06 + .82 * ease).toFixed(3));
    }
    if (this.heart) {
      const h = clamp((v - .12) / .65, 0, 1);
      this.heart.style.opacity = (.32 + .68 * h).toFixed(3);
      this.heart.style.transform = `scale(${(.78 + .22 * h).toFixed(3)})`;
    }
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
    }, 1900);
  }

  show(text) {
    if (!this.el) return;
    clearTimeout(this.offTimer);
    this.el.classList.remove('off', 'gone');
    if (text && this.note) this.note.textContent = text;
  }
}

export const veil = new Veil();
