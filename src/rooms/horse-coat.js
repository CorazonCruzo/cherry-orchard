// Художественные материалы музейной лошадки-качалки конца XIX века (F. H. Ayres / русская усадебная детская):
// — живописная антикварная роспись «серая в яблоках» (перламутровые яблоки в нежной жемчужно-грифельной дымке
//   по крупу, бокам и плечам, тёплая слоновая кость на лебединой шее и голове, «серые чулочки» к бабкам и бархатная мордочка),
// — натуральный расчёсанный шелковистый конский волос для многослойной гривы, чёлки и пышного хвоста,
// — глубокий гранатово-малиновый бархат попоны с мягким ворсовым отливом,
// — тканый золотой галун, стёганая коньячная кожа седла, роговые копыта и усадебные полозья с патиной.
import * as THREE from 'three';
import { std, phys } from '../render/shading.js';
import { linen, dataTex, normalFrom } from '../world/textures.js';
import { tileNoise, clamp } from '../core/util.js';

const memo = {};
const once = (k, f) => (memo[k] ??= f());
const v2 = (a, b) => new THREE.Vector2(a, b);

/** Бесшовная шелковистая текстура натурального расчёсанного льняного конского волоса вдоль V (без ряби!). */
function silkHairTex() {
  return once('silkHairTex', () => {
    const w = 512, h = 512;
    const coarse = tileNoise(w, h, 18, 2, 3, 701, .55);
    const strand = tileNoise(w, h, 44, 3, 3, 709, .50);
    const micro  = tileNoise(w, h, 88, 5, 2, 719, .42);
    const col = new Uint8Array(w * h * 4);
    const H = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const vy = y / h;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const ux = x / w;
        // Мягкие расчёсанные пряди натурального конского волоса с лёгким волновым переливом
        const lockWave = .5 + .5 * Math.sin(ux * Math.PI * 16 + Math.sin(vy * Math.PI * 2) * 1.15);
        const fineWave = .5 + .5 * Math.sin(ux * Math.PI * 38 + vy * Math.PI * 2);
        const s = coarse[i] * .34 + strand[i] * .32 + micro[i] * .12 + lockWave * .14 + fineWave * .08;
        const shade = .80 + .28 * s;
        // Тёплый антикварный льняной шёлк (медово-пшеничные углубления и светло-кремовые блики)
        const o = i * 4;
        col[o]     = clamp(246 * shade, 0, 255);
        col[o + 1] = clamp(235 * shade * (.965 + .045 * s), 0, 255);
        col[o + 2] = clamp(210 * shade * (.920 + .095 * s), 0, 255);
        col[o + 3] = 255;
        H[i] = s * .78 + lockWave * .22;
      }
    }
    return {
      map: dataTex(col, w, h, { srgb: true, repeat: [1, 1] }),
      normalMap: normalFrom(H, w, h, .52),
    };
  });
}

/**
 * Набор материалов лошадки-качалки. Подключается прямо в rockingHorseLive() поверх R,
 * не затрагивая общий модуль materials.js.
 */
