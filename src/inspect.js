// Чистый интерактивный осмотр всех 20 моделей детской комнаты с 100% родными текстурами,
// шейдерами и живой физикой движения из игры — с удобным управлением тачпадом MacBook.
import * as THREE from 'three';
import { preloadAssets } from './world/assets.js';
import { G } from './render/shading.js';
import { frame } from './render/frame.js';
import { U as ROOM, RoomLight, floorAO } from './rooms/light.js';
import { MOODS } from './atmosphere/moods.js';
import { Kit } from './rooms/kit.js';
import { ROOMS } from './rooms/plan.js';
import { buildShell } from './rooms/shell.js';
import { R } from './rooms/materials.js';
import { buildNursery, rockingHorseLive, spinningTopLive, yulaLive, nightLight } from './rooms/nursery.js';

const CATALOG = [
  { id: 'Rocking_Horse',         label: 'Лошадка-качалка',     az: 0.72,  el: 0.22, motion: 'horse', note: 'Качается и подруливает (можно и стрелками ↑↓←→)' },
  { id: 'Cupboard',              label: 'Книжный шкаф',        az: 0.35,  el: 0.14, motion: null },
  { id: 'Bed',                   label: 'Резная кровать',      az: 2.35,  el: 0.30, motion: null },
  { id: 'Bed_Quilt',             label: 'Пуховое одеяло',      az: 1.78,  el: 0.49, motion: null },
  { id: 'Bed_Toys',              label: 'Мишка, зайчик и сказки', az: 2.25, el: 0.34, motion: null },
  { id: 'Pillows',               label: 'Подушки',             az: 2.30,  el: 0.34, motion: null },
  { id: 'Chest_Of_Drawers',      label: 'Комод',               az: 1.15,  el: 0.22, motion: null },
  { id: 'Watercolor_Table',      label: 'Столик с акварелью',  az: 0.68,  el: 0.34, motion: null },
  { id: 'Nursery_Chair',         label: 'Детский стульчик',    az: 0.75,  el: 0.28, motion: null },
  { id: 'Braided_Rug',           label: 'Плетёный коврик',     az: 0.65,  el: 0.88, motion: null },
  { id: 'Toy_Drum',              label: 'Барабан',             az: 0.75,  el: 0.36, motion: null },
  { id: 'Alphabet_Blocks',       label: 'Кубики с буквами',    az: 0.65,  el: 0.48, motion: null },
  { id: 'Spinning_Top',          label: 'Волчок',              az: 0.75,  el: 0.34, motion: 'top',   note: 'Живое вращение с прецессией' },
  { id: 'Yula',                  label: 'Юла',                 az: 0.75,  el: 0.32, motion: 'yula',  note: 'Живое вращение на ножке' },
  { id: 'Cerso_Game',            label: 'Серсо',               az: 0.45,  el: 0.26, motion: null },
  { id: 'Butterfly_Net',         label: 'Сачок',               az: 0.45,  el: 0.22, motion: null },
  { id: 'Toy_Sailboat',          label: 'Парусник',            az: 1.05,  el: 0.26, motion: null },
  { id: 'Porcelain_Shepherdess', label: 'Фарфоровая пастушка', az: 1.15,  el: 0.24, motion: null },
  { id: 'Night_Lamp_Shade',      label: 'Плафон ночника',      az: 0.85,  el: 0.28, motion: null },
  { id: 'Wall_Pictures',         label: 'Картины и пяльцы',    az: 1.30,  el: 0.14, motion: null },
  { id: 'Curtains',              label: 'Занавески',           az: 0.22,  el: 0.14, motion: null },
];

const canvas = document.getElementById('view');
const listEl = document.getElementById('model-list');
const btnRoom = document.getElementById('btn-room');
const infoName = document.getElementById('info-name');
const infoMeta = document.getElementById('info-meta');
const btnMotion = document.getElementById('btn-motion');
const btnTurn = document.getElementById('btn-turn');
const btnReset = document.getElementById('btn-reset');
const btnFloor = document.getElementById('btn-floor');
const btnWire = document.getElementById('btn-wire');
const btnBg = document.getElementById('btn-bg');
const btnLight = document.getElementById('btn-light');
const hintEl = document.getElementById('hint');
const loadingEl = document.getElementById('loading');
const modeBtns = {
  orbit: document.getElementById('mode-orbit'),
  move: document.getElementById('mode-move'),
  rot: document.getElementById('mode-rot'),
};

