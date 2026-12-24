// Сборка усадьбы и главный цикл. Здесь только порядок и связи; каждая вещь описана в своём модуле.
import * as THREE from 'three';
import { breathe, V, clamp, damp, smooth } from './core/util.js';
import { Quality } from './core/quality.js';
import { G } from './render/shading.js';
import { Pipeline } from './render/pipeline.js';
import { setAniso } from './world/textures.js';
import { Sky } from './world/sky.js';
import { buildGround, buildGrass, buildFallen } from './world/ground.js';
import { plan, buildOrchard, buildBench } from './world/orchard.js';
import { buildHouse, supportY } from './world/house.js';
import { buildTable } from './world/table.js';
import { Samovar, TAP } from './world/samovar.js';
import { buildChairs, buildCurtain, buildFarewell, Lamp } from './world/furniture.js';
import { buildPetals, buildMotes } from './world/particles.js';
import { M } from './world/materials.js';
import { HOUSE, TABLE } from './world/layout.js';
import { Atmosphere, LAYER, castAs } from './atmosphere/atmosphere.js';
import { MOODS, DEFAULT_MOOD } from './atmosphere/moods.js';
import { Wind } from './atmosphere/wind.js';
import { ZoneRegistry } from './zones/registry.js';
import { ZONES, DEFAULT_ZONE } from './zones/zones.js';
import { CameraRig } from './zones/camera-rig.js';
import { Soundscape } from './audio/soundscape.js';
import { SceneDirector } from './narrative/SceneDirector.js';
import { Interface } from './ui/interface.js';
import { U as ROOM } from './rooms/light.js';
import { Rooms } from './rooms/index.js';
import { CLOCK_AT } from './rooms/study.js';
import { room } from './rooms/plan.js';
import { releaseGeometry, releaseTextures } from './core/release.js';
import { fuse, sides } from './core/fuse.js';
import { frame } from './render/frame.js';

const ranks = new WeakMap(), rank = m => { let k = ranks.get(m); if (k === undefined) { k = ranker(m); if (k) ranks.set(m, k); } return k; }; let ranker = () => 0;
const query = new URLSearchParams(location.search), veil = document.getElementById('veil'), bar = document.getElementById('veil-bar'), note = document.getElementById('veil-note');
const step = async (k, text) => { bar.style.width = `${k * 100}%`; if (text) note.textContent = text; await breathe(); await new Promise(r => document.hidden ? r() : requestAnimationFrame(() => r())); };

