// Материалы комнат. Антикварный орех, четвертной дуб и дамастовая обивка из художественных текстур;
// все процедурные швы и шумы фильтруются через fwidth() и затухают с расстоянием — без ряби в сенях и комнатах.
import * as THREE from 'three';
import { std, phys, G, SQUEEZE_GLSL } from '../render/shading.js';
import { wood, linen, brass, applyRep, curtainLace, straw, tex } from '../world/textures.js';
import { ASSETS } from '../world/assets.js';
import { parquet, damask, nurseryPaper, stripes, sheet_, weave, foxing, porcelainPlateTex } from './textures.js';
import { paintPortrait } from './portrait.js';

const memo = {}, once = (k, f) => memo[k] ??= f(), v2 = (a, b) => new THREE.Vector2(a, b), v3 = (...a) => new THREE.Vector3(...a), v4 = (...a) => new THREE.Vector4(...a);
const W = () => applyRep(wood()), GRAIN = 'vec3(.285,.180,.108)';
const clone = (t, x, y) => { const q = t.clone(); q.repeat.set(x, y); q.needsUpdate = true; return q; };

const floorCode = tint => /* glsl */`{ vec2 q = vWPos.xz; float walk = 0.; for (int i = 0; i < 3; i++) { vec4 s = uWalk[i]; vec2 a = q - s.xy, b = s.zw - s.xy; float h = clamp(dot(a, b)/max(dot(b, b), .01), 0., 1.); walk = max(walk, (1. - smoothstep(.08, .62, length(a - b*h) + (rn(q*3.1) - .5)*.34))*step(.01, dot(b, b))); } gWalk = walk; gAO = floorAO(q); float big = rn(q*1.3)*.6 + rn(q*4.7)*.4; ${tint} diffuseColor.rgb *= mix(.55, 1., gAO); }`;
const parq = (tone, walk) => { const p = parquet(); return std({ map: p.map, normalMap: p.normalMap, roughnessMap: p.roughnessMap, normalScale: v2(.55, .55) }, { room: true, gloss: true, uniforms: { uTone: { value: v3(...tone) }, uWalk: { value: walk.map(w => v4(...w)) } }, fPars: 'uniform vec3 uTone; uniform vec4 uWalk[3]; float gWalk, gAO;',
  fColor: floorCode('diffuseColor.rgb *= uTone*(.86 + .26*big); diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.33))*vec3(1.34,1.12,.86), gWalk*.42);'), fRough: 'roughnessFactor = clamp(roughnessFactor*(.74 + .34*gWalk) + (rn(vWPos.xz*2.3) - .5)*.14, .16, 1.);' }); };
// Половые доски: fwidth-фильтрация щелей и мягкая граница краски полностью убирают муар и рябь на пологих углах в сенях и детской
const boards = (tone, bare, walk, o) => { const w = W(); return std({ map: w.map, normalMap: w.normalMap, roughnessMap: w.roughnessMap, normalScale: v2(.24, .24) }, { room: true, gloss: true, uniforms: { uTone: { value: v3(...tone) }, uBare: { value: v3(...bare) }, uWalk: { value: walk.map(w => v4(...w)) }, uPlank: { value: v3(o.w, o.wear, o.x) }, uGap: { value: o.gap ?? .55 } }, fPars: 'uniform vec3 uTone, uBare, uPlank; uniform vec4 uWalk[3]; uniform float uGap; float gWalk, gAO, gPaint;',
  fColor: floorCode(/* glsl */`{ float a = mix(q.y, q.x, uPlank.z)/uPlank.x, id = floor(a), f = abs(fract(a) - .5)*uPlank.x; float fw = max(fwidth(a) * uPlank.x, .0012); float gap = smoothstep(uPlank.x*.5 - .0028 - fw, uPlank.x*.5 - .0028 + fw, f) * (1. - smoothstep(.005, .022, fw)); float hs = rh(vec2(id, 3.7)); vec4 k = texture2D(map, vMapUv + vec2(hs*3., hs*5.)); vec3 wd = k.rgb/${GRAIN}*uBare*(.84 + .26*hs); float th = uPlank.y + (big - .5)*.34 + gWalk*.38 + smoothstep(uPlank.x*.5 - .018, uPlank.x*.5, f)*.06; float pfw = max(.16, fwidth(k.a) * 1.8); gPaint = smoothstep(th - pfw, th + pfw, k.a); vec3 pt = uTone*(.88 + .15*hs + .07*k.a)*mix(vec3(1.), k.rgb/${GRAIN}, .08); diffuseColor.rgb = mix(wd, pt, gPaint)*(1. - uGap*gap); }`), fRough: 'roughnessFactor = mix(.72, .50 + .12*rn(vWPos.xz*2.6), gPaint);' }); };