// 1. Рендерер с чёткой картинкой и настоящим цветовым пространством
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = false;
frame.attach(renderer);

const scene = new THREE.Scene();
const BG_LIGHT = new THREE.Color('#eae5dc');
const BG_DARK = new THREE.Color('#23201e');
scene.background = BG_LIGHT.clone();
// Шейдеры комнат читают vWPos из ветки USE_FOG; при G.uFog.x = 0 фактический туман равен 0 (кристальная резкость!)
scene.fog = new THREE.FogExp2(0xeae5dc, 0.00001);

const camera = new THREE.PerspectiveCamera(36, 1, 0.01, 80);

// 2. Мягкое студийное PMREM-окружение (латунь, фарфор, лак ореха и яблоки лошадки сияют без резких пятен)
function buildStudioEnv() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#d8d3c9');
  const addPanel = (col, pos, scale) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(scale[0], scale[1]),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }),
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };
  addPanel('#fffaf0', [4, 5, 4], [7, 7]);
  addPanel('#eef4ff', [-5, 3, -3], [6, 5]);
  addPanel('#f6e7d0', [0, 7, 0], [8, 8]);
  addPanel('#cfc4b4', [0, -5, 0], [10, 10]);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}
scene.environment = buildStudioEnv();

// 3. Свет для студийного осмотра (1 DirectionalLight + Hemisphere + студийный 3D-объём RoomLight — 100% совместимо с шейдерами комнат!)
const hemi = new THREE.HemisphereLight(0xfffaf2, 0xd8cec0, 1.15);
const keyLight = new THREE.DirectionalLight(0xfff7ec, 1.45);
keyLight.position.set(4.5, 6.2, 5.2);
const dummyLamps = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0); scene.add(l); return l; });
const fillLight = { intensity: 0, position: new THREE.Vector3() };
const rimLight = { intensity: 0, position: new THREE.Vector3() };
scene.add(hemi, keyLight, keyLight.target);

// Безопасные пустые 1×1 карты глубины, чтобы шейдеры комнат работали чисто без теневых артефактов
const white1 = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
white1.needsUpdate = true;
const black1 = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
black1.needsUpdate = true;
G.tSunWide.value = white1;
G.tSunNear.value = white1;
G.tCrowns.value = black1;
ROOM.tStudy.value = white1;
ROOM.tLow.value = white1;
G.uFog.value.set(0, 1, 0, 1); // ноль тумана в инспекторе — максимальная резкость текстур!
G.uShadeAmb.value.set(1, 1);
G.uSqueeze.value = 0;

// Калиброванная сетка пола (Z=0 / Y=0) — скрыта по умолчанию в соло-режиме
const floorRefGroup = new THREE.Group();
const floorPlane = new THREE.Mesh(
  new THREE.CircleGeometry(3.2, 64),
  new THREE.MeshStandardMaterial({ color: 0xddd6c9, roughness: 0.95, metalness: 0, transparent: true, opacity: 0.65 }),
);
floorPlane.rotation.x = -Math.PI / 2;
floorPlane.position.y = -0.0008;
const floorGrid = new THREE.GridHelper(4.8, 48, 0x8a7968, 0xc0b6a6);
floorGrid.position.y = 0.0002;
floorGrid.material.opacity = 0.45;
floorGrid.material.transparent = true;
floorRefGroup.add(floorPlane, floorGrid);
floorRefGroup.visible = false;
scene.add(floorRefGroup);

// Контейнеры сцены
const models = new Map();     // id -> { root, pivot, restPos, restRot, meta, live }
const shellParts = {};        // floor, wallsBack, wallsFront, ceiling
let roomLight = null;
let studioLightBuf = null;
let goldenLightBuf = null;

// Состояние просмотрщика
const state = {
  mode: 'solo',         // 'solo' | 'room'
  activeId: 'Rocking_Horse',
  dragMode: 'orbit',    // 'orbit' | 'move' | 'rot'
  motionOn: false,
  turntableOn: false,
  showFloor: false,
  wireframe: false,
  darkBg: false,
  lightMode: 'studio',  // 'studio' | 'estate'
  motionT: 0,
};

// Сферическая камера с плавным демпфированием
const cam = {
  target: new THREE.Vector3(-3.08, 0.50, 3.88),
  goalTarget: new THREE.Vector3(-3.08, 0.50, 3.88),
  az: 0.72, goalAz: 0.72,
  el: 0.22, goalEl: 0.22,
  dist: 2.2, goalDist: 2.2,
};

