// Одна шёлковая нить для прогулки и качания верхом.
import { i18n } from '../core/i18n.js';
import { TOOL_GLYPHS, WALK_DIAL } from './glyphs.js';

export class TouchControls {
  constructor(ui) {
    this.ui = ui;
    this.coarse = matchMedia('(pointer: coarse)');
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
    this.walkPad.append(this.knob);
    this.stick = null;
    this.bindStick();

    addEventListener('blur', () => this.stop());
    addEventListener('resize', () => this.stop());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); });
    this.coarse.addEventListener('change', () => { this.setWalking(false); ui.applyLocale(); });
  }

  setWalking(open) {
    const on = !!open && this.coarse.matches && !this.ui.off && !this.ui.ridingHorse && !this.ui.d.stage.rig.flight;
    if (!on) this.stop();
    if (this.walking === on) return;
    this.walking = on;
    this.walk.setAttribute('aria-pressed', String(on));
    this.ui.root.classList.toggle('walking', on);
    if (on) this.ui.setLangMenu(false);
  }

  localize() {
    const { touch } = i18n.t;
    this.caption.textContent = touch.walk;
    this.walk.setAttribute('aria-label', touch.walk);
    this.walk.setAttribute('aria-description', touch.walkHint);
    this.walkPad.setAttribute('aria-label', this.ui.ridingHorse ? touch.rockHint : touch.walkHint);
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

      // Для короткого взмаха верхом набираем усилие раньше, чем для шага.
      // Край круга в обоих режимах соответствует полному нажатию клавиши.
      const t = Math.max(0, (radius - .11) / .89);
      const speed = rig.ride ? t * (1.55 - .55 * t) : t * (.35 + .65 * t);
      rig.touch.forward = -y * speed;
      rig.touch.side = x * speed;
      if (this.walking && speed > 0 && rig.zone) rig.releaseZone();
    };
    pad.addEventListener('pointerdown', e => {
      if (this.stick || e.button !== 0 || !this.coarse.matches || rig.flight) return;
      if (rig.ride ? !this.ui.ridingHorse : !this.walking) return;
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
      pad.addEventListener(event, e => { if (e.pointerId === this.stick?.id) this.stop(); });
    }
    pad.addEventListener('contextmenu', e => e.preventDefault());
  }

  stop() {
    if (!this.stick) return;
    const { id } = this.stick;
    this.stick = null;
    if (this.walkPad.hasPointerCapture(id)) this.walkPad.releasePointerCapture(id);
    this.walkPad.classList.remove('held');
    this.knob.style.transform = '';
    const { touch } = this.ui.d.stage.rig;
    touch.forward = touch.side = 0;
  }
}
