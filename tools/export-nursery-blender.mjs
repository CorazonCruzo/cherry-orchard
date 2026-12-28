#!/usr/bin/env node
// Чистый экспорт ВСЕХ моделей детской комнаты отдельными именованными объектами в OBJ + MTL (оси Blender Z-up).
// Запуск: node tools/export-nursery-blender.mjs [--out /tmp/nursery-blender]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const threeUrl = pathToFileURL(path.join(ROOT, 'vendor/three/three.module.js')).href;
const addonsBase = pathToFileURL(path.join(ROOT, 'vendor/three/addons/')).href;

// Синхронный ESM-хук: разрешает браузерный importmap ('three', 'three/addons/...') в чистом Node без сторонних пакетов
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') return { url: threeUrl, shortCircuit: true };
    if (specifier.startsWith('three/addons/')) {
      return { url: addonsBase + specifier.slice('three/addons/'.length), shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const outArgIdx = process.argv.indexOf('--out');
const OUT_DIR = outArgIdx >= 0 && process.argv[outArgIdx + 1]
  ? path.resolve(process.argv[outArgIdx + 1])
  : '/tmp/nursery-blender';
fs.mkdirSync(OUT_DIR, { recursive: true });

// Динамические импорты после регистрации резолвера 'three'
const THREE = await import('three');
const { BED_MAPS } = await import('../src/rooms/bed-materials.js');
const bedUV = new Map();
for (const [bin, { repeat, origin = [0, 0], rotation = 0 }] of Object.entries(BED_MAPS)) {
  bedUV.set(bin, new THREE.Matrix3().setUvTransform(...origin, ...repeat, rotation, 0, 0));
}
const { Kit } = await import(pathToFileURL(path.join(ROOT, 'src/rooms/kit.js')).href);
const { ROOMS } = await import(pathToFileURL(path.join(ROOT, 'src/rooms/plan.js')).href);
const { buildShell } = await import(pathToFileURL(path.join(ROOT, 'src/rooms/shell.js')).href);
const { buildNursery, rockingHorseLive, spinningTopLive, yulaLive, nightLight } = await import(
  pathToFileURL(path.join(ROOT, 'src/rooms/nursery.js')).href
);

// Пропускаем чисто экранные декали-тени, не нужные в Blender
const SKIP_BINS = new Set(['rugShadow']);

// Конвертация линейного RGB Three.js -> sRGB [0..1] для MTL Kd
const linToSrgb = c => {
  const x = Math.max(0, Math.min(1, c));
  return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
};
const hexByte = v => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0');

// Дефолтные базовые sRGB-цвета и оптические свойства для материалов, у которых вертексный цвет — белый [1,1,1]
const BIN_STYLE = {
  boards:        { rgb: [0.76, 0.71, 0.60], ns: 45, d: 1.0 },
  floral:        { rgb: [0.89, 0.86, 0.78], ns: 12, d: 1.0 },
  plaster:       { rgb: [0.92, 0.90, 0.86], ns: 10, d: 1.0 },
  wood:          { rgb: [0.76, 0.56, 0.38], ns: 65, d: 1.0 },
  oak:           { rgb: [0.72, 0.54, 0.36], ns: 65, d: 1.0 },
  raw:           { rgb: [0.68, 0.54, 0.40], ns: 20, d: 1.0 },
  paint:         { rgb: [0.92, 0.90, 0.85], ns: 40, d: 1.0 },
  enamel:        { rgb: [0.90, 0.88, 0.83], ns: 140, d: 1.0 },
  metal:         { rgb: [0.82, 0.68, 0.38], ns: 240, d: 1.0 },
  iron:          { rgb: [0.22, 0.20, 0.19], ns: 120, d: 1.0 },
  rubber:        { rgb: [0.16, 0.15, 0.16], ns: 90, d: 1.0 },
  china:         { rgb: [0.94, 0.92, 0.88], ns: 260, d: 1.0 },
  cloth:         { rgb: [0.94, 0.91, 0.85], ns: 14, d: 1.0 },
  weave:         { rgb: [0.84, 0.79, 0.72], ns: 14, d: 1.0 },
  bedThrow:      { rgb: [0.88, 0.84, 0.76], ns: 14, d: 1.0 },
  hide:          { rgb: [0.46, 0.28, 0.18], ns: 95, d: 1.0 },
  print:         { rgb: [0.82, 0.76, 0.66], ns: 30, d: 1.0 },
  estateArt:     { rgb: [0.86, 0.83, 0.75], ns: 18, d: 1.0 },
  rugNursery:    { rgb: [0.78, 0.67, 0.56], ns: 10, d: 1.0 },
  pillowLace:    { rgb: [0.98, 0.97, 0.93], ns: 12, d: 0.72 },
  sheer:         { rgb: [0.98, 0.97, 0.94], ns: 12, d: 0.52 },
  gauze:         { rgb: [0.96, 0.94, 0.90], ns: 10, d: 0.44 },
  glass:         { rgb: [0.88, 0.93, 0.95], ns: 380, d: 0.26 },
  horseCoat:     { rgb: [0.93, 0.91, 0.87], ns: 110, d: 1.0 },
  horseHair:     { rgb: [0.90, 0.86, 0.78], ns: 35, d: 1.0 },
  saddleVelvet:  { rgb: [0.58, 0.16, 0.19], ns: 18, d: 1.0 },
  saddleTrim:    { rgb: [0.84, 0.68, 0.34], ns: 180, d: 1.0 },
  saddleLeather: { rgb: [0.48, 0.25, 0.15], ns: 120, d: 1.0 },
  horseHoof:     { rgb: [0.32, 0.29, 0.27], ns: 140, d: 1.0 },
  rockerWood:    { rgb: [0.34, 0.44, 0.39], ns: 55, d: 1.0 },
};

const materials = new Map();
const bedTints = {};
function registerMaterial(bin, linRgb) {
  const st = BIN_STYLE[bin] ?? { rgb: [0.82, 0.80, 0.76], ns: 40, d: 1.0 };
  const isWhite = linRgb[0] > 0.99 && linRgb[1] > 0.99 && linRgb[2] > 0.99;
  const srgb = isWhite ? st.rgb : [linToSrgb(linRgb[0]), linToSrgb(linRgb[1]), linToSrgb(linRgb[2])];
  const hex = `${hexByte(srgb[0])}${hexByte(srgb[1])}${hexByte(srgb[2])}`;
  const key = `${bin}_${hex}`;
  if (!materials.has(key)) {
    materials.set(key, { key, bin, srgb, ns: st.ns, d: st.d });
  }
  return key;
}

/** Извлечь геометрии из одного Kit в виде массива { bin, geo, matKey }. */
function extractFromKit(kit) {
  const items = [];
  for (const [bin, list] of kit.bins) {
    if (SKIP_BINS.has(bin)) continue;
    for (const geo of list) {
      if (!geo || !geo.attributes?.position?.count) continue;
      const colAttr = geo.attributes.color;
      const linRgb = colAttr ? [colAttr.getX(0), colAttr.getY(0), colAttr.getZ(0)] : [1, 1, 1];
      const matKey = registerMaterial(bin, linRgb);
      // Первая вершина нередко спрятана в глубокой тени шва. Для
      // окрашенного льна Workbench нужен средний оттенок всего лоскута.
      if (colAttr && (bin === 'cloth_bed' || bin === 'toy_linen')) {
        const tint = new THREE.Vector3(), sample = new THREE.Vector3();
        for (let i = 0; i < colAttr.count; i++) tint.add(sample.fromBufferAttribute(colAttr, i));
        bedTints[matKey] = tint.divideScalar(colAttr.count).toArray();
      }
      items.push({ bin, geo, matKey });
    }
  }
  return items;
}

/** Извлечь геометрии из живой THREE.Group (лошадка, волчок, юла) с применением мировых матриц! */
function extractFromGroup(root) {
  root.updateMatrixWorld(true);
  const items = [];
  root.traverse(obj => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position?.count) return;
    const bin = obj.material?.name || 'paint';
    if (SKIP_BINS.has(bin)) return;
    const g = obj.geometry.clone();
    g.applyMatrix4(obj.matrixWorld);
    // Группируем треугольники по цвету вершин (т.к. Kit.build склеил детали одного бина с разными вертексными цветами!)
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const uv = g.attributes.uv;
    const col = g.attributes.color;
    const idx = g.index ? g.index.array : null;
    const triCount = idx ? idx.length / 3 : pos.count / 3;
    const byMat = new Map();
    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx[t * 3] : t * 3;
      const i1 = idx ? idx[t * 3 + 1] : t * 3 + 1;
      const i2 = idx ? idx[t * 3 + 2] : t * 3 + 2;
      const linRgb = col ? [col.getX(i0), col.getY(i0), col.getZ(i0)] : [1, 1, 1];
      const matKey = registerMaterial(bin, linRgb);
      if (!byMat.has(matKey)) byMat.set(matKey, []);
      byMat.get(matKey).push(i0, i1, i2);
    }
    for (const [matKey, indices] of byMat) {
      // Переиндексируем компактно в подгеометрию (сохраняя точные вертексные цвета!)
      const remap = new Map();
      const newPos = [], newNor = [], newUv = [], newCol = [], newIdx = [];
      for (const oldI of indices) {
        let ni = remap.get(oldI);
        if (ni === undefined) {
          ni = newPos.length / 3;
          remap.set(oldI, ni);
          newPos.push(pos.getX(oldI), pos.getY(oldI), pos.getZ(oldI));
          if (nor) newNor.push(nor.getX(oldI), nor.getY(oldI), nor.getZ(oldI));
          if (uv) newUv.push(uv.getX(oldI), uv.getY(oldI));
          if (col) newCol.push(col.getX(oldI), col.getY(oldI), col.getZ(oldI));
        }
        newIdx.push(ni);
      }
      const sub = new THREE.BufferGeometry();
      sub.setAttribute('position', new THREE.Float32BufferAttribute(newPos, 3));
      if (newNor.length) sub.setAttribute('normal', new THREE.Float32BufferAttribute(newNor, 3));
      if (newUv.length) sub.setAttribute('uv', new THREE.Float32BufferAttribute(newUv, 2));
      if (newCol.length) sub.setAttribute('color', new THREE.Float32BufferAttribute(newCol, 3));
      sub.setIndex(newIdx);
      if (!newNor.length) sub.computeVertexNormals();
      items.push({ bin, geo: sub, matKey });
    }
  });
  return items;
}