const keys = new Set();

function applyLightMode() {
  if (!roomLight) return;
  if (state.lightMode === 'studio') {
    roomLight.gains = ROOMS.map(() => 1.0);
    roomLight.levels = [0, 0, 0, 0];
    roomLight.mix(studioLightBuf, studioLightBuf, 0);
    ROOM.uRoomGain.value = 2.65;
    G.uSunDir.value.set(0.55, 0.72, 0.42).normalize();
    G.uSunCol.value.set(1.10, 1.04, 0.95);
    G.uBounce.value.set(0.22, 0.20, 0.17);
    keyLight.intensity = 1.45;
    fillLight.intensity = 0.70;
    rimLight.intensity = 0.50;
    hemi.intensity = 0.85;
    renderer.toneMappingExposure = 0.98;
    btnLight.textContent = 'Свет: Студия';
  } else {
    roomLight.gains = ROOMS.map(() => 1.0);
    roomLight.levels = [0, 0, 0, 0];
    roomLight.mix(goldenLightBuf, goldenLightBuf, 0);
    roomLight.windows(MOODS.golden);
    ROOM.uRoomGain.value = 4.6;
    G.uSunDir.value.set(0.55, 0.45, -0.70).normalize();
    G.uSunCol.value.set(1.85, 1.40, 0.95);
    G.uBounce.value.set(0.35, 0.24, 0.14);
    keyLight.intensity = 1.15;
    fillLight.intensity = 0.35;
    rimLight.intensity = 0.30;
    hemi.intensity = 0.55;
    renderer.toneMappingExposure = 1.08;
    btnLight.textContent = 'Свет: Усадьба';
  }
}

function getWorldBox(obj) {
  obj.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(obj);
  if (box.isEmpty()) return { center: new THREE.Vector3(), size: new THREE.Vector3(0.5, 0.5, 0.5), radius: 0.4 };
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  const radius = Math.max(size.length() * 0.5, 0.06);
  return { center, size, radius, box };
}

function setWireframe(on) {
  state.wireframe = on;
  btnWire.classList.toggle('active', on);
  scene.traverse(obj => {
    if (!obj.isMesh || obj === floorPlane) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m && 'wireframe' in m) m.wireframe = on;
    }
  });
}

function stopMotion(resetPose = true) {
  state.motionOn = false;
  btnMotion.classList.remove('active');
  btnMotion.textContent = '▶ Показать движение';
  const entry = models.get(state.activeId);
  if (resetPose && entry) resetEntryPose(entry);
}

function resetEntryPose(entry) {
  entry.root.position.copy(entry.restPos);
  entry.root.rotation.copy(entry.restRot);
  if (entry.live) {
    if (entry.meta.motion === 'horse') {
      entry.live.setAngle(0);
      entry.live.setSteer(0, 0);
    } else if (entry.meta.motion === 'top') {
      entry.live.group.position.set(entry.live.home.x, 0, entry.live.home.z);
      entry.live.group.rotation.set(0, 0, 0);
      if (entry.live.body) entry.live.body.rotation.set(0, 0, 0);
    } else if (entry.meta.motion === 'yula') {
      entry.live.group.rotation.set(0, 0, 0);
    }
  }
}

function frameActive(preset = '34', instant = false) {
  if (state.mode === 'room') {
    cam.goalTarget.set(-4.85, 0.95, 4.35);
    cam.goalDist = 6.2;
    cam.goalAz = 0.74;
    cam.goalEl = 0.36;
  } else {
    const entry = models.get(state.activeId);
    if (!entry) return;
    const { center, size, radius } = getWorldBox(entry.root);
    const baseAz = entry.meta.az;
    const fitV = Math.max(size.y, radius * 1.15) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))) * 1.52;
    const dist = Math.max(radius * 2.95, fitV, 0.26);
    cam.goalTarget.copy(center);
    cam.goalDist = dist;
    if (preset === '34')          { cam.goalAz = baseAz;                   cam.goalEl = entry.meta.el; }
    else if (preset === 'front')  { cam.goalAz = baseAz - 0.55;            cam.goalEl = 0.12; }
    else if (preset === 'side')   { cam.goalAz = baseAz + Math.PI * 0.5;   cam.goalEl = 0.12; }
    else if (preset === 'back')   { cam.goalAz = baseAz + Math.PI;         cam.goalEl = 0.16; }
    else if (preset === 'top')    { cam.goalAz = baseAz;                   cam.goalEl = 1.48; }
    else if (preset === 'bottom') { cam.goalAz = baseAz;                   cam.goalEl = -1.35; }
  }
  if (instant) {
    cam.target.copy(cam.goalTarget);
    cam.dist = cam.goalDist;
    cam.az = cam.goalAz;
    cam.el = cam.goalEl;
  }
}

