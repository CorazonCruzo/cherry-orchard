// Материалы комнат. Оттенок каждой детали записан в вершинах, поэтому на всю комнату хватает десятка материалов.
import * as THREE from 'three';
import { std, phys, G, SQUEEZE_GLSL } from '../render/shading.js';
import { wood, linen, brass, applyRep, curtainLace, straw, tex } from '../world/textures.js';
import { parquet, damask, nurseryPaper, stripes, sheet_, weave, foxing } from './textures.js';
import { paintPortrait } from './portrait.js';

const memo = {}, once = (k, f) => memo[k] ??= f(), v2 = (a, b) => new THREE.Vector2(a, b), v3 = (...a) => new THREE.Vector3(...a), v4 = (...a) => new THREE.Vector4(...a);
const W = () => applyRep(wood()), GRAIN = 'vec3(.285,.180,.108)';
const clone = (t, x, y) => { const q = t.clone(); q.repeat.set(x, y); q.needsUpdate = true; return q; };

const floorCode = tint => /* glsl */`{ vec2 q = vWPos.xz; float walk = 0.; for (int i = 0; i < 3; i++) { vec4 s = uWalk[i]; vec2 a = q - s.xy, b = s.zw - s.xy; float h = clamp(dot(a, b)/max(dot(b, b), .01), 0., 1.); walk = max(walk, (1. - smoothstep(.08, .62, length(a - b*h) + (rn(q*3.1) - .5)*.34))*step(.01, dot(b, b))); } gWalk = walk; gAO = floorAO(q); float big = rn(q*1.3)*.6 + rn(q*4.7)*.4; ${tint} diffuseColor.rgb *= mix(.55, 1., gAO); }`;
const parq = (tone, walk) => { const p = parquet(); return std({ map: p.map, normalMap: p.normalMap, roughnessMap: p.roughnessMap, normalScale: v2(.55, .55) }, { room: true, gloss: true, uniforms: { uTone: { value: v3(...tone) }, uWalk: { value: walk.map(w => v4(...w)) } }, fPars: 'uniform vec3 uTone; uniform vec4 uWalk[3]; float gWalk, gAO;',
  fColor: floorCode('diffuseColor.rgb *= uTone*(.86 + .26*big); diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.33))*vec3(1.34,1.12,.86), gWalk*.42);'), fRough: 'roughnessFactor = clamp(roughnessFactor*(.74 + .34*gWalk) + (rn(vWPos.xz*2.3) - .5)*.14, .16, 1.);' }); };
const boards = (tone, bare, walk, o) => { const w = W(); return std({ map: w.map, normalMap: w.normalMap, roughnessMap: w.roughnessMap, normalScale: v2(.42, .42) }, { room: true, gloss: true, uniforms: { uTone: { value: v3(...tone) }, uBare: { value: v3(...bare) }, uWalk: { value: walk.map(w => v4(...w)) }, uPlank: { value: v3(o.w, o.wear, o.x) }, uGap: { value: o.gap ?? .55 } }, fPars: 'uniform vec3 uTone, uBare, uPlank; uniform vec4 uWalk[3]; uniform float uGap; float gWalk, gAO, gPaint;',
  fColor: floorCode(/* glsl */`{ float a = mix(q.y, q.x, uPlank.z)/uPlank.x, id = floor(a), f = abs(fract(a) - .5)*uPlank.x; float gap = smoothstep(uPlank.x*.5 - .0036, uPlank.x*.5 - .0012, f), hs = rh(vec2(id, 3.7)); vec4 k = texture2D(map, vMapUv + vec2(hs*3., hs*5.)); vec3 wd = k.rgb/${GRAIN}*uBare*(.82 + .30*hs); float th = uPlank.y + (big - .5)*.38 + gWalk*.40 + smoothstep(uPlank.x*.5 - .018, uPlank.x*.5, f)*.08; gPaint = smoothstep(th - .16, th + .16, k.a); vec3 pt = uTone*(.86 + .18*hs + .08*k.a)*mix(vec3(1.), k.rgb/${GRAIN}, .09); diffuseColor.rgb = mix(wd, pt, gPaint)*(1. - uGap*gap); }`), fRough: 'roughnessFactor = mix(.66, .40 + .12*rn(vWPos.xz*3.), gPaint);' }); };