async function open() {
  const canvas = document.getElementById('scene'), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // холст непрозрачен: что бы ни случилось, бумага страницы сквозь него не просветит
  const context = canvas.getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance' }); if (!context) throw new Error('Нужен WebGL 2');
  const renderer = new THREE.WebGLRenderer({ canvas, context }); frame.attach(renderer); ranker = m => renderer.properties.get(m).currentProgram?.id ?? 0; { const gl = context; gl.hint(gl.FRAGMENT_SHADER_DERIVATIVE_HINT, gl.NICEST); }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setPixelRatio(1); renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || rank(a.material) - rank(b.material) || a.material.id - b.material.id || a.z - b.z || a.id - b.id);   // подряд идут вещи с одной программой, внутри — ближние первыми setAniso(renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xffffff, .01); const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, .06, 1600), pipeline = new Pipeline(renderer), wind = new Wind();
  const sky = new Sky(renderer), quality = new Quality({ pipeline, fixed: query.get('q') }), atmosphere = new Atmosphere({ renderer, scene, sky, pipeline, wind }); scene.add(sky.mesh);

  // Сначала стол и лампы: пока лес рисуется здесь, видеокарта уже собирает шейдеры для готового — обе работы идут рядом
  const pick = (k, has, d) => has(query.get(k)) ? query.get(k) : d, mood = pick('mood', k => MOODS[k], DEFAULT_MOOD), warm = () => { renderer.compile(scene, camera); renderer.getContext().flush(); }; atmosphere.go(mood, 0);
  await step(.06, 'накрываем на стол'); const table = await buildTable(breathe), samovar = new Samovar(), lamp = new Lamp(), chairs = buildChairs(); const [sx, sy, sz, sr] = table.samovarAt; samovar.group.position.set(sx, sy, sz); samovar.group.rotation.y = sr; table.root.add(samovar.group); lamp.group.position.set(...table.lampAt); table.root.add(lamp.group); scene.add(table.root, chairs); atmosphere.lamps = [lamp.light, samovar.ember, lamp.down]; fuse(table.detail, { eye: V(TABLE.x + .3, TABLE.y + .7, TABLE.z + 1.8) }); fuse(table.root, { live: [samovar.key, samovar.door, samovar.stream, lamp.group, table.detail], keep: ['скатерть', 'кружево', 'столешница и ножки'], eye: V(TABLE.x + .3, TABLE.y + .7, TABLE.z + 1.8) }); fuse(chairs); warm(); const small = []; let flew = false; table.root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.userData.shade) return; o.geometry.computeBoundingSphere(); const r = o.geometry.boundingSphere.radius * o.getWorldScale(V()).x; if (r < .13) small.push([o, r]); });
  await step(.20, 'открываем ставни'); const house = buildHouse(); fuse(house, { live: house.children.filter(o => /створка/.test(o.name)), keep: ['тёс', 'тёс мезонина', 'кровля', 'резьба мезонина', 'пропильная резьба', 'наличники', 'балясины'] }); scene.add(house, buildCurtain(), buildFarewell()); warm();
  await step(.28, 'отпираем комнаты'); const rooms = await new Rooms().build(breathe); scene.add(rooms.root, rooms.annex); atmosphere.rooms = rooms; warm();
  await step(.52, 'сажаем сад'); const layout = plan(), orchard = await buildOrchard(layout, breathe, renderer); scene.add(orchard); warm();
  await step(.76, 'стелим траву'); const trees = [...layout.heroes, ...layout.near, ...layout.mid]; scene.add(buildGround(trees)); const grass = buildGrass(); scene.add(grass, buildFallen([...layout.heroes, ...layout.near], supportY), buildBench(M.grey));
  const stand = atmosphere.stand = rooms.stand = orchard.userData.stand, petals = buildPetals(), motes = buildMotes(); scene.add(petals, motes);
  sides(scene); atmosphere.useProbe(table.root); atmosphere.useProbe(chairs); atmosphere.useProbe(scene.getObjectByName('кисея')); for (const o of table.root.children) if (!['скатерть', 'кружево', 'столешница и ножки'].includes(o.name) && o !== lamp.group) atmosphere.hideInProbe.push(o); atmosphere.hideInProbe.push(grass, petals, motes, rooms.root);

  castAs(orchard, LAYER.crowns); castAs(orchard, LAYER.wide); castAs(scene.getObjectByName('скамья'), LAYER.wide); house.traverse(o => { if (o.isMesh && o.castShadow && !/резьба|наличник/.test(o.name)) o.layers.enable(LAYER.wide); }); for (const o of [house, table.root, chairs, scene.getObjectByName('занавеска'), scene.getObjectByName('у порога')]) if (o) castAs(o, LAYER.solid);
  // комнаты: в подробную карту — всё, в общую — только стены (им хватает); кабинету нужна своя, из бокового окна
  castAs(rooms.root, LAYER.solid); castAs(rooms.annex, LAYER.solid); castAs(rooms.annex, LAYER.wide); rooms.root.traverse(o => { if (o.isMesh && o.castShadow && /damask|floral|stripes|plaster|чердак/.test(o.name)) o.layers.enable(LAYER.wide); }); castAs(rooms.groups.study, LAYER.study); house.traverse(o => { if (o.isMesh && /^(тёс|кровля)$/.test(o.name)) o.layers.enable(LAYER.study); }); castAs(rooms.annex, LAYER.study); for (const o of [rooms.attic, rooms.log]) { o.layers.enable(LAYER.wide); o.layers.enable(LAYER.study); o.layers.disable(0); } // чердак и сруб не видны, но не пускают солнце в комнаты через фронтоны и щели тёса
  rooms.outside = scene.children.filter(o => o !== rooms.root && !o.isLight && o !== sky.mesh && o.parent === scene);

  // ── Сцена как целое ──
  const registry = new ZoneRegistry(ZONES), rig = new CameraRig(camera, canvas, { reduced }), audio = new Soundscape(), cups = table.cups, touch = { petals: .5, petalsGoal: .5, motes: 1, motesGoal: 1 };
  const stage = { renderer, scene, camera, pipeline, wind, atmosphere, registry, rig, rooms, samovar, lamp, cups, audio, quality, book: table.book, ui: null, mix: { birds: 1, crickets: 0, thunder: 0 }, hint: { tap: 0, door: 0, lamp: 0 } }, director = new SceneDirector(stage); stage.windTouched = query.has('wind');
  stage.applyMoodSide = (id, sec) => { const m = MOODS[id]; stage.mix = m; if (!stage.windTouched) director.setWind(m.wind); touch.petalsGoal = m.petals; touch.motesGoal = m.motes; lamp.set(m.lamp); rooms.moodLamps(m.lamp, !sec); for (const k of ['mist', 'dew']) director.transform(k, m[k], { seconds: sec }); if (!sec) { touch.petals = m.petals; touch.motes = m.motes; lamp.level = m.lamp; wind.level = wind.target; } };
  stage.touchTap = () => { if (samovar.tapOpen) return director.samovar.tap(false); if (cups.pour.level > .9) { cups.pour.drink = true; audio.china(); director.emit('samovar', { act: 'drink' }); return; } audio.metal(.05); director.samovar.tap(true); };
  director.channel('bloom', { value: 1, apply: v => { if (G.uBloomAmt.value !== v) atmosphere.bloomed(); G.uBloomAmt.value = v; } }).channel('petals', { value: 1, max: 3, apply: v => touch.petalsK = v }).channel('fade', { apply: v => { atmosphere.trim.fade = v; atmosphere.apply(); } }).channel('mist', { apply: v => { atmosphere.trim.mist = v; if (atmosphere.state) atmosphere.hush(); } }).channel('dew', { apply: v => G.uDew.value = v }).channel('warmth', { apply: v => { atmosphere.trim.warmth = v; atmosphere.apply(); } }).channel('silence', { apply: v => { audio.volume = .8 * (1 - v); if (audio.on) audio.enabled = true; } });

  // ── Предметы ──
  const w = (x, y, z) => { const p = V(x, y, z).applyAxisAngle(V(0, 1, 0), sr).add(V(sx + TABLE.x, sy + TABLE.y, sz + TABLE.z)); return [p.x, p.y, p.z]; }, L = table.lampAt, tp = (x, y, z) => [x + TABLE.x, y + TABLE.y, z + TABLE.z];
  registry.item({ id: 'tap', at: w(0, TAP.y + .02, .165), size: [.048], reach: 3.6, label: () => samovar.tapOpen ? 'Закрыть краник' : cups.pour.level > .9 ? 'Чашка полна — выпить чай' : 'Открыть краник', act: stage.touchTap, hover: v => stage.hint.tap = v ? 1 : 0 })
    .item({ id: 'cup', at: w(0, .035, TAP.z), size: [.045], reach: 3.2, label: () => cups.pour.level > .3 ? 'Выпить чай' : 'Налить чаю', act: () => cups.pour.level > .3 && !samovar.tapOpen ? (cups.pour.drink = true, audio.china()) : stage.touchTap() })
    .item({ id: 'fire', at: w(0, .075, .01), size: [.19, .13, .17], ry: sr, reach: 4, label: () => samovar.fire > .12 ? 'Поддуть угли' : 'Растопить самовар', act: () => director.samovar.stoke(), hover: v => stage.hint.door = v ? 1 : 0 })
    .item({ id: 'body', at: w(0, .30, 0), size: [.15], reach: 3.4, label: () => samovar.temp < 45 ? 'Вода ещё холодная. Растопить' : `Вода ${Math.round(samovar.temp)} °C`, act: () => samovar.fire < .12 ? director.samovar.stoke() : audio.metal(.05) })
    .item({ id: 'lamp', at: tp(L[0], .25, L[2]), size: [.24, .46, .24], reach: 7, label: () => lamp.target > .5 ? 'Прикрутить фитиль' : 'Зажечь лампу', act: () => director.lamp(), hover: v => stage.hint.lamp = v ? 1 : 0 })
    .item({ id: 'book', at: tp(-.60, .02, .245), size: [.27, .06, .20], ry: .16, reach: 2.6, label: () => 'Перевернуть страницу', act: () => { table.book.flick = 1; audio.page(); director.emit('item', { id: 'book' }); } });

  for (const it of registry.items.values()) it.enabled = () => !rooms.area || looksOut(); // сквозь стену до самовара не дотянуться
  const inRoom = id => () => rooms.area === id, LAMP_WORDS = { dining: ['Зажечь висячую лампу', 'Прикрутить фитиль'], seni: ['Зажечь фонарь', 'Погасить фонарь'], nursery: ['Зажечь ночник', 'Погасить ночник'], study: ['Зажечь лампу на столе', 'Погасить лампу'] };
  for (const q of Rooms.lampSpots) registry.item({ id: `lamp-${q.id}`, at: q.at, size: q.id === 'nursery' ? [.12] : [.24, .42, .24], reach: 7, enabled: inRoom(q.room), label: () => LAMP_WORDS[q.id][rooms.isLit(q.id) ? 1 : 0], act: () => director.lamp(undefined, q.id) });
  registry.item({ id: 'clock', at: [CLOCK_AT[0], 1.1, CLOCK_AT[2]], size: [.5, 2.2, .34], reach: 7, enabled: inRoom('study'), label: () => { const h = rooms.hour % 24, m = Math.floor(h % 1 * 60); return `На часах ${Math.floor(h)}:${String(m).padStart(2, '0')}`; }, act: () => audio.strike(((Math.round(rooms.hour) + 11) % 12) + 1) }).item({ id: 'cupboard', at: [-4.38, 1.2, room('nursery').z0 + .26], size: [1.5, 2.3, .5], reach: 6, enabled: inRoom('nursery'), label: () => '«Дорогой, многоуважаемый шкаф!»', act: () => { audio.wood(true); director.emit('item', { id: 'cupboard' }); } });

  let soundOn = false; const setSound = v => { soundOn = v; audio.enabled = v; ui.setSound(v); }; const ui = stage.ui = new Interface(document.getElementById('ui'), director, { zones: ZONES, onSound: () => setSound(!soundOn), off: query.get('ui') === '0' }); ui.wind.addEventListener('pointerdown', () => stage.windTouched = true); ui.wind.addEventListener('keydown', () => stage.windTouched = true);
  rig.onChange = () => { director.current.zone = null; ui.mark(ui.zones, null); }; let firstTouch = true; const ndc = new THREE.Vector2(), mouse = { x: 0, y: 0, in: false }; const hit = () => { ndc.set(mouse.x / innerWidth * 2 - 1, 1 - mouse.y / innerHeight * 2); return registry.pick(ndc, camera); };
  canvas.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = e.pointerType === 'mouse'; }); canvas.addEventListener('pointerleave', () => mouse.in = false); canvas.addEventListener('pointerdown', () => { if (firstTouch) { firstTouch = false; if (query.get('ui') !== '0' && !soundOn) setSound(true); } });
  canvas.addEventListener('pointerup', e => { if (rig.moved > 7) return; mouse.x = e.clientX; mouse.y = e.clientY; const it = hit(); if (it) { it.act(); if (!/book|clock|cupboard/.test(it.id)) atmosphere.stir(); director.emit('touch', { id: it.id }); ui.hint(it.label()); stage.hintUntil = performance.now() + 1800; } });

  // ── Начальное состояние ──
  const zone = pick('zone', k => registry.get(k), DEFAULT_ZONE);
  await step(.88, 'ждём ветра'); samovar.settle(query.has('temp') ? clamp(+query.get('temp'), 22, 100) : 62, .2); if (query.has('cup')) { cups.pour.level = clamp(+query.get('cup')); } rig.set(registry.get(zone)); director.current.zone = zone; director.current.mood = mood; stage.applyMoodSide(mood, 0); atmosphere.go(mood, 0); if (query.has('wind')) { director.setWind(+query.get('wind')); wind.level = wind.target; } if (query.has('lamp')) { lamp.set(+query.get('lamp')); lamp.level = lamp.target; } wind.phase = 11.3; ui.setWind(wind.target); director.emit('zone:start', { zone }); director.emit('mood:start', { mood }); lamp.light.shadow.needsUpdate = true;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer.setAnimationLoop(null); veil.style.display = ''; veil.classList.remove('gone'); note.textContent = 'Видеокарта взяла паузу. Сад откроется снова.'; }); canvas.addEventListener('webglcontextrestored', () => location.reload());
  // Холст и буферы получают размер здесь и больше нигде. Новое окно подхватывается в начале ближайшего кадра и тут же рисуется: пустого холста зритель не увидит.
  let resized = false; const fit = () => { resized = false; const [W, H] = quality.size(); if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false); pipeline.setSize(W, H, W, H); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; fit(); addEventListener('resize', () => resized = true); if (query.get('q') === 'low') grass.setDensity(.65);

  // ── Цикл ──
  // у самого порога, лицом в сад, подробная тень остаётся на веранде
  const looksOut = () => rooms.area === 'dining' && camera.position.z < 4.2 && camera.matrixWorld.elements[10] > .35;
  // пылинки живут там, где зритель: в саду, в комнате или в луче кабинета
  const dustIn = area => { if (area === stage.dustArea) return; stage.dustArea = area; const r = area && room(area), put = motes.userData.at; if (!r) put([-5.4, -.3, -6.6], [10.5, 3.6, 8.6]); else if (area === 'study') put([-7.3, .05, 7.9], [3.3, 2.5, 3.1], 1); else put([r.x0, .05, r.z0], [r.x1 - r.x0, r.h - .3, r.z1 - r.z0], 0); };
  let last = performance.now(), frames = 0; const samPos = w(0, .25, 0), focusV = V();
  const tick = (now, dtForce) => {
    const raw = (now - last) / 1000, dt = dtForce ?? clamp(raw, 0, .1); last = now; motes.userData.u.uPx.value = pipeline.size.y; G.uTime.value += dt; wind.update(dt); director.update(dt); atmosphere.update(dt); rig.update(dt); rooms.place(camera); rooms.update(dt, G.uTime.value, atmosphere); rooms.see(camera); if (rooms.outdoors) grass.see(camera.position); atmosphere.setArea(rooms.area && looksOut() ? 'veranda' : rooms.area); atmosphere.adaptTo(camera, rooms.inside, frames ? dt : 0); samovar.update(dt, camera); lamp.update(dt, G.uTime.value);
    // диегетический отклик на наведение: вороток чуть трогается, заслонка приоткрывается, пламя подрастает
    const h = stage.hint; h.t = damp(h.t ?? 0, h.tap, 7, dt); h.d = damp(h.d ?? 0, h.door, 7, dt); samovar.key.rotation.y -= h.t * .13; samovar.door.rotation.y += h.d * .16;
    // чашка под краником: кипяток осветляет заварку
    const c = cups.pour, pour = samovar.uPour.value; if (pour > .05) { c.level = Math.min(1, c.level + dt * .068 * pour); samovar.water = Math.max(0, samovar.water - dt * .003); c.temp = damp(c.temp, samovar.temp, .5, dt); if (c.level > .93 && samovar.tapOpen) { samovar.setTap(false); director.emit('samovar', { act: 'cup-full' }); } } else c.temp = damp(c.temp, 24, .008, dt); if (c.drink) { c.level = Math.max(.1, c.level - dt * .42); if (c.level <= .101) c.drink = false; } c.uRip.value = damp(c.uRip.value, pour, 3, dt); c.steam.amount = smooth(46, 92, c.temp) * smooth(.12, .4, c.level) * .8; c.sync(); samovar.streamLen.value = TAP.out - .004 - c.tea.position.y;
    const b = table.book, g = wind.sway(-1.3, .1); b.flick = Math.max(0, (b.flick ?? 0) - dt * .55); b.lift = damp(b.lift, clamp(.05 + g * .85, 0, .9) + Math.sin(Math.min(1, b.flick ?? 0) * Math.PI) * 1.6, 3.2, dt); b.uLift.value = b.lift;
    touch.petals = damp(touch.petals, touch.petalsGoal, .35, dt); touch.motes = damp(touch.motes, touch.motesGoal, .5, dt); petals.userData.amount.value = clamp(touch.petals * .62 * (touch.petalsK ?? 1) * (.55 + .9 * wind.level)); motes.userData.u.uAmount.value = touch.motes; if (atmosphere.warm) { motes.userData.u.tShadow.value = G.tSunWide.value; motes.userData.u.uShadowM.value.copy(atmosphere.sun.shadow.matrix); if (stage.dustArea === 'dining' && ROOM.uLowOn.value) { motes.userData.u.tShadow.value = ROOM.tLow.value; motes.userData.u.uShadowM.value.copy(ROOM.uLowM.value); } } motes.visible = !!atmosphere.warm && touch.motes > .02;
    dustIn(looksOut() ? null : rooms.area); rooms.reflect(renderer, scene, dt);
    const k = pipeline.look; k.focus = rig.lens.focus; k.aperture = rig.lens.aperture; k.beam = !!rooms.shown.study; k.house = rooms.inside || camera.position.z > -4.5;
    if (mouse.in && frames % 3 === 0) { const it = rig.busy ? null : hit(); if (registry.setHot(it)) canvas.classList.toggle('can-touch', !!it); if (it) ui.hint(it.label()); else if (!(stage.hintUntil > now)) ui.hint(''); } else if (!mouse.in && stage.hintUntil && stage.hintUntil < now) { ui.hint(''); stage.hintUntil = 0; }
    if (rig.flight) flew = true; else if (flew) { flew = false; quality.moved(); }
    if (frames % 10 === 0) { const td = camera.position.distanceTo(TABLE); table.detail.visible = td < 7.2; for (const [o, r] of small) td * .0042 > r ? o.layers.disable(0) : o.layers.enable(0); }   // издали из сада ягоды, ложки, пенсне и лепестки меньше точки экрана
    if (frames % 6 === 0) ui.tick(samovar, c, lamp, director.current.zone === 'samovar' && !rig.flight); audio.update(dt, { camera, wind, samovar, cup: c, samPos, mix: stage.mix, area: rooms.area, clock: { at: CLOCK_AT, t: G.uTime.value } }); if (rig.stride > .72) { rig.stride = 0; camera.position.z > HOUSE.front - 1.4 ? audio.wood(rooms.inside) : audio.grassStep(); }
    if (rooms.outdoors) stand.see(camera); pipeline.render(scene, camera, atmosphere.sun); frames++; void focusV;
  };
  await step(.94, 'ждём ветра'); releaseGeometry(scene); releaseTextures(renderer, scene, [G, ROOM]); renderer.compile(scene, camera); tick(performance.now(), .016); atmosphere.wantProbe = true; tick(performance.now(), .016); tick(performance.now(), .016); pipeline.warm(); await step(1);
  const loop = t => { if (resized) { fit(); quality.at = -1e9; } if (quality.due(t)) tick(t); }; window.estateDirector = director; director.debug = { stage, tick, loop, G }; await quality.learn(); last = performance.now(); renderer.setAnimationLoop(loop); veil.classList.add('gone'); if (query.get('ui') === '0') veil.style.display = 'none'; window.__ready = true; dispatchEvent(new CustomEvent('estate:ready', { detail: director }));
}
open().catch(e => { console.error(e); note.textContent = /WebGL/.test(e.message) ? 'Этому браузеру не хватает WebGL 2.' : 'Сад не открылся. Обновите страницу.'; });