function updateFloorRef() {
  if (state.mode === 'solo' && state.showFloor) {
    const entry = models.get(state.activeId);
    if (entry) {
      const { center } = getWorldBox(entry.root);
      floorRefGroup.position.set(center.x, 0, center.z);
    }
    floorRefGroup.visible = true;
  } else {
    floorRefGroup.visible = false;
  }
  btnFloor.classList.toggle('active', state.showFloor);
}

function updateUI() {
  btnRoom.classList.toggle('active', state.mode === 'room');
  for (const el of listEl.querySelectorAll('.model-btn')) {
    el.classList.toggle('active', state.mode === 'solo' && el.dataset.id === state.activeId);
  }
  for (const [k, b] of Object.entries(modeBtns)) {
    b.classList.toggle('active', state.dragMode === k);
  }
  if (state.mode === 'room') {
    infoName.textContent = 'Вся детская комната';
    infoMeta.textContent = 'Открытый макет (передние стены и потолок скрыты) · 20 моделей';
    btnMotion.style.display = 'none';
  } else {
    const entry = models.get(state.activeId);
    if (entry) {
      const { size } = getWorldBox(entry.root);
      const cm = v => Math.round(v * 100);
      infoName.textContent = entry.meta.label;
      infoMeta.textContent = `Габариты: ${cm(size.x)} × ${cm(size.y)} × ${cm(size.z)} см` +
        (entry.meta.note ? ` · ${entry.meta.note}` : '');
      btnMotion.style.display = entry.meta.motion ? '' : 'none';
    }
  }
  if (state.dragMode === 'orbit') {
    hintEl.textContent = state.activeId === 'Rocking_Horse' && state.mode === 'solo'
      ? 'Тачпад: 1 палец — крутить · 2 пальца / щипок — приблизить · ↑↓←→ — покачать лошадку'
      : 'Тачпад: 1 палец — крутить · 2 пальца / щипок — приблизить · Shift + тянуть — сдвинуть';
  } else if (state.dragMode === 'move') {
    hintEl.textContent = 'Режим «Двигать модель»: тяни 1 пальцем, чтобы сдвинуть модель (Shift — вверх/вниз)';
  } else {
    hintEl.textContent = 'Режим «Крутить модель»: тяни 1 пальцем, чтобы повернуть саму модель вокруг оси';
  }
}

function selectModel(id, instant = false) {
  stopMotion(true);
  state.mode = 'solo';
  state.activeId = id;
  for (const [mid, entry] of models) {
    entry.root.visible = (mid === id);
  }
  for (const p of Object.values(shellParts)) p.visible = false;
  frameActive('34', instant);
  updateFloorRef();
  updateUI();
}

function selectWholeRoom() {
  stopMotion(true);
  state.mode = 'room';
  for (const entry of models.values()) entry.root.visible = true;
  if (shellParts.floor) shellParts.floor.visible = true;
  if (shellParts.wallsBack) shellParts.wallsBack.visible = true;
  if (shellParts.wallsFront) shellParts.wallsFront.visible = false;
  if (shellParts.ceiling) shellParts.ceiling.visible = false;
  frameActive('34', false);
  updateFloorRef();
  updateUI();
}