// 1. Собираем архитектурную коробку детской (разделяем пол, потолок и стены для удобного осмотра в Blender!)
const shellKits = Object.fromEntries(ROOMS.map(r => [r.id, new Kit()]));
buildShell(shellKits);
const nurseryShell = shellKits.nursery;
const floorKit = new Kit();
const ceilingKit = new Kit();
const wallsKit = new Kit();
for (const [bin, list] of nurseryShell.bins) {
  for (const g of list) {
    if (bin === 'boards') {
      if (!floorKit.bins.has(bin)) floorKit.bins.set(bin, []);
      floorKit.bins.get(bin).push(g);
    } else if (bin === 'plaster') {
      g.computeBoundingBox();
      if (g.boundingBox.min.y >= 3.17) {
        if (!ceilingKit.bins.has(bin)) ceilingKit.bins.set(bin, []);
        ceilingKit.bins.get(bin).push(g);
      } else {
        if (!wallsKit.bins.has(bin)) wallsKit.bins.set(bin, []);
        wallsKit.bins.get(bin).push(g);
      }
    } else {
      if (!wallsKit.bins.has(bin)) wallsKit.bins.set(bin, []);
      wallsKit.bins.get(bin).push(g);
    }
  }
}

const exportedObjects = [];
exportedObjects.push({ name: 'Nursery_Floor', category: 'architecture', items: extractFromKit(floorKit) });
exportedObjects.push({ name: 'Nursery_Walls', category: 'architecture', items: extractFromKit(wallsKit) });
exportedObjects.push({ name: 'Nursery_Ceiling', category: 'architecture', items: extractFromKit(ceilingKit) });