const paper = (map, size, o = {}) => std({ map: clone(map, 1 / size, 1 / size), roughness: .93 }, { room: true, uniforms: { uGhost: { value: v4(...(o.ghost ?? [0, 0, 0, 0])) }, uTop: { value: o.top ?? 3.2 }, uAge: { value: v3(...(o.age ?? [.72, .60, .42])) } }, fPars: 'uniform vec4 uGhost; uniform float uTop; uniform vec3 uAge;',
  fColor: /* glsl */`{ float st = smoothstep(.52, .86, rn(vec2(vWPos.x + vWPos.z, vWPos.y)*vec2(1.1, .75) + 3.)*.7 + rn(vec2(vWPos.x - vWPos.z, vWPos.y)*3.7)*.3); float top = smoothstep(uTop - .55, uTop, vWPos.y + (rn(vec2(vWPos.x + vWPos.z)*2.1) - .5)*.35); diffuseColor.rgb *= mix(vec3(1.), uAge, st*.36 + top*.30);
    if (uGhost.z > 0. && vWPos.z > 9.) { vec2 d = abs(vWPos.xy - uGhost.xy) - uGhost.zw; float e = max(d.x, d.y), in1 = (1. - smoothstep(-.018, .018, e)); diffuseColor.rgb = mix(diffuseColor.rgb*.92, diffuseColor.rgb*vec3(1.24,1.23,1.18), in1); diffuseColor.rgb *= 1. - .22*(1. - smoothstep(.0, .022, abs(e)))*(.6 + .4*rn(vWPos.xy*9.)); } }` });
const lit = (u, col, y) => ({ uniforms: { uLit: u, uLitCol: { value: v3(...col) }, uLitY: { value: v2(...y) } }, fPars: 'uniform float uLit; uniform vec3 uLitCol; uniform vec2 uLitY; varying float vHy;', vPars: 'varying float vHy;', vMain: 'vHy = position.y;', fEmissive: `{ float rim = .50 + .50*abs(dot(normalize(vViewPosition), normal)), low = clamp((uLitY.x - vHy)/uLitY.y, 0., 1.); totalEmissiveRadiance += uLitCol*rim*uLit*(.34 + 1.5*low*low); }` });

// Вспомогательная сборка антикварной древесины (орех/дуб) из фото-текстур с единым шейдером через uniform-параметры
function antiqueWood(asset, { taps = null, nScale = .34, roughBase = .38, midTone = [.1257, .0435, .0162] } = {}) {
  if (asset) {
    return std({
      map: asset.map, normalMap: asset.normalMap, roughnessMap: asset.roughnessMap,
      normalScale: v2(nScale, nScale), roughness: 1.0, vertexColors: true,
    }, {
      room: true, gloss: true, taps,
      uniforms: { uWoodMid: { value: v3(...midTone) }, uWoodRK: { value: roughBase / .40 } },
      fPars: 'uniform vec3 uWoodMid; uniform float uWoodRK;',
      fColor: '{ vec3 norm = clamp(diffuseColor.rgb / uWoodMid, vec3(.28), vec3(2.25)); float patina = rn(vWPos.xy * 2.1 + vWPos.z * 1.8); diffuseColor.rgb = mix(vec3(1.), norm, .88) * (.96 + .20 * patina); }',
      fRough: 'roughnessFactor = clamp(roughnessFactor * uWoodRK + (rn(vWPos.xy * 2.8 + vWPos.z * 2.4) - .5) * .10, .24, .78);',
    });
  }
  const w = W();
  return std({ map: w.map, normalMap: w.normalMap, normalScale: v2(.20, .20), roughness: roughBase, vertexColors: true }, { room: true, gloss: true, taps, fColor: `{ vec3 g = texture2D(map, vMapUv).rgb/${GRAIN}; float a = rn(vWPos.xy*2.3 + vWPos.z*1.9); diffuseColor.rgb = mix(vec3(1.), g, .78)*(.84 + .28*a); }`, fRough: 'roughnessFactor = .34 + .22*rn(vWPos.xy*3.1 + vWPos.zz*2.7);' });
}

