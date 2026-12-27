// У карт каждой поверхности одна развёртка. Цвет хранится в sRGB, рельеф и шероховатость линейные.
import * as THREE from 'three';
import { std } from '../render/shading.js';
import { ANISO, laceEdge, linen } from '../world/textures.js';
import { centroidMaterial } from './kit.js';

function texture(name, suffix = '', tile = true) {
  const t = new THREE.TextureLoader().load(new URL(`../../assets/seni-${name}${suffix}.webp`, import.meta.url).href);
  t.colorSpace = suffix ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = ANISO;
  return t;
}

function surface(name, roughness, strength, tile = true) {
  return std({
    map: texture(name, '', tile), normalMap: texture(name, '-n', tile), normalScale: new THREE.Vector2(...strength),
    roughness, vertexColors: true, side: THREE.DoubleSide,
  }, { room: true });
}

// Одна программа для вощёного ореха, старого дуба и крашеной сосны.
// Окна дают мягкий блик непосредственно на старой отделке.
function timber(name, relief, filter = .26) {
  const material = std({
    map: texture(name), normalMap: texture(name, '-n'), roughnessMap: texture(name, '-r'),
    normalScale: new THREE.Vector2(relief, relief), vertexColors: true, side: THREE.DoubleSide,
  }, {
    room: true, gloss: true, uniforms: { uGrainFilter: { value: filter } },
    fPars: /* glsl */`
      uniform float uGrainFilter;
      // Добавляем дисперсию наклонов волокон к квадрату ширины лепестка GGX.
      float specAA(float r, vec2 slope) {
        vec2 x = dFdx(slope), y = dFdy(slope);
        float variance = min(.06, .32 * (dot(x, x) + dot(y, y)));
        return sqrt(sqrt(r*r*r*r + variance));
      }`,
  });
  // До frame.adopt() три выборки получают один эллипс фильтрации.
  // На скользящем луче учитываем и площадь, и длину вытянутого отпечатка.
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`
        vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv);
        vec2 size = vec2(textureSize(map, 0));
        float area = abs(dx.x * dy.y - dx.y * dy.x) * size.x * size.y;
        float major = max(length(dx * size), length(dy * size));
        float low = max(smoothstep(.85, 4.5, area), smoothstep(3., 13., major));
        float radius = 1. + uGrainFilter * low;
        vec2 sx = dx * radius, sy = dy * radius;
        diffuseColor *= textureGrad(map, vMapUv, sx, sy);
      `)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        float roughnessFactor = roughness * textureGrad(roughnessMap, vRoughnessMapUv, sx, sy).g;
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */`{
        vec3 grain = textureGrad(normalMap, vNormalMapUv, sx, sy).xyz * 2. - 1.;
        grain.xy *= normalScale * (1. - .48 * low);
        normal = normalize(tbn * grain);
        roughnessFactor = specAA(max(.32, roughnessFactor), grain.xy);
      }`);
    compile(shader);
  };
  return material;
}

// Латунь на коже. У кромки пряжки центр пикселя может лежать за
// пределами грани. Берём нормаль внутри покрытия MSAA и расширяем
// блик там, где на один пиксель приходится заметная часть скругления.
function agedBrass() {
  const material = std({ vertexColors: true, metalness: .83, roughness: .68 }, {
    room: true, gloss: true,
    fNormal: /* glsl */`{
      vec3 dx = dFdx(normal), dy = dFdy(normal);
      float variance = min(.28, .36 * (dot(dx, dx) + dot(dy, dy)));
      roughnessFactor = sqrt(sqrt(pow(roughnessFactor, 4.) + variance));
    }`,
  });
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    compile(shader);
    for (const stage of ['vertexShader', 'fragmentShader'])
      shader[stage] = shader[stage].replace('varying vec3 vNormal;', 'centroid varying vec3 vNormal;');
  };
  return material;
}

