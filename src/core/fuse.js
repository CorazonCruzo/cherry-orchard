// Процессору дорога не форма, а каждый отдельный вызов и каждый материал. Здесь неподвижные вещи собираются вместе один раз,
// после сборки и до загрузки в видеопамять: стол с сотней предметов рисуется двумя десятками вызовов вместо семидесяти.
// Живое (вороток, чай под краником, страница, шаль) остаётся отдельным.
import * as THREE from 'three';
import { std } from '../render/shading.js';

const n3 = new THREE.Matrix3(), v = new THREE.Vector3(), one = f => { let m = null; return () => m ??= f(); };
const still = o => o.isMesh && !o.isInstancedMesh && o.visible && !o.children.length && !Array.isArray(o.material) && o.material.isMeshStandardMaterial && !o.material.userData.moves && !o.userData.live && !!o.geometry.index;
/** Гладкие одноцветные мелочи: цвет, шероховатость и металл уходят в вершины, и серебро, черешки, шнурок и переплёт становятся одним материалом. */
const mixed = one(() => std({ vertexColors: true, color: 0xffffff }, { shade: false, vPars: 'attribute vec2 aRM; varying vec2 vRM;', vMain: 'vRM = aRM;', fPars: 'varying vec2 vRM;', fRough: 'roughnessFactor = vRM.x;', fNormal: 'metalnessFactor = vRM.y;' }));
/** Всё стекло стола: прозрачность по Френелю и сила отражений — тоже в вершинах. */
const glassware = one(() => std({ color: 0xffffff, roughness: .04, transparent: true, side: THREE.DoubleSide, envMapIntensity: 1, depthWrite: true }, { shade: false, glass: { each: true } }));

/** Слить сетки в одну геометрию в координатах root. attrs — какие атрибуты нужны; extra(o) — постоянные на предмет: { имя: [числа] }. */
export function weld(list, back, names, extra = null) {
  let nv = 0, ni = 0; for (const o of list) { nv += o.geometry.attributes.position.count; ni += o.geometry.index.count; }
  const out = new THREE.BufferGeometry(), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), first = list[0].geometry, add = extra?.(list[0]) ?? {}; let i = 0, base = 0;
  const attrs = Object.fromEntries(names.map(k => { const a = first.attributes[k]; return [k, new THREE.BufferAttribute(new a.array.constructor(nv * a.itemSize), a.itemSize, a.normalized)]; })), own = Object.fromEntries(Object.entries(add).map(([k, x]) => [k, new THREE.BufferAttribute(new Float32Array(nv * x.length), x.length)]));
  for (const o of list) {
    const g = o.geometry, m = back.clone().multiply(o.matrixWorld), n = g.attributes.position.count, a = g.index.array, mirrored = m.determinant() < 0; n3.getNormalMatrix(m);
    for (const [k, to] of Object.entries(attrs)) { const from = g.attributes[k]; to.array.set(from.array.subarray(0, n * from.itemSize), base * from.itemSize); if (k === 'position') for (let j = base; j < base + n; j++) v.fromBufferAttribute(to, j).applyMatrix4(m).toArray(to.array, j * 3); else if (k === 'normal') for (let j = base; j < base + n; j++) v.fromBufferAttribute(to, j).applyMatrix3(n3).normalize().toArray(to.array, j * 3); }
    const e = extra?.(o); for (const k in own) for (let j = base; j < base + n; j++) own[k].array.set(e[k], j * own[k].itemSize);
    for (let j = 0; j < g.index.count; j += 3) { idx[i++] = a[j] + base; idx[i++] = a[j + (mirrored ? 2 : 1)] + base; idx[i++] = a[j + (mirrored ? 1 : 2)] + base; } base += n;
  }
  for (const [k, a] of Object.entries({ ...attrs, ...own })) out.setAttribute(k, a); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
const like = (g, material, o) => { const m = new THREE.Mesh(g, material); m.name = o.name || 'слитое'; m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.layers.mask = o.layers.mask; m.customDepthMaterial = o.customDepthMaterial; m.frustumCulled = o.frustumCulled; return m; };