// 4. Сборка всех 20 моделей и оболочки из настоящих модулей игры
async function init() {
  await preloadAssets();

  // Вычисляем реальный объём света детской (и создаём чистую студийную буферную таблицу)
  roomLight = new RoomLight();
  floorAO();
  goldenLightBuf = roomLight.get('golden', MOODS.golden);
  studioLightBuf = new Float32Array(goldenLightBuf.length);
  for (let i = 0; i < studioLightBuf.length; i += 12) {
    // Мягкий ровный студийный свет (c0 = 0.22 + едва заметный верхне-передний градиент)
    for (let c = 0; c < 3; c++) {
      studioLightBuf[i + c * 4 + 0] = 0.22;
      studioLightBuf[i + c * 4 + 1] = 0.035;
      studioLightBuf[i + c * 4 + 2] = 0.055;
      studioLightBuf[i + c * 4 + 3] = 0.025;
    }
  }
  applyLightMode();

  // Оболочка комнаты для режима «Вся детская» (разделяем задние стены с окнами/обоями от передних!)
  const shellKits = Object.fromEntries(ROOMS.map(r => [r.id, new Kit()]));
  buildShell(shellKits);
  const nurseryShell = shellKits.nursery;
  const kFloor = new Kit(), kBack = new Kit(), kFront = new Kit(), kCeil = new Kit();
  const pushTo = (k, bin, g) => { if (!k.bins.has(bin)) k.bins.set(bin, []); k.bins.get(bin).push(g); };
  for (const [bin, list] of nurseryShell.bins) {
    for (const g of list) {
      g.computeBoundingBox();
      const b = g.boundingBox;
      const cx = (b.min.x + b.max.x) * 0.5;
      const cz = (b.min.z + b.max.z) * 0.5;
      if (bin === 'boards') {
        pushTo(kFloor, bin, g);
      } else if (bin === 'plaster' && b.min.y >= 3.17) {
        pushTo(kCeil, bin, g);
      } else if (cz > 6.25 || cx > -1.78) {
        // Южная и восточная ближние стены — скрыты в макете
        pushTo(kFront, bin, g);
      } else {
        pushTo(kBack, bin, g);
      }
    }
  }
  shellParts.floor = kFloor.build('пол', R);
  shellParts.wallsBack = kBack.build('стены_задние', R);
  shellParts.wallsFront = kFront.build('стены_передние', R);
  shellParts.ceiling = kCeil.build('потолок', R);
  for (const p of Object.values(shellParts)) {
    p.visible = false;
    scene.add(p);
  }

  // Собираем все статические предметы детской отдельными группами через onPart-хук buildNursery!
  const builtRaw = new Map();
  buildNursery(null, (name, fn) => {
    const k = new Kit();
    fn(k);
    // Убираем полупрозрачный декаль-тень коврика в соло-режиме (чтобы не торчал прямоугольник под ковром)
    k.bins.delete('rugShadow');
    const grp = k.build(name, R);
    builtRaw.set(name, { root: grp, live: null });
  });

  // Плафон ночника
  {
    const glow = { shade: [], flame: [] };
    nightLight(glow);
    const k = new Kit();
    k.add('china', glow.shade, [0.95, 0.93, 0.88]);
    builtRaw.set('Night_Lamp_Shade', { root: k.build('Night_Lamp_Shade', R), live: null });
  }

  // Интерактивные живые модели с настоящей физикой из игры!
  const horse = rockingHorseLive(R);
  builtRaw.set('Rocking_Horse', { root: horse.group, live: horse });

  const top = spinningTopLive(R);
  builtRaw.set('Spinning_Top', { root: top.group, live: top });

  const yula = yulaLive(R);
  builtRaw.set('Yula', { root: yula.group, live: yula });

  // Регистрируем в порядке каталога и строим кнопки списка слева
  for (const meta of CATALOG) {
    const item = builtRaw.get(meta.id);
    if (!item) continue;
    scene.add(item.root);
    models.set(meta.id, {
      root: item.root,
      restPos: item.root.position.clone(),
      restRot: item.root.rotation.clone(),
      meta,
      live: item.live,
    });

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'model-btn';
    btn.dataset.id = meta.id;
    btn.innerHTML = `<span>${meta.label}</span>` + (meta.motion ? `<span class="badge">▶ движение</span>` : '');
    btn.addEventListener('click', () => selectModel(meta.id, false));
    listEl.appendChild(btn);
  }

  // Начинаем сразу с Лошадки-качалки крупно в чистой студии!
  selectModel('Rocking_Horse', true);
  loadingEl.classList.add('gone');
  window.__inspectReady = true;
  window.__ready = true;
  window.__inspect = { selectModel, selectWholeRoom, state, frameActive };
}

// 5. Нативное управление тачпадом MacBook (1 палец = крутить, 2 пальца / щипок = зум, Shift = сдвиг)
let drag = null;
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('dragging');
  const isPan = e.button === 2 || e.shiftKey;
  drag = {
    id: e.pointerId,
    x: e.clientX, y: e.clientY,
    action: isPan ? 'pan' : state.dragMode,
    shift: e.shiftKey,
  };
  if (state.turntableOn && drag.action === 'orbit') {
    state.turntableOn = false;
    btnTurn.classList.remove('active');
  }
});

