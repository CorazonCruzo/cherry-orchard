// Фактуры сеней. У всех пар карт одинаковая раскладка и одна программа освещения.
import * as THREE from 'three';
import { std } from '../render/shading.js';
import { ANISO } from '../world/textures.js';

function surface(name, roughness, strength, tile = true) {
  const load = normal => {
    const url = new URL(`../../assets/seni-${name}${normal ? '-n' : ''}.webp`, import.meta.url);
    const t = new THREE.TextureLoader().load(url.href);
    t.colorSpace = normal ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = ANISO;
    return t;
  };
  return std({
    map: load(false), normalMap: load(true), normalScale: new THREE.Vector2(...strength),
    roughness, vertexColors: true, side: THREE.DoubleSide,
  }, { room: true });
}

// Фильтруем отражённый HDR в сжатом диапазоне. Два повёрнутых кольца
// растягиваются вдоль экранных производных, особенно при взгляде от двери.
function ovalMirror(tMirror, uMirrorM) {
  return std({ metalness: 1, roughness: .04 }, {
    room: true, uniforms: { tMirror, uMirrorM },
    vPars: 'varying vec2 vOval; varying vec4 vClip; uniform mat4 uMirrorM;',
    vMain: 'vOval = uv * 2. - 1.; vClip = uMirrorM * modelMatrix * vec4(position, 1.);',
    fPars: /* glsl */`
      uniform sampler2D tMirror;
      varying vec2 vOval; varying vec4 vClip;
      vec3 silver(vec2 p) {
        vec3 c = texture2D(tMirror, clamp(p, .003, .997)).rgb;
        if (any(isnan(c)) || any(isinf(c))) return vec3(0.);
        c = clamp(c, 0., 7.);
        return c / (1. + dot(c, vec3(.2126, .7152, .0722)) * .32);
      }`,
    fEnd: /* glsl */`{
      vec2 p = .5 + .5 * vClip.xy / max(vClip.w, 1e-4);
      float r = length(vOval), fw = max(.002, fwidth(r));
      float bevel = smoothstep(.914-fw, .937+fw, r) * (1. - smoothstep(.978-fw, 1.+fw, r));
      // Шлифованный скос слегка сдвигает отражение и ловит свет у кромки.
      p += (p-.5) * .021 * bevel;
      vec2 dx = dFdx(p), dy = dFdy(p);
      float rad = mix(.68, 1., smoothstep(.0016, .0038, max(length(dx),length(dy))));
      vec2 x = dx * rad * .022 / max(.022, length(dx));
      vec2 y = dy * rad * .022 / max(.022, length(dy));
      vec3 a = .16 * silver(p);
      a += .11 * (silver(p+.25*x+.10*y) + silver(p-.10*x+.25*y)
                + silver(p-.25*x-.10*y) + silver(p+.10*x-.25*y));
      a += .05 * (silver(p+.53*x+.11*y) + silver(p+.30*x+.45*y)
                + silver(p-.11*x+.53*y) + silver(p-.45*x+.30*y)
                + silver(p-.53*x-.11*y) + silver(p-.30*x-.45*y)
                + silver(p+.11*x-.53*y) + silver(p+.45*x-.30*y));
      vec3 c = a / max(.12, 1. - dot(a, vec3(.2126,.7152,.0722)) * .32);
      float patina = smoothstep(.964-fw, .998+fw, r) * (.18 + .32 * rn(vOval*126.));
      vec3 light = roomE(inverseTransformDirection(normal, viewMatrix));
      float shine = .014 + bevel * (.085 + .06 * vOval.y);
      outgoingLight = mix(c * vec3(.89,.915,.90), .07 * light, patina) + shine * light;
    }`,
  });
}

export function createSeniMaterials(tex, matrix) {
  return {
    seniMirror: ovalMirror(tex, matrix),
    seniPanel: surface('panel', .62, [.53, .53]),
    seniLinen: surface('linen', .92, [.65, .65]),
    seniHide: surface('hide', .49, [.5, .5]),
    seniStraw: surface('straw', .80, [.5, .8]),
    seniMat: surface('mat', .93, [.85, .85], false),
  };
}
