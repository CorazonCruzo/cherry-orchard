// Материалы комнат. Антикварный орех, четвертной дуб и дамастовая обивка из художественных текстур;
// все процедурные швы и шумы фильтруются через fwidth() и затухают с расстоянием — без ряби в сенях и комнатах.
import * as THREE from 'three';
import { std, phys, G, SQUEEZE_GLSL } from '../render/shading.js';
import { ANISO, wood, linen, brass, applyRep, curtainLace, laceEdge, straw, tex } from '../world/textures.js';
import { ASSETS } from '../world/assets.js';
import { parquet, damask, nurseryPaper, stripes, sheet_, weave, foxing, porcelainPlateTex, seniPlaidTex, barometerDialTex, bedThrowTex } from './textures.js';
import { paintPortrait } from './portrait.js';

const memo = {}, once = (k, f) => memo[k] ??= f(), v2 = (a, b) => new THREE.Vector2(a, b), v3 = (...a) => new THREE.Vector3(...a), v4 = (...a) => new THREE.Vector4(...a);
const W = () => applyRep(wood()), GRAIN = 'vec3(.285,.180,.108)';
const clone = (t, x, y) => { const q = t.clone(); q.repeat.set(x, y); q.needsUpdate = true; return q; };

function diningMap(file, srgb = true) {
  const map = new THREE.TextureLoader().load(new URL('../../assets/' + file, import.meta.url).href);
  map.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = ANISO;
  return map;
}

// На полене в топке постепенно проступают уголь и светящиеся трещины.
// На всей остальной берёзе белый множитель diffuse оставляет текстуру без изменений.
const birchHeat = /* glsl */`{
  if (diffuse.r < .999) {
    vec2 p = vec2(vWPos.z, vWPos.y) + vWPos.x * vec2(.53,-.86);
    float ash = rn(p*260.)*.72 + rn(vWPos.xy*119.)*.28;
    float grain = rn(p*vec2(105.,187.) + ash*.36);
    float edge = (1. - smoothstep(.02,.088,abs(grain - .48))) * ash;
    float burn = (1. - diffuse.r) * smoothstep(.10,.65,ash);
    diffuseColor.rgb *= 1. - burn;
    totalEmissiveRadiance += (vec3(.54,.065,.006) * edge + vec3(.13,.008,.001) * ash)
      * burn * (.83 + .17 * sin(uTime * 5. + p.x * 42.));
  }
}`;

const floorCode = tint => /* glsl */`{ vec2 q = vWPos.xz; float walk = 0.; for (int i = 0; i < 3; i++) { vec4 s = uWalk[i]; vec2 a = q - s.xy, b = s.zw - s.xy; float h = clamp(dot(a, b)/max(dot(b, b), .01), 0., 1.); walk = max(walk, (1. - smoothstep(.08, .62, length(a - b*h) + (rn(q*3.1) - .5)*.34))*step(.01, dot(b, b))); } gWalk = walk; gAO = floorAO(q); float big = rn(q*1.3)*.6 + rn(q*4.7)*.4; ${tint} diffuseColor.rgb *= mix(.55, 1., gAO); }`;
const parq = (tone, walk) => { const p = parquet(); return std({ map: p.map, normalMap: p.normalMap, roughnessMap: p.roughnessMap, normalScale: v2(.20, .20) }, { room: true, gloss: true, uniforms: { uTone: { value: v3(...tone) }, uWalk: { value: walk.map(w => v4(...w)) } }, fPars: 'uniform vec3 uTone; uniform vec4 uWalk[3]; float gWalk, gAO;',
  fColor: floorCode('diffuseColor.rgb *= uTone*(.93 + .14*big); diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.33))*vec3(1.26,1.10,.88), gWalk*.36);'), fRough: 'roughnessFactor = clamp(roughnessFactor*(.78 + .28*gWalk) + (rn(vWPos.xz*2.3) - .5)*.10, .22, .95);' }); };
// Сначала измеряем пиксель на сплошном полу. Сдвиг рисунка от доски
// к доске не должен входить в производные для выбора уровня mip.
function boards(tone, bare, walk, o) {
  const w = W();
  return std({ map: w.map, normalMap: w.normalMap, normalScale: v2(.16, .16) }, {
    room: true, gloss: true,
    uniforms: {
      uTone: { value: v3(...tone) }, uBare: { value: v3(...bare) },
      uWalk: { value: walk.map(w => v4(...w)) },
      uPlank: { value: v3(o.w, o.wear, o.x) }, uGap: { value: o.gap ?? .55 },
    },
    fPars: /* glsl */`uniform vec3 uTone, uBare, uPlank; uniform vec4 uWalk[3];
      uniform float uGap; float gWalk, gAO, gPaint;`,
    fColor: floorCode(/* glsl */`{
      float a = mix(q.y, q.x, uPlank.z)/uPlank.x, id = floor(a);
      float edge = (.5 - abs(fract(a) - .5))*uPlank.x;
      float fw = max(fwidth(a) * uPlank.x, .0012);
      // Обе границы шва шириной 5,6 мм. Наискось он плавно теряет контраст.
      float gap = smoothstep(-fw, fw, edge + .0028) - smoothstep(-fw, fw, edge - .0028);
      float hs = rh(vec2(id, 3.7));
      vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv);
      vec2 uv = vMapUv + vec2(hs*3., hs*5.);
      vec4 k = textureGrad(map, uv, dx*1.75, dy*1.75);
      vec3 wd = k.rgb/${GRAIN}*uBare*(.84 + .26*hs);
      float th = uPlank.y + (big - .5)*.34 + gWalk*.38 + (1. - smoothstep(0., .018, edge))*.06;
      float span = (abs(dx.y) + abs(dy.y)) * float(textureSize(map, 0).y);
      float pfw = .16 + .07*smoothstep(1., 7., span);
      gPaint = smoothstep(th - pfw, th + pfw, k.a);
      vec3 pt = uTone*(.88 + .15*hs + .07*k.a)*mix(vec3(1.), k.rgb/${GRAIN}, .08);
      diffuseColor.rgb = mix(wd, pt, gPaint)*(1. - uGap*gap);
    }`),
    fRough: 'roughnessFactor = mix(.72, .56 + .12*rn(vWPos.xz*2.6), gPaint);',
  });
}
const paper = (map, size, o = {}) => std({ map: clone(map, 1 / size, 1 / size), roughness: .93 }, { room: true, uniforms: { uGhost: { value: v4(...(o.ghost ?? [0, 0, 0, 0])) }, uTop: { value: o.top ?? 3.2 }, uAge: { value: v3(...(o.age ?? [.72, .60, .42])) } }, fPars: 'uniform vec4 uGhost; uniform float uTop; uniform vec3 uAge;',
  fColor: /* glsl */`{ float st = smoothstep(.52, .86, rn(vec2(vWPos.x + vWPos.z, vWPos.y)*vec2(1.1, .75) + 3.)*.7 + rn(vec2(vWPos.x - vWPos.z, vWPos.y)*3.7)*.3); float top = smoothstep(uTop - .55, uTop, vWPos.y + (rn(vec2(vWPos.x + vWPos.z)*2.1) - .5)*.35); diffuseColor.rgb *= mix(vec3(1.), uAge, st*.36 + top*.30);
    if (uGhost.z > 0. && vWPos.z > 9.) { vec2 d = abs(vWPos.xy - uGhost.xy) - uGhost.zw; float e = max(d.x, d.y), in1 = (1. - smoothstep(-.018, .018, e)); diffuseColor.rgb = mix(diffuseColor.rgb*.92, diffuseColor.rgb*vec3(1.24,1.23,1.18), in1); diffuseColor.rgb *= 1. - .22*(1. - smoothstep(.0, .022, abs(e)))*(.6 + .4*rn(vWPos.xy*9.)); } }` });
