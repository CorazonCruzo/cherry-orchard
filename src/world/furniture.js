// Венские стулья Тонета, шаль, соломенная шляпа, керосиновая лампа, занавеска в дверях, чемодан у порога.
import * as THREE from 'three';
import { rng, V, merge, put, beam, lathe, latheHard, tube, sheet, mesh, smooth, clamp, lerp, damp, TAU } from '../core/util.js';
import { HOUSE as H, TABLE as T } from './layout.js';
import { std, phys, enliven, shadowTwin, G, SQUEEZE_GLSL } from '../render/shading.js';
import { M } from './materials.js';
import { curtainLace, canvas, tex } from './textures.js';

// ── Стул № 14: шесть гнутых деталей ─────────────────────────────────────────
function chairParts() {
  const wood = [], S = 34; const ring = (R, y, rad, flat = 1, ez = 1) => { const p = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU; p.push([Math.sin(a) * R, y, Math.cos(a) * R * ez]); } return tube(p, rad, 10, { closed: true, flat }); };
  wood.push(ring(.1985, .455, .0165, 1.25), ring(.1660, .235, .0085));
  wood.push(tube([[-.182, 0, .245], [-.171, .22, .200], [-.163, .455, .172], [-.172, .62, .198], [-.180, .74, .232], [-.158, .865, .262], [-.085, .932, .278], [0, .948, .282], [.085, .932, .278], [.158, .865, .262], [.180, .74, .232], [.172, .62, .198], [.163, .455, .172], [.171, .22, .200], [.182, 0, .245]], t => .0132 + .0028 * Math.sin(t * Math.PI) - .002 * smooth(.12, 0, Math.min(t, 1 - t)), 10, { steps: 96 }));
  wood.push(tube([[-.098, .462, .180], [-.108, .60, .196], [-.112, .70, .222], [-.088, .800, .246], [0, .846, .258], [.088, .800, .246], [.112, .70, .222], [.108, .60, .196], [.098, .462, .180]], .0105, 9, { steps: 60 }));
  for (const s of [-1, 1]) wood.push(tube([[s * .134, .450, -.140], [s * .146, .30, -.150], [s * .160, .12, -.170], [s * .178, 0, -.196]], t => .0158 - .0052 * t, 10, { steps: 18 }), put(lathe([[.012, 0], [.020, .003], [.021, .012], [.014, .018]], 14), [s * .134, .428, -.140]));
  const seat = sheet(20, 20, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, x = a * Math.sqrt(1 - b * b / 2) * .186, z = b * Math.sqrt(1 - a * a / 2) * .186; return V(x, .4625 - .008 * (1 - (x * x + z * z) / .0346), z); }, { uv: (u, v) => [u * 7.5, v * 7.5], up: true }); void S; return [merge(wood), seat];
}
export const CHAIRS = [
  { x: .36, z: 1.04, ry: .34 },                  // со стороны дома, чуть отодвинут
  { x: -1.12, z: -1.10, ry: Math.PI + .16 },     // к саду
  { x: .04, z: -1.20, ry: Math.PI - .30, shawl: true },
  { x: -2.10, z: -.42, ry: -Math.PI / 2 - .38, hat: true },   // торец: отставлен второпях
  { x: -3.10, z: 1.92, ry: .06 },                // у стены под окном
];
export function buildChairs() {
  const g = new THREE.Group(), [w, s] = chairParts(); g.name = 'венские стулья';
  CHAIRS.forEach(c => { const q = new THREE.Group(); q.add(mesh(w, M.bent), mesh(s, M.cane)); q.position.set(c.x, .0005, c.z); q.rotation.y = c.ry; if (c.shawl) q.add(shawl()); if (c.hat) q.add(hat()); g.add(q); }); return g;
}
function shawl() { // лёгкая шаль на спинке: спереди короче, позади длиннее, край с кистями
  const g = new THREE.Group(), cloth = (u, v) => { const a = u * 2 - 1, x0 = a * .205, top = .952 - .085 * Math.pow(Math.abs(a), 2.6) + .004 * Math.sin(u * 37), zt = .282 - .022 * a * a, L = lerp(.36, .54, .5 + .5 * a) + .07, q = v * (.27 + L), s = q - .27; const hang = Math.abs(s), back = s > 0 ? 1 : -1, fold = Math.sin(u * 23 + 1.2 * Math.sin(u * 9)) * .5 + Math.sin(u * 41 + 2) * .22, r = .017, th = clamp(s / r, -1.4, 1.4); if (hang < r * 1.4) return V(x0, top + r * Math.cos(th) - r * .1, zt + r * Math.sin(th)); const d = hang - r * 1.4, k = smooth(0, .22, d); return V(x0 * (1 - .20 * k * (back > 0 ? 1 : .6)) + .008 * Math.sin(d * 9 + u * 5), top - r * .1 + r * Math.cos(1.4) - d, zt + back * (r + .006 + k * (.013 + .020 * fold)) - (back < 0 ? .02 * k : -.028 * k)); };
  const geo = sheet(70, 60, cloth, { uv: (u, v) => [u * .9, v * 1.0] }); const [cv, c] = canvas(512, 512); c.fillStyle = '#b7a3b0'; c.fillRect(0, 0, 512, 512); c.fillStyle = 'rgba(108,84,112,.55)'; c.fillRect(0, 18, 512, 12); c.fillRect(0, 482, 512, 12); c.fillStyle = 'rgba(232,214,204,.75)'; c.fillRect(0, 36, 512, 5); c.fillRect(0, 470, 512, 5); const R = rng(8); for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { c.save(); c.translate(42 + i * 86 + (j % 2) * 43, 86 + j * 68); c.rotate(R.range(-.5, .5)); c.fillStyle = 'rgba(132,92,112,.7)'; c.beginPath(); c.moveTo(0, -17); c.bezierCurveTo(17, -9, 13, 15, 0, 15); c.bezierCurveTo(-13, 15, -13, -5, 0, -17); c.fill(); c.fillStyle = 'rgba(236,218,202,.8)'; c.beginPath(); c.arc(1, 5, 4.6, 0, TAU); c.fill(); c.restore(); }
  const sway = { vPars: '', vMain: '{ vec3 wp = (modelMatrix*vec4(position,1.)).xyz; float k = (1. - smoothstep(.45, .86, position.y)), s = swayAt(wp.xz); transformed.z += k*(s*.055*sin(uTime*1.7 + position.x*9.) + s*.02); transformed.x += k*s*.018*sin(uTime*1.3 + position.y*7.); }' };
  const m = std({ map: tex(cv), roughness: .92, side: THREE.DoubleSide }, { ...sway, glow: { back: .7, fwd: .8, pow: 3 } }), a = mesh(geo, m, { name: 'шаль' }); a.customDepthMaterial = shadowTwin(m); g.add(a);
  const fr = []; for (const v of [0, 1]) for (let i = 0; i < 74; i++) { const u = (i + .5) / 74, p = cloth(u, v), l = .052; fr.push(tube([[p.x, p.y + .002, p.z], [p.x + .003 * Math.sin(i * 3), p.y - l * .5, p.z + .003 * Math.cos(i * 5)], [p.x + .005 * Math.sin(i * 7), p.y - l, p.z]], .0011, 3, { caps: false })); } const fm = std({ color: 0xc8b6bc, roughness: .95 }, { ...sway, glow: { back: .6, fwd: .6 } }); g.add(mesh(merge(fr), fm, { name: 'кисти' })); return g;
}
function hat() {
  const g = new THREE.Group(), prof = [[0, .098], [.030, .0985], [.060, .095], [.078, .084], [.0845, .062], [.0865, .030], [.0885, .012], [.100, .005], [.140, .0035], [.180, .008], [.2, .016]]; const geo = lathe(prof, 72, { smoothPts: 60, uvScale: [5, 1.4] }), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z), a = Math.atan2(x, z); if (q > .09) p.setY(i, p.getY(i) + (q - .09) * (.20 * Math.sin(a * 2 + .5) + .07 * Math.sin(a * 5))); } geo.computeVertexNormals(); g.add(mesh(geo, M.straw, { name: 'соломенная шляпа' }));
  const rib = std({ color: 0x3f5377, roughness: .55, side: THREE.DoubleSide }, { glow: { back: .2, fwd: .2 } }); g.add(mesh(lathe([[.0884, .012], [.0874, .028], [.0860, .044]], 60), rib), mesh(merge([sheet(4, 20, (u, v) => V(.082 + v * .10 + (u - .5) * .006, .022 + .012 * Math.sin(v * 5) - v * v * .010 - v * .004, (u - .5) * .026 + .035 * v * v)), sheet(4, 20, (u, v) => V(.080 + v * .085, .026 + .010 * Math.sin(v * 6) - v * v * .013, (u - .5) * .026 - .046 * v))]), rib)); g.position.set(.012, .458, -.01); g.rotation.set(.03, 1.0, -.03); return g;
}

