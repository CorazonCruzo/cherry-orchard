// Касания панели живут отдельно от пальцев на холсте: можно идти и оглядываться.
import { i18n } from '../core/i18n.js';
import { TOOL_GLYPHS } from './glyphs.js';

export class TouchControls {
  constructor(ui) {
    this.ui = ui;
    this.coarse = matchMedia('(pointer: coarse)');
    this.held = new Map();
    this.walk = this.button('walk', 'walk');
    this.walk.append(this.caption = document.createElement('span'));
    this.bind(this.walk, 1, 0);
    this.reins = document.createElement('div');
    this.reins.className = 'reins';
    for (const [dir, f, s] of [['left', 0, -1], ['forward', 1, 0], ['back', -1, 0], ['right', 0, 1]]) {
      const b = this.button(dir, 'arrow');
      this.bind(b, f, s);
      this.reins.append(b);
    }
    addEventListener('blur', () => this.stop());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); });
    this.coarse.addEventListener('change', () => { this.stop(); ui.applyLocale(); });
  }

  button(name, icon) {
    const b = document.createElement('button');
    b.className = 'touch-' + name;
    b.innerHTML = TOOL_GLYPHS[icon];
    return b;
  }

  localize() {
    const { touch, keys } = i18n.t;
    this.caption.textContent = touch.walk;
    this.walk.setAttribute('aria-label', touch.walk + '. ' + touch.walkHint);
    [touch.left, keys.horseForward, keys.horseBack, touch.right].forEach((label, i) =>
      this.reins.children[i].setAttribute('aria-label', label));
  }

  bind(button, forward, side) {
    const walk = button === this.walk;
    const press = e => {
      const { rig } = this.ui.d.stage;
      if (rig.flight || walk === !!rig.ride || this.ui.off) return;
      const old = this.held.get(button);
      if (old) clearTimeout(old.timer);
      this.held.set(button, { id: e.pointerId, x: e.clientX, y: e.clientY, start: performance.now(), forward, side });
      button.classList.add('down');
      if (walk && !this.introduced) {
        this.introduced = true;
        this.ui.hint(i18n.t.touch.walkHint);
        this.ui.d.stage.hintUntil = performance.now() + 3500;
      }
      this.sync();
    };
    const release = e => {
      const p = this.held.get(button);
      if (!p || p.id !== e.pointerId || p.timer) return;
      // Даже очень короткое касание должно захватить несколько кадров шага или качания.
      const remaining = (walk ? 180 : 145) - (performance.now() - p.start);
      if (e.type === 'pointerup' && remaining > 0) p.timer = setTimeout(() => this.clear(button), remaining);
      else this.clear(button);
    };
    button.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      button.setPointerCapture(e.pointerId);
      press(e);
    });
    if (walk) button.addEventListener('pointermove', e => {
      const p = this.held.get(button);
      if (!p || p.id !== e.pointerId || p.timer) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 7 && !p.dragged) return;
      p.dragged = true;
      const scale = distance < 5 ? 0 : 1 / Math.max(32, distance);
      p.forward = -dy * scale;
      p.side = dx * scale;
      this.sync();
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(event, release);
    button.addEventListener('contextmenu', e => e.preventDefault());
    button.addEventListener('click', e => {
      if (e.detail === 0) { press(e); release({ type: 'pointerup', pointerId: e.pointerId }); }
    });
  }

  clear(button) {
    clearTimeout(this.held.get(button)?.timer);
    this.held.delete(button);
    button.classList.remove('down');
    this.sync();
  }

  stop() { for (const b of this.held.keys()) this.clear(b); }

  sync() {
    const { touch } = this.ui.d.stage.rig;
    touch.forward = touch.side = 0;
    for (const p of this.held.values()) {
      touch.forward += p.forward;
      touch.side += p.side;
    }
    this.walk.style.setProperty('--bearing', Math.atan2(touch.side, touch.forward) + 'rad');
  }
}
