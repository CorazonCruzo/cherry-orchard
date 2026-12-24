// Дом внутри: собирает комнаты, ведёт их свет и лампы, решает, что видно сквозь проёмы.
import * as THREE from 'three';
import { ROOMS, OPENINGS, DOORS, index, roomOf, inner } from './plan.js';
import { U, RoomLight, floorAO, altOf, lowOf } from './light.js';
import { Kit, merge } from './kit.js';
import { R } from './materials.js';
import { buildShell, buildAnnex } from './shell.js';
import { buildDining, diningLamp, buildKitchen, LAMP_AT, TABLE_AT } from './dining.js';
import { buildSeni, buildLantern, LANTERN_AT } from './seni.js';
import { buildNursery, nightLight, rockingHorseLive, NIGHT_AT } from './nursery.js';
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
const FLAME = [1, .56, .225], QUIET = ['glass', 'crystal', 'parquet', 'parquetDark', 'boards', 'boardsSeni', 'bricks'];
/** Верх и высота абажура: стекло у огня светится сильнее, к верху гаснет. */
const span = list => { let a = 1e9, b = -1e9; for (const g of list) { g.computeBoundingBox(); a = Math.min(a, g.boundingBox.min.y); b = Math.max(b, g.boundingBox.max.y); } return [b, b - a]; };
/** Во сколько раз поднят рассеянный свет каждой комнаты: глаз привыкает к полумраку кабинета сильнее, чем к светлой детской. */
const EYE = { dining: 1.08, kitchen: 1.6, seni: .68, nursery: 1.02, study: 1.85 };

/** Сруб внутри наружных стен. Его не видно, он нужен теням: между досками тёса солнце не просочится. */
function logWalls() {
  const wall = (axis, at, a, b) => { const s = new THREE.Shape(); s.moveTo(a, -.4); s.lineTo(b, -.4); s.lineTo(b, 4.72); s.lineTo(a, 4.72); for (const o of OPENINGS) if (o.axis === axis && Math.abs(o.at - at) < .4) { const h = new THREE.Path(), x0 = o.c - o.w / 2, x1 = o.c + o.w / 2, y0 = Math.max(o.y0, -.02); h.moveTo(x0, y0); h.lineTo(x0, o.y1); h.lineTo(x1, o.y1); h.lineTo(x1, y0); s.holes.push(h); } const g = new THREE.ShapeGeometry(s); if (axis === 'x') g.rotateY(-Math.PI / 2); return axis === 'x' ? g.translate(at, 0, 0) : g.translate(0, 0, at); };
  return merge([wall('z', 2.44, -7.5, 7.5), wall('z', 11.18, -7.5, 7.5), wall('x', -7.48, 2.4, 11.2), wall('x', 7.48, 2.4, 11.2)]);
}

