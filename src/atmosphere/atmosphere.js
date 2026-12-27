// Погода и час. Держит текущее состояние как набор чисел, плавно ведёт его к выбранному настроению,
// обновляет солнце, небо, дымку, PMREM неба и отражения у стола.
import * as THREE from 'three';
import { G, plainDepth } from '../render/shading.js';
import { frame } from '../render/frame.js';
import { MOODS } from './moods.js';
import { V, clamp, damp, smooth, easeSine } from '../core/util.js';
import { U as ROOM, altOf, lowOf } from '../rooms/light.js';
import { SAMOVAR, TABLE } from '../world/layout.js';

const mixDeep = (a, b, t) => typeof b === 'number' ? a + (b - a) * t : Array.isArray(b) ? b.map((x, i) => mixDeep(a[i], x, t)) : typeof b === 'object' ? Object.fromEntries(Object.keys(b).map(k => [k, mixDeep(a[k], b[k], t)])) : t < .5 ? a : b;
const _x = V(), _y = V();
export const sunVector = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return V(Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)); };

/** Слои теневых карт: что отбрасывает чёткую тень на веранде, а что — только размытую. */
export const LAYER = { solid: 2, crowns: 3, wide: 4, study: 5 };
/** Куда направлена подробная карта теней: середина и половина стороны. На веранде и в саду — стол, в доме — своя комната с окнами. */
const AREAS = { veranda: [0, .9, -.1, 5.2], dining: [1.5, 1.0, 3.9, 6.6], kitchen: [1.5, 1.0, 3.9, 6.6], seni: [6.0, 1.0, 4.5, 4.4], nursery: [-4.3, 1.0, 4.4, 4.8], study: [-2.6, 1.0, 4.8, 6.6] }, STUDY = [-4.4, 1.25, 8.9, 3.7], DINING = [1.78, 1.35, 5.25, 4.4];
export const castAs = (root, layer) => root.traverse(o => { if (o.isMesh && o.castShadow) { o.layers.enable(layer); if (!o.customDepthMaterial && !(o.material.alphaTest > 0)) o.customDepthMaterial = plainDepth; } });
/** Карта теней — чистая глубина: шейдеру хватает одной выборки, распаковывать нечего. */
const depthMap = n => { const t = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(n, n, THREE.UnsignedIntType) }); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; return t; };

/** Центр карты теней встаёт на сетку её же текселей: когда солнце идёт или карта сменила место, края теней не дрожат. */
const settle = (to, base, dir, texel) => { const x = V(dir.z, 0, -dir.x).normalize(), y = dir.clone().cross(x), a = base.dot(x), b = base.dot(y); return to.copy(base).addScaledVector(x, Math.round(a / texel) * texel - a).addScaledVector(y, Math.round(b / texel) * texel - b); };

/** Одна грань кубического снимка. */
const shot = (r, eye, scene, i) => { const old = r.getRenderTarget(); r.setRenderTarget(eye.renderTarget, i); r.render(scene, eye.children[i]); r.setRenderTarget(old); };

