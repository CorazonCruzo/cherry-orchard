// Шпулька для прогулки и отдельные клавиши лошадки.
import { i18n } from '../core/i18n.js';
import { TOOL_GLYPHS, ZONE_GLYPHS, WALK_DIAL } from './glyphs.js';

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

    this.walkPad = document.createElement('div');
    this.walkPad.className = 'walk-pad';
    this.walkPad.setAttribute('role', 'group');
    this.walkPad.innerHTML = WALK_DIAL;
    this.knob = document.createElement('span');
    this.knob.className = 'walk-knob';
    this.knob.innerHTML = ZONE_GLYPHS.orchard;
    this.walkPad.append(this.knob);
    this.stick = null;
    this.bindStick();

    // Стрелки катания на лошадке-качалке (внутри карточки лошадки в режиме верхом).
    this.reins = document.createElement('div');
    this.reins.className = 'reins';
    for (const [dir, f, s] of DIRS) {
      const b = this.button(dir, 'arrow');
      this.bindRein(b, f, s);
      this.reins.append(b);
    }

    addEventListener('blur', () => this.stop());
    addEventListener('resize', () => this.releaseStick());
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
    const on = !!open && this.coarse.matches && !this.ui.off && !this.ui.ridingHorse && !this.ui.d.stage.rig.flight;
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
    this.walk.setAttribute('aria-description', touch.walkHint);
    this.walkPad.setAttribute('aria-label', touch.walkHint);
    [touch.left, keys.horseForward, keys.horseBack, touch.right].forEach((label, i) =>
      this.reins.children[i].setAttribute('aria-label', label));
  }

  bindStick() {
    const pad = this.walkPad, { rig } = this.ui.d.stage;
    const move = e => {
      const p = this.stick;
      if (p?.id !== e.pointerId) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      const length = Math.hypot(dx, dy), radius = Math.min(length / p.travel, 1);
      const x = dx / (length || 1), y = dy / (length || 1);
      this.knob.style.transform = `translate(${x * radius * p.travel}px, ${y * radius * p.travel}px)`;

      // Одинаковый ход во всех направлениях. Лёгкий шаг у центра, полный у края.
      const t = Math.max(0, (radius - .11) / .89);
      const speed = t * (.35 + .65 * t);
      rig.touch.forward = -y * speed;
      rig.touch.side = x * speed;
      if (speed > 0 && rig.zone) rig.releaseZone();
    };
    pad.addEventListener('pointerdown', e => {
      if (!this.walking || this.stick || e.button !== 0 || rig.flight || rig.ride) return;
      e.preventDefault();
      // Не проверяем isPrimary: первым может коснуться холста палец обзора.
      pad.setPointerCapture(e.pointerId);
      const { left, top, width } = pad.getBoundingClientRect();
      this.stick = { id: e.pointerId, x: left + width / 2, y: top + width / 2, travel: width / 4 };
      pad.classList.add('held');
      move(e);
    });
    pad.addEventListener('pointermove', move);
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      pad.addEventListener(event, e => { if (e.pointerId === this.stick?.id) this.releaseStick(); });
    }
    pad.addEventListener('contextmenu', e => e.preventDefault());
  }

  releaseStick() {
    if (!this.stick) return;
    const { id } = this.stick;
    this.stick = null;
    if (this.walkPad.hasPointerCapture(id)) this.walkPad.releasePointerCapture(id);
    this.walkPad.classList.remove('held');
    this.knob.style.transform = '';
    this.sync();
  }

  bindRein(button, forward, side) {
    const press = e => {
      const { rig } = this.ui.d.stage;
      if (rig.flight || this.ui.off || !rig.ride) return;
      const old = this.held.get(button);
      if (old) clearTimeout(old.timer);
      this.held.set(button, { id: e.pointerId, start: performance.now(), forward, side });
      button.classList.add('down');
      this.sync();
    };
    const release = e => {
      const p = this.held.get(button);
      if (!p || p.id !== e.pointerId || p.timer) return;
      // Даже короткий тап по стрелке даёт ощутимый толчок качания.
      const remaining = 150 - (performance.now() - p.start);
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

  stop() {
    this.releaseStick();
    for (const b of [...this.held.keys()]) this.clear(b);
  }

  sync() {
    const { touch } = this.ui.d.stage.rig;
    touch.forward = touch.side = 0;
    for (const p of this.held.values()) {
      touch.forward += p.forward;
      touch.side += p.side;
    }
  }
}
