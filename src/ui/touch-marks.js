// Искры на полях предметов. Сам жест всегда получает холст, включая начало щипка на искре.
import { Vector3 } from 'three';
import { HOUSE, TABLE } from '../world/layout.js';
import { furniture } from '../rooms/plan.js';
import { TOOL_GLYPHS } from './glyphs.js';

const point = new Vector3();
const tea = new Set(['cup', 'fire', 'tap', 'body', 'teapot']);

// После выгрузки геометрии на GPU остаются области касания и план мебели.
// Проверяем луч до ближней грани предмета, в том числе когда смотрим в сад из столовой.
function obscured(eye, target, indoor) {
  const dx = target.x - eye.x, dy = target.y - eye.y, dz = target.z - eye.z;
  if (eye.z > HOUSE.wall && target.z < HOUSE.wall) {
    const x = eye.x + dx * (HOUSE.wall - eye.z) / dz;
    if (Math.abs(x - HOUSE.door.x) > HOUSE.door.w / 2) return true;
  }
  if (eye.z > HOUSE.front && target.z < HOUSE.front) {
    const t = (HOUSE.front - eye.z) / dz;
    const x = eye.x + dx * t;
    if (HOUSE.posts.some(post => Math.abs(x - post) < .09)) return true;
    if (eye.y + dy * t < .84 && (x < HOUSE.steps.x0 || x > HOUSE.steps.x1)) return true;
  }
  if (eye.y > TABLE.y && target.y < TABLE.y) {
    const t = (TABLE.y - eye.y) / dy;
    if (Math.abs(eye.x + dx * t - TABLE.x) < TABLE.w / 2 && Math.abs(eye.z + dz * t - TABLE.z) < TABLE.d / 2) return true;
  }
  if (!indoor) return false;
  const step = .12 / Math.hypot(dx, dy, dz);
  for (let t = step; t < 1 - step * 3; t += step) {
    const x = eye.x + dx * t, y = eye.y + dy * t, z = eye.z + dz * t;
    for (const b of furniture()) {
      if (y < b.y0 || y > b.y1 || !b.walk) continue;
      const u = x - b.x, v = z - b.z;
      if (Math.abs(u * b.c - v * b.s) < b.hw && Math.abs(u * b.s + v * b.c) < b.hd) return true;
    }
  }
  return false;
}

export class TouchMarks {
  constructor(ui, activate, label) {
    this.ui = ui;
    this.layer = document.createElement('div');
    this.layer.className = 'sparks';
    ui.root.prepend(this.layer);
    this.activate = activate;
    this.label = label;
    this.spots = [];
    this.next = 0;
    ui.d.on('zone:start', () => this.hide());
    addEventListener('resize', () => this.hide());
  }

  hide() {
    this.layer.hidden = true;
    this.next = 0;
  }

  pick(x, y) {
    if (this.layer.hidden || this.ui.root.classList.contains('hidden')) return;
    return this.spots.find(p => !p.button.hidden && Math.hypot(p.x - x, p.y - y) <= 23)?.item;
  }

  create() {
    const button = document.createElement('button');
    button.className = 'spark';
    button.innerHTML = TOOL_GLYPHS.spark;
    const spot = { button };
    // Для активации с клавиатуры и экранного диктора.
    button.onclick = () => this.activate(spot.item);
    this.layer.append(button);
    this.spots.push(spot);
    return spot;
  }

  update(now) {
    const ui = this.ui, { rig, registry, rooms, camera } = ui.d.stage;
    if (!ui.touch.coarse.matches || ui.off || ui.root.classList.contains('hidden') || ui.langMenuOpen ||
        rig.busy || rig.ride || rig.blockDrag || rig.vel.lengthSq() > .001 || ui.d.current.zone === 'samovar' ||
        Math.abs(rig.goal.yaw - rig.off.yaw) + Math.abs(rig.goal.pitch - rig.off.pitch) + Math.abs(rig.goal.zoom - rig.off.zoom) > .004) {
      if (!this.layer.hidden) this.hide();
      return;
    }
    if (now < this.next) return;
    this.next = now + 120;
    const bottom = ui.bar.getBoundingClientRect().top;
    const reserved = [ui.head.getBoundingClientRect(), ui.moods.getBoundingClientRect()];
    for (const el of [ui.horseCard, ui.remark, ui.fragment]) {
      if (el.classList.contains('on')) reserved.push(el.getBoundingClientRect());
    }
    const used = [];
    let teaMarked = false;
    for (const item of registry.items.values()) {
      if (item.enabled && !item.enabled()) continue;
      if (teaMarked && tea.has(item.id)) continue;
      const at = item.proxy.position;
      point.copy(at).project(camera);
      if (Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue;
      if (registry.pick(point, camera) !== item || obscured(camera.position, at, rooms.area)) continue;
      const px = (point.x + 1) * innerWidth / 2, py = (1 - point.y) * innerHeight / 2;
      // Оставляем крошечные юлу и волчок открытыми и разводим их подписи.
      const x = Math.round(px + (px > innerWidth - 48 ? -16 : 16));
      const y = Math.round(py + (item.id === 'top' ? 17 : -17));
      if (x < 23 || x > innerWidth - 23 || y < 23 || y > bottom - 23) continue;
      if (reserved.some(r => x > r.left - 24 && x < r.right + 24 && y > r.top - 24 && y < r.bottom + 24)) continue;
      if (used.some(p => Math.hypot(p.x - x, p.y - y) < 50)) continue;
      const spot = this.spots[used.length] ?? this.create();
      const { button } = spot;
      if (spot.item !== item || spot.x !== x || spot.y !== y) {
        button.style.left = x + 'px';
        button.style.top = y + 'px';
        button.style.setProperty('--angle', Math.atan2(py - y, px - x) + 'rad');
        button.dataset.item = item.id;
        Object.assign(spot, { x, y, item });
      }
      const label = this.label(item);
      if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      if (button.hidden) button.hidden = false;
      used.push(spot);
      if (tea.has(item.id)) teaMarked = true;
      if (used.length === 5) break;
    }
    for (const spot of this.spots.slice(used.length)) if (!spot.button.hidden) spot.button.hidden = true;
    if (this.layer.hidden) this.layer.hidden = false;
  }
}
