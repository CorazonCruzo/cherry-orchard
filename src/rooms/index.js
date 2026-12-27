// Дом внутри: собирает комнаты, ведёт их свет и лампы, решает, что видно сквозь проёмы.
import * as THREE from 'three';
import { ROOMS, OPENINGS, DOORS, index, roomOf, inner } from './plan.js';
import { U, RoomLight, floorAOAsync, altOf, lowOf } from './light.js';
import { Kit, merge } from './kit.js';
import { R } from './materials.js';
import { createSeniMaterials } from './seni-materials.js';
import { createBedMaterials } from './bed-materials.js';
import { buildShell, buildAnnex } from './shell.js';
import { buildDining, diningLamp, diningStoveLive, buildKitchen, LAMP_AT, TABLE_AT, STOVE_AT } from './dining.js';
import { buildSeni, buildLantern, LANTERN_AT } from './seni.js';
import { buildNursery, nightLight, rockingHorseLive, spinningTopLive, yulaLive, NIGHT_AT } from './nursery.js';
import { buildStudy, deskLamp, clockWorks, DESK_AT, DESK, DESK_LAMP } from './study.js';
import { MOODS } from '../atmosphere/moods.js';
import { mesh, damp } from '../core/util.js';

/** Лампы: где пламя, какой абажур (0 — открытое стекло, 1 — молочное, 2 — зелёное), сила и доля в сумерках. */
const LAMPS = [
  { id: 'dining', room: 'dining', p: [LAMP_AT[0], LAMP_AT[1] + .05, LAMP_AT[2]], shade: 1, power: 7.6, mood: 1, top: [TABLE_AT[0], TABLE_AT[1], .76, .48, .765] },
  { id: 'seni', room: 'seni', p: [LANTERN_AT[0], LANTERN_AT[1] + .03, LANTERN_AT[2]], shade: 0, power: 2.1, mood: .8, top: [0, 0, 0, 0, -1] },
  { id: 'nursery', room: 'nursery', p: [NIGHT_AT[0] + .02, .93, NIGHT_AT[2]], shade: 0, power: 1.25, mood: .8, top: [NIGHT_AT[0] - .02, NIGHT_AT[2], .22, .38, .80] },
  { id: 'study', room: 'study', p: [DESK_LAMP[0], DESK_LAMP[1] + .03, DESK_LAMP[2]], shade: 2, power: 6.0, mood: 1, top: [DESK_AT[0], DESK_AT[1], DESK[0] / 2, DESK[1] / 2, DESK[2]] },
];
const FLAME = [1, .56, .225], QUIET = ['glass', 'crystal', 'sheer', 'pillowLace', 'gauze', 'rugShadow', 'rugDining', 'rugStudy', 'rugNursery', 'seniMat', 'tableRunner', 'parquet', 'parquetDark', 'boards', 'boardsSeni', 'bricks'];
/** Верх и высота абажура: стекло у огня светится сильнее, к верху гаснет. */
const span = list => { let a = 1e9, b = -1e9; for (const g of list) { g.computeBoundingBox(); a = Math.min(a, g.boundingBox.min.y); b = Math.max(b, g.boundingBox.max.y); } return [b, b - a]; };
/** Во сколько раз поднят рассеянный свет каждой комнаты: глаз привыкает к полумраку кабинета сильнее, чем к светлой детской. */
const EYE = { dining: 1.08, kitchen: 1.6, seni: .66, nursery: 1.04, study: 1.85 };

/** Сруб внутри наружных стен. Его не видно, он нужен теням: между досками тёса солнце не просочится. */
function logWalls() {
  const wall = (axis, at, a, b) => { const s = new THREE.Shape(); s.moveTo(a, -.4); s.lineTo(b, -.4); s.lineTo(b, 4.72); s.lineTo(a, 4.72); for (const o of OPENINGS) if (o.axis === axis && Math.abs(o.at - at) < .4) { const h = new THREE.Path(), x0 = o.c - o.w / 2, x1 = o.c + o.w / 2, y0 = Math.max(o.y0, -.02); h.moveTo(x0, y0); h.lineTo(x0, o.y1); h.lineTo(x1, o.y1); h.lineTo(x1, y0); s.holes.push(h); } const g = new THREE.ShapeGeometry(s); if (axis === 'x') g.rotateY(-Math.PI / 2); return axis === 'x' ? g.translate(at, 0, 0) : g.translate(0, 0, at); };
  return merge([wall('z', 2.44, -7.5, 7.5), wall('z', 11.18, -7.5, 7.5), wall('x', -7.48, 2.4, 11.2), wall('x', 7.48, 2.4, 11.2)]);
}

