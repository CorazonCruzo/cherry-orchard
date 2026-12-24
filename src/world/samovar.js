// Тульский самовар: ваза с ложками, решётка с углями, точёные ручки, краник с воротком, конфорка с заварником.
// Высоты в метрах от подноса; ось самовара — начало координат, краник смотрит в +z.
import * as THREE from 'three';
import { rng, V, merge, put, beam, lathe, latheHard, tube, sawn, mesh, smooth, clamp, damp, TAU } from '../core/util.js';
import { std, enliven } from '../render/shading.js';
import { M } from './materials.js';
import { stamp, medal } from './textures.js';
import { Steam } from './steam.js';

const flutes = (n, from, to, k) => (a, t, p) => 1 + k * smooth(from, from + .02, p.y) * smooth(to, to - .05, p.y) * (Math.pow(Math.abs(Math.sin(a * n / 2)), .7) - .35);
export const TAP = { y: .166, z: .197, out: .121 };

export class Samovar {
  constructor() {
    this.group = new THREE.Group(); this.group.name = 'самовар';
    this.temp = 25; this.fire = 0; this.draft = 0; this.draftOpen = false; this.tapOpen = false; this.tap = 0; this.water = 1; this.boilHeld = 0; this.smokeAmt = 0;
    const B = M.brass, S = 112, g = this.group;
    // поддон и ножки
    const base = [put(beam(.172, .015, .172, .005), [0, .030, 0])]; for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) base.push(put(lathe([[0, 0], [.010, .001], [.0145, .009], [.011, .018], [.006, .023]], 14), [x * .068, 0, z * .068]));
    base.push(latheHard([[.080, .037], [.081, .043, 1], [.078, .047], [.068, .053], [.060, .062], [.058, .070, 1], [.0605, .072], [.0605, .077, 1], [.050, .078]], S));
    base.push(latheHard([[.050, .108], [.0605, .109, 1], [.0605, .114, 1], [.056, .116], [.054, .121], [.057, .126]], S));
    const bars = 18; for (let i = 0; i < bars; i++) { const a = i / bars * TAU; base.push(put(tube([[0, .076, .0545], [.0035, .085, .0565], [0, .093, .0575], [-.0035, .101, .0565], [0, .110, .0545]], .0023, 5, { steps: 8, caps: false }), [0, 0, 0], [0, a, 0]), put(tube([[0, .076, .0545], [-.0035, .085, .0565], [0, .093, .0575], [.0035, .101, .0565], [0, .110, .0545]], .0023, 5, { steps: 8, caps: false }), [0, 0, 0], [0, a, 0])); }
    // стенка, круг, крышка, кувшин
    const wall = lathe([[.056, .125], [.062, .130], [.078, .143], [.101, .169], [.120, .202], [.1335, .238], [.1395, .268], [.1375, .295], [.129, .317], [.119, .330], [.115, .336]], S * 2, { smoothPts: 60, shape: flutes(30, .132, .246, .042), uvScale: [2, 1] });
    base.push(wall, latheHard([[.115, .336], [.1235, .338, 1], [.1265, .341], [.1265, .347], [.1235, .350, 1], [.117, .352]], S), lathe([[.1165, .352], [.114, .356], [.107, .363], [.092, .372], [.074, .379], [.060, .385], [.053, .392], [.0505, .398]], S, { smoothPts: 26 }), latheHard([[.0505, .398], [.0535, .400, 1], [.0535, .405, 1], [.047, .407], [.0455, .424], [.050, .431], [.0615, .435, 1], [.0635, .437], [.0635, .441, 1], [.044, .441], [.040, .400]], S));
    for (const [y, r] of [[.2475, .1376], [.309, .1335]]) base.push(put(new THREE.TorusGeometry(r, .0016, 6, S), [0, y, 0], [Math.PI / 2, 0, 0]));
    // конфорка-корона
    const crown = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; crown.push(put(tube([[-.0105, .441, 0], [-.0075, .452, .0015], [0, .457, .002], [.0075, .452, .0015], [.0105, .441, 0]], .0018, 5, { steps: 10, caps: false }), [Math.sin(a) * .0615, 0, Math.cos(a) * .0615], [0, a, 0])); } crown.push(put(new THREE.TorusGeometry(.0500, .0022, 6, 64), [0, .449, 0], [Math.PI / 2, 0, 0])); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; crown.push(put(beam(.0022, .009, .013, .0004), [Math.sin(a) * .0555, .445, Math.cos(a) * .0555], [0, a, 0])); }
    // ручки
    const wood = []; for (const s of [-1, 1]) { base.push(put(lathe([[0, .004], [.015, .003], [.017, 0], [.017, -.004]], 20), [s * .1365, .284, 0], [0, 0, -s * Math.PI / 2])); for (const z of [-.031, .031]) base.push(tube([[s * .128, .272, z * .35], [s * .150, .272, z * .9], [s * .171, .281, z * 1.12], [s * .178, .298, z * 1.12], [s * .173, .309, z * 1.1]], t => .0046 - .001 * t, 9, { steps: 14 }), put(new THREE.SphereGeometry(.0068, 12, 9), [s * .1735, .306, z * 1.12])); wood.push(put(lathe([[.0055, -.036], [.0085, -.033], [.0098, -.024], [.0082, -.014], [.0112, 0], [.0082, .014], [.0098, .024], [.0085, .033], [.0055, .036]], 18, { smoothPts: 30 }), [s * .1735, .306, 0], [Math.PI / 2, 0, 0])); }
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
    // клеймо и медали
    const patch = lathe([[.1405, .2535], [.1409, .268], [.1404, .284], [.1384, .298], [.1362, .3065]], 40, { arc: 1.10, start: -.55 }), st = stamp(); g.add(mesh(patch, std({ map: st, transparent: true, roughness: .75, metalness: .3, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }, { shade: false }), { cast: false, name: 'клеймо' }));
    const med = []; for (const a of [-.98, -.76, .76, .98]) { const p = put(latheHard([[.0116, 0], [.0116, .0012, 1], [.0105, .0018, 1], [0, .0018]], 28), [0, 0, 0], [Math.PI / 2, 0, 0]); const u = p.attributes.uv, q = p.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, q.getX(i) / .0232 + .5, q.getY(i) / .0232 + .5); med.push(put(p, [Math.sin(a) * .1385, .286, Math.cos(a) * .1385], [-.10, a, 0])); } const mm = std({ color: B.color, metalness: 1, roughness: .26, normalMap: medal(), normalScale: new THREE.Vector2(1.2, 1.2) }, { shade: false }); this.medals = mm; g.add(mesh(merge(med), mm, { cast: false, name: 'медали' }));
    // угли за решёткой и заслонка
    this.uHeat = { value: 0 }; const coal = enliven(new THREE.MeshStandardMaterial({ color: 0x0c0908, roughness: 1 }), { shade: false, uniforms: { uHeat: this.uHeat }, fPars: 'uniform float uHeat; varying vec3 vLP; float ch(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float cn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z); }', vPars: 'varying vec3 vLP;', vMain: 'vLP = position;', fEmissive: '{ float n = cn(vLP*170. + vec3(0.,-uTime*.12,0.)), b = cn(vLP*60. + uTime*.35); float h = uHeat*(.55 + .65*b); vec3 c = mix(vec3(.9,.06,.008), vec3(1.7,.52,.09), smoothstep(.35,.95,n*h*1.4)); totalEmissiveRadiance += c*smoothstep(.30,.75,n*.75 + h*.42)*h*7.; }' });
    const r = rng(4), lumps = [put(new THREE.CylinderGeometry(.046, .046, .03, 24), [0, .092, 0])]; for (let i = 0; i < 46; i++) { const a = r() * TAU, d = .044 + r() * .005; lumps.push(put(new THREE.IcosahedronGeometry(r.range(.005, .009), 0), [Math.sin(a) * d, r.range(.080, .106), Math.cos(a) * d], [r() * 6, r() * 6, 0])); } g.add(mesh(merge(lumps), coal, { cast: false, name: 'угли' }));
    this.door = new THREE.Group(); const dg = [lathe([[.0600, .079], [.0610, .083], [.0610, .103], [.0600, .107]], 22, { arc: 1.15, start: -.575 }), put(lathe([[.003, 0], [.0026, .005], [.0052, .008], [.0045, .012], [0, .013]], 12), [0, .093, .0605], [Math.PI / 2, 0, 0])]; for (const y of [.0775, .1085]) dg.push(put(new THREE.TorusGeometry(.0615, .0014, 5, 18, 1.15), [0, y, 0], [Math.PI / 2, 0, Math.PI / 2 - .575])); const dm = M.brass.clone(); enliven(dm, { shade: false }); dm.side = THREE.DoubleSide; this.doorMat = dm; this.door.add(mesh(merge(dg), dm, { name: 'заслонка поддувала' })); this.door.rotation.y = .42; g.add(this.door);
    this.ember = new THREE.PointLight(0xff7a30, 0, 1.3, 2); this.ember.position.set(0, .075, .10); g.add(this.ember);
    this.buildTeapot();
    // струя кипятка
    this.uPour = { value: 0 }; this.streamLen = { value: .06 }; const sg = tube([[0, 0, 0], [0, -.25, 0], [0, -.5, 0], [0, -.75, 0], [0, -1, 0]], 1, 10, { steps: 26, caps: false });
    const sm = std({ color: 0xe8f2f4, roughness: .03, metalness: 0, transparent: true, envMapIntensity: 2.2 }, { shade: false, glass: { min: .26, max: .95, pow: 1.6, spec: 1 }, uniforms: { uPour: this.uPour, uLen: this.streamLen }, vPars: 'uniform float uPour, uLen;', vMain: '{ float t = -position.y, w = mix(.0043, .0023, sqrt(t)); w *= 1. + .16*sin(t*34. - uTime*46.) + .08*sin(t*71. - uTime*61.); transformed.xz = normalize(position.xz)*w*smoothstep(0., .25, uPour) + vec2(.0011*sin(t*9. - uTime*15.), .0011*cos(t*7. - uTime*12.))*t; transformed.y = -t*uLen; }' });
    this.stream = mesh(sg, sm, { cast: false, name: 'струя' }); this.stream.position.set(0, TAP.out + .005, TAP.z); this.stream.frustumCulled = false; this.stream.visible = false; g.add(this.stream);
    // пар и дымок
    this.steamLid = new Steam({ w: .19, h: .46, seed: 1 }); this.steamLid.position.set(0, .388, .086); this.steamPot = new Steam({ w: .15, h: .36, seed: 2 }); this.steamPot.position.copy(this.spoutTip); this.smoke = new Steam({ w: .20, h: .72, seed: 3, smoke: true }); this.smoke.position.set(-.03, .455, -.03); g.add(this.steamLid, this.steamPot, this.smoke);
  }
  buildTeapot() {
    const p = new THREE.Group(); p.name = 'заварник'; const china = M.china('pot');
    const body = [lathe([[0, .002], [.026, .002], [.028, 0], [.030, .002], [.031, .006], [.044, .018], [.0545, .036], [.0555, .050], [.048, .066], [.036, .076], [.031, .0785], [.030, .080]], 56, { smoothPts: 40 })];
    const plain = [tube([[.047, .026, 0], [.066, .032, 0], [.077, .052, 0], [.084, .071, 0], [.092, .078, 0]], t => .0125 - .0072 * t, 12, { steps: 16, flat: .85 }), tube([[-.046, .064, 0], [-.066, .074, 0], [-.083, .064, 0], [-.083, .044, 0], [-.068, .028, 0], [-.051, .026, 0]], t => .0042 + .001 * Math.sin(t * 3.14), 9, { steps: 22 }), lathe([[.0305, .080], [.0315, .082], [.029, .086], [.018, .092], [.006, .095], [.0045, .099], [.0085, .104], [.007, .110], [0, .112]], 40, { smoothPts: 30 })];
    p.add(mesh(merge(body), china), mesh(merge(plain), M.white)); const gold = mesh(merge([put(new THREE.TorusGeometry(.0312, .0009, 6, 44), [0, .0818, 0], [Math.PI / 2, 0, 0]), put(new THREE.TorusGeometry(.0053, .0008, 6, 16), [.0925, .0785, 0], [Math.PI / 2, 0, -.9])]), M.brassDull, { cast: false }); p.add(gold);
    p.position.set(0, .451, 0); p.rotation.y = -.62; this.group.add(p); this.teapot = p; p.updateMatrix(); this.spoutTip = V(.094, .080, 0).applyMatrix4(p.matrix);
  }
  // ── Физика огня и воды ──
  stoke() { this.draftOpen = true; this.draftTimer = 52; this.fuel = Math.min(1.25, (this.fuel ?? 0) + 1); }
  setTap(open) { this.tapOpen = open && this.water > .02; }
  get boiling() { return clamp((this.temp - 93) / 6.5); }
  /** Голос самовара: 0 — молчит, растёт с 45 °C, поёт около 80–92, затем переходит в кипение. */
  get singing() { return smooth(42, 82, this.temp) * (1 - .55 * this.boiling); }
  update(dt, camera) {
    if (this.draftTimer > 0) { this.draftTimer -= dt; if (this.draftTimer <= 0) this.draftOpen = false; }
    this.draft = damp(this.draft, this.draftOpen ? 1 : 0, 2.2, dt); this.fuel = Math.max(0, (this.fuel ?? 0) - dt * (.0022 + .006 * this.draft) * (this.fire + .2));
    const goal = clamp(this.fuel * (.42 + .75 * this.draft), 0, 1); this.fire = damp(this.fire, goal, goal > this.fire ? .16 : .05, dt);
    const heat = this.fire * 2.05 - (this.temp - 22) * .0052; this.temp = clamp(this.temp + heat * dt * (this.temp > 97 ? .35 : 1), 22, 100);
    this.uHeat.value = this.fire * (1 + .06 * Math.sin(performance.now() * .004) + .04 * Math.sin(performance.now() * .011)); this.ember.intensity = this.uHeat.value * .075;
    this.door.rotation.y = .42 + this.draft * 1.32; this.tap = damp(this.tap, this.tapOpen ? 1 : 0, 6.5, dt); this.key.rotation.y = Math.PI / 2 * (1 - this.tap); this.uPour.value = smooth(.35, .95, this.tap); this.stream.visible = this.uPour.value > .02;
    this.smokeAmt = damp(this.smokeAmt, this.draft * this.fire * (this.temp < 72 ? 1 : .35), .8, dt);
    const s = smooth(58, 99, this.temp); this.steamLid.amount = s * .85 + this.boiling * .5; this.steamPot.amount = smooth(66, 98, this.temp) * .7; this.smoke.amount = this.smokeAmt * .75;
  }
  /** Мгновенно поставить состояние (для снимков и глав): температура и жар. */
  settle(temp, fire = 0) { this.temp = temp; this.fire = fire; this.fuel = fire; }
}