export class Rooms {
  constructor() { this.root = new THREE.Group(); this.root.name = 'комнаты'; this.groups = {}; this.light = new RoomLight(); this.light.gains = ROOMS.map(r => EYE[r.id]); this.area = null; this.level = LAMPS.map(() => 0); this.goal = LAMPS.map(() => 0); this.touched = LAMPS.map(() => false); this.lit = LAMPS.map(() => ({ value: 0 })); this.shown = {}; this.hour = 17.5; this.dirty = true; this.wantMirror = true; }
  async build(breathe) {
    const kits = Object.fromEntries(ROOMS.map(r => [r.id, new Kit()])); buildShell(kits); await breathe(); buildDining(kits.dining); await breathe(); buildKitchen(kits.kitchen); buildSeni(kits.seni); await breathe(); buildNursery(kits.nursery); await breathe(); buildStudy(kits.study); await breathe();
    const glow = LAMPS.map(() => ({ shade: [], flame: [], pane: [] })); diningLamp(kits.dining, glow[0]); buildLantern(kits.seni, glow[1]); nightLight(glow[2]); deskLamp(glow[3]);
    this.cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }); this.eye = new THREE.CubeCamera(.08, 700, this.cube); this.eye.position.set(3.0, 1.55, 6.3); const mirror = R.mirror({ value: this.cube.texture }); mirror.userData.uniforms.uFrom.value.copy(this.eye.position);
    const mats = new Proxy({ mirror }, { get: (t, k) => t[k] ?? R[k] }); let tris = 0;
    for (const r of ROOMS) { const g = this.groups[r.id] = kits[r.id].build(r.id, mats, { quiet: QUIET, order: { sheer: 3, glass: 4, crystal: 5 } }); tris += g.userData.tris; this.root.add(g); await breathe(); }
    LAMPS.forEach((l, i) => { const g = this.groups[l.room], u = this.lit[i], q = glow[i]; if (q.shade.length) g.add(mesh(merge(q.shade), l.shade === 2 ? R.green(u, span(q.shade)) : R.milk(u, span(q.shade)), { name: 'абажур', cast: false })); if (q.pane.length) { const m = mesh(merge(q.pane), R.pane(u, span(q.pane)), { name: 'стекло фонаря', cast: false }); m.renderOrder = 6; g.add(m); } const f = mesh(merge(q.flame), R.flame(u), { name: 'огонёк', cast: false, receive: false }); f.renderOrder = 7; g.add(f); q.fire = f;
      const n = index(l.room); U.uLampP.value[n].set(...l.p, 0); U.uLampC.value[n].set(...FLAME.map(c => c * l.power), l.shade); U.uLampO.value[n].set(...l.top.slice(0, 4)); U.uLampY.value[n] = l.top[4]; }); this.glow = glow;
    this.clock = clockWorks(R); this.groups.study.add(this.clock.group);
    this.horse = rockingHorseLive(R); this.groups.nursery.add(this.horse.group);
    this.annex = buildAnnex(); this.attic = mesh(new THREE.BoxGeometry(15.0, 1.15, 8.7).translate(0, 4.02, 6.8), new THREE.MeshBasicMaterial(), { name: 'чердак' }); this.log = mesh(logWalls(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), { name: 'сруб' }); this.root.add(this.attic, this.log); floorAO(); await breathe(); this.light.lamps(LAMPS.map(l => ({ room: l.room, p: l.p, shade: l.shade }))); this.tris = tris; this.mirror = this.groups.dining.children.find(m => /mirror/.test(m.name));
    // Предрасчитываем таблицы рассеянного света всех 5 настроений под завесой (~150 мс разово): смена часа в кадре проходит без единой паузы.
    for (const k of Object.keys(MOODS)) { this.light.get(k, MOODS[k]); await breathe(); }
    return this;
  }
  // ── Свет ──
  /** Начать переход света комнат к настроению; seconds = 0 — сразу. */
  go(key, instant) { this.from = instant ? null : this.mixed ? this.mixed.slice() : null; this.to = this.light.get(key, MOODS[key]); if (!this.from) this.from = this.to; this.k = instant ? 1 : 0; if (instant) this.hour = MOODS[key].hour; this.dirty = true; this.wantMirror = true; this.mirrorAge = 0; }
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
    if (stir && this.to && (this.dirty || this.age > .07 || !w)) { this.dirty = false; this.age = 0; const n = this.to.length, m = this.mixed ??= new Float32Array(n), a = this.from, b = this.to, k = this.k; if (k >= 1) m.set(b); else for (let i = 0; i < n; i++) m[i] = a[i] + (b[i] - a[i]) * k; this.light.levels = this.level.slice(); this.sent = this.level.slice(); this.light.mix(m, m, 0); this.light.windows(s); this.mirrorAge = 0; this.wantMirror = true; }
    const d = atmosphere.sunDir, a = altOf([d.x, d.y, d.z]); U.uAltDir.value.set(...a).normalize(); U.uLowDir.value.set(...lowOf([d.x, d.y, d.z])); this.hour = damp(this.hour, s.hour, 1.4, dt); this.clock.set(this.hour + t / 3600, t); this.horse?.update(dt);
  }
  /** Зеркало столовой: один снимок комнаты после каждой перемены света. */
  reflect(renderer, scene, dt) {
    this.mirrorAge = (this.mirrorAge ?? 0) + dt; if (!this.shown.dining) return; if (this.wantMirror && this.mirrorAge > .5 && !(this.face < 6)) { this.wantMirror = false; this.face = 0; } if (!(this.face < 6)) return;
    const face = this.lit ? this.face++ : -1; if (face < 0) { this.lit = true; this.face = 6; }   // первый снимок сразу, следующие — по грани за кадр
    const auto = renderer.shadowMap.autoUpdate, was = renderer.getRenderTarget(), out = this.outdoors, keep = ROOMS.map(r => this.groups[r.id].userData.shown ?? 0);
    try {
      renderer.shadowMap.autoUpdate = false; for (const r of ROOMS) this.show(r.id, r.id === 'dining' || r.id === 'nursery' || r.id === 'seni'); this.mirror.visible = false; this.setOutdoors(true);
      this.stand?.all(); if (face < 0) this.eye.update(renderer, scene); else { renderer.setRenderTarget(this.eye.renderTarget, face); renderer.render(scene, this.eye.children[face]); }
    } finally { renderer.setRenderTarget(was); this.setOutdoors(out); this.mirror.visible = true; ROOMS.forEach((r, i) => this.show(r.id, keep[i] > 0, keep[i] === 1)); renderer.shadowMap.autoUpdate = auto; }   // комнаты возвращаются ровно такими, какими их видел зритель, в том числе издали
  }

  // ── Что видно ──
  place(camera) { const p = camera.position, r = roomOf(p.x, p.z); this.inside = !!r && p.y > -.1 && p.y < 3.4; this.area = this.inside ? r.id : null; }
  /** Порталы: взгляд проходит через проём, только если тот попал в кадр; за ним — следующая комната со своим, более узким кадром. */
  see(camera) {
    const M = _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), eye = camera.position;
    if (this.seenFrom === this.area) { let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(M.elements[i] - _seen.elements[i])); if (d < .006) return; } this.seenFrom = this.area; _seen.copy(M);   // взгляд почти не сдвинулся (запас в .03 кадра это покрывает)
    const seen = {}; let out = !this.inside; const E = .03;
    const through = (o, rect) => {
      const h = o.w / 2 + .02, y0 = o.y0 ?? 0, y1 = o.y1 ?? o.h, planes = o.b ? [o.at] : [o.at, inner(o)];
      const dist = o.axis === 'x' ? Math.abs(eye.x - planes[0]) : Math.abs(eye.z - planes[0]), along = Math.abs((o.axis === 'x' ? eye.z : eye.x) - o.c);
      if (dist < .45 && along < h + .3) return rect;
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
    const walk = (id, rect, came, depth) => { seen[id] = true; if (depth > 4) return; for (const o of OPENINGS) if (o.room === id && o !== came && through(o, rect)) out = true; for (const d of DOORS) if ((d.a === id || d.b === id) && d !== came) { const q = through(d, rect); if (q) walk(d.a === id ? d.b : d.a, q, d, depth + 1); } };
    if (this.inside) walk(this.area, [-1, -1, 1, 1], null, 0); else if (eye.z > -16) for (const o of OPENINGS) { const front = o.axis === 'z' ? (eye.z - o.at) * o.dir < 0 : (eye.x - o.at) * o.dir < 0; if (front) { const q = through(o, [-1, -1, 1, 1]); if (q) walk(o.room, q, o, eye.z < -5 ? 4 : 1); } }
    // Снаружи на веранде и в саду (если не у самого порога столовой) достаточно крупного убранства комнат — мелочи книг и посуды в буфете издали не видны
    const far = !this.inside && (eye.z < -1.2 || Math.hypot(eye.x - 1.1, eye.z - 2.4) > 2.5); for (const r of ROOMS) this.show(r.id, !!seen[r.id], far); this.shown = seen; this.setOutdoors(out);
  }
  /** far — взгляд из сада: в окнах видны стены, занавески, крупная мебель и лампы, мелочей не различить. */
  /** Комната вне кадра не рисуется, но её стены, двери и мебель продолжают держать солнце: иначе свет протёк бы к соседям. Поэтому гаснет только слой зрителя, и карты теней не зависят от того, куда он смотрит. */
  show(id, seen, far = false) { const g = this.groups[id], want = seen ? far ? 1 : 2 : 0; if (g.userData.shown === want) return; g.userData.shown = want; g.traverse(m => { if (m.isMesh) seen && (!far || /damask|floral|stripes|plaster|paint|wood|oak|buffetWood|upholstery|cloth|sheer|drape|parquet|boards|абажур|огонёк/.test(m.name)) ? m.layers.enable(0) : m.layers.disable(0); }); }
  /** Сад и фасад не рисуются, когда из комнаты их не видно; тени от них остаются. */
  setOutdoors(v) { if (this.outdoors === v) return; this.outdoors = v; for (const o of this.outside ?? []) o.traverse(m => { if ((m.isMesh || m.isPoints) && !m.userData.shade) v ? m.layers.enable(0) : m.layers.disable(0); }); }
}
const _m = new THREE.Matrix4(), _seen = new THREE.Matrix4(), _v = new THREE.Vector4();