// Слои 2–5 остаются картам теней. Отражение имеет собственные маски,
// поэтому основной вид и выборка мелких предметов за окном не меняются.
const OUTSIDE = 6, reflectedRoom = id => 7 + index(id);
const mirrorTarget = (width, height = width * 1.5) => new THREE.WebGLRenderTarget(width, height,
  { type: THREE.HalfFloatType, samples: 4, generateMipmaps: false });

// Для каждого стекла свои проекция, история положения глаза и текстура.
// Буферы WebGL для овала создаются драйвером только при первом отражении.
function reflection(id) {
  const small = mirrorTarget(256);
  return {
    id, small, target: small, tex: { value: small.texture }, matrix: { value: new THREE.Matrix4() },
    camera: new THREE.PerspectiveCamera(46, 2 / 3, .06, 800),
    eye: new THREE.Vector3(Infinity, 0, 0), age: Infinity, dirty: true,
  };
}

function fitGlass(m, glass) {
  m.glass = glass;
  const g = glass.geometry;
  g.computeBoundingBox();
  m.center = g.boundingBox.getCenter(new THREE.Vector3());
  m.normal = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, 0).normalize();
  m.up = new THREE.Vector3(0, 1, 0).addScaledVector(m.normal, -m.normal.y).normalize();
  const pos = g.attributes.position;
  // У CircleGeometry первая вершина — центр веера, последняя повторяет первую на ободе.
  const oval = m.id === 'seni';
  m.rim = [];
  for (let i = oval ? 1 : 0; i < pos.count - (oval ? 1 : 0); i++)
    m.rim.push(new THREE.Vector3().fromBufferAttribute(pos, i));
  if (oval) m.clip = [0, 1].map(() => Array.from({ length: m.rim.length + 6 }, () => new THREE.Vector3()));
}

// При касании угла кадра одного boundingBox недостаточно. Отсекаем выпуклый
// контур стекла шестью плоскостями только когда его центр уже за экраном.
function inFrame(m, frustum) {
  if (!frustum.intersectsBox(m.glass.geometry.boundingBox)) return false;
  if (!m.clip || frustum.containsPoint(m.center)) return true;
  let src = m.rim, count = src.length, k = 0;
  for (const plane of frustum.planes) {
    const dst = m.clip[k];
    let n = 0, a = src[count - 1], da = plane.distanceToPoint(a);
    for (let i = 0; i < count; i++) {
      const b = src[i], db = plane.distanceToPoint(b);
      if ((da >= 0) !== (db >= 0)) dst[n++].lerpVectors(a, b, da / (da - db));
      if (db >= 0) dst[n++].copy(b);
      a = b; da = db;
    }
    if (n < 3) return false;
    src = dst; count = n; k ^= 1;
  }
  return true;
}

