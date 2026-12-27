// Тульский самовар: ваза с ложками, решётка с углями, точёные ручки, краник с воротком, конфорка с живым заварником.
// Высоты в метрах от подноса; ось самовара — начало координат, краник смотрит в +z.
import * as THREE from 'three';
import { rng, V, merge, put, beam, lathe, latheHard, tube, sawn, mesh, smooth, clamp, lerp, damp, easeInOut, TAU } from '../core/util.js';
import { std, phys, enliven } from '../render/shading.js';
import { M, specAA } from './materials.js';
import { stamp, medal } from './textures.js';
import { Steam } from './steam.js';

// Восемь одинаковых шагов на ложку. Косинус даёт плавные гребни и впадины.
const FLUTES = 16;
const flutes = (a, t, p) => 1 + .026 * smooth(.132, .152, p.y) * smooth(.244, .194, p.y) * (.14 - .5 * Math.cos(a * FLUTES));
export const TAP = { y: .166, z: .197, out: .121 };
const POT_HOME = { x: 0, y: .451, z: 0, ry: -.62, rz: 0 };
// Контрольные точки кубического Безье: сначала подъём строго вверх над зубцами короны, затем широкий дуговой обход тулова и ручки,
// поворот носиком наружу (+z) к чашке (ry: -.62 → -(PI + .18)) — ноль пересечений геометрии на всём пути
const POT_P1 = { x: .035, y: .585, z: .065 };
const POT_P2 = { x: .265, y: .355, z: .255 };
const POT_POUR = { x: .147, y: .131, z: .232, ry: -(Math.PI + .18), rz: -.66 };