const lit = (u, col, y) => ({ uniforms: { uLit: u, uLitCol: { value: v3(...col) }, uLitY: { value: v2(...y) } }, fPars: 'uniform float uLit; uniform vec3 uLitCol; uniform vec2 uLitY; varying float vHy;', vPars: 'varying float vHy;', vMain: 'vHy = position.y;', fEmissive: `{ float rim = .50 + .50*abs(dot(normalize(vViewPosition), normal)), low = clamp((uLitY.x - vHy)/uLitY.y, 0., 1.); totalEmissiveRadiance += uLitCol*rim*uLit*(.34 + 1.5*low*low); }` });

// Цвет вершин задаёт морилку каждой вещи. Делим альбедо на его среднее
// в линейном RGB один раз на стороне JS. Волокна, поры и воск совпадают
// по UV и в скользящем свете, и на дальних уровнях mipmap.
function furnitureWood(species, [r, g, b], relief, coat, satin) {
  const file = 'wood-' + species + '-fine';
  return phys({
    color: new THREE.Color(1 / r, 1 / g, 1 / b), vertexColors: true,
    map: diningMap(file + '.webp'), normalMap: diningMap(file + '-n.webp', false),
    roughnessMap: diningMap(file + '-r.webp', false), normalScale: v2(relief, relief),
    roughness: 1, clearcoat: coat, clearcoatRoughness: satin, envMapIntensity: .90,
  }, { room: true, gloss: true });
}

// Вспомогательная сборка антикварной древесины (орех/дуб) из фото-текстур:
// яркостное нормирование без выбеленной дымки и цианового сдвига в светлых лучах + мягкий вощёный сатин (clearcoat) и тактильная шероховатость в порах
function antiqueWood(asset, { taps = null, nScale = .18, roughBase = .42, clearcoat = .26, clearcoatRoughness = .37, midTone = [.1257, .0435, .0162] } = {}) {
  if (asset) {
    return phys({
      map: asset.map, normalMap: asset.normalMap, roughnessMap: asset.roughnessMap,
      normalScale: v2(nScale, nScale), roughness: 1.0, clearcoat, clearcoatRoughness, envMapIntensity: .90, vertexColors: true,
    }, {
      room: true, gloss: true, taps,
      uniforms: { uWoodMid: { value: v3(...midTone) }, uWoodRK: { value: roughBase / .43 } },
      fPars: 'uniform vec3 uWoodMid; uniform float uWoodRK; float gGrain;',
      fColor: /* glsl */`{
        float texLum = max(dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)), 1e-4);
        float midLum = max(dot(uWoodMid, vec3(.2126, .7152, .0722)), 1e-4);
        float lumRatio = clamp(texLum / midLum, .30, 1.85);
        gGrain = smoothstep(.52, 1.35, lumRatio);
        vec3 texHue = (diffuseColor.rgb / texLum) / (uWoodMid / midLum);
        texHue = mix(vec3(1.), clamp(texHue, vec3(.78), vec3(1.18)), .52);
        vec3 depthWarm = mix(vec3(1.06, .95, .82), vec3(1.02, 1.00, .96), gGrain);
        float patina = rn(vWPos.xy * 1.8 + vWPos.z * 1.5);
        float wear = rn(vWPos.xz * 4.2 + vWPos.y * 3.1);
        diffuseColor.rgb = vec3(lumRatio) * texHue * depthWarm * (.92 + .18 * patina) * (.97 + .06 * wear);
      }`,
      fRough: 'roughnessFactor = clamp(roughnessFactor * uWoodRK + mix(.07, -.06, gGrain) + (rn(vWPos.xy * 2.6 + vWPos.z * 2.2) - .5) * .08, .26, .72);',
    });
  }
  const w = W();
  return phys({ map: w.map, normalMap: w.normalMap, normalScale: v2(.18, .18), roughness: roughBase, clearcoat, clearcoatRoughness, vertexColors: true }, { room: true, gloss: true, taps, fColor: `{ vec3 g = texture2D(map, vMapUv).rgb/${GRAIN}; float a = rn(vWPos.xy*2.3 + vWPos.z*1.9); diffuseColor.rgb = mix(vec3(1.), g, .78)*(.84 + .28*a); }`, fRough: 'roughnessFactor = .34 + .22*rn(vWPos.xy*3.1 + vWPos.zz*2.7);' });
}

// Батист: частое белое переплетение. Цвет основы задают сами наволочки,
// мелкий рельеф нитей различим лишь вблизи, в скользящем свете.
function bedFabric(kind) {
  const repeat = 9;
  const map = once('bedBatiste', () => clone(linen().map, repeat, repeat));
  const normalMap = once('bedBatisteNormal', () => clone(linen().normalMap, repeat, repeat));
  let thread = null;
  if (kind === 'sprig') {
    const url = new URL('../../assets/bed-sprig.webp', import.meta.url);
    thread = new THREE.TextureLoader().load(url.href);
    thread.colorSpace = THREE.SRGBColorSpace;
    thread.anisotropy = 4;
  }
  return std({
    map, normalMap, normalScale: v2(.12, .12),
    roughness: .76, vertexColors: true, side: THREE.DoubleSide,
  }, {
    room: true, glow: { back: .32, fwd: .20, pow: 2.7 },
    // Одна программа для простыни, вышивки и стёжки.
    uniforms: {
      uSprig: { value: kind === 'sprig' }, uQuilt: { value: kind === 'quilt' },
      tThread: { value: thread }, uGround: { value: new THREE.Color('#91b0b0') },
    },
    fPars: 'uniform bool uSprig, uQuilt; uniform sampler2D tThread; uniform vec3 uGround;',
    fColor: /* glsl */`{
      diffuseColor.rgb = vec3(1., 1.025, 1.065) * (1. + .52 * (diffuseColor.r - .81));
      vec2 cloth = vMapUv / ${repeat}.0; // метры по полотну
      if (uSprig) {
        vec4 thread = texture2D(tThread, vec2(.65, .39) + cloth * vec2(4.55, -6.825));
        diffuseColor.rgb *= mix(vec3(1.), thread.rgb / uGround, thread.a);
      }
      if (uQuilt) {
        vec2 d = vec2(cloth.x + cloth.y, cloth.x - cloth.y) * 3.8;
        vec2 dist = abs(fract(d + .5) - .5);
        float line = min(dist.x, dist.y);
        float fw = max(fwidth(d.x), fwidth(d.y));
        float seam = (1. - smoothstep(0., .008 + fw, line)) * .008 / (.008 + fw);
        float stitch = smoothstep(-.3, .2, sin((d.x + d.y)*145.)) * (1. - smoothstep(.004, .020, fw));
        diffuseColor.rgb *= 1. - .075 * (1. - smoothstep(0., .075, line)) - seam * (.17 - .18 * stitch);
      }
    }`,
    // Направление света из тех же сферических гармоник, что у комнаты.
    // На освещённых сгибах остаётся мягкий отсвет ворса.
    fEnd: /* glsl */`{
      vec3 light = gR.yzw + gG.yzw + gB.yzw;
      float facing = dot(inverseTransformDirection(normal, viewMatrix), light) / max(length(light), .0001);
      float wrap = smoothstep(-.08, 1., facing);
      float rim = 1. - saturate(dot(normal, geometryViewDir));
      vec3 fill = roomE(vec3(0.)) * diffuseColor.rgb * RECIPROCAL_PI;
      outgoingLight += fill * (vec3(.04, .10, .20) + .52 * wrap + (.10 + .32 * wrap) * rim * rim);
    }`,
  });
}

