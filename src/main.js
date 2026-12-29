// Сборка усадьбы и главный цикл. Здесь только порядок и связи; каждая вещь описана в своём модуле.
import * as THREE from 'three';
import { breathe, paintFrame, V, clamp, damp, smooth } from './core/util.js';
import { i18n } from './core/i18n.js';
import { Quality } from './core/quality.js';
import { G } from './render/shading.js';
import { Pipeline } from './render/pipeline.js';
import { setAniso } from './world/textures.js';
import { preloadAssets } from './world/assets.js';
import { Sky } from './world/sky.js';
import { buildGround, buildGrass, buildFallen } from './world/ground.js';
import { plan, buildOrchard, buildBench, buildMeadowBlanket, BLANKET_AT, HEROES } from './world/orchard.js';
import { buildHouse, supportY } from './world/house.js';
import { buildTable } from './world/table.js';
import { Samovar, TAP } from './world/samovar.js';
import { buildChairs, buildCurtain, buildFarewell, Lamp } from './world/furniture.js';
import { buildPetals, buildPetalShower, buildMotes } from './world/particles.js';
import { M } from './world/materials.js';
import { HOUSE, TABLE } from './world/layout.js';
import { Atmosphere, LAYER, castAs } from './atmosphere/atmosphere.js';
import { MOODS, DEFAULT_MOOD } from './atmosphere/moods.js';
import { Wind } from './atmosphere/wind.js';
import { ZoneRegistry } from './zones/registry.js';
import { ZONES, DEFAULT_ZONE } from './zones/zones.js';
import { CameraRig, setTreeObstacles } from './zones/camera-rig.js';
import { Soundscape } from './audio/soundscape.js';
import { SceneDirector } from './narrative/SceneDirector.js';
import { Interface } from './ui/interface.js';
import { veil } from './ui/veil.js';
import { U as ROOM } from './rooms/light.js';
import { Rooms } from './rooms/index.js';
import { STOVE_AT, FIREWOOD_AT, KITCHEN_LAMP_AT, kitchenGlow } from './rooms/dining.js';
import { R } from './rooms/materials.js';
import { CLOCK_AT } from './rooms/study.js';
import { HORSE_AT, HORSE_RY, TOP_AT, YULA_AT } from './rooms/nursery.js';
import { room, opening, index as roomIndex } from './rooms/plan.js';
import { releaseGeometry, releaseTextures } from './core/release.js';
import { fuse, sides } from './core/fuse.js';
import { frame } from './render/frame.js';

const ranks = new WeakMap(), rank = m => { let k = ranks.get(m); if (k === undefined) { k = ranker(m); if (k) ranks.set(m, k); } return k; }; let ranker = () => 0;
const query = new URLSearchParams(location.search);
const step = async (k, text) => { veil.progress(k, text); await paintFrame(); };

// Все комнаты пользуются теми же источниками света и окружением, что и основной кадр.
// Драйвер компилирует уже собранные группы, пока мы строим следующие.
function prepareGPU(renderer, scene, camera) {
  const scheduled = new Set();
  let compiling = Promise.resolve(), uploading = false;
  let completed = 0, total = 0, textures = 0;
  const progress = () => veil.progress(.81 + .08 * completed / Math.max(1, total) + .03 * textures);

  function pacedCompile(roots) {
    const list = [];
    for (const root of roots) {
      sides(root); // отдельные материалы для лицевой стороны и изнанки нужны уже при компиляции
      root.traverse(o => {
        if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || o.userData.shade) return;
        const materials = Array.isArray(o.material) ? o.material : [o.material];
        if (!materials.some(m => !scheduled.has(m))) return;
        for (const m of materials) scheduled.add(m);
        list.push(o);
      });
    }
    total += list.length;
    compiling = compiling.then(async () => {
      const batch = new THREE.Group();
      for (let i = 0; i < list.length;) {
        // Во время загрузки текстур оставляем место в очереди GPU для кадра заставки.
        // compileAsync обходит всю сцену за источниками света. Делаем это один раз
        // на порцию. Временный список для обхода сохраняет исходных родителей сеток.
        batch.children = list.slice(i, i + (uploading ? 8 : 24));
        await renderer.compileAsync(batch, camera, scene);
        i += batch.children.length;
        completed += batch.children.length;
        if (uploading) progress();
        await breathe();
      }
    });
  }

  async function finish() {
    uploading = true;
    const upload = releaseTextures(renderer, scene, [G, ROOM], f => { textures = f; progress(); });
    await Promise.all([compiling, upload]);
    // В r170 первый запрос uniform-ов синхронный даже после compileAsync.
    let start = performance.now();
    for (const program of renderer.info.programs) {
      program.getUniforms();
      if (performance.now() - start < 12) continue;
      await paintFrame();
      start = performance.now();
    }
  }
  return { pacedCompile, finish };
}