// 2. Собираем каждый статический предмет детской отдельным объектом через onPart-хук buildNursery!
buildNursery(null, (name, fn) => {
  const k = new Kit();
  fn(k);
  exportedObjects.push({ name, category: 'prop', items: extractFromKit(k) });
});
// Добавим молочный плафон ночника на комод к Chest_Of_Drawers (или отдельным Night_Lamp_Shade)
{
  const glow = { shade: [], flame: [] };
  nightLight(glow);
  const k = new Kit();
  k.add('china', glow.shade, [0.95, 0.93, 0.88]);
  exportedObjects.push({ name: 'Night_Lamp_Shade', category: 'prop', items: extractFromKit(k) });
}

// 3. Собираем интерактивные живые игрушки в точных мировых позах (лошадка-качалка, волчок, юла)
const stubMats = new Proxy({}, { get: (_, k) => new THREE.MeshBasicMaterial({ name: String(k) }) });
const horse = rockingHorseLive(stubMats, { materials: stubMats });
const top = spinningTopLive(stubMats);
const yula = yulaLive(stubMats);

exportedObjects.push({ name: 'Rocking_Horse', category: 'hero', items: extractFromGroup(horse.group) });
exportedObjects.push({ name: 'Spinning_Top', category: 'toy', items: extractFromGroup(top.group) });
exportedObjects.push({ name: 'Yula', category: 'toy', items: extractFromGroup(yula.group) });

