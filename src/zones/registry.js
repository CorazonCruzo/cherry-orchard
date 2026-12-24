// Реестр зон и предметов, которых можно коснуться. Новые зоны и предметы добавляются записью, без правок движка.
import * as THREE from 'three';

export class ZoneRegistry {
  constructor(zones = []) { this.zones = new Map(); this.items = new Map(); this.proxies = new THREE.Group(); this.ray = new THREE.Raycaster(); this.hot = null; zones.forEach(z => this.add(z)); }
  add(zone) { this.zones.set(zone.id, { orbit: 0, yaw: [-.8, .8], pitch: [-.4, .4], fov: 46, focus: 4, aperture: .4, ...zone }); return this; }
  get(id) { return this.zones.get(id); }
  list() { return [...this.zones.values()]; }
  /**
   * Предмет: { id, zone?, at:[x,y,z], size:[r] | [w,h,d], reach?, label: () => строка, act: () => void, hover?: (bool) => void, parent?: Object3D }
   * Область касания — невидимое тело; сам предмет не подсвечивается, а откликается по-своему (hover).
   */
  item(o) {
    const g = o.size.length === 1 ? new THREE.SphereGeometry(o.size[0], 10, 8) : new THREE.BoxGeometry(...o.size), m = new THREE.Mesh(g); m.position.set(...o.at); if (o.ry) m.rotation.y = o.ry; m.userData.item = o; this.proxies.add(m); this.proxies.updateMatrixWorld(true); this.items.set(o.id, { reach: 5.5, ...o, proxy: m }); return this;
  }
  pick(ndc, camera) { this.ray.setFromCamera(ndc, camera); const h = this.ray.intersectObjects(this.proxies.children, false).find(h => { const it = this.items.get(h.object.userData.item.id); return h.distance < it.reach && (!it.enabled || it.enabled()); }); return h ? this.items.get(h.object.userData.item.id) : null; }
  setHot(item) { if (this.hot === item) return false; this.hot?.hover?.(false); this.hot = item; item?.hover?.(true); return true; }
}