const paper = (map, size, o = {}) => std({ map: clone(map, 1 / size, 1 / size), roughness: .93 }, { room: true, uniforms: { uGhost: { value: v4(...(o.ghost ?? [0, 0, 0, 0])) }, uTop: { value: o.top ?? 3.2 }, uAge: { value: v3(...(o.age ?? [.72, .60, .42])) } }, fPars: 'uniform vec4 uGhost; uniform float uTop; uniform vec3 uAge;',
  fColor: /* glsl */`{ float u = vMapUv.x*7.3, st = smoothstep(.52, .86, rn(vec2(vWPos.x + vWPos.z, vWPos.y)*vec2(1.1, .75) + 3.)*.7 + rn(vec2(vWPos.x - vWPos.z, vWPos.y)*3.7)*.3); float top = smoothstep(uTop - .55, uTop, vWPos.y + (rn(vec2(vWPos.x + vWPos.z)*2.1) - .5)*.35); diffuseColor.rgb *= mix(vec3(1.), uAge, st*.36 + top*.30);
    if (uGhost.z > 0. && vWPos.z > 9.) { vec2 d = abs(vWPos.xy - uGhost.xy) - uGhost.zw; float e = max(d.x, d.y), in1 = (1. - smoothstep(-.018, .018, e)); diffuseColor.rgb = mix(diffuseColor.rgb*.92, diffuseColor.rgb*vec3(1.24,1.23,1.18), in1); diffuseColor.rgb *= 1. - .22*(1. - smoothstep(.0, .022, abs(e)))*(.6 + .4*rn(vWPos.xy*9.)); } }` });
const lit = (u, col, y) => ({ uniforms: { uLit: u, uLitCol: { value: v3(...col) }, uLitY: { value: v2(...y) } }, fPars: 'uniform float uLit; uniform vec3 uLitCol; uniform vec2 uLitY; varying float vHy;', vPars: 'varying float vHy;', vMain: 'vHy = position.y;', fEmissive: `{ float rim = .50 + .50*abs(dot(normalize(vViewPosition), normal)), low = clamp((uLitY.x - vHy)/uLitY.y, 0., 1.); totalEmissiveRadiance += uLitCol*rim*uLit*(.34 + 1.5*low*low); }` });

