// План усадьбы в метрах. Пол веранды — y = 0, сад уходит в −z, дом стоит за z = WALL.
import { smooth, fbm2, noise2 } from '../core/util.js';

export const HOUSE = {
  x0: -4.8, x1: 4.8,          // веранда по фасаду
  front: -2.1, wall: 2.3,     // передний край настила и стена дома
  ceil: 2.98, beam: 2.72,     // потолок и низ прогона
  ground: -.68,               // земля у крыльца
  posts: [-4.68, -2.34, 0, 2.34, 4.68],
  steps: { x0: 2.46, x1: 4.56, n: 4, rise: .165, run: .33 },
  door: { x: .95, w: 1.56, h: 2.42 },
};
export const TABLE = { x: -.32, z: -.12, w: 2.66, d: 1.12, y: .762 };
export const SAMOVAR = { x: .72, z: -.1 };

/** Середина садовой дорожки на глубине z. */
export const pathX = z => { const t = -(z + 3.4); return 3.5 - 3.1 * smooth(0, 15, t) + 1.5 * Math.sin(t * .13) * smooth(4, 20, t) - .05 * Math.max(0, t - 20); };
export const pathHalf = z => .82 + .12 * Math.sin(z * .9) + .55 * smooth(-5.2, -3.2, z);

/** Рельеф: терраса у дома, пологий склон сада, луговая низина и дальний подъём. */
export function groundY(x, z) {
  const d = Math.max(0, -z - 4), side = Math.max(0, Math.abs(x) - 7);
  let y = HOUSE.ground;
  y -= .075 * Math.max(0, d - 1) * smooth(0, 10, d) - .000 * d;
  y -= .012 * side * side * .1;
  y += (fbm2(x * .09 + 40, z * .09 + 11, 3) - .5) * 1.1 * smooth(2, 14, d + side);
  y += (noise2(x * .7, z * .7) - .5) * .07 * smooth(.2, 2.5, d + side * 2);
  if (d > 46) y += .075 * (d - 46) * smooth(46, 70, d) * .92;
  return y;
}