async function open() {
  const audio = new Soundscape();
  // Ловим первый жест ещё во время лоадера, чтобы при открытии веранды звук сразу заиграл без задержки.
  const unlockEarly = () => {
    if (query.get('ui') === '0') return;
    audio.start();
    if (audio.ctx?.state === 'running') removeEarlyUnlock();
  };
  const removeEarlyUnlock = () => {
    for (const ev of ['pointerdown', 'keydown', 'touchstart', 'click']) removeEventListener(ev, unlockEarly, true);
  };
  if (query.get('ui') !== '0') {
    for (const ev of ['pointerdown', 'keydown', 'touchstart', 'click']) addEventListener(ev, unlockEarly, { capture: true, passive: true });
  }
  const canvas = document.getElementById('scene'), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // холст непрозрачен: что бы ни случилось, бумага страницы сквозь него не просветит
  const context = canvas.getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance' }); if (!context) throw new Error('Нужен WebGL 2');
  const renderer = new THREE.WebGLRenderer({ canvas, context }); frame.attach(renderer); ranker = m => renderer.properties.get(m).currentProgram?.id ?? 0; { const gl = context; gl.hint(gl.FRAGMENT_SHADER_DERIVATIVE_HINT, gl.NICEST); }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setPixelRatio(1); renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || rank(a.material) - rank(b.material) || a.material.id - b.material.id || a.z - b.z || a.id - b.id); // подряд идут вещи с одной программой, внутри — ближние первыми
  setAniso(renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xffffff, .01); const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, .06, 1600), pipeline = new Pipeline(renderer), wind = new Wind();
  const sky = new Sky(renderer), quality = new Quality({ pipeline, fixed: query.get('q') }), atmosphere = new Atmosphere({ renderer, scene, sky, pipeline, wind }); scene.add(sky.mesh);

  const pick = (k, has, d) => has(query.get(k)) ? query.get(k) : d, mood = pick('mood', k => MOODS[k], DEFAULT_MOOD), registry = new ZoneRegistry(ZONES), zone = pick('zone', k => registry.get(k), DEFAULT_ZONE);
  const { pacedCompile, finish } = prepareGPU(renderer, scene, camera);
  await step(.04, 'собираем травы и цвет');
  const assets = preloadAssets(p => veil.progress(p));
  atmosphere.go(mood, 0);
  await assets;
  await step(.16, 'накрываем на стол'); const table = await buildTable(breathe), samovar = new Samovar(), lamp = new Lamp(), chairs = buildChairs(); await paintFrame();
  const [sx, sy, sz, sr] = table.samovarAt; samovar.group.position.set(sx, sy, sz); samovar.group.rotation.y = sr; table.root.add(samovar.group); lamp.group.position.set(...table.lampAt); table.root.add(lamp.group); scene.add(table.root, chairs); atmosphere.lamps = [lamp.light, samovar.ember, lamp.down];
  // Привязываем envMap стола заранее — материалы скомпилируются ровно один раз, без повторного стопа на 93%
  atmosphere.useProbe(table.root); atmosphere.useProbe(chairs);
  fuse(table.detail, { eye: V(TABLE.x + .3, TABLE.y + .7, TABLE.z + 1.8) }); await paintFrame();
  fuse(table.root, { live: [samovar.key, samovar.door, samovar.stream, samovar.teapot, samovar.brewStream, lamp.group, table.detail], keep: ['скатерть', 'кружево', 'столешница и ножки'], eye: V(TABLE.x + .3, TABLE.y + .7, TABLE.z + 1.8) }); fuse(chairs);
  pacedCompile([sky.mesh, table.root, chairs]);
  const small = []; let flew = false; table.root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.userData.shade) return; o.geometry.computeBoundingSphere(); const r = o.geometry.boundingSphere.radius * o.getWorldScale(V()).x; if (r < .13) small.push([o, r]); });
  await step(.31, 'открываем ставни'); const house = buildHouse(); await paintFrame();
  fuse(house, { live: house.children.filter(o => /створка/.test(o.name)), keep: ['тёс', 'тёс мезонина', 'кровля', 'резьба мезонина', 'пропильная резьба', 'наличники', 'балясины'] }); await paintFrame();
  const curtain = buildCurtain(), farewell = buildFarewell(); atmosphere.useProbe(curtain); scene.add(house, curtain, farewell);
  pacedCompile([house, curtain, farewell]);
  await step(.42, 'отпираем комнаты'); const rooms = await new Rooms().build(breathe); scene.add(rooms.root, rooms.annex); atmosphere.rooms = rooms;
  await step(.48, 'зажигаем свет в доме');
  // Кухонный фитиль горит и днём. У кухни уже есть свободный слот прямого света.
  const kitchen = roomIndex('kitchen'), kitchenLamp = kitchenGlow(R);
  rooms.groups.kitchen.add(kitchenLamp);
  ROOM.uLampP.value[kitchen].set(...KITCHEN_LAMP_AT, kitchenLamp.userData.lit.value);
  ROOM.uLampC.value[kitchen].set(3.6, 2.02, .81, 1);
  ROOM.uLampO.value[kitchen].set(3.04, 10.62, .65, .36);
  ROOM.uLampY.value[kitchen] = .80;
  pacedCompile([rooms.annex, ...Object.values(rooms.groups)]);
  await step(.55, 'сажаем сад'); const layout = plan(), orchard = await buildOrchard(layout, breathe, renderer, p => veil.progress(.55 + (p - .54) * .72)); scene.add(orchard); setTreeObstacles(orchard.userData.obstacles ?? []);
  pacedCompile([orchard]);
  await step(.78, 'стелим траву'); const trees = [...layout.heroes, ...layout.near, ...layout.mid]; scene.add(buildGround(trees)); await paintFrame();
  const grass = buildGrass(); await paintFrame();
  const fallen = buildFallen([...layout.heroes, ...layout.near], supportY), bench = buildBench(M.grey), blanket = buildMeadowBlanket(); scene.add(grass, fallen, bench, blanket); await paintFrame();
  const stand = atmosphere.stand = rooms.stand = orchard.userData.stand, petals = buildPetals(), shower = buildPetalShower(), motes = buildMotes(); scene.add(petals, shower, motes);
  pacedCompile([grass, fallen, bench, blanket, petals, shower, motes, scene.getObjectByName('земля')]);
  for (const o of table.root.children) if (!['скатерть', 'кружево', 'столешница и ножки'].includes(o.name) && o !== lamp.group) atmosphere.hideInProbe.push(o); atmosphere.hideInProbe.push(grass, petals, shower, motes, rooms.root);

  castAs(orchard, LAYER.crowns); castAs(orchard, LAYER.wide); castAs(bench, LAYER.wide); castAs(blanket, LAYER.wide); house.traverse(o => { if (o.isMesh && o.castShadow && !/резьба|наличник/.test(o.name)) o.layers.enable(LAYER.wide); }); for (const o of [house, table.root, chairs, bench, blanket, scene.getObjectByName('занавеска'), scene.getObjectByName('у порога')]) if (o) castAs(o, LAYER.solid);
  // комнаты: в подробную карту — всё, в общую — только стены (им хватает); кабинету нужна своя, из бокового окна
  castAs(rooms.root, LAYER.solid); castAs(rooms.annex, LAYER.solid); castAs(rooms.annex, LAYER.wide); rooms.root.traverse(o => { if (o.isMesh && o.castShadow && /damask|floral|stripes|plaster|чердак/.test(o.name)) o.layers.enable(LAYER.wide); }); castAs(rooms.groups.study, LAYER.study); house.traverse(o => { if (o.isMesh && /^(тёс|кровля)$/.test(o.name)) o.layers.enable(LAYER.study); }); castAs(rooms.annex, LAYER.study); for (const o of [rooms.attic, rooms.log]) { o.layers.enable(LAYER.wide); o.layers.enable(LAYER.study); o.layers.disable(0); } // чердак и сруб не видны, но не пускают солнце в комнаты через фронтоны и щели тёса
  rooms.outside = scene.children.filter(o => o !== rooms.root && !o.isLight && o !== sky.mesh && o.parent === scene);
  rooms.front = [table.root, chairs, curtain, farewell, bench, blanket, fallen, grass, shower];
  rooms.prepareMirror(scene, sky.mesh, [grass, fallen, petals, shower, motes, bench, blanket]);

  // ── Сцена как целое ──
  const rig = new CameraRig(camera, canvas, { reduced }), cups = table.cups, touch = { petals: .5, petalsGoal: .5, petalBurst: 0, motes: 1, motesGoal: 1 };
  const stage = { renderer, scene, camera, pipeline, wind, atmosphere, registry, rig, rooms, samovar, lamp, cups, audio, quality, book: table.book, ui: null, mix: { birds: 1, crickets: 0, thunder: 0 }, hint: { tap: 0, door: 0, lamp: 0 } }, director = new SceneDirector(stage); stage.windTouched = query.has('wind');
  stage.applyMoodSide = (id, sec) => { const m = MOODS[id]; stage.mix = m; if (!stage.windTouched) director.setWind(m.wind); touch.petalsGoal = m.petals; touch.motesGoal = m.motes; lamp.set(m.lamp); rooms.moodLamps(m.lamp, !sec); for (const k of ['mist', 'dew']) director.transform(k, m[k], { seconds: sec }); if (!sec) { touch.petals = m.petals; touch.motes = m.motes; lamp.level = m.lamp; wind.level = wind.target; } };
  stage.touchTeapot = () => {
    if (samovar.isBrewing) return director.samovar.brew(false);
    if (cups.pour.level > .92) { ui.hint(i18n.t.items.cupFullDrink); stage.hintUntil = performance.now() + 2400; return; }
    if (samovar.tapOpen) director.samovar.tap(false);
    director.samovar.brew(true);
  };
  stage.touchTap = () => {
    if (samovar.tapOpen) return director.samovar.tap(false);
    if (cups.pour.level > .9) { cups.pour.drink = true; audio.china(); director.emit('samovar', { act: 'drink' }); return; }
    if (samovar.water <= .02) {
      director.samovar.refill();
      ui.hint(i18n.t.items.refill); stage.hintUntil = performance.now() + 2800;
      return;
    }
    if (samovar.isBrewing) director.samovar.brew(false);
    audio.metal(.05);
    director.samovar.tap(true);
    if (samovar.temp < 82) { ui.hint(i18n.t.items.waterCold); stage.hintUntil = performance.now() + 2800; }
    else if (cups.pour.teaAmt < .04) { ui.hint(ui.touch.coarse.matches ? i18n.t.touch.brewHint : i18n.t.items.pureBoilHint); stage.hintUntil = performance.now() + 3000; }
  };
  director.channel('bloom', { value: 1, apply: v => { if (G.uBloomAmt.value !== v) atmosphere.bloomed(); G.uBloomAmt.value = v; } }).channel('petals', { value: 1, max: 3, apply: v => touch.petalsK = v }).channel('fade', { apply: v => { atmosphere.trim.fade = v; atmosphere.apply(); } }).channel('mist', { apply: v => { atmosphere.trim.mist = v; if (atmosphere.state) atmosphere.hush(); } }).channel('dew', { apply: v => G.uDew.value = v }).channel('warmth', { apply: v => { atmosphere.trim.warmth = v; atmosphere.apply(); } }).channel('silence', { apply: v => { audio.volume = .42 * (1 - v); if (audio.on) audio.enabled = true; } });

  // ── Предметы (все подписи живые через i18n!) ──
  const w = (x, y, z) => { const p = V(x, y, z).applyAxisAngle(V(0, 1, 0), sr).add(V(sx + TABLE.x, sy + TABLE.y, sz + TABLE.z)); return [p.x, p.y, p.z]; }, L = table.lampAt, tp = (x, y, z) => [x + TABLE.x, y + TABLE.y, z + TABLE.z];
  const cupCanDrink = () => cups.pour.level > .9 || (cups.pour.waterAmt > .14 && cups.pour.level > .28);
  registry.item({ id: 'teapot', at: w(0, .505, 0), size: [.095], reach: 3.8, label: () => { const t = i18n.t.items; return samovar.isBrewing ? t.putTeapot : cups.pour.teaAmt < .04 ? t.pourTeaCup : t.moreTea; }, act: stage.touchTeapot })
    .item({ id: 'tap', at: w(0, TAP.y + .02, .165), size: [.048], reach: 3.6, label: () => { const t = i18n.t.items, hot = samovar.temp >= 82; return samovar.tapOpen ? t.closeTap : cups.pour.level > .9 ? t.cupFullDrink : samovar.water <= .02 ? t.refill : cups.pour.teaAmt < .04 ? t.pourHot(hot) : t.topUpHot(hot); }, act: stage.touchTap, hover: v => stage.hint.tap = v ? 1 : 0 })
    .item({ id: 'cup', at: w(0, .035, TAP.z), size: [.048], reach: 3.2, label: () => { const t = i18n.t.items, hot = samovar.temp >= 82; return samovar.tapOpen ? t.closeTap : samovar.isBrewing ? t.putTeapot : cupCanDrink() ? t.drinkTea : cups.pour.teaAmt < .06 ? t.pourTea : samovar.water <= .02 ? t.refill : t.topUpHot(hot); }, act: () => { if (samovar.tapOpen) director.samovar.tap(false); else if (samovar.isBrewing) director.samovar.brew(false); else if (cupCanDrink()) { cups.pour.drink = true; audio.china(); } else if (cups.pour.teaAmt < .06) stage.touchTeapot(); else stage.touchTap(); } })
    .item({ id: 'fire', at: w(0, .075, .01), size: [.19, .13, .17], ry: sr, reach: 4, label: () => { const t = i18n.t.items; return samovar.draftOpen ? t.closeDraft : samovar.fire > .12 ? t.stoke : t.kindleSamovar; }, act: () => director.samovar.toggleDraft(), hover: v => stage.hint.door = v ? 1 : 0 })
    .item({ id: 'body', at: w(0, .30, 0), size: [.15], reach: 3.4, label: () => { const t = i18n.t.items; return samovar.temp < 45 ? t.waterCold : t.waterTemp(Math.round(samovar.temp)); }, act: () => samovar.fire < .12 ? director.samovar.stoke() : audio.metal(.05) })
    .item({ id: 'lamp', at: tp(L[0], .25, L[2]), size: [.24, .46, .24], reach: 7, label: () => lamp.target > .5 ? i18n.t.items.dimLamp : i18n.t.items.lightLamp, act: () => director.lamp(), hover: v => stage.hint.lamp = v ? 1 : 0 })
    .item({ id: 'book', at: tp(-.60, .02, .245), size: [.27, .06, .20], ry: .16, reach: 2.6, label: () => i18n.t.items.turnPage, act: () => { table.book.flick = 1; audio.page(); director.emit('item', { id: 'book' }); } })
    .item({ id: 'blanket', at: [BLANKET_AT.x, -.62, BLANKET_AT.z], size: [1.55, .28, 1.25], ry: .42, reach: 14, label: () => director.current.zone === 'grass' ? i18n.t.items.standGrass : i18n.t.items.lieGrass, act: () => director.goTo(director.current.zone === 'grass' ? 'orchard' : 'grass') })
    .item({ id: 'bench', at: [.15, -.34, -7.75], size: [1.65, .78, .65], ry: Math.PI - .42, reach: 14, label: () => director.current.zone === 'bench' ? i18n.t.items.standBench : i18n.t.items.sitBench, act: () => director.goTo(director.current.zone === 'bench' ? 'orchard' : 'bench') });

  // Локальное встряхивание конкретной вишни (2 независимых слота: упругий отскок ветви + россыпь лепестков только с этого дерева)
  const shakes = [
    { active: false, t: 0, dx: 1, dz: 0, pKey: 'uShake0P', vKey: 'uShake0V' },
    { active: false, t: 0, dx: 1, dz: 0, pKey: 'uShake1P', vKey: 'uShake1V' },
  ];
  let shakeNext = 0;
  const shakeBough = (at, id) => {
    const slot = shakes.find(s => !s.active) ?? shakes[shakeNext++ % shakes.length];
    const vx = at[0] - camera.position.x, vz = at[2] - camera.position.z, len = Math.hypot(vx, vz) || 1;
    slot.dx = -vz / len; slot.dz = vx / len; slot.t = 0; slot.active = true;
    G[slot.pKey].value.set(at[0], at[1], at[2], 3.4);
    G[slot.vKey].value.set(slot.dx * .04, -.04, slot.dz * .04, 1);
    shower.userData.burst(at, 155, wind, camera.position);
    audio.boughShake(at);
    director.emit('item', { id: 'bough', tree: id });
  };
  for (const [i, h] of HEROES.entries()) {
    const p = layout.heroes[i].p;
    const at = [h.x, p.y + 2.35, h.z];
    registry.item({ id: `bough-${i + 1}`, at, size: [1.45, 1.35, 1.45], reach: 14.5, label: () => i18n.t.items.shakeBough, act: () => shakeBough(at, i + 1) });
  }
  stage.shakeBough = idx => { const h = HEROES[idx] ?? HEROES[0], p = layout.heroes[idx]?.p ?? layout.heroes[0].p; shakeBough([h.x, p.y + 2.35, h.z], idx + 1); };

  // ── Катание на лошадке-качалке от первого лица (↑/↓ качают, ←/→ мягко поворачивают саму лошадку на полозьях!) ──
  const rockHorse = () => { rooms.horse?.kick(.42); audio.wood(true); ui.setHorsePanel(true, !!rig.ride); director.emit('item', { id: 'horse' }); };
  const dismountHorse = (viaFly = false) => {
    if (!rig.ride && !ui.ridingHorse) return;
    rig.dismount();
    ui.setHorsePanel(rooms.area === 'nursery', false);
    if (!viaFly) director.goTo('nursery', { seconds: .85 });
  };
  const mountHorse = () => {
    if (!rooms.horse || rig.ride) return;
    rooms.horse.kick(.34);
    audio.wood(true);
    rig.mount({
      fov: 54,
      step: (dt, fb, lr) => {
        rooms.horse.pump(fb, dt, lr);
        return rooms.horse.riderPose();
      },
      onExit: viaFly => dismountHorse(viaFly),
    });
    ui.setHorsePanel(true, true);
    ui.hint(ui.rideHint);
    stage.hintUntil = performance.now() + 3400;
    director.emit('item', { id: 'horse-ride' });
  };
  stage.rockHorse = rockHorse;
  stage.mountHorse = mountHorse;
  stage.dismountHorse = dismountHorse;
  rooms.onHorseCreak = v => { if (v > .42) audio.wood(true); };

  for (const it of registry.items.values()) it.enabled = () => !rooms.area || looksOut();
  const inRoom = id => () => rooms.area === id;
  rooms.stove.onLogLand = () => audio.stoveThrowLog();
  stage.toggleStove = () => {
    if (rooms.stove.throwing) return rooms.stove.isOpen;
    const open = rooms.stove.toggle();
    audio.stoveFire(open);
    director.emit('item', { id: 'stove', open });
    return open;
  };
  stage.addStoveLog = () => {
    const wasOpen = rooms.stove.isOpen;
    if (!rooms.stove.addLog()) return false;
    if (!wasOpen) audio.stoveFire(true);
    director.emit('item', { id: 'firewood', open: true });
    return true;
  };
  for (const q of Rooms.lampSpots) registry.item({ id: `lamp-${q.id}`, at: q.at, size: q.id === 'nursery' ? [.12] : [.24, .42, .24], reach: 7, enabled: inRoom(q.room), label: () => i18n.t.items.lamps[q.id][rooms.isLit(q.id) ? 1 : 0], act: () => director.lamp(undefined, q.id) });
  registry.item({ id: 'clock', at: [CLOCK_AT[0], 1.1, CLOCK_AT[2]], size: [.5, 2.2, .34], reach: 7, enabled: inRoom('study'), label: () => { const h = rooms.hour % 24, m = Math.floor(h % 1 * 60); return i18n.t.items.clockTime(Math.floor(h), String(m).padStart(2, '0')); }, act: () => audio.strike(((Math.round(rooms.hour) + 11) % 12) + 1) })
    .item({ id: 'stove', at: [STOVE_AT[0] - .36, .62, STOVE_AT[1]], size: [.48, .92, .68], reach: 6.5, enabled: inRoom('dining'), label: () => rooms.stove.isOpen ? i18n.t.items.stoveClose : i18n.t.items.stoveOpen, act: stage.toggleStove })
    .item({ id: 'firewood', at: FIREWOOD_AT, size: [.42, .56, .50], reach: 6.5, enabled: inRoom('dining'), label: () => i18n.t.items.stoveAddLog, act: stage.addStoveLog })
    .item({ id: 'horse', at: [HORSE_AT[0], .52, HORSE_AT[2]], size: [.52, .96, 1.08], ry: HORSE_RY, reach: 6.8, enabled: () => rooms.area === 'nursery' && !rig.ride, label: () => i18n.t.horseCard.hintOutside, act: rockHorse })
    .item({ id: 'top', at: [TOP_AT[0], .06, TOP_AT[2]], size: [.24, .20, .24], reach: 6.5, enabled: () => rooms.area === 'nursery' && !rig.ride, label: () => rooms.top?.spinning ? i18n.t.items.topSpinning : i18n.t.items.topIdle, act: () => { rooms.top?.spin(); audio.spinTop(false, .55); director.emit('item', { id: 'top' }); } })
    .item({ id: 'yula', at: [YULA_AT[0], .09, YULA_AT[2]], size: [.24, .22, .24], reach: 6.5, enabled: () => rooms.area === 'nursery' && !rig.ride, label: () => rooms.yula?.spinning ? i18n.t.items.yulaAgain : i18n.t.items.yulaSpin, act: () => { rooms.yula?.spin(); audio.spinTop(true, .8); director.emit('item', { id: 'yula' }); } });
  rooms.onTopBounce = v => audio.woodKnock(v);
  stage.spinTop = () => { rooms.top?.spin(); audio.spinTop(false, .55); };
  stage.launchTop = (power, dx, dz) => { rooms.top?.launch(power, dx, dz); audio.spinTop(false, power); };
  stage.spinYula = () => { rooms.yula?.spin(); audio.spinTop(true, .8); };
  const toggleBreeze = () => { const on = wind.target < .5; stage.windTouched = true; director.setWind(on ? .72 : .24); };
  for (const [id, rm, opId] of [['win-dining', 'dining', 'dining'], ['win-nursery', 'nursery', 'nursery-1'], ['win-study', 'study', 'study']]) {
    const o = opening(opId), r = room(rm), at = o.axis === 'x' ? [r.x0 + .12, (o.y0 + o.y1) / 2, o.c] : [o.c, (o.y0 + o.y1) / 2, r.z0 + .12];
    registry.item({ id, at, size: o.axis === 'x' ? [.35, 1.4, o.w] : [o.w, 1.4, .35], reach: 7.5, enabled: inRoom(rm), label: () => wind.target < .5 ? i18n.t.items.winOpen : i18n.t.items.winCalm, act: toggleBreeze });
  }

  removeEarlyUnlock();
  let soundOn = false, userMuted = false, soundHintActive = false;
  const clearSoundHint = () => {
    if (!soundHintActive) return;
    soundHintActive = false;
    stage.hintUntil = 0;
    ui.hint('');
  };
  const isSoundRunning = () => soundOn && !!audio.ctx && audio.ctx.state === 'running';
  const syncSoundUI = () => {
    const running = isSoundRunning();
    const pending = soundOn && !userMuted && !running;
    ui.setSound(running, pending);
    if (running || userMuted) clearSoundHint();
  };
  const bindAudioState = () => {
    if (!audio.ctx || audio.ctx._boundState) return;
    audio.ctx._boundState = true;
    audio.ctx.addEventListener('statechange', () => {
      if (audio.ctx.state === 'running' && soundOn) removeAudioUnlock();
      syncSoundUI();
    });
  };
  const setSound = (v, { manual = false } = {}) => {
    if (manual) userMuted = !v;
    soundOn = v;
    audio.enabled = v;
    bindAudioState();
    syncSoundUI();
  };
  const ui = stage.ui = new Interface(document.getElementById('ui'), director, {
    zones: ZONES, onSound: () => setSound(!isSoundRunning(), { manual: true }),
    onRockHorse: rockHorse, onMountHorse: mountHorse, onDismountHorse: () => dismountHorse(false),
    off: query.get('ui') === '0',
  });
  // Разблокируем звук с первого же любого действия пользователя (клик по навигации, погоде, сцене или клавиша),
  // не дожидаясь касания самого canvas; клик по кнопке выключения звука и клавишу M пропускаем.
  const unlockSound = e => {
    if (query.get('ui') === '0' || userMuted) return;
    if (e.type === 'keydown' && (e.code === 'KeyM' || e.ctrlKey || e.metaKey || e.altKey)) return;
    if (e.target && ui.sound.contains(e.target)) return;
    if (!soundOn || audio.ctx?.state !== 'running') setSound(true);
    if (audio.ctx?.state === 'running') removeAudioUnlock();
  };
  const removeAudioUnlock = () => {
    for (const ev of ['pointerdown', 'keydown', 'touchstart', 'click']) removeEventListener(ev, unlockSound, true);
  };
  if (query.get('ui') !== '0' && audio.ctx?.state !== 'running') {
    for (const ev of ['pointerdown', 'keydown', 'touchstart', 'click']) addEventListener(ev, unlockSound, { capture: true, passive: true });
  }
  ui.wind.addEventListener('pointerdown', () => stage.windTouched = true); ui.wind.addEventListener('keydown', () => stage.windTouched = true);
  rig.onChange = () => { director.current.zone = null; ui.mark(ui.zones, null); }; const ndc = new THREE.Vector2(), mouse = { x: 0, y: 0, in: false };
  const hit = (x = mouse.x, y = mouse.y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); return registry.pick(ndc, camera); };
  // Для пальца даём мягкий радиус касания (±14 px), чтобы мелкие предметы ловились без меток на экране.
  const hitTouch = (x, y) => hit(x, y) ?? hit(x + 14, y) ?? hit(x - 14, y) ?? hit(x, y - 14) ?? hit(x, y + 14);
  let topGrab = null, touched = null;
  const label = item => {
    if (item.id === 'horse') return i18n.t.horseCard.title;
    if (item.id === 'top') return i18n.t.items.topAim;
    if (item.id === 'clock') return i18n.t.touch.chime + ' · ' + item.label();
    return item.label();
  };
  const activate = (it, mobile = true) => {
    if (!it || (mobile && (rig.flight || it.enabled?.() === false))) return;
    const text = mobile && label(it);
    const previous = stage.hintUntil;
    it.act();
    if (!/book|clock|stove|firewood|cupboard|blanket|bench|bough|horse|top|yula|win-/.test(it.id)) atmosphere.stir();
    director.emit('touch', { id: it.id });
    if (!mobile || previous === stage.hintUntil) {
      ui.hint(text || it.label());
      stage.hintUntil = performance.now() + 1800;
    }
  };
  const cancelGrab = () => {
    touched = null;
    if (!topGrab) return;
    topGrab = null;
    rig.blockDrag = false;
    rooms.top?.cancelAim();
    ui.hint('');
  };
  addEventListener('blur', cancelGrab);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelGrab(); });
  director.on('zone:leave', cancelGrab);
  // Направление оттяга волчка проецируем на пол детской.
  const topFloorVec = (dx, dy) => {
    const e = camera.matrixWorld.elements;
    let rx = e[0], rz = e[2], rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    let fx = -e[8], fz = -e[10], fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    return [rx * dx + fx * (-dy), rz * dx + fz * (-dy)];
  };
  canvas.addEventListener('pointermove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = e.pointerType === 'mouse';
    if (rig.busy && e.pointerType !== 'mouse') {
      if (touched) ui.hint('');
      touched = null;
    }
    if (topGrab && topGrab.id === e.pointerId) {
      topGrab.x = e.clientX; topGrab.y = e.clientY;
      const hold = (performance.now() - topGrab.t0) / 1000, dx = topGrab.x - topGrab.x0, dy = topGrab.y - topGrab.y0, dist = Math.hypot(dx, dy);
      const power = clamp(.22 + hold * .55 + dist / 165, .22, 1);
      const [wx, wz] = topFloorVec(dx, dy);
      rooms.top?.aim(power, wx, wz);
      ui.hint(i18n.t.items.topPower(power)); stage.hintUntil = performance.now() + 900;
    }
  });
  canvas.addEventListener('pointerleave', () => mouse.in = false);
  canvas.addEventListener('pointerdown', e => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (rig.multi) { cancelGrab(); return; }
    if (rig.flight) return;
    const mobile = e.pointerType !== 'mouse';
    if (mobile) mouse.in = false;
    // При открытой шпульке свайп даже поверх волчка принадлежит камере.
    // Одиночный тап по предмету по-прежнему проверяется на pointerup.
    if (mobile && ui.touch.walking) return;
    const it = mobile ? hitTouch(mouse.x, mouse.y) : rooms.area === 'nursery' && hit();
    if (it?.id === 'top') {
      topGrab = { id: e.pointerId, t0: performance.now(), x0: e.clientX, y0: e.clientY };
      rig.blockDrag = true;
      rooms.top?.aim(.25, 0, 0);
      ui.hint(i18n.t.items.topAim); stage.hintUntil = performance.now() + 2000;
    } else if (mobile && it) {
      touched = it;
      ui.hint(label(it)); stage.hintUntil = performance.now() + 1800;
    }
  });
  canvas.addEventListener('pointercancel', cancelGrab);
  canvas.addEventListener('lostpointercapture', cancelGrab);
  canvas.addEventListener('pointerup', e => {
    if (rig.multi) return;
    if (topGrab && topGrab.id === e.pointerId) {
      const hold = (performance.now() - topGrab.t0) / 1000, dx = e.clientX - topGrab.x0, dy = e.clientY - topGrab.y0, dist = Math.hypot(dx, dy);
      const power = dist <= 8 && e.pointerType !== 'mouse' ? .55 : clamp(.24 + hold * .55 + dist / 165, .24, 1);
      const [wx, wz] = dist > 8 ? topFloorVec(dx, dy) : [Math.cos(hold * 7), Math.sin(hold * 7)];
      const [lx, lz] = dist > 8 ? [-wx, -wz] : [wx, wz];
      topGrab = null; rig.blockDrag = false;
      rooms.top?.launch(power, lx, lz);
      audio.spinTop(false, power);
      director.emit('item', { id: 'top', power, dir: [lx, lz] });
      ui.hint(i18n.t.items.topLaunched(power > .72)); stage.hintUntil = performance.now() + 1600;
      return;
    }
    const it = touched;
    touched = null;
    if (rig.moved > 7 || ui.touch.stick) return;
    mouse.x = e.clientX; mouse.y = e.clientY;
    const mobile = e.pointerType !== 'mouse';
    activate(it ?? (mobile ? hitTouch(mouse.x, mouse.y) : hit()), mobile);
  });

  // ── Начальное состояние ──
  await step(.80, 'ждём ветра'); samovar.settle(query.has('temp') ? clamp(+query.get('temp'), 22, 100) : 62, .2); if (query.has('cup')) { const lv = clamp(+query.get('cup')); cups.pour.teaAmt = lv * .32; cups.pour.waterAmt = lv * .68; cups.pour.temp = samovar.temp; } rig.set(registry.get(zone)); director.current.zone = zone; director.current.mood = mood; stage.applyMoodSide(mood, 0); atmosphere.go(mood, 0); if (query.has('wind')) { director.setWind(+query.get('wind')); wind.level = wind.target; } if (query.has('lamp')) { lamp.set(+query.get('lamp')); lamp.level = lamp.target; } wind.phase = 11.3; ui.setWind(wind.target); director.emit('zone:start', { zone }); director.emit('mood:start', { mood }); lamp.light.shadow.needsUpdate = true;
  if (zone === 'overview' && query.get('view') === 'left') {
    rig.off.yaw = rig.goal.yaw = -.62;
    rig.off.pitch = rig.goal.pitch = .045;
    rig.place(0);
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer.setAnimationLoop(null); veil.show(i18n.t.veil.gpuLost); }); canvas.addEventListener('webglcontextrestored', () => location.reload());
  // Холст и буферы получают размер здесь и больше нигде. Новое окно подхватывается в начале ближайшего кадра и тут же рисуется: пустого холста зритель не увидит.
  let resized = false; const fit = () => { resized = false; const [W, H] = quality.size(); if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false); pipeline.setSize(W, H, W, H); camera.aspect = innerWidth / innerHeight; rig.reframe(); camera.updateProjectionMatrix(); }; fit(); addEventListener('resize', () => resized = true); if (query.get('q') === 'low') grass.setDensity(.65);

  // ── Цикл ──
  // у самого порога, лицом в сад, подробная тень остаётся на веранде
  const looksOut = () => rooms.area === 'dining' && camera.position.z < 4.2 && camera.matrixWorld.elements[10] > .35;
  // пылинки живут там, где зритель: в саду, в комнате или в луче кабинета
  const dustIn = area => { if (area === stage.dustArea) return; stage.dustArea = area; const r = area && room(area), put = motes.userData.at; if (!r) put([-5.4, -.3, -6.6], [10.5, 3.6, 8.6]); else if (area === 'study') put([-7.3, .05, 7.9], [3.3, 2.5, 3.1], 1); else put([r.x0, .05, r.z0], [r.x1 - r.x0, r.h - .3, r.z1 - r.z0], 0); };
  let last = performance.now(), frames = 0; const samPos = w(0, .25, 0), pourPos = w(0, .038, TAP.z), focusV = V(), potProxy = registry.items.get('teapot').proxy, topProxy = registry.items.get('top').proxy, horseProxy = registry.items.get('horse').proxy, _potW = V();
  const tick = (now, dtForce) => {
    // update() снимает flight уже на последнем шаге кривой.
    const inFlight = !!rig.flight;
    const raw = (now - last) / 1000, dt = dtForce ?? clamp(raw, 0, .1); last = now; motes.userData.u.uPx.value = pipeline.size.y; G.uTime.value += dt; wind.update(dt); director.update(dt); atmosphere.update(dt); rig.update(dt); rooms.place(camera); rooms.update(dt, G.uTime.value, atmosphere); rooms.see(camera); if (rooms.frontVisible) grass.see(camera.position); atmosphere.setArea(rooms.area && looksOut() ? 'veranda' : rooms.area, !!rig.flight); atmosphere.adaptTo(camera, rooms.inside, frames ? dt : 0); samovar.update(dt, camera); lamp.update(dt, G.uTime.value);
    // Область касания волчка и развёрнутой лошадки следует за ними по полу детской!
    if (rooms.area === 'nursery') {
      if (rooms.top) { const [tx_, , tz_] = rooms.top.pos; topProxy.position.set(tx_, .06, tz_); topProxy.updateMatrixWorld(true); }
      if (rooms.horse) { horseProxy.rotation.y = rooms.horse.yaw; horseProxy.updateMatrixWorld(true); }
    }
    // Область касания заварника всегда едет вместе с самим фарфоровым чайником
    samovar.group.updateWorldMatrix(true, false); samovar.teapot.updateWorldMatrix(false, false);
    _potW.set(0, .052, 0).applyMatrix4(samovar.teapot.matrixWorld); potProxy.position.copy(_potW); potProxy.updateMatrixWorld(true);
    // диегетический отклик на наведение: вороток чуть трогается, заслонка отзывается в сторону переключения
    const h = stage.hint; h.t = damp(h.t ?? 0, h.tap, 7, dt); h.d = damp(h.d ?? 0, h.door, 7, dt); samovar.key.rotation.y -= h.t * .13; samovar.door.rotation.y += h.d * (samovar.draftOpen ? -.14 : .16);
    // чашка под краником: заварка из верхнего чайника и кипяток из самовара смешиваются честно (взаимоисключающие потоки)
    const c = cups.pour, pour = samovar.uPour.value, brew = samovar.uBrew.value;
    if (brew > .05) {
      const add = Math.min(Math.max(0, .94 - c.level), dt * .165 * brew);
      c.teaAmt += add;
      c.temp = damp(c.temp, Math.min(samovar.temp, Math.max(48, samovar.temp * .94)), .65, dt);
      c.setImpact(samovar.spoutTipNow.x - .014, samovar.spoutTipNow.z - .008 - TAP.z);
      if (c.level > .92 || c.teaAmt > .36) samovar.pourTea(false);
    }
    if (pour > .05) {
      const add = Math.min(Math.max(0, .96 - c.level), dt * .072 * pour);
      c.waterAmt += add;
      samovar.water = Math.max(0, samovar.water - dt * .003);
      if (samovar.water <= .02 && samovar.tapOpen) samovar.setTap(false);
      c.temp = damp(c.temp, samovar.temp, .55, dt);
      c.setImpact(0, 0);
      if (c.level > .93 && samovar.tapOpen) { samovar.setTap(false); director.emit('samovar', { act: 'cup-full' }); }
    }
    if (pour <= .05 && brew <= .05) c.temp = damp(c.temp, 24, .008, dt);
    if (c.drink) { const lv = Math.max(0, c.level - dt * .46); c.level = lv; if (lv <= .002) { c.level = 0; c.drink = false; } }
    c.uRip.value = damp(c.uRip.value, Math.max(pour, brew * .85), 3.6, dt);
    c.steam.amount = smooth(48, 94, c.temp) * smooth(.06, .32, c.level) * .50;
    c.sync();
    // Обе струи входят на 2.5 мм ниже поверхности жидкости — ноль воздушного зазора при любом наполнении
    const cupYLocal = (c.tea.visible ? c.tea.position.y : .0085) + .0010;
    samovar.streamLen.value = Math.max(.02, (TAP.out + .005) - (cupYLocal - .0025));
    samovar.brewLen.value = Math.max(.02, samovar.spoutTipNow.y - (cupYLocal - .0025));
    const b = table.book, g = wind.sway(-1.3, .1); b.flick = Math.max(0, (b.flick ?? 0) - dt * .55); b.lift = damp(b.lift, clamp(.05 + g * .85, 0, .9) + Math.sin(Math.min(1, b.flick ?? 0) * Math.PI) * 1.6, 3.2, dt); b.uLift.value = b.lift;
    touch.petalBurst = Math.max(0, (touch.petalBurst ?? 0) - dt * .48);
    for (const s of shakes) {
      if (!s.active) continue;
      s.t += dt;
      if (s.t > 2.3) { s.active = false; G[s.vKey].value.set(0, 0, 0, 0); continue; }
      const env = Math.exp(-s.t * 2.15);
      const osc = Math.sin(s.t * 15.8) + .38 * Math.sin(s.t * 25.5 + .7);
      const disp = env * osc * .34;
      const bounceY = env * (Math.cos(s.t * 18.2) * .085 - Math.abs(osc) * .060);
      G[s.vKey].value.set(s.dx * disp, bounceY, s.dz * disp, env * 1.40);
    }
    shower.userData.update(dt, wind);
    const inGrass = director.current.zone === 'grass';
    touch.petals = damp(touch.petals, touch.petalsGoal + (inGrass ? .35 : 0), .45, dt); touch.motes = damp(touch.motes, touch.motesGoal, .5, dt); petals.userData.amount.value = clamp((touch.petals * .62 + touch.petalBurst * .38) * (touch.petalsK ?? 1) * (.55 + .9 * wind.level)); motes.userData.u.uAmount.value = touch.motes; if (atmosphere.warm) { motes.userData.u.tShadow.value = G.tSunWide.value; motes.userData.u.uShadowM.value.copy(atmosphere.sun.shadow.matrix); if (stage.dustArea === 'dining' && ROOM.uLowOn.value) { motes.userData.u.tShadow.value = ROOM.tLow.value; motes.userData.u.uShadowM.value.copy(ROOM.uLowM.value); } } motes.visible = !!atmosphere.warm && touch.motes > .02;
    dustIn(looksOut() ? null : rooms.area); rooms.reflect(renderer, scene, camera, dt, !!rig.flight);
    const k = pipeline.look; k.inside = rooms.inside; k.focus = rig.lens.focus; k.aperture = rig.lens.aperture; k.beam = !!rooms.shown.study; k.house = rooms.inside || camera.position.z > -4.5;
    if (mouse.in && frames % 3 === 0) { const it = rig.busy ? null : hit(); if (registry.setHot(it)) canvas.classList.toggle('can-touch', !!it); if (it) { soundHintActive = false; ui.hint(it.label()); } else if (!(stage.hintUntil > now)) { soundHintActive = false; ui.hint(''); } } else if (!mouse.in && stage.hintUntil && stage.hintUntil < now) { soundHintActive = false; ui.hint(''); stage.hintUntil = 0; }
    if (rig.flight) flew = true; else if (flew) { flew = false; quality.moved(); }
    if (frames % 10 === 0) { const td = camera.position.distanceTo(TABLE); table.detail.visible = td < 7.2; for (const [o, r] of small) !rooms.frontVisible || td * .0042 > r ? o.layers.disable(0) : o.layers.enable(0); }   // издали из сада ягоды, ложки, пенсне и лепестки меньше точки экрана
    const showRite = director.current.zone === 'samovar' && !rig.flight && !ui.off;
    if (frames % 6 === 0 || ui.rite.classList.contains('on') !== showRite) ui.tick(samovar, c, lamp, showRite);
    if (ui.horseCardVisible && rooms.area !== 'nursery' && !rig.ride) ui.setHorsePanel(false);
    audio.update(dt, { camera, wind, samovar, cup: c, samPos, pourPos, mix: stage.mix, area: rooms.area, clock: { at: CLOCK_AT, t: G.uTime.value }, stove: rooms.stove }); if (rig.stride > .72) { rig.stride = 0; camera.position.z > HOUSE.front - 1.4 ? audio.wood(rooms.inside) : audio.grassStep(); }
    if (rooms.outdoors) stand.see(camera); pipeline.render(scene, camera, atmosphere.sun, inFlight); frames++; void focusV;
  };
  await step(.81, 'ждём ветра');
  releaseGeometry(scene);
  await finish();
  rooms.place(camera); rooms.update(0, G.uTime.value, atmosphere); rooms.see(camera);
  atmosphere.setArea(rooms.area && looksOut() ? 'veranda' : rooms.area);
  atmosphere.adaptTo(camera, rooms.inside, 0);
  await atmosphere.warmShadowsAsync(scene, paintFrame); await step(.94, 'ждём ветра');
  await atmosphere.bakeProbeAsync(paintFrame); await step(.96, 'ждём ветра');
  rooms.warm(renderer, scene, pipeline.main.samples);
  await paintFrame();
  tick(performance.now(), .016); await paintFrame(); tick(performance.now(), .016); await paintFrame(); await step(.98, 'ждём ветра');
  await pipeline.warmAsync(paintFrame); await step(1);
  const loop = t => { if (resized) { fit(); quality.at = -1e9; } if (quality.due(t)) tick(t); }; window.estateDirector = director; director.debug = { stage, tick, loop, G }; await quality.learn(); last = performance.now(); renderer.setAnimationLoop(loop); veil.hide(query.get('ui') === '0');
  // Если браузер разрешает автозапуск (повторный визит / localhost), сразу оживляем сад; если ждёт жеста — мягко подсветим динамик и покажем тихую ремарку до первого касания.
  if (query.get('ui') !== '0' && !userMuted) {
    setSound(true);
    audio.ctx?.resume?.().then(() => { if (audio.ctx?.state === 'running') removeAudioUnlock(); syncSoundUI(); }).catch(() => syncSoundUI());
    setTimeout(() => {
      if (!soundOn || userMuted || audio.ctx?.state === 'running' || ui.off) return;
      syncSoundUI();
      if (!stage.hintUntil) {
        soundHintActive = true;
        ui.hint(i18n.t.ui.soundPrompt);
        stage.hintUntil = performance.now() + 4500;
      }
    }, 550);
  }
  window.__ready = true; dispatchEvent(new CustomEvent('estate:ready', { detail: director }));
}
open().catch(e => { console.error(e); veil.show(/WebGL/.test(e.message) ? i18n.t.veil.noWebGL : i18n.t.veil.loadFailed); });
