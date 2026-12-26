// Венские стулья Тонета, шаль, соломенная шляпа, керосиновая лампа, занавеска в дверях, чемодан у порога.
import * as THREE from 'three';
import { rng, V, merge, put, beam, lathe, latheHard, tube, sheet, mesh, smooth, clamp, lerp, damp, TAU } from '../core/util.js';
import { HOUSE as H, TABLE as T } from './layout.js';
import { std, phys, enliven, shadowTwin, G, SQUEEZE_GLSL } from '../render/shading.js';
import { M } from './materials.js';
import { ASSETS } from './assets.js';
import { curtainLace, canvas, tex, dataTex, normalFrom } from './textures.js';

/** Поворачивает UV трубки/токарной детали так, чтобы волокна дерева (ось U) шли строго вдоль длины детали, а V бесшовно обнимало сечение. */
function alongGrain(g, uScale = 1, vScale = 1, uOff = 0, vOff = 0) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const around = uv.getX(i), along = uv.getY(i);
    uv.setXY(i, along * uScale + uOff, around * vScale + vOff);
  }
  return g;
}

// ── Стул № 14: шесть гнутых деталей ─────────────────────────────────────────
function chairParts() {
  const wood = [], S = 34, tile = ASSETS.walnut ? 1 / 1.15 : 1;
  const ring = (R, y, rad, flat = 1, ez = 1, uOff = 0, vOff = 0) => {
    const p = [];
    for (let i = 0; i <= 44; i++) { const a = i / 44 * TAU; p.push([Math.sin(a) * R, y, Math.cos(a) * R * ez]); }
    const g = tube(p, rad, 12, { closed: true, flat });
    const uv = g.attributes.uv;
    let maxAlong = 0;
    for (let i = 0; i < uv.count; i++) if (uv.getY(i) > maxAlong) maxAlong = uv.getY(i);
    const uSpan = Math.max(1, Math.round(maxAlong * .85)) * tile;
    return alongGrain(g, maxAlong > 1e-4 ? uSpan / maxAlong : 1, tile, uOff, vOff);
  };
  wood.push(ring(.1985, .455, .0165, 1.25, 1, .08, .12), ring(.1660, .235, .0085, 1, 1, .41, .34));
  wood.push(alongGrain(tube([[-.182, 0, .245], [-.171, .22, .200], [-.163, .455, .172], [-.172, .62, .198], [-.180, .74, .232], [-.158, .865, .262], [-.085, .932, .278], [0, .948, .282], [.085, .932, .278], [.158, .865, .262], [.180, .74, .232], [.172, .62, .198], [.163, .455, .172], [.171, .22, .200], [.182, 0, .245]], t => .0132 + .0028 * Math.sin(t * Math.PI) - .002 * smooth(.12, 0, Math.min(t, 1 - t)), 12, { steps: 56 }), .72, tile, .14, .18));
  wood.push(alongGrain(tube([[-.098, .462, .180], [-.108, .60, .196], [-.112, .70, .222], [-.088, .800, .246], [0, .846, .258], [.088, .800, .246], [.112, .70, .222], [.108, .60, .196], [.098, .462, .180]], .0105, 12, { steps: 36 }), .78, tile, .47, .35));
  for (const s of [-1, 1]) wood.push(
    alongGrain(tube([[s * .134, .450, -.140], [s * .146, .30, -.150], [s * .160, .12, -.170], [s * .178, 0, -.196]], t => .0158 - .0052 * t, 12, { steps: 14 }), .85, tile, s > 0 ? .22 : .61, s > 0 ? .12 : .54),
    put(alongGrain(lathe([[.012, 0], [.020, .003], [.021, .012], [.014, .018]], 14), .05, tile, s > 0 ? .31 : .73, .25), [s * .134, .428, -.140]),
  );
  const seat = sheet(12, 12, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, x = a * Math.sqrt(1 - b * b / 2) * .186, z = b * Math.sqrt(1 - a * a / 2) * .186; return V(x, .4625 - .008 * (1 - (x * x + z * z) / .0346), z); }, { uv: (u, v) => [u * 5.2, v * 5.2], up: true }); void S; return [merge(wood), seat];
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
/** Мягкая старинная кремовая кашемирово-пуховая усадебная шаль XIX века, небрежно накинутая через дугу спинки стула. */
function shawl() {
  const g = new THREE.Group();
  // Точный профиль наклона венской спинки стула по высоте y (внешняя дуга: z=.172 при y=.455 → z=.282 при y=.948)
  const chairZ = y => .172 + .110 * clamp((y - .455) / .493, 0, 1);
  // Точная геометрия верхнего гнутого обода спинки для x ∈ [-0.158..+0.158] (совпадает с Catmull-Rom до 0.1 мм)
  const hoopY = x => .948 - .083 * Math.pow(clamp(Math.abs(x) / .158, 0, 1), 2.65);
  const hoopZ = x => .282 - .020 * Math.pow(clamp(Math.abs(x) / .158, 0, 1), 2.65);
  // Шаль мягко накинута с лёгкой асимметрией вправо (x ∈ [-0.104 .. +0.144], строго ВНУТРИ боковых стоек ±0.180!):
  // радиус огибания r = .026 > радиуса трубки .016 гарантирует чистый зазор 10+ мм сверху, спереди и сзади — ни единого проступания дерева!
  const cloth = (u, v) => {
    const a = u * 2 - 1; // -1..+1 по ширине шали
    const archX = .020 + a * .124;
    const hY = hoopY(archX) + .002 * Math.sin(u * 18);
    const hZ = hoopZ(archX);
    const tipShape = Math.pow(Math.max(0, Math.cos(a * 1.15)), 1.25);
    const frontLen = (.14 + .20 * tipShape) * (.78 + .34 * u);
    const backLen = (.19 + .25 * Math.pow(Math.max(0, Math.cos((a - .06) * 1.10)), 1.20)) * (.82 + .30 * u);
    const s = lerp(-frontLen, backLen, v);
    const hang = Math.abs(s), back = s > 0 ? 1 : -1;
    const r = .0265, thMax = 1.48, th = clamp(s / r, -thMax, thMax);
    if (hang < r * thMax) {
      return V(archX, hY + r * Math.cos(th), hZ + r * Math.sin(th));
    }
    const d = hang - r * thMax, k = smooth(0, .20, d);
    const gather = 1 - .18 * k * (back > 0 ? 1 : .82);
    const py0 = hY + r * Math.cos(thMax);
    const py = py0 - d;
    const baseZ = hZ + (chairZ(py) - chairZ(py0));
    const swayX = .007 * k * (back > 0 ? 1 : .45) + .005 * Math.sin(d * 11 + u * 6.5) * k;
    const fold = Math.sin(u * 18 + .7 * Math.sin(d * 9 + u * 4.5)) * .52 + Math.sin(u * 31 + 1.2) * .20;
    const px = .020 + a * .124 * gather + swayX;
    const clear = r * Math.sin(thMax) + .016 * k;
    const pz = baseZ + back * (clear + k * .014 * fold) + (back > 0 ? .016 * k : -.014 * k);
    return V(px, py, pz);
  };
  const geo = sheet(52, 42, cloth, { uv: (u, v) => [u, v] });
  // Чёткая, тактильная антикварная усадебная кашемировая шаль XIX века (кремовый саржевый кашемир, классическая кайма с пейсли-«огурцами», золотом, терракотой и шалфеем + рельефная карта нормалей)
  const N = 1024, [cv, c] = canvas(N, N), [hcv, hc] = canvas(N, N);
  c.fillStyle = '#efe5cf'; c.fillRect(0, 0, N, N);
  hc.fillStyle = '#747474'; hc.fillRect(0, 0, N, N);
  const R = rng(29);
  // Мягкое тактильное саржевое переплетение кашемира (без 1px-ряби: штрихи 3–4 px чисто фильтруются мипами и анизотропией)
  for (let i = 0; i < 3600; i++) {
    const x = R() * N, y = R() * N, w = R.range(6, 28), h = R.range(2.2, 4.2);
    c.fillStyle = R() < .5 ? 'rgba(176,154,122,.085)' : 'rgba(255,252,244,.11)';
    c.fillRect(x, y, w, h);
    hc.fillStyle = R() < .5 ? 'rgba(150,150,150,.18)' : 'rgba(92,92,92,.18)';
    hc.fillRect(x, y, w, h);
  }
  c.strokeStyle = 'rgba(182,162,130,.14)'; c.lineWidth = 3.0;
  hc.strokeStyle = 'rgba(156,156,156,.24)'; hc.lineWidth = 3.0;
  for (let i = -N; i < N * 2; i += 10) {
    c.beginPath(); c.moveTo(i, 0); c.lineTo(i + N, N); c.stroke();
    hc.beginPath(); hc.moveTo(i, 0); hc.lineTo(i + N, N); hc.stroke();
  }
  // Благородная тканая кайма XIX века вдоль обоих краёв (приглушённая терракота, старое золото, шалфейный лист и глубокий индиго в ладу с верандой)
  const drawBorder = (ctx, isH) => {
    const col = (hex, hHex) => isH ? hHex : hex;
    for (const by of [24, N - 24]) {
      const dir = by < N / 2 ? 1 : -1;
      // Внешняя плотная кромка и охранные полосы каймы (мягкие антикварные натуральные красители XIX века)
      ctx.fillStyle = col('#96564b', '#a8a8a8'); ctx.fillRect(0, by, N, 15 * dir);
      ctx.fillStyle = col('#c8a464', '#c4c4c4'); ctx.fillRect(0, by + 17 * dir, N, 6 * dir);
      ctx.fillStyle = col('#57657a', '#9c9c9c'); ctx.fillRect(0, by + 26 * dir, N, 4.5 * dir);
      ctx.fillStyle = col('rgba(176,144,102,.17)', '#848484'); ctx.fillRect(0, by + 31 * dir, N, 108 * dir);
      ctx.fillStyle = col('#68785b', '#b0b0b0'); ctx.fillRect(0, by + 139 * dir, N, 6.5 * dir);
      ctx.fillStyle = col('#be9758', '#c0c0c0'); ctx.fillRect(0, by + 149 * dir, N, 4.5 * dir);
      ctx.fillStyle = col('#96564b', '#a6a6a6'); ctx.fillRect(0, by + 157 * dir, N, 3.8 * dir);
      // Пояс тканых пейсли-«бута» и цветочных медальонов (шаг 64px = 16 чётких орнаментов без мельтешения)
      for (let x = 32; x < N; x += 64) {
        ctx.save(); ctx.translate(x, by + 85 * dir); ctx.scale(1, dir);
        // Чёткая каплевидная форма пейсли с плавным верхним завитком
        ctx.fillStyle = col('#a25e52', '#c8c8c8');
        ctx.strokeStyle = col('rgba(104,56,48,.76)', '#e0e0e0'); ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(4, -36);
        ctx.bezierCurveTo(22, -26, 22, 18, 0, 32);
        ctx.bezierCurveTo(-22, 18, -18, -12, -2, -26);
        ctx.bezierCurveTo(4, -31, 10, -34, 4, -36);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Внутренняя золотисто-кремовая сердцевина и розетка
        ctx.fillStyle = col('#d8bc82', '#dcdcdc');
        ctx.beginPath(); ctx.ellipse(-1, 6, 8.5, 13, -.12, 0, TAU); ctx.fill();
        ctx.fillStyle = col('#627456', '#b6b6b6');
        ctx.beginPath(); ctx.arc(-1, 8, 4.8, 0, TAU); ctx.fill();
        // Между пейсли — изящный шалфейный листок и золотистый бутон
        ctx.fillStyle = col('#687a5b', '#b8b8b8');
        ctx.beginPath(); ctx.ellipse(32, -8, 5.2, 14, .28, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(32, 14, 4.6, 11, -.25, 0, TAU); ctx.fill();
        ctx.fillStyle = col('#c89f5c', '#cccccc');
        ctx.beginPath(); ctx.arc(32, -24, 5.2, 0, TAU); ctx.fill();
        // Фестонная внутренняя кружевная кайма-переход к кремовому полю
        ctx.strokeStyle = col('rgba(156,112,84,.72)', '#b4b4b4'); ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(0, 82, 22, 0, Math.PI); ctx.stroke();
        ctx.fillStyle = col('#bf9456', '#c6c6c6');
        ctx.beginPath(); ctx.arc(0, 104, 4.2, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    // Деликатные тканые цветочные букетики по кремовому полю
    for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) {
      const fx = 86 + i * 170 + (j % 2) * 85, fy = 266 + j * 124;
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(((i * 7 + j * 5) % 9 - 4) * .08);
      ctx.fillStyle = col('rgba(102,120,88,.42)', '#9a9a9a');
      ctx.beginPath(); ctx.ellipse(-12, 9, 4.5, 11, -.75, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(12, 9, 4.5, 11, .75, 0, TAU); ctx.fill();
      ctx.fillStyle = col('rgba(160,92,80,.40)', '#aeaeae');
      for (let k = 0; k < 5; k++) { ctx.rotate(TAU / 5); ctx.beginPath(); ctx.ellipse(0, -10, 4.2, 7.6, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = col('rgba(198,158,88,.60)', '#c8c8c8');
      ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
  };
  drawBorder(c, false); drawBorder(hc, true);
  // Тонкая диагональная нить кашемира поверх всего узора — рисунок смотрится вплетенным в ткань, а не напечатанным!
  c.strokeStyle = 'rgba(244,234,212,.16)'; c.lineWidth = 2.2;
  for (let i = -N; i < N * 2; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + N, N); c.stroke(); }
  const hd = hc.getImageData(0, 0, N, N).data, H = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) H[i] = hd[i * 4] / 255;
  const shawlNorm = normalFrom(H, N, N, .72);
  const sway = { vPars: '', vMain: '{ vec3 wp = (modelMatrix*vec4(position,1.)).xyz; float k = (1. - smoothstep(.52, .88, position.y)), s = swayAt(wp.xz); transformed.z += k*(s*.042*sin(uTime*1.5 + position.x*8.) + s*.014); transformed.x += k*s*.014*sin(uTime*1.2 + position.y*6.); }' };
  const m = std({ map: tex(cv), normalMap: shawlNorm, normalScale: new THREE.Vector2(.34, .34), roughness: .92, side: THREE.DoubleSide }, { ...sway, glow: { back: .52, fwd: .58, pow: 3 } });
  const a = mesh(geo, m, { name: 'шаль' }); a.customDepthMaterial = shadowTwin(m); g.add(a);

  // Мягкая антиалиасная шёлковая бахрома-лента с узелковой сеткой макраме и шелковистыми кистями (0 субпиксельных проволочек и 0 ряби при вращении!)
  const [fcv, fc] = canvas(1024, 256);
  fc.clearRect(0, 0, 1024, 256);
  // Лёгкая мягкая вуаль-подложка у верхнего края для естественной густоты шёлковой бахромы
  const topG = fc.createLinearGradient(0, 0, 0, 170);
  topG.addColorStop(0, 'rgba(238,228,204,.55)'); topG.addColorStop(.35, 'rgba(232,221,196,.24)'); topG.addColorStop(1, 'rgba(228,216,190,0)');
  fc.fillStyle = topG; fc.fillRect(0, 0, 1024, 170);
  // Узелковый пояс крепления к кромке шали и 38 мягких перекрывающихся витых шёлковых кисточек
  fc.strokeStyle = 'rgba(238,228,204,.94)'; fc.lineWidth = 4.5; fc.lineCap = 'round';
  const clumps = 38, step = 1024 / clumps;
  for (let i = 0; i < clumps; i++) {
    const cx = (i + .5) * step;
    fc.beginPath(); fc.moveTo(cx - step * .52, 2); fc.lineTo(cx, 24); fc.lineTo(cx + step * .52, 2); fc.stroke();
    fc.fillStyle = 'rgba(226,214,188,.96)';
    fc.beginPath(); fc.ellipse(cx, 26, 6.2, 4.8, 0, 0, TAU); fc.fill();
    const len = 208 + ((i * 19) % 34);
    const lean = Math.sin(i * 1.9) * 5.0;
    const gr = fc.createLinearGradient(cx, 26, cx + lean, 26 + len);
    gr.addColorStop(0, 'rgba(240,230,206,.95)');
    gr.addColorStop(.55, 'rgba(232,221,196,.88)');
    gr.addColorStop(.86, 'rgba(224,212,186,.52)');
    gr.addColorStop(1, 'rgba(220,208,182,0)');
    fc.strokeStyle = gr; fc.lineWidth = 13.5;
    fc.beginPath(); fc.moveTo(cx, 26); fc.quadraticCurveTo(cx + lean * .5, 26 + len * .55, cx + lean, 26 + len); fc.stroke();
    fc.strokeStyle = 'rgba(250,244,226,.48)'; fc.lineWidth = 5.0;
    fc.beginPath(); fc.moveTo(cx - 1.8, 28); fc.quadraticCurveTo(cx + lean * .5 - 1.4, 26 + len * .55, cx + lean - 1, 26 + len * .90); fc.stroke();
    fc.strokeStyle = 'rgba(176,160,132,.26)'; fc.lineWidth = 3.2;
    fc.beginPath(); fc.moveTo(cx + 2.6, 28); fc.quadraticCurveTo(cx + lean * .5 + 2.2, 26 + len * .55, cx + lean + 1.8, 26 + len * .88); fc.stroke();
  }
  // Без чёрной каймы предумноженной альфы на всех мип-уровнях (переносим в dataTex с переворачиванием по Y)
  const fim = fc.getImageData(0, 0, 1024, 256).data, fData = new Uint8Array(1024 * 256 * 4);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 1024; x++) {
    const s = (y * 1024 + x) * 4, o = ((255 - y) * 1024 + x) * 4, a = fim[s + 3];
    if (a < 6) { fData[o] = 234; fData[o + 1] = 223; fData[o + 2] = 198; fData[o + 3] = 0; }
    else { fData[o] = fim[s]; fData[o + 1] = fim[s + 1]; fData[o + 2] = fim[s + 2]; fData[o + 3] = a; }
  }
  const fTex = dataTex(fData, 1024, 256, { srgb: true, repeat: [1.2, 1] });
  fTex.wrapS = THREE.RepeatWrapping; fTex.wrapT = THREE.ClampToEdgeWrapping;
  const frRibbons = [];
  for (const vEdge of [0, 1]) {
    const sideDir = vEdge ? 1 : -1;
    frRibbons.push(sheet(52, 6, (u, t) => {
      const p = cloth(u, vEdge);
      const l = .060 * (.76 + .24 * Math.sin(u * Math.PI));
      const curl = Math.sin(u * 19 + vEdge * 2.1) * .0035 * t + sideDir * .0045 * t * t;
      return V(p.x + .003 * Math.sin(u * 13 + t * 2) * t, p.y + .002 - l * t, p.z + curl);
    }, { uv: (u, t) => [u, 1 - t] }));
  }
  const fm = std({ map: fTex, transparent: true, depthWrite: false, alphaTest: .015, roughness: .94, side: THREE.DoubleSide }, { ...sway, glow: { back: .48, fwd: .52, pow: 3 } });
  const frMesh = mesh(merge(frRibbons), fm, { cast: false, name: 'кисти' });
  frMesh.renderOrder = 4;
  g.add(frMesh);
  return g;
}
function hat() {
  const g = new THREE.Group(), prof = [[0, .098], [.030, .0985], [.060, .095], [.078, .084], [.0845, .062], [.0865, .030], [.0885, .012], [.100, .005], [.140, .0035], [.180, .008], [.2, .016]]; const geo = lathe(prof, 44, { smoothPts: 32, uvScale: [5, 1.4] }), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z), a = Math.atan2(x, z); if (q > .09) p.setY(i, p.getY(i) + (q - .09) * (.20 * Math.sin(a * 2 + .5) + .07 * Math.sin(a * 5))); } geo.computeVertexNormals(); g.add(mesh(geo, M.straw, { name: 'соломенная шляпа' }));
  const rib = std({ color: 0x3f5377, roughness: .55, side: THREE.DoubleSide }, { glow: { back: .2, fwd: .2 } }); g.add(mesh(lathe([[.0884, .012], [.0874, .028], [.0860, .044]], 36), rib), mesh(merge([sheet(3, 12, (u, v) => V(.082 + v * .10 + (u - .5) * .006, .022 + .012 * Math.sin(v * 5) - v * v * .010 - v * .004, (u - .5) * .026 + .035 * v * v)), sheet(3, 12, (u, v) => V(.080 + v * .085, .026 + .010 * Math.sin(v * 6) - v * v * .013, (u - .5) * .026 - .046 * v))]), rib)); g.position.set(.012, .458, -.01); g.rotation.set(.03, 1.0, -.03); return g;
}

// ── Керосиновая лампа ───────────────────────────────────────────────────────
export class Lamp {
  constructor() {
    const g = this.group = new THREE.Group(); g.name = 'керосиновая лампа'; this.level = 0; this.target = 0; this.uLit = { value: 0 };
    const brass = [latheHard([[0, 0], [.066, 0], [.068, .004, 1], [.066, .010], [.056, .014], [.030, .020], [.017, .034], [.0135, .058], [.018, .070], [.0135, .082], [.020, .094], [.036, .102, 1], [.036, .106]], 36), latheHard([[.020, .176], [.027, .178, 1], [.027, .186, 1], [.022, .190], [.030, .200], [.0315, .212], [.029, .222]], 36, { shape: (a, t, p) => 1 + (p.y > .199 ? .035 * Math.cos(a * 14) : 0) }), put(tube([[.022, .194, 0], [.042, .194, 0]], .0016, 5)), put(lathe([[0, 0], [.0085, .0005], [.0095, .003], [.0085, .0055], [0, .006]], 14), [.041, .194, 0], [0, 0, -Math.PI / 2])];
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .5; brass.push(tube([[Math.sin(a) * .029, .205, Math.cos(a) * .029], [Math.sin(a) * .070, .222, Math.cos(a) * .070], [Math.sin(a) * .098, .262, Math.cos(a) * .098]], .0014, 4, { steps: 8 })); } brass.push(put(new THREE.TorusGeometry(.099, .0019, 5, 36), [0, .263, 0], [Math.PI / 2, 0, 0])); g.add(mesh(merge(brass), M.brass, { name: 'лампа: латунь' }));
    g.add(mesh(lathe([[.030, .104], [.050, .110], [.064, .126], [.066, .142], [.056, .160], [.036, .172], [.021, .177]], 36, { smoothPts: 24 }), phys({ color: new THREE.Color(.075, .115, .22), roughness: .12, clearcoat: .9, clearcoatRoughness: .05 }, { shade: false, glow: { back: .35, fwd: .5 }, glowTint: [.10, .20, .55] }), { name: 'резервуар' }));
    // молочный абажур-тюльпан и ламповое стекло
    const shade = lathe([[.1000, .262], [.1090, .272], [.1120, .288], [.1060, .312], [.0880, .338], [.0660, .356], [.0520, .368], [.0490, .378], [.0560, .388], [.0600, .393]], 48, { smoothPts: 28, shape: (a, t, p) => 1 + .035 * Math.sin(a * 12) * smooth(.372, .394, p.y) });
    this.shadeMat = phys({ color: new THREE.Color(.86, .85, .80), roughness: .30, clearcoat: .5, side: THREE.DoubleSide }, { shade: true, glow: { back: .42, fwd: .5, pow: 3 }, uniforms: { uLit: this.uLit }, vPars: 'varying float vHy;', vMain: 'vHy = position.y;', fPars: 'uniform float uLit; varying float vHy;', fEmissive: '{ float k = exp(-pow((vHy - .300)/.048, 2.)); float rim = .62 + .38*abs(dot(normalize(vViewPosition), normal)); totalEmissiveRadiance += vec3(1., .56, .20)*(.58 + 1.92*k)*rim*uLit*.78; }' });
    const sh = mesh(shade, this.shadeMat, { name: 'абажур' }); sh.castShadow = true; this.shade = sh; g.add(sh); g.add(mesh(lathe([[.0225, .212], [.0290, .232], [.0305, .252], [.0250, .280], [.0185, .310], [.0165, .360], [.0165, .438], [.0175, .441]], 36, { smoothPts: 50 }), M.glass({ min: .04, max: .56, pow: 2.3, env: 1.05 }), { cast: false, name: 'ламповое стекло' }));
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

// ── Кисейные занавески по обеим сторонам главных дверей веранды (живое асинхронное колыхание на ветру) ──
export function buildCurtain() {
  const g = new THREE.Group(), h = 2.56, xL = H.door.x - H.door.w / 2 + .02, xR = H.door.x + H.door.w / 2 - .02, y1 = 2.60, z = H.wall - .085; g.name = 'занавеска';
  const makePanel = ({ x, side, w, openBase, windPt, ph, freq, amp, folds, name }) => {
    const geo = new THREE.PlaneGeometry(1, 1, 44, 34); geo.translate(.5, -.5, 0);
    const fn = /* glsl */`
      uniform vec4 uCurA, uCurB; // uCurA: side, w, openBase, folds; uCurB: ph1, ph2, freqMul, ampMul
      uniform vec2 uCurWind;
      vec3 cur(vec3 p){
        float u = p.x, v = -p.y, t = uTime, s = swayAt(uCurWind), w = uWind.z;
        float open = uCurA.z + .10*v + s*.40*uCurB.w*v*v;
        float pl = sin(u*uCurA.w + uCurB.x + .9*sin(v*3. + u*5. + uCurB.y) + .35*sin(t*.7*uCurB.z + uCurB.x))*(.025 - .010*v)
                 + sin(u*19. + 1. + uCurB.y)*.011;
        float b = v*v*(1.25 - .25*v);
        float bill = (s*.92*uCurB.w + .10*w)*b*(.60 + .40*sin(u*3.1 - t*.88*uCurB.z + uCurB.x))
                   + .052*w*sin(v*7.2 - t*2.35*uCurB.z + u*2.3 + uCurB.y)*v
                   + .028*w*sin(v*13.4 - t*3.55*uCurB.z + u*4.8 + uCurB.x*1.7)*v;
        bill += .28*s*uCurB.w*v*v*smoothstep(.2, 1., u);
        float drift = s*.10*uCurB.w*v*v*sin(t*.58*uCurB.z + uCurB.y);
        return vec3(uCurA.x*(u*uCurA.y*open + drift), -v*${h.toFixed(3)} + bill*bill*.34, -.02 - bill*.90 + pl*(1. - .45*clamp(bill, 0., 1.)));
      }`;
    const uniforms = {
      uCurA: { value: new THREE.Vector4(side, w, openBase, folds) },
      uCurB: { value: new THREE.Vector4(ph[0], ph[1], freq, amp) },
      uCurWind: { value: new THREE.Vector2(...windPt) },
    };
    const opt = {
      uniforms, vPars: fn, vMain: 'transformed = cur(position);',
      vNormal: `{ float e = .006; vec3 a = cur(position), b = cur(position + vec3(e,0.,0.)), c = cur(position + vec3(0.,e,0.)); objectNormal = normalize(cross(b - a, c - a) * uCurA.x); }`,
    };
    const m = std({ map: curtainLace(), transparent: true, side: THREE.DoubleSide, roughness: .95, color: new THREE.Color(.97, .95, .90), depthWrite: true, alphaTest: .06 }, { ...opt, glow: { back: 1.5, fwd: 1.7, pow: 2.6 }, shade: false, fEnd: 'diffuseColor.a = min(1., diffuseColor.a*(1. + .55*pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.)));' });
    const c = mesh(geo, m, { name }); c.frustumCulled = false; c.renderOrder = 8; c.position.set(x, y1, z); c.customDepthMaterial = shadowTwin(m, { map: curtainLace(), alphaTest: .62 });
    return c;
  };
  // Левая (со стороны столовой) и правая шторы на несоизмеримых частотах и фазах: каждая живёт своей порывистой жизнью!
  g.add(
    makePanel({ x: xL, side: 1, w: .96, openBase: .38, windPt: [.30, 1.9], ph: [0, 0], freq: 1.0, amp: 1.0, folds: 44, name: 'кисея левая' }),
    makePanel({ x: xR, side: -1, w: .94, openBase: .36, windPt: [1.85, 2.05], ph: [2.27, 4.13], freq: .81, amp: .86, folds: 39, name: 'кисея правая' }),
  );
  const rod = [tube([[H.door.x - H.door.w / 2 - .12, y1 + .012, z], [H.door.x + H.door.w / 2 + .12, y1 + .012, z]], .0095, 12)];
  for (const s of [-1, 1]) rod.push(put(new THREE.SphereGeometry(.020, 16, 12), [H.door.x + s * (H.door.w / 2 + .135), y1 + .012, z]), tube([[H.door.x + s * (H.door.w / 2 + .07), y1 + .012, z], [H.door.x + s * (H.door.w / 2 + .07), y1 + .012, z + .08]], .006, 8));
  for (let i = 0; i < 11; i++) {
    rod.push(put(new THREE.TorusGeometry(.0145, .0019, 6, 18), [xL + .012 + i * (.96 * .38) / 10.5, y1 + .008, z], [0, Math.PI / 2, 0]));
    rod.push(put(new THREE.TorusGeometry(.0145, .0019, 6, 18), [xR - .012 - i * (.94 * .36) / 10.5, y1 + .008, z], [0, Math.PI / 2, 0]));
  }
  g.add(mesh(merge(rod), M.brassDull, { name: 'карниз занавески' })); return g;
}

/** Старый дорожный чемодан и зонтик у двери: кто-то уезжает. */
export function buildFarewell() {
  const g = new THREE.Group(); g.name = 'у порога'; const [cv, c] = canvas(512, 512), R = rng(17); c.fillStyle = '#6d4526'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${R() < .5 ? '40,22,10' : '170,120,74'},${R() * .14})`; c.beginPath(); c.ellipse(R() * 512, R() * 512, R.range(1, 18), R.range(1, 6), R() * 3, 0, TAU); c.fill(); } const leather = std({ map: tex(cv), roughness: .58 }), strap = std({ color: 0x33200f, roughness: .6 });
  const s = new THREE.Group(), w = .62, h = .40, d = .20; s.add(mesh(merge([put(beam(w, h * .60, d, .022), [0, h * .30, 0]), put(beam(w, h * .385, d + .002, .022), [0, h * .80, 0])]), leather, { name: 'чемодан' }), mesh(merge([...[-.19, .19].flatMap(x => [put(beam(.034, h + .008, d + .010, .003), [x, h / 2, 0])]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => put(beam(.06, .06, .06, .012), [x * (w / 2 - .024), .030, z * (d / 2 - .024)])), tube([[-.07, h, 0], [-.06, h + .035, 0], [0, h + .046, 0], [.06, h + .035, 0], [.07, h, 0]], .0085, 9, { steps: 20 })]), strap)); s.add(mesh(merge([-.19, .19].map(x => put(new THREE.TorusGeometry(.017, .0028, 6, 4), [x, h * .63, -d / 2 - .007], [0, 0, Math.PI / 4]))), M.brassDull, { cast: false })); s.position.set(2.18, .001, 1.98); s.rotation.y = -.20; g.add(s);
  // сложенный кружевной зонтик прислонён к стене
  const p = new THREE.Group(), cloth = lathe([[.005, .16], [.022, .22], [.040, .42], [.034, .60], [.016, .74], [.006, .78]], 48, { smoothPts: 30, shape: a => 1 + .22 * Math.cos(a * 8) }); p.add(mesh(cloth, M.cloth(0xeee3cf)), mesh(merge([tube([[0, 0, 0], [0, .16, 0]], .0038, 8), tube([[0, .76, 0], [0, .92, 0], [.012, .965, 0], [.040, .968, 0], [.052, .940, 0]], .0062, 9, { steps: 22 })]), M.bent)); p.position.set(1.98, .001, 1.86); p.rotation.set(.30, .3, -.09); g.add(p); return g;
}
