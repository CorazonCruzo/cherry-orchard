// Карты цвета и рельефа используют одну развёртку. Размер раппорта батиста
// и одеяла задан в метрах, у пледа весь путь от кромки до кромки занимает V=0…1.
import * as THREE from 'three';
import { std } from '../render/shading.js';
import { ANISO } from '../world/textures.js';
import { R } from './materials.js';

function texture(url, colorSpace, repeat, wrapT = THREE.RepeatWrapping) {
  const t = new THREE.TextureLoader().load(url.href);
  t.colorSpace = colorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = ANISO;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = wrapT;
  t.repeat.setScalar(repeat);
  return t;
}

export function createBedMaterials() {
  const linen = [
    texture(new URL('../../assets/bed-linen.webp', import.meta.url), THREE.SRGBColorSpace, 2),
    texture(new URL('../../assets/bed-linen-n.webp', import.meta.url), THREE.NoColorSpace, 2),
  ];
  const quilt = [
    texture(new URL('../../assets/bed-quilt.webp', import.meta.url), THREE.SRGBColorSpace, 1 / .58),
    texture(new URL('../../assets/bed-quilt-n.webp', import.meta.url), THREE.NoColorSpace, 1 / .58),
  ];
  const wool = [
    texture(new URL('../../assets/bed-throw.webp', import.meta.url), THREE.SRGBColorSpace, 1, THREE.ClampToEdgeWrapping),
    texture(new URL('../../assets/bed-throw-n.webp', import.meta.url), THREE.NoColorSpace, 1, THREE.ClampToEdgeWrapping),
  ];
  const sprig = texture(new URL('../../assets/bed-sprig.webp', import.meta.url), THREE.SRGBColorSpace, 1, THREE.ClampToEdgeWrapping);
  sprig.wrapS = THREE.ClampToEdgeWrapping;

  // Одна программа для четырёх тканей. Вышивка остаётся в координатах
  // наволочки, поверх её цвета и складок. Свет на ворсе берём из комнаты.
  function fabric([map, normalMap], relief, gain, nap, embroidered = false) {
    const material = std({
      map, normalMap, normalScale: new THREE.Vector2(relief, relief),
      vertexColors: true, roughness: .9, side: THREE.DoubleSide,
    }, {
      room: true, glow: { back: .28, fwd: .18, pow: 2.7 },
      uniforms: {
        uSprig: { value: embroidered }, tThread: { value: sprig },
        uGround: { value: new THREE.Color('#91b0b0') },
        uClothGain: { value: gain }, uNap: { value: nap },
      },
      fPars: 'uniform bool uSprig; uniform sampler2D tThread; uniform vec3 uGround; uniform float uClothGain, uNap;',
      fEnd: /* glsl */`{
        vec3 sun = gR.yzw + gG.yzw + gB.yzw;
        float facing = dot(inverseTransformDirection(normal, viewMatrix), sun) / max(length(sun), .0001);
        float rim = 1. - saturate(dot(normal, geometryViewDir));
        vec3 sky = roomE(vec3(0.)) * RECIPROCAL_PI;
        outgoingLight += sky * diffuseColor.rgb * (vec3(.03, .08, .16)
          + .52 * smoothstep(-.36, .96, facing) + uNap * rim * rim);
      }`,
    });
    // При уменьшении ткани расширяем область фильтрации цвета и нормали
    // вместе. Подменяем обе выборки до раскрытия вставок в frame.adopt().
    const compile = material.onBeforeCompile;
    material.onBeforeCompile = shader => {
      const color = /* glsl */`
        vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv);
        float area = abs(dx.x * dy.y - dx.y * dy.x) * 1024. * 1024.;
        float footprint = 1. + .77 * smoothstep(1.55, 6., area);
        vec2 sx = dx * footprint, sy = dy * footprint;
        diffuseColor *= textureGrad(map, vMapUv, sx, sy);
        diffuseColor.rgb *= uClothGain;
        if (uSprig) {
          vec2 p = vec2(.65, .39) + vMapUv * .5 * vec2(4.55, -6.825);
          vec4 thread = texture2D(tThread, p);
          diffuseColor.rgb *= mix(vec3(1.), thread.rgb / uGround, thread.a);
        }
      `;
      const normal = /* glsl */`{
        vec3 yarn = textureGrad(normalMap, vNormalMapUv, sx, sy).xyz * 2. - 1.;
        normal = normalize(tbn * vec3(yarn.xy * normalScale, yarn.z));
      }`;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <map_fragment>', color)
        .replace('#include <normal_fragment_maps>', normal);
      compile(shader);
    };
    return material;
  }
  return {
    wood_bed: R.wood_bed,
    cloth_bed: fabric(linen, .88, 1.22, .22),
    cloth_sprig: fabric(linen, .88, 1.22, .22, true),
    cloth_quilt: fabric(quilt, .84, 1.16, .25),
    bedThrow: fabric(wool, .92, 1.03, .42),
    // Тот же ажур есть в сенях. Оттенок детского кружева задают вершины.
    pillowLace: R.pillowLace,
  };
}
