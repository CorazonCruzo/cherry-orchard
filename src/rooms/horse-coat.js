// Художественные материалы музейной лошадки-качалки XIX века:
// — нежная антикварная окраска «серая в яблоках» (органическая жемчужная сетка без тёмных «горошин»),
// — шелковистая скульптурная льняная грива и хвост без ряби,
// — натуральная бархатно-суконная малиновая попона с мягким ворсовым свечением,
// — тканый золотой галун каймы, стёганая коньячная кожа седла, роговые копыта и усадебные полозья.
import * as THREE from 'three';
import { std, phys } from '../render/shading.js';
import { linen, dataTex, normalFrom } from '../world/textures.js';
import { tileNoise, clamp } from '../core/util.js';

const memo = {};
const once = (k, f) => (memo[k] ??= f());
const v2 = (a, b) => new THREE.Vector2(a, b);

/** Бесшовная шелковистая текстура расчёсанного льняного волоса вдоль V (без 1px-шума и ряби). */
function silkHairTex() {
  return once('silkHairTex', () => {
    const w = 512, h = 512;
    const strand = tileNoise(w, h, 26, 2, 3, 611, .52);
    const fine = tileNoise(w, h, 58, 4, 2, 617, .45);
    const wave = tileNoise(w, h, 4, 5, 2, 619, .5);
    const col = new Uint8Array(w * h * 4);
    const H = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const vy = y / h;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const ux = x / w;
        // Мягкие широкие расчёсанные пряди-волны без резких контрастов
        const lockWave = .5 + .5 * Math.sin(ux * Math.PI * 12 + Math.sin(vy * Math.PI * 2) * 1.4);
        const s = strand[i] * .58 + fine[i] * .24 + lockWave * .18;
        const shade = .84 + .22 * s + .05 * (wave[i] - .5);
        // Тёплый льняной шёлк (светло-кремовые блики и мягкие медовые углубления)
        const o = i * 4;
        col[o]     = clamp(244 * shade, 0, 255);
        col[o + 1] = clamp(234 * shade * (.975 + .035 * s), 0, 255);
        col[o + 2] = clamp(212 * shade * (.940 + .075 * s), 0, 255);
        col[o + 3] = 255;
        H[i] = s * .75 + lockWave * .25;
      }
    }
    return {
      map: dataTex(col, w, h, { srgb: true, repeat: [1, 1] }),
      normalMap: normalFrom(H, w, h, .42),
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

    // 1. Антикварный окрас «серая в яблоках»: воздушная жемчужно-серебристая сетка на крупе, бёдрах и плечах,
    // мягко растворяющаяся в тёплой матово-атласной слоновой кости на шее, груди, мордочке и верхних ногах.
    const horseCoat = phys({
      color: 0xffffff,
      roughness: .50,
      clearcoat: .24,
      clearcoatRoughness: .35,
      envMapIntensity: .88,
      vertexColors: true,
    }, {
      room: true,
      gloss: true,
      glow: { back: .18, fwd: .12, pow: 2.8 },
      vPars: 'varying vec3 vObj;',
      vMain: 'vObj = position;',
      fPars: /* glsl */`
        varying vec3 vObj;
        vec2 hcHash2(vec2 p) {
          vec2 q = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
          return fract(sin(q) * 43758.5453);
        }
        // Плавная органическая сетка яблок (F1 — центр светлого яблока, edge — ажурная серебристая перемычка)
        vec2 hcDappleCell(vec2 p) {
          vec2 n = floor(p), f = fract(p);
          float d1 = 8., d2 = 8.;
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 o = .18 + .64 * hcHash2(n + g);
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
        // Плавная анатомическая развёртка боков с мягким разворотом по дуге крупа и спины (без растяжений и швов!)
        float side = vObj.x >= 0. ? 1. : -1.;
        float midBody = 1. - smoothstep(.18, .31, abs(vObj.z));
        float arcAngle = atan(vObj.y - .565, abs(vObj.x) + .028);
        float sY = mix(vObj.y, .565 + .118 * arcAngle, .52 * midBody);
        vec2 pBase = vec2(vObj.z + side * .026, sY + side * .014);

        // Лёгкое живописное смещение координат (эффект мягкой ручной кисти-губки по антикварному левкасу)
        vec2 warp = vec2(
          rn(pBase * 11. + vec2(2.1, 5.7)) - .5,
          rn(pBase * 11. + vec2(8.4, 1.9)) - .5
        ) * .028;
        vec2 p = pBase + warp;

        // Две деликатные шкалы мягких органических «яблок» (воздушные круглые жемчужины без полигональных трещин!)
        vec2 cLarge = hcDappleCell(p * vec2(17.0, 18.5) + vec2(1.4, 3.2));
        vec2 cFine  = hcDappleCell(p * vec2(25.0, 26.5) + vec2(7.3, 2.1));

        // Мягкие округлые светлые «яблоки» с воздушным перламутровым ореолом (никаких резких «кракелюрных» линий!)
        float pearlL = smoothstep(.54, .12, cLarge.x);
        float haloL  = smoothstep(.18, .62, cLarge.x) * (1. - smoothstep(.58, .82, cLarge.x));
        float pearlF = smoothstep(.52, .12, cFine.x);
        float haloF  = smoothstep(.18, .60, cFine.x) * (1. - smoothstep(.56, .80, cFine.x));

        float isShoulder = smoothstep(.02, .14, vObj.z);
        float pearl = mix(pearlL, pearlL * .58 + pearlF * .42, isShoulder * .70);
        float halo  = mix(haloL,  haloL  * .58 + haloF  * .42, isShoulder * .70);

        // Анатомические облака-маски: выразительный мраморный круп/бедро, нежный переход на боках и плече
        vec2 dCroup  = (vec2(vObj.z, sY) - vec2(-.195, .585)) / vec2(.125, .122);
        vec2 dThigh  = (vec2(vObj.z, sY) - vec2(-.205, .485)) / vec2(.095, .092);
        vec2 dShldr  = (vec2(vObj.z, sY) - vec2( .145, .565)) / vec2(.090, .096);
        vec2 dFlank  = (vec2(vObj.z, sY) - vec2(-.010, .520)) / vec2(.155, .068);

        float envCroup = exp(-dot(dCroup, dCroup));
        float envThigh = exp(-dot(dThigh, dThigh)) * .78;
        float envShldr = exp(-dot(dShldr, dShldr)) * .76;
        float envFlank = exp(-dot(dFlank, dFlank)) * .46;
        float env = clamp(max(max(envCroup, envThigh), max(envShldr, envFlank)), 0., 1.);

        // Чистая тёплая слоновая кость на лебединой шее, передней груди, мордочке и нижнем животе
        float notNeck  = 1. - smoothstep(.680, .755, vObj.y);
        float notFront = 1. - smoothstep(.210, .272, vObj.z);
        float notChest = 1. - (1. - smoothstep(.024, .072, abs(vObj.x))) * smoothstep(.09, .21, vObj.z);
        float notBelly = smoothstep(.405, .482, vObj.y);
        float mask = env * notNeck * notFront * notChest * notBelly;

        // Антиалиасинг и тонкий атласный подмалёвок левкаса
        float brush = rn(vObj.zy * 7.5 + vObj.x * 5.) * .6 + rn(vObj.xz * 15.) * .4;
        float mist = rn(pBase * 24.) * .55 + rn(pBase * 52. + 3.7) * .45;
        vec3 ivory = diffuseColor.rgb * (.965 + .06 * brush);

        // Воздушный жемчужно-серебристый подмалёвок и нежнейшие светящиеся перламутровые яблоки
        vec3 doveMist  = ivory * vec3(.775, .784, .815);
        vec3 silverNet = ivory * vec3(.705, .718, .754);
        vec3 pearlGlow = ivory * vec3(1.072, 1.066, 1.044);

        vec3 col = mix(ivory, doveMist, mask * (.42 + .22 * mist));
        col = mix(col, silverNet, halo * mask * .62);
        col = mix(col, pearlGlow, pearl * mask * .72);

        // Деликатные «серые чулочки» к путовым суставам, бабкам и венчику + мягкий жемчужный бархат на кончике мордочки
        float stocking = (1. - smoothstep(.132, .375, vObj.y)) * smoothstep(.04, .20, abs(vObj.z));
        float muzzle = smoothstep(.410, .505, vObj.z) * smoothstep(.73, .83, vObj.y);
        col = mix(col, col * vec3(.78, .775, .790), stocking * .42);
        col = mix(col, col * vec3(.84, .815, .805), muzzle * .36);

        diffuseColor.rgb = col;
      }`,
      fRough: 'roughnessFactor = clamp(.48 + .07 * rn(vObj.zy * 9. + vObj.x * 6.), .38, .62);',
    });

    // 2. Скульптурная шелковистая льняная грива, чёлка и пышный хвост — ноль ряби!
    const horseHair = std({
      map: hair.map,
      normalMap: hair.normalMap,
      normalScale: v2(.34, .34),
      roughness: .68,
      side: THREE.DoubleSide,
      vertexColors: true,
    }, {
      room: true,
      glow: { back: .24, fwd: .16, pow: 2.6 },
      vPars: 'varying vec2 vHairUv;',
      vMain: 'vHairUv = uv;',
      fPars: 'varying vec2 vHairUv;',
      fColor: /* glsl */`{
        // Мягкое затемнение у самых корней прядей и шелковистое просветление вдоль волнистых кончиков
        float rootShade = mix(.83, 1.05, smoothstep(.0, .42, vHairUv.y));
        float tipLight  = mix(1.0, 1.06, smoothstep(.65, 1.0, vHairUv.y));
        // Мягкая фильтруемая продольная переливка прядей (без высокочастотной ряби)
        float fw = max(fwidth(vHairUv.x), .01);
        float sheenBand = (.5 + .5 * sin(vHairUv.x * 18.84 + vHairUv.y * 2.5)) * (1. - smoothstep(.12, .45, fw));
        diffuseColor.rgb *= rootShade * tipLight * (.95 + .09 * sheenBand);
      }`,
      fEnd: /* glsl */`{
        // Деликатный тёплый шёлковый отлив расчёсанного льна на изгибах прядей
        vec3 Vv = normalize(vViewPosition);
        float rim = pow(1. - clamp(abs(dot(Vv, normal)), 0., 1.), 2.2);
        outgoingLight += diffuseColor.rgb * vec3(.14, .125, .095) * rim * (.55 + .45 * vHairUv.y);
      }`,
    });

    // 3. Натуральная драпированная бархатно-суконная малиновая попона с живым ворсовым переливом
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
        // Характерное мягкое бархатное свечение ворса по касательным складкам попоны
        vec3 Vv = normalize(vViewPosition);
        float graz = pow(1. - clamp(abs(dot(Vv, normal)), 0., 1.), 2.3);
        vec3 velvetSheen = diffuseColor.rgb * vec3(1.55, .95, 1.02) + vec3(.055, .012, .016);
        outgoingLight += velvetSheen * graz * .30;
      }`,
    });

    // 4. Золотистый тканый галун (кайма и кисточки попоны)
    const saddleTrim = std({
      color: 0xffffff,
      metalness: .45,
      roughness: .44,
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
        // Тёплая ручная патина и деликатная ромбовидная простёжка на подушке сиденья (vSadUv.y > 0)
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

    // 7. Полозья качалки в спокойном усадебном зелёно-сером окрасе с благородной матовой древесиной
    const rockerWood = std({
      color: 0xffffff,
      roughness: .60,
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