/** Дальний план: одинаковые вещи одной сеткой. */
export const welded = (list, material, names, extra) => { for (const o of list) { for (let p = o; p; p = p.parent) p.updateMatrix(); o.updateWorldMatrix(true, false); } const m = new THREE.Mesh(weld(list, new THREE.Matrix4(), names, extra), material); m.castShadow = m.receiveShadow = false; return m; };

/** Сливает неподвижные сетки внутри root. live — ветви, которые движутся; keep — имена, которые нужны отдельно; eye — откуда чаще смотрят на стекло. */
export function fuse(root, { live = [], keep = [], eye = null } = {}) {
  root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), sets = new Map(), alive = new Set(live), kept = new Set(keep), glass = [];
  const walk = o => {
    if (alive.has(o)) return; for (const c of o.children) walk(c); if (o === root || !still(o) || kept.has(o.name)) return; const m = o.material, u = m.userData;
    if (m.transparent) { if (u.glass && eye) glass.push(o); return; }
    const key = [u.plain ? 'гладкое' : m.uuid, o.castShadow, o.receiveShadow, o.renderOrder, o.layers.mask, o.customDepthMaterial?.uuid, o.frustumCulled, u.plain ? '' : Object.entries(o.geometry.attributes).map(([k, a]) => k + a.itemSize + a.array.constructor.name + a.normalized).sort()].join('|');
    let s = sets.get(key); if (!s) sets.set(key, s = []); s.push(o);
  }; walk(root);
  for (const list of sets.values()) {
    const f = list[0], plain = f.material.userData.plain; if (list.length < 2) continue;
    root.add(like(plain ? weld(list, back, ['position', 'normal'], o => ({ color: o.material.color.toArray(), aRM: [o.material.roughness, o.material.metalness] })) : weld(list, back, Object.keys(f.geometry.attributes)), plain ? mixed() : f.material, f)); for (const o of list) o.removeFromParent();
  }
  if (glass.length > 1) {   // дальнее стекло раньше ближнего; тень отбрасывает только хрусталь, для неё — своя невидимая форма
    const far = o => v.setFromMatrixPosition(o.matrixWorld).distanceTo(eye); glass.sort((a, b) => far(b) - far(a)); const g = weld(glass, back, ['position', 'normal'], o => { const q = o.material.userData.glass; return { aGl: [q.min ?? .05, q.max ?? .8, q.pow ?? 2.6, q.spec ?? .5], aGe: [o.material.envMapIntensity] }; }), m = like(g, glassware(), glass[0]); m.name = 'стекло на столе'; m.castShadow = false;
    const cast = glass.filter(o => o.castShadow); if (cast.length) { const s = like(weld(cast, back, ['position', 'normal']), cast[0].material, cast[0]); s.name = 'тень хрусталя'; s.userData.shade = true; s.layers.disable(0); root.add(s); } root.add(m); for (const o of glass) o.removeFromParent();
  }
  return root;
}

/**
 * Прозрачную двустороннюю вещь three рисует дважды — изнанку, потом лицо — и каждый раз заново выясняет, какая ей нужна программа.
 * Те же два слоя, но разведённые заранее на две сетки, рисуются так же и не стоят этого поиска.
 */
export function sides(root) {
  const pairs = new Map(), list = []; root.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && o.material.isMeshStandardMaterial && o.material.transparent && o.material.side === THREE.DoubleSide && !o.userData.shade) list.push(o); });
  for (const o of list) {
    const m = o.material; let p = pairs.get(m); if (!p) { const data = m.userData; m.userData = {}; p = [THREE.BackSide, THREE.FrontSide].map(side => { const c = m.clone(); c.side = side; c.shadowSide = THREE.DoubleSide; c.userData = data; c.defines = { ...m.defines }; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return c; }); m.userData = data; pairs.set(m, p); }
    const front = like(o.geometry, p[1], o); front.name = o.name; front.castShadow = false; front.position.copy(o.position); front.quaternion.copy(o.quaternion); front.scale.copy(o.scale); front.visible = o.visible; Object.assign(front.userData, o.userData); o.material = p[0]; o.parent.add(front);   // изнанка — прежняя сетка: при равном расстоянии она рисуется первой
  }
  return root;
}