canvas.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag.x = e.clientX;
  drag.y = e.clientY;

  if (drag.action === 'orbit') {
    cam.goalAz -= dx * 0.0085;
    cam.goalEl = Math.max(-1.45, Math.min(1.50, cam.goalEl + dy * 0.0085));
  } else if (drag.action === 'pan') {
    const speed = cam.dist * 0.0014;
    const right = new THREE.Vector3(Math.cos(cam.az), 0, -Math.sin(cam.az));
    const up = new THREE.Vector3(0, 1, 0);
    cam.goalTarget.addScaledVector(right, -dx * speed);
    cam.goalTarget.addScaledVector(up, dy * speed);
  } else if (drag.action === 'move' && state.mode === 'solo') {
    const entry = models.get(state.activeId);
    if (entry) {
      const speed = cam.dist * 0.0016;
      const right = new THREE.Vector3(Math.cos(cam.az), 0, -Math.sin(cam.az));
      const fwd = new THREE.Vector3(-Math.sin(cam.az), 0, -Math.cos(cam.az));
      if (e.shiftKey) {
        entry.root.position.y -= dy * speed;
      } else {
        entry.root.position.addScaledVector(right, dx * speed);
        entry.root.position.addScaledVector(fwd, -dy * speed);
      }
      const { center } = getWorldBox(entry.root);
      cam.goalTarget.copy(center);
    }
  } else if (drag.action === 'rot' && state.mode === 'solo') {
    const entry = models.get(state.activeId);
    if (entry) {
      entry.root.rotation.y += dx * 0.011;
      entry.root.rotation.x += dy * 0.007;
    }
  }
});

const endDrag = e => {
  if (drag && e.pointerId === drag.id) {
    drag = null;
    canvas.classList.remove('dragging');
  }
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('contextmenu', e => e.preventDefault());

// Скролл двумя пальцами / щипок на тачпаде — плавное приближение и отдаление
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const k = e.ctrlKey ? 0.012 : 0.0018;
  const factor = Math.exp(e.deltaY * k);
  cam.goalDist = Math.max(0.14, Math.min(14.0, cam.goalDist * factor));
}, { passive: false });

// Клавиши стрелок — покачать и покрутить лошадку прямо с клавиатуры!
window.addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    keys.add(e.key);
    if (state.mode === 'solo' && state.activeId === 'Rocking_Horse') e.preventDefault();
  }
});
window.addEventListener('keyup', e => keys.delete(e.key));

// Кнопки панели
btnRoom.addEventListener('click', selectWholeRoom);

btnMotion.addEventListener('click', () => {
  const entry = models.get(state.activeId);
  if (!entry || !entry.meta.motion) return;
  if (state.motionOn) {
    stopMotion(true);
  } else {
    state.motionOn = true;
    state.motionT = 0;
    btnMotion.classList.add('active');
    btnMotion.textContent = '⏹ Остановить';
    if (entry.meta.motion === 'horse') entry.live.kick(0.95);
    else if (entry.meta.motion === 'top') entry.live.spin?.(1.0);
    else if (entry.meta.motion === 'yula') entry.live.kick?.(1.0);
  }
});

btnTurn.addEventListener('click', () => {
  state.turntableOn = !state.turntableOn;
  btnTurn.classList.toggle('active', state.turntableOn);
});

for (const [mode, btn] of Object.entries(modeBtns)) {
  btn.addEventListener('click', () => {
    state.dragMode = mode;
    updateUI();
  });
}

btnReset.addEventListener('click', () => {
  stopMotion(true);
  if (state.mode === 'solo') {
    const entry = models.get(state.activeId);
    if (entry) resetEntryPose(entry);
  } else {
    for (const entry of models.values()) resetEntryPose(entry);
  }
  frameActive('34', false);
});

for (const b of document.querySelectorAll('[data-angle]')) {
  b.addEventListener('click', () => {
    state.turntableOn = false;
    btnTurn.classList.remove('active');
    frameActive(b.dataset.angle, false);
  });
}

document.getElementById('btn-zoom-in').addEventListener('click', () => {
  cam.goalDist = Math.max(0.14, cam.goalDist * 0.76);
});
document.getElementById('btn-zoom-out').addEventListener('click', () => {
  cam.goalDist = Math.min(14.0, cam.goalDist * 1.30);
});