export class Rooms {
  get mirrorCam() { return this.diningGlass.camera; }
  get mirrorRT() { return this.diningGlass.target; }
  get seniMirrorRT() { return this.ovalGlass.target; }
  get seniMirrorCam() { return this.ovalGlass.camera; }
  constructor() { this.root = new THREE.Group(); this.root.name = 'комнаты'; this.groups = {}; this.light = new RoomLight(); this.light.gains = ROOMS.map(r => EYE[r.id]); this.area = null; this.level = LAMPS.map(() => 0); this.goal = LAMPS.map(() => 0); this.touched = LAMPS.map(() => false); this.lit = LAMPS.map(() => ({ value: 0 })); this.shown = {}; this.hour = 17.5; this.dirty = true; }
  async build(breathe) {
    const kits = Object.fromEntries(ROOMS.map(r => [r.id, new Kit()])); buildShell(kits); await breathe(); buildDining(kits.dining); await breathe(); buildKitchen(kits.kitchen); buildSeni(kits.seni); await breathe(); buildNursery(kits.nursery); await breathe(); buildStudy(kits.study); await breathe();
    const glow = LAMPS.map(() => ({ shade: [], flame: [], pane: [] })); diningLamp(kits.dining, glow[0]); buildLantern(kits.seni, glow[1]); nightLight(glow[2]); deskLamp(glow[3]);
    // За столом стекло занимает около 100×190 px. Вблизи нужен весь лист.
    const dining = this.diningGlass = reflection('dining'), oval = this.ovalGlass = reflection('seni');
    const mirror = R.mirror(dining.tex, dining.matrix);
    const mats = new Proxy({ mirror, ...createSeniMaterials(oval.tex, oval.matrix), ...createBedMaterials() },
      { get: (t, k) => t[k] ?? R[k] });
    let tris = 0;
    for (const r of ROOMS) { const g = this.groups[r.id] = kits[r.id].build(r.id, mats, { quiet: QUIET, order: { rugShadow: 1, rugNursery: 2, tableRunner: 2, sheer: 3, pillowLace: 3, gauze: 3, glass: 4, crystal: 5 } }); g.traverse(m => { if (m.isMesh && /sheer|drape/.test(m.name)) m.frustumCulled = false; }); tris += g.userData.tris; this.root.add(g); await breathe(); }
    LAMPS.forEach((l, i) => { const g = this.groups[l.room], u = this.lit[i], q = glow[i]; if (q.shade.length) g.add(mesh(merge(q.shade), l.shade === 2 ? R.green(u, span(q.shade)) : R.milk(u, span(q.shade)), { name: 'абажур', cast: false })); if (q.pane.length) { const m = mesh(merge(q.pane), R.pane(u, span(q.pane)), { name: 'стекло фонаря', cast: false }); m.renderOrder = 6; g.add(m); } const f = mesh(merge(q.flame), R.flame(u), { name: 'огонёк', cast: false, receive: false }); f.renderOrder = 7; g.add(f); q.fire = f;
      const n = index(l.room); U.uLampP.value[n].set(...l.p, 0); U.uLampC.value[n].set(...FLAME.map(c => c * l.power), l.shade); U.uLampO.value[n].set(...l.top.slice(0, 4)); U.uLampY.value[n] = l.top[4]; }); this.glow = glow;
    this.stove = diningStoveLive(R); this.groups.dining.add(this.stove.group);
    this.clock = clockWorks(R); this.groups.study.add(this.clock.group);
    this.horse = rockingHorseLive(R, { onCreak: v => this.onHorseCreak?.(v) }); this.groups.nursery.add(this.horse.group);
    this.top = spinningTopLive(R, { onBounce: v => this.onTopBounce?.(v) }); this.yula = yulaLive(R);
    this.groups.nursery.add(this.top.group, this.yula.group);
    this.annex = buildAnnex(); this.attic = mesh(new THREE.BoxGeometry(15.0, 1.15, 8.7).translate(0, 4.02, 6.8), new THREE.MeshBasicMaterial(), { name: 'чердак' }); this.log = mesh(logWalls(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), { name: 'сруб' }); this.root.add(this.attic, this.log);
    await this.light.initAsync(breathe);
    await floorAOAsync(breathe);
    await this.light.lampsAsync(LAMPS.map(l => ({ room: l.room, p: l.p, shade: l.shade })), breathe);
    this.tris = tris;
    fitGlass(dining, this.groups.dining.children.find(m => m.material === mirror));
    fitGlass(oval, this.groups.seni.children.find(m => m.material === mats.seniMirror));
    // Предрасчитываем таблицы рассеянного света всех 5 настроений под завесой (~150 мс разово): смена часа в кадре проходит без единой паузы.
    for (const k of Object.keys(MOODS)) { this.light.get(k, MOODS[k]); await breathe(); }
    return this;
  }
  // ── Свет ──
  /** Начать переход света комнат к настроению; seconds = 0 — сразу. */
  go(key, instant) { this.from = instant ? null : this.mixed ? this.mixed.slice() : null; this.to = this.light.get(key, MOODS[key]); if (!this.from) this.from = this.to; this.k = instant ? 1 : 0; if (instant) this.hour = MOODS[key].hour; this.dirty = true; this.diningGlass.dirty = this.ovalGlass.dirty = true; }
  setLamp(id, on) { LAMPS.forEach((l, i) => { if (id === 'all' || l.id === id) { this.goal[i] = typeof on === 'number' ? on : (on ?? this.goal[i] < .5) ? 1 : 0; this.touched[i] = true; } }); }
  isLit(id) { const i = LAMPS.findIndex(l => l.id === id); return this.goal[i] > .4; }
  /** Лампы, которых зритель не трогал, живут по часам настроения. */
  moodLamps(v, instant) { LAMPS.forEach((l, i) => { this.goal[i] = v * l.mood; this.touched[i] = false; if (instant) this.level[i] = this.goal[i]; }); this.dirty = true; }
  get lamps() { return Object.fromEntries(LAMPS.map((l, i) => [l.id, this.goal[i]])); }
  static get lampSpots() { return LAMPS.map(l => ({ id: l.id, room: l.room, at: l.p })); }

