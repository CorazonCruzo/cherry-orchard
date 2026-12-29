// Тач-управление прогулкой и катанием на лошадке. Панель шагов открывается по кнопке «Идти»,
// не мешает обзору вторым пальцем и не оставляет лишних меток поверх сцены.
import { i18n } from '../core/i18n.js';
import { TOOL_GLYPHS } from './glyphs.js';

const DIRS = [
  ['left', 0, -1],
  ['forward', 1, 0],
  ['back', -1, 0],
  ['right', 0, 1],
];

export class TouchControls {
  constructor(ui) {
    this.ui = ui;
    this.coarse = matchMedia('(pointer: coarse)');
    this.held = new Map();
    this.walking = false;

    this.walk = document.createElement('button');
    this.walk.type = 'button';
    this.walk.className = 'pick touch-walk';
    this.walk.setAttribute('aria-pressed', 'false');
    const walkIc = document.createElement('span');
    walkIc.className = 'g-wrap';
    walkIc.innerHTML = TOOL_GLYPHS.walk;
    this.caption = document.createElement('span');
    this.walk.append(walkIc, this.caption);
    this.walk.onclick = () => {
      this.walk.blur();
      this.setWalking(!this.walking);
    };

    // Компактная пергаментная лента со стрелками шага над нижней панелью (появляется только в режиме прогулки).
    this.walkPad = document.createElement('div');
    this.walkPad.className = 'walk-pad slip';
    this.walkPad.setAttribute('role', 'group');
    this.walkBtns = [];
    for (const [dir, f, s] of DIRS) {
      const b = this.button(dir, 'arrow');
      this.bind(b, f, s, true);
      this.walkPad.append(b);
      this.walkBtns.push(b);
    }

    // Стрелки катания на лошадке-качалке (внутри карточки лошадки в режиме верхом).
    this.reins = document.createElement('div');
    this.reins.className = 'reins';
    for (const [dir, f, s] of DIRS) {
      const b = this.button(dir, 'arrow');
      this.bind(b, f, s, false);
      this.reins.append(b);
    }

    addEventListener('blur', () => this.stop());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); });
    this.coarse.addEventListener('change', () => { this.setWalking(false); ui.applyLocale(); });
  }

  button(name, icon) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'touch-' + name;
    b.innerHTML = TOOL_GLYPHS[icon];
    return b;
  }

  setWalking(open) {
    const on = !!open && !this.ui.off && !this.ui.ridingHorse;
    if (this.walking === on) return;
    this.walking = on;
    this.walk.setAttribute('aria-pressed', String(on));
    this.ui.root.classList.toggle('walking', on);
    if (!on) this.stop();
    else this.ui.setLangMenu(false);
  }

  localize() {
    const { touch, keys } = i18n.t;
    this.caption.textContent = touch.walk;
    this.walk.setAttribute('aria-label', touch.walk);
    this.walkPad.setAttribute('aria-label', touch.walk);
    const walkLabels = [touch.left, keys.walk, touch.back ?? keys.horseBack, touch.right];
    this.walkBtns.forEach((b, i) => b.setAttribute('aria-label', walkLabels[i]));
    [touch.left, keys.horseForward, keys.horseBack, touch.right].forEach((label, i) =>
      this.reins.children[i].setAttribute('aria-label', label));
  }

  bind(button, forward, side, forWalk) {
    const press = e => {
      const { rig } = this.ui.d.stage;
      if (rig.flight || this.ui.off || (forWalk ? !!rig.ride : !rig.ride)) return;
      const old = this.held.get(button);
      if (old) clearTimeout(old.timer);
      this.held.set(button, { id: e.pointerId, start: performance.now(), forward, side });
      button.classList.add('down');
      this.sync();
    };
    const release = e => {
      const p = this.held.get(button);
      if (!p || p.id !== e.pointerId || p.timer) return;
      // Даже короткий тап по стрелке делает ощутимый шаг или толчок качания.
      const remaining = (forWalk ? 220 : 150) - (performance.now() - p.start);
      if (e.type === 'pointerup' && remaining > 0) p.timer = setTimeout(() => this.clear(button), remaining);
      else this.clear(button);
    };
    button.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      try { button.setPointerCapture(e.pointerId); } catch {}
      press(e);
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

  stop() { for (const b of [...this.held.keys()]) this.clear(b); }

  sync() {
    const { touch } = this.ui.d.stage.rig;
    touch.forward = touch.side = 0;
    for (const p of this.held.values()) {
      touch.forward += p.forward;
      touch.side += p.side;
    }
  }
}
