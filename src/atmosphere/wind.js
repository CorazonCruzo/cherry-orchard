// Единое поле ветра. Шейдеры, звук, лепестки и страница книги читают одну и ту же формулу порыва.
import { G } from '../render/shading.js';
import { clamp, damp } from '../core/util.js';

export class Wind {
  constructor() { this.level = .35; this.target = .35; this.phase = 0; this.dir = [.86, .5]; }
  /** 0 — штиль, .35 — ветерок, 1 — порыв. */
  set(level) { this.target = clamp(level, 0, 1.2); }
  update(dt) {
    this.level = damp(this.level, this.target, .9, dt);
    this.phase += dt * (.35 + 1.75 * this.level);
    G.uWind.value.set(this.dir[0], this.dir[1], this.level, this.phase);
  }
  gust(x, z) {
    const [dx, dz] = this.dir, a = x * dx + z * dz, b = -x * dz + z * dx, t = this.phase;
    let g = Math.sin(a * .23 - t * .9 + 1.7 * Math.sin(b * .17 + t * .21)) * .5 + .5;
    g *= .62 + .38 * Math.sin(a * .71 - t * 1.9 + 1.3 * Math.sin(b * .43 - t * .37));
    return clamp(g);
  }
  sway(x, z) { return this.level * (.28 + .95 * this.gust(x, z)); }
}