  update(dt, t, atmosphere) {
    const s = atmosphere.state, w = atmosphere.tween; if (!s) return; let stir = this.dirty; this.age = (this.age ?? 0) + dt;
    LAMPS.forEach((l, i) => { const was = this.level[i], v = this.level[i] = damp(was, this.goal[i], this.goal[i] > was ? 1.5 : 2.8, dt), f = v * (1 + .020 * Math.sin(t * 8.7 + i * 2) + .014 * Math.sin(t * 22.1 + i)); this.lit[i].value = f; U.uLampP.value[index(l.room)].w = f < .003 ? 0 : f; this.glow[i].fire.visible = v > .015; if (Math.abs(v - (this.sent?.[i] ?? -1)) > .012) stir = true; });
    if (w) { this.k = w.e ?? 0; stir = true; } else if (this.k !== 1 && this.to) { this.k = 1; stir = true; }
    if (stir && this.to && (this.dirty || this.age > .07 || !w)) { this.dirty = false; this.age = 0; const n = this.to.length, m = this.mixed ??= new Float32Array(n), a = this.from, b = this.to, k = this.k; if (k >= 1) m.set(b); else for (let i = 0; i < n; i++) m[i] = a[i] + (b[i] - a[i]) * k; this.light.levels = this.level.slice(); this.sent = this.level.slice(); this.light.mix(m, m, 0); this.light.windows(s); this.diningGlass.dirty = this.ovalGlass.dirty = true; }
    const d = atmosphere.sunDir, a = altOf([d.x, d.y, d.z]); U.uAltDir.value.set(...a).normalize(); U.uLowDir.value.set(...lowOf([d.x, d.y, d.z])); this.hour = damp(this.hour, s.hour, 1.4, dt); this.clock.set(this.hour + t / 3600, t); this.stove?.update(dt, t); this.horse?.update(dt); this.top?.update(dt); this.yula?.update(dt);
  }
  prepareMirror(scene, sky, hidden) {
    // Разовая разметка. Солнце и все лампы нужны даже при закрытых окнах.
    scene.traverse(o => {
      if (!o.isLight) return;
      o.layers.enable(reflectedRoom('dining'));
      o.layers.enable(reflectedRoom('seni'));
    });
    for (const { id } of ROOMS) this.groups[id].traverse(o => {
      if (o.isMesh && o !== this.diningGlass.glass && o !== this.ovalGlass.glass && !o.userData.shade) o.layers.enable(reflectedRoom(id));
    });
    sky.layers.enable(OUTSIDE);
    for (const group of this.outside) if (!hidden.includes(group)) group.traverse(o => {
      if ((o.isMesh || o.isPoints) && !o.userData.shade) o.layers.enable(OUTSIDE);
    });
    this.exterior = [];
    for (const group of this.outside) group.traverse(o => {
      if (!(o.isMesh || o.isPoints) || o.userData.shade) return;
      const front = this.front.includes(group) || /^(балясины|пропильная резьба|столбы и перила|настил|обшивка цоколя)$/.test(o.name);
      this.exterior.push({ o, front });
    });
  }