// Проверка минимальной высоты полозьев лошадки во время экспорта
let minRockerY = Infinity;
for (const a of [-0.195, -0.1, 0, 0.1, 0.195]) {
  for (const sy of [-0.35, 0, 0.35]) {
    for (const sd of [-0.032, 0, 0.032]) {
      horse.setAngle(a);
      horse.setSteer(sy, sd);
      minRockerY = Math.min(minRockerY, horse.rockerMinWorldY());
    }
  }
}
horse.setAngle(0);
horse.setSteer(0, 0);

// 4. Запись nursery.obj и nursery.mtl с преобразованием осей Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y) (det = +1!)
const objLines = [
  '# Вишнёвый сад — Детская комната (Blender Z-up, метры)',
  'mtllib nursery.mtl',
  '',
];
let vOff = 1, vtOff = 1, vnOff = 1;
const fmt = n => (Math.abs(n) < 1e-6 ? '0' : n.toFixed(5));
const manifest = {
  objects: [], minRockerWorldY: +minRockerY.toFixed(6), assetsDir: path.join(ROOT, 'assets'),
  bedMaps: BED_MAPS, bedTints,
};

for (const obj of exportedObjects) {
  if (!obj.items.length) continue;
  objLines.push(`o ${obj.name}`);
  // Сортируем подсетки по материалу, чтобы минимизировать переключения usemtl
  const sorted = [...obj.items].sort((a, b) => a.matKey.localeCompare(b.matKey));
  let currentMat = null;
  let objTris = 0, objVerts = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (const { geo, matKey, bin } of sorted) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;
    const uv = geo.attributes.uv;
    const nV = pos.count;
    const hasUv = !!uv;

    for (let i = 0; i < nV; i++) {
      // Three.js (x, y, z) -> Blender Z-up (x, -z, y)
      const bx = pos.getX(i), by = -pos.getZ(i), bz = pos.getY(i);
      objLines.push(`v ${fmt(bx)} ${fmt(by)} ${fmt(bz)}`);
      if (bx < minX) minX = bx; if (bx > maxX) maxX = bx;
      if (by < minY) minY = by; if (by > maxY) maxY = by;
      if (bz < minZ) minZ = bz; if (bz > maxZ) maxZ = bz;
    }
    if (hasUv) {
      // В Solid + Texture Blender обходит шейдер и читает UV прямо из сетки.
      const transform = bedUV.get(bin), t = new THREE.Vector2();
      for (let i = 0; i < nV; i++) {
        t.fromBufferAttribute(uv, i);
        if (transform) t.applyMatrix3(transform);
        objLines.push(`vt ${fmt(t.x)} ${fmt(t.y)}`);
      }
    }
    for (let i = 0; i < nV; i++) {
      const nx = nor.getX(i), ny = -nor.getZ(i), nz = nor.getY(i);
      objLines.push(`vn ${fmt(nx)} ${fmt(ny)} ${fmt(nz)}`);
    }

    if (matKey !== currentMat) {
      objLines.push(`usemtl ${matKey}`);
      objLines.push('s 1');
      currentMat = matKey;
    }

    const idx = geo.index ? geo.index.array : null;
    const triCount = idx ? idx.length / 3 : nV / 3;
    for (let t = 0; t < triCount; t++) {
      const a = idx ? idx[t * 3] : t * 3;
      const b = idx ? idx[t * 3 + 1] : t * 3 + 1;
      const c = idx ? idx[t * 3 + 2] : t * 3 + 2;
      if (hasUv) {
        objLines.push(`f ${vOff + a}/${vtOff + a}/${vnOff + a} ${vOff + b}/${vtOff + b}/${vnOff + b} ${vOff + c}/${vtOff + c}/${vnOff + c}`);
      } else {
        objLines.push(`f ${vOff + a}//${vnOff + a} ${vOff + b}//${vnOff + b} ${vOff + c}//${vnOff + c}`);
      }
    }
    vOff += nV;
    if (hasUv) vtOff += nV;
    vnOff += nV;
    objVerts += nV;
    objTris += triCount;
  }
  objLines.push('');
  manifest.objects.push({
    name: obj.name,
    category: obj.category,
    verts: objVerts,
    tris: objTris,
    bboxBlender: {
      min: [+minX.toFixed(4), +minY.toFixed(4), +minZ.toFixed(4)],
      max: [+maxX.toFixed(4), +maxY.toFixed(4), +maxZ.toFixed(4)],
    },
  });
}