// ── Керосиновая лампа ───────────────────────────────────────────────────────
export class Lamp {
  constructor() {
    const g = this.group = new THREE.Group(); g.name = 'керосиновая лампа'; this.level = 0; this.target = 0; this.uLit = { value: 0 };
    const brass = [latheHard([[0, 0], [.066, 0], [.068, .004, 1], [.066, .010], [.056, .014], [.030, .020], [.017, .034], [.0135, .058], [.018, .070], [.0135, .082], [.020, .094], [.036, .102, 1], [.036, .106]], 60), latheHard([[.020, .176], [.027, .178, 1], [.027, .186, 1], [.022, .190], [.030, .200], [.0315, .212], [.029, .222]], 52, { shape: (a, t, p) => 1 + (p.y > .199 ? .035 * Math.cos(a * 14) : 0) }), put(tube([[.022, .194, 0], [.042, .194, 0]], .0016, 6)), put(lathe([[0, 0], [.0085, .0005], [.0095, .003], [.0085, .0055], [0, .006]], 20), [.041, .194, 0], [0, 0, -Math.PI / 2])];
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .5; brass.push(tube([[Math.sin(a) * .029, .205, Math.cos(a) * .029], [Math.sin(a) * .070, .222, Math.cos(a) * .070], [Math.sin(a) * .098, .262, Math.cos(a) * .098]], .0014, 5, { steps: 12 })); } brass.push(put(new THREE.TorusGeometry(.099, .0019, 6, 60), [0, .263, 0], [Math.PI / 2, 0, 0])); g.add(mesh(merge(brass), M.brass, { name: 'лампа: латунь' }));
    g.add(mesh(lathe([[.030, .104], [.050, .110], [.064, .126], [.066, .142], [.056, .160], [.036, .172], [.021, .177]], 56, { smoothPts: 40 }), phys({ color: new THREE.Color(.075, .115, .22), roughness: .12, clearcoat: .9, clearcoatRoughness: .05 }, { shade: false, glow: { back: .35, fwd: .5 }, glowTint: [.10, .20, .55] }), { name: 'резервуар' }));
    // молочный абажур-тюльпан и ламповое стекло
    const shade = lathe([[.1000, .262], [.1090, .272], [.1120, .288], [.1060, .312], [.0880, .338], [.0660, .356], [.0520, .368], [.0490, .378], [.0560, .388], [.0600, .393]], 84, { smoothPts: 56, shape: (a, t, p) => 1 + .035 * Math.sin(a * 12) * smooth(.372, .394, p.y) });
    this.shadeMat = phys({ color: new THREE.Color(.86, .85, .80), roughness: .30, clearcoat: .5, side: THREE.DoubleSide }, { shade: false, glow: { back: .42, fwd: .5, pow: 3 }, uniforms: { uLit: this.uLit }, vPars: 'varying float vHy;', vMain: 'vHy = position.y;', fPars: 'uniform float uLit; varying float vHy;', fEmissive: '{ float k = exp(-pow((vHy - .300)/.045, 2.)); float rim = .62 + .38*abs(dot(normalize(vViewPosition), normal)); totalEmissiveRadiance += vec3(1., .56, .20)*(.62 + 2.3*k)*rim*uLit*.92; }' });
    const sh = mesh(shade, this.shadeMat, { name: 'абажур' }); sh.castShadow = true; this.shade = sh; g.add(sh); g.add(mesh(lathe([[.0225, .212], [.0290, .232], [.0305, .252], [.0250, .280], [.0185, .310], [.0165, .360], [.0165, .438], [.0175, .441]], 36, { smoothPts: 50 }), M.glass({ min: .05, max: .74, pow: 2.2, env: 1.6 }), { cast: false, name: 'ламповое стекло' }));
    const fl = lathe([[0, 0], [.0085, .003], [.0110, .013], [.0085, .028], [.0040, .041], [0, .052]], 20, { smoothPts: 20 }); this.flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { uSqueeze: G.uSqueeze, uTime: G.uTime, uLit: this.uLit }, vertexShader: 'varying float vY; varying vec3 vN, vV; uniform float uTime, uLit; void main(){ vY = position.y/.052; vec3 p = position; p.y *= .35 + .65*uLit; p.x += .0016*vY*sin(uTime*7.)*vY; p.z *= .55; vec4 m = modelViewMatrix*vec4(p,1.); vN = normalize(normalMatrix*normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix*m; }', fragmentShader: SQUEEZE_GLSL + 'varying float vY; varying vec3 vN, vV; uniform float uTime, uLit; void main(){ float f = pow(abs(dot(vN, vV)), .8); vec3 c = mix(vec3(.25,.35,1.)*.6, mix(vec3(6.5,3.6,1.1), vec3(6.,2.2,.35), vY), smoothstep(.02,.22,vY)); gl_FragColor = spark(c*f*uLit*(.92 + .08*sin(uTime*11.))*(1. - smoothstep(.7, 1.02,vY))); }' });
    this.flame = mesh(fl, this.flameMat, { cast: false, receive: false, name: 'пламя' }); this.flame.position.y = .218; g.add(this.flame);
    const L = this.light = new THREE.PointLight(0xff9a48, 0, 13, 1.75); L.position.y = .305; L.castShadow = true; L.shadow.mapSize.set(512, 512); L.shadow.camera.near = .13; L.shadow.camera.far = 13; L.shadow.bias = -.004; L.shadow.radius = 2.4; L.shadow.autoUpdate = false; g.add(L);
    // мягкая добавка под абажуром: круг на скатерти и на лицах предметов
    const d = this.down = new THREE.PointLight(0xffa452, 0, 2.6, 2); d.position.y = .245; g.add(d);
  }
  set(on) { this.target = typeof on === 'number' ? on : on ? 1 : 0; }
  toggle() { this.set(this.target > .5 ? 0 : 1); return this.target; }
  /** Тень лампы рисуется один раз, при открытии (и если рядом что-то переставили): яркость пламени её формы не меняет. */
  update(dt, t) { this.level = damp(this.level, this.target, this.target > this.level ? 1.5 : 2.6, dt); if (this.level < .002 && this.target < .002) this.level = 0; const f = this.level * (1 + .022 * Math.sin(t * 9.1) + .018 * Math.sin(t * 23.7) + .012 * Math.sin(t * 3.3)); this.uLit.value = f; this.light.intensity = f * 1.55; this.down.intensity = f * .42; this.flame.visible = this.level > .015; }
}