btnFloor.addEventListener('click', () => {
  state.showFloor = !state.showFloor;
  updateFloorRef();
});

btnWire.addEventListener('click', () => setWireframe(!state.wireframe));

btnBg.addEventListener('click', () => {
  state.darkBg = !state.darkBg;
  scene.background = (state.darkBg ? BG_DARK : BG_LIGHT).clone();
  btnBg.classList.toggle('active', state.darkBg);
  btnBg.textContent = state.darkBg ? 'Светлый фон' : 'Тёмный фон';
});

btnLight.addEventListener('click', () => {
  state.lightMode = state.lightMode === 'studio' ? 'estate' : 'studio';
  applyLightMode();
});

// Подгонка размера холста
function resize() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// 6. Главный цикл 60 FPS
let prev = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - prev) / 1000, 0.05);
  prev = now;
  G.uTime.value = now / 1000;

  if (state.turntableOn) {
    cam.goalAz += dt * 0.55;
  }

  // Живая физика активной модели
  if (state.mode === 'solo') {
    const entry = models.get(state.activeId);
    if (entry && entry.live) {
      if (entry.meta.motion === 'horse') {
        const up = keys.has('ArrowUp'), dn = keys.has('ArrowDown');
        const lt = keys.has('ArrowLeft'), rt = keys.has('ArrowRight');
        if (up || dn || lt || rt) {
          if (state.motionOn) {
            state.motionOn = false;
            btnMotion.classList.remove('active');
            btnMotion.textContent = '▶ Показать движение';
          }
          const push = (up ? 1 : 0) - (dn ? 1 : 0);
          const steer = (lt ? -1 : 0) + (rt ? 1 : 0);
          entry.live.pump(push, dt, steer);
        } else if (state.motionOn) {
          state.motionT += dt;
          const th = 0.18 * Math.sin(state.motionT * 2.55);
          const sy = 0.20 * Math.sin(state.motionT * 0.9);
          const sd = 0.024 * Math.sin(state.motionT * 1.275);
          entry.live.setAngle(th);
          entry.live.setSteer(sy, sd);
        } else {
          entry.live.update(dt);
        }
      } else if (entry.meta.motion === 'top') {
        if (state.motionOn) {
          state.motionT += dt;
          const g = entry.live.group;
          const prec = state.motionT * 2.2;
          g.rotation.set(Math.sin(prec) * 0.15, state.motionT * 13.0, Math.cos(prec) * 0.15);
        }
      } else if (entry.meta.motion === 'yula') {
        if (state.motionOn) {
          state.motionT += dt;
          entry.live.group.rotation.y = state.motionT * 11.0;
          entry.live.group.rotation.z = Math.sin(state.motionT * 3.1) * 0.035;
        }
      }
    }
  }

  // Плавное сглаживание камеры
  const k = 1 - Math.exp(-10 * dt);
  cam.target.lerp(cam.goalTarget, k);
  cam.az += (cam.goalAz - cam.az) * k;
  cam.el += (cam.goalEl - cam.el) * k;
  cam.dist += (cam.goalDist - cam.dist) * k;

  const ce = Math.cos(cam.el);
  camera.position.set(
    cam.target.x + cam.dist * ce * Math.sin(cam.az),
    cam.target.y + cam.dist * Math.sin(cam.el),
    cam.target.z + cam.dist * ce * Math.cos(cam.az),
  );
  camera.lookAt(cam.target);
  camera.near = Math.max(0.005, cam.dist * 0.015);
  camera.updateProjectionMatrix();

  // Ключевой свет мягко следует за камерой в студийном режиме, чтобы на каждом ракурсе текстуры и рельеф читались объёмно
  if (state.lightMode === 'studio') {
    const keyAz = cam.az + 0.55;
    keyLight.position.set(
      cam.target.x + 5.0 * Math.sin(keyAz),
      cam.target.y + 4.8,
      cam.target.z + 5.0 * Math.cos(keyAz),
    );
    keyLight.target.position.copy(cam.target);
    keyLight.target.updateMatrixWorld();
    G.uSunDir.value.copy(keyLight.position).sub(cam.target).normalize();
  }

  camera.updateMatrixWorld();
  if (!frame.head) frame.begin();
  frame.send(renderer, camera, keyLight, dummyLamps);
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);

init().catch(err => {
  console.error(err);
  loadingEl.textContent = 'Ошибка загрузки: ' + err.message;
});