export const R = {
  // полы
  get parquet() { return once('parquet', () => parq([.98, .98, .98], [[.95, 2.4, 1.1, 5.0], [1.1, 5.0, 2.06, 8.0], [1.1, 4.2, -1.4, 5.3]])); },
  get parquetDark() { return once('parquetDark', () => parq([.78, .72, .63], [[-1.4, 7.27, -3.6, 8.0], [-2.52, 6.6, -3.6, 8.0], [-3.6, 8.0, -4.6, 9.6]])); },
  get boards() { return once('boards', () => boards([.54, .48, .38], [.44, .34, .24], [[-1.4, 5.24, -3.6, 4.6], [-2.52, 6.7, -3.6, 4.6], [-3.6, 4.6, -5.9, 3.5]], { w: .172, wear: .18, x: 1, gap: .34 })); },
  get boardsSeni() { return once('boardsSeni', () => boards([.21, .125, .072], [.27, .20, .135], [[4.9, 4.42, 7.4, 4.86], [6.0, 4.6, 6.2, 6.6], [0, 0, 0, 0]], { w: .236, wear: .38, x: 0, gap: .44 })); },
  get bricks() { return once('bricks', () => boards([.25, .17, .10], [.30, .21, .13], [[2.06, 8, 2.6, 9.6], [2.6, 9.6, 3.8, 10.2], [0, 0, 0, 0]], { w: .21, wear: .72, x: 1, gap: .48 })); },
  // стены
  get damask() { return once('damask', () => paper(damask(), .54, { top: 3.2, age: [.80, .68, .48] })); },
  get floral() { return once('floral', () => paper(nurseryPaper(), .48, { top: 3.1, age: [.84, .74, .56] })); },
  get stripes() { return once('stripes', () => paper(stripes(), .44, { top: 3.2, age: [.84, .78, .66], ghost: [-3.10, 2.20, .31, .25] })); },
  // Побелка и штукатурка: высокочастотный шум и трещины затухают по fwidth и дистанции — без зернистой ряби в сенях
  get plaster() { return once('plaster', () => std({ color: 0xffffff, roughness: .95, vertexColors: true }, { room: true, fColor: '{ float dist = length(vWPos - cameraPosition), near = 1. - smoothstep(2.2, 7.5, dist); float a = rn(vWPos.xz*1.1 + vWPos.y*1.7)*.55 + rn(vWPos.xy*4.3 + vWPos.z*3.1)*.45; float brush = rn(vec2(vWPos.x*12. + vWPos.z*12., vWPos.y*5.5)), b = rn(vWPos.xy*24. + vWPos.zz*22.); diffuseColor.rgb *= (.90 + .14*a) * mix(1., (.97 + .055*brush)*(.985 + .03*b), near); float cr = abs(rn(vWPos.xz*.9 + vWPos.y*.8 + 7.) - .5 + (rn(vWPos.xz*6. + vWPos.y*5.) - .5)*.08); float cfw = max(.012, fwidth(cr)*2.2); diffuseColor.rgb *= 1. - .15*(1. - smoothstep(.0, cfw, cr))*smoothstep(.50, .74, a)*near; }' })); },
  // Масляная краска на панелях, наличниках и рамах: спокойный матово-атласный финиш без блеска-ряби на косяках и оконных переплётах
  get paint() { return once('paint', () => { const w = W(); return std({ map: w.map, normalMap: w.normalMap, roughnessMap: w.roughnessMap, normalScale: v2(.09, .09), vertexColors: true }, { room: true, fPars: 'float gPaint;', fColor: `{ vec4 k = texture2D(map, vMapUv); float big = rn(vWPos.xz*1.7 + vWPos.y*2.3)*.6 + rn(vWPos.xy*4.8 + vWPos.z*3.8)*.4, th = .065 + (big - .5)*.16 + .040*(1. - smoothstep(.02, .35, vWPos.y)); float pfw = max(.13, fwidth(k.a)*2.0); gPaint = smoothstep(th - pfw, th + pfw, k.a); vec3 g = k.rgb/${GRAIN}; diffuseColor.rgb = mix(g*mix(vec3(.24,.165,.10)/max(vColor, vec3(.03)), vec3(.64), .55), (.90 + .08*k.a + .06*big)*mix(vec3(1.), g, .05), gPaint); }`, fRough: 'roughnessFactor = mix(.88, .70 + .12*rn(vWPos.xy*2. + vWPos.z), gPaint);' }); }); },
  // благородная мебель: антикварный орех (стулья, бюро, часы, шкафы) и четвертной старый дуб (буфет, обеденный стол)
  get wood() { return once('wood', () => antiqueWood(ASSETS.walnut, { nScale: .36, roughBase: .38, midTone: [.1257, .0435, .0162] })); },
  get oak() { return once('oak', () => antiqueWood(ASSETS.oak, { nScale: .42, roughBase: .46, midTone: [.2888, .1125, .0330] })); },
  // Нижняя часть буфета в столовой: четвертной старый дуб + 24-точечная фильтрация полутени без гребёнки
  get buffetWood() { return once('buffetWood', () => antiqueWood(ASSETS.oak, { taps: [10, 24], nScale: .42, roughBase: .44, midTone: [.2888, .1125, .0330] })); },
  // Антикварная тканая обивка стульев столовой и кресел (пыльно-терракотовый жаккардовый дамаст в чистом цвете без двойного затемнения)
  get upholstery() {
    return once('upholstery', () => {
      const u = ASSETS.upholstery;
      if (u) {
        return std({ map: u.map, normalMap: u.normalMap, normalScale: v2(.55, .55), roughness: .88, side: THREE.DoubleSide, vertexColors: false }, { room: true, glow: { back: .14, fwd: .10, pow: 3 }, fColor: '{ float wear = rn(vWPos.xz * 3.8 + vWPos.y * 2.7); diffuseColor.rgb *= mix(vec3(.88, .86, .84), vec3(1.08, 1.05, 1.02), wear); }' });
      }
      const l = linen();
      return std({ map: l.map, normalMap: l.normalMap, normalScale: v2(.5, .5), roughness: .94, side: THREE.DoubleSide, vertexColors: true }, { room: true, glow: { back: .16, fwd: .14, pow: 3 }, fColor: 'diffuseColor.rgb *= 1.18;' });
    });
  },
  get raw() { return once('raw', () => { const w = W(); return std({ map: w.map, normalMap: w.normalMap, normalScale: v2(.52, .52), roughness: .88, vertexColors: true }, { room: true, fColor: `diffuseColor.rgb = texture2D(map, vMapUv).rgb/${GRAIN}*(.85 + .26*rn(vWPos.xy*2.3 + vWPos.z*1.9));` }); }); },
  get metal() { return once('metal', () => { const b = brass(); return std({ map: b.map, roughnessMap: b.roughnessMap, normalMap: b.normalMap, normalScale: v2(.36, .36), metalness: 1, roughness: 1.35, vertexColors: true }, { room: true, gloss: true, fColor: 'diffuseColor.rgb *= .88 + .20*rn(vWPos.xy*7. + vWPos.z*5.);' }); }); },
  get iron() { return once('iron', () => std({ color: 0x2a2623, metalness: .55, roughness: .62 }, { room: true })); },
  get china() { return once('china', () => std({ color: 0xffffff, roughness: .24, vertexColors: true, side: THREE.DoubleSide }, { room: true, gloss: true })); },
  get chinaDecor() { return once('chinaDecor', () => std({ map: porcelainPlateTex(), color: 0xeae5da, roughness: .28, side: THREE.DoubleSide }, { room: true, gloss: true })); },
  // Антикварная глазурь голландской изразцовой печи: спокойный тёплый полуматовый глянец без ряби при повороте камеры
  get stoveTile() { return once('stoveTile', () => std({ color: 0xffffff, roughness: .44, vertexColors: true }, { room: true, fColor: '{ float n = rn(vWPos.xy*4.5 + vWPos.z*4.5); diffuseColor.rgb *= .95 + .09*n; }' })); },
  get enamel() { return once('enamel', () => std({ color: 0xffffff, roughness: .42, vertexColors: true }, { room: true, gloss: true, fColor: '{ float near = 1. - smoothstep(2.5, 8., length(vWPos - cameraPosition)); float a = rn(vWPos.xy*8. + vWPos.z*6.), b = rn(vWPos.xz*24. + vWPos.y*22.); diffuseColor.rgb *= .91 + .12*a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.055,.030), smoothstep(.80,.87,b*.6 + a*.4)*.75*near); }' })); },
  // Старинная игрушечная лошадка «в яблоках»: ясные, нежные жемчужно-серые яблоки с fwidth-фильтрацией и спокойным атласным лаком (без ряби)
  get dapple() { return once('dapple', () => std({ color: 0xffffff, roughness: .68, vertexColors: true }, { room: true, glow: { back: .24, fwd: .16, pow: 2.6 }, vPars: 'varying vec3 vObj;', vMain: 'vObj = position;', fPars: 'varying vec3 vObj;',
    fColor: `{ vec2 q = vec2(vObj.x * 1.1 + vObj.z * 1.25, vObj.y * 1.1) * 13.5; float fw = max(length(fwidth(q)), .045); vec2 i = floor(q), f = fract(q) - .5; float d = length(f - (vec2(rh(i), rh(i + 5.)) - .5) * .36); float ring = smoothstep(.18 - fw, .34 + fw, d) * (1. - smoothstep(.36 - fw, .54 + fw, d)); float spot = 1. - smoothstep(.14 - fw, .34 + fw, d); float chance = smoothstep(.18, .54, rh(i + 9.)); float zone = smoothstep(.28, .52, vObj.y) * (1. - smoothstep(.78, .92, vObj.y)); float dap = chance * zone; float n = rn(q * .5) * .65 + rn(q * 1.4) * .35; vec3 base = diffuseColor.rgb * (.88 + .14 * n); base = mix(base, base * vec3(.66, .65, .64), ring * dap * .72); base = mix(base, base * vec3(1.14, 1.13, 1.11), spot * dap * .65); float legTint = (1. - smoothstep(.10, .38, vObj.y)) * .28; diffuseColor.rgb = mix(base, base * vec3(.72, .70, .68), legTint); }` })); },
  get rubber() { return once('rubber', () => std({ color: 0x1c1b1e, roughness: .54, side: THREE.DoubleSide }, { room: true })); },
  get straw() { return once('straw', () => std({ map: straw(), roughness: .82, side: THREE.DoubleSide, vertexColors: true }, { room: true, glow: { back: .3, fwd: .2 } })); },
  get hide() { return once('hide', () => std({ color: 0xffffff, roughness: .48, vertexColors: true }, { room: true, gloss: true, fColor: '{ float a = rn(vWPos.xy*5. + vWPos.z*4.)*.5 + rn(vWPos.xz*12. + vWPos.y*9.)*.5; diffuseColor.rgb *= .64 + .68*a; }', fRough: 'roughnessFactor = .38 + .28*rn(vWPos.xy*7. + vWPos.z*6.);', fNormal: '{ float near = 1. - smoothstep(2.0, 6.5, length(vWPos - cameraPosition)); vec2 q = vWPos.xz*38. + vWPos.y*32.; float e = .4; normal = normalize(normal + .08*near*vec3(rn(q + vec2(e, 0.)) - rn(q - vec2(e, 0.)), rn(q + vec2(0., e)) - rn(q - vec2(0., e)), 0.)); }' })); },
  get cloth() { return once('cloth', () => { const l = linen(); return std({ map: l.map, normalMap: l.normalMap, normalScale: v2(.44, .44), roughness: .95, side: THREE.DoubleSide, vertexColors: true }, { room: true, glow: { back: .16, fwd: .14, pow: 3 }, fColor: 'diffuseColor.rgb *= 1.18;' }); }); },
  get portrait() { return once('portrait', () => std({ map: tex(paintPortrait(), { wrap: false }), color: new THREE.Color(1.42, 1.50, 1.62), roughness: .52, vertexColors: true }, { room: true, gloss: true })); },
  get print() { return once('print', () => std({ map: sheet_(), roughness: .66, side: THREE.DoubleSide, vertexColors: true }, { room: true, gloss: true })); },
  get weave() { return once('weave', () => { const l = linen(); return std({ map: weave(), roughness: .97, side: THREE.DoubleSide, vertexColors: true }, { room: true, uniforms: { tLinen: { value: l.map } }, fPars: 'uniform sampler2D tLinen; float gAO;', fColor: 'diffuseColor.rgb *= .74 + .32*texture2D(tLinen, vWPos.xz*vec2(4.5) + vWPos.y*2.8).r; if (vWPos.y < .03) diffuseColor.rgb *= mix(.55, 1., floorAO(vWPos.xz));' }); }); },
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
    // Лёгкие льняные гардины (столовая, кабинет): стоят на переднем плане и колышутся синхронно с ветром, никогда не проваливаясь за кисею
    const breeze = /* glsl */`{
      float hang = smoothstep(.04, 1., clamp(1. - uv.y, 0., 1.)), b = hang * hang;
      float isWest = step(position.x, -6.8) * step(6.6, position.z);
      vec3 inDir = mix(vec3(0., 0., 1.), vec3(1., 0., 0.), isWest);
      vec3 alongDir = mix(vec3(1., 0., 0.), vec3(0., 0., 1.), isWest);
      float along = dot(position, alongDir), s = swayAt(position.xz), w = uWind.z, t = uTime;
      float bill = (s * .068 + .010 * w) * b * (.68 + .32 * sin(along * 2.4 - t * .95)) + .006 * (w + .14) * sin(hang * 5.0 - t * 1.8 + along * 2.0) * hang;
      transformed += inDir * max(bill, -.005 * hang) + alongDir * (.008 * (s + .08 * w) * b * sin(t * .9 + along * 1.5));
    }`;
    const l = linen();
    return once('drape', () => std({ map: l.map, normalMap: l.normalMap, normalScale: v2(.40, .40), roughness: .94, side: THREE.DoubleSide, vertexColors: true }, { room: true, vMain: breeze, vUv: 'vec2(uv.x, uv.y * 2.4)', glow: { back: .34, fwd: .30, pow: 2.8 }, fColor: 'diffuseColor.rgb *= 1.18;' }));
  },
  milk: (u, y) => std({ color: 0xefece2, roughness: .26, side: THREE.DoubleSide }, { room: true, gloss: true, ...lit(u, [1.9, 1.06, .42], y) }),
  green: (u, y) => std({ color: 0x0e4a26, roughness: .10, side: THREE.DoubleSide }, { room: true, gloss: true, ...lit(u, [.030, .185, .045], y) }),
  pane: (u, y) => std({ color: 0xcfd6cf, roughness: .10, transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false }, { room: true, gloss: true, ...lit(u, [1.1, .55, .18], y) }),
  flame: u => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { uSqueeze: G.uSqueeze, uTime: G.uTime, uLit: u }, vertexShader: 'varying float vY; varying vec3 vN, vV; uniform float uTime, uLit; void main(){ vY = uv.y; vec4 m = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix*m; }', fragmentShader: SQUEEZE_GLSL + 'varying float vY; varying vec3 vN, vV; uniform float uTime, uLit; void main(){ float f = pow(abs(dot(vN, vV)), .8); vec3 c = mix(vec3(6.5,3.6,1.1), vec3(6.,2.2,.35), vY); gl_FragColor = spark(c*f*uLit*(.92 + .08*sin(uTime*11.))); }' }),
  mirror: (tex, mat4) => std({ color: 0xffffff, metalness: 1, roughness: .02 }, { room: true, uniforms: { tMirror: tex, tFox: { value: foxing() }, uMirrorM: mat4 }, vPars: 'varying vec2 vMu; varying vec4 vMClip; uniform mat4 uMirrorM;', vMain: 'vMu = uv; vMClip = uMirrorM * modelMatrix * vec4(position, 1.);', fPars: 'uniform sampler2D tMirror; uniform sampler2D tFox; varying vec2 vMu; varying vec4 vMClip;',
    fEnd: '{ vec4 k = texture2D(tFox, vMu); vec3 wn = normalize(inverseTransformDirection(normal, viewMatrix)); vec2 muv = clamp(vMClip.xy / max(vMClip.w, 1e-4) * .5 + .5, vec2(.002), vec2(.998)); vec3 c = min(texture2D(tMirror, muv).rgb, vec3(7.)); float fres = .025 + .055 * pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.); outgoingLight = mix(vec3(.07,.062,.052)*roomE(wn), c * vec3(.97, .96, .94), k.r) + roomE(wn) * (.005 * k.g + fres * .035); }' }),
};