// ── Кисейная занавеска в дверях ─────────────────────────────────────────────
export function buildCurtain() {
  const g = new THREE.Group(), w = 1.02, h = 2.56, x0 = H.door.x - H.door.w / 2 + .02, y1 = 2.60, z = H.wall - .085; g.name = 'занавеска';
  const geo = new THREE.PlaneGeometry(1, 1, 96, 70); geo.translate(.5, -.5, 0);
  const fn = /* glsl */`
    vec3 cur(vec3 p){ float u = p.x, v = -p.y, t = uTime, s = swayAt(vec2(.6, 1.9)), w = uWind.z; float open = .40 + .10*v + s*.42*v*v;
      float pl = sin(u*44. + .9*sin(v*3. + u*5.) + .35*sin(t*.7))*(.026 - .010*v) + sin(u*19. + 1.)*.012; float b = v*v*(1.25 - .25*v);
      float bill = (s*.95 + .10*w)*b*(.62 + .38*sin(u*3.2 - t*.9)) + .055*w*sin(v*7. - t*2.4 + u*2.2)*v + .030*w*sin(v*13. - t*3.6 + u*5.)*v; bill += .30*s*v*v*smoothstep(.2, 1., u);
      return vec3(u*${w.toFixed(3)}*open + s*.10*v*v*sin(t*.6), -v*${h.toFixed(3)} + bill*bill*.34, -.02 - bill*.92 + pl*(1. - .45*clamp(bill, 0., 1.))); }`;
  const opt = { vPars: fn, vMain: 'transformed = cur(position);', vNormal: '{ float e = .006; vec3 a = cur(position), b = cur(position + vec3(e,0.,0.)), c = cur(position + vec3(0.,e,0.)); objectNormal = normalize(cross(b - a, c - a)); }' };
  const m = std({ map: curtainLace(), transparent: true, side: THREE.DoubleSide, roughness: .95, color: new THREE.Color(.97, .95, .90), depthWrite: true, alphaTest: .06 }, { ...opt, glow: { back: 1.5, fwd: 1.7, pow: 2.6 }, shade: false, fEnd: 'diffuseColor.a = min(1., diffuseColor.a*(1. + .55*pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.)));' });
  const c = mesh(geo, m, { name: 'кисея' }); c.frustumCulled = false; c.renderOrder = 8; c.position.set(x0, y1, z); c.customDepthMaterial = shadowTwin(m, { map: curtainLace(), alphaTest: .62 }); g.add(c);
  const rod = [tube([[H.door.x - H.door.w / 2 - .12, y1 + .012, z], [H.door.x + H.door.w / 2 + .12, y1 + .012, z]], .0095, 12)]; for (const s of [-1, 1]) rod.push(put(new THREE.SphereGeometry(.020, 16, 12), [H.door.x + s * (H.door.w / 2 + .135), y1 + .012, z]), tube([[H.door.x + s * (H.door.w / 2 + .07), y1 + .012, z], [H.door.x + s * (H.door.w / 2 + .07), y1 + .012, z + .08]], .006, 8)); for (let i = 0; i < 12; i++) rod.push(put(new THREE.TorusGeometry(.0145, .0019, 6, 18), [x0 + .012 + i * w * .40 / 11.5, y1 + .008, z], [0, Math.PI / 2, 0])); g.add(mesh(merge(rod), M.brassDull, { name: 'карниз занавески' })); return g;
}