// На гребне видимой грани сглаженная нормаль иногда уходит за касательную.
// Мягко возвращаем её к свету со стороны глаза, сохраняя объём складки.
const fabricRim = /* glsl */`{
  vec3 eye = normalize(vViewPosition);
  float facing = dot(normal, eye);
  normal = normalize(normal + eye * max(0., .31 - facing) * (1. - smoothstep(.01, .31, facing)));
}`;

// Один раппорт ткани на оборот купола. Когда ширина складки на экране
// приближается к двум пикселям, её полутон плавно сливается с соседним.
function parasolSilk() {
  return centroidMaterial('seniSilk', std({
    map: linen().map, roughness: .84, vertexColors: true,
  }, {
    room: true, glow: { back: .16, fwd: .14, pow: 3 },
    vUv: 'uv * vec2(1., 5.)',
    fNormal: fabricRim,
    fColor: /* glsl */`{
      float fold = vMapUv.x * 8.;
      float detail = 1. - smoothstep(.14, .56, fwidth(fold));
      diffuseColor.rgb *= 1.18 * (1. + .22 * detail * cos(6.2831853 * fold));
    }`,
  }));
}

// Имя задаёт порядок отрисовки прозрачной каймы и отключает тень в Kit.
// Ключ — сам материал, поэтому кружево пелерины сохраняет свою программу.
let laceMaterial;
export function parasolLace() {
  return laceMaterial ??= centroidMaterial('pillowLace', std({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .93,
    vertexColors: true, color: 0xfffcf6,
  }, {
    room: true, glow: { back: .48, fwd: .38, pow: 2.2 }, fNormal: fabricRim,
    uniforms: { uLace: { value: laceEdge() } },
    vPars: 'centroid varying vec2 vLace; varying vec2 vGrid;',
    vMain: 'vLace = uv; vGrid = uv;',
    fPars: 'centroid varying vec2 vLace; varying vec2 vGrid; uniform sampler2D uLace;',
    // Цвет берём внутри покрытия, производные — по непрерывной сетке.
    fColor: 'diffuseColor *= textureGrad(uLace, vLace, 1.55 * dFdx(vGrid), 1.55 * dFdy(vGrid));',
  }));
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

// Цветные литографии XIX века, общественное достояние (Wikimedia Commons).
// Л. Бишебуа, 1846–1847, File:Kreml_19vek.jpg. Паспарту и подпись добавлены.
// Köhler’s Medizinal-Pflanzen, табл. 36 и 43, сканы BHL на Flickr 7118319535 и 7118321853.
const print = (name, color) => std({ map: texture(name, '', false), color, roughness: .94 }, { room: true });

export function createSeniMaterials(tex, matrix) {
  return {
    seniMirror: ovalMirror(tex, matrix),
    // У сосны плотнее волокна поперёк доски. Расширяем фильтр только
    // при уменьшении, чтобы вблизи сохранялся след кисти.
    seniPanel: timber('panel', .70, 1.75),
    seniWood: timber('wood', .92),
    seniOak: timber('oak', 1.08),
    seniBrass: agedBrass(),
    seniSilk: parasolSilk(),
    seniEngraving: print('engraving', 0xfffbf8),
    seniCherry: print('wall-cherry', 0xe5efff),
    seniRaspberry: print('wall-raspberry', 0xe5efff),
    seniLinen: surface('linen', .92, [.65, .65]),
    seniFringe: std({
      map: texture('fringe', '', false), vertexColors: true, roughness: .94,
      transparent: true, depthWrite: false, alphaTest: .015, side: THREE.DoubleSide, forceSinglePass: true,
    }, { room: true, glow: { back: .34, fwd: .28, pow: 2.8 } }),
    seniHide: surface('hide', .49, [.5, .5]),
    seniWicker: surface('wicker', .76, [.84, .84]),
    seniStraw: surface('straw', .80, [.5, .8]),
    seniMat: surface('mat', .96, [.72, .72], false),
  };
}
