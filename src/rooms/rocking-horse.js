// Музейная резная деревянная лошадка-качалка конца XIX века (в традициях F. H. Ayres / русской усадебной детской):
// — благородный силуэт «орловского рысака» в сборе: подтянутый мускулистый корпус, плавный овальный круп без «шара»,
//   гордая S-образная лебединая шея, точёная арабско-английская голова (−52°) с тёплыми янтарно-карими стеклянными
//   глазами под нежными веками, резными полумесяцами ноздрей с розовой подкраской, кроткой улыбкой и ушками-тюльпанами,
// — живой галоп с деликатной асимметрией шага, плавным плечом, мускулистым коленом и скакательным суставом,
//   бесшовным лофтом «корпус → нога → бабка → венчик → копыто» (0 ступенек, 0 бусин, 0 заломов),
// — натуральная густая шелковистая грива (единая струящаяся вуаль + 14 широких перекрывающихся S-локонов без просветов,
//   «рыбьего скелета» и касания попоны: зазор >= 30 мм), пышная мягкая чёлка и высокий летящий хвост из 12 широких
//   плотно прилегающих шелковистых прядей без выемки и тёмного стыка на крупе,
// — строгая радиальная слоистость гранатовой бархатной попоны, двойного золотого галуна, плоской подпруги с пряжками,
//   стёганого коньячного седла, высоко посаженного нагрудника с латунной розеткой и непрерывной уздечки,
// — каретные фигурные полозья с волютами на концах и золотой цировкой (парабола y_bot = 0.012 + 0.20*z^2).
import * as THREE from 'three';
import { occupy } from './plan.js';
import { C, bar, plane, V, put, lathe, tube, sheet, lerp, clamp, TAU, Kit } from './kit.js';
import { BRASS, ball } from './furnish.js';
import { horseCoatMaterials } from './horse-coat.js';
import { std, phys } from '../render/shading.js';
import { ASSETS } from '../world/assets.js';
import { ANISO } from '../world/textures.js';
import { smooth } from '../core/util.js';

const PI = Math.PI;

export const HORSE_AT = [-3.08, 0, 3.88];
export const HORSE_RY = -.78;

/** Сплайн Катмулла-Рома по таблице [t, v1, v2, ...]. */
function curve(K, t) {
  const n = K.length;
  const tc = clamp(t, K[0][0], K[n - 1][0]);
  let i = 0;
  while (i < n - 2 && tc > K[i + 1][0]) i++;
  const A = K[Math.max(0, i - 1)], B = K[i], C_ = K[i + 1], D = K[Math.min(n - 1, i + 2)];
  const span = (C_[0] - B[0]) || 1;
  const f = (tc - B[0]) / span, f2 = f * f, f3 = f2 * f;
  return B.slice(1).map((v, k) => {
    const m0 = ((C_[k + 1] - A[k + 1]) / ((C_[0] - A[0]) || 1)) * span;
    const m1 = ((D[k + 1] - v) / ((D[0] - B[0]) || 1)) * span;
    return v * (2 * f3 - 3 * f2 + 1) + m0 * (f3 - 2 * f2 + f) + C_[k + 1] * (-2 * f3 + 3 * f2) + m1 * (f3 - f2);
  });
}

const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
const bump = (v, w) => Math.exp(-(v * v) / (w * w));

function seamSmooth(g, cols) {
  const n = g.attributes.normal, rows = Math.round(n.count / (cols + 1));
  for (let i = 0; i < rows; i++) {
    const p = i * (cols + 1), q = p + cols;
    const vx = n.getX(p) + n.getX(q), vy = n.getY(p) + n.getY(q), vz = n.getZ(p) + n.getZ(q);
    const l = Math.hypot(vx, vy, vz) || 1;
    n.setXYZ(p, vx / l, vy / l, vz / l);
    n.setXYZ(q, vx / l, vy / l, vz / l);
  }
  return g;
}

function flipWinding(g) {
  const a = g.index.array;
  for (let i = 0; i < a.length; i += 3) {
    const tmp = a[i]; a[i] = a[i + 1]; a[i + 1] = tmp;
  }
  g.computeVertexNormals();
  return g;
}

function ensureOutward(g, centerAtRow, cols, checkRow) {
  const pa = g.attributes.position, na = g.attributes.normal;
  const c = centerAtRow(checkRow);
  const idx = checkRow * (cols + 1) + Math.floor(cols * .25);
  const dot = (pa.getX(idx) - c.x) * na.getX(idx) + (pa.getY(idx) - c.y) * na.getY(idx) + (pa.getZ(idx) - c.z) * na.getZ(idx);
  if (dot < 0) flipWinding(g);
  return g;
}

function rightBasisMatrix(xHint, yHint, zAxis, pos) {
  const Z = zAxis.clone().normalize();
  const X = xHint.clone().addScaledVector(Z, -xHint.dot(Z)).normalize();
  const Y = Z.clone().cross(X).normalize();
  if (Y.dot(yHint) < 0) { X.negate(); Y.negate(); }
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(pos);
}