/** Маска крон: карта глубины деревьев → два прохода размытия. В красном канале — сколько солнца закрыто. Снимается сразу вслед за картой и со своей матрицей, поэтому не отстаёт от солнца ни на кадр. */
class CrownMask {
  constructor() {
    const rt = () => new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, format: THREE.RedFormat }), gauss = x => Math.exp(-x * x / 22), sum = [...Array(13)].reduce((s, _, i) => s + gauss(i - 6), 0); this.a = rt(); this.b = rt(); G.tCrowns.value = this.b.texture;
    const step = 1.35 / 1024;
    const acrossBody = [...Array(13)].map((_, i) => `s += ${(gauss(i - 6) / sum).toFixed(6)}*step(texture2D(t, vUv + vec2(${((i - 6) * step).toFixed(7)}, ${((i % 2 ? .35 : -.35) / 1024).toFixed(7)})).r, .9995);`).join(' ');
    const alongBody = `s = ${(1 / sum).toFixed(6)}*texture2D(t, vUv).r; ` + [1, 3, 5].flatMap(i => { const p = gauss(i), q = gauss(i + 1), y = (i * p + (i + 1) * q) / (p + q) * step; return [-1, 1].map(k => `s += ${((p + q) / sum).toFixed(6)}*texture2D(t, vUv + vec2(0., ${(k * y).toFixed(7)})).r;`); }).join(' ');
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { t: { value: null }, uPass: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; uniform highp sampler2D t; uniform float uPass; void main(){ float s = 0.; if (uPass < .5) { ${acrossBody} } else { ${alongBody} } gl_FragColor = vec4(s, 0., 0., 1.); }`,
    });
    this.scene = new THREE.Scene(); this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat)); this.scene.children[0].frustumCulled = false; this.cam = new THREE.Camera();
  }
  take(r, depth) {
    const old = r.getRenderTarget(), clear = r.autoClear, pass = (id, from, to) => { this.mat.uniforms.uPass.value = id; this.mat.uniforms.t.value = from; r.setRenderTarget(to); r.render(this.scene, this.cam); }; r.autoClear = false;
    try { pass(0, depth, this.a); pass(1, this.a.texture, this.b); } finally { r.autoClear = clear; r.setRenderTarget(old); }
  }
}

export class Atmosphere {
  constructor({ renderer, scene, sky, pipeline, wind }) {
    Object.assign(this, { r: renderer, scene, sky, pipeline, wind }); this.pm = new THREE.PMREMGenerator(renderer);
    const s = this.sun = new THREE.DirectionalLight(0xffffff, 1); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); const c = s.shadow.camera; this.span = 15.5; c.left = c.bottom = -this.span; c.right = c.top = this.span; c.near = 1; c.far = 74; s.shadow.bias = -.00012; s.shadow.normalBias = .003; s.target.position.copy(this.wideAt = V(-.2, -.6, -5.4)); s.shadow.map = depthMap(2048); c.updateProjectionMatrix(); G.tSunWide.value = s.shadow.map.depthTexture; scene.add(s, s.target); G.uShadowMeters.value.set(c.far - c.near, this.span * 2); this.nearShadow();
    this.cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }); this.probe = new THREE.CubeCamera(.06, 900, this.cube); this.probe.position.set(SAMOVAR.x - .1, TABLE.y + .34, SAMOVAR.z + .05);
    this.skyCube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }); this.skyEye = new THREE.CubeCamera(.1, 100, this.skyCube); this.turn = this.skyFace = this.probeFace = 0; this.busy = false;
    this.probeMats = new Set(); this.hideInProbe = []; this.state = null; this.mood = null; this.tween = null; this.fades = { petals: null, wind: null }; this.trim = { fade: 0, mist: 0, warmth: 0 }; this.adapt = 0; this.rooms = null;
  }
  prepare(key) { const m = MOODS[key]; return this.sky.clouds(key, sunVector(m.sky.az, Math.max(2, m.sky.el)), m.clouds.shape, m.clouds.seed); }
  /**
   * Дом, веранда и стол — своя подробная карта; кроны перед ними — своя, размытая в маску.
   * Карты стоят дорого, поэтому рисуются только при переменах: солнце пошло, зритель сменил комнату, предмет сдвинули. Ветер их не трогает:
   * деревья лежат в картах в покое, каждая точка кроны ищет свою тень там, где была бы без ветра, а зайчики на досках качает uSwing.
   * Оттого в саду нет кадров тяжелее соседних — нет и рывков. Когда солнце идёт, в одном кадре — не больше одной карты.
   */
  nearShadow() {
    const sm = this.r.shadowMap, wide = this.sun.shadow, far = wide.camera.far - wide.camera.near;
    const twin = (layer, size, [x, y, z, h]) => { const l = new THREE.DirectionalLight(), c = l.shadow.camera, eye = new THREE.Camera(); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.map = depthMap(size); c.near = wide.camera.near; c.far = wide.camera.far; eye.layers.set(layer); const t = { l, eye, h, base: V(), old: true, tex: l.shadow.map.depthTexture, aim: ([x, y, z, h]) => { t.h = h; t.old = true; c.left = c.bottom = -h; c.right = c.top = h; c.updateProjectionMatrix(); t.base.set(x, y, z); } }; t.aim([x, y, z, h]); return t; };
    const wideEye = new THREE.Camera(), lampEye = new THREE.Camera(); wideEye.layers.set(LAYER.wide); lampEye.layers.set(LAYER.solid); lampEye.layers.enable(LAYER.crowns); const solid = twin(LAYER.solid, 2048, AREAS.veranda), crowns = twin(LAYER.crowns, 1024, AREAS.veranda), study = twin(LAYER.study, 2048, STUDY), low = twin(LAYER.solid, 2048, DINING), render = sm.render.bind(sm); let wideOld = true;
    this.crowns = new CrownMask(); this.near = { solid, crowns, study, low }; ROOM.uStudyMeters.value.set(far, STUDY[3] * 2); ROOM.uLowMeters.value.set(far, DINING[3] * 2); G.tSunNear.value = solid.tex; ROOM.tStudy.value = study.tex; ROOM.tLow.value = low.tex;
    const draw = (t, scene, dir) => { const { l, eye } = t; settle(l.target.position, t.base, dir, 2 * t.h / l.shadow.mapSize.x); l.position.copy(l.target.position).addScaledVector(dir, 38); l.updateMatrixWorld(); l.target.updateMatrixWorld(); sm.needsUpdate = true; render([l], scene, eye); t.old = false; };
    // Задачи постоянные: по одной на карту. Каждая сама знает, устарела ли она и нужна ли сейчас. У каждой карты своя матрица,
    // поэтому устаревшая на пару кадров остаётся верной себе, и за кадр хватает одной.
    let scene = null; const rooms = () => this.rooms, tasks = [
      [() => solid.old, () => { draw(solid, scene, this.sunDir); G.uSunNearM.value.copy(solid.l.shadow.matrix); G.uSunNear.value.set(this.span / solid.h, 1 / solid.l.shadow.mapSize.x); }],
      [() => crowns.old && (!this.flying || rooms()?.frontVisible), () => { draw(crowns, scene, this.sunDir); this.crowns.take(this.r, crowns.tex); G.uCrownM.value.copy(crowns.l.shadow.matrix); }],
      [() => wideOld, () => { sm.needsUpdate = true; render(this.sunOnly ??= [this.sun], scene, wideEye); G.uSunWideM.value.copy(this.sun.shadow.matrix); wideOld = false; }],
      [() => study.old && (this._stepShadow || this.area === 'study'), () => { draw(study, scene, ROOM.uAltDir.value); ROOM.uStudyM.value.copy(study.l.shadow.matrix); }],
      [() => low.old && (this._stepShadow || rooms()?.shown.dining), () => { draw(low, scene, ROOM.uLowDir.value); ROOM.uLowM.value.copy(low.l.shadow.matrix); ROOM.uLowOn.value = 1; }],
    ]; let turn = 0;
    const maps = (lights, of, camera) => {
      if (!(sm.enabled && (sm.autoUpdate || sm.needsUpdate) && lights.includes(this.sun))) return render(lights, of, camera);
      for (const l of lights) if (l !== this.sun && l.shadow.needsUpdate) render([l], of, lampEye);   // лампа: один раз, со всем, что вокруг неё, а не только с тем, что сейчас в кадре
      if (this.moved) { wideOld = solid.old = crowns.old = study.old = low.old = true; this.moved = false; } if (this.stirred) { solid.old = low.old = true; this.lamps[0].shadow.needsUpdate = true; this.stirred = false; }
      if (this.busy) return; scene = of;   // этот кадр занят отражениями
      if (this._stepShadow) {
        for (const [due, run] of tasks) { if (due()) { run(); break; } }
      } else if (!this.warm) { this.warm = true; for (const [due, run] of tasks) if (due()) run(); }
      else for (let i = 0; i < tasks.length; i++) { const [due, run] = tasks[turn = (turn + 1) % tasks.length]; if (due()) { run(); break; } }
      if (this.area !== 'study') ROOM.uStudyOn.value = 0; else if (!study.old) ROOM.uStudyOn.value = 1;
    };
    this._shadowWarm = async (of, yieldFn) => {
      // Прогрев карт теней идёт строго внутри штатного renderer.render() на крошечный 2×2 таргет (чтобы Three.js установил currentRenderState!)
      const warmRT = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
      const warmCam = new THREE.PerspectiveCamera(45, 1, .1, 2);
      warmCam.layers.set(31); // пустой слой — геометрия не рисуется, срабатывает только один шаг sm.render()
      const oldRT = this.r.getRenderTarget(), oldClear = this.r.autoClear;
      if (this.moved) { wideOld = solid.old = crowns.old = study.old = low.old = true; this.moved = false; }
      this.sun.layers.enable(31);
      for (const l of this.lamps ?? []) l.layers.enable(31);
      this._stepShadow = true;
      try {
        for (let guard = 0; guard < tasks.length + 1 && tasks.some(([due]) => due()); guard++) {
          this.r.autoClear = false;
          this.r.setRenderTarget(warmRT);
          this.r.render(of, warmCam);
          this.r.setRenderTarget(oldRT);
          this.r.autoClear = oldClear;
          await yieldFn();
        }
        this.warm = true;
      } finally {
        this._stepShadow = false;
        this.sun.layers.disable(31);
        for (const l of this.lamps ?? []) l.layers.disable(31);
        this.r.setRenderTarget(oldRT);
        this.r.autoClear = oldClear;
        warmRT.dispose();
      }
    };
    sm.render = (lights, of, camera) => {
      maps(lights, of, camera);
      if (of !== this.scene) return;
      // Пропускаем погашенные лампы в конце массива, сохраняя порядок и индекс карты первой лампы.
      let count = this.lamps.length;
      while (count && this.lamps[count - 1].intensity === 0) count--;
      G.uLampCount.value = count;
      frame.send(this.r, camera, this.sun, this.lamps);
    };
  }
  /** Цвет осыпался или распустился: у крон другая тень. */
  bloomed() { this.moved = true; }
  /** Предмет сдвинули: карта дома больше не верна. */
  stir() { this.stirred = true; }
  /** Подробная карта теней идёт за зрителем: веранда или комната дома. */
  setArea(name, flying = false) {
    this.flying = flying;
    const id = AREAS[name] ? name : 'veranda';
    if (this.area === id) return;
    this.area = id;
    this.near.solid.aim(AREAS[id]);
    this.near.crowns.aim(AREAS[id]);
  }
  /** Глаз привыкает к полумраку комнаты и отвыкает, когда смотрит наружу. */
  adaptTo(camera, inside, dt) { const e = camera.matrixWorld.elements, out = smooth(.0, .8, e[10]), z = camera.position.z, goal = inside ? 1 - .92 * out * smooth(6.4, 3.3, z) : 0; this.adapt = dt ? damp(this.adapt, goal, 1.7, dt) : goal; this.expose(); }
  expose() { const k = this.state.look; this.pipeline.look.exposure = k.exposure * (1 + (k.indoor - 1) * this.adapt); const c = this.state.amb.tint, w = .62 * this.adapt, u = 1 - w, s = k.shadow; G.uAmbTint.value.setRGB(c[0] * u + w, c[1] * u + w, c[2] * u + w); this.pipeline.look.shadowTint.setRGB(s[0] * u + .985 * w, s[1] * u + .980 * w, s[2] * u + 1.015 * w); }   // и к цвету света тоже: тень за окном не синеет
  /** Перейти к настроению. seconds = 0 — сразу. */
  go(key, seconds = 7) {
    const m = MOODS[key]; if (!m) throw new Error(`Нет настроения «${key}»`); const u = this.sky.u, tex = this.prepare(key);
    if (!this.state || seconds <= 0) { const same = this.mood === key && !!this.envRT; u.tCA.value = u.tCB.value = tex; u.uCloudMix.value = 0; this.state = structuredClone(m); this.mood = key; this.tween = null; this.rooms?.go(key, true); this.apply(); if (!same) this.bakeEnv(); this.wantProbe = true; return Promise.resolve(); }
    if (u.uCloudMix.value > .5) u.tCA.value = u.tCB.value; u.tCB.value = tex; u.uCloudMix.value = 0; this.tween?.done(); this.mood = key; this.rooms?.go(key, false);
    return new Promise(done => { this.tween = { from: structuredClone(this.state), to: m, t: 0, T: seconds, done }; });
  }
  apply() {
    const s = this.state, u = this.sky.u, sun = this.sun, d = sunVector(s.sun.az, s.sun.el), warm = this.trim.warmth;
    if (!this.sunDir?.equals(d)) this.moved = true; this.sunDir = d;   // тени перерисовываются, только когда солнце правда сдвинулось
    settle(sun.target.position, this.wideAt, d, 2 * this.span / sun.shadow.mapSize.x); sun.position.copy(sun.target.position).addScaledVector(d, 38); sun.color.setRGB(...s.sun.color); sun.intensity = s.sun.power; G.uSunDir.value.copy(d); ROOM.uAltDir.value.set(...altOf([d.x, d.y, d.z])).normalize(); ROOM.uLowDir.value.set(...lowOf([d.x, d.y, d.z])); G.uSunCol.value.setRGB(...s.sun.color).multiplyScalar(s.sun.power);
    const set = (k, c) => u[k].value.setRGB(...c); set('uZen', s.sky.zen); set('uMid', s.sky.mid); set('uHor', s.sky.hor); set('uMie', s.sky.mie); set('uCloudLit', s.sky.cloudLit); set('uCloudAmb', s.sky.cloudAmb); set('uGroundCol', s.sky.ground); u.uSkyDir.value.copy(sunVector(s.sky.az, s.sky.el)); u.uSkyK.value.set(s.sky.falloff, s.sky.disc, s.clouds.amount, 0); u.uStars.value = s.sky.stars;
    const f = s.fog; G.uFogCol.value.setRGB(...f.color); G.uFogSun.value.setRGB(...f.sun); G.uFog.value.set(f.density * (1 + 1.4 * Math.max(0, this.trim.mist - s.mist)), f.fall, f.max, f.focus); G.uDewSky.value.setRGB(...s.amb.sky);
    const a = s.amb; G.uAmbSky.value.setRGB(...a.sky); G.uAmbGnd.value.setRGB(...a.gnd); G.uShadeAmb.value.set(...a.shade); G.uBounce.value.setRGB(...a.bounce); if (s.cherry?.light) G.uCherryLight.value.set(...s.cherry.light); this.scene.environmentIntensity = a.env;
    const L = this.pipeline.look, k = s.look; this.expose(); ROOM.uSunIn.value.set(...k.sunIn); L.mist = this.trim.mist; L.mistCol.setRGB(...s.mistCol.color); L.mistSun.setRGB(...s.mistCol.sun); L.dust = s.dust; L.bloom = k.bloom; L.roll = k.roll; L.sat = k.sat * (1 - .25 * this.trim.fade); L.contrast = k.contrast; L.vignette = k.vignette; L.lightTint.setRGB(k.light[0] * (1 + .05 * warm), k.light[1], k.light[2] * (1 - .07 * warm)); L.rays = s.rays.power; L.raysCol.setRGB(...s.rays.color).multiplyScalar(s.sun.power); L.fade = this.trim.fade;
  }
  /** Туман ведёт свой канал: меняется только дымка, тени трогать незачем. */
  hush() { const s = this.state, f = s.fog; this.pipeline.look.mist = this.trim.mist; G.uFog.value.x = f.density * (1 + 1.4 * Math.max(0, this.trim.mist - s.mist)); }
  /**
   * Небо и отражения запекаются всегда в одни и те же буферы, поэтому материалам не приходится собираться заново.
   * Пока час меняется, снимок идёт по одной грани за кадр: сад светлеет без запинок. at = -1 — весь сразу.
   */
  bakeEnv(at = -1) { if (at < 0) this.skyEye.update(this.r, this.sky.env); else if (at < 6) return shot(this.r, this.skyEye, this.sky.env, at); this.envRT = this.pm.fromCubemap(this.skyCube.texture, this.envRT ?? null); this.scene.environment = this.envRT.texture; if (!this.probeRT) this.probeRT = this.pm.fromCubemap(this.skyCube.texture, null); }
  /** Пошаговый прогрев теневых карт (по одной карте на кадр под завесой). */
  async warmShadowsAsync(scene, yieldFn) { if (this._shadowWarm) await this._shadowWarm(scene, yieldFn); }
  /** Отражения вокруг стола: сад, столбы, скатерть, стена — то, что видит латунь. */
  bakeProbe(at = -1) {
    if (at > 5) { this.probeRT = this.pm.fromCubemap(this.cube.texture, this.probeRT); return; }
    // прячутся предметы, но не огни внутри них: иначе каждому материалу понадобилась бы вторая программа под другое число ламп
    const hide = this.hidden ??= this.hideInProbe.flatMap(o => { const l = []; let light = false; o.traverse(m => { light ||= m.isLight; if (m.isMesh || m.isPoints) l.push(m); }); return light ? l : o; }), vis = hide.map(o => o.visible), out = this.rooms?.outdoors; hide.forEach(o => o.visible = false); if (out === false) this.rooms.setOutdoors(true);   // латунь видит сад, даже если зритель в комнате
    if (at >= 0) this.stand?.see(this.probe.children[at]);
    else this.stand?.all();
    const auto = this.r.shadowMap.autoUpdate; const first = !this.warm; if (!first) this.r.shadowMap.autoUpdate = false; const disc = this.sky.u.uSkyK.value.y; this.sky.u.uSkyK.value.y = 0; try {
    if (at >= 0) shot(this.r, this.probe, this.scene, at); else { this.probe.update(this.r, this.scene); this.probeRT = this.pm.fromCubemap(this.cube.texture, this.probeRT ?? null); for (const m of this.probeMats) m.envMap = this.probeRT.texture; }
    } finally { if (out === false) this.rooms.setOutdoors(false); this.sky.u.uSkyK.value.y = disc; this.r.shadowMap.autoUpdate = auto; hide.forEach((o, i) => o.visible = vis[i]); if (first) this.moved = this.stirred = true; }   // первые карты теней легли, пока посуда была спрятана: перерисовать
  }
  /** Плавное запекание отражений стола по одной грани на кадр — без 2-секундной заморозки заставки. */
  async bakeProbeAsync(yieldFn) {
    this.wantProbe = false;
    for (let i = 0; i < 6; i++) { this.bakeProbe(i); await yieldFn(); }
    this.probeRT = this.pm.fromCubemap(this.cube.texture, this.probeRT ?? null);
    for (const m of this.probeMats) m.envMap = this.probeRT.texture;
    await yieldFn();
  }
  /** Качание зайчиков: насколько ветви у веранды увели свою тень. Маска крон стоит на месте, сдвигается взгляд в неё. */
  swing(dt) {
    const d = this.sunDir, [wx, wz] = this.wind.dir, s = this.wind.sway(0, -5) * .095, n = Math.hypot(d.z, d.x) || 1, x = _x.set(d.z / n, 0, -d.x / n), y = _y.crossVectors(d, x), k = -s / (2 * this.near.solid.h), w = this.wind.level;
    this.beatOf = (this.beatOf ?? 0) + dt * (.5 + 1.5 * w); G.uSwing.value.set((wx * x.x + wz * x.z) * k, (wx * y.x + wz * y.z - .3 * s * y.y) * k, this.beatOf);
  }
  useProbe(root) { root.traverse(o => { const m = o.material; if (m?.isMeshStandardMaterial) { this.probeMats.add(m); if (this.probeRT) m.envMap = this.probeRT.texture; } }); }
  update(dt) {
    this.swing(dt);
    this.sky.u.uDrift.value += dt * (.00006 + .00022 * this.wind.level); const w = this.tween;
    if (w) { w.t = Math.min(1, w.t + dt / w.T); const e = w.e = easeSine(w.t); this.state = mixDeep(w.from, w.to, e); this.sky.u.uCloudMix.value = e; this.apply(); this.fresh = 2; if (w.t >= 1) { this.tween = null; w.done(); } }
    this.busy = false; if (this.wantProbe) { this.wantProbe = false; this.bakeProbe(); return; }
    if (!this.fresh) return;   // после перемены света — ещё два полных круга, чтобы отражения догнали сад
    if (++this.turn % 4) { this.bakeEnv(this.skyFace); this.skyFace = (this.skyFace + 1) % 7; } else { this.busy = true; this.bakeProbe(this.probeFace); this.probeFace = (this.probeFace + 1) % 7; if (!this.probeFace && !this.tween) this.fresh--; }
  }
}