  // compileAsync связывает программу, но до первой отрисовки не создаёт VAO
  // и не загружает буферы вещей без тени. Вид сверху охватывает весь дом.
  warm(renderer, scene, samples) {
    const cam = new THREE.OrthographicCamera(-9, 9, 6, -6, .1, 20);
    cam.position.set(0, 10, 7);
    cam.rotation.x = -Math.PI / 2;
    cam.layers.disableAll();
    for (const { id } of ROOMS) cam.layers.enable(reflectedRoom(id));
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    const auto = renderer.shadowMap.autoUpdate, was = renderer.getRenderTarget();
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.initRenderTarget(this.diningGlass.small);
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
    } finally {
      renderer.setRenderTarget(was);
      renderer.shadowMap.autoUpdate = auto;
      target.dispose();
    }
  }

  /** Стекло задаёт окно виртуальной камеры. Поворот головы на месте не меняет его проекцию. */
  reflect(renderer, scene, camera, dt, flying = false) {
    if (this.shown.dining) this.reflectGlass(this.diningGlass, renderer, scene, camera, dt, flying);
    if (this.area === 'seni' && this.shown.seni)
      this.reflectGlass(this.ovalGlass, renderer, scene, camera, dt, flying);
  }

  reflectGlass(m, renderer, scene, camera, dt, flying) {
    const { glass, center: P, normal: N, camera: vc } = m;
    if (!glass.visible || !glass.layers.test(camera.layers)) return;
    if (_mv.subVectors(P, camera.position).dot(N) >= -.02) return;
    _mf.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (!inFrame(m, _mf)) return;

    // При приближении к овалу достаточно 384×512. При повороте на месте
    // проекция остаётся прежней, обновляем только свет, ткань и сад.
    const oval = m.id === 'seni';
    const height = renderer.getDrawingBufferSize(_size).y;
    const pixels = (oval ? .305 : .60) * height * camera.projectionMatrix.elements[5] /
      Math.max(.05, -_mv.applyMatrix3(_view.setFromMatrix4(camera.matrixWorldInverse)).z);
    const threshold = m.target === m.small ? (oval ? 340 : 280) : (oval ? 280 : 230);
    const target = !flying && pixels > threshold
      ? (m.large ??= oval ? mirrorTarget(384, 512) : mirrorTarget(768)) : m.small;
    m.age += dt;
    if (!m.dirty && target === m.target && m.age < .08 && m.eye.distanceToSquared(camera.position) < 1e-10) return;
    m.target = target;
    m.tex.value = target.texture;
    m.eye.copy(camera.position);
    m.age = 0;
    m.dirty = false;
    // Внеосевая проекция на границы отражающей плоскости.
    _mv.subVectors(P, camera.position).reflect(N).negate().add(P);
    vc.position.copy(_mv);
    vc.up.copy(m.up);
    vc.lookAt(_mLook.copy(vc.position).add(N));
    vc.updateMatrixWorld(true);
    const near = .06, far = 800;
    let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity;
    for (const c of m.rim) {
      _mPView.copy(c).applyMatrix4(vc.matrixWorldInverse);
      const d = Math.max(1e-5, -_mPView.z), k = near / d;
      l = Math.min(l, _mPView.x * k); r = Math.max(r, _mPView.x * k);
      b = Math.min(b, _mPView.y * k); t = Math.max(t, _mPView.y * k);
    }
    const padX = (r - l) * .02, padY = (t - b) * .02;
    vc.projectionMatrix.makePerspective(l - padX, r + padX, t + padY, b - padY, near, far);
    // Матрица проекции для выборки зеркала в основном проходе (до oblique clip, чтобы проективная выборка была идеальной)
    m.matrix.value.multiplyMatrices(vc.projectionMatrix, vc.matrixWorldInverse);
    // Наклонная ближняя плоскость отсечения (Lengyel): отсекает стену и кухню позади зеркала
    _mNView.copy(N).transformDirection(vc.matrixWorldInverse);
    _mPView.copy(P).applyMatrix4(vc.matrixWorldInverse);
    _mPlane.setFromNormalAndCoplanarPoint(_mNView, _mPView);
    const e = vc.projectionMatrix.elements;
    _mQ.set((Math.sign(_mPlane.normal.x) + e[8]) / e[0], (Math.sign(_mPlane.normal.y) + e[9]) / e[5], -1.0, (1.0 + e[10]) / e[14]);
    const c = _mC.set(_mPlane.normal.x, _mPlane.normal.y, _mPlane.normal.z, _mPlane.constant);
    const dot = c.dot(_mQ);
    if (Math.abs(dot) > 1e-5) {
      c.multiplyScalar(2.0 / dot);
      e[2] = c.x; e[6] = c.y; e[10] = c.z + 1.0 - .002; e[14] = c.w;
    }
    vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
    // Окно за дверью должно попасть именно в просвет этой двери.
    const reflected = this.visibility(vc, m.matrix.value, m.id, true);
    vc.layers.disableAll();
    for (const id in reflected.seen) vc.layers.enable(reflectedRoom(id));
    if (reflected.out) {
      vc.layers.enable(OUTSIDE);
      this.stand?.see(vc);
    }
    const auto = renderer.shadowMap.autoUpdate, was = renderer.getRenderTarget();
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, vc);
    } finally {
      renderer.setRenderTarget(was);
      renderer.shadowMap.autoUpdate = auto;
    }
  }

  // ── Что видно ──
  place(camera) { const p = camera.position, r = roomOf(p.x, p.z); this.inside = !!r && p.y > -.1 && p.y < 3.4; this.area = this.inside ? r.id : null; }
  /** Порталы: взгляд проходит через проём, только если тот попал в кадр; за ним — следующая комната со своим, более узким кадром. */
  see(camera) {
    const M = _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), eye = camera.position;
    if (this.seenFrom === this.area) { let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(M.elements[i] - _seen.elements[i])); if (d < .0025) return; } this.seenFrom = this.area; _seen.copy(M);
    const { seen, out, front } = this.visibility(camera, M, this.inside ? this.area : null);
    // Снаружи на веранде и в саду (если не у самого порога столовой) достаточно крупного убранства комнат — мелочи книг и посуды в буфете издали не видны
    const far = !this.inside && (eye.z < -1.2 || Math.hypot(eye.x - 1.1, eye.z - 2.4) > 2.5); for (const r of ROOMS) this.show(r.id, !!seen[r.id], far); this.shown = seen; this.setOutdoors(out, front);
  }

  visibility(camera, M, area, reflected = false) {
    const eye = camera.position, seen = {};
    let out = !area, front = !area;
    // Для взгляда снаружи внутрь проверяем именно наружный проём o.at с широким запасом на наличники, откосы и шторы:
    // так комната и её откосы/шторы никогда не отсекаются на косом углу, пока стекло окна ещё в кадре!
    const through = (o, rect, outsideIn = false) => {
      // Проёмы за амальгамой отсекаются и в обходе порталов.
      if (reflected && (area === 'seni'
        ? o.axis === 'x' && o.at < this.ovalGlass.center.x
        : o.axis === 'z' && o.at > this.diningGlass.center.z)) return null;
      const E = reflected ? .015 : outsideIn ? .14 : .10;
      const h = o.w / 2 + (reflected ? .025 : outsideIn ? .28 : .14);
      const y0 = Math.max(0, (o.y0 ?? 0) - (outsideIn ? .14 : .08)), y1 = (o.y1 ?? o.h) + (outsideIn ? .22 : .14);
      const planes = o.b ? [o.at] : outsideIn ? [o.at] : [inner(o)];
      const dist = o.axis === 'x' ? Math.abs(eye.x - planes[0]) : Math.abs(eye.z - planes[0]), along = Math.abs((o.axis === 'x' ? eye.z : eye.x) - o.c);
      if (dist < .65 && along < h + .45) return rect;
      let q = rect;
      for (const at of planes) {
        // Отсекаем многоугольник проёма по ближней плоскости w >= 0.05 в однородных координатах, чтобы проём за спиной не открывал невидимые комнаты
        const poly = [];
        for (const [u, y] of [[o.c - h, y0], [o.c + h, y0], [o.c + h, y1], [o.c - h, y1]]) {
          const p = o.axis === 'x' ? new THREE.Vector4(at, y, u, 1) : new THREE.Vector4(u, y, at, 1);
          poly.push(p.applyMatrix4(M));
        }
        const clipped = [];
        for (let i = 0; i < poly.length; i++) {
          const A = poly[i], B = poly[(i + 1) % poly.length], aIn = A.w >= .05, bIn = B.w >= .05;
          if (aIn) clipped.push(A);
          if (aIn !== bIn) { const t = (.05 - A.w) / (B.w - A.w); clipped.push(new THREE.Vector4(A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t, A.z + (B.z - A.z) * t, .05)); }
        }
        if (!clipped.length) return null;
        let a = 9, b = 9, c = -9, d = -9;
        for (const v of clipped) { const X = v.x / v.w, Y = v.y / v.w; a = Math.min(a, X); c = Math.max(c, X); b = Math.min(b, Y); d = Math.max(d, Y); }
        q = [Math.max(q[0], a - E), Math.max(q[1], b - E), Math.min(q[2], c + E), Math.min(q[3], d + E)];
        if (q[0] >= q[2] || q[1] >= q[3]) return null;
      }
      return q;
    };
    const walk = (id, rect, came, depth) => {
      seen[id] = true;
      if (depth > 4) return;
      for (const o of OPENINGS) if (o.room === id && o !== came && through(o, rect)) {
        out = true;
        if (o.id !== 'kitchen') front = true;
      }
      for (const d of DOORS) if ((d.a === id || d.b === id) && d !== came) {
        const q = through(d, rect);
        if (q) walk(d.a === id ? d.b : d.a, q, d, depth + 1);
      }
    };
    if (area) walk(area, [-1, -1, 1, 1], null, 0);
    else if (eye.z > -18) {
      for (const o of OPENINGS) {
        const front = o.axis === 'z' ? (eye.z - inner(o)) * o.dir < .12 : (eye.x - inner(o)) * o.dir < .12;
        if (front) {
          const q = through(o, [-1, -1, 1, 1], true);
          if (q) walk(o.room, q, o, eye.z < -5 ? 4 : 1);
        }
      }
      // На веранде и рядом с фасадом держим фасадные комнаты стабильно видимыми при взгляде в сторону дома — ноль мигания штор и откосов!
      const fwdZ = -camera.matrixWorld.elements[10], fwdX = -camera.matrixWorld.elements[8];
      if (eye.z > -3.4 && eye.z < 2.8 && eye.x > -7.8 && eye.x < 7.8 && fwdZ > -.68) {
        seen.dining = true;
        seen.nursery = true;
        if (eye.x > .5 || fwdX > .25) seen.seni = true;
      }
    }
    return { seen, out, front };
  }

  /** far — взгляд из сада: в окнах видны стены, занавески, крупная мебель и лампы, мелочей не различить. */
  /** Комната вне кадра не рисуется, но её стены, двери и мебель продолжают держать солнце: иначе свет протёк бы к соседям. Поэтому гаснет только слой зрителя, и карты теней не зависят от того, куда он смотрит. */
  show(id, seen, far = false) { const g = this.groups[id], want = seen ? far ? 1 : 2 : 0; if (g.userData.shown === want) return; g.userData.shown = want; g.traverse(m => { if (m.isMesh) seen && (!far || /damask|floral|stripes|plaster|paint|seniPanel|wood|oak|buffetWood|stoveTile|upholstery|cloth|sheer|drape|parquet|boards|rugDining|rugStudy|rugNursery|tableRunner|estateArt|абажур|огонёк|дверца топки|угли печи|огонь печи/.test(m.name)) ? m.layers.enable(0) : m.layers.disable(0); }); }
  /** Сад и фасад не рисуются, когда из комнаты их не видно; тени от них остаются. */
  setOutdoors(out, front = out) {
    if (this.outdoors === out && this.frontVisible === front) return;
    this.outdoors = out;
    this.frontVisible = front;
    for (const entry of this.exterior) {
      const visible = entry.front ? front : out;
      if (visible) entry.o.layers.enable(0);
      else entry.o.layers.disable(0);
    }
  }
}
const _m = new THREE.Matrix4(), _seen = new THREE.Matrix4(), _size = new THREE.Vector2(), _view = new THREE.Matrix3();
const _mv = new THREE.Vector3(), _mLook = new THREE.Vector3(), _mf = new THREE.Frustum(), _mNView = new THREE.Vector3(), _mPView = new THREE.Vector3(), _mPlane = new THREE.Plane(), _mQ = new THREE.Vector4(), _mC = new THREE.Vector4();