function paintVertexColors(g, colorFn) {
  const pos = g.attributes.position, uv = g.attributes.uv;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [r, gr, b] = colorFn(uv.getX(i), uv.getY(i), pos.getX(i), pos.getY(i), pos.getZ(i), i);
    col[i * 3] = r; col[i * 3 + 1] = gr; col[i * 3 + 2] = b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function closedTube(pts, radius, radial = 7, { steps = 0, uvScale = [1, 1], flat = 1 } = {}) {
  const list = pts.map(p => p.isVector3 ? p.clone() : V(...p));
  if (steps > 0) {
    const resampled = new THREE.CatmullRomCurve3(list, true, 'centripetal').getPoints(steps);
    return tube(resampled, radius, radial, { closed: true, caps: false, uvScale, flat });
  }
  if (list.length > 2 && list[0].distanceToSquared(list[list.length - 1]) > 1e-10) {
    list.push(list[0].clone());
  }
  return tube(list, radius, radial, { closed: true, caps: false, uvScale, flat });
}

function flatStrap(samples, width, thick, { closed = false, uvScale = [1, 8] } = {}) {
  const pts = closed && samples[0].p.distanceToSquared(samples[samples.length - 1].p) > 1e-10
    ? [...samples, samples[0]]
    : samples;
  const m = pts.length;
  const hw = width * .5, ht = thick * .5;
  const prof = [
    [ hw * .78,  ht], [ hw,  ht * .42], [ hw, -ht * .42], [ hw * .78, -ht],
    [-hw * .78, -ht], [-hw, -ht * .42], [-hw,  ht * .42], [-hw * .78,  ht],
  ];
  const radial = prof.length;
  const pos = [], uv = [], idx = [];
  let len = 0;
  for (let i = 0; i < m; i++) {
    const prev = pts[closed && i === 0 ? m - 2 : Math.max(0, i - 1)].p;
    const next = pts[closed && i === m - 1 ? 1 : Math.min(m - 1, i + 1)].p;
    const T = next.clone().sub(prev).normalize();
    let N = pts[i].n.clone();
    N.addScaledVector(T, -N.dot(T));
    if (N.lengthSq() < 1e-5) N.set(0, 1, 0).addScaledVector(T, -T.y);
    N.normalize();
    const B = T.clone().cross(N).normalize();
    if (i > 0) len += pts[i].p.distanceTo(pts[i - 1].p);
    for (let j = 0; j <= radial; j++) {
      const [bw, nt] = prof[j % radial];
      const v = pts[i].p.clone().addScaledVector(B, bw).addScaledVector(N, nt);
      pos.push(v.x, v.y, v.z);
      uv.push(j / radial * uvScale[0], len * uvScale[1]);
      if (i < m - 1 && j < radial) {
        const o = i * (radial + 1) + j, b = o + radial + 1;
        idx.push(o, b, o + 1, o + 1, b, b + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mid = Math.floor(m * .5) * (radial + 1);
  const na = g.attributes.normal;
  const testN = pts[Math.floor(m * .5)].n;
  if (na.getX(mid) * testN.x + na.getY(mid) * testN.y + na.getZ(mid) * testN.z < 0) flipWinding(g);
  return seamSmooth(g, radial);
}

/**
 * Широкий мягкий шелковистый локон с плавным линзовидным сечением и шёлковыми продольными волнами.
 * При перекрытии соседних локонов даёт живую расчёсанную массу натурального конского волоса без «рыбьего скелета»!
 */
function buildHairLock(ctrlPts, normHints, {
  width = 0.036,
  thick = 0.011,
  steps = 20,
  radial = 10,
  fluteAmp = 0.16,
  twist = 0.16,
  colRoot,
  colMid,
  colTip,
  toneShift = 0,
  uvVRange = [0, 1],
  rootWidthFrac = 0.72,
} = {}) {
  const crv = new THREE.CatmullRomCurve3(ctrlPts.map(p => p.isVector3 ? p.clone() : V(...p)), false, 'centripetal');
  const pts = crv.getPoints(steps);
  const nCrv = new THREE.CatmullRomCurve3(normHints.map(n => n.isVector3 ? n.clone() : V(...n)), false, 'centripetal');
  const rawN = nCrv.getPoints(steps);

  const T = pts.map((p, i) => pts[Math.min(steps, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize());
  const Ns = [], Bs = [];
  for (let i = 0; i <= steps; i++) {
    let N = rawN[i].clone();
    N.addScaledVector(T[i], -N.dot(T[i]));
    if (N.lengthSq() < 1e-5) N = (i > 0 ? Ns[i - 1].clone() : V(0, 1, 0));
    N.addScaledVector(T[i], -N.dot(T[i])).normalize();
    const B = T[i].clone().cross(N).normalize();
    const tw = twist * Math.sin((i / steps) * PI);
    const ct = Math.cos(tw), st = Math.sin(tw);
    Ns.push(N.clone().multiplyScalar(ct).addScaledVector(B, st).normalize());
    Bs.push(B.clone().multiplyScalar(ct).addScaledVector(N, -st).normalize());
  }

  const fluteVal = new Float32Array((radial + 1) * (steps + 1));
  const g = sheet(radial, steps, (u, v, i, j) => {
    const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
    const rootIn = lerp(rootWidthFrac, 1.0, smooth(0.0, 0.22, v));
    const tipOut = Math.pow(Math.max(0.02, 1 - Math.pow(v, 1.65)), 0.86);
    const w = width * 0.5 * rootIn * tipOut;
    const th = thick * 0.5 * (0.55 + 0.45 * smooth(0.0, 0.20, v)) * Math.pow(Math.max(0.02, 1 - Math.pow(v, 1.40)), 0.82);

    const fl = ca > 0 ? Math.sin(sa * PI * 2.4 + v * 1.2) * ca : 0;
    fluteVal[j * (radial + 1) + i] = fl;
    const archOut = ca >= 0 ? ca * (1 + fluteAmp * fl) : ca * 0.45;
    const crown = 0.16 * (1 - sa * sa) * th;
    return pts[j].clone()
      .addScaledVector(Bs[j], sa * w)
      .addScaledVector(Ns[j], archOut * th + crown);
  }, {
    uv: (u, v) => [u * 1.6, lerp(uvVRange[0], uvVRange[1], v)],
  });

  ensureOutward(g, row => pts[row], radial, Math.floor(steps * 0.42));
  seamSmooth(g, radial);

  const mixCol = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  paintVertexColors(g, (_u, vHair, _px, _py, _pz, idx) => {
    const vNorm = clamp((vHair - uvVRange[0]) / ((uvVRange[1] - uvVRange[0]) || 1), 0, 1);
    const c1 = mixCol(colRoot, colMid, smooth(0.0, 0.45, vNorm));
    const c2 = mixCol(c1, colTip, smooth(0.40, 0.96, vNorm));
    const fl = fluteVal[idx] * 0.5 + 0.5;
    const hi = mixCol(c2, colTip, fl * 0.28);
    const k = 1 + toneShift;
    return [clamp(hi[0] * k, 0, 1), clamp(hi[1] * k, 0, 1), clamp(hi[2] * k, 0, 1)];
  });
  return g;
}

/** Собрать музейную резную лошадку-качалку XIX века в переданный Kit. */
export function rockingHorse(kit, x = 0, z = 0, ry = 0) {
  if (x !== 0 || z !== 0) occupy(x, z, .34, .92, { ry, y0: .05, y1: .6 });

  kit.at([x, 0, z], ry, () => {
    const ivory       = C('#f2ece1');
    const innerEarCol = C('#e2c8c0');
    const nostrilRose = C('#8c4945');
    const velvetCol   = C('#781c25');
    const goldTrim    = C('#cfa554');
    const leatherCol  = C('#6d381e');
    const leatherDark = C('#502613');
    const tackCol     = C('#492513');

    // =========================================================================
    // 1. БЛАГОРОДНЫЙ КОРПУС «ОРЛОВСКОГО РЫСАКА» В СБОРЕ + ЛЕБЕДИНАЯ ШЕЯ
    // =========================================================================
    // Спортивный подтянутый круп (rDn чуть выше и стройнее — без «нависающего пузыря» над задней ногой!),
    // грациозная спина, гордая холка, глубокая грудь и благородная S-дуга лебединой шеи!
    const TORSO_NECK = [
      // [v,     zc,      yc,    theta,   rx,     rUp,    rDn  ]
      [0.14, -0.220, 0.614,  0.00,  0.102,  0.092,  0.078], // стройный овальный круп, плавно перетекающий в бедро!
      [0.27, -0.116, 0.598,  0.00,  0.095,  0.088,  0.088], // подтянутый пах и мускулистая поясница
      [0.42, -0.008, 0.580,  0.00,  0.094,  0.087,  0.106], // изящная седельная спина и глубокая грудина
      [0.56,  0.098, 0.586,  0.06,  0.101,  0.104,  0.114], // глубокая подпруга, подъём к холке
      [0.66,  0.174, 0.604,  0.26,  0.104,  0.116,  0.114], // гордая холка и широкая косая лопатка
      [0.74,  0.232, 0.644,  0.54,  0.090,  0.098,  0.102], // благородная округлая мускулистая грудь вперёд
      [0.81,  0.278, 0.716,  0.84,  0.064,  0.084,  0.064], // гордое основание шеи: пышный верхний гребень, чистое горло
      [0.88,  0.320, 0.806,  1.04,  0.048,  0.069,  0.046], // лебединая S-дуга шеи, вытянутая вперёд-вверх
      [0.94,  0.354, 0.890,  1.24,  0.039,  0.052,  0.036], // высокий благородный затылочный изгиб «в сборе»
      [0.985, 0.368, 0.928,  1.46,  0.028,  0.030,  0.028], // плавное вхождение верха шеи внутрь черепа
      [1.00,  0.376, 0.932,  1.54,  0.012,  0.012,  0.012], // замкнутый купол полностью ВНУТРИ головы
    ];

    const bodyNeckCenter = v => {
      if (v < 0.14) {
        const [, z0, y0] = TORSO_NECK[0];
        const phi = (clamp(v, 0, 0.14) / 0.14) * (PI * .5);
        // Купол крупа чуть приподнят к репице и плавно сходит к задней линии бедра (0 нависания!)
        return V(0, y0 - 0.004 * Math.cos(phi), z0 - 0.082 * Math.cos(phi));
      }
      const [zc, yc] = curve(TORSO_NECK, v);
      return V(0, yc, zc);
    };

    const bodyNeckAt = (v, a, off = 0) => {
      let zc, yc, theta, rx, rUp, rDn;
      let domeScale = 1;
      if (v < 0.14) {
        const [, z0, y0, th0, rx0, rUp0, rDn0] = TORSO_NECK[0];
        const phi = (clamp(v, 0, 0.14) / 0.14) * (PI * .5);
        const sPhi = Math.sin(phi), cPhi = Math.cos(phi);
        zc = z0 - 0.082 * cPhi;
        yc = y0 - 0.004 * cPhi;
        theta = th0;
        domeScale = sPhi;
        rx = rx0 * sPhi;
        rUp = rUp0 * sPhi;
        rDn = rDn0 * sPhi;
      } else {
        [zc, yc, theta, rx, rUp, rDn] = curve(TORSO_NECK, v);
      }

      const ca = Math.cos(a), sa = Math.sin(a), absA = Math.abs(a);
      const upY = Math.cos(theta), upZ = -Math.sin(theta);

      const neckK = smooth(0.62, 0.88, v);
      const crestThin = 1 - 0.30 * neckK * Math.pow(Math.max(0, ca), 2);
      const chestEnv = bump(v - 0.725, 0.080);
      const pecMuscle = 0.011 * chestEnv * bump(absA - 2.48, 0.50) - 0.0030 * chestEnv * bump(absA - PI, 0.24);
      const shoulderSwell = 0.0125 * bump(v - 0.635, 0.095) * bump(absA - 1.85, 0.72);
      const haunchSwell   = 0.0135 * bump(v - 0.185, 0.115) * bump(absA - 1.82, 0.72) * domeScale;
      const croupSplit = -0.0026 * bump(v - 0.16, 0.10) * bump(absA, 0.26) * domeScale;
      const ribRound = 1 + 0.045 * bump(v - 0.44, 0.22) * (1 - Math.abs(ca));

      const rVert = (ca >= 0 ? rUp : rDn) + (pecMuscle + croupSplit) * domeScale;
      const rHoriz = rx * crestThin * ribRound + (shoulderSwell + haunchSwell + pecMuscle * 0.45) * domeScale;

      let xPos = sa * rHoriz;
      let yPos = yc + ca * rVert * upY;
      let zPos = zc + ca * rVert * upZ;

      if (off !== 0) {
        const nx = sa * (rVert || 0.01);
        const ny = ca * (rHoriz || 0.01) * upY;
        const nz = ca * (rHoriz || 0.01) * upZ;
        const nl = Math.hypot(nx, ny, nz) || 1;
        xPos += (nx / nl) * off;
        yPos += (ny / nl) * off;
        zPos += (nz / nl) * off;
      }
      return V(xPos, yPos, zPos);
    };

    const bodyNeckNormal = (v, a) => {
      const epsV = 0.0025, epsA = 0.006;
      const v0 = Math.max(0.005, v - epsV), v1 = Math.min(0.990, v + epsV);
      const pv0 = bodyNeckAt(v0, a), pv1 = bodyNeckAt(v1, a);
      const pa0 = bodyNeckAt(v, a - epsA), pa1 = bodyNeckAt(v, a + epsA);
      const n = pa1.sub(pa0).cross(pv1.sub(pv0)).normalize();
      if (n.dot(bodyNeckAt(v, a).sub(bodyNeckCenter(v))) < 0) n.negate();
      return n;
    };

    const bnNu = 40, bnNv = 54;
    const mapRowV = t => lerp(t, 0.5 - 0.5 * Math.cos(t * PI), 0.34);
    const bodyNeckGeo = sheet(bnNu, bnNv, (u, vNorm) => {
      const v = mapRowV(vNorm);
      return bodyNeckAt(v, (u * 2 - 1) * PI);
    }, { uv: (u, v) => [v * 0.85, u * 0.5] });
    ensureOutward(bodyNeckGeo, row => bodyNeckCenter(mapRowV(row / bnNv)), bnNu, Math.floor(bnNv * 0.45));
    seamSmooth(bodyNeckGeo, bnNu);
    {
      const na = bodyNeckGeo.attributes.normal;
      for (let i = 0; i <= bnNu; i++) na.setXYZ(i, 0, -0.04, -0.999);
    }

    // =========================================================================
    // 2. ЖИВАЯ БЛАГОРОДНАЯ ГОЛОВА В СБОРЕ (−52°, F. H. Ayres / арабско-орловский профиль)
    // =========================================================================
    const HEAD = [
      [0.00, 0.028, 0.032, 0.034],
      [0.08, 0.044, 0.042, 0.062],
      [0.19, 0.052, 0.045, 0.083],
      [0.31, 0.049, 0.041, 0.076],
      [0.45, 0.038, 0.032, 0.050],
      [0.60, 0.030, 0.025, 0.033],
      [0.74, 0.028, 0.024, 0.030],
      [0.85, 0.033, 0.027, 0.033],
      [0.94, 0.030, 0.025, 0.031],
      [1.00, 0.021, 0.018, 0.022],
    ];
    const H0 = [0.958, 0.348], H1 = [0.752, 0.506];
    const hl = Math.hypot(H1[0] - H0[0], H1[1] - H0[1]);
    const ay = (H1[0] - H0[0]) / hl, az = (H1[1] - H0[1]) / hl;
    const headCenter = q => V(0, H0[0] + ay * hl * q, H0[1] + az * hl * q);

    const headAt = (t, a, off = 0) => {
      const q = clamp(t, 0, 1);
      const [w, up, dn] = curve(HEAD, q);
      const nose = q > 0.87 ? Math.sqrt(Math.max(0, 1 - Math.pow((q - 0.87) / 0.13, 2))) : 1;
      const poll = q < 0.09 ? Math.sqrt(Math.max(0, 1 - Math.pow((0.09 - q) / 0.09, 2))) : 1;
      const end = Math.max(0.018, nose * poll);
      const s = Math.sin(a), c = Math.cos(a), A = Math.abs(a);
      const flat = c < 0 ? 0.86 : 0.93;

      const brow    =  0.0052 * bump(q - 0.262, 0.056) * bump(A - 0.72, 0.30);
      const eyePit  = -0.0038 * bump(q - 0.308, 0.044) * bump(A - 1.12, 0.22);
      const cheek   =  0.0044 * bump(q - 0.445, 0.145) * bump(A - 1.32, 0.22);
      const jowl    =  0.0096 * bump(q - 0.210, 0.095) * bump(A - 1.98, 0.48);
      // Глубокий резной полумесяц ноздри + мягкий рельеф крыла
      const nostril = -0.0105 * bump(q - 0.874, 0.030) * bump(A - 1.00, 0.24)
                     + 0.0052 * bump(q - 0.874, 0.062) * bump(A - 1.00, 0.48);
      const muzzleF =  0.0038 * bump(q - 0.925, 0.052) * bump(A - 0.40, 0.55);
      const mouth   = q > 0.72 ? -0.0056 * bump(A - (1.98 + (q - 0.88) * 0.46), 0.082) * smooth(0.72, 0.80, q) : 0;
      const chin    =  0.0046 * bump(q - 0.900, 0.054) * bump(A - PI, 0.44);
      const chinGrv = -0.0028 * bump(q - 0.790, 0.038) * bump(A - PI, 0.40);

      const k = off + (brow + eyePit + cheek + jowl + nostril + muzzleF + mouth + chin + chinGrv) * end;
      const xP = pw(s, flat) * w * end + s * k;
      const hP = pw(c, flat) * (c > 0 ? up : dn) * end + c * k;
      const dish = 0.0075 * bump(q - 0.22, 0.18) - 0.0068 * bump(q - 0.62, 0.20) + 0.0032 * bump(q - 0.88, 0.09);

      return V(
        xP,
        H0[0] + ay * hl * q + az * (hP + dish),
        H0[1] + az * hl * q - ay * (hP + dish),
      );
    };

    const headNormal = (q, a) => {
      const epsQ = 0.004, epsA = 0.012;
      const q0 = Math.max(0.01, q - epsQ), q1 = Math.min(0.99, q + epsQ);
      const n = headAt(q, a + epsA).sub(headAt(q, a - epsA)).cross(headAt(q1, a).sub(headAt(q0, a))).normalize();
      if (n.dot(headAt(q, a).sub(headCenter(q))) < 0) n.negate();
      return n;
    };

    const headNu = 42, headNv = 42;
    const headGeo = sheet(headNu, headNv, (u, v) => {
      const q = lerp(v, 0.5 - 0.5 * Math.cos(v * PI), 0.34);
      return headAt(q, (u * 2 - 1) * PI);
    }, { uv: (u, v) => [v * 0.4, u * 0.3] });
    ensureOutward(headGeo, row => headCenter(row / headNv), headNu, Math.floor(headNv * 0.45));
    seamSmooth(headGeo, headNu);

    // =========================================================================
    // 3. ЖИВЫЕ ГАЛОПИРУЮЩИЕ НОГИ (плавные плечи и бёдра без заломов!) И КОПЫТА
    // =========================================================================
    const Z_TREAD_F = 0.430, Z_TREAD_R = -0.415;
    const Y_TREAD_TOP = zPos => 0.084 + 0.20 * zPos * zPos - 0.0005;

    const hoofPoint = (cx, ySole, cz, a, hFrac) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const soleRx = 0.0216 * (1 + 0.048 * ca - 0.028 * Math.cos(2 * a));
      const soleRz = 0.0226 * (1 + 0.026 * ca);
      const bevelBot = 0.965 + 0.035 * smooth(0, 0.09, hFrac);
      const wallScale = lerp(1.00, 0.725, Math.pow(hFrac, 0.95)) * bevelBot;
      const wallH = 0.0290 + 0.0070 * ca;
      const zSlope = -0.0132 * hFrac;
      return V(
        cx + sa * soleRx * wallScale,
        ySole + wallH * hFrac,
        cz + ca * soleRz * wallScale + zSlope,
      );
    };

    const nearestBodySurf = (pt, vMin, vMax, sideSign) => {
      let bestV = (vMin + vMax) * 0.5;
      let bestA = sideSign * 1.6;
      let bestD2 = 1e9;
      for (let k = 0; k <= 12; k++) {
        const vTry = lerp(vMin, vMax, k / 12);
        const c = bodyNeckCenter(vTry);
        const aTry = sideSign * clamp(Math.acos(clamp((pt.y - c.y) / 0.110, -0.98, 0.98)), 0.35, 2.95);
        const q = bodyNeckAt(vTry, aTry);
        const d2 = q.distanceToSquared(pt);
        if (d2 < bestD2) { bestD2 = d2; bestV = vTry; bestA = aTry; }
      }
      let dv = (vMax - vMin) / 12, da = 0.35;
      for (let it = 0; it < 6; it++) {
        for (const sV of [-1, 1]) {
          const vTry = clamp(bestV + sV * dv, vMin, vMax);
          const d2 = bodyNeckAt(vTry, bestA).distanceToSquared(pt);
          if (d2 < bestD2) { bestD2 = d2; bestV = vTry; }
        }
        for (const sA of [-1, 1]) {
          const aTry = sideSign * clamp(Math.abs(bestA) + sA * da, 0.25, 3.05);
          const d2 = bodyNeckAt(bestV, aTry).distanceToSquared(pt);
          if (d2 < bestD2) { bestD2 = d2; bestA = aTry; }
        }
        dv *= 0.55; da *= 0.55;
      }
      return { p: bodyNeckAt(bestV, bestA), n: bodyNeckNormal(bestV, bestA) };
    };

    const buildSeamlessLegAndHoof = (stations, hoofX, ySole, hoofZ, sideSign, { radial = 20, legSteps = 44, torsoVRange = [0.04, 0.36] } = {}) => {
      const crv = new THREE.CatmullRomCurve3(stations.map(q => V(q[1], q[2], q[3])), false, 'centripetal');
      const pts = crv.getPoints(legSteps);
      const m = pts.length;
      const T = pts.map((p, i) => pts[Math.min(m - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize());
      const profK = stations.map(q => [q[0], q[4], q[5], q[6], q[7]]);

      const corRing = [], corTan = [];
      for (let i = 0; i <= radial; i++) {
        const a = (i / radial) * TAU;
        const pTop = hoofPoint(hoofX, ySole, hoofZ, a, 1.0);
        const pBelow = hoofPoint(hoofX, ySole, hoofZ, a, 0.85);
        corRing.push(pTop);
        corTan.push(pTop.clone().sub(pBelow).multiplyScalar(1 / 0.15));
      }

      const blendNormals = new Array((radial + 1) * (legSteps + 1));

      const rawLegPt = (u, v, i, j) => {
        const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const [rxOut, rxIn, rf, rb] = curve(profK, v);
        const isOut = sa * sideSign >= 0;
        const rx = Math.max(0.006, isOut ? rxOut : rxIn);
        const rz = Math.max(0.006, ca >= 0 ? rf : rb);
        const dir = T[j];
        const sideV = V(1, 0, 0).addScaledVector(dir, -dir.x).normalize();
        const fwdV = V(0, 0, 1).addScaledVector(dir, -dir.z);
        if (fwdV.lengthSq() < 1e-4) fwdV.set(0, 1, 0);
        fwdV.addScaledVector(sideV, -fwdV.dot(sideV)).normalize();
        const tendon = ca < 0 ? 1 - 0.09 * Math.pow(Math.abs(sa), 1.5) * smooth(0.54, 0.72, v) * smooth(0.86, 0.76, v) : 1;
        const flareZ = 1 + 0.28 * Math.pow(1 - smooth(0.0, 0.25, v), 1.6);
        const pFree = pts[j].clone()
          .addScaledVector(sideV, sa * rx * tendon)
          .addScaledVector(fwdV, ca * rz * flareZ);

        if (v < 0.28) {
          const hit = nearestBodySurf(pFree, torsoVRange[0], torsoVRange[1], sideSign);
          const d = pFree.clone().sub(hit.p).dot(hit.n);
          const wPos = 1 - smooth(0.0, 0.25, v);
          const wNorm = 1 - smooth(0.02, 0.24, v);
          blendNormals[j * (radial + 1) + i] = { n: hit.n, w: wNorm };
          const dTuck = -0.0016;
          const dBlend = d > dTuck ? lerp(d, dTuck, Math.pow(wPos, 1.35)) : d;
          return pFree.addScaledVector(hit.n, dBlend - d);
        }
        return pFree;
      };

      const vBlend0 = 0.84;
      const legGeo = sheet(radial, legSteps, (u, v, i, j) => {
        const pRaw = rawLegPt(u, v, i, j);
        if (v <= vBlend0) return pRaw;
        const s = (v - vBlend0) / (1 - vBlend0);
        const k = s * s * (3 - 2 * s);
        const pTarget = corRing[i].clone().addScaledVector(corTan[i], (1 - s) * 0.75);
        return pRaw.lerp(pTarget, k);
      }, { uv: (u, v) => [u, v] });

      ensureOutward(legGeo, row => pts[row], radial, Math.floor(legSteps * 0.5));
      seamSmooth(legGeo, radial);

      {
        const na = legGeo.attributes.normal;
        for (let k = 0; k < blendNormals.length; k++) {
          const bn = blendNormals[k];
          if (!bn || bn.w <= 0) continue;
          const vx = lerp(na.getX(k), bn.n.x, bn.w);
          const vy = lerp(na.getY(k), bn.n.y, bn.w);
          const vz = lerp(na.getZ(k), bn.n.z, bn.w);
          const l = Math.hypot(vx, vy, vz) || 1;
          na.setXYZ(k, vx / l, vy / l, vz / l);
        }
      }

      const hoofWall = sheet(radial, 8, (u, v) => hoofPoint(hoofX, ySole, hoofZ, u * TAU, v), { uv: (u, v) => [u, v] });
      ensureOutward(hoofWall, () => V(hoofX, ySole + 0.015, hoofZ), radial, 4);
      seamSmooth(hoofWall, radial);

      {
        const legN = legGeo.attributes.normal, hoofN = hoofWall.attributes.normal;
        const legRowOff = legSteps * (radial + 1), hoofRowOff = 8 * (radial + 1);
        for (let i = 0; i <= radial; i++) {
          const li = legRowOff + i, hi = hoofRowOff + i;
          const vx = legN.getX(li) + hoofN.getX(hi), vy = legN.getY(li) + hoofN.getY(hi), vz = legN.getZ(li) + hoofN.getZ(hi);
          const l = Math.hypot(vx, vy, vz) || 1;
          legN.setXYZ(li, vx / l, vy / l, vz / l);
          hoofN.setXYZ(hi, vx / l, vy / l, vz / l);
        }
      }

      const hoofSole = sheet(radial, 1, (u, v) => {
        const p = hoofPoint(hoofX, ySole, hoofZ, (1 - u) * TAU, 0);
        return V(lerp(p.x, hoofX, v), ySole, lerp(p.z, hoofZ, v));
      });
      if (hoofSole.attributes.normal.getY(0) > 0) flipWinding(hoofSole);

      return { legGeo, hoofGeos: [hoofWall, hoofSole] };
    };

    const coatParts = [bodyNeckGeo, headGeo];
    const hoofParts = [];
    const innerEarParts = [];

    for (const s of [-1, 1]) {
      const isRight = s < 0;
      const zHoofF = Z_TREAD_F + (isRight ?  0.016 : -0.016);
      const ySoleF = Y_TREAD_TOP(Z_TREAD_F);
      const kneeFwd = isRight ? 0.016 : -0.004;
      const kneeUp  = isRight ? 0.000 :  0.007;

      // ПЕРЕДНЯЯ НОГА: плавная монотонная дуга плечо → локоть → предплечье → колено (0 складки на плече!)
      const front = buildSeamlessLegAndHoof([
        // [t,     x,          y,              z,                   rxOut,  rxIn,   rf,     rb   ]
        [0.00, s * 0.044, 0.596,          0.148,               0.064,  0.030,  0.064,  0.056],
        [0.14, s * 0.058, 0.520,          0.174,               0.052,  0.034,  0.054,  0.052],
        [0.27, s * 0.066, 0.448,          0.198,               0.036,  0.032,  0.042,  0.050], // плавный беззаломный локоть!
        [0.41, s * 0.071, 0.382 + kneeUp, 0.248 + kneeFwd * .7, 0.027,  0.026,  0.033,  0.034],
        [0.54, s * 0.073, 0.326 + kneeUp, 0.306 + kneeFwd,     0.0215, 0.0215, 0.0255, 0.0265], // живой сгиб колена в галопе!
        [0.69, s * 0.073, 0.254,          0.354 + kneeFwd * .5, 0.0142, 0.0142, 0.0168, 0.0198],
        [0.81, s * 0.073, 0.198,          zHoofF - 0.040,      0.0162, 0.0162, 0.0168, 0.0210],
        [0.92, s * 0.073, 0.166,          zHoofF - 0.020,      0.0142, 0.0142, 0.0150, 0.0150],
        [1.00, s * 0.073, 0.150,          zHoofF - 0.013,      0.0150, 0.0150, 0.0160, 0.0160],
      ], s * 0.073, ySoleF, zHoofF, s, { radial: 20, legSteps: 44, torsoVRange: [0.46, 0.78] });
      coatParts.push(front.legGeo);
      hoofParts.push(...front.hoofGeos);

      // ЗАДНЯЯ НОГА: плавный окорок, перетекающий из крупа без «нависающего пузыря», выразительный скакательный сустав!
      const zHoofR = Z_TREAD_R + (isRight ? -0.014 : 0.014);
      const ySoleR = Y_TREAD_TOP(Z_TREAD_R);
      const hockShift = isRight ? -0.012 : 0.010;
      const rear = buildSeamlessLegAndHoof([
        // [t,     x,          y,      z,                     rxOut,  rxIn,   rf,     rb   ]
        [0.00, s * 0.046, 0.614, -0.198,                 0.068,  0.030,  0.072,  0.092], // сливается со всей задней дугой крупа!
        [0.16, s * 0.062, 0.518, -0.190,                 0.056,  0.036,  0.066,  0.076], // глубокое мощное бедро и окорок
        [0.31, s * 0.070, 0.434, -0.258 + hockShift * .4, 0.033,  0.031,  0.041,  0.046],
        [0.44, s * 0.073, 0.376, -0.332 + hockShift * .8, 0.0205, 0.0205, 0.024,  0.031],
        [0.54, s * 0.073, 0.340, -0.382 + hockShift,     0.0195, 0.0195, 0.0225, 0.036],
        [0.69, s * 0.073, 0.256, zHoofR - 0.002,         0.0142, 0.0142, 0.0165, 0.0198],
        [0.81, s * 0.073, 0.196, zHoofR - 0.016,         0.0162, 0.0162, 0.0168, 0.0210],
        [0.92, s * 0.073, 0.164, zHoofR - 0.012,         0.0142, 0.0142, 0.0150, 0.0150],
        [1.00, s * 0.073, 0.148, zHoofR - 0.013,         0.0150, 0.0150, 0.0160, 0.0160],
      ], s * 0.073, ySoleR, zHoofR, s, { radial: 20, legSteps: 44, torsoVRange: [0.03, 0.38] });
      coatParts.push(rear.legGeo);
      hoofParts.push(...rear.hoofGeos);

      // Изящные настороженные резные ушки-тюльпаны с мягкой тёплой внутренней раковиной
      const earBase = headAt(0.066, s * 0.72, -0.004);
      const earGeo = lathe(
        [
          [0.0088, 0.000], [0.0140, 0.010], [0.0165, 0.024], [0.0148, 0.042],
          [0.0098, 0.060], [0.0040, 0.074], [0.0005, 0.082],
        ],
        18,
        {
          shape: (a, t) => {
            const front = Math.min(a, TAU - a);
            const hollow = 0.66 * Math.exp(-(front * front) / 0.48) * smooth(0.05, 0.24, t) * smooth(1.0, 0.86, t);
            return 1 - hollow;
          },
        },
      );
      const ep = earGeo.attributes.position;
      for (let i = 0; i < ep.count; i++) {
        const yy = ep.getY(i), f = smooth(0.022, 0.082, yy);
        ep.setX(i, ep.getX(i) - s * 0.0068 * f * f);
        ep.setZ(i, ep.getZ(i) + 0.0055 * f * f);
      }
      earGeo.computeVertexNormals();
      const earRot = [0.16, s * 0.38, -s * 0.15];
      coatParts.push(put(earGeo, [earBase.x, earBase.y, earBase.z], earRot, [1.08, 1.00, 0.94]));

      const earIn = sheet(6, 10, (u, v) => {
        const uu = u * 2 - 1;
        const w = 0.0072 * Math.sin(Math.pow(v, 0.65) * PI) * (1 - 0.15 * v);
        const y = 0.014 + v * 0.054;
        const f = smooth(0.022, 0.082, y);
        const cx = -s * 0.0068 * f * f;
        const cz = 0.0055 * f * f + 0.0052 * (1 - 0.35 * v) + 0.0014 * uu * uu;
        return V(cx + uu * w, y, cz);
      }, { up: true });
      innerEarParts.push(put(earIn, [earBase.x, earBase.y, earBase.z], earRot, [1.08, 1.00, 0.94]));
    }

    // Тёплые добрые стеклянные глаза под мягкими миндалевидными веками, утопленные резные ноздри и улыбка губ!
    const eyeIris = [], eyePupil = [], eyeGlints = [], eyelids = [], nostrilInners = [], mouthLines = [];
    for (const s of [-1, 1]) {
      const eCenter = headAt(0.308, s * 1.12, -0.0060);
      const eNorm = headNormal(0.308, s * 1.12);
      eyeIris.push(ball(0.0122, [eCenter.x, eCenter.y, eCenter.z], 16));
      const pupP = eCenter.clone().addScaledVector(eNorm, 0.0042);
      eyePupil.push(ball(0.0080, [pupP.x, pupP.y, pupP.z], 14));
      // Один чистый живой блик антикварного стеклянного глаза на верхней кромке радужки
      const g1 = headAt(0.297, s * 1.06, 0.0046);
      eyeGlints.push(ball(0.0019, [g1.x, g1.y, g1.z], 8));

      // Мягкие плотно охватывающие веки (тепло прикрывают верх глаза — кроткий живой взгляд!)
      eyelids.push(
        tube([[0.356, 1.17], [0.336, 1.02], [0.306, 0.955], [0.274, 1.01], [0.258, 1.15]].map(([q, a]) => headAt(q, s * a, 0.0010)), t => 0.0040 * Math.sin(PI * (0.08 + 0.84 * t)), 7, { steps: 16 }),
        tube([[0.352, 1.19], [0.328, 1.29], [0.302, 1.31], [0.274, 1.24], [0.260, 1.16]].map(([q, a]) => headAt(q, s * a, 0.0004)), t => 0.0022 * Math.sin(PI * (0.08 + 0.84 * t)), 7, { steps: 14 }),
      );
      // Глубоко утопленная розовая полумесячная подкраска ноздри внутри вырезанной ямки (не торчит наружу!)
      const np = headAt(0.875, s * 1.00, -0.0044);
      nostrilInners.push(
        put(new THREE.SphereGeometry(0.0066, 10, 8), [np.x, np.y, np.z], [0.32, s * 0.50, -s * 0.24], [0.48, 0.92, 1.62]),
      );
      mouthLines.push(
        tube([0.75, 0.80, 0.85, 0.90, 0.955].map(q => headAt(q, s * (1.98 + (q - 0.88) * 0.46), 0.0003)), t => 0.0014 * (0.35 + 0.65 * t), 5, { steps: 12 }),
      );
    }
    kit.add('horseCoat', [...coatParts, ...eyelids], ivory);
    kit.add('horseHoof', hoofParts, C('#423b36'));
    kit.add('paint', innerEarParts, innerEarCol);
    kit.add('china', eyeIris, C('#462410'));
    kit.add('china', eyePupil, C('#090503'));
    kit.add('china', eyeGlints, C('#fffcf4'));
    kit.add('paint', nostrilInners, nostrilRose);
    kit.add('paint', mouthLines, C('#483430'));

    // =========================================================================
    // 4. НАТУРАЛЬНАЯ ГУСТАЯ ШЕЛКОВИСТАЯ ГРИВА, ПЫШНАЯ ЧЁЛКА И ЛЕТЯЩИЙ ХВОСТ
    // =========================================================================
    const colRoot = C('#c7b89c');
    const colMid  = C('#e6dcc6');
    const colTip  = C('#f6efe1');
    const mixCol = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const hairParts = [];

    // 4a. Сплошная шелковистая основа-вуаль гривы по правому (−X) боку шеи + мягкий гребень до +0.24 на левый бок:
    // полностью исключает «рыбий скелет», просветы сверху и «лысый позвоночник»! Строго заканчивается >= 32 мм ДО попоны!
    const MANE_V0 = 0.724, MANE_V1 = 0.982;
    {
      const vNu = 28, vNv = 48;
      const veilWave = new Float32Array((vNu + 1) * (vNv + 1));
      const maneVeil = sheet(vNu, vNv, (u, f, i, j) => {
        const vNeck = lerp(MANE_V0, MANE_V1, f);
        const lowerEnv = Math.pow(smooth(0.0, 0.30, f), 1.20);
        const upperEnv = 1 - 0.14 * smooth(0.90, 1.0, f);
        const envF = lowerEnv * upperEnv;

        const archEnv = Math.sin(Math.pow(clamp(f, 0, 1), 0.70) * PI * 0.86 + 0.14);
        const hemWave = 1 + 0.10 * Math.sin(f * 22.0 + 0.5) + 0.05 * Math.cos(f * 36.0);
        const maxSpanA = 1.24 * archEnv * lowerEnv * hemWave;

        const phi = u * TAU;
        const s = 0.5 * (1 - Math.cos(phi));
        const sideSin = Math.sin(phi);
        const isOut = sideSin >= 0;

        // Мягко переваливает через гребень на +0.22 рад на левый бок (органичный толстый расчёсанный гребень!)
        const rootA = (0.24 + 0.03 * Math.sin(f * 14.0)) * smooth(0.0, 0.22, f);
        const a = lerp(rootA, -maxSpanA, Math.pow(s, 0.90));
        const sweepV = 0.054 * Math.pow(s, 1.12) * f * smooth(0.0, 0.42, f);
        const vHere = Math.min(0.984, vNeck - sweepV);

        const strandCoord = f - 0.24 * s;
        const wave = 0.65 * Math.sin(strandCoord * 26.0) + 0.35 * Math.sin(strandCoord * 48.0 + s * 1.4);
        veilWave[j * (vNu + 1) + i] = wave;

        const crestH = (0.0175 + 0.0035 * Math.sin(f * PI)) * envF;
        const thickEnv = s < 0.28
          ? Math.sin((s / 0.28) * PI * 0.5)
          : Math.pow(Math.max(0.02, 1 - (s - 0.28) / 0.72), 0.80);
        const halfTh = (crestH * 0.50 * thickEnv + 0.0008) * smooth(0.0, 0.14, f);
        const flute = isOut ? 0.0032 * wave * smooth(0.04, 0.20, s) * smooth(1.0, 0.76, s) * envF * Math.pow(Math.max(0, sideSin), 0.65) : 0;
        const baseOff = lerp(-0.0014, 0.0002, smooth(0.0, 0.22, s) * smooth(1.0, 0.78, s)) - 0.0008 * smooth(0.84, 1.0, s);
        return bodyNeckAt(vHere, a, baseOff + halfTh + sideSin * halfTh + flute);
      }, { uv: (u, v) => [v * 3.8, 0.5 * (1 - Math.cos(u * TAU))] });
      const midIdx = Math.floor(vNv * 0.5) * (vNu + 1) + Math.floor(vNu * 0.20);
      if (maneVeil.attributes.normal.getY(midIdx) < 0) flipWinding(maneVeil);
      seamSmooth(maneVeil, vNu);
      paintVertexColors(maneVeil, (_u, vH, _px, _py, _pz, idx) => {
        const w = veilWave[idx] * 0.5 + 0.5;
        const base = mixCol(colRoot, colMid, smooth(0.05, 0.80, vH) * 0.8 + 0.12);
        return mixCol(base, colTip, w * 0.35);
      });
      hairParts.push(maneVeil);
    }

    // 4b. 13 широких, пышных, плотно перекрывающихся S-локонов поверх вуали по правому (−X) боку:
    // выходят касательно прямо из скруглённого гребня (без разрывов и «шипов» сверху!) и мягко ложатся каскадом с живыми кончиками!
    const maneLocks = [
      // [vStart, spanA, sweepV, lift,   width,  thick,  tone,   curl ]
      [0.974, 0.94, 0.036, 0.015, 0.034, 0.0100,  0.02, 0.008],
      [0.954, 1.14, 0.046, 0.018, 0.038, 0.0108, -0.02, 0.011],
      [0.932, 1.28, 0.054, 0.020, 0.040, 0.0112,  0.03, 0.013],
      [0.910, 1.36, 0.058, 0.021, 0.042, 0.0115, -0.01, 0.014],
      [0.888, 1.42, 0.062, 0.022, 0.043, 0.0118,  0.04, 0.016],
      [0.866, 1.44, 0.064, 0.022, 0.044, 0.0118, -0.02, 0.016],
      [0.844, 1.40, 0.062, 0.021, 0.043, 0.0115,  0.03, 0.015],
      [0.822, 1.32, 0.058, 0.020, 0.041, 0.0112, -0.01, 0.014],
      [0.800, 1.22, 0.052, 0.018, 0.039, 0.0106,  0.02, 0.012],
      [0.780, 1.06, 0.044, 0.016, 0.036, 0.0098, -0.02, 0.010],
      [0.760, 0.86, 0.036, 0.013, 0.031, 0.0088,  0.03, 0.008],
      [0.742, 0.62, 0.028, 0.010, 0.025, 0.0076, -0.01, 0.006],
      [0.726, 0.36, 0.020, 0.007, 0.019, 0.0064,  0.01, 0.004],
    ];
    for (let i = 0; i < maneLocks.length; i++) {
      const [vs, sa, sw, lf, wd, th, tn, cr] = maneLocks[i];
      const ctrl = [], norms = [];
      const N = 8;
      const isTailLock = i >= maneLocks.length - 3;
      const rootAStart = isTailLock ? lerp(0.14, 0.03, (i - (maneLocks.length - 4)) / 3) : 0.16;
      for (let k = 0; k <= N; k++) {
        const t = k / N;
        const vHere = Math.max(0.696, Math.min(0.986, vs - sw * Math.pow(t, 1.15)));
        const aWave = 0.055 * Math.sin(t * PI * 2.0 + i * 1.15) * smooth(0.20, 0.90, t);
        const aHere = lerp(rootAStart, -sa, Math.pow(t, 0.90)) + aWave;
        const liftProfile = Math.sin(Math.pow(t, 0.70) * PI * 0.88);
        const off = lerp(0.003, lf, liftProfile) + cr * 0.35 * smooth(0.65, 1.0, t);
        const p = bodyNeckAt(vHere, aHere, off);
        p.z -= cr * smooth(0.58, 1.0, t) * t;
        p.y -= 0.006 * Math.pow(t, 1.6) * smooth(0.35, 1.0, t);
        ctrl.push(p);
        norms.push(bodyNeckNormal(vHere, aHere));
      }
      hairParts.push(buildHairLock(ctrl, norms, {
        width: wd, thick: th, steps: 18, radial: 10, fluteAmp: 0.18,
        twist: -0.18, colRoot, colMid, colTip, toneShift: tn, rootWidthFrac: isTailLock ? 0.56 : 0.86,
      }));
    }

    // 4c. Пышная мягкая шёлковая чёлка (плавно вливается в верхний гребень между ушками — 0 ступеньки сверху!)
    const forelockSpecs = [
      { aOff:  0.00, sweepA: -0.22, qEnd: 0.42, lift: 0.017, width: 0.044, thick: 0.0125, tone:  0.02 },
      { aOff: -0.13, sweepA: -0.34, qEnd: 0.37, lift: 0.013, width: 0.030, thick: 0.0095, tone: -0.02 },
      { aOff:  0.11, sweepA: -0.02, qEnd: 0.34, lift: 0.013, width: 0.028, thick: 0.0090, tone:  0.01 },
    ];
    for (const fl of forelockSpecs) {
      const ctrl = [], norms = [];
      const N = 8;
      for (let k = 0; k <= N; k++) {
        const t = k / N;
        if (t < 0.30) {
          const f0 = t / 0.30;
          const vN = lerp(0.935, 0.980, f0);
          const a = fl.aOff * 0.55;
          ctrl.push(bodyNeckAt(vN, a, lerp(0.001, 0.013, f0)));
          norms.push(bodyNeckNormal(vN, a));
        } else {
          const f1 = (t - 0.30) / 0.70;
          const q = lerp(0.02, fl.qEnd, f1);
          const a = lerp(fl.aOff, fl.sweepA, Math.pow(f1, 1.12));
          const overBrow = 0.0085 * bump(q - 0.185, 0.062);
          const arch = fl.lift * Math.sin(f1 * PI * 0.82) + overBrow + 0.003;
          ctrl.push(headAt(q, a, arch));
          norms.push(headNormal(q, a));
        }
      }
      hairParts.push(buildHairLock(ctrl, norms, {
        width: fl.width, thick: fl.thick, steps: 16, radial: 10, fluteAmp: 0.16,
        twist: -0.14, colRoot, colMid, colTip, toneShift: fl.tone, rootWidthFrac: 0.32,
      }));
    }

    // 4d. ВЫСОКИЙ ПОРОДИСТЫЙ ЛЕТЯЩИЙ ХВОСТ: плавный бесшовный выход репицы из крупа + 12 плотных шелковистых прядей!
    const TAIL_AXIS = [
      // [t,     x,     y,      z,      rx,    ry  ]
      [0.00, 0.000, 0.630, -0.220, 0.042, 0.043], // глубокий широкий корень внутри крупа (0 тёмного кольца на стыке!)
      [0.14, 0.000, 0.656, -0.296, 0.029, 0.030], // высокий грациозный выход репицы «орловца»
      [0.28, 0.000, 0.654, -0.358, 0.035, 0.036], // гордая высокая дуга хвоста в галопе!
      [0.46, 0.000, 0.592, -0.414, 0.042, 0.042], // пышное густое струящееся раскрытие
      [0.68, 0.000, 0.472, -0.448, 0.040, 0.041], // богатый шелковистый каскад
      [0.86, 0.000, 0.356, -0.454, 0.025, 0.026], // мягкое сужение
      [1.00, 0.000, 0.260, -0.442, 0.005, 0.005], // шёлковый кончик
    ];
    const tailCrv = new THREE.CatmullRomCurve3(TAIL_AXIS.map(q => V(q[1], q[2], q[3])), false, 'centripetal');
    const tailSteps = 40, tailRad = 24;
    const tailPts = tailCrv.getPoints(tailSteps);
    const tailT = tailPts.map((p, i) => tailPts[Math.min(tailSteps, i + 1)].clone().sub(tailPts[Math.max(0, i - 1)]).normalize());
    const tailUp = [], tailSide = [];
    {
      let N = V(0, 1, 0).addScaledVector(tailT[0], -tailT[0].y).normalize();
      for (let i = 0; i <= tailSteps; i++) {
        if (i > 0) N = N.clone().addScaledVector(tailT[i], -N.dot(tailT[i])).normalize();
        tailUp.push(N.clone());
        tailSide.push(tailT[i].clone().cross(N).normalize());
      }
    }
    const tailProf = TAIL_AXIS.map(q => [q[0], q[4], q[5]]);

    const tailCore = sheet(tailRad, tailSteps, (u, v, _i, j) => {
      const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const [rx0, ry0] = curve(tailProf, v);
      const fl = 1 + 0.11 * Math.sin(a * 7 + v * 2.5) * smooth(0.16, 0.42, v);
      const sway = 0.006 * Math.sin(v * PI * 1.4) * smooth(0.25, 0.85, v);
      return tailPts[j].clone()
        .addScaledVector(tailSide[j], sa * rx0 * 0.96 * fl + sway)
        .addScaledVector(tailUp[j], ca * ry0 * 0.96 * fl);
    }, { uv: (u, v) => [u * 2.4, v] });
    ensureOutward(tailCore, row => tailPts[row], tailRad, Math.floor(tailSteps * 0.45));
    seamSmooth(tailCore, tailRad);
    paintVertexColors(tailCore, (_u, vH) => mixCol(colMid, colTip, smooth(0.15, 0.90, vH) * 0.55));
    hairParts.push(tailCore);

    // 12 широких плотно облегающих S-локонов (выходят глубоко изнутри репицы t0=0.06..0.16 — ноль зарубок на выходе из крупа!)
    const tailLockSpecs = [
      [ 0.00, 0.06, 1.00, 0.88, 0.011,  0.005, 0.042, 0.0135,  0.03],
      [ 0.50, 0.07, 0.96, 0.90, 0.012,  0.010, 0.039, 0.0125,  0.01],
      [-0.50, 0.07, 0.95, 0.90, 0.012, -0.010, 0.039, 0.0125,  0.02],
      [ 1.04, 0.09, 0.92, 0.91, 0.013,  0.013, 0.037, 0.0120, -0.02],
      [-1.04, 0.09, 0.91, 0.91, 0.013, -0.013, 0.037, 0.0120, -0.01],
      [ 1.64, 0.11, 0.87, 0.90, 0.011,  0.011, 0.035, 0.0115, -0.03],
      [-1.64, 0.11, 0.86, 0.90, 0.011, -0.011, 0.035, 0.0115, -0.02],
      [ 2.35, 0.15, 0.89, 0.88, 0.009,  0.008, 0.034, 0.0110, -0.04],
      [-2.35, 0.15, 0.88, 0.88, 0.009, -0.008, 0.034, 0.0110, -0.03],
      [ 3.14, 0.16, 0.93, 0.86, 0.008,  0.003, 0.034, 0.0110, -0.04],
      [ 0.72, 0.24, 0.82, 0.94, 0.016,  0.015, 0.028, 0.0095,  0.04],
      [-0.76, 0.26, 0.80, 0.94, 0.016, -0.015, 0.028, 0.0095,  0.04],
    ];
    for (let li = 0; li < tailLockSpecs.length; li++) {
      const [ang, t0, t1, rMul, flareOut, swayMul, wd, th, tone] = tailLockSpecs[li];
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const ctrl = [], norms = [];
      const N = 10;
      for (let k = 0; k <= N; k++) {
        const f = k / N;
        const vt = lerp(t0, t1, f);
        const ti = clamp(Math.round(vt * tailSteps), 0, tailSteps);
        const [rx0, ry0] = curve(tailProf, vt);
        const radScale = lerp(0.58, rMul, smooth(0.0, 0.34, f));
        const swell = flareOut * Math.sin(Math.pow(f, 0.90) * PI * 0.90) + 0.008 * smooth(0.62, 1.0, f);
        const waveS = swayMul * Math.sin(f * PI * 1.8 + li * 0.9) * smooth(0.18, 0.92, f);
        const outDir = tailSide[ti].clone().multiplyScalar(sa).addScaledVector(tailUp[ti], ca).normalize();
        const p = tailPts[ti].clone()
          .addScaledVector(tailSide[ti], sa * rx0 * radScale + waveS)
          .addScaledVector(tailUp[ti], ca * ry0 * radScale)
          .addScaledVector(outDir, swell);
        p.z -= 0.016 * Math.pow(f, 2.0) * (0.4 + 0.6 * Math.max(0, ca));
        p.y -= 0.020 * Math.pow(f, 1.8);
        ctrl.push(p);
        norms.push(outDir);
      }
      hairParts.push(buildHairLock(ctrl, norms, {
        width: wd, thick: th, steps: 18, radial: 10, fluteAmp: 0.18,
        twist: Math.sin(ang) * 0.20, colRoot, colMid, colTip, toneShift: tone, uvVRange: [t0, t1], rootWidthFrac: 0.45,
      }));
    }

    kit.add('horseHair', hairParts);

    // =========================================================================
    // 5. СТРОГАЯ РАДИАЛЬНАЯ СЛОИСТОСТЬ ПОПОНЫ, ГАЛУНА, ПОДПРУГИ, СЕДЛА И СТРЕМЯН
    // =========================================================================
    const BLANKET_V_CTR = 0.425, BLANKET_V_HALF = 0.178;
    const BLANKET_A_HALF = 1.94;

    const roundedRectMap = (u, w) => {
      const au = Math.abs(u), aw = Math.abs(w), cR = 0.28;
      const du = Math.max(0, au - (1 - cR)), dw = Math.max(0, aw - (1 - cR));
      const cut = Math.max(0, Math.hypot(du, dw) - cR);
      const shrink = 1 - Math.min(0.20, cut * 0.72);
      return [u * shrink, w * shrink];
    };

    const blanketPt = (u, w, extraOff = 0) => {
      const [uu, ww] = roundedRectMap(u, w);
      const vBody = BLANKET_V_CTR + ww * BLANKET_V_HALF;
      const a = uu * BLANKET_A_HALF;
      const p0 = bodyNeckAt(vBody, a);
      const n0 = bodyNeckNormal(vBody, a);
      const hang = smooth(0.56, 1.0, Math.abs(uu));
      const fold = (0.0028 * Math.sin(ww * 10.5 + Math.sign(uu) * 1.2) + 0.0015 * Math.cos(ww * 17.0)) * hang;
      p0.addScaledVector(n0, 0.0045 + extraOff);
      p0.x += Math.sign(uu) * (0.0080 * hang * hang + fold);
      p0.y -= 0.0052 * hang * hang;
      return p0;
    };

    const blanketNormal = (u, w) => {
      const e = 0.015;
      const du = blanketPt(clamp(u + e, -1, 1), w, 0.0045).sub(blanketPt(clamp(u - e, -1, 1), w, 0.0045));
      const dw = blanketPt(u, clamp(w + e, -1, 1), 0.0045).sub(blanketPt(u, clamp(w - e, -1, 1), 0.0045));
      const n = du.cross(dw).normalize();
      const vBody = BLANKET_V_CTR + w * BLANKET_V_HALF;
      if (n.dot(bodyNeckNormal(vBody, u * BLANKET_A_HALF)) < 0) n.negate();
      return n;
    };

    const blkNu = 30, blkNv = 22;
    const blkOut = sheet(blkNu, blkNv, (u, v) => blanketPt(u * 2 - 1, v * 2 - 1, 0.0045), { uv: (u, v) => [u * 2.2, v * 1.8], up: true });
    const blkIn  = flipWinding(sheet(blkNu, blkNv, (u, v) => blanketPt(u * 2 - 1, v * 2 - 1, 0.0000), { uv: (u, v) => [u * 2.2, v * 1.8], up: true }));
    const blkEdges = [];
    for (const edge of [
      t => [lerp(-1, 1, t), -1], t => [1, lerp(-1, 1, t)], t => [lerp(1, -1, t), 1], t => [-1, lerp(1, -1, t)],
    ]) {
      blkEdges.push(sheet(22, 1, (u, v) => { const [eu, ev] = edge(u); return blanketPt(eu, ev, v * 0.0045); }));
    }
    kit.add('saddleVelvet', [blkOut, blkIn, ...blkEdges], velvetCol);

    const borderLoop = (inset, rTube, extraOff) => {
      const pts = [], N = 84;
      const perim = t => {
        const seg = t * 4;
        if (seg < 1) return [lerp(-inset, inset, seg), -inset];
        if (seg < 2) return [inset, lerp(-inset, inset, seg - 1)];
        if (seg < 3) return [lerp(inset, -inset, seg - 2), inset];
        return [-inset, lerp(inset, -inset, seg - 3)];
      };
      for (let i = 0; i < N; i++) {
        const [eu, ev] = perim(i / N);
        pts.push(blanketPt(eu, ev, extraOff));
      }
      return closedTube(pts, rTube, 6, { uvScale: [1, 12] });
    };
    const tassels = [];
    for (const su of [-1, 1]) for (const sw of [-1, 1]) {
      const tp = blanketPt(su * 0.96, sw * 0.96, 0.0072);
      tassels.push(put(lathe([
        [0.0020,  0.000], [0.0052, -0.005], [0.0030, -0.010],
        [0.0068, -0.024], [0.0040, -0.027], [0.0000, -0.027],
      ], 10), [tp.x, tp.y, tp.z], [0, 0, su * 0.06]));
    }
    kit.add('saddleTrim', [
      borderLoop(0.965, 0.0032, 0.0068),
      borderLoop(0.892, 0.0016, 0.0062),
      ...tassels,
    ], goldTrim);

    // Плоская кожаная подпруга + открытые латунные пряжки
    const GIRTH_W = 0.24;
    const GIRTH_V = BLANKET_V_CTR + GIRTH_W * BLANKET_V_HALF;
    const girthSamples = [], girthN = 52;
    for (let i = 0; i < girthN; i++) {
      const a = (i / girthN) * TAU - PI;
      const absA = Math.abs(a);
      const uApprox = clamp(a / BLANKET_A_HALF, -1, 1);
      const onBlanket = 1 - smooth(BLANKET_A_HALF - 0.02, BLANKET_A_HALF + 0.22, absA);
      const pBody = bodyNeckAt(GIRTH_V, a);
      const nBody = bodyNeckNormal(GIRTH_V, a);
      const pBelly = pBody.clone().addScaledVector(nBody, 0.0062);
      const pOver = blanketPt(uApprox, GIRTH_W, 0.0126);
      const p = pBelly.lerp(pOver, onBlanket);
      const n = nBody.clone().lerp(blanketNormal(uApprox, GIRTH_W), onBlanket).normalize();
      girthSamples.push({ p, n });
    }
    const girthStrap = flatStrap(girthSamples, 0.018, 0.0036, { closed: true, uvScale: [1, 8] });

    const buckleMetals = [];
    const BUCKLE_U = 0.745;
    for (const s of [-1, 1]) {
      const bp = blanketPt(s * BUCKLE_U, GIRTH_W, 0.0138);
      const bn = blanketNormal(s * BUCKLE_U, GIRTH_W);
      const tU = blanketPt(s * (BUCKLE_U + 0.03), GIRTH_W, 0.0138).sub(blanketPt(s * (BUCKLE_U - 0.03), GIRTH_W, 0.0138)).normalize();
      const mBuck = rightBasisMatrix(V(0, 0, 1), tU, bn, bp);
      const bw = 0.023, bh = 0.018, rBar = 0.0019;
      const parts = [
        bar(bw, rBar * 2, rBar * 2, [0,  bh * 0.5, 0], [0, 0, 0], 0.0005),
        bar(bw, rBar * 2, rBar * 2, [0, -bh * 0.5, 0], [0, 0, 0], 0.0005),
        bar(rBar * 2, bh, rBar * 2, [ bw * 0.5, 0, 0], [0, 0, 0], 0.0005),
        bar(rBar * 2, bh, rBar * 2, [-bw * 0.5, 0, 0], [0, 0, 0], 0.0005),
        bar(rBar * 1.4, bh * 0.85, rBar * 1.6, [0, 0, 0.0010], [0, 0, 0], 0.0004),
      ];
      for (const g of parts) { g.applyMatrix4(mBuck); buckleMetals.push(g); }
    }

    // Цельное объёмное стёганое седло
    const saddleBoundaryUW = ang => {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const absC = Math.abs(ca), absS = Math.abs(sa), n = 2.55;
      const rSq = 1 / Math.pow(Math.pow(absC, n) + Math.pow(absS, n), 1 / n);
      const uEdge = ca * rSq * 0.60;
      const kneeForward = 0.065 * Math.pow(absC, 2.2) * (0.4 + 0.6 * Math.max(0, sa));
      const wScale = sa >= 0 ? 0.63 : 0.65;
      const wEdge = sa * rSq * wScale + kneeForward;
      return [uEdge, wEdge];
    };

    const saddlePt = (ang, rad, top = true) => {
      const [uEdge, wEdge] = saddleBoundaryUW(ang);
      const u = uEdge * rad, w = wEdge * rad;
      const p = blanketPt(u, w, top ? 0.0210 : 0.0165);
      const n = blanketNormal(u, w);
      const seatBand = smooth(0.46, 0.14, Math.abs(u));
      const wNorm = clamp(w / 0.64, -1, 1);
      const cantle = 0.029 * Math.pow(Math.max(0, -wNorm), 2.15) * seatBand * smooth(0.25, 0.92, rad);
      const pommel = 0.022 * Math.pow(Math.max(0,  wNorm), 2.15) * seatBand * smooth(0.25, 0.92, rad);
      if (top) {
        const seatPad = 0.0085 * (1 - rad * rad * 0.65) * seatBand;
        const kneeRoll = 0.0055 * bump(Math.abs(u) - 0.38, 0.14) * bump(w - 0.24, 0.18) * smooth(1.0, 0.78, rad);
        const rimRoll = 0.0028 * Math.sin(rad * PI);
        p.addScaledVector(n, seatPad + kneeRoll + rimRoll);
        p.y += cantle + pommel;
      } else {
        const archFollow = smooth(0.55, 1.0, rad);
        p.y += (cantle + pommel) * (0.62 + 0.38 * archFollow);
      }
      return p;
    };

    const sadNang = 48, sadNrad = 12;
    const saddleTop = sheet(sadNang, sadNrad, (u, v) => saddlePt(u * TAU, v, true), {
      uv: (u, v) => { const ang = u * TAU; return [0.5 + 0.5 * v * Math.cos(ang), 0.5 + 0.5 * v * Math.sin(ang)]; },
      up: true,
    });
    seamSmooth(saddleTop, sadNang);
    const saddleBot = flipWinding(sheet(sadNang, 8, (u, v) => saddlePt(u * TAU, v, false), { up: true }));
    seamSmooth(saddleBot, sadNang);

    const weltPts = [];
    for (let i = 0; i < sadNang; i++) {
      const ang = (i / sadNang) * TAU;
      weltPts.push(saddlePt(ang, 1.0, true).lerp(saddlePt(ang, 1.0, false), 0.42));
    }
    const saddleWeltGeo = closedTube(weltPts, 0.0046, 7, { uvScale: [1, 10] });

    const skirtGeos = [], stirrupStraps = [], stirrupMetals = [];
    for (const s of [-1, 1]) {
      const angSk = s > 0 ? 0.06 : PI - 0.06;
      const radSk = 0.54;
      const [uSk, wSk] = saddleBoundaryUW(angSk);
      const snSk = blanketNormal(uSk * radSk, wSk * radSk);
      const pSkSurf = saddlePt(angSk, radSk, true);
      const pSk = pSkSurf.clone().addScaledVector(snSk, 0.0038);
      const tDown = saddlePt(angSk, radSk + 0.08, true).sub(saddlePt(angSk, radSk - 0.08, true)).normalize();
      const mSk = rightBasisMatrix(V(0, 0, 1), tDown, snSk, pSk);
      const sk = bar(0.030, 0.022, 0.0055, [0, 0, 0], [0, 0, 0], 0.0020);
      sk.applyMatrix4(mSk);
      skirtGeos.push(sk);

      const p0 = pSkSurf.clone().addScaledVector(snSk, 0.0018);
      const pMidFlap = saddlePt(angSk, 0.80, true).addScaledVector(blanketNormal(uSk * 0.80, wSk * 0.80), 0.0028);
      const pWelt = saddlePt(angSk, 1.00, true).addScaledVector(blanketNormal(uSk, wSk), 0.0048);
      const pBlkMid = blanketPt(s * 0.78, wSk, 0.0185);
      const pBlkEdge = blanketPt(s * 0.97, wSk, 0.0155);
      const xHang = pBlkEdge.x + s * 0.0045, zHang = pBlkEdge.z;
      const pFoot = V(xHang, 0.416, zHang);

      const strapCrv = new THREE.CatmullRomCurve3([p0, pMidFlap, pWelt, pBlkMid, pBlkEdge, pFoot], false, 'centripetal').getPoints(20);
      stirrupStraps.push(flatStrap(strapCrv.map(pt => ({ p: pt, n: V(s, 0.14, 0).normalize() })), 0.0095, 0.0028, { uvScale: [1, 8] }));

      const syTop = 0.416, syFoot = 0.386;
      stirrupMetals.push(
        bar(0.006, 0.007, 0.014, [xHang, syTop, zHang], [0, 0, 0], 0.0015),
        put(new THREE.TorusGeometry(0.021, 0.0027, 7, 20, PI), [xHang, syFoot + 0.007, zHang], [0, PI * 0.5, 0]),
        bar(0.005, 0.008, 0.005, [xHang, syFoot + 0.004, zHang + 0.021], [0, 0, 0], 0.001),
        bar(0.005, 0.008, 0.005, [xHang, syFoot + 0.004, zHang - 0.021], [0, 0, 0], 0.001),
        bar(0.011, 0.0042, 0.044, [xHang, syFoot, zHang], [0, 0, 0], 0.0015),
      );
    }

    kit.add('saddleLeather', [saddleTop, saddleBot], leatherCol);
    kit.add('saddleLeather', [saddleWeltGeo, ...skirtGeos], leatherDark);

    const saddleStuds = [];
    for (let i = -5; i <= 5; i++) {
      const ang = -PI * 0.5 + (i / 5) * 0.72;
      const p = saddlePt(ang, 0.86, true);
      const [uE, wE] = saddleBoundaryUW(ang);
      p.addScaledVector(blanketNormal(uE * 0.86, wE * 0.86), 0.0008);
      saddleStuds.push(ball(0.0033, [p.x, p.y, p.z], 8));
    }

    // 5b. Высокий усадебный кожаный нагрудник (breastcollar) с латунной розеткой-медальоном на груди:
    // идёт ВЫСОКО по груди и верхней лопатке прямо к передней луке седла (СТРОГО выше плечевых суставов — 0 клиппинга с ногами!)
    const breastStraps = [], breastMetals = [];
    {
      const chestBossV = 0.752;
      const bossP = bodyNeckAt(chestBossV, PI, 0.0050);
      const bossN = bodyNeckNormal(chestBossV, PI);
      const bossQ = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), bossN);
      const bossGeo = lathe([
        [0, 0], [0.0145, 0], [0.0140, 0.0022], [0.0110, 0.0040],
        [0.0076, 0.0046], [0.0040, 0.0068], [0, 0.0078],
      ], 18);
      bossGeo.applyMatrix4(new THREE.Matrix4().compose(bossP, bossQ, V(1, 1, 1)));
      breastMetals.push(bossGeo);

      for (const s of [-1, 1]) {
        const samp = [];
        const stepsB = 18;
        for (let k = 0; k <= stepsB; k++) {
          const f = k / stepsB;
          // Дуга строго ВЫШЕ плечевого наплыва: от центра груди (v=0.752, a=PI) вверх-назад к передней кромке попоны (v=0.592, a=0.72)!
          const vB = lerp(chestBossV, 0.592, Math.pow(f, 0.88));
          const aB = s * lerp(PI, 0.72, Math.pow(f, 0.72));
          const off = lerp(0.0042, 0.0115, smooth(0.68, 1.0, f));
          samp.push({ p: bodyNeckAt(vB, aB, off), n: bodyNeckNormal(vB, aB) });
        }
        breastStraps.push(flatStrap(samp, 0.0095, 0.0026, { closed: false, uvScale: [1, 10] }));
      }
    }

    // =========================================================================
    // 6. ИЗЯЩНАЯ ПЛОСКАЯ УЗДЕЧКА, ЛАТУННЫЕ РОЗЕТКИ, ТРЕНЗЕЛЬ И ПОВОДЬЯ
    // =========================================================================
    const bridleStraps = [];
    const bridleOff = 0.0024;

    // Капсюль (noseband)
    {
      const samp = [];
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * TAU - PI;
        const q = 0.69 + 0.016 * Math.cos(a);
        samp.push({ p: headAt(q, a, bridleOff), n: headNormal(q, a) });
      }
      bridleStraps.push(flatStrap(samp, 0.0076, 0.0024, { closed: true, uvScale: [1, 10] }));
    }
    // Затылочный ремень (crownpiece)
    {
      const samp = [];
      for (let i = 0; i <= 18; i++) {
        const a = lerp(-1.36, 1.36, i / 18);
        const q = 0.112 + 0.046 * smooth(0.50, 1.36, Math.abs(a));
        samp.push({ p: headAt(q, a, bridleOff + 0.0010), n: headNormal(q, a) });
      }
      bridleStraps.push(flatStrap(samp, 0.0076, 0.0024, { closed: false, uvScale: [1, 10] }));
    }
    // Подбородный ремень (throatlatch): мягко и непрерывно огибает ганаш снаружи и проходит свободно под горлом!
    {
      const neckThroat = bodyNeckAt(0.915, PI, 0.010);
      const jowlBot = headAt(0.25, PI, 0.014);
      const botY = Math.min(jowlBot.y, neckThroat.y) - 0.012;
      const botZ = Math.max(jowlBot.z, neckThroat.z) + 0.014;
      const sideHi = s => {
        const p = headAt(0.195, s * 1.72, 0.008);
        return V(p.x + s * 0.004, p.y, p.z);
      };
      const sideLo = s => {
        const p = headAt(0.265, s * 2.15, 0.014);
        return V(p.x + s * 0.010, Math.min(p.y, botY + 0.022), Math.max(p.z, botZ - 0.004));
      };
      const tlCtrl = [
        headAt(0.160, -1.36, bridleOff + 0.0014),
        sideHi(-1),
        sideLo(-1),
        V(-0.028, botY + 0.004, botZ + 0.004),
        V( 0.000, botY,         botZ + 0.008),
        V( 0.028, botY + 0.004, botZ + 0.004),
        sideLo(1),
        sideHi(1),
        headAt(0.160,  1.36, bridleOff + 0.0014),
      ];
      const tlPts = new THREE.CatmullRomCurve3(tlCtrl, false, 'centripetal').getPoints(30);
      const tlSamp = tlPts.map((pt, i) => {
        const f = i / 30;
        const side = f < 0.5 ? -1 : 1;
        const mid = Math.sin(f * PI);
        const n = V(side * (1 - 0.88 * mid), -0.78 * mid, 0.55 * mid + 0.12).normalize();
        return { p: pt, n };
      });
      bridleStraps.push(flatStrap(tlSamp, 0.0064, 0.0022, { closed: false, uvScale: [1, 10] }));
    }
    // Налобник (browband)
    {
      const samp = [];
      for (let i = 0; i <= 14; i++) {
        const a = lerp(-1.35, 1.35, i / 14);
        const q = 0.160 + 0.034 * Math.cos(a * 0.92);
        samp.push({ p: headAt(q, a, bridleOff + 0.0012), n: headNormal(q, a) });
      }
      bridleStraps.push(flatStrap(samp, 0.0076, 0.0024, { closed: false, uvScale: [1, 10] }));
    }
    // Нащёчные ремни
    for (const s of [-1, 1]) {
      const kPts = [[0.155, 1.37], [0.29, 1.48], [0.47, 1.50], [0.67, 1.56], [0.81, 1.78]];
      const resampled = new THREE.CatmullRomCurve3(kPts.map(([q, a]) => headAt(q, s * a, bridleOff + 0.0006)), false, 'centripetal').getPoints(18);
      const samp = resampled.map((pt, idx) => {
        const f = idx / 18;
        return { p: pt, n: headNormal(lerp(0.155, 0.81, f), s * lerp(1.37, 1.78, f)) };
      });
      bridleStraps.push(flatStrap(samp, 0.0072, 0.0024, { closed: false, uvScale: [1, 10] }));
    }

    // Поводья: мягкая дуга чисто ПОВЕРХ пышной гривы (−X) и ровно на холке!
    {
      const reinCtrl = [
        headAt(0.81, -1.78, 0.005),
        bodyNeckAt(0.88, -1.52, 0.044),
        bodyNeckAt(0.80, -1.16, 0.050),
        bodyNeckAt(0.72, -0.72, 0.038),
        bodyNeckAt(0.674, -0.36, 0.012),
        bodyNeckAt(0.662,  0.00, 0.0045),
        bodyNeckAt(0.674,  0.46, 0.010),
        bodyNeckAt(0.79,  1.15, 0.014),
        bodyNeckAt(0.88,  1.45, 0.014),
        headAt(0.81,  1.78, 0.005),
      ];
      const rCrv = new THREE.CatmullRomCurve3(reinCtrl, false, 'centripetal').getPoints(48);
      const rSamp = rCrv.map((pt, i) => {
        const f = i / 48;
        const nx = f < 0.44 ? -0.92 : f > 0.56 ? 0.92 : 0;
        const ny = 0.42 + 0.58 * Math.exp(-Math.pow((f - 0.5) / 0.12, 2));
        return { p: pt, n: V(nx, ny, 0.15).normalize() };
      });
      bridleStraps.push(flatStrap(rSamp, 0.0072, 0.0024, { closed: false, uvScale: [1, 14] }));
    }

    kit.add('hide', [girthStrap, ...stirrupStraps, ...breastStraps, ...bridleStraps], tackCol);

    const bridleMetals = [];
    for (const s of [-1, 1]) {
      const bitP = headAt(0.81, s * 1.78, 0.0045);
      const browP = headAt(0.162, s * 1.36, 0.0046);
      const browN = headNormal(0.162, s * 1.36);
      const rosQ = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), browN);
      const rosGeo = lathe([[0, 0], [0.0085, 0], [0.0080, 0.0018], [0.0055, 0.0038], [0, 0.0048]], 14);
      rosGeo.applyMatrix4(new THREE.Matrix4().compose(browP, rosQ, V(1, 1, 1)));
      bridleMetals.push(
        put(new THREE.TorusGeometry(0.0120, 0.0023, 7, 20), [bitP.x, bitP.y - 0.003, bitP.z], [0, PI * 0.5, 0]),
        rosGeo,
      );
    }
    kit.add('metal', [...saddleStuds, ...buckleMetals, ...stirrupMetals, ...breastMetals, ...bridleMetals], BRASS);

    // =========================================================================
    // 7. ФИГУРНЫЕ КАРЕТНЫЕ ПОЛОЗЬЯ С ВОЛЮТАМИ И ЗОЛОТОЙ ЦИРОВКОЙ
    // =========================================================================
    const rail = [], railStripe = [], railBolts = [];
    const railH = zPos => {
      const a = Math.abs(zPos);
      const tipCurl = 0.022 * Math.pow(smooth(0.42, 0.56, a), 1.55) * (1 - 0.30 * smooth(0.535, 0.56, a));
      const waist = -0.004 * Math.cos((a / 0.56) * PI);
      return 0.056 + waist + tipCurl;
    };
    for (const s of [-1, 1]) {
      const cx = s * 0.118;
      rail.push(
        sheet(1, 44, (u, v) => { const zz = (v - 0.5) * 1.12, y = 0.012 + zz * zz * 0.20; return V(cx + (u - 0.5) * 0.034, y + railH(zz), zz); }, { up: true }),
        sheet(1, 44, (u, v) => { const zz = (v - 0.5) * 1.12, y = 0.012 + zz * zz * 0.20; return V(cx + 0.017, y + u * railH(zz), zz); }),
        sheet(1, 44, (u, v) => { const zz = (0.5 - v) * 1.12, y = 0.012 + zz * zz * 0.20; return V(cx - 0.017, y + u * railH(zz), zz); }),
        sheet(1, 44, (u, v) => { const zz = (0.5 - v) * 1.12, y = 0.012 + zz * zz * 0.20; return V(cx + (u - 0.5) * 0.034, y, zz); }),
        put(plane(0.034, railH(0.56), 0, 0, 0, false), [cx, 0.012 + 0.56 * 0.56 * 0.20 + railH(0.56) * 0.5,  0.56], [0, 0, 0]),
        put(plane(0.034, railH(0.56), 0, 0, 0, false), [cx, 0.012 + 0.56 * 0.56 * 0.20 + railH(0.56) * 0.5, -0.56], [0, PI, 0]),
      );
      for (const ez of [-1, 1]) {
        const zEnd = ez * 0.556;
        const yTopEnd = 0.012 + zEnd * zEnd * 0.20 + railH(zEnd);
        rail.push(put(new THREE.CylinderGeometry(0.014, 0.014, 0.034, 14), [cx, yTopEnd - 0.008, zEnd], [0, 0, PI * 0.5]));
        railBolts.push(ball(0.0046, [cx + s * 0.017, yTopEnd - 0.008, zEnd], 8));
      }
      const stripePts = [];
      for (let i = 0; i <= 34; i++) {
        const zz = lerp(-0.53, 0.53, i / 34);
        const yMid = 0.012 + zz * zz * 0.20 + railH(zz) * 0.52;
        stripePts.push(V(cx + s * 0.0176, yMid, zz));
      }
      railStripe.push(tube(stripePts, 0.0018, 5, { uvScale: [1, 12] }));
    }

    for (const [zz, depth] of [[Z_TREAD_R, 0.090], [-0.14, 0.056], [0.15, 0.056], [Z_TREAD_F, 0.090]]) {
      const yT = 0.074 + zz * zz * 0.20;
      rail.push(bar(0.270, 0.020, depth, [0, yT, zz], [0, 0, 0], 0.005));
      for (const s of [-1, 1]) {
        railBolts.push(ball(0.0042, [s * 0.118, yT + 0.010, zz], 8));
      }
    }
    kit.add('rockerWood', rail, C('#4f695b'));
    kit.add('saddleTrim', railStripe, goldTrim);
    kit.add('metal', railBolts, BRASS);
  });
}

/** Обёртка материалов скульптурного GLB-ассета лошадки в живой свет комнаты (без ряби и потери текстур). */
function buildSculptedHorseMesh(gltfScene) {
  const g = gltfScene.clone(true);
  g.name = 'лошадка';
  const matCache = new Map();
  const wrapMat = (src, meshName) => {
    const key = src?.name || meshName || 'default';
    if (matCache.has(key)) return matCache.get(key);
    const map = src?.map ?? null;
    if (map) {
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = ANISO;
      map.needsUpdate = true;
    }
    const col = src?.color ? src.color.clone() : new THREE.Color(0xffffff);
    let m;
    switch (key) {
      case 'Horse_Coat':
        m = phys({
          color: 0xffffff, map, roughness: .42,
          clearcoat: .26, clearcoatRoughness: .30, envMapIntensity: .90,
        }, { room: true, gloss: true, glow: { back: .14, fwd: .10, pow: 2.8 } });
        break;
      case 'Horse_Hair':
        m = std({
          color: 0xffffff, map, roughness: .64, side: THREE.DoubleSide,
        }, {
          room: true,
          glow: { back: .22, fwd: .14, pow: 2.5 },
          fEnd: `{
            vec3 Vv = normalize(vViewPosition);
            float rim = pow(1. - clamp(abs(dot(Vv, normal)), 0., 1.), 2.2);
            outgoingLight += diffuseColor.rgb * vec3(.16, .14, .10) * rim;
          }`,
        });
        break;
      case 'Horse_Eye_Iris':
      case 'Horse_Eye_Pupil':
        m = phys({
          color: col, map, roughness: .04,
          clearcoat: 1.0, clearcoatRoughness: .04, envMapIntensity: 1.35,
        }, { room: true, gloss: true });
        break;
      case 'Horse_Eye_Glint':
        m = std({
          color: 0xffffff, emissive: 0xfffcf2, emissiveIntensity: .60, roughness: .04,
        }, { room: true });
        break;
      case 'Horse_Eyelid':
        m = std({ color: col, map, roughness: .52 }, { room: true });
        break;
      case 'Saddle_Velvet':
        m = std({ color: col, roughness: .91, side: THREE.DoubleSide }, {
          room: true,
          glow: { back: .14, fwd: .10, pow: 3.0 },
          fColor: `{
            float nap = rn(vWPos.xy * 13. + vWPos.z * 11.) * .6 + rn(vWPos.xz * 26.) * .4;
            diffuseColor.rgb *= .92 + .16 * nap;
          }`,
          fEnd: `{
            vec3 Vv = normalize(vViewPosition);
            float graz = pow(1. - clamp(abs(dot(Vv, normal)), 0., 1.), 2.3);
            vec3 velvetSheen = diffuseColor.rgb * vec3(1.55, .95, 1.02) + vec3(.055, .012, .016);
            outgoingLight += velvetSheen * graz * .30;
          }`,
        });
        break;
      case 'Saddle_Leather':
        m = phys({
          color: 0xffffff, map, roughness: .44,
          clearcoat: .22, clearcoatRoughness: .38, envMapIntensity: .85, side: THREE.DoubleSide,
        }, { room: true, gloss: true });
        break;
      case 'Saddle_Trim':
        m = std({ color: col, metalness: .56, roughness: .34 }, { room: true, gloss: true });
        break;
      case 'Tack_Leather':
        m = phys({
          color: col, roughness: .44, clearcoat: .18, clearcoatRoughness: .42, envMapIntensity: .80,
        }, { room: true, gloss: true });
        break;
      case 'Tack_Brass':
        m = std({ color: col, metalness: .88, roughness: .24 }, { room: true, gloss: true });
        break;
      case 'Rocker_Wood':
      default:
        m = std({ color: col, map, roughness: .52 }, {
          room: true,
          fColor: `{
            float pat = rn(vWPos.xz * 4.5 + vWPos.y * 3.5);
            diffuseColor.rgb *= .93 + .14 * pat;
          }`,
        });
        break;
    }
    m.name = key;
    matCache.set(key, m);
    return m;
  };
  g.traverse(obj => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.material = wrapMat(obj.material, obj.name);
  });
  return g;
}

/** Живая лошадка-качалка: математически точное качение параболических полозьев по полу БЕЗ проскальзывания и БЕЗ провала в пол! */
export function rockingHorseLive(R, { onCreak, materials = null } = {}) {
  let g;
  if (!materials && ASSETS.rockingHorseGltf?.scene) {
    g = buildSculptedHorseMesh(ASSETS.rockingHorseGltf.scene);
  } else {
    const k = new Kit();
    rockingHorse(k, 0, 0, 0);
    const horseMats = materials ?? new Proxy(horseCoatMaterials(), { get: (t, key) => t[key] ?? R[key] });
    g = k.build('лошадка', horseMats);
  }
  const root = new THREE.Group(); root.name = 'лошадка-качалка';
  root.position.set(...HORSE_AT); root.rotation.y = HORSE_RY;
  const pivot = new THREE.Group(); pivot.add(g); root.add(pivot);
  const y0 = .012, K = .20, floorY = .0015, HALF_W = .135, MAX_A = .195, MAX_STEER = .35, MAX_SIDE = .032;
  const applyPose = (th, phi, sy) => {
    const c = Math.cos(th), s = Math.sin(th), cp = Math.cos(phi), sp = Math.sin(phi);
    const zStar = Math.max(-.56, Math.min(.56, Math.tan(th) / (2 * K * cp)));
    const yBot = y0 + K * zStar * zStar;
    const yMin = -HALF_W * Math.abs(sp) * c + yBot * cp * c - zStar * s;
    const zRot = yBot * cp * s + zStar * c;
    root.rotation.y = HORSE_RY + sy;
    pivot.rotation.set(th, 0, phi);
    pivot.position.y = floorY - yMin;
    pivot.position.z = zStar - zRot;
  };
  let angle = 0, vel = 0, lean = 0, steerYaw = 0, steerVel = 0, leanSide = 0, leanSideVel = 0;
  let lastSign = 0, steerCreakAcc = 0, steerCreakCD = 0, steppedThisFrame = false;
  const _eyeW = V(), _lookW = V();
  applyPose(0, 0, 0);
  const stepPhysics = (dt, steerInput = 0) => {
    const step = Math.min(dt, .04);
    if (steerCreakCD > 0) steerCreakCD = Math.max(0, steerCreakCD - step);
    if (steerInput === 0 && Math.abs(angle) < 1e-4 && Math.abs(vel) < 1e-4 && Math.abs(lean) < 1e-4
        && Math.abs(steerVel) < 1e-4 && Math.abs(leanSide) < 1e-4 && Math.abs(leanSideVel) < 1e-4) return;
    const edgePush = Math.abs(angle) > MAX_A * .78 ? -Math.sign(angle) * (Math.abs(angle) - MAX_A * .78) * 28 : 0;
    const acc = -7.2 * angle - .62 * vel + edgePush;
    vel += acc * step;
    angle += vel * step;
    if (angle > MAX_A) { angle = MAX_A; if (vel > 0) vel = -vel * .42; }
    else if (angle < -MAX_A) { angle = -MAX_A; if (vel < 0) vel = -vel * .42; }
    const s = Math.sign(vel);
    if (s !== 0 && s !== lastSign && Math.abs(angle) > .055) { onCreak?.(Math.min(1, Math.abs(angle) / MAX_A)); }
    if (s !== 0) lastSign = s;
    lean *= Math.max(0, 1 - step * 6.5);
    const atStop = steerInput !== 0 && ((-steerInput > 0 && steerYaw >= MAX_STEER - .005) || (-steerInput < 0 && steerYaw <= -MAX_STEER + .005));
    const rockBoost = 1 + .28 * Math.min(1, Math.abs(vel) / .35);
    const goalSteerVel = atStop ? 0 : -steerInput * .56 * rockBoost;
    steerVel += (goalSteerVel - steerVel) * Math.min(1, step * (steerInput ? 7.5 : 9.0));
    const prevSteer = steerYaw;
    steerYaw += steerVel * step;
    if (steerYaw > MAX_STEER) { steerYaw = MAX_STEER; if (steerVel > 0) steerVel = 0; }
    else if (steerYaw < -MAX_STEER) { steerYaw = -MAX_STEER; if (steerVel < 0) steerVel = 0; }
    const dSteer = Math.abs(steerYaw - prevSteer);
    if (dSteer > 1e-5) {
      steerCreakAcc += dSteer;
      if (steerCreakAcc > .095 && steerCreakCD <= 0) {
        onCreak?.(.48);
        steerCreakAcc = 0;
        steerCreakCD = .58;
      }
    } else if (steerInput === 0) {
      steerCreakAcc *= Math.max(0, 1 - step * 2.5);
    }
    const targetSide = steerInput * (atStop ? .014 : MAX_SIDE * .94);
    const accSide = 54 * (targetSide - leanSide) - 10.5 * leanSideVel;
    leanSideVel += accSide * step;
    leanSide = Math.max(-MAX_SIDE, Math.min(MAX_SIDE, leanSide + leanSideVel * step));
    applyPose(angle, leanSide, steerYaw);
  };
  return {
    group: root,
    get angle() { return angle; },
    get velocity() { return vel; },
    get lean() { return lean; },
    get steerYaw() { return steerYaw; },
    get yaw() { return HORSE_RY + steerYaw; },
    get leanSide() { return leanSide; },
    setAngle(th) { angle = Math.max(-MAX_A, Math.min(MAX_A, th)); vel = 0; applyPose(angle, leanSide, steerYaw); },
    setSteer(sy, side = 0) {
      steerYaw = Math.max(-MAX_STEER, Math.min(MAX_STEER, sy));
      leanSide = Math.max(-MAX_SIDE, Math.min(MAX_SIDE, side));
      steerVel = 0; leanSideVel = 0;
      applyPose(angle, leanSide, steerYaw);
    },
    rockerMinWorldY() {
      root.updateMatrixWorld(true);
      let m = 1e9; const p = V();
      for (let i = 0; i <= 40; i++) {
        const z = (i / 40 - .5) * 1.12, y = y0 + K * z * z;
        for (const s of [-.135, -.118, -.101, .101, .118, .135]) { p.set(s, y, z).applyMatrix4(pivot.matrixWorld); if (p.y < m) m = p.y; }
      }
      return m;
    },
    kick(v = .42) {
      const dir = Math.abs(vel) > .04 ? Math.sign(vel) : (angle > .02 ? -1 : 1);
      vel = Math.max(-.54, Math.min(.54, vel + dir * v));
    },
    pump(dir, dt, steer = 0) {
      const targetLean = dir * .085;
      lean += (targetLean - lean) * Math.min(1, dt * 11);
      if (dir !== 0) {
        const inPhase = vel * dir >= -.03 ? 1.35 : .88;
        vel += dir * 1.55 * inPhase * dt;
        vel = Math.max(-.62, Math.min(.62, vel));
      } else if (steer !== 0 && Math.abs(vel) < .06 && Math.abs(angle) < .025) {
        vel += .18 * dt * (angle <= 0 ? 1 : -1);
      }
      stepPhysics(dt, steer);
      steppedThisFrame = true;
    },
    riderPose(outEye = _eyeW, outLook = _lookW) {
      root.updateMatrixWorld(true);
      outEye.set(-leanSide * .25, 1.135 - Math.abs(lean) * .14, -.10 + lean * .50).applyMatrix4(pivot.matrixWorld);
      outLook.set(0, .90 - lean * .30, 1.55).applyMatrix4(pivot.matrixWorld);
      const dx = outLook.x - outEye.x, dy = outLook.y - outEye.y, dz = outLook.z - outEye.z;
      const horiz = Math.hypot(dx, dz) || 1;
      return { eye: outEye, look: outLook, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, horiz) - angle * .35 };
    },
    update(dt) {
      if (steppedThisFrame) { steppedThisFrame = false; return; }
      stepPhysics(dt, 0);
    },
  };
}
