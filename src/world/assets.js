// Предзагрузка художественных ассетов (ботанические атласы с альфой и антикварные PBR-текстуры).
// Грузится параллельно под акварельной завесой (~60 мс локально); ботаника сразу получает coverage-preserving мипы.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ANISO } from './textures.js';
import { foliageTexAsync } from './flora-textures.js';
import { paintFrame } from '../core/util.js';

export const ASSETS = {
  blossoms: null,
  flower: null,
  leaf: null,
  vladimirskaya: null,
  shubinka: null,
  lyubskaya: null,
  weepingBirch1: null,
  weepingBirch2: null,
  weepingWillow: null,
  weepingWillow2: null,
  oldBark: null,
  meadowGrass: null,
  horizonForest: null,
  meadowTurf: null,
  walnut: null,
  oak: null,
  upholstery: null,
  cherryBark: null,
  rugDining: null,
  rugStudy: null,
  rugNursery: null,
  estateArt: null,
  letterPage: null,
  tableRunner: null,
  wallpaperNursery: null,
  rockingHorseGltf: null,
};

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Не удалось загрузить ${url}`));
    img.src = url;
  });
}

function imgToCanvas(img) {
  const cv = document.createElement('canvas');
  cv.width = img.naturalWidth || img.width;
  cv.height = img.naturalHeight || img.height;
  cv.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
  return cv;
}

function pbrTex(img, { srgb = true, repeat = [1, 1], wrapS = THREE.RepeatWrapping, wrapT = THREE.RepeatWrapping } = {}) {
  const t = new THREE.Texture(img);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = wrapS; t.wrapT = wrapT;
  t.repeat.set(repeat[0], repeat[1]);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = ANISO;
  t.needsUpdate = true;
  return t;
}

async function safeLoad(url) {
  try { return await loadImage(url); } catch (e) { console.warn(e.message); return null; }
}

/** Загрузить и подготовить все художественные текстуры перед сборкой сцены с плавной уступкой кадров заставке. */
export async function preloadAssets(onProgress) {
  const urls = {
    blossoms: './assets/cherry-blossoms.webp',
    flower: './assets/cerasus.webp',
    leaf: './assets/cerasus-leaf.webp',
    vladimirskaya: './assets/vladimirskaya.webp',
    shubinka: './assets/shubinka.webp',
    lyubskaya: './assets/lyubskaya.webp',
    weepingBirch1: './assets/weeping-birch-1.webp',
    weepingBirch2: './assets/weeping-birch-2.webp',
    weepingWillow: './assets/weeping-willow.webp',
    weepingWillow2: './assets/weeping-willow-2.webp',
    oldBark: './assets/old-bark.webp',
    meadowGrass: './assets/meadow-grass.webp',
    horizonForest: './assets/horizon-forest.webp',
    meadowTurf: './assets/meadow-turf.jpg',
    walA: './assets/walnut-albedo.jpg',
    walN: './assets/walnut-normal.jpg',
    walR: './assets/walnut-rough.jpg',
    oakA: './assets/oak-albedo.jpg',
    oakN: './assets/oak-normal.jpg',
    oakR: './assets/oak-rough.jpg',
    uphA: './assets/upholstery-albedo.jpg',
    uphN: './assets/upholstery-normal.jpg',
    cbA: './assets/cherry-bark-albedo.jpg',
    cbN: './assets/cherry-bark-normal.jpg',
    cbR: './assets/cherry-bark-rough.jpg',
    rugDining: './assets/rug-dining.webp',
    rugStudy: './assets/rug-study.webp',
    rugNursery: './assets/rug-nursery.webp',
    estateArt: './assets/estate-watercolor.webp',
    letterPage: './assets/letter-page.webp',
    tableRunner: './assets/table-runner.webp',
    wallpaperNursery: './assets/wallpaper-nursery.webp',
  };
  const gltfPromise = new GLTFLoader()
    .loadAsync('./assets/rocking-horse.glb')
    .catch(e => { console.warn(e?.message || e); return null; });
  const entries = await Promise.all(Object.entries(urls).map(async ([k, u]) => [k, await safeLoad(u)]));
  const im = Object.fromEntries(entries);
  ASSETS.rockingHorseGltf = await gltfPromise;
  onProgress?.(.06); await paintFrame();

  const steps = [
    ['blossoms', .30, [4, 2], .075],
    ['flower', .35, [1, 1], .080],
    ['leaf', .35, [1, 1], .082],
    ['vladimirskaya', .40, [1, 1], .095],
    ['shubinka', .40, [1, 1], .108],
    ['lyubskaya', .40, [1, 1], .118],
    ['weepingBirch1', .30, [1, 1], .128],
    ['weepingBirch2', .30, [1, 1], .138],
    ['weepingWillow', .32, [1, 1], .148],
    ['weepingWillow2', .32, [1, 1], .156],
    ['meadowGrass', .30, [4, 1], .166],
  ];
  for (const [key, alphaTest, tiles, p] of steps) {
    if (im[key]) ASSETS[key] = await foliageTexAsync(imgToCanvas(im[key]), { alphaTest, tiles });
    onProgress?.(p); await paintFrame();
  }
  if (im.oldBark) ASSETS.oldBark = pbrTex(im.oldBark);
  if (im.horizonForest) {
    ASSETS.horizonForest = pbrTex(im.horizonForest, { srgb: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping });
  }
  if (im.meadowTurf) ASSETS.meadowTurf = { map: pbrTex(im.meadowTurf, { srgb: true }) };
  if (im.walA) {
    ASSETS.walnut = {
      map: pbrTex(im.walA, { srgb: true, repeat: [1.15, 1.15] }),
      normalMap: im.walN ? pbrTex(im.walN, { srgb: false, repeat: [1.15, 1.15] }) : null,
      roughnessMap: im.walR ? pbrTex(im.walR, { srgb: false, repeat: [1.15, 1.15] }) : null,
    };
  }
  if (im.oakA) {
    ASSETS.oak = {
      map: pbrTex(im.oakA, { srgb: true, repeat: [1.15, 1.15] }),
      normalMap: im.oakN ? pbrTex(im.oakN, { srgb: false, repeat: [1.15, 1.15] }) : null,
      roughnessMap: im.oakR ? pbrTex(im.oakR, { srgb: false, repeat: [1.15, 1.15] }) : null,
    };
  }
  if (im.uphA) {
    ASSETS.upholstery = {
      map: pbrTex(im.uphA, { srgb: true, repeat: [1.35, 1.35] }),
      normalMap: im.uphN ? pbrTex(im.uphN, { srgb: false, repeat: [1.35, 1.35] }) : null,
    };
  }
  if (im.cbA) {
    ASSETS.cherryBark = {
      map: pbrTex(im.cbA, { srgb: true, repeat: [1, 1] }),
      normalMap: im.cbN ? pbrTex(im.cbN, { srgb: false, repeat: [1, 1] }) : null,
      roughnessMap: im.cbR ? pbrTex(im.cbR, { srgb: false, repeat: [1, 1] }) : null,
    };
  }
  if (im.rugDining) ASSETS.rugDining = pbrTex(im.rugDining, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  if (im.rugStudy) ASSETS.rugStudy = pbrTex(im.rugStudy, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  if (im.rugNursery) ASSETS.rugNursery = pbrTex(im.rugNursery, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  if (im.estateArt) ASSETS.estateArt = pbrTex(im.estateArt, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  if (im.letterPage) ASSETS.letterPage = pbrTex(im.letterPage, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  if (im.tableRunner) ASSETS.tableRunner = pbrTex(im.tableRunner, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  if (im.wallpaperNursery) ASSETS.wallpaperNursery = pbrTex(im.wallpaperNursery, { srgb: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  return ASSETS;
}
