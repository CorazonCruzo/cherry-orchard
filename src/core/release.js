// После сборки рисунки и формы живут в видеопамяти. Их двойники — холсты и массивы в памяти страницы — больше не нужны:
// если видеокарта потеряет контекст, страница всё равно открывается заново.

import { paintFrame } from './util.js';

/** Геометрия: массив уходит, как только буфер загружен. Границы для отсечения считаются заранее. */
export function releaseGeometry(scene) {
  const seen = new Set(), drop = function () { this.array = null; };
  scene.traverse(o => {
    const g = o.geometry; if (!g || o.userData.live) return; if (g.attributes.position && !g.boundingSphere) g.computeBoundingSphere(); if (o.isInstancedMesh && !o.boundingSphere) o.computeBoundingSphere();
    for (const a of [...Object.values(g.attributes), g.index, o.instanceMatrix]) { if (!a || seen.has(a) || a.isInterleavedBufferAttribute || a.usage !== 35044 || a.array.byteLength < 24576) continue; seen.add(a); a.onUpload(drop); }
  });
}
/** Текстуры: отправляются в видеопамять короткими порциями (<= 10 мс за кадр), чтобы заставка не замирала, затем исходные холсты и массивы освобождаются. */
export async function releaseTextures(renderer, scene, banks = [], onProgress = null) {
  const all = new Set(), take = t => { if (t?.isTexture && !t.isRenderTargetTexture && !t.isDepthTexture && !t.isData3DTexture && !t.userData.live && t.image) all.add(t); };
  scene.traverse(o => { for (const m of [o.material, o.customDepthMaterial].flat()) { if (!m) continue; for (const k in m) take(m[k]); for (const u of Object.values(m.userData?.uniforms ?? {})) take(u.value); for (const u of Object.values(m.uniforms ?? {})) take(u.value); } });
  for (const b of banks) for (const u of Object.values(b)) take(u.value);
  const list = [...all], n = list.length;
  let t0 = performance.now();
  for (let idx = 0; idx < n; idx++) {
    const t = list[idx];
    renderer.initTexture(t);
    const i = t.image;
    if (typeof HTMLCanvasElement !== 'undefined' && i instanceof HTMLCanvasElement) i.width = i.height = 1;
    else if (t.isDataTexture && i.data) { i.data = null; if (t.mipmaps?.length) t.mipmaps = []; }
    t.onUpdate = null;
    if (performance.now() - t0 > 10 || (idx & 3) === 3) {
      onProgress?.((idx + 1) / Math.max(1, n));
      await paintFrame();
      t0 = performance.now();
    }
  }
}