const mtlLines = ['# Вишнёвый сад — Материалы детской комнаты', ''];
for (const m of materials.values()) {
  const [r, g, b] = m.srgb;
  mtlLines.push(`newmtl ${m.key}`);
  mtlLines.push(`Kd ${r.toFixed(4)} ${g.toFixed(4)} ${b.toFixed(4)}`);
  mtlLines.push(`Ka 0.0500 0.0500 0.0500`);
  const spec = m.bin === 'metal' ? 0.85 : m.bin === 'glass' || m.bin === 'china' ? 0.55 : 0.18;
  mtlLines.push(`Ks ${spec.toFixed(3)} ${spec.toFixed(3)} ${spec.toFixed(3)}`);
  mtlLines.push(`Ns ${m.ns.toFixed(1)}`);
  mtlLines.push(`d ${m.d.toFixed(3)}`);
  mtlLines.push(`illum ${m.d < 0.99 ? 4 : 2}`);
  mtlLines.push('');
}

const objPath = path.join(OUT_DIR, 'nursery.obj');
const mtlPath = path.join(OUT_DIR, 'nursery.mtl');
const manPath = path.join(OUT_DIR, 'manifest.json');
const objText = objLines.join('\n');
const mtlText = mtlLines.join('\n');
const manText = JSON.stringify(manifest, null, 2);
fs.writeFileSync(objPath, objText);
fs.writeFileSync(mtlPath, mtlText);
fs.writeFileSync(manPath, manText);

// Если Blender запущен в podman-контейнере (~/.local/share/blender-podman/tmp монтируется как /tmp), зеркалируем экспорт туда
const podmanTmp = path.join(os.homedir(), '.local/share/blender-podman/tmp');
if (OUT_DIR === '/tmp/nursery-blender' && fs.existsSync(podmanTmp)) {
  const mirrorDir = path.join(podmanTmp, 'nursery-blender');
  fs.mkdirSync(mirrorDir, { recursive: true });
  fs.writeFileSync(path.join(mirrorDir, 'nursery.obj'), objText);
  fs.writeFileSync(path.join(mirrorDir, 'nursery.mtl'), mtlText);
  fs.writeFileSync(path.join(mirrorDir, 'manifest.json'), manText);
}

console.log(`Экспортировано объектов: ${manifest.objects.length}`);
console.log(`Материалов в MTL: ${materials.size}`);
console.log(`min rockerMinWorldY (все углы качания и поворота): ${manifest.minRockerWorldY} м`);
console.log(`OBJ: ${objPath} (${(fs.statSync(objPath).size / 1024 / 1024).toFixed(2)} МБ)`);
console.log(`MTL: ${mtlPath}`);
for (const o of manifest.objects) {
  console.log(`  - ${o.name.padEnd(22)} tris=${String(o.tris).padStart(6)}  Z=[${o.bboxBlender.min[2].toFixed(3)}, ${o.bboxBlender.max[2].toFixed(3)}]`);
}
