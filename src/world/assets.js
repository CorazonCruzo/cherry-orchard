// Предзагрузка художественных ассетов (ботанические атласы с альфой и антикварные PBR-текстуры).
// Грузится параллельно под акварельной завесой (~60 мс локально); ботаника сразу получает coverage-preserving мипы.
import * as THREE from 'three';
import { ANISO } from './textures.js';
import { foliageTex } from './flora-textures.js';

export const ASSETS = {
  blossoms: null,
  sprays: null,
  birch: null,
  linden: null,
  meadowGrass: null,
  horizonForest: null,
  meadowTurf: null,
  walnut: null,
  oak: null,
  upholstery: null,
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

/** Загрузить и подготовить все художественные текстуры перед сборкой сцены. */
export async function preloadAssets() {
  const urls = {
    blossoms: './assets/cherry-blossoms.webp',
    sprays: './assets/cherry-sprays.webp',
    birch: './assets/birch-foliage.webp',
    linden: './assets/linden-foliage.webp',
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
  };
  const entries = await Promise.all(Object.entries(urls).map(async ([k, u]) => [k, await safeLoad(u)]));
  const im = Object.fromEntries(entries);

  if (im.blossoms) ASSETS.blossoms = foliageTex(imgToCanvas(im.blossoms), { alphaTest: .30, tiles: [4, 2] });
  if (im.sprays) ASSETS.sprays = foliageTex(imgToCanvas(im.sprays), { alphaTest: .30, tiles: [4, 2] });
  if (im.birch) ASSETS.birch = foliageTex(imgToCanvas(im.birch), { alphaTest: .30, tiles: [4, 1] });
  if (im.linden) ASSETS.linden = foliageTex(imgToCanvas(im.linden), { alphaTest: .32, tiles: [4, 1] });
  if (im.meadowGrass) ASSETS.meadowGrass = foliageTex(imgToCanvas(im.meadowGrass), { alphaTest: .30, tiles: [4, 1] });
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
  return ASSETS;
}
