// Завеса-фронтиспис «Ветка на полях» (портрет А. П. Чехова, Опиц 1902, изд. Маркса / Нива;
// ЗОРВЕД, Тетрадь I, Таблица № 7: B=#B98E88 → бумага #F6ECE0, I=#CEB3D2, M=#2D6960).
// По мере загрузки акварель проявляется от взгляда Чехова к цветущим вишням и подлинному автографу.

import { i18n } from '../core/i18n.js';

const PORTRAIT_URL = new URL('../../assets/loader-chekhov.webp', import.meta.url).href;
const FLOW_URL = new URL('../../assets/loader-flow.webp', import.meta.url).href;

const BYLINE = {
  ru: 'Ант. П. Чеховъ',
  en: 'Anton Chekhov',
  es: 'Antón Chéjov',
  de: 'Anton Tschechow',
  fr: 'Anton Tchekhov',
  pt: 'Anton Tchekhov',
  ja: 'アントン・チェーホフ',
  zh: '安东·契诃夫',
  el: 'Άντον Τσέχωφ',
};

const ARIA = {
  ru: 'А. П. Чехов среди цветущих вишен',
  en: 'Anton Chekhov among cherry blossoms',
};

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Выделяем тончайший чернильный штрих из листа, сохраняя нетронутую бумагу до покраски.
function etching(print) {
  const sheet = document.createElement('canvas');
  sheet.width = print.width;
  sheet.height = print.height;
  const ctx = sheet.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(print, 0, 0);
  const pixels = ctx.getImageData(0, 0, sheet.width, sheet.height);
  const rgba = pixels.data;
  const luminance = new Uint8Array(rgba.length / 4);
  for (let i = 0, k = 0; i < rgba.length; i += 4, k++) {
    luminance[k] = (rgba[i] * 3 + rgba[i + 1] * 6 + rgba[i + 2]) / 10;
  }
  const stride = sheet.width * 2;
  for (let k = stride, i = 4 * k; k < luminance.length - stride; k++, i += 4) {
    const mean = (luminance[k - 2] + luminance[k + 2] + luminance[k - stride] + luminance[k + stride]) / 4;
    const tone = Math.max(0, (237 - luminance[k]) / 214);
    let ink = Math.min(1, .24 * tone + .45 * tone * tone + Math.max(0, mean - luminance[k]) / 195);
    const x = k % sheet.width, y = Math.floor(k / sheet.width);
    if (y > 564 && x > 887 && x < 1045) {
      const distance = Math.min(x - 887, 1045 - x, y - 564, y - 566 - .72 * (x - 989));
      ink *= 1 - .93 * Math.max(0, Math.min(1, distance / 16));
    }
    rgba[i] = 246 - ink * 208;
    rgba[i + 1] = 236 - ink * 203;
    rgba[i + 2] = 224 - ink * 197;
  }
  ctx.putImageData(pixels, 0, 0);
  return sheet;
}

function prepare(canvas, print, flow) {
  const ink = etching(print);
  const ctx = canvas.getContext('2d');
  const mask = document.createElement('canvas');
  mask.width = flow.width;
  mask.height = flow.height;
  const brush = mask.getContext('2d', { willReadFrequently: true });
  brush.drawImage(flow, 0, 0);
  const pixels = brush.getImageData(0, 0, mask.width, mask.height);
  const data = pixels.data;
  const alpha = new Uint8ClampedArray(256);

  return p => {
    if (p <= 0 || p >= 1) {
      ctx.drawImage(p >= 1 ? print : ink, 0, 0);
      return;
    }
    for (let v = 0; v < 256; v++) {
      const t = Math.min(1, Math.max(0, (p * 283 - 14 - v) / 29 + .5));
      alpha[v] = 255 * t * t * (3 - 2 * t);
    }
    for (let i = 0; i < data.length; i += 4) data[i + 3] = alpha[data[i]];
    brush.putImageData(pixels, 0, 0);
    ctx.drawImage(print, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'destination-over';
    ctx.drawImage(ink, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  };
}

class Veil {
  constructor() {
    this.el = document.getElementById('veil');
    this.canvas = document.getElementById('veil-plate');
    this.byline = document.getElementById('veil-byline');
    this.title = document.querySelector('.veil-title');
    this.pct = document.getElementById('veil-pct');
    this.note = document.getElementById('veil-note');
    this.value = 0;
    this.lastStepRu = null;
    this.offTimer = null;
    this.hold = null;
    this.paint = null;

    if (!this.el) return;
    this.syncLocale();
    i18n.onChange(() => this.syncLocale());

    const q = new URLSearchParams(location.search);
    if (q.has('veil')) {
      const v = parseFloat(q.get('veil'));
      this.hold = Number.isFinite(v) ? clamp(v, 0, 1) : .68;
    }
    this.progress(this.hold ?? .03, this.hold !== null ? 'накрываем на стол' : 'собираем травы и цвет', true);
    this.loadPlate();
  }

  syncLocale() {
    const lang = i18n.lang;
    if (this.title) this.title.textContent = i18n.t.veil.title;
    if (this.byline) this.byline.textContent = BYLINE[lang] || BYLINE.en;
    if (this.canvas) this.canvas.setAttribute('aria-label', lang === 'ru' ? ARIA.ru : ARIA.en);
    if (this.lastStepRu && this.note) this.note.textContent = i18n.stepText(this.lastStepRu);
  }

  loadPlate() {
    if (!this.canvas) return;
    const print = new Image(), flow = new Image();
    print.src = PORTRAIT_URL;
    flow.src = FLOW_URL;
    Promise.all([print.decode(), flow.decode().catch(() => null)]).then(() => {
      if (!this.canvas || this.el?.classList.contains('off')) return;
      if (!flow.naturalWidth) {
        this.canvas.getContext('2d').drawImage(print, 0, 0);
        return;
      }
      this.paint = prepare(this.canvas, print, flow);
      this.paint(this.value);
    }, () => {
      if (this.canvas) this.canvas.hidden = true;
    });
  }

  progress(k, text, force = false) {
    if (!this.el) return;
    if (this.hold !== null && !force) return;
    const p = clamp(k, 0, 1);
    const next = Math.max(this.value, p);
    const changed = next !== this.value || force;
    this.value = next;

    if (changed) {
      if (this.pct) this.pct.textContent = `${Math.round(this.value * 100)}\u2009%`;
      this.paint?.(this.value);
    }
    if (text && this.note) {
      this.lastStepRu = text;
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
      this.paint = null;
      return;
    }
    this.offTimer = setTimeout(() => {
      if (this.el.classList.contains('gone')) {
        this.el.classList.add('off');
        this.paint = null;
      }
    }, 1900);
  }

  show(text) {
    if (!this.el) return;
    clearTimeout(this.offTimer);
    this.el.classList.remove('off', 'gone');
    if (!this.paint && this.canvas) this.loadPlate();
    if (text && this.note) {
      this.lastStepRu = null;
      this.note.textContent = text;
    }
  }
}

export const veil = new Veil();