export class Samovar {
  constructor() {
    this.group = new THREE.Group(); this.group.name = 'самовар';
    this.temp = 25; this.fire = 0; this.draft = 0; this.draftOpen = false; this.draftTimer = 0;
    this.tapOpen = false; this.tap = 0; this.water = 1; this.boilHeld = 0; this.smokeAmt = 0;
    this.pendingTap = false; this.pendingBrew = false;
    this.brew = { phase: 'idle', pos: 0, hold: 0, flow: 0 }; // непрерывная хореография верхнего чайника (pos ∈ [0,1])
    const B = M.brass, S = 56, g = this.group;
    // поддон и ножки
    const base = [put(beam(.172, .015, .172, .005), [0, .030, 0])]; for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) base.push(put(lathe([[0, 0], [.010, .001], [.0145, .009], [.011, .018], [.006, .023]], 14), [x * .068, 0, z * .068]));
    base.push(latheHard([[.080, .037], [.081, .043, 1], [.078, .047], [.068, .053], [.060, .062], [.058, .070, 1], [.0605, .072], [.0605, .077, 1], [.050, .078]], S));
    base.push(latheHard([[.050, .108], [.0605, .109, 1], [.0605, .114, 1], [.056, .116], [.054, .121], [.057, .126]], S));
    const bars = 18; for (let i = 0; i < bars; i++) { const a = i / bars * TAU; base.push(put(tube([[0, .076, .0545], [.0035, .085, .0565], [0, .093, .0575], [-.0035, .101, .0565], [0, .110, .0545]], .0024, 7, { steps: 8, caps: false }), [0, 0, 0], [0, a, 0]), put(tube([[0, .076, .0545], [-.0035, .085, .0565], [0, .093, .0575], [.0035, .101, .0565], [0, .110, .0545]], .0024, 7, { steps: 8, caps: false }), [0, 0, 0], [0, a, 0])); }
    // стенка, круг, крышка, кувшин: цельный гладкий пояс без пересекающих стенку тор-колец (исправляет тёмную поперечную полосу)
    const wall = lathe([[.056, .125], [.062, .130], [.078, .143], [.101, .169], [.120, .202], [.1335, .238], [.1395, .268], [.1375, .295], [.129, .317], [.119, .330], [.115, .336]], FLUTES * 8, { smoothPts: 42, shape: flutes, uvScale: [2, 1] });
    // Отдельная полировка только для большой криволинейной стенки.
    const polish = specAA(enliven(B.clone(), {
      shade: false,
      // В углублениях остаётся немного патины. UV обходит стенку дважды.
      // Когда шаг ложек становится меньше двух пикселей, узор исчезает.
      fRough: /* glsl */`{
        float phase = vMapUv.x * ${(FLUTES / 2).toFixed(1)};
        float band = smoothstep(.02, .17, vMapUv.y) * (1. - smoothstep(.40, .60, vMapUv.y));
        float groove = .5 + .5 * cos(2. * PI * phase);
        float patina = band * groove * groove * (1. - smoothstep(.14, .48, fwidth(phase)));
        roughnessFactor += .056 * patina;
        diffuseColor.rgb *= 1. - vec3(.12, .15, .18) * patina;
      }`,
    }), { centroid: true, radius: .11, scale: .45, minR: .35, grazing: .40 });
    g.add(mesh(wall, polish, { name: 'самовар: тулово' }));
    base.push(latheHard([[.115, .336], [.1235, .338, 1], [.1265, .341], [.1265, .347], [.1235, .350, 1], [.117, .352]], S), lathe([[.1175, .3512], [.114, .356], [.107, .363], [.092, .372], [.074, .379], [.060, .385], [.053, .392], [.0505, .398]], S, { smoothPts: 18 }), latheHard([[.0505, .398], [.0535, .400, 1], [.0535, .405, 1], [.047, .407], [.0455, .424], [.050, .431], [.0615, .435, 1], [.0635, .437], [.0635, .441, 1], [.044, .441], [.040, .400]], S));
    // конфорка-корона
    const crown = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; crown.push(put(tube([[-.0105, .441, 0], [-.0075, .452, .0015], [0, .457, .002], [.0075, .452, .0015], [.0105, .441, 0]], .0021, 7, { steps: 10, caps: false }), [Math.sin(a) * .0615, 0, Math.cos(a) * .0615], [0, a, 0])); } crown.push(put(new THREE.TorusGeometry(.0500, .0023, 8, 64), [0, .449, 0], [Math.PI / 2, 0, 0])); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; crown.push(put(beam(.0024, .009, .013, .0004), [Math.sin(a) * .0555, .445, Math.cos(a) * .0555], [0, a, 0])); }
    // ручки
    const wood = [], brackets = []; for (const s of [-1, 1]) { brackets.push(put(lathe([[0, .004], [.015, .003], [.017, 0], [.017, -.004]], 20), [s * .1365, .284, 0], [0, 0, -s * Math.PI / 2])); for (const z of [-.031, .031]) brackets.push(tube([[s * .128, .272, z * .35], [s * .150, .272, z * .9], [s * .171, .281, z * 1.12], [s * .178, .298, z * 1.12], [s * .173, .309, z * 1.1]], t => .0046 - .001 * t, 9, { steps: 14 }), put(new THREE.SphereGeometry(.0068, 12, 9), [s * .1735, .306, z * 1.12])); wood.push(put(lathe([[.0055, -.036], [.0085, -.033], [.0098, -.024], [.0082, -.014], [.0112, 0], [.0082, .014], [.0098, .024], [.0085, .033], [.0055, .036]], 18, { smoothPts: 30 }), [s * .1735, .306, 0], [Math.PI / 2, 0, 0])); }
    // На тонких дужках берём нормаль внутри видимой части пикселя.
    const trim = specAA(enliven(B.clone(), { shade: false }), {
      scale: 2.8, maxVar: .66, minR: .15, grazing: .39, centroid: true,
    });
    g.add(mesh(merge(brackets), trim, { name: 'самовар: дужки' }));
    for (const s of [-1, 1]) { base.push(put(lathe([[.0065, 0], [.004, .004], [.003, .010]], 12), [s * .083, .374, 0])); wood.push(put(lathe([[.003, 0], [.0062, .002], [.0085, .009], [.0092, .015], [.006, .022], [.0065, .026], [.003, .031], [0, .032]], 16), [s * .083, .382, 0])); }
    base.push(put(lathe([[.007, 0], [.007, .003], [.004, .005], [.004, .010], [.0068, .012], [.0068, .016], [0, .018]], 14), [0, .3715, .086])); // душничок
    // кран
    base.push(put(latheHard([[.0300, 0], [.0300, .003, 1], [.024, .0055], [.021, .010, 1], [.0135, .012], [.011, .020]], 40, { shape: a => 1 + .06 * Math.cos(a * 8) }), [0, TAP.y + .006, .0975], [Math.PI / 2 - .22, 0, 0]));
    base.push(tube([[0, TAP.y + .004, .108], [0, TAP.y + .001, .130], [0, TAP.y, .150]], .0088, 14, { steps: 8 }), put(latheHard([[0, -.023], [.0105, -.022, 1], [.0105, -.018, 1], [.0135, -.016], [.0145, 0], [.0135, .016], [.0115, .018, 1], [.0115, .022, 1], [0, .023]], 24), [0, TAP.y, .158]), put(new THREE.TorusGeometry(.0098, .0021, 7, 20), [0, TAP.y + .001, .140]));
    base.push(tube([[0, TAP.y, .168], [0, TAP.y + .001, .182], [0, TAP.y - .006, .1925], [0, TAP.y - .020, TAP.z], [0, TAP.out + .006, TAP.z]], t => .0080 - .0012 * Math.sin(t * Math.PI) + .0012 * smooth(.85, 1, t), 14, { steps: 18 }), put(new THREE.TorusGeometry(.0084, .0018, 7, 20), [0, TAP.out + .007, TAP.z], [Math.PI / 2, 0, 0]));
    const body = mesh(merge([...base, ...crown]), B, { name: 'самовар: латунь' }), grips = mesh(merge(wood), M.handle, { name: 'самовар: ручки' }); g.add(body, grips);
    // вороток: ажурная «веточка» на пробке крана
    const key = new THREE.Shape(); key.moveTo(-.0045, 0); key.lineTo(.0045, 0); key.bezierCurveTo(.004, .009, .021, .006, .0245, .018); key.bezierCurveTo(.027, .030, .013, .032, .009, .027); key.bezierCurveTo(.010, .038, .005, .043, 0, .048); key.bezierCurveTo(-.005, .043, -.010, .038, -.009, .027); key.bezierCurveTo(-.013, .032, -.027, .030, -.0245, .018); key.bezierCurveTo(-.021, .006, -.004, .009, -.0045, 0); for (const [x, y, r] of [[.0155, .0195, .0052], [-.0155, .0195, .0052], [0, .0155, .0036], [0, .034, .0032]]) { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); key.holes.push(p); }
    this.key = new THREE.Group(); this.key.add(mesh(merge([put(lathe([[.0075, 0], [.0075, .004], [.0042, .006], [.0040, .014], [.0062, .016]], 16), [0, 0, 0]), put(sawn(key, .0042, 10, .0008), [0, .013, 0])]), B, { name: 'вороток' })); this.key.position.set(0, TAP.y + .022, .158); g.add(this.key);
    // клеймо и медали (чистая гравировка без краёв-полосок)
    const patch = lathe([[.1386, .254], [.1405, .268], [.1402, .282], [.1380, .296], [.1342, .307]], 40, { arc: 1.10, start: -.55 }), st = stamp();
    g.add(mesh(patch, std({ map: st, transparent: true, alphaTest: .02, roughness: .58, metalness: .65, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }, { shade: false }), { cast: false, name: 'клеймо' }));
    const med = []; for (const a of [-.98, -.76, .76, .98]) { const p = put(latheHard([[.0116, 0], [.0116, .0012, 1], [.0105, .0018, 1], [0, .0018]], 28), [0, 0, 0], [Math.PI / 2, 0, 0]); const u = p.attributes.uv, q = p.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, q.getX(i) / .0232 + .5, q.getY(i) / .0232 + .5); med.push(put(p, [Math.sin(a) * .1385, .286, Math.cos(a) * .1385], [-.10, a, 0])); }
    const mm = specAA(std({
      color: B.color, metalness: 1, roughness: .39, normalMap: medal(), normalScale: new THREE.Vector2(.32, .32),
    }, { shade: false }), { scale: 2.25, maxVar: .58, grazing: .5, centroid: true });
    this.medals = mm; g.add(mesh(merge(med), mm, { cast: false, name: 'медали' }));
    // угли за решёткой и заслонка
    this.uHeat = { value: 0 }; const coal = enliven(new THREE.MeshStandardMaterial({ color: 0x0c0908, roughness: 1 }), { shade: false, uniforms: { uHeat: this.uHeat }, fPars: 'uniform float uHeat; varying vec3 vLP; float ch(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float cn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z); }', vPars: 'varying vec3 vLP;', vMain: 'vLP = position;', fEmissive: '{ float n = cn(vLP*170. + vec3(0.,-uTime*.12,0.)), b = cn(vLP*60. + uTime*.35); float h = uHeat*(.55 + .65*b); vec3 c = mix(vec3(.9,.06,.008), vec3(1.7,.52,.09), smoothstep(.35,.95,n*h*1.4)); totalEmissiveRadiance += c*smoothstep(.30,.75,n*.75 + h*.42)*h*7.; }' });
    const r = rng(4), lumps = [put(new THREE.CylinderGeometry(.046, .046, .03, 24), [0, .092, 0])]; for (let i = 0; i < 46; i++) { const a = r() * TAU, d = .044 + r() * .005; lumps.push(put(new THREE.IcosahedronGeometry(r.range(.005, .009), 0), [Math.sin(a) * d, r.range(.080, .106), Math.cos(a) * d], [r() * 6, r() * 6, 0])); } g.add(mesh(merge(lumps), coal, { cast: false, name: 'угли' }));
    this.door = new THREE.Group(); const dg = [lathe([[.0600, .079], [.0610, .083], [.0610, .103], [.0600, .107]], 22, { arc: 1.15, start: -.575 }), put(lathe([[.003, 0], [.0026, .005], [.0052, .008], [.0045, .012], [0, .013]], 12), [0, .093, .0605], [Math.PI / 2, 0, 0])]; for (const y of [.0775, .1085]) dg.push(put(new THREE.TorusGeometry(.0615, .0014, 6, 20, 1.15), [0, y, 0], [Math.PI / 2, 0, Math.PI / 2 - .575])); const dm = specAA(enliven(M.brass.clone(), { shade: false }), { scale: 1.9, maxVar: .52 }); dm.side = THREE.DoubleSide; this.doorMat = dm; this.door.add(mesh(merge(dg), dm, { name: 'заслонка поддувала' })); this.door.rotation.y = .42; g.add(this.door);
    this.ember = new THREE.PointLight(0xff7a30, 0, 1.3, 2); this.ember.position.set(0, .075, .10); g.add(this.ember);
    this.buildTeapot();
    // Живая искрящаяся струя кипятка из краника самовара (без флага glass: диффуз и преломление воды не гасятся в 0.08×!)
    this.uPour = { value: 0 }; this.streamLen = { value: .06 }; const sg = tube([[0, 0, 0], [0, -.25, 0], [0, -.5, 0], [0, -.75, 0], [0, -1, 0]], 1, 14, { steps: 28, caps: false });
    const sm = phys({ color: 0xf0f5f6, roughness: .025, metalness: 0, clearcoat: 1.0, clearcoatRoughness: .02, transparent: true, depthWrite: false, envMapIntensity: 2.4, side: THREE.FrontSide }, {
      shade: false, glow: { back: .55, fwd: .92, pow: 2.6 }, glowTint: [.96, .95, .90],
      uniforms: { uPour: this.uPour, uLen: this.streamLen },
      vPars: 'uniform float uPour, uLen; varying float vStT; varying vec3 vStN;',
      vMain: '{ float t = clamp(-position.y, 0., 1.), w = mix(.0046, .0027, sqrt(max(t, 1e-4))); w *= 1. + .14*sin(t*32. - uTime*42.) + .07*sin(t*67. - uTime*58.); transformed.xz = normalize(position.xz)*w*smoothstep(0., .25, uPour) + vec2(.0008*sin(t*9. - uTime*15.), .0008*cos(t*7. - uTime*12.))*t; transformed.y = -t*uLen; vStT = t; vStN = normalize(vec3(position.x, 0., position.z)); }',
      fPars: 'varying float vStT; varying vec3 vStN;',
      fColor: /* glsl */`{
        float fr = pow(1. - saturate(abs(dot(normalize(vViewPosition), normalize(vNormal)))), 1.75);
        float ribbon = .5 + .5 * sin(vStT * 42. - uTime * 38. + atan(vStN.x, vStN.z) * 3.);
        float splash = smoothstep(.70, 1., vStT);
        vec3 col = mix(vec3(.82, .88, .89), vec3(.99, .98, .95), clamp(fr * .80 + ribbon * .30 + splash * .42, 0., 1.));
        float a = clamp(.30 + fr * .56 + ribbon * .14 + splash * .22, .26, .92);
        diffuseColor = vec4(col, a);
      }`,
    });
    this.stream = mesh(sg, sm, { cast: false, name: 'струя кипятка' }); this.stream.position.set(0, TAP.out + .005, TAP.z); this.stream.renderOrder = 12; this.stream.frustumCulled = false; this.stream.visible = false; g.add(this.stream);
    // Густая глянцевая рубиново-янтарная струя крепкой заварки — каждый кадр строго привязана к реальному носику заварника
    this.uBrew = { value: 0 }; this.brewLen = { value: .08 }; const bg = tube([[0, 0, 0], [0, -.25, 0], [0, -.5, 0], [0, -.75, 0], [0, -1, 0]], 1, 14, { steps: 26, caps: false });
    const bm = phys({ color: 0xffffff, roughness: .03, metalness: 0, clearcoat: 1.0, clearcoatRoughness: .022, transparent: true, depthWrite: false, envMapIntensity: 1.85, side: THREE.FrontSide }, {
      shade: false, glow: { back: .55, fwd: .92, pow: 2.8 }, glowTint: [.64, .14, .012],
      uniforms: { uBrew: this.uBrew, uLen: this.brewLen },
      vPars: 'uniform float uBrew, uLen; varying float vBrT;',
      vMain: '{ float t = clamp(-position.y, 0., 1.), w = mix(.0038, .0023, sqrt(max(t, 1e-4))); w *= 1. + .11*sin(t*34. - uTime*39.); transformed.xz = normalize(position.xz)*w*smoothstep(0., .25, uBrew) + vec2(-.014*t*t, -.008*t*t); transformed.y = -t*uLen; vBrT = t; }',
      fPars: 'varying float vBrT;',
      fColor: /* glsl */`{
        float fr = pow(1. - saturate(abs(dot(normalize(vViewPosition), normalize(vNormal)))), 1.6);
        float sheen = .5 + .5 * sin(vBrT * 36. - uTime * 34.);
        // Плотный рубиново-коньячный сердечник струи крепкой русской заварки с тёплым янтарным просветом
        vec3 core = vec3(.14, .018, .0016), rim = vec3(.56, .125, .010);
        vec3 col = mix(core, rim, clamp(fr * .68 + sheen * .16 + vBrT * .14, 0., 1.));
        diffuseColor = vec4(col, clamp(.90 + fr * .08, .88, .98));
      }`,
    });
    this.brewStream = mesh(bg, bm, { cast: false, name: 'струя заварки' }); this.brewStream.position.copy(this.spoutTipNow); this.brewStream.renderOrder = 12; this.brewStream.frustumCulled = false; this.brewStream.visible = false; g.add(this.brewStream);
    // пар из душничка и лёгкий дымок
    this.steamLid = new Steam({ w: .18, h: .48, seed: 1 }); this.steamLid.position.set(0, .3895, .086);
    this.steamPot = new Steam({ w: .12, h: .28, seed: 2, soft: true }); this.steamPot.position.copy(this.spoutTip);
    this.smoke = new Steam({ w: .22, h: .72, seed: 3, smoke: true }); this.smoke.position.set(-.03, .455, -.03);
    g.add(this.steamLid, this.steamPot, this.smoke);
  }
  buildTeapot() {
    const p = new THREE.Group(); p.name = 'заварник'; const china = M.china('pot');
    const body = [lathe([[0, .002], [.026, .002], [.028, 0], [.030, .002], [.031, .006], [.044, .018], [.0545, .036], [.0555, .050], [.048, .066], [.036, .076], [.031, .0785], [.030, .080]], 36, { smoothPts: 24 })];
    const plain = [tube([[.047, .026, 0], [.066, .032, 0], [.077, .052, 0], [.084, .071, 0], [.092, .078, 0]], t => .0125 - .0074 * t, 14, { steps: 18, flat: .88 }), tube([[-.046, .064, 0], [-.066, .074, 0], [-.083, .064, 0], [-.083, .044, 0], [-.068, .028, 0], [-.051, .026, 0]], t => .0042 + .001 * Math.sin(t * 3.14), 8, { steps: 18 }), lathe([[.0305, .080], [.0315, .082], [.029, .086], [.018, .092], [.006, .095], [.0045, .099], [.0085, .104], [.007, .110], [0, .112]], 32, { smoothPts: 20 })];
    p.add(mesh(merge(body), china), mesh(merge(plain), M.white)); const gold = mesh(put(new THREE.TorusGeometry(.0312, .0009, 6, 44), [0, .0818, 0], [Math.PI / 2, 0, 0]), M.brassDull, { cast: false }); p.add(gold);
    p.rotation.order = 'YXZ';
    p.position.set(POT_HOME.x, POT_HOME.y, POT_HOME.z); p.rotation.set(0, POT_HOME.ry, 0);
    this.group.add(p); this.teapot = p; p.updateMatrix();
    this.spoutTip = V(.0925, .0785, 0).applyMatrix4(p.matrix);
    this.spoutTipNow = this.spoutTip.clone();
  }
  // ── Физика огня, заслонки, заварника и кипятка ──
  setDraft(open) {
    this.draftOpen = !!open;
    if (this.draftOpen) { this.draftTimer = 55; this.fuel = Math.min(1.25, (this.fuel ?? 0) + 1); }
    else { this.draftTimer = 0; }
  }
  toggleDraft() { this.setDraft(!this.draftOpen); return this.draftOpen; }
  stoke() { this.setDraft(true); }
  refill() { this.water = 1; this.temp = Math.max(24, this.temp - 18); return true; }
  setTap(open) {
    if (!open) { this.tapOpen = false; this.pendingTap = false; return; }
    if (this.water <= .02) { this.tapOpen = false; this.pendingTap = false; return; }
    this.pendingBrew = false;
    if (this.brew.phase !== 'idle' || this.uBrew.value > .02) {
      this.pourTea(false);
      this.tapOpen = false;
      this.pendingTap = true;
      return;
    }
    this.tapOpen = true;
  }
  get isBrewing() { return this.brew.phase !== 'idle' || this.pendingBrew; }
  /** Запустить или плавно прервать наливание заварки из верхнего чайника без телепортов и обрыва струи. */
  pourTea(start = true) {
    if (!start) {
      this.pendingBrew = false;
      if (this.brew.phase === 'pour') { this.brew.phase = 'finish'; this.brew.hold = 0; this.brew.flow = 0; }
      else if (this.brew.phase === 'go') { this.brew.phase = 'back'; this.brew.flow = 0; }
      return false;
    }
    if (this.brew.phase === 'go' || this.brew.phase === 'pour') return false;
    this.pendingTap = false;
    if (this.tapOpen || this.uPour.value > .02) {
      this.tapOpen = false;
      this.pendingBrew = true;
      return true;
    }
    if (this.brew.phase === 'back' || this.brew.phase === 'finish') {
      this.brew.phase = 'go';
      this.brew.hold = 0;
      return true;
    }
    this.brew.phase = 'go'; this.brew.pos = 0; this.brew.hold = 0; this.brew.flow = 0;
    return true;
  }
  get boiling() { return clamp((this.temp - 93) / 6.5); }
  /** Голос самовара: 0 — молчит, растёт с 45 °C, поёт около 80–92, затем переходит в кипение. */
  get singing() { return smooth(42, 82, this.temp) * (1 - .55 * this.boiling); }
  update(dt, camera) {
    if (this.draftOpen && this.draftTimer > 0) { this.draftTimer -= dt; if (this.draftTimer <= 0) this.draftOpen = false; }
    this.draft = damp(this.draft, this.draftOpen ? 1 : 0, 2.8, dt); this.fuel = Math.max(0, (this.fuel ?? 0) - dt * (.0022 + .006 * this.draft) * (this.fire + .2));
    const goal = clamp(this.fuel * (.36 + .78 * this.draft), 0, 1); this.fire = damp(this.fire, goal, goal > this.fire ? .18 : .08, dt);
    const heat = this.fire * 2.05 - (this.temp - 22) * .0052; this.temp = clamp(this.temp + heat * dt * (this.temp > 97 ? .35 : 1), 22, 100);
    this.uHeat.value = this.fire * (1 + .06 * Math.sin(performance.now() * .004) + .04 * Math.sin(performance.now() * .011)); this.ember.intensity = this.uHeat.value * .075;
    this.door.rotation.y = .42 + this.draft * 1.32;
    // Взаимоисключение струй: пока одна не иссякла, вторая ждёт своей очереди
    if (this.pendingBrew && !this.tapOpen && this.uPour.value <= .02) {
      this.pendingBrew = false;
      this.brew.phase = 'go'; this.brew.hold = 0; this.brew.flow = 0;
    }
    if (this.pendingTap && this.uBrew.value <= .02 && this.brew.phase !== 'pour' && this.brew.phase !== 'finish' && this.brew.pos < .72) {
      this.pendingTap = false;
      if (this.water > .02) this.tapOpen = true;
    }
    if (this.brew.phase === 'pour' || this.brew.phase === 'finish') this.tapOpen = false;
    this.tap = damp(this.tap, this.tapOpen ? 1 : 0, 6.8, dt); this.key.rotation.y = Math.PI / 2 * (1 - this.tap); this.uPour.value = smooth(.35, .95, this.tap); this.stream.visible = this.uPour.value > .02;
    // Непрерывная хореография заварника: подъём → дуга мимо тулова → наклон над чашкой → отсечка струи → возврат
    const b = this.brew, p = this.teapot;
    const placePot = (u, tilt) => {
      const m = 1 - u, m2 = m * m, u2 = u * u;
      p.position.set(
        m2 * m * POT_HOME.x + 3 * m2 * u * POT_P1.x + 3 * m * u2 * POT_P2.x + u2 * u * POT_POUR.x,
        m2 * m * POT_HOME.y + 3 * m2 * u * POT_P1.y + 3 * m * u2 * POT_P2.y + u2 * u * POT_POUR.y,
        m2 * m * POT_HOME.z + 3 * m2 * u * POT_P1.z + 3 * m * u2 * POT_P2.z + u2 * u * POT_POUR.z
      );
      // Поворот по ry идёт наружу (+z) только после того, как заварник поднялся над короной
      const ryT = smooth(.14, .92, u);
      p.rotation.set(0, lerp(POT_HOME.ry, POT_POUR.ry, ryT), POT_POUR.rz * tilt);
    };
    if (b.phase === 'go') {
      b.pos = Math.min(1, b.pos + dt / 1.05);
      const e = easeInOut(b.pos);
      placePot(e, smooth(.68, 1, e));
      b.flow = 0; // льётся только в устойчивой позе над чашкой — никогда на лету!
      if (b.pos >= 1) { b.phase = 'pour'; b.hold = 0; b.flow = 1; }
    } else if (b.phase === 'pour') {
      b.pos = 1;
      b.hold += dt;
      placePot(1, 1 + .035 * Math.sin(b.hold * 4.5));
      b.flow = 1;
      if (b.hold >= 1.55) { b.phase = 'finish'; b.hold = 0; b.flow = 0; }
    } else if (b.phase === 'finish') {
      // Короткое выпрямление над чашкой: струя заварки полностью иссякает прямо у носика до начала подъёма
      b.pos = 1;
      b.hold += dt;
      b.flow = 0;
      const k = clamp(b.hold / .18);
      placePot(1, lerp(1, .55, k));
      if (b.hold >= .18 && this.uBrew.value <= .02) { b.phase = 'back'; b.hold = 0; }
    } else if (b.phase === 'back') {
      b.pos = Math.max(0, b.pos - dt / 1.05);
      const e = easeInOut(b.pos);
      placePot(e, smooth(.68, 1, e) * .55);
      b.flow = 0;
      if (b.pos <= 0) { b.phase = 'idle'; b.pos = 0; b.hold = 0; placePot(0, 0); }
    } else {
      b.flow = 0;
    }
    p.updateMatrix();
    this.spoutTipNow.set(.0925, .0785, 0).applyMatrix4(p.matrix);
    this.brewStream.position.copy(this.spoutTipNow);
    this.uBrew.value = damp(this.uBrew.value, b.flow, b.flow > .5 ? 14 : 26, dt);
    this.brewStream.visible = this.uBrew.value > .02;
    this.smokeAmt = damp(this.smokeAmt, this.draft * this.fire * (this.temp < 72 ? 1 : .35), .8, dt);
    const s = smooth(42, 94, this.temp);
    this.steamLid.amount = s * .95 + this.boiling * .58;
    this.steamPot.amount = b.phase === 'idle' ? smooth(50, 94, this.temp) * .78 : 0;
    this.smoke.amount = this.smokeAmt * .82;
    void camera;
  }
  /** Мгновенно поставить состояние (для снимков и глав): температура и жар. */
  settle(temp, fire = 0) { this.temp = temp; this.fire = fire; this.fuel = fire; }
}