export function horseCoatMaterials() {
  return once('horseCoatMaterials', () => {
    const l = linen();
    const hair = silkHairTex();

    // 1. Антикварная музейная роспись «серая в яблоках» по левкасу (F. H. Ayres / русская усадебная качалка):
    // выразительные мягкие жемчужные «яблоки» в серебристо-грифельной дымке по крупу, бёдрам, бокам и плечам,
    // тёплая сатиновая слоновая кость на лебединой шее, груди и лбу, деликатные «серые чулочки» к бабкам и бархатная мордочка.
    const horseCoat = phys({
      color: 0xffffff,
      roughness: .47,
      clearcoat: .26,
      clearcoatRoughness: .32,
      envMapIntensity: .90,
      vertexColors: true,
    }, {
      room: true,
      gloss: true,
      glow: { back: .16, fwd: .12, pow: 2.8 },
      vPars: 'varying vec3 vObj;',
      vMain: 'vObj = position;',
      fPars: /* glsl */`
        varying vec3 vObj;
        vec2 hcHash2(vec2 p) {
          vec2 q = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
          return fract(sin(q) * 43758.5453);
        }
        // Органическая живописная сетка «яблок» (мягкие округлые жемчужные центры с дымчатой окантовкой)
        vec2 hcDappleCell(vec2 p) {
          vec2 n = floor(p), f = fract(p);
          float d1 = 8., d2 = 8.;
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 o = .17 + .66 * hcHash2(n + g);
              vec2 r = g + o - f;
              float d = length(r);
              if (d < d1) { d2 = d1; d1 = d; }
              else if (d < d2) { d2 = d; }
            }
          }
          return vec2(d1, d2 - d1);
        }
      `,
      fColor: /* glsl */`{
        // Анатомическая развёртка боков без швов и растяжений вдоль спины и крупа
        float side = vObj.x >= 0. ? 1. : -1.;
        float midBody = 1. - smoothstep(.20, .34, abs(vObj.z));
        float arcAngle = atan(vObj.y - .580, abs(vObj.x) + .026);
        float sY = mix(vObj.y, .580 + .112 * arcAngle, .52 * midBody);
        vec2 pBase = vec2(vObj.z + side * .026, sY + side * .014);

        // Лёгкое живописное смещение мазка (антикварная ручная роспись губкой по левкасу)
        vec2 warp = vec2(
          rn(pBase * 10.5 + vec2(2.1, 5.7)) - .5,
          rn(pBase * 10.5 + vec2(8.4, 1.9)) - .5
        ) * .026;
        vec2 p = pBase + warp;

        // Две соразмерные шкалы нежных округлых яблок (чуть крупнее на крупе, нежнее на плече и боку)
        vec2 cLarge = hcDappleCell(p * vec2(15.5, 17.0) + vec2(1.4, 3.2));
        vec2 cFine  = hcDappleCell(p * vec2(23.5, 25.0) + vec2(7.3, 2.1));

        float pearlL = smoothstep(.52, .12, cLarge.x);
        float haloL  = smoothstep(.18, .58, cLarge.x) * (1. - smoothstep(.58, .86, cLarge.x));
        float pearlF = smoothstep(.50, .12, cFine.x);
        float haloF  = smoothstep(.18, .56, cFine.x) * (1. - smoothstep(.56, .84, cFine.x));

        float isShoulder = smoothstep(.02, .15, vObj.z);
        float pearl = mix(pearlL, pearlL * .55 + pearlF * .45, isShoulder * .68);
        float halo  = mix(haloL,  haloL  * .55 + haloF  * .45, isShoulder * .68);

        // Анатомические зоны «яблок» под новые благородные пропорции корпуса
        vec2 dCroup  = (vec2(vObj.z, sY) - vec2(-.215, .600)) / vec2(.135, .128);
        vec2 dThigh  = (vec2(vObj.z, sY) - vec2(-.215, .490)) / vec2(.105, .100);
        vec2 dShldr  = (vec2(vObj.z, sY) - vec2( .155, .575)) / vec2(.098, .104);
        vec2 dFlank  = (vec2(vObj.z, sY) - vec2(-.015, .530)) / vec2(.170, .072);

        float envCroup = exp(-dot(dCroup, dCroup));
        float envThigh = exp(-dot(dThigh, dThigh)) * .84;
        float envShldr = exp(-dot(dShldr, dShldr)) * .82;
        float envFlank = exp(-dot(dFlank, dFlank)) * .52;
        float env = clamp(max(max(envCroup, envThigh), max(envShldr, envFlank)), 0., 1.);

        // Чистая тёплая слоновая кость на лебединой шее, передней груди, мордочке и нижнем животе
        float notNeck  = 1. - smoothstep(.695, .775, vObj.y);
        float notFront = 1. - smoothstep(.225, .295, vObj.z);
        float notChest = 1. - (1. - smoothstep(.022, .072, abs(vObj.x))) * smoothstep(.10, .23, vObj.z);
        float notBelly = smoothstep(.425, .495, vObj.y);
        float mask = env * notNeck * notFront * notChest * notBelly;

        // Тёплая живая кисть антикварного левкаса (без шума и ряби)
        float brush = rn(vObj.zy * 7.5 + vObj.x * 5.) * .6 + rn(vObj.xz * 15.) * .4;
        float mist = rn(pBase * 22.) * .55 + rn(pBase * 48. + 3.7) * .45;
        vec3 ivory = diffuseColor.rgb * (.962 + .065 * brush);

        // Живописная жемчужно-грифельная сетка и светящиеся перламутровые яблоки (читаемы и в дневном свете!)
        vec3 doveMist  = ivory * vec3(.725, .736, .772);
        vec3 silverNet = ivory * vec3(.635, .650, .692);
        vec3 pearlGlow = ivory * vec3(1.078, 1.070, 1.046);

        vec3 col = mix(ivory, doveMist, mask * (.48 + .24 * mist));
        col = mix(col, silverNet, halo * mask * .70);
        col = mix(col, pearlGlow, pearl * mask * .76);

        // Деликатные антикварные «серые чулочки» к путовым суставам и венчикам
        float stocking = (1. - smoothstep(.138, .385, vObj.y)) * smoothstep(.05, .20, abs(vObj.z));
        col = mix(col, col * vec3(.74, .735, .752), stocking * .46);

        // Нежный бархатистый жемчужно-розоватый оттенок на мягкой мордочке (q ≈ 0.80..1.00)
        float muzzle = smoothstep(.420, .505, vObj.z) * smoothstep(.71, .84, vObj.y) * (1. - smoothstep(.86, .94, vObj.y));
        col = mix(col, col * vec3(.86, .815, .805), muzzle * .38);

        diffuseColor.rgb = col;
      }`,
      fRough: 'roughnessFactor = clamp(.45 + .07 * rn(vObj.zy * 9. + vObj.x * 6.), .36, .60);',
    });

    // 2. Натуральный расчёсанный льняной конский волос (грива, чёлка, пышный хвост)
    const horseHair = std({
      map: hair.map,
      normalMap: hair.normalMap,
      normalScale: v2(.40, .40),
      roughness: .66,
      side: THREE.DoubleSide,
      vertexColors: true,
    }, {
      room: true,
      glow: { back: .24, fwd: .16, pow: 2.5 },
      vPars: 'varying vec2 vHairUv;',
      vMain: 'vHairUv = uv;',
      fPars: 'varying vec2 vHairUv;',
      fColor: /* glsl */`{
        // Тёплая глубина в корнях прядей и светлый шёлковый перелив к волнистым кончикам
        float rootShade = mix(.82, 1.04, smoothstep(.0, .38, vHairUv.y));
        float tipLight  = mix(1.0, 1.07, smoothstep(.60, 1.0, vHairUv.y));
        float fw = max(fwidth(vHairUv.x), .01);
        float sheenBand = (.5 + .5 * sin(vHairUv.x * 22.0 + vHairUv.y * 2.4)) * (1. - smoothstep(.12, .45, fw));
        diffuseColor.rgb *= rootShade * tipLight * (.94 + .11 * sheenBand);
      }`,
      fEnd: /* glsl */`{
        // Живой шёлковый отлив конского волоса по изгибам локонов
        vec3 Vv = normalize(vViewPosition);
        float rim = pow(1. - clamp(abs(dot(Vv, normal)), 0., 1.), 2.1);
        outgoingLight += diffuseColor.rgb * vec3(.16, .14, .105) * rim * (.50 + .50 * vHairUv.y);
      }`,
    });

    // 3. Глубокий гранатово-малиновый бархат попоны с мягким ворсовым свечением
    const saddleVelvet = std({
      map: l.map,
      normalMap: l.normalMap,
      normalScale: v2(.22, .22),
      roughness: .91,
      side: THREE.DoubleSide,
      vertexColors: true,
    }, {
      room: true,
      glow: { back: .14, fwd: .10, pow: 3.0 },
      fColor: /* glsl */`{
        float nap = rn(vWPos.xy * 13. + vWPos.z * 11.) * .6 + rn(vWPos.xz * 26.) * .4;
        diffuseColor.rgb *= .92 + .16 * nap;
      }`,
      fEnd: /* glsl */`{
        vec3 Vv = normalize(vViewPosition);
        float graz = pow(1. - clamp(abs(dot(Vv, normal)), 0., 1.), 2.3);
        vec3 velvetSheen = diffuseColor.rgb * vec3(1.55, .95, 1.02) + vec3(.055, .012, .016);
        outgoingLight += velvetSheen * graz * .30;
      }`,
    });

    // 4. Золотистый тканый галун (кайма, кисточки и цировка полозьев)
    const saddleTrim = std({
      color: 0xffffff,
      metalness: .46,
      roughness: .42,
      side: THREE.DoubleSide,
      vertexColors: true,
    }, {
      room: true,
      gloss: true,
      vPars: 'varying vec2 vTrimUv;',
      vMain: 'vTrimUv = uv;',
      fPars: 'varying vec2 vTrimUv;',
      fColor: /* glsl */`{
        float fw = max(fwidth(vTrimUv.x), .01);
        float braid = (.5 + .5 * sin(vTrimUv.x * 42. + abs(vTrimUv.y - .5) * 14.)) * (1. - smoothstep(.10, .42, fw));
        diffuseColor.rgb *= .90 + .18 * braid;
      }`,
    });

    // 5. Стёганая антикварная коньячная кожа седла (с тонкой простёжкой и мягким вощёным блеском)
    const saddleLeather = phys({
      color: 0xffffff,
      roughness: .46,
      clearcoat: .20,
      clearcoatRoughness: .40,
      envMapIntensity: .85,
      side: THREE.DoubleSide,
      vertexColors: true,
    }, {
      room: true,
      gloss: true,
      vPars: 'varying vec2 vSadUv;',
      vMain: 'vSadUv = uv;',
      fPars: 'varying vec2 vSadUv;',
      fColor: /* glsl */`{
        float pat = rn(vWPos.xy * 7. + vWPos.z * 6.) * .6 + rn(vWPos.xz * 15.) * .4;
        vec2 q = vSadUv * vec2(7.5, 6.5);
        vec2 rotQ = vec2(q.x + q.y, q.x - q.y);
        vec2 d = abs(fract(rotQ) - .5);
        vec2 fw = max(fwidth(rotQ), vec2(.02));
        float stitchX = (1. - smoothstep(.0, max(.055, fw.x * 1.4), .5 - d.x)) * smoothstep(.35, .08, fw.x);
        float stitchY = (1. - smoothstep(.0, max(.055, fw.y * 1.4), .5 - d.y)) * smoothstep(.35, .08, fw.y);
        float stitch = max(stitchX, stitchY) * smoothstep(.18, .35, vSadUv.x) * smoothstep(.82, .65, vSadUv.x) * smoothstep(.15, .32, vSadUv.y) * smoothstep(.85, .68, vSadUv.y);
        float puff = smoothstep(.5, .15, max(d.x, d.y)) * smoothstep(.18, .35, vSadUv.x) * smoothstep(.82, .65, vSadUv.x);
        diffuseColor.rgb *= (.84 + .28 * pat) * (1. - .24 * stitch + .06 * puff);
      }`,
      fRough: 'roughnessFactor = clamp(.42 + .16 * rn(vWPos.xy * 8. + vWPos.z * 7.), .32, .62);',
    });

    // 6. Резные тёмно-роговые деревянные копыта
    const horseHoof = phys({
      color: 0xffffff,
      roughness: .44,
      clearcoat: .22,
      clearcoatRoughness: .36,
      envMapIntensity: .85,
      vertexColors: true,
    }, {
      room: true,
      gloss: true,
      vPars: 'varying vec2 vHoofUv;',
      vMain: 'vHoofUv = uv;',
      fPars: 'varying vec2 vHoofUv;',
      fColor: /* glsl */`{
        float grain = rn(vec2(vHoofUv.x * 28., vHoofUv.y * 5.));
        float coronetGrad = mix(.86, 1.14, smoothstep(.55, 1.0, vHoofUv.y));
        diffuseColor.rgb *= coronetGrad * (.90 + .18 * grain);
      }`,
    });

    // 7. Полозья качалки в благородном усадебном зелёно-шалфейном каретном окрасе
    const rockerWood = std({
      color: 0xffffff,
      roughness: .56,
      vertexColors: true,
    }, {
      room: true,
      fColor: /* glsl */`{
        float grain = rn(vec2(vWPos.z * 5. + vWPos.x * 5., vWPos.y * 28.));
        float pat = rn(vWPos.xz * 4.5 + vWPos.y * 3.5);
        diffuseColor.rgb *= (.92 + .14 * pat) * (.94 + .12 * grain);
      }`,
    });

    return { horseCoat, horseHair, saddleVelvet, saddleTrim, saddleLeather, horseHoof, rockerWood };
  });
}