export const R = {
  // полы
  get parquet() { return once('parquet', () => parq([1.00, .99, .97], [[.95, 2.4, 1.1, 5.0], [1.1, 5.0, 2.06, 8.0], [1.1, 4.2, -1.4, 5.3]])); },
  get parquetDark() { return once('parquetDark', () => parq([.83, .78, .70], [[-1.4, 7.27, -3.6, 8.0], [-2.52, 6.6, -3.6, 8.0], [-3.6, 8.0, -4.6, 9.6]])); },
  get boards() { return once('boards', () => boards([.54, .48, .38], [.44, .34, .24], [[-1.4, 5.24, -3.6, 4.6], [-2.52, 6.7, -3.6, 4.6], [-3.6, 4.6, -5.9, 3.5]], { w: .172, wear: .18, x: 1, gap: .34 })); },
  get boardsSeni() { return once('boardsSeni', () => boards([.21, .125, .072], [.27, .20, .135], [[4.9, 4.42, 7.4, 4.86], [6.0, 4.6, 6.2, 6.6], [0, 0, 0, 0]], { w: .236, wear: .38, x: 0, gap: .44 })); },
  get bricks() { return once('bricks', () => boards([.25, .17, .10], [.30, .21, .13], [[2.06, 8, 2.6, 9.6], [2.6, 9.6, 3.8, 10.2], [0, 0, 0, 0]], { w: .21, wear: .72, x: 1, gap: .48 })); },
  // стены
  get damask() { return once('damask', () => paper(damask(), .54, { top: 3.2, age: [.80, .68, .48] })); },
  get floral() { return once('floral', () => paper(ASSETS.wallpaperNursery ?? nurseryPaper(), ASSETS.wallpaperNursery ? .68 : .48, { top: 3.1, age: [.86, .78, .64] })); },
  get stripes() { return once('stripes', () => paper(stripes(), .44, { top: 3.2, age: [.84, .78, .66], ghost: [-3.10, 2.20, .31, .25] })); },
  // Матовая побелка. Оставляем пятна извести и следы кисти. Узкая изолиния
  // мирового шума давала одну длинную «трещину» сразу на стене и на печи.
  get plaster() {
    return once('plaster', () => std({ color: 0xffffff, roughness: .95, vertexColors: true }, {
      room: true,
      fColor: /* glsl */`{
        float near = 1. - smoothstep(2.2, 7.5, length(vWPos - cameraPosition));
        float lime = rn(vWPos.xz*1.1 + vWPos.y*1.7)*.55 + rn(vWPos.xy*4.3 + vWPos.z*3.1)*.45;
        float brush = rn(vec2((vWPos.x + vWPos.z)*12., vWPos.y*5.5));
        float grain = rn(vWPos.xy*24. + vWPos.zz*22.);
        diffuseColor.rgb *= (.90 + .14*lime) * mix(1., (.97 + .055*brush)*(.985 + .03*grain), near);
      }`,
    }));
  },
  // Масляная краска на панелях, дверях и рамах: спокойный матово-атласный финиш без микро-нормалей и блеска-ряби на косяках и полотнах дверей
  get paint() { return once('paint', () => { const w = W(); return std({ map: w.map, normalMap: w.normalMap, roughnessMap: w.roughnessMap, normalScale: v2(.04, .04), vertexColors: true }, { room: true, fPars: 'float gPaint;', fColor: `{ vec4 k = texture2D(map, vMapUv); float big = rn(vWPos.xz*1.7 + vWPos.y*2.3)*.6 + rn(vWPos.xy*4.8 + vWPos.z*3.8)*.4, th = .055 + (big - .5)*.14 + .035*(1. - smoothstep(.02, .35, vWPos.y)); float pfw = max(.16, fwidth(k.a)*2.2); gPaint = smoothstep(th - pfw, th + pfw, k.a); vec3 g = k.rgb/${GRAIN}; diffuseColor.rgb = mix(g*mix(vec3(.24,.165,.10)/max(vColor, vec3(.03)), vec3(.66), .58), (.91 + .07*k.a + .05*big)*mix(vec3(1.), g, .04), gPaint); }`, fRough: 'roughnessFactor = mix(.90, .76 + .10*rn(vWPos.xy*2. + vWPos.z), gPaint);' }); }); },
  // Зелёная крашеная вагонка сеней: ровная матовая окраска без тёмных трещин и без ряби — вертикальные V-швы мягко фильтруются по fwidth()
  get seniPanel() {
    return once('seniPanel', () => std({ color: 0xffffff, roughness: .78, vertexColors: true }, {
      room: true,
      fColor: /* glsl */`{
        float uWall = (vWPos.x + vWPos.z) / .162;
        float id = floor(uWall), f = abs(fract(uWall) - .5);
        float fw = max(fwidth(uWall), .012);
        // Деликатный мягкий паз вагонки: плавно растворяется под пологими углами (0 муара и ряби!)
        float groove = (1. - smoothstep(.0, max(.035, fw * 1.6), .5 - f)) * smoothstep(.32, .06, fw);
        float panelVar = (.965 + .07 * rh(vec2(id, 4.3)));
        float softBrush = .96 + .08 * rn(vWPos.xy * 2.2 + vWPos.z * 2.1);
        float isBoard = step(.16, vWPos.y) * (1. - step(1.33, vWPos.y));
        diffuseColor.rgb *= mix(1., panelVar * (1. - .16 * groove), isBoard) * softBrush;
      }`,
    }));
  },
  // Вощёный орех гарнитура и прямослойный четвертной дуб. Обе половины
  // буфета используют один материал и одни и те же три карты.
  get wood() { return once('wood', () => furnitureWood('walnut', [.2411, .1299, .0678], .245, .24, .35)); },
  get oak() { return once('oak', () => furnitureWood('oak', [.1869, .1026, .0575], .26, .22, .38)); },
  get buffetWood() { return R.oak; },
  // Жаккард I 19 / I 30-2. Шаг рисунка совпадает с исходным рельефом нитей.
  get upholstery() {
    return once('upholstery', () => {
      const map = diningMap('upholstery-zorved.webp');
      map.repeat.set(1.35, 1.35);
      return std({ map, normalMap: ASSETS.upholstery?.normalMap ?? null,
        normalScale: v2(.55, .55), roughness: .88, side: THREE.DoubleSide,
      }, { room: true, glow: { back: .14, fwd: .10, pow: 3 },
        fColor: 'diffuseColor.rgb *= .93 + .14 * rn(vWPos.xz * 3.8 + vWPos.y * 2.7);' });
    });
  },
  get raw() { return once('raw', () => { const w = W(); return std({ map: w.map, normalMap: w.normalMap, normalScale: v2(.52, .52), roughness: .88, vertexColors: true }, { room: true, fColor: `diffuseColor.rgb = texture2D(map, vMapUv).rgb/${GRAIN}*(.85 + .26*rn(vWPos.xy*2.3 + vWPos.z*1.9));` }); }); },
  get metal() { return once('metal', () => { const b = brass(); return std({ map: b.map, roughnessMap: b.roughnessMap, normalMap: b.normalMap, normalScale: v2(.36, .36), metalness: 1, roughness: 1.35, vertexColors: true }, { room: true, gloss: true, fColor: 'diffuseColor.rgb *= .88 + .20*rn(vWPos.xy*7. + vWPos.z*5.);' }); }); },
  get iron() { return once('iron', () => std({ color: 0x2a2623, metalness: .55, roughness: .62 }, { room: true })); },
  get china() { return once('china', () => std({ color: 0xffffff, roughness: .24, vertexColors: true, side: THREE.DoubleSide }, { room: true, gloss: true })); },
  get chinaDecor() { return once('chinaDecor', () => std({ map: porcelainPlateTex(), color: 0xeae5da, roughness: .28, side: THREE.DoubleSide }, { room: true, gloss: true })); },
  // Антикварная глазурь русской голландской изразцовой печи: цельное тело с fwidth-фильтрованной раскладкой изразцов — ноль ряби при повороте камеры!
  get stoveTile() {
    return once('stoveTile', () => std({ color: 0xffffff, roughness: .42, vertexColors: true }, {
      room: true,
      fColor: /* glsl */`{
        // Голландские белые глазурованные изразцы ~20×22 см с мягкой ручной «подушечкой» и антиалиасной расшивкой
        vec2 tu = vec2((vWPos.x + vWPos.z) / .195, (vWPos.y - .30) / .225);
        vec2 id = floor(tu), f = abs(fract(tu) - .5);
        vec2 fw = max(fwidth(tu), vec2(.008));
        float gx = (1. - smoothstep(.0, max(.026, fw.x * 1.5), .5 - f.x)) * smoothstep(.34, .06, fw.x);
        float gy = (1. - smoothstep(.0, max(.026, fw.y * 1.5), .5 - f.y)) * smoothstep(.34, .06, fw.y);
        float grout = max(gx, gy);
        float tileVar = .965 + .065 * rh(id + vec2(2.7, 9.1));
        float glaze = .97 + .05 * rn(vWPos.xy * 3.8 + vWPos.z * 3.8);
        // Мягкий объёмный рельеф края изразца (выпуклая серединка и едва тёплая кайма у шва)
        float pillow = smoothstep(.5, .36, max(f.x, f.y));
        float isShaft = step(.31, vWPos.y) * (1. - step(2.58, vWPos.y));
        vec3 tileCol = diffuseColor.rgb * tileVar * glaze * (.965 + .045 * pillow);
        vec3 groutCol = diffuseColor.rgb * vec3(.80, .77, .71);
        diffuseColor.rgb = mix(diffuseColor.rgb * glaze, mix(tileCol, groutCol, grout * .68), isShaft);
      }`,
    }));
  },
  // Светлый торец и радиальная плоскость скола используют один материал.
  // У торца U < -1, начало колец сдвинуто в сердцевину каждого полена.
  get birchSplit() {
    return once('birchSplit', () => std({
      map: diningMap('birch-split.webp'), roughness: .88, vertexColors: true,
    }, { room: true, fEmissive: birchHeat, fColor: /* glsl */`{
      if (vMapUv.x < -1.) {
        vec2 p = vMapUv + vec2(3., 0.);
        float radius = length(p * vec2(1., 1.035));
        float ring = radius * (11. + vColor.r * 3.) + .53 * rn(p * 4.) + .18 * rn(p * 17.);
        float band = 1. - smoothstep(.01, .16, abs(fract(ring) - .5));
        band *= 1. - smoothstep(.18, .62, fwidth(ring));
        float cambium = smoothstep(.91, .97, radius);
        float pores = rn(p * 115.);
        float angle = vColor.r * 17. + .08 * rn(p * 11.);
        float check = abs(dot(p, vec2(sin(angle),cos(angle))));
        float split = (1. - smoothstep(.0, .008 + fwidth(check), check)) * smoothstep(.46, .90, radius);
        diffuseColor.rgb = diffuse * mix(vec3(.93,.68,.4), vec3(.31,.146,.058), cambium)
          * (.87 + .26 * pores - .21 * band - .21 * (1. - smoothstep(.02, .15, radius)) - .5 * split);
      }
    }` }));
  },
  get birchBark() {
    return once('birchBark', () => std({
      map: diningMap('birch-bark.webp'), normalMap: diningMap('birch-bark-n.webp', false),
      normalScale: v2(.78, .78), roughness: .90, vertexColors: true,
    }, { room: true, fEmissive: birchHeat }));
  },
  get castIron() {
    return once('castIron', () => std({ roughness: .63, metalness: .52, vertexColors: true }, {
      room: true, gloss: true,
      vPars: 'varying vec3 vCasting;', vMain: 'vCasting = position;',
      uniforms: { uHearth: { value: v4(0, 0, 0, 0) } },
      fPars: 'varying vec3 vCasting; uniform vec4 uHearth; float grit;',
      fEmissive: /* glsl */`{
        vec3 toFire = uHearth.xyz - vWPos;
        float incidence = max(0.,dot(normal, normalize(mat3(viewMatrix) * toFire)));
        float spill = (1. - smoothstep(.10, .51, length(toFire))) * (.08 + incidence);
        float flicker = .93 + .08 * sin(uTime * 11.3) + .04 * sin(uTime * 19.7);
        totalEmissiveRadiance += vec3(.135,.024,.003) * spill * uHearth.w * flicker;
      }`,
      fColor: /* glsl */`{
        vec2 p = vCasting.xy + vec2(.46, -.79) * vCasting.z;
        float patina = rn(p * 26.) * rn(p * 8.);
        grit = (rn(p * 910.) - .5) * (1. - smoothstep(.6, 2., length(fwidth(p)) * 910.));
        diffuseColor.rgb *= (.88 + .52 * grit) * mix(vec3(1.), vec3(1.24,.87,.71), patina);
      }`,
      fRough: 'roughnessFactor = clamp(.58 + .28 * grit, .39, .82);',
      fNormal: 'normal = normalize(normal + vec3(grit * .13, grit * .07, 0.));',
    }));
  },
  // В красном канале — жар уголька, в зелёном — поленья, в синем — шамот.
  stoveEmber: u => std({ vertexColors: true, roughness: .94 }, {
    room: true, uniforms: { uFire: u }, fPars: 'uniform float uFire;',
    fEmissive: /* glsl */`{
      vec2 p = vWPos.zy + vec2(.58, -.67) * vWPos.x;
      float bark = vColor.g, brick = vColor.b;
      vec2 q = vWPos.xy + vec2(-.71,.52) * vWPos.z;
      float grit = .58*rn(p * 680.) + .42*rn(q * 455.);
      float ash = rn(p * 146.) * .27 + rn(q * 185.) * .21 + rn(p * 59.) * .27 + .25 * grit;
      float pulse = .81 + .19 * sin(uTime * 4.2 + p.x * 41. + p.y * 17.);
      vec2 grain = p * mix(vec2(118., 146.), vec2(62.,295.), bark);
      float fissure = abs(rn(grain + .67 * ash + .37*rn(q*206.)) + .13 * (grit-.5) - .49);
      float crack = (1. - smoothstep(.012, .085, fissure)) * smoothstep(.15,.82,ash);
      float heat = vColor.r * (crack * .76 + smoothstep(.37,.83,ash) * (.90 - .74*bark));
      float hot = heat * pulse * (.38 + .62*uFire);
      vec3 coals = vec3(.82,.037,.002) * hot + vec3(.95,.20,.006) * hot * hot;
      float wall = (1. - smoothstep(.48,.744,vWPos.y)) * (.27 + .44*ash + .23*grit);
      diffuseColor.rgb = vec3(.039,.029,.024) * (.36 + 1.18*ash) * (1. - .64*crack);
      totalEmissiveRadiance += mix(coals + vec3(.012,.002,.0004) * uFire,
        vec3(.28,.054,.010) * wall * vColor.r * uFire * (.86 + pulse*.17), brick);
    }`,
  }),
  // Пламя и искры делят одну программу и одну сетку. Целая часть U задаёт слой.
  stoveFlame: u => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true,
    forceSinglePass: true,
    uniforms: { uSqueeze: G.uSqueeze, uTime: G.uTime, uFire: u },
    vertexShader: /* glsl */`
      varying vec2 vU; varying float vSeed, vSpark;
      uniform float uTime, uFire;
      void main() {
        vec3 p = position;
        vSeed = floor(uv.x); vU = vec2(fract(uv.x), uv.y); vSpark = 0.;
        if (vSeed > 9.) {
          float t = fract(uTime * (.54 + .21 * sin(vSeed)) + vSeed * .618);
          p.y += t * (.115 + .048 * min(uFire, 1.45));
          p.x += t * .017 * sin(vSeed * 4. + t * 8.);
          vSpark = sin(3.14159*t) * smoothstep(.65, 1.35, uFire + .47 * cos(vSeed * 4.));
        } else {
          float rise = .66 + .21 * min(1.48,uFire) + .06*sin(9.*uTime + vSeed);
          p.y = (p.y + .078) * rise - .078;
          p.x += .011 * vU.y * sin(vSeed * 6.7 + uTime * 6.6 - 5.5 * vU.y);
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: SQUEEZE_GLSL + /* glsl */`
      varying vec2 vU; varying float vSeed, vSpark;
      uniform float uTime, uFire;
      float hash21(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise2d(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash21(i),hash21(i + vec2(1,0)),f.x),
                   mix(hash21(i + vec2(0,1)),hash21(i + 1.),f.x),f.y);
      }
      float fbm(vec2 p) {
        mat2 m = mat2(1.65,1.18,-1.18,1.65);
        return .56*noise2d(p) + .29*noise2d(m*p + 7.) + .15*noise2d(m*m*p + 17.);
      }
      void main(){
        vec2 uv = vU;
        if (vSeed > 9.) {
          gl_FragColor = spark(vec3(5.,1.75,.23) * vSpark * (1. - smoothstep(.06,.5,length(uv-.5))));
          return;
        }
        float y = uv.y, t = uTime * (1.43 + .28*sin(vSeed));
        vec2 q = vec2(uv.x * 3.2 + vSeed * 7.3, y * 2.66 - t);
        float wind = fbm(q * vec2(.50,.85)) - .5;
        float x = uv.x - .5 + wind * (.28 + .61*y);
        float n = fbm(q * vec2(1.58,.92) + wind * 1.8);
        float d = .37 - abs(x) - y * .43 + (n - .5) * (.31 + .59*y);
        float a = smoothstep(-.055,.067,d) * smoothstep(0.,.14,y)
                * (1. - smoothstep(.72,1.,y)) * (1. - smoothstep(.36,.49,abs(uv.x-.5)));
        float core = smoothstep(.04,.26,d) * (.24 + .76*n);
        vec3 c = mix(vec3(.74,.024,.002), vec3(1.75,.37,.018), smoothstep(.15,.67,y));
        c += vec3(.94,.56,.06) * (core + smoothstep(.59,.88,y));
        gl_FragColor = spark(c * a * (.29 + .44*n) * sqrt(uFire));
      }`,
  }),
  get enamel() { return once('enamel', () => std({ color: 0xffffff, roughness: .42, vertexColors: true }, { room: true, gloss: true, fColor: '{ float near = 1. - smoothstep(2.5, 8., length(vWPos - cameraPosition)); float a = rn(vWPos.xy*8. + vWPos.z*6.), b = rn(vWPos.xz*24. + vWPos.y*22.); diffuseColor.rgb *= .91 + .12*a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.055,.030), smoothstep(.80,.87,b*.6 + a*.4)*.75*near); }' })); },
  // Старинная игрушечная лошадка «в яблоках»: живописная музейная роспись конца XIX века в естественной боковой развёртке тела —
  // гроздья мягких жемчужно-серебристых «яблок» на округлом крупе, бёдрах и плечах, растворяющиеся в чистой тёплой слоновой кости на шее, груди, мордочке и ногах
  get dapple() {
    return once('dapple', () => std({ color: 0xffffff, roughness: .62, vertexColors: true }, {
      room: true, glow: { back: .24, fwd: .16, pow: 2.6 },
      vPars: 'varying vec3 vObj;', vMain: 'vObj = position;', fPars: 'varying vec3 vObj;',
      fColor: /* glsl */`{
        // Анатомическая боковая развёртка с плавным разворотом по дуге округлого крупа — яблоки остаются круглыми без обрезаний и искажений
        float midW = 1. - smoothstep(.16, .27, abs(vObj.z));
        float phi = atan(vObj.y - .575, abs(vObj.x) + .025);
        float sY = mix(vObj.y, .575 + .115 * phi, .55 * midW);
        // Деликатная ручная асимметрия между левым и правым боками и мягкий живописный контур кисти
        float side = vObj.x >= 0. ? 1. : -1.;
        float pz = vObj.z + side * .0045 + (rn(vec2(vObj.z, sY) * 26. + vec2(3.1, 7.4)) - .5) * .0085;
        float py = sY + side * .0035 * sin(vObj.z * 14.) + (rn(vec2(vObj.z, sY) * 26. + vec2(11.7, 2.3)) - .5) * .0085;
        // Композиция музейных розеток: (z, sY, радиус, выразительность) — выразительные на крупе и бёдрах, изящная гроздь на плече, лёгкий переход под попоной
        const vec4 SPOTS[19] = vec4[19](
          vec4(-.156, .628, .0235, 1.00), vec4(-.200, .602, .0215, .96), vec4(-.138, .574, .0210, .95),
          vec4(-.184, .548, .0205, .92),  vec4(-.110, .622, .0175, .80), vec4(-.170, .676, .0175, .80),
          vec4(-.228, .562, .0170, .78),  vec4(-.212, .512, .0168, .76), vec4(-.164, .500, .0162, .72),
          vec4(-.116, .526, .0155, .68),  vec4(-.194, .472, .0135, .52),
          vec4( .144, .586, .0205, .90),  vec4( .118, .538, .0185, .84), vec4( .176, .546, .0168, .72),
          vec4( .150, .634, .0162, .68),  vec4( .138, .498, .0145, .56),
          vec4(-.072, .510, .0142, .48),  vec4(-.012, .496, .0132, .36), vec4( .068, .514, .0142, .50)
        );
        // Мягкое сизо-серебристое облако подмалёвка на крупе, верхнем бедре и плече
        vec2 c0 = (vec2(vObj.z, sY) - vec2(-.168, .578)) / vec2(.088, .098);
        vec2 c1 = (vec2(vObj.z, sY) - vec2(-.195, .490)) / vec2(.066, .068);
        vec2 c2 = (vec2(vObj.z, sY) - vec2( .140, .560)) / vec2(.064, .080);
        vec2 c3 = (vec2(vObj.z, sY) - vec2(-.005, .505)) / vec2(.120, .048);
        float croupC = exp(-dot(c0, c0)), haunchC = exp(-dot(c1, c1)) * .62;
        float shldrC = exp(-dot(c2, c2)) * .80, flankC = exp(-dot(c3, c3)) * .30;
        float cloud = clamp(max(max(croupC, haunchC), max(shldrC, flankC)), 0., 1.);
        // Чистая жемчужная слоновая кость на шее, груди, мордочке, нижней части живота и ног
        float cleanZone = (1. - smoothstep(.182, .236, vObj.z)) * (1. - smoothstep(.685, .755, vObj.y)) * smoothstep(.39, .47, vObj.y);
        float frontClean = 1. - (1. - smoothstep(.018, .058, abs(vObj.x))) * smoothstep(.09, .19, vObj.z);
        float mask = cleanZone * frontClean;
        float pearlSum = 0., haloSum = 0.;
        for (int i = 0; i < 19; i++) {
          vec4 sp = SPOTS[i];
          float d = length(vec2((pz - sp.x) * .96, (py - sp.y) * 1.04)) / sp.z;
          float dh = (d - 1.05) / .42;
          pearlSum = max(pearlSum, exp(-d * d * 1.95) * sp.w);
          haloSum += exp(-dh * dh) * sp.w * .55;
        }
        float halo = (1. - exp(-haloSum * .85)) * (1. - pearlSum * .85) * mask;
        float pearl = pearlSum * mask;
        float stipple = rn(vec2(vObj.z, sY) * 55.) * .5 + rn(vec2(vObj.z, sY) * 115. + 4.2) * .5;
        float cloudStip = cloud * mask * (.85 + .30 * stipple);
        float silk = rn(vObj.zy * 6.5 + vObj.x * 4.) * .6 + rn(vObj.xz * 13.) * .4;
        vec3 base = diffuseColor.rgb * (.94 + .09 * silk);
        // Мягкое сизо-жемчужное облако и деликатный серебристый ореол вокруг тёплых светлых «яблок» (линейный RGB)
        vec3 col = mix(base, base * vec3(.56, .565, .60), cloudStip);
        col = mix(col, col * vec3(.58, .585, .62), halo);
        col = mix(col, base * vec3(1.14, 1.13, 1.09), pearl * .58);
        // Нежная антикварная тонировка к щиколоткам ног и кончику мордочки
        float legTint = (1. - smoothstep(.15, .42, vObj.y)) * .22;
        float muzzle = smoothstep(.37, .48, vObj.z) * .11;
        diffuseColor.rgb = mix(col, col * vec3(.75, .74, .73), clamp(legTint + muzzle, 0., .30));
      }`,
    }));
  },
  get rubber() { return once('rubber', () => std({ color: 0x161618, roughness: .36, side: THREE.DoubleSide }, { room: true, gloss: true })); },
  get straw() { return once('straw', () => std({ map: straw(), roughness: .82, side: THREE.DoubleSide, vertexColors: true }, { room: true, glow: { back: .3, fwd: .2 } })); },
  get hide() { return once('hide', () => std({ color: 0xffffff, roughness: .48, vertexColors: true }, { room: true, gloss: true, fColor: '{ float a = rn(vWPos.xy*5. + vWPos.z*4.)*.5 + rn(vWPos.xz*12. + vWPos.y*9.)*.5; diffuseColor.rgb *= .64 + .68*a; }', fRough: 'roughnessFactor = .38 + .28*rn(vWPos.xy*7. + vWPos.z*6.);', fNormal: '{ float near = 1. - smoothstep(2.0, 6.5, length(vWPos - cameraPosition)); vec2 q = vWPos.xz*38. + vWPos.y*32.; float e = .4; normal = normalize(normal + .08*near*vec3(rn(q + vec2(e, 0.)) - rn(q - vec2(e, 0.)), rn(q + vec2(0., e)) - rn(q - vec2(0., e)), 0.)); }' })); },
  get cloth() { return once('cloth', () => { const l = linen(); return std({ map: l.map, normalMap: l.normalMap, normalScale: v2(.44, .44), roughness: .95, side: THREE.DoubleSide, vertexColors: true }, { room: true, glow: { back: .16, fwd: .14, pow: 3 }, fColor: 'diffuseColor.rgb *= 1.18;' }); }); },
  get portrait() { return once('portrait', () => std({ map: tex(paintPortrait(), { wrap: false }), color: new THREE.Color(1.42, 1.50, 1.62), roughness: .52, vertexColors: true }, { room: true, gloss: true })); },
  get estateArt() { return once('estateArt', () => std({ map: ASSETS.estateArt ?? sheet_(), roughness: .82, vertexColors: false }, { room: true })); },
  get rugDining() { return once('rugDining', () => {
    const map = ASSETS.rugDining ?? diningMap('rug-dining.webp');
    const normalMap = diningMap('rug-dining-n.webp', false);
    map.wrapS = map.wrapT = normalMap.wrapS = normalMap.wrapT = THREE.ClampToEdgeWrapping;
    // На общем плане читаются узлы, на близком — пряжа. Для её мелких
    // бликов берём внутреннюю часть той же карты, без утолщения у каймы.
    return std({ map, normalMap, normalScale: v2(.82, .82), roughness: .96,
      side: THREE.DoubleSide, vertexColors: true }, { room: true, fColor: /* glsl */`{
        vec2 tuft = abs(fract(vMapUv * 3.21 + .13) * 2. - 1.);
        vec2 nap = texture2D(normalMap, .06 + .88 * tuft).rg - .5;
        diffuseColor.rgb *= (1. + dot(nap, vec2(.84, .61))) * mix(.42, 1., floorAO(vWPos.xz));
      }` });
  }); },
  get rugStudy() { return once('rugStudy', () => { const l = linen(); return std({ map: ASSETS.rugStudy ?? weave(), normalMap: l.normalMap, normalScale: v2(.30, .30), roughness: .96, side: THREE.DoubleSide, vertexColors: true }, { room: true, fColor: '{ if (vWPos.y < .03) diffuseColor.rgb *= mix(.42, 1., floorAO(vWPos.xz)); }' }); }); },
  get rugNursery() { return once('rugNursery', () => { const l = linen(); return std({ map: ASSETS.rugNursery ?? weave(), normalMap: l.normalMap, normalScale: v2(.34, .34), roughness: .96, transparent: true, alphaTest: .04, side: THREE.DoubleSide, vertexColors: false }, { room: true, fColor: '{ if (vWPos.y < .03) diffuseColor.rgb *= mix(.42, 1., floorAO(vWPos.xz)); }' }); }); },
  // Дворянская дорожка из камчатного дамастового льна с мережкой и ажурным коклюшечным кружевом по краям (столовая)
  get tableRunner() { return once('tableRunner', () => { const l = linen(); return std({ map: ASSETS.tableRunner ?? weave(), normalMap: l.normalMap, normalScale: v2(.24, .24), roughness: .90, transparent: true, alphaTest: .14, side: THREE.DoubleSide, vertexColors: false }, { room: true, glow: { back: .24, fwd: .18, pow: 2.6 } }); }); },
  get print() { return once('print', () => std({ map: sheet_(), roughness: .66, side: THREE.DoubleSide, vertexColors: true }, { room: true, gloss: true })); },
  get weave() { return once('weave', () => { const l = linen(); return std({ map: weave(), roughness: .97, side: THREE.DoubleSide, vertexColors: true }, { room: true, uniforms: { tLinen: { value: l.map } }, fPars: 'uniform sampler2D tLinen; float gAO;', fColor: 'diffuseColor.rgb *= .74 + .32*texture2D(tLinen, vWPos.xz*vec2(4.5) + vWPos.y*2.8).r; if (vWPos.y < .03) diffuseColor.rgb *= mix(.36, 1., floorAO(vWPos.xz));' }); }); },
  // Префиксы wood_ и cloth_ сохраняют привязку текстур в open-nursery-blender.py.
  // Вощёный орех кровати. В крупных порах матовее, на гладких волокнах — тёплый блик.
  get wood_bed() { return once('bedWood', () => antiqueWood(ASSETS.walnut, {
    nScale: .24, roughBase: .39, clearcoat: .32, clearcoatRoughness: .32,
    midTone: [.1257, .0435, .0162],
  })); },
  get cloth_bed() { return once('bedLinen', () => bedFabric('linen')); },
  get cloth_quilt() { return once('bedDuvet', () => bedFabric('quilt')); },
  get cloth_sprig() { return once('bedSprig', () => bedFabric('sprig')); },
  get bedThrow() { return once('bedThrow', () => std({
    map: bedThrowTex(), normalMap: clone(linen().normalMap, 4.5, 2.6), normalScale: v2(.27, .27),
    roughness: .93, side: THREE.DoubleSide, vertexColors: true,
  }, { room: true, glow: { back: .16, fwd: .12, pow: 2.8 } })); },
  get pillowLace() { return once('pillowLace', () => std({
    map: laceEdge(), transparent: true, alphaTest: .045, depthWrite: false,
    side: THREE.DoubleSide, roughness: .93, color: 0xfffcf6, vertexColors: true,
  }, { room: true, glow: { back: .48, fwd: .38, pow: 2.2 } })); },
  // Полупрозрачная марля-кисея для детского сачка для бабочек
  get gauze() { return once('gauze', () => { const l = linen(); return std({ map: l.map, transparent: true, opacity: .54, depthWrite: false, side: THREE.DoubleSide, roughness: .96, color: 0xf6f2e8 }, { room: true, glow: { back: .95, fwd: .75, pow: 2.4 }, fEnd: 'diffuseColor.a = clamp(diffuseColor.a * (.78 + .42 * pow(1. - abs(dot(normalize(vViewPosition), normal)), 1.8)), .28, .82);' }); }); },
  // Мягкая контактная тень вокруг края овального коврика (приземляет ковёр на деревянные половицы)
  get rugShadow() { return once('rugShadow', () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; void main(){ float r = vU.y; float a = smoothstep(1.0, .25, r) * .36 * smoothstep(0., .18, r); gl_FragColor = vec4(.11, .08, .05, a); }' })); },
  // стекло и свет
  get glass() { return once('glass', () => std({ color: 0xffffff, roughness: .05, transparent: true, side: THREE.DoubleSide, depthWrite: false }, { room: true, gloss: true, glass: { min: .05, max: .62, pow: 2.4, spec: .8 } })); },
  get crystal() { return once('crystal', () => std({ color: 0xffffff, roughness: .07, transparent: true, side: THREE.DoubleSide, vertexColors: true }, { room: true, gloss: true, fNormal: 'normal = normalize(mix(normal, normalize(floor(normal*vec3(4.2, 3.4, 4.2)) + .5), .72));', glass: { min: .10, max: .80, pow: 1.5, spec: 1.4 } })); },
  get sheer() {
    // Живая дышащая кисея: в открытом световом проёме между гардинами (и на всех окнах без гардин — детская, сени)
    // надувается легко и воздушно; за боковыми гардинами (столовая, кабинет) строго ограничена по глубине (<= 44 мм),
    // математически исключая всплывание кисеи поверх гардин даже при ураганном порыве wind = 1.0!
    const breeze = /* glsl */`{
      float hang = smoothstep(.04, 1., clamp(1. - uv.y, 0., 1.)), b = hang * hang * (1.16 - .16 * hang);
      float isWest = step(position.x, -6.8) * step(6.6, position.z);
      vec3 inDir = mix(vec3(0., 0., 1.), vec3(1., 0., 0.), isWest);
      vec3 alongDir = mix(vec3(1., 0., 0.), vec3(0., 0., 1.), isWest);
      float along = dot(position, alongDir), s = swayAt(position.xz), w = uWind.z, t = uTime;
      // Маска свободного проёма: в столовой (x ≈ 3.62) и кабинете (z ≈ 8.35) край кисеи за гардинами держится позади гардин
      float isDiningWin = step(2.6, position.x) * step(position.x, 4.6) * (1. - isWest);
      float openDining = 1. - smoothstep(.18, .32, abs(position.x - 3.62));
      float openStudy = 1. - smoothstep(.26, .40, abs(position.z - 8.35));
      float freeAir = mix(mix(1., openDining, isDiningWin), openStudy, isWest);
      float rawBill = (s * .145 + .022 * w) * b * (.68 + .32 * sin(along * 3.0 - t * 1.15))
                    + .016 * (w + .16) * sin(hang * 6.2 - t * 2.1 + along * 2.5) * hang
                    + .008 * (w + .10) * sin(hang * 11.5 - t * 3.2 + along * 4.8) * hang;
      float bill = mix(clamp(rawBill * .34, -.008 * hang, .044), clamp(rawBill, -.014 * hang, .185), freeAir);
      float drift = .018 * (s + .08 * w) * b * sin(t * 1.05 + along * 1.9) * (.35 + .65 * freeAir);
      transformed += inDir * bill + alongDir * drift;
      transformed.y += abs(bill) * .12 * hang;
    }`;
    return once('sheer', () => std({ map: curtainLace(), transparent: true, side: THREE.DoubleSide, roughness: .94, color: 0xfbf7ef, depthWrite: false }, { room: true, vMain: breeze, glow: { back: 1.75, fwd: 1.65, pow: 2.3 }, fEnd: 'diffuseColor.a = min(1., diffuseColor.a*(.84 + .32*pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.2)));' }));
  },
  get drape() {
    // Тяжёлые льняные усадебные портьеры (столовая, кабинет): естественный вес ткани, мягкое дыхание в порыве ветра;
    // в столовой полотнище закреплено шнуровым подхватом у uv.y ≈ .43 — у подхвата ткань удерживается ровно, а свободный низ дышит у паркета.
    const breeze = /* glsl */`{
      float hang = smoothstep(.03, 1., clamp(1. - uv.y, 0., 1.)), b = hang * hang;
      float isWest = step(position.x, -6.8) * step(6.6, position.z);
      float isDiningTie = step(2.5, position.x) * step(position.x, 4.8) * step(position.z, 3.2) * (1. - isWest);
      vec3 inDir = mix(vec3(0., 0., 1.), vec3(1., 0., 0.), isWest);
      vec3 alongDir = mix(vec3(1., 0., 0.), vec3(0., 0., 1.), isWest);
      float along = dot(position, alongDir), s = swayAt(position.xz), w = uWind.z, t = uTime;
      // В столовой мягко фиксируем узел подхвата (uv.y ≈ .43), оставляя живое дыхание напуску сверху и свободному низу в пол
      float tiePin = 1. - .92 * exp(-pow((uv.y - .43) / .13, 2.));
      float lowerFree = smoothstep(.46, .04, uv.y);
      float dampTie = mix(1., .22 * tiePin + .42 * lowerFree, isDiningTie);
      float bill = ((s * .066 + .010 * w) * b * (.68 + .32 * sin(along * 2.4 - t * .92))
                  + .006 * (w + .14) * sin(hang * 5.0 - t * 1.75 + along * 2.0) * hang) * dampTie;
      float drift = .008 * (s + .08 * w) * b * sin(t * .88 + along * 1.5) * dampTie;
      transformed += inDir * max(bill, -.004 * hang * dampTie) + alongDir * drift;
    }`;
    const l = linen();
    return once('drape', () => std({ map: l.map, normalMap: l.normalMap, normalScale: v2(.22, .22), roughness: .94, side: THREE.DoubleSide, vertexColors: true }, {
      room: true, vMain: breeze, vUv: 'vec2(uv.x * 1.15, uv.y * 2.8)',
      vPars: 'varying vec2 vDrUv;', vNormal: 'vDrUv = uv;',
      fPars: 'varying vec2 vDrUv;',
      glow: { back: .42, fwd: .24, pow: 2.6 },
      fColor: /* glsl */`{
        // Натуральный неотбелённый тяжёлый лён: мягкая продольная слаб-фактура, тёплая глубина нитей и деликатный подшитый край с тканой каймой внизу
        float slub = rn(vec2(vDrUv.x * 26., vDrUv.y * 5.5)) * .55 + rn(vec2(vDrUv.x * 8., vDrUv.y * 22.)) * .45;
        float fwY = max(fwidth(vDrUv.y), .002);
        float hemBand = smoothstep(.018 - fwY, .018 + fwY, vDrUv.y) * (1. - smoothstep(.046 - fwY, .046 + fwY, vDrUv.y));
        float hemLine = (1. - smoothstep(.0, max(.0035, fwY * 1.6), abs(vDrUv.y - .054))) * smoothstep(.03, .005, fwY);
        float hemShadow = smoothstep(.06, .0, vDrUv.y) * .06;
        diffuseColor.rgb *= (1.14 + .09 * slub) * (1. - .055 * hemBand - .09 * hemLine - hemShadow);
      }`,
    }));
  },
  milk: (u, y) => std({ color: 0xefece2, roughness: .26, side: THREE.DoubleSide }, { room: true, gloss: true, ...lit(u, [1.9, 1.06, .42], y) }),
  green: (u, y) => std({ color: 0x0e4a26, roughness: .10, side: THREE.DoubleSide }, { room: true, gloss: true, ...lit(u, [.030, .185, .045], y) }),
  pane: (u, y) => std({ color: 0xcfd6cf, roughness: .10, transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false }, { room: true, gloss: true, ...lit(u, [1.1, .55, .18], y) }),
  flame: u => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { uSqueeze: G.uSqueeze, uTime: G.uTime, uLit: u }, vertexShader: 'varying float vY; varying vec3 vN, vV; uniform float uTime, uLit; void main(){ vY = uv.y; vec4 m = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix*m; }', fragmentShader: SQUEEZE_GLSL + 'varying float vY; varying vec3 vN, vV; uniform float uTime, uLit; void main(){ float f = pow(abs(dot(vN, vV)), .8); vec3 c = mix(vec3(6.5,3.6,1.1), vec3(6.,2.2,.35), vY); gl_FragColor = spark(c*f*uLit*(.92 + .08*sin(uTime*11.))); }' }),
  // Антикварный дорожный клетчатый плед, циферблат барометра и старинное фацетное овальное зеркало для сеней
  get seniPlaid() { return once('seniPlaid', () => { const l = linen(); return std({ map: seniPlaidTex(), normalMap: l.normalMap, normalScale: v2(.36, .36), roughness: .94, side: THREE.DoubleSide }, { room: true, glow: { back: .16, fwd: .14, pow: 2.8 } }); }); },
  get barometerDial() { return once('barometerDial', () => std({ map: barometerDialTex(), roughness: .32 }, { room: true, gloss: true })); },
  get seniMirror() {
    return once('seniMirror', () => std({ color: 0xffffff, metalness: .94, roughness: .04 }, {
      room: true, uniforms: { tFox: { value: foxing() } }, vPars: 'varying vec2 vMu;', vMain: 'vMu = uv;', fPars: 'uniform sampler2D tFox; varying vec2 vMu;',
      fEnd: /* glsl */`{
        vec4 k = texture2D(tFox, vMu);
        vec3 wn = normalize(inverseTransformDirection(normal, viewMatrix));
        vec3 vw = normalize(cameraPosition - vWPos);
        vec3 rw = reflect(-vw, wn);
        // Глубокое амальгамное антикварное зеркало: холодно-серебристая глубина с мягким отражением противоположной зелёной панели,
        // светлого дверного проёма на крыльцо с цветущим садом и тёплого фацета по овальному краю
        vec2 q = vMu * 2. - 1.;
        float r = length(q);
        // Внутренний косой фацет стекла по овальному контуру
        float bevel = smoothstep(.82, .94, r) * (1. - smoothstep(.95, 1.0, r));
        // Отражённая перспектива комнаты (переключаем координаты по углу взгляда — живой параллакс при повороте камеры!)
        vec2 refP = vec2(vMu.x + rw.z * .38, vMu.y + rw.y * .42);
        // Нижняя шалфейная панель и верхняя светлая штукатурка противоположной стены
        float isUpper = smoothstep(.34, .42, refP.y);
        vec3 wallRef = mix(vec3(.24, .30, .25), vec3(.56, .52, .44), isUpper);
        // Светлый проём открытой двери на крыльцо с мягким белым цветом вишен и зеленью
        float doorX = smoothstep(.18, .26, refP.x) * (1. - smoothstep(.70, .78, refP.x));
        float doorY = smoothstep(.14, .22, refP.y) * (1. - smoothstep(.84, .92, refP.y));
        float skyGrad = smoothstep(.35, .86, refP.y);
        vec3 gardenRef = mix(vec3(.34, .42, .30), vec3(.86, .88, .86), skyGrad);
        // Мягкий крест переплёта остеклённой двери в отражении
        float barX = 1. - smoothstep(.015, .040, abs(refP.x - .48));
        float barY = 1. - smoothstep(.015, .040, abs(refP.y - .56));
        gardenRef = mix(gardenRef, vec3(.32, .36, .31), max(barX, barY) * .45);
        vec3 refl = mix(wallRef, gardenRef, doorX * doorY * .78);
        // Тонкий диагональный стеклянный блик, бегущий по стеклу при движении камеры
        float sheen = exp(-pow((refP.x * .85 - refP.y * .65 + .10) * 4.5, 2.)) * .22;
        float fres = .22 + .58 * pow(1. - abs(dot(vw, wn)), 2.5);
        vec3 envScale = max(roomE(wn) * 1.10, vec3(.38, .39, .36));
        vec3 glass = (refl * vec3(.90, .94, .92) + vec3(.95, .94, .88) * sheen) * envScale * (.68 + .32 * fres);
        // Деликатная старинная серебристо-тёмная патина амальгамы у самой рамы
        float patina = k.r * (1. - .28 * smoothstep(.78, 1.0, r));
        outgoingLight = mix(vec3(.07, .065, .058) * envScale, glass, patina) + vec3(.38, .39, .36) * envScale * bevel * .42;
      }`,
    }));
  },
  mirror: (tex, mat4) => std({ color: 0xffffff, metalness: 1, roughness: .02 }, {
    room: true,
    uniforms: { tMirror: tex, tFox: { value: foxing() }, uMirrorM: mat4 },
    vPars: 'varying vec2 vMu; varying vec4 vMClip; uniform mat4 uMirrorM;',
    vMain: 'vMu = uv; vMClip = uMirrorM * modelMatrix * vec4(position, 1.);',
    fPars: /* glsl */`uniform sampler2D tMirror; uniform sampler2D tFox; varying vec2 vMu; varying vec4 vMClip;
      vec3 mirrorTap(vec2 uv) {
        vec3 s = min(texture2D(tMirror, clamp(uv, vec2(.003), vec2(.997))).rgb, vec3(7.));
        float l = dot(s, vec3(.2126, .7152, .0722));
        return s / (1. + l * .32);
      }`,
    fEnd: /* glsl */`{
      vec4 k = texture2D(tFox, vMu);
      vec3 wn = normalize(inverseTransformDirection(normal, viewMatrix));
      vec2 muv = clamp(vMClip.xy / max(vMClip.w, 1e-4) * .5 + .5, vec2(.003), vec2(.997));
      // Анизотропный 13-точечный повёрнутый гауссовский фильтр по экранному следу (dFdx/dFdy) в сжатой области Рейнхарда:
      // полностью убирает минификационную рябь и HDR-искры при повороте камеры, сохраняя хрустальную резкость вблизи!
      vec2 mdx = dFdx(muv), mdy = dFdy(muv);
      float lx = length(mdx), ly = length(mdy), maxD = .022;
      if (lx > maxD) mdx *= maxD / lx;
      if (ly > maxD) mdy *= maxD / ly;
      float foot = max(lx, ly);
      float rad = mix(.68, 1.0, smoothstep(.0016, .0038, foot));
      vec2 ex = mdx * rad, ey = mdy * rad;
      vec3 acc = mirrorTap(muv) * .16;
      acc += (mirrorTap(muv + ex * .25 + ey * .10) + mirrorTap(muv - ex * .10 + ey * .25)
            + mirrorTap(muv - ex * .25 - ey * .10) + mirrorTap(muv + ex * .10 - ey * .25)) * .11;
      acc += (mirrorTap(muv + ex * .53 + ey * .11) + mirrorTap(muv + ex * .30 + ey * .45)
            + mirrorTap(muv - ex * .11 + ey * .53) + mirrorTap(muv - ex * .45 + ey * .30)
            + mirrorTap(muv - ex * .53 - ey * .11) + mirrorTap(muv - ex * .30 - ey * .45)
            + mirrorTap(muv + ex * .11 - ey * .53) + mirrorTap(muv + ex * .45 - ey * .30)) * .05;
      float al = dot(acc, vec3(.2126, .7152, .0722));
      vec3 c = acc / max(1. - al * .32, .12);
      // Мягкая фильтрация краевой патины по fwidth, чтобы рамка амальгамы не рябила под косыми углами
      float fwM = max(fwidth(vMu.x), fwidth(vMu.y));
      float edgeD = min(min(vMu.x, 1. - vMu.x), min(vMu.y, 1. - vMu.y));
      float patina = mix(k.r, .74 + .26 * smoothstep(.008, .055, edgeD), smoothstep(.006, .030, fwM) * .60);
      float fres = .025 + .055 * pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.);
      outgoingLight = mix(vec3(.07, .062, .052) * roomE(wn), c * vec3(.97, .96, .94), patina) + roomE(wn) * (.005 * k.g + fres * .035);
    }`,
  }),
};