/** Старый дорожный чемодан и зонтик у двери: кто-то уезжает. */
export function buildFarewell() {
  const g = new THREE.Group(); g.name = 'у порога'; const [cv, c] = canvas(512, 512), R = rng(17); c.fillStyle = '#6d4526'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${R() < .5 ? '40,22,10' : '170,120,74'},${R() * .14})`; c.beginPath(); c.ellipse(R() * 512, R() * 512, R.range(1, 18), R.range(1, 6), R() * 3, 0, TAU); c.fill(); } const leather = std({ map: tex(cv), roughness: .58 }), strap = std({ color: 0x33200f, roughness: .6 });
  const s = new THREE.Group(), w = .62, h = .40, d = .20; s.add(mesh(merge([put(beam(w, h * .60, d, .022), [0, h * .30, 0]), put(beam(w, h * .385, d + .002, .022), [0, h * .80, 0])]), leather, { name: 'чемодан' }), mesh(merge([...[-.19, .19].flatMap(x => [put(beam(.034, h + .008, d + .010, .003), [x, h / 2, 0])]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => put(beam(.06, .06, .06, .012), [x * (w / 2 - .024), .030, z * (d / 2 - .024)])), tube([[-.07, h, 0], [-.06, h + .035, 0], [0, h + .046, 0], [.06, h + .035, 0], [.07, h, 0]], .0085, 9, { steps: 20 })]), strap)); s.add(mesh(merge([-.19, .19].map(x => put(new THREE.TorusGeometry(.017, .0028, 6, 4), [x, h * .63, -d / 2 - .007], [0, 0, Math.PI / 4]))), M.brassDull, { cast: false })); s.position.set(2.18, .001, 1.98); s.rotation.y = -.20; g.add(s);
  // сложенный кружевной зонтик прислонён к стене
  const p = new THREE.Group(), cloth = lathe([[.005, .16], [.022, .22], [.040, .42], [.034, .60], [.016, .74], [.006, .78]], 48, { smoothPts: 30, shape: a => 1 + .22 * Math.cos(a * 8) }); p.add(mesh(cloth, M.cloth(0xeee3cf)), mesh(merge([tube([[0, 0, 0], [0, .16, 0]], .0038, 8), tube([[0, .76, 0], [0, .92, 0], [.012, .965, 0], [.040, .968, 0], [.052, .940, 0]], .0062, 9, { steps: 22 })]), M.bent)); p.position.set(1.98, .001, 1.86); p.rotation.set(.30, .3, -.09); g.add(p); return g;
}
