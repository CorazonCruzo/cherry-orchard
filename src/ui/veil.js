// Иконографическая завеса-эмблема по синтезу ЗОРВЕД / Матюшина (Тетрадь III «Закрытые глаза», Таблица № 17):
// Среда B = #3D395D, Сцепляющий I = #564D98 (строго между фоном и знаком), Основной M = #F6F1E6 (APCA −90).
// Пять разных живых акварельно-вуальных лепестков и нежная тычиночная сердцевина раскрываются синхронно с загрузкой.

import { i18n } from '../core/i18n.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ARC_LEN = 2 * Math.PI * 85; // r = 85 в viewBox 240×240

class Veil {
  constructor() {
    this.el = document.getElementById('veil');
    this.bar = document.getElementById('veil-bar');
    this.arc = document.getElementById('veil-arc');
    this.note = document.getElementById('veil-note');
    this.title = document.querySelector('.veil-title');
    if (this.title) this.title.textContent = i18n.t.veil.title;
    i18n.onChange(() => { if (this.title) this.title.textContent = i18n.t.veil.title; });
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
    this.progress(this.hold ?? .03, this.hold !== null ? 'накрываем на стол' : 'собираем травы и цвет', true);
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

    // Пять разных акварельно-вуальных лепестков мягко проявляются и раскрываются из бутона
    for (let i = 0; i < this.petals.length; i++) {
      const el = this.petals[i];
      const open = clamp((v - i * .15) / .34, 0, 1);
      const ease = open * open * (3 - 2 * open);
      const scale = .68 + .32 * ease;
      const tilt = (1 - ease) * (i % 2 ? -6.5 : 6.5);
      el.style.transform = `rotate(${tilt.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      el.style.opacity = (.18 + .82 * ease).toFixed(3);
      el.style.setProperty('--pf', (.14 + .86 * ease).toFixed(3));
      el.style.setProperty('--pv', (.04 + .96 * ease).toFixed(3));
    }
    if (this.heart) {
      const h = clamp((v - .10) / .62, 0, 1);
      this.heart.style.opacity = (.28 + .72 * h).toFixed(3);
      this.heart.style.transform = `scale(${(.76 + .24 * h).toFixed(3)})`;
    }
    if (text && this.note) {
      const loc = i18n.stepText(text);
      if (this.note.textContent !== loc) this.note.textContent = loc;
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