export const R = {
  // полы
  get parquet() { return once('parquet', () => parq([.98, .98, .98], [[.95, 2.4, 1.1, 5.0], [1.1, 5.0, 2.06, 8.0], [1.1, 4.2, -1.4, 5.3]])); },
  get parquetDark() { return once('parquetDark', () => parq([.78, .72, .63], [[-1.4, 7.27, -3.6, 8.0], [-2.52, 6.6, -3.6, 8.0], [-3.6, 8.0, -4.6, 9.6]])); },
  get boards() { return once('boards', () => boards([.54, .48, .38], [.44, .34, .24], [[-1.4, 5.24, -3.6, 4.6], [-2.52, 6.7, -3.6, 4.6], [-3.6, 4.6, -5.9, 3.5]], { w: .172, wear: .18, x: 1, gap: .36 })); },
  get boardsSeni() { return once('boardsSeni', () => boards([.25, .118, .056], [.29, .21, .14], [[4.9, 4.42, 7.4, 4.86], [6.0, 4.6, 6.2, 6.6], [0, 0, 0, 0]], { w: .236, wear: .34, x: 0, gap: .54 })); },
  get bricks() { return once('bricks', () => boards([.25, .17, .10], [.30, .21, .13], [[2.06, 8, 2.6, 9.6], [2.6, 9.6, 3.8, 10.2], [0, 0, 0, 0]], { w: .21, wear: .72, x: 1, gap: .55 })); },
  // стены
  get damask() { return once('damask', () => paper(damask(), .54, { top: 3.2, age: [.80, .68, .48] })); },
  get floral() { return once('floral', () => paper(nurseryPaper(), .48, { top: 3.1, age: [.84, .74, .56] })); },
  get stripes() { return once('stripes', () => paper(stripes(), .44, { top: 3.2, age: [.84, .78, .66], ghost: [-3.10, 2.20, .31, .25] })); },
  get plaster() { return once('plaster', () => std({ color: 0xffffff, roughness: .95, vertexColors: true }, { room: true, fColor: '{ float a = rn(vWPos.xz*1.1 + vWPos.y*1.7)*.55 + rn(vWPos.xy*4.3 + vWPos.z*3.1)*.45, brush = rn(vec2(vWPos.x*16. + vWPos.z*16., vWPos.y*6.5)), b = rn(vWPos.xy*31. + vWPos.zz*29.); diffuseColor.rgb *= (.89 + .15*a)*(.96 + .07*brush)*(.98 + .04*b); float cr = abs(rn(vWPos.xz*.9 + vWPos.y*.8 + 7.) - .5 + (rn(vWPos.xz*7. + vWPos.y*5.) - .5)*.10); diffuseColor.rgb *= 1. - .18*(1. - smoothstep(.0, .006, cr))*smoothstep(.48, .72, a); }' })); },
  get paint() { return once('paint', () => { const w = W(); return std({ map: w.map, normalMap: w.normalMap, roughnessMap: w.roughnessMap, normalScale: v2(.38, .38), vertexColors: true }, { room: true, gloss: true, fPars: 'float gPaint;', fColor: `{ vec4 k = texture2D(map, vMapUv); float big = rn(vWPos.xz*1.7 + vWPos.y*2.3)*.6 + rn(vWPos.xy*5.1 + vWPos.z*4.)*.4, th = .085 + (big - .5)*.20 + .05*(1. - smoothstep(.02, .35, vWPos.y)); gPaint = smoothstep(th - .05, th + .05, k.a); vec3 g = k.rgb/${GRAIN}; diffuseColor.rgb = mix(g*mix(vec3(.24,.165,.10)/max(vColor, vec3(.03)), vec3(.62), .55), (.88 + .12*k.a + .08*big)*mix(vec3(1.), g, .07), gPaint); }`, fRough: 'roughnessFactor = mix(.8, .46 + .14*rn(vWPos.xy*2. + vWPos.z), gPaint);' }); }); },
  // мебель
  get wood() { return once('wood', () => { const w = W(); return std({ map: w.map, normalMap: w.normalMap, normalScale: v2(.20, .20), roughness: .40, vertexColors: true }, { room: true, gloss: true, fColor: `{ vec3 g = texture2D(map, vMapUv).rgb/${GRAIN}; float a = rn(vWPos.xy*2.3 + vWPos.z*1.9); diffuseColor.rgb = mix(vec3(1.), g, .78)*(.84 + .28*a); }`, fRough: 'roughnessFactor = .32 + .26*rn(vWPos.xy*3.1 + vWPos.zz*2.7) + .10*rn(vWPos.xz*17.);' }); }); },
  // Нижняя часть буфета в столовой: 24-точечная фильтрация полутени убирает гребёнку от переплёта и кисеи на солнечном пятне
  get buffetWood() { return once('buffetWood', () => { const w = W(); return std({ map: w.map, normalMap: w.normalMap, normalScale: v2(.20, .20), roughness: .38, vertexColors: true }, { room: true, gloss: true, taps: [10, 24], fColor: `{ vec3 g = texture2D(map, vMapUv).rgb/${GRAIN}; float a = rn(vWPos.xy*2.3 + vWPos.z*1.9); diffuseColor.rgb = mix(vec3(1.), g, .78)*(.86 + .26*a); }`, fRough: 'roughnessFactor = .30 + .24*rn(vWPos.xy*3.1 + vWPos.zz*2.7) + .10*rn(vWPos.xz*17.);' }); }); },
  get raw() { return once('raw', () => { const w = W(); return std({ map: w.map, normalMap: w.normalMap, normalScale: v2(.7, .7), roughness: .86, vertexColors: true }, { room: true, fColor: `diffuseColor.rgb = texture2D(map, vMapUv).rgb/${GRAIN}*(.84 + .28*rn(vWPos.xy*2.3 + vWPos.z*1.9));` }); }); },
  get metal() { return once('metal', () => { const b = brass(); return std({ map: b.map, roughnessMap: b.roughnessMap, normalMap: b.normalMap, normalScale: v2(.4, .4), metalness: 1, roughness: 1.35, vertexColors: true }, { room: true, gloss: true, fColor: 'diffuseColor.rgb *= .88 + .20*rn(vWPos.xy*7. + vWPos.z*5.);' }); }); },
  get iron() { return once('iron', () => std({ color: 0x2a2623, metalness: .55, roughness: .62 }, { room: true })); },
  get china() { return once('china', () => std({ color: 0xffffff, roughness: .20, vertexColors: true, side: THREE.DoubleSide }, { room: true, gloss: true })); },
  get enamel() { return once('enamel', () => std({ color: 0xffffff, roughness: .38, vertexColors: true }, { room: true, gloss: true, fColor: '{ float a = rn(vWPos.xy*9. + vWPos.z*7.), b = rn(vWPos.xz*31. + vWPos.y*27.); diffuseColor.rgb *= .90 + .14*a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.055,.030), smoothstep(.80,.86,b*.6 + a*.4)*.8); }' })); },
  get dapple() { return once('dapple', () => std({ color: 0xffffff, roughness: .46, vertexColors: true }, { room: true, gloss: true, vPars: 'varying vec3 vObj;', vMain: 'vObj = position;', fPars: 'varying vec3 vObj;', // яблоки по серой краске, на сгибах краска облезла до дерева
    fColor: `{ vec2 q = vec2(vObj.x + vObj.z, vObj.y)*19.; vec2 i = floor(q), f = fract(q) - .5; float d = length(f - (vec2(rh(i), rh(i + 5.)) - .5)*.5), ap = (1. - smoothstep(.16, .40, d))*step(.30, rh(i + 9.)); float n = rn(q*.7)*.6 + rn(q*2.9)*.4; diffuseColor.rgb *= mix(.62 + .5*n, 1.30, ap*.75); float w = smoothstep(.815, .87, n + .24*(1. - smoothstep(.06, .24, vObj.y))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24,.145,.075)*(.7 + .6*rn(q*vec2(.8,6.))), w); }` })); },
  get rubber() { return once('rubber', () => std({ color: 0x17171a, roughness: .24, side: THREE.DoubleSide }, { room: true, gloss: true })); },
  get straw() { return once('straw', () => std({ map: straw(), roughness: .82, side: THREE.DoubleSide, vertexColors: true }, { room: true, glow: { back: .3, fwd: .2 } })); },
  get hide() { return once('hide', () => std({ color: 0xffffff, roughness: .46, vertexColors: true }, { room: true, gloss: true, fColor: '{ float a = rn(vWPos.xy*5. + vWPos.z*4.)*.5 + rn(vWPos.xz*13. + vWPos.y*9.)*.5; diffuseColor.rgb *= .62 + .72*a; }', fRough: 'roughnessFactor = .36 + .30*rn(vWPos.xy*8. + vWPos.z*7.);', fNormal: '{ vec2 q = vWPos.xz*46. + vWPos.y*39.; float e = .4; normal = normalize(normal + .10*vec3(rn(q + vec2(e, 0.)) - rn(q - vec2(e, 0.)), rn(q + vec2(0., e)) - rn(q - vec2(0., e)), 0.)); }' })); },
  get cloth() { return once('cloth', () => { const l = linen(); return std({ map: l.map, normalMap: l.normalMap, normalScale: v2(.5, .5), roughness: .95, side: THREE.DoubleSide, vertexColors: true }, { room: true, glow: { back: .16, fwd: .14, pow: 3 }, fColor: 'diffuseColor.rgb *= 1.18;' }); }); },
  get portrait() { return once('portrait', () => std({ map: tex(paintPortrait(), { wrap: false }), color: new THREE.Color(1.42, 1.50, 1.62), roughness: .52, vertexColors: true }, { room: true, gloss: true })); },   // масло под старым лаком
  get print() { return once('print', () => std({ map: sheet_(), roughness: .66, side: THREE.DoubleSide, vertexColors: true }, { room: true, gloss: true })); },
  get weave() { return once('weave', () => { const l = linen(); return std({ map: weave(), roughness: .97, side: THREE.DoubleSide, vertexColors: true }, { room: true, uniforms: { tLinen: { value: l.map } }, fPars: 'uniform sampler2D tLinen; float gAO;', fColor: 'diffuseColor.rgb *= .72 + .34*texture2D(tLinen, vWPos.xz*vec2(5.) + vWPos.y*3.).r; if (vWPos.y < .03) diffuseColor.rgb *= mix(.55, 1., floorAO(vWPos.xz));' }); }); },
  // стекло и свет
  get glass() { return once('glass', () => std({ color: 0xffffff, roughness: .05, transparent: true, side: THREE.DoubleSide, depthWrite: false }, { room: true, gloss: true, glass: { min: .05, max: .62, pow: 2.4, spec: .8 } })); },
  get crystal() { return once('crystal', () => std({ color: 0xffffff, roughness: .07, transparent: true, side: THREE.DoubleSide, vertexColors: true }, { room: true, gloss: true, fNormal: 'normal = normalize(mix(normal, normalize(floor(normal*vec3(4.2, 3.4, 4.2)) + .5), .72));', glass: { min: .10, max: .80, pow: 1.5, spec: 1.4 } })); },
  get sheer() {
    // Живая дышащая кисея на всех окнах дома: колышется и надувается внутрь комнаты от летнего ветерка, тепло светится на просвет.
    const breeze = /* glsl */`{
      float hang = clamp(1. - uv.y, 0., 1.), b = hang * hang * (1.18 - .18 * hang);
      float isWest = step(position.x, -6.8) * step(6.6, position.z);
      vec3 inDir = mix(vec3(0., 0., 1.), vec3(1., 0., 0.), isWest);
      vec3 alongDir = mix(vec3(1., 0., 0.), vec3(0., 0., 1.), isWest);
      float along = dot(position, alongDir), s = swayAt(position.xz), w = uWind.z, t = uTime;
      float bill = (s * .26 + .035 * w) * b * (.65 + .35 * sin(along * 3.2 - t * 1.15))
                 + .022 * (w + .18) * sin(hang * 6.5 - t * 2.2 + along * 2.6) * hang
                 + .011 * (w + .12) * sin(hang * 12. - t * 3.4 + along * 5.0) * hang;
      float drift = .028 * (s + .10 * w) * b * sin(t * 1.05 + along * 1.9);
      transformed += inDir * max(bill, -.022 * hang) + alongDir * drift;
      transformed.y += abs(bill) * .14 * hang;
    }`;
    return once('sheer', () => std({ map: curtainLace(), transparent: true, side: THREE.DoubleSide, roughness: .94, color: 0xf8f3e8, depthWrite: false }, { room: true, vMain: breeze, glow: { back: 1.55, fwd: 1.45, pow: 2.4 }, fEnd: 'diffuseColor.a = min(1., diffuseColor.a*(.86 + .52*pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.)));' }));
  },
  get drape() {
    // Лёгкие льняные шторы (столовая, кабинет): мягко дышат на ветерке чуть тяжелее кисеи и тёпло просвечивают по краям складок.
    const breeze = /* glsl */`{
      float hang = clamp(1. - uv.y, 0., 1.), b = hang * hang;
      float isWest = step(position.x, -6.8) * step(6.6, position.z);
      vec3 inDir = mix(vec3(0., 0., 1.), vec3(1., 0., 0.), isWest);
      vec3 alongDir = mix(vec3(1., 0., 0.), vec3(0., 0., 1.), isWest);
      float along = dot(position, alongDir), s = swayAt(position.xz), w = uWind.z, t = uTime;
      float bill = (s * .075 + .010 * w) * b * (.65 + .35 * sin(along * 2.5 - t * .95)) + .007 * (w + .14) * sin(hang * 5.2 - t * 1.8 + along * 2.1) * hang;
      transformed += inDir * max(bill, -.008 * hang) + alongDir * (.009 * (s + .08 * w) * b * sin(t * .9 + along * 1.5));
    }`;
    const l = linen();
    return once('drape', () => std({ map: l.map, normalMap: l.normalMap, normalScale: v2(.45, .45), roughness: .94, side: THREE.DoubleSide, vertexColors: true }, { room: true, vMain: breeze, vUv: 'vec2(uv.x, uv.y * 2.4)', glow: { back: .34, fwd: .30, pow: 2.8 }, fColor: 'diffuseColor.rgb *= 1.18;' }));
  },
  milk: (u, y) => std({ color: 0xefece2, roughness: .26, side: THREE.DoubleSide }, { room: true, gloss: true, ...lit(u, [1.9, 1.06, .42], y) }),
  green: (u, y) => std({ color: 0x0e4a26, roughness: .10, side: THREE.DoubleSide }, { room: true, gloss: true, ...lit(u, [.030, .185, .045], y) }),
  pane: (u, y) => std({ color: 0xcfd6cf, roughness: .10, transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false }, { room: true, gloss: true, ...lit(u, [1.1, .55, .18], y) }),
  flame: u => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { uSqueeze: G.uSqueeze, uTime: G.uTime, uLit: u }, vertexShader: 'varying float vY; varying vec3 vN, vV; uniform float uTime, uLit; void main(){ vY = uv.y; vec4 m = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix*m; }', fragmentShader: SQUEEZE_GLSL + 'varying float vY; varying vec3 vN, vV; uniform float uTime, uLit; void main(){ float f = pow(abs(dot(vN, vV)), .8); vec3 c = mix(vec3(6.5,3.6,1.1), vec3(6.,2.2,.35), vY); gl_FragColor = spark(c*f*uLit*(.92 + .08*sin(uTime*11.))); }' }),
  mirror: tex => std({ color: 0xffffff, metalness: 1, roughness: .04 }, { room: true, uniforms: { tMirror: tex, tFox: { value: foxing() }, uFrom: { value: v3() } }, vPars: 'varying vec2 vMu;', vMain: 'vMu = uv;', fPars: 'uniform samplerCube tMirror; uniform sampler2D tFox; uniform vec3 uFrom; varying vec2 vMu;',
    fEnd: '{ vec4 k = texture2D(tFox, vMu); vec3 wn = normalize(inverseTransformDirection(normal, viewMatrix)), r = reflect(normalize(vWPos - cameraPosition), wn); vec3 a = (uRoomLo[0] - vWPos)/r, b = (uRoomHi[0] - vWPos)/r, m = max(a, b); float t = min(m.x, min(m.y, m.z)); vec3 h = vWPos + r*t - uFrom; vec3 c = textureLod(tMirror, vec3(-h.x, h.yz), 0.).rgb; outgoingLight = mix(vec3(.05,.045,.035)*roomE(wn), c*vec3(.80,.79,.70), k.r) + roomE(wn)*.018*k.g; }' }),
};
