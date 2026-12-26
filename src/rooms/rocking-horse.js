// Музейная деревянная лошадка-качалка конца XIX века (F. H. Ayres / русская усадебная детская):
// — единый цельный скульптурный корпус (благородный округлый круп → мягкая спина → гордая холка → округлая мускулистая грудь → лебединая шея без швов и угловатости),
// — благородная резная голова (арабско-английский профиль, выразительный ганаш, надбровья, глубокие стеклянные глаза, мягкие ноздри, линия губ, ушки-тюльпаны, плоская кожаная уздечка с латунными розетками),
// — анатомичные галопирующие ноги с плавными плечевыми и бедренными наплывами и единым непрерывным лофтом «пясть → путо → бабка → венчик → копыто» (0 ступенек и бусин!),
// — цельная скульптурно-волнистая грива с естественным диагональным каскадом по правому боку шеи, математически заканчивающаяся ДО попоны и седла (0 касаний, клиппинга и «шипов»!),
// — плавная репица хвоста из крупа (параллельный перенос фрейма — 0 выемки, 0 скручивания, 0 обрывов сверху!) с цельным шелковистым волнистым каскадом,
// — строгая радиальная слоистость снаряжения: корпус < бархатная попона < двойной золотой галун < плоская подпруга с открытой латунной пряжкой < закрытое объёмное стёганое седло с замкнутым рантом и гвоздиками < плоские путлища из-под кожаных юбочек и латунные стремена.
import * as THREE from 'three';
import { occupy } from './plan.js';
import { C, bar, plane, V, put, lathe, tube, sheet, lerp, clamp, TAU, Kit } from './kit.js';
import { BRASS, ball } from './furnish.js';
import { horseCoatMaterials } from './horse-coat.js';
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

/** Гарантированно выровнять обход треугольников трубчатой поверхности наружу от оси. */
function ensureOutward(g, centerAtRow, cols, checkRow) {
  const pa = g.attributes.position, na = g.attributes.normal;
  const c = centerAtRow(checkRow);
  const idx = checkRow * (cols + 1) + Math.floor(cols * .25);
  const dot = (pa.getX(idx) - c.x) * na.getX(idx) + (pa.getY(idx) - c.y) * na.getY(idx) + (pa.getZ(idx) - c.z) * na.getZ(idx);
  if (dot < 0) flipWinding(g);
  return g;
}

/** Правая ортонормированная матрица с det = +1 (гарантирует правильный обход граней без выворачивания!). */
function rightBasisMatrix(xHint, yHint, zAxis, pos) {
  const Z = zAxis.clone().normalize();
  const X = xHint.clone().addScaledVector(Z, -xHint.dot(Z)).normalize();
  const Y = Z.clone().cross(X).normalize();
  if (Y.dot(yHint) < 0) { X.negate(); Y.negate(); }
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(pos);
}

/** Записать мягкий цветовой градиент по вершинам (живая глубина в углублениях волн гривы и хвоста!). */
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

/** Замкнутая трубка без разрыва в стыке конца с началом! */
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

/** Плоский ремень (подпруга, путлище, уздечка, поводья) со скруглённой фаской по сечению,
 * ориентированный строго по внешней нормали поверхности (0 «макарон» и 0 протыканий!). */
function flatStrap(samples, width, thick, { closed = false, uvScale = [1, 8] } = {}) {
  const pts = closed && samples[0].p.distanceToSquared(samples[samples.length - 1].p) > 1e-10
    ? [...samples, samples[0]]
    : samples;
  const m = pts.length;
  const hw = width * .5, ht = thick * .5;
  const prof = [
    [ hw * .78,  ht],
    [ hw,        ht * .42],
    [ hw,       -ht * .42],
    [ hw * .78, -ht],
    [-hw * .78, -ht],
    [-hw,       -ht * .42],
    [-hw,        ht * .42],
    [-hw * .78,  ht],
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

/** Собрать музейную деревянную лошадку-качалку в переданный Kit. */
export function rockingHorse(kit, x = 0, z = 0, ry = 0) {
  if (x !== 0 || z !== 0) occupy(x, z, .34, .92, { ry, y0: .05, y1: .6 });

  kit.at([x, 0, z], ry, () => {
    const ivory = C('#f0eae0');
    const velvetCol = C('#7d1e25');
    const goldTrim = C('#cca252');
    const leatherCol = C('#6a361e');
    const leatherDark = C('#512714');
    const tackCol = C('#4b2714');

    // =========================================================================
    // 1. ЕДИНЫЙ ЦЕЛЬНЫЙ СКУЛЬПТУРНЫЙ КОРПУС + ГРУДЬ + ЛЕБЕДИНАЯ ШЕЯ (0 швов!)
    // =========================================================================
    // Верх шеи (v → 1.00) мягко сужается и полностью прячется внутри черепа (0 тёмной щели за ушками!).
    const TORSO_NECK = [
      // [v,    zc,     yc,    theta,  rx,     rUp,    rDn  ]
      [0.14, -0.206, 0.590, 0.00, 0.114, 0.109, 0.106], // благородный округлый круп с мягким аристократичным скатом
      [0.27, -0.104, 0.585, 0.00, 0.104, 0.100, 0.105], // стройная поясница и подтянутый пах
      [0.42,  0.002, 0.576, 0.00, 0.102, 0.097, 0.119], // мягкая ложбинка спины под седлом и глубокая грудная клетка
      [0.56,  0.100, 0.578, 0.05, 0.110, 0.114, 0.129], // глубокая подпруга и плавный подъём к холке
      [0.66,  0.172, 0.597, 0.25, 0.116, 0.125, 0.132], // гордая холка и полная округлая грудина
      [0.74,  0.220, 0.640, 0.60, 0.098, 0.100, 0.120], // широкая благородная округлая грудь (0 квадратности!)
      [0.81,  0.252, 0.710, 0.94, 0.068, 0.082, 0.072], // плавное основание шеи из груди
      [0.88,  0.278, 0.796, 1.16, 0.050, 0.066, 0.054], // грациозная лебединая середина шеи
      [0.95,  0.300, 0.882, 1.30, 0.040, 0.050, 0.044], // высокий благородный изгиб перед затылком
      [0.985, 0.312, 0.916, 1.36, 0.030, 0.032, 0.032], // верх шеи точно в черепной коробке
      [1.00,  0.320, 0.922, 1.38, 0.012, 0.012, 0.012], // замкнутый верхний купол полностью ВНУТРИ головы (0 щели!)
    ];

    const bodyNeckCenter = v => {
      if (v < 0.14) {
        const [, z0, y0] = TORSO_NECK[0];
        const phi = (clamp(v, 0, 0.14) / 0.14) * (PI * .5);
        return V(0, y0 - 0.010 * Math.cos(phi), z0 - 0.090 * Math.cos(phi));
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
        zc = z0 - 0.090 * cPhi;
        yc = y0 - 0.010 * cPhi;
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

      // Анатомическая скульптурная пластика корпуса (грудь, лопатка, круп, окорок):
      const neckK = smooth(0.60, 0.88, v);
      const crestThin = 1 - 0.28 * neckK * Math.pow(Math.max(0, ca), 2);
      const chestEnv = bump(v - 0.72, 0.082);
      const pecMuscle = 0.011 * chestEnv * bump(absA - 2.48, 0.50) - 0.0030 * chestEnv * bump(absA - PI, 0.24);
      // Широкие плавные дельтовидный и бедренный наплывы, органично опускающиеся к верху ног
      const shoulderSwell = 0.0135 * bump(v - 0.635, 0.095) * bump(absA - 1.85, 0.72);
      const haunchSwell   = 0.0135 * bump(v - 0.185, 0.115) * bump(absA - 1.82, 0.72) * domeScale;
      const croupSplit = -0.0026 * bump(v - 0.16, 0.10) * bump(absA, 0.26) * domeScale;
      const ribRound = 1 + 0.04 * bump(v - 0.44, 0.22) * (1 - Math.abs(ca));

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

    const bnNu = 40, bnNv = 52;
    const mapRowV = t => lerp(t, 0.5 - 0.5 * Math.cos(t * PI), 0.35);
    const bodyNeckGeo = sheet(bnNu, bnNv, (u, vNorm) => {
      const v = mapRowV(vNorm);
      return bodyNeckAt(v, (u * 2 - 1) * PI);
    }, { uv: (u, v) => [v * 0.85, u * 0.5] });
    ensureOutward(bodyNeckGeo, row => bodyNeckCenter(mapRowV(row / bnNv)), bnNu, Math.floor(bnNv * 0.45));
    seamSmooth(bodyNeckGeo, bnNu);
    {
      const na = bodyNeckGeo.attributes.normal;
      for (let i = 0; i <= bnNu; i++) na.setXYZ(i, 0, -0.06, -0.998);
    }

    // =========================================================================
    // 2. БЛАГОРОДНАЯ РЕЗНАЯ ГОЛОВА XIX ВЕКА (F. H. Ayres)
    // =========================================================================
    const HEAD = [
      // [q,   halfW, upH,   dnH ]
      [0.00, 0.028, 0.032, 0.034], // затылок, плотно и гладко сомкнутый с шеей (0 щели!)
      [0.08, 0.043, 0.041, 0.060], // висок и верх ганаша
      [0.19, 0.050, 0.043, 0.079], // благородный широкий лоб и выразительный округлый ганаш
      [0.31, 0.048, 0.040, 0.074], // область глаз и скула
      [0.44, 0.039, 0.033, 0.052], // изящное сужение к лицевому гребню
      [0.58, 0.031, 0.026, 0.035], // тонкая переносица
      [0.73, 0.028, 0.024, 0.030], // храп перед ноздрями
      [0.85, 0.031, 0.025, 0.031], // мягкое расширение крыльев ноздрей
      [0.94, 0.028, 0.023, 0.029], // мягкая бархатная мордочка
      [1.00, 0.020, 0.017, 0.021], // кончик мордочки
    ];
    const H0 = [0.942, 0.296], H1 = [0.772, 0.514];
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
      const flat = c < 0 ? 0.85 : 0.92;

      const brow    =  0.0058 * bump(q - 0.270, 0.055) * bump(A - 0.78, 0.30);
      const eyePit  = -0.0050 * bump(q - 0.312, 0.048) * bump(A - 1.18, 0.25);
      const cheek   =  0.0036 * bump(q - 0.450, 0.145) * bump(A - 1.32, 0.24);
      const jowl    =  0.0085 * bump(q - 0.210, 0.092) * bump(A - 1.98, 0.48);
      const nostril = -0.0078 * bump(q - 0.880, 0.030) * bump(A - 1.02, 0.24)
                     + 0.0042 * bump(q - 0.880, 0.058) * bump(A - 1.02, 0.46);
      const muzzleF =  0.0030 * bump(q - 0.920, 0.050) * bump(A - 0.42, 0.55);
      const mouth   = q > 0.72 ? -0.0050 * bump(A - (2.00 + (q - 0.88) * 0.45), 0.080) * smooth(0.72, 0.80, q) : 0;
      const chin    =  0.0035 * bump(q - 0.895, 0.052) * bump(A - PI, 0.44);
      const chinGrv = -0.0024 * bump(q - 0.790, 0.036) * bump(A - PI, 0.40);

      const k = off + (brow + eyePit + cheek + jowl + nostril + muzzleF + mouth + chin + chinGrv) * end;
      const xP = pw(s, flat) * w * end + s * k;
      const hP = pw(c, flat) * (c > 0 ? up : dn) * end + c * k;
      const dish = 0.0065 * bump(q - 0.23, 0.19) - 0.0052 * bump(q - 0.62, 0.20) + 0.0025 * bump(q - 0.88, 0.09);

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
      const q = lerp(v, 0.5 - 0.5 * Math.cos(v * PI), 0.35);
      return headAt(q, (u * 2 - 1) * PI);
    }, { uv: (u, v) => [v * 0.4, u * 0.3] });
    ensureOutward(headGeo, row => headCenter(row / headNv), headNu, Math.floor(headNv * 0.45));
    seamSmooth(headGeo, headNu);

    // =========================================================================
    // 3. ЕДИНЫЕ НЕПРЕРЫВНЫЕ ГАЛОПИРУЮЩИЕ НОГИ И КОПЫТА (0 ступенек и бусин!)
    // =========================================================================
    const Z_FRONT = 0.425, Z_REAR = -0.405;
    const Y_SOLE_F = 0.084 + 0.20 * Z_FRONT * Z_FRONT - 0.0005;
    const Y_SOLE_R = 0.084 + 0.20 * Z_REAR * Z_REAR - 0.0005;

    const hoofPoint = (cx, ySole, cz, a, hFrac) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const soleRx = 0.0212 * (1 + 0.045 * ca - 0.028 * Math.cos(2 * a));
      const soleRz = 0.0222 * (1 + 0.025 * ca);
      const bevelBot = 0.965 + 0.035 * smooth(0, 0.09, hFrac);
      const wallScale = lerp(1.00, 0.725, Math.pow(hFrac, 0.95)) * bevelBot;
      const wallH = 0.0285 + 0.0068 * ca;
      const zSlope = -0.0128 * hFrac;
      return V(
        cx + sa * soleRx * wallScale,
        ySole + wallH * hFrac,
        cz + ca * soleRz * wallScale + zSlope,
      );
    };

    /** Точный поиск ближайшей точки и нормали на поверхности корпуса (для бесшовного касательного слияния плеч и бёдер!). */
    const nearestBodySurf = (pt, vMin, vMax, sideSign) => {
      // Грубый поиск по сетке v (12 шагов) + быстрое уточнение (v, a) методом координатного спуска
      let bestV = (vMin + vMax) * 0.5;
      let bestA = sideSign * 1.6;
      let bestD2 = 1e9;
      for (let k = 0; k <= 12; k++) {
        const vTry = lerp(vMin, vMax, k / 12);
        const c = bodyNeckCenter(vTry);
        const aTry = sideSign * clamp(Math.acos(clamp((pt.y - c.y) / 0.115, -0.98, 0.98)), 0.35, 2.95);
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

      // Храним ближайшую нормаль корпуса для верхней части ноги (v < 0.28), чтобы идеально совместить нормали на стыке!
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
        const tendon = ca < 0 ? 1 - 0.08 * Math.pow(Math.abs(sa), 1.5) * smooth(0.54, 0.72, v) * smooth(0.86, 0.76, v) : 1;
        // Плавное анатомическое расширение (fillet) верхней части бедра/плеча в боковину корпуса
        const flareZ = 1 + 0.26 * Math.pow(1 - smooth(0.0, 0.24, v), 1.6);
        const pFree = pts[j].clone()
          .addScaledVector(sideV, sa * rx * tendon)
          .addScaledVector(fwdV, ca * rz * flareZ);

        // Касательное вливание верхней части ноги (v ∈ [0, 0.28]) строго по кривизне боковины корпуса!
        if (v < 0.28) {
          const hit = nearestBodySurf(pFree, torsoVRange[0], torsoVRange[1], sideSign);
          const d = pFree.clone().sub(hit.p).dot(hit.n);
          const wPos = 1 - smooth(0.0, 0.25, v);
          const wNorm = 1 - smooth(0.02, 0.24, v);
          blendNormals[j * (radial + 1) + i] = { n: hit.n, w: wNorm };
          // На самом верхнем крае (v → 0) плавно прижимаемся по касательной к корпусу (-1.5 мм внутрь),
          // а ниже плавно набираем полную скульптурную глубину мышцы плеча/бедра — 0 ступеньки и 0 жёсткой тени!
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

      // Бесшовное слияние нормалей верхней части плеча и бедра с нормалью корпуса (свет перетекает без резкой тени-ступеньки!)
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

      // Синхронизация нормалей по общей линии венчика (100% невидимый гладкий переход!)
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

    for (const s of [-1, 1]) {
      // ПЕРЕДНЯЯ НОГА: широкий касательный плечевой наплыв, органично перетекающий из боковины груди и лопатки!
      const front = buildSeamlessLegAndHoof([
        // [t,     x,          y,      z,      rxOut, rxIn,  rf,    rb   ]
        [0.00, s * 0.048, 0.588, 0.148, 0.068, 0.032, 0.064, 0.056], // высокий плечевой наплыв, касательно слитый с корпусом
        [0.14, s * 0.062, 0.514, 0.170, 0.056, 0.036, 0.060, 0.054], // плавное мышечное плечо
        [0.27, s * 0.070, 0.442, 0.180, 0.038, 0.034, 0.044, 0.050], // мускулистый локоть
        [0.41, s * 0.073, 0.380, 0.228, 0.028, 0.027, 0.034, 0.033], // выразительное предплечье
        [0.54, s * 0.073, 0.326, 0.284, 0.021, 0.021, 0.024, 0.027], // чёткое запястье («колено»)
        [0.69, s * 0.073, 0.254, 0.346, 0.0145, 0.0145, 0.0165, 0.0195], // длинная стройная пясть
        [0.81, s * 0.073, 0.196, 0.388, 0.0160, 0.0160, 0.0162, 0.0205], // мягкий путовый сустав
        [0.92, s * 0.073, 0.165, 0.405, 0.0142, 0.0142, 0.0150, 0.0150], // наклонная бабка
        [1.00, s * 0.073, 0.148, 0.412, 0.0150, 0.0150, 0.0160, 0.0160], // венчик копыта
      ], s * 0.073, Y_SOLE_F, Z_FRONT, s, { radial: 20, legSteps: 44, torsoVRange: [0.46, 0.78] });
      coatParts.push(front.legGeo);
      hoofParts.push(...front.hoofGeos);

      // ЗАДНЯЯ НОГА: широкий касательный бедренный наплыв, органично перетекающий из боковины крупа!
      const rear = buildSeamlessLegAndHoof([
        // [t,     x,          y,       z,      rxOut, rxIn,  rf,    rb   ]
        [0.00, s * 0.050, 0.596, -0.172, 0.070, 0.032, 0.072, 0.078], // высокий бедренный наплыв, касательно слитый с крупом!
        [0.16, s * 0.064, 0.510, -0.178, 0.056, 0.038, 0.068, 0.068], // плавное мощное бедро и колено (stifle)
        [0.31, s * 0.071, 0.430, -0.246, 0.033, 0.031, 0.040, 0.044], // сильная диагональная голень
        [0.44, s * 0.073, 0.376, -0.320, 0.021, 0.021, 0.024, 0.030], // поджатое ахиллово сухожилие
        [0.54, s * 0.073, 0.340, -0.368, 0.0195, 0.0195, 0.0225, 0.035], // высокий выразительный скакательный сустав
        [0.69, s * 0.073, 0.256, -0.399, 0.0145, 0.0145, 0.0165, 0.0195], // стройная плюсна
        [0.81, s * 0.073, 0.194, -0.417, 0.0160, 0.0160, 0.0165, 0.0205], // мягкий путовый сустав
        [0.92, s * 0.073, 0.162, -0.415, 0.0142, 0.0142, 0.0150, 0.0150], // наклонная бабка
        [1.00, s * 0.073, 0.145, -0.418, 0.0150, 0.0150, 0.0160, 0.0160], // венчик копыта
      ], s * 0.073, Y_SOLE_R, Z_REAR, s, { radial: 20, legSteps: 44, torsoVRange: [0.03, 0.38] });
      coatParts.push(rear.legGeo);
      hoofParts.push(...rear.hoofGeos);

      // Изящные точёные ушки-тюльпаны
      const earBase = headAt(0.068, s * 0.74, -0.004);
      const earGeo = lathe(
        [
          [0.0085, 0.000], [0.0135, 0.009], [0.0158, 0.022], [0.0142, 0.038],
          [0.0094, 0.055], [0.0038, 0.068], [0.0005, 0.075],
        ],
        18,
        {
          shape: (a, t) => {
            const front = Math.min(a, TAU - a);
            const hollow = 0.62 * Math.exp(-(front * front) / 0.50) * smooth(0.05, 0.24, t) * smooth(1.0, 0.86, t);
            return 1 - hollow;
          },
        },
      );
      const ep = earGeo.attributes.position;
      for (let i = 0; i < ep.count; i++) {
        const yy = ep.getY(i), f = smooth(0.025, 0.075, yy);
        ep.setX(i, ep.getX(i) - s * 0.0055 * f * f);
        ep.setZ(i, ep.getZ(i) + 0.0040 * f * f);
      }
      earGeo.computeVertexNormals();
      coatParts.push(put(earGeo, [earBase.x, earBase.y, earBase.z], [0.10, s * 0.42, -s * 0.16], [1.10, 0.98, 0.94]));
    }

    // Выразительные тёмные антикварные стеклянные глаза, мягкие веки в цвет масти, ноздри и деликатная улыбка губ
    const eyeBalls = [], eyeGlints = [], eyelids = [], faceDark = [];
    for (const s of [-1, 1]) {
      const ep = headAt(0.308, s * 1.15, -0.0044);
      eyeBalls.push(ball(0.0114, [ep.x, ep.y, ep.z], 16));
      const gp = headAt(0.296, s * 1.09, 0.0052);
      eyeGlints.push(ball(0.0017, [gp.x, gp.y, gp.z], 8));
      eyelids.push(
        tube([[0.360, 1.22], [0.342, 1.03], [0.308, 0.945], [0.272, 1.00], [0.254, 1.18]].map(([q, a]) => headAt(q, s * a, 0.0010)), t => 0.0038 * Math.sin(PI * (0.08 + 0.84 * t)), 7, { steps: 16 }),
        tube([[0.356, 1.24], [0.330, 1.36], [0.300, 1.38], [0.268, 1.30], [0.256, 1.19]].map(([q, a]) => headAt(q, s * a, 0.0004)), t => 0.0023 * Math.sin(PI * (0.08 + 0.84 * t)), 7, { steps: 14 }),
      );
      const np = headAt(0.882, s * 1.03, -0.0024);
      faceDark.push(
        put(new THREE.SphereGeometry(0.0062, 10, 8), [np.x, np.y, np.z], [0.22, s * 0.48, -s * 0.18], [0.58, 0.95, 1.48]),
        tube([0.75, 0.80, 0.85, 0.90, 0.955].map(q => headAt(q, s * (2.00 + (q - 0.88) * 0.45), 0.0003)), t => 0.0013 * (0.35 + 0.65 * t), 5, { steps: 12 }),
      );
    }
    kit.add('horseCoat', [...coatParts, ...eyelids], ivory);
    kit.add('horseHoof', hoofParts, C('#443e39'));
    kit.add('china', eyeBalls, C('#0b0603'));
    kit.add('china', eyeGlints, C('#faf5ec'));
    kit.add('paint', faceDark, C('#3e302c'));

    // =========================================================================
    // 4. ЦЕЛЬНАЯ СКУЛЬПТУРНАЯ ШЕЛКОВИСТАЯ ГРИВА, ЧЁЛКА И ПЛАВНЫЙ ХВОСТ
    // =========================================================================
    // ЕДИНОЕ ЦЕЛЬНОЕ ВОДОНЕПРОНИЦАЕМОЕ ТЕЛО ГРИВЫ (0 взаимопроникающих слоёв, 0 «колбасок»,
    // 0 «лысой трубки», 0 жёсткого обреза z-clamp — естественный плавный диагональный каскад,
    // чисто заканчивающийся ДО попоны и седла!) + живой градиент вертексного цвета по гребням волн!
    const colRoot = C('#cfc3aa');
    const colMid  = C('#e7dec9');
    const colTip  = C('#f4ede0');
    const mixCol = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

    // 4a. Мастер-грива: единая богатая скульптурно-волнистая резьба строго ВДОЛЬ поверхности шеи!
    // НИКАКОГО мирового сдвига p.y -= ... (который заводил нижний край внутрь плеча и давал тёмный V-залом!).
    // Вся грива лежит строго на bodyNeckAt(vHere, a, off) с гладким замкнутым каплевидным сечением:
    // — мягко скруглённый волнистый гребень сверху (0 прямой «рубленой» линии пробора!),
    // — плавное органическое ступенчато-волнистое схождение на нет к холке (0 прямоугольного обрубка на виде сверху!),
    // — гарантированный зазор >= 25 мм до попоны и седла!
    const MANE_V0 = 0.728, MANE_V1 = 0.980;
    const maneNu = 40, maneNv = 58;
    const maneWaveVal = new Float32Array((maneNu + 1) * (maneNv + 1));

    const maneGeo = sheet(maneNu, maneNv, (u, f, i, j) => {
      const vNeck = lerp(MANE_V0, MANE_V1, f);
      // Плавное органическое сведение высоты и размаха к обоим концам (0 прямоугольного обрубка сверху!)
      const lowerEnv = Math.pow(smooth(0.0, 0.34, f), 1.28);
      const upperEnv = 1 - 0.16 * smooth(0.88, 1.0, f);
      const envF = lowerEnv * upperEnv;

      // Естественный волнисто-ступенчатый контур длины прядей: в середине шеи грива пышно спадает до 1.44 рад,
      // а к основанию шеи (f → 0) плавно и мягко сходит в изящный узкий волнистый кончик на гребне (0 прямого среза!)
      const archEnv = Math.sin(Math.pow(clamp(f, 0, 1), 0.72) * PI * 0.86 + 0.14);
      const hemWaves = 1 + 0.12 * Math.sin(f * 23.0 + 0.4) + 0.06 * Math.cos(f * 37.0 - 0.7);
      const maxSpanA = 1.44 * archEnv * lowerEnv * hemWaves;

      // Гладкая C∞ замкнутая петля сечения по u ∈ [0, 1] БЕЗ единого разрыва или ступеньки на кромке (phi = PI)!
      const phi = u * TAU;
      const s = 0.5 * (1 - Math.cos(phi));          // гладко 0 → 1 → 0 (C∞ на кончиках s = 1!)
      const sideSin = Math.sin(phi);                // > 0 на внешней стороне, < 0 на внутренней, 0 точно на кромках!
      const isOut = sideSin >= 0;

      // Мягкая органичная S-волна пробора на гребне (+X): плавно сводится к 0 на концах (0 «линейки» сверху!)
      const rootA = (0.18 + 0.045 * Math.sin(f * 13.0) + 0.022 * Math.cos(f * 23.0)) * smooth(0.0, 0.24, f);
      const a = lerp(rootA, -maxSpanA, Math.pow(s, 0.90));

      // Естественный диагональный поток прядей назад-вниз вдоль шеи:
      // множитель f гарантирует строгую монотонность vHere по f (0 наложения строк и 0 прямого среза на виде сверху!)
      const sweepV = 0.062 * Math.pow(s, 1.15) * f * smooth(0.0, 0.45, f);
      const vHere = Math.min(0.984, vNeck - sweepV);

      // Певучие скульптурные волны расчёсанных локонов (бегут строго вдоль прядей от скруглённого гребня к кончикам!)
      const strandCoord = f - 0.26 * s;
      const w1 = Math.sin(strandCoord * 24.0);
      const w2 = Math.sin(strandCoord * 44.0 + 1.1 + s * 1.5);
      const wave = 0.66 * w1 + 0.34 * w2;
      maneWaveVal[j * (maneNu + 1) + i] = wave;

      // Плавный скульптурный рельеф, мягко прилегающий кончиками (s → 1) прямо к шее — 0 тёмной щели спереди в 3/4!
      const crestH = (0.024 + 0.005 * Math.sin(f * PI)) * envF;
      const thickEnvelope = s < 0.26
        ? Math.sin((s / 0.26) * PI * 0.5)
        : Math.pow(Math.max(0.02, 1 - (s - 0.26) / 0.74), 0.78);
      const halfThick = (crestH * 0.50 * thickEnvelope + 0.0009) * smooth(0.0, 0.14, f);
      const flute = isOut
        ? 0.0046 * wave * smooth(0.03, 0.18, s) * smooth(1.0, 0.78, s) * envF * Math.pow(Math.max(0, sideSin), 0.65)
        : 0;

      // Изнанка мягко утоплена на -1.2 мм у пробора и на -0.8 мм по кромке кончиков → чистый резной стык без чёрного зазора!
      const baseOff = lerp(-0.0014, 0.0004, smooth(0.0, 0.22, s) * smooth(1.0, 0.78, s)) - 0.0008 * smooth(0.84, 1.0, s);
      const off = baseOff + halfThick + sideSin * halfThick + flute;

      return bodyNeckAt(vHere, a, off);
    }, {
      uv: (u, v) => [v * 3.8, 0.5 * (1 - Math.cos(u * TAU))],
    });
    {
      const midRow = Math.floor(maneNv * 0.5);
      const idx = midRow * (maneNu + 1) + Math.floor(maneNu * 0.20);
      if (maneGeo.attributes.normal.getY(idx) < 0) flipWinding(maneGeo);
    }
    seamSmooth(maneGeo, maneNu);
    paintVertexColors(maneGeo, (_u, vHair, _px, _py, _pz, idx) => {
      const w = maneWaveVal[idx] * 0.5 + 0.5;
      const base = mixCol(colRoot, colTip, smooth(0.05, 0.85, vHair) * 0.75 + 0.15);
      return mixCol(mixCol(base, colRoot, 0.28), colTip, w * 0.55);
    });

    // 4b. БЕЗЗАЗОРНЫЙ ЗАТЫЛОЧНЫЙ ГРЕБЕНЬ МЕЖДУ УШКАМИ И СТРУЯЩАЯСЯ ЗАОСТРЁННАЯ ЧЁЛКА ПОВЕРХ НАЛОБНИКА!
    const fNu = 20, fNv = 26;
    const foreWave = new Float32Array((fNu + 1) * (fNv + 1));
    const forelockGeo = sheet(fNu, fNv, (u, v, i, j) => {
      const s = u * 2 - 1; // -1..+1 по ширине чёлки
      const arch = Math.cos(s * PI * 0.5);
      let base, liftOverBrow = 0;
      if (v < 0.34) {
        // Плавный мост от верхнего конца гривы между ушками — 0 щели!
        const f0 = v / 0.34;
        const vN = lerp(0.942, 0.980, f0);
        base = bodyNeckAt(vN, lerp(0.02, -0.05, f0) + s * 0.34, 0.002);
      } else {
        const f1 = (v - 0.34) / 0.66;
        const q = lerp(0.02, 0.36, f1);
        // Естественное плавное заострение чёлки к кончику (красивая каплевидная прядь на лбу!)
        const halfSpan = 0.44 * Math.pow(Math.max(0.04, 1 - f1), 0.78);
        const shiftRight = -0.04 - 0.28 * Math.pow(f1, 1.15);
        // Мягко перешагивает ПОВЕРХ кожаного налобника (q ≈ 0.18), не врезаясь в него!
        liftOverBrow = 0.0055 * bump(q - 0.185, 0.055);
        base = headAt(q, s * halfSpan + shiftRight, 0.003 + liftOverBrow);
      }
      const envV = smooth(0.0, 0.14, v) * Math.pow(Math.max(0.02, 1 - smooth(0.38, 1.0, v)), 0.85);
      const wv = Math.sin(s * 6.0 + v * 3.5);
      foreWave[j * (fNu + 1) + i] = wv;
      const lift = (0.020 * Math.pow(arch, 0.62) + 0.0020 * wv * arch) * envV;
      return V(base.x, base.y + lift, base.z + 0.005 * arch * smooth(0.22, 0.80, v));
    }, { uv: (u, v) => [u * 2.2, v], up: true });
    paintVertexColors(forelockGeo, (_u, vHair, _px, _py, _pz, idx) => {
      const w = foreWave[idx] * 0.5 + 0.5;
      const base = mixCol(colRoot, colTip, smooth(0.05, 0.90, vHair) * 0.78 + 0.14);
      return mixCol(base, colTip, w * 0.35);
    });

    // 4c. БЕЗУПРЕЧНЫЙ ЦЕЛЬНЫЙ ШЕЛКОВИСТЫЙ ХВОСТ ИЗ КРУПА (0 выемки, 0 трещин, 0 обрывов сверху!)
    const TAIL = [
      // [t,     x,     y,      z,     rx,     rUp,    rDn ]
      [0.00, 0.000, 0.628, -0.232, 0.025, 0.026, 0.025], // глубоко и касательно в крупе
      [0.14, 0.000, 0.646, -0.282, 0.027, 0.028, 0.027], // гладкий выход репицы без выемки
      [0.28, 0.000, 0.640, -0.330, 0.033, 0.035, 0.034], // высокая благородная дуга репицы
      [0.46, 0.000, 0.576, -0.370, 0.043, 0.044, 0.044], // пышное раскрытие каскада
      [0.66, 0.000, 0.466, -0.394, 0.046, 0.046, 0.047], // самая богатая шёлковая середина
      [0.84, 0.000, 0.350, -0.394, 0.032, 0.032, 0.033], // грациозное сужение
      [1.00, 0.000, 0.256, -0.380, 0.005, 0.005, 0.005], // шёлковый кончик над перекладиной
    ];
    const tailCrv = new THREE.CatmullRomCurve3(TAIL.map(q => V(q[1], q[2], q[3])), false, 'centripetal');
    const tailSteps = 42, tailRad = 32;
    const tailPts = tailCrv.getPoints(tailSteps);
    const tailT = tailPts.map((p, i) => tailPts[Math.min(tailSteps, i + 1)].clone().sub(tailPts[Math.max(0, i - 1)]).normalize());
    // Беспрерывный параллельный перенос фрейма (Bishop frame) — 0 переворотов и скручиваний!
    const tailUp = [], tailSide = [];
    {
      let N = V(0, 1, 0).addScaledVector(tailT[0], -tailT[0].y).normalize();
      for (let i = 0; i <= tailSteps; i++) {
        if (i > 0) N = N.clone().addScaledVector(tailT[i], -N.dot(tailT[i])).normalize();
        const B = tailT[i].clone().cross(N).normalize();
        tailUp.push(N.clone());
        tailSide.push(B);
      }
    }
    const tailProf = TAIL.map(q => [q[0], q[4], q[5], q[6]]);
    const tailWave = new Float32Array((tailRad + 1) * (tailSteps + 1));
    const tailCoreGeo = sheet(tailRad, tailSteps, (u, v, i, j) => {
      const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const [rx0, rUp0, rDn0] = curve(tailProf, v);
      // Гладкий монолитный выход репицы у крупа (v < 0.20), ниже — глубокие певучие скульптурные пряди-волны (0 трещин!)
      const fluteMask = smooth(0.18, 0.44, v) * smooth(1.0, 0.88, v);
      const wv = 0.65 * Math.sin(a * 7 + v * 2.6) + 0.35 * Math.cos(a * 14 - v * 1.9);
      tailWave[j * (tailRad + 1) + i] = wv;
      const flute = 1 + 0.145 * wv * fluteMask;
      const swayX = 0.008 * Math.sin(v * PI * 1.35) * smooth(0.24, 0.86, v);
      const rx = rx0 * flute;
      const ry = (ca >= 0 ? rUp0 : rDn0) * flute;
      return tailPts[j].clone()
        .addScaledVector(tailSide[j], sa * rx + swayX)
        .addScaledVector(tailUp[j], ca * ry);
    }, { uv: (u, v) => [u * 2.4, v] });
    ensureOutward(tailCoreGeo, row => tailPts[row], tailRad, Math.floor(tailSteps * 0.5));
    seamSmooth(tailCoreGeo, tailRad);
    paintVertexColors(tailCoreGeo, (_u, vHair, _px, _py, _pz, idx) => {
      const w = tailWave[idx] * 0.5 + 0.5;
      const base = mixCol(colRoot, colMid, smooth(0.08, 0.72, vHair));
      return mixCol(mixCol(base, colRoot, 0.24), colTip, w * smooth(0.16, 0.45, vHair) * 0.65);
    });

    // 4 мягких нижних кончика-пера (плотно выходят из нижней половины ядра хвоста без трещин — живая фактура кончиков!)
    const tailWisps = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.55;
      const ca = Math.cos(a), sa = Math.sin(a);
      const tSteps = 16, tRad = 8;
      const pts = [], norms = [];
      for (let j = 0; j <= tSteps; j++) {
        const q = j / tSteps;
        const vT = lerp(0.44, 1.0, q);
        const ti = Math.min(tailSteps, Math.round(vT * tailSteps));
        const [rx0, rUp0, rDn0] = curve(tailProf, vT);
        // Плотно прилегает к ядру (0 щели!) и чуть мягко расходится только на самых кончиках (q > 0.7)
        const radOut = lerp(0.68, 0.96, smooth(0.0, 0.55, q)) + 0.08 * smooth(0.65, 1.0, q);
        const swayX = 0.008 * Math.sin(vT * PI * 1.35) + 0.005 * Math.sin(q * PI + i * 2.1) * q;
        const p = tailPts[ti].clone()
          .addScaledVector(tailSide[ti], sa * rx0 * radOut + swayX)
          .addScaledVector(tailUp[ti], ca * (ca >= 0 ? rUp0 : rDn0) * radOut);
        p.y -= 0.015 * (i % 2) * q * q;
        pts.push(p);
        norms.push(tailSide[ti].clone().multiplyScalar(sa).addScaledVector(tailUp[ti], ca).normalize());
      }
      const T = pts.map((p, k) => pts[Math.min(tSteps, k + 1)].clone().sub(pts[Math.max(0, k - 1)]).normalize());
      const g = sheet(tRad, tSteps, (u, v, _i, j) => {
        const ang = u * TAU, c = Math.cos(ang), s = Math.sin(ang);
        const w = 0.014 * smooth(0.0, 0.30, v) * (1 - 0.82 * Math.pow(v, 1.9));
        const th = 0.0065 * smooth(0.0, 0.25, v) * (1 - 0.78 * Math.pow(v, 1.5));
        const dir = T[j];
        const N = norms[j].clone().addScaledVector(dir, -norms[j].dot(dir)).normalize();
        const B = dir.clone().cross(N).normalize();
        return pts[j].clone().addScaledVector(B, s * w).addScaledVector(N, c * th);
      }, { uv: (u, v) => [u, lerp(0.45, 1.0, v)] });
      ensureOutward(g, row => pts[row], tRad, Math.floor(tSteps * 0.5));
      seamSmooth(g, tRad);
      paintVertexColors(g, (_u, vH) => mixCol(colMid, colTip, smooth(0.45, 1.0, vH)));
      tailWisps.push(g);
    }

    kit.add('horseHair', [maneGeo, forelockGeo, tailCoreGeo, ...tailWisps]);

    // =========================================================================
    // 5. СТРОГАЯ РАДИАЛЬНАЯ СЛОИСТОСТЬ ПОПОНЫ, ГАЛУНА, ПОДПРУГИ, СЕДЛА И СТРЕМЯН
    // =========================================================================
    const BLANKET_V_CTR = 0.425, BLANKET_V_HALF = 0.180;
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
      const fold = (0.0030 * Math.sin(ww * 10.5 + Math.sign(uu) * 1.2) + 0.0016 * Math.cos(ww * 17.0)) * hang;
      p0.addScaledVector(n0, 0.0045 + extraOff);
      p0.x += Math.sign(uu) * (0.0085 * hang * hang + fold);
      p0.y -= 0.0055 * hang * hang;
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

    // Layer 1: бархатная попона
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

    // Layer 2: двойная замкнутая золотая кайма + 4 кисточки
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

    // Layer 3: ПЛОСКАЯ кожаная подпруга + открытые латунные пряжки (det = +1)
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

    // Layer 4: ЦЕЛЬНОЕ ЗАМКНУТОЕ ОБЪЁМНОЕ СТЁГАНОЕ СЕДЛО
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
      const cantle = 0.028 * Math.pow(Math.max(0, -wNorm), 2.15) * seatBand * smooth(0.25, 0.92, rad);
      const pommel = 0.021 * Math.pow(Math.max(0,  wNorm), 2.15) * seatBand * smooth(0.25, 0.92, rad);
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

    // Шнеллерные кожаные юбочки (skirts) сидят СТРОГО ПОВЕРХ saddlePt, а путлища выходят ровно ИЗ-ПОД них!
    const skirtGeos = [], stirrupStraps = [], stirrupMetals = [];
    for (const s of [-1, 1]) {
      const angSk = s > 0 ? 0.06 : PI - 0.06; // точно на w ≈ 0.06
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

      // Layer 5: ПЛОСКОЕ путлище выходит строго ИЗ-ПОД юбочки и скользит ПОВЕРХ крыла, ранта, попоны и золотой каймы!
      const p0 = pSkSurf.clone().addScaledVector(snSk, 0.0018); // прямо под юбочкой (0 протыкания кожи седла!)
      const pMidFlap = saddlePt(angSk, 0.80, true).addScaledVector(blanketNormal(uSk * 0.80, wSk * 0.80), 0.0028);
      const pWelt = saddlePt(angSk, 1.00, true).addScaledVector(blanketNormal(uSk, wSk), 0.0048);
      const wStrap = wSk;
      const pBlkMid = blanketPt(s * 0.78, wStrap, 0.0185);
      const pBlkEdge = blanketPt(s * 0.97, wStrap, 0.0155);
      const xHang = pBlkEdge.x + s * 0.0045, zHang = pBlkEdge.z;
      const pFoot = V(xHang, 0.412, zHang);

      const strapCrv = new THREE.CatmullRomCurve3([p0, pMidFlap, pWelt, pBlkMid, pBlkEdge, pFoot], false, 'centripetal').getPoints(20);
      stirrupStraps.push(flatStrap(strapCrv.map(pt => ({ p: pt, n: V(s, 0.14, 0).normalize() })), 0.0095, 0.0028, { uvScale: [1, 8] }));

      const syTop = 0.412, syFoot = 0.382;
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

    // Латунные обойные гвоздики ровно на поверхности задней луки
    const saddleStuds = [];
    for (let i = -5; i <= 5; i++) {
      const ang = -PI * 0.5 + (i / 5) * 0.72;
      const p = saddlePt(ang, 0.86, true);
      const [uE, wE] = saddleBoundaryUW(ang);
      p.addScaledVector(blanketNormal(uE * 0.86, wE * 0.86), 0.0008);
      saddleStuds.push(ball(0.0033, [p.x, p.y, p.z], 8));
    }

    // =========================================================================
    // 6. ИЗЯЩНАЯ ПЛОСКАЯ КОЖАНАЯ УЗДЕЧКА, ЛАТУННЫЕ РОЗЕТКИ, ТРЕНЗЕЛЬ И ПОВОДЬЯ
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
    // Затылочный ремень (crownpiece) — чисто огибает затылок позади ушек от розетки до розетки
    {
      const samp = [];
      for (let i = 0; i <= 18; i++) {
        const a = lerp(-1.36, 1.36, i / 18);
        const q = 0.112 + 0.046 * smooth(0.50, 1.36, Math.abs(a));
        samp.push({ p: headAt(q, a, bridleOff + 0.0010), n: headNormal(q, a) });
      }
      bridleStraps.push(flatStrap(samp, 0.0076, 0.0024, { closed: false, uvScale: [1, 10] }));
    }
    // Подбородный ремень (throatlatch) — непрерывная мягкая петля под горлом от розетки до розетки
    // строго СНАРУЖИ нижнего края ганаша (y = 0.833) и передней линии шеи (z = 0.336) — 0 обрывов и 0 врезаний!
    {
      const tlCtrl = [
        headAt(0.160, -1.36, bridleOff + 0.0012),    // правая латунная розетка (-X)
        headAt(0.215, -1.96, bridleOff + 0.0045),    // чисто огибает правый ганаш снаружи
        V(-0.044, 0.844, 0.334),                     // мягкий спуск точно под правым краем ганаша
        V(-0.024, 0.822, 0.346),                     // плавный переход под горловую впадину
        V( 0.000, 0.816, 0.352),                     // свободная естественная петля под горлом (ниже ганаша и перед шеей!)
        V( 0.024, 0.822, 0.346),                     // плавный симметричный подъём
        V( 0.044, 0.844, 0.334),                     // под левым краем ганаша
        headAt(0.215,  1.96, bridleOff + 0.0045),    // чисто огибает левый ганаш снаружи
        headAt(0.160,  1.36, bridleOff + 0.0012),    // левая латунная розетка (+X)
      ];
      const tlPts = new THREE.CatmullRomCurve3(tlCtrl, false, 'centripetal').getPoints(30);
      const tlSamp = tlPts.map((pt, i) => {
        const f = i / 30;
        const side = f < 0.5 ? -1 : 1;
        const mid = Math.sin(f * PI);
        const n = V(side * (1 - 0.88 * mid), -0.78 * mid, 0.50 * mid + 0.12).normalize();
        return { p: pt, n };
      });
      bridleStraps.push(flatStrap(tlSamp, 0.0066, 0.0022, { closed: false, uvScale: [1, 10] }));
    }
    // Налобник (browband) — от розетки до розетки
    {
      const samp = [];
      for (let i = 0; i <= 14; i++) {
        const a = lerp(-1.35, 1.35, i / 14);
        const q = 0.160 + 0.034 * Math.cos(a * 0.92);
        samp.push({ p: headAt(q, a, bridleOff + 0.0012), n: headNormal(q, a) });
      }
      bridleStraps.push(flatStrap(samp, 0.0076, 0.0024, { closed: false, uvScale: [1, 10] }));
    }
    // Нащёчные ремни — от височных розеток точно к трензельным кольцам
    for (const s of [-1, 1]) {
      const kPts = [[0.155, 1.37], [0.29, 1.48], [0.47, 1.50], [0.67, 1.56], [0.81, 1.78]];
      const resampled = new THREE.CatmullRomCurve3(kPts.map(([q, a]) => headAt(q, s * a, bridleOff + 0.0006)), false, 'centripetal').getPoints(18);
      const samp = resampled.map((pt, idx) => {
        const f = idx / 18;
        return { p: pt, n: headNormal(lerp(0.155, 0.81, f), s * lerp(1.37, 1.78, f)) };
      });
      bridleStraps.push(flatStrap(samp, 0.0072, 0.0024, { closed: false, uvScale: [1, 10] }));
    }

    // Поводья: мягкая естественная дуга, чисто скользящая ПОВЕРХ выпуклости гривы на -X (0 провалов в гриву!) и лежащая на холке!
    {
      const reinCtrl = [
        headAt(0.81, -1.78, 0.005),       // правое трензельное кольцо (-X)
        bodyNeckAt(0.89, -1.42, 0.038),   // чисто ПОВЕРХ верхней части гривы (-X)
        bodyNeckAt(0.81, -1.04, 0.044),   // чисто ПОВЕРХ самой выпуклой середины гривы (-X)
        bodyNeckAt(0.73, -0.68, 0.034),   // чисто ПОВЕРХ нижней волны гривы!
        bodyNeckAt(0.688, -0.38, 0.012),  // плавно спускается на холку позади гривы, впереди попоны
        bodyNeckAt(0.672,  0.00, 0.0040), // естественно лежит на гребне холки (0 парения!)
        bodyNeckAt(0.688,  0.46, 0.008),  // гладкий левый бок шеи (+X)
        bodyNeckAt(0.79,  1.15, 0.012),
        bodyNeckAt(0.89,  1.42, 0.012),
        headAt(0.81,  1.78, 0.005),       // левое трензельное кольцо (+X)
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

    kit.add('hide', [girthStrap, ...stirrupStraps, ...bridleStraps], tackCol);

    const bridleMetals = [];
    for (const s of [-1, 1]) {
      const bitP = headAt(0.81, s * 1.78, 0.0045);
      const browP = headAt(0.162, s * 1.36, 0.0046);
      const browN = headNormal(0.162, s * 1.36);
      const rosQ = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), browN);
      const rosGeo = lathe([[0, 0], [0.0080, 0], [0.0076, 0.0018], [0.0052, 0.0036], [0, 0.0046]], 14);
      rosGeo.applyMatrix4(new THREE.Matrix4().compose(browP, rosQ, V(1, 1, 1)));
      bridleMetals.push(
        put(new THREE.TorusGeometry(0.0115, 0.0022, 7, 20), [bitP.x, bitP.y - 0.003, bitP.z], [0, PI * 0.5, 0]),
        rosGeo,
      );
    }
    kit.add('metal', [...saddleStuds, ...buckleMetals, ...stirrupMetals, ...bridleMetals], BRASS);

    // =========================================================================
    // 7. ПОЛОЗЬЯ КАЧАЛКИ (точная парабола y_bot(z) = 0.012 + 0.20 * z^2)
    // =========================================================================
    const rail = [];
    const railH = zPos => 0.056 + 0.012 * Math.pow(Math.max(0, (Math.abs(zPos) - 0.45) / 0.11), 2);
    for (const s of [-1, 1]) {
      const cx = s * 0.118;
      rail.push(
        sheet(1, 38, (u, v) => { const zz = (v - 0.5) * 1.12, y = 0.012 + zz * zz * 0.20; return V(cx + (u - 0.5) * 0.034, y + railH(zz), zz); }, { up: true }),
        sheet(1, 38, (u, v) => { const zz = (v - 0.5) * 1.12, y = 0.012 + zz * zz * 0.20; return V(cx + 0.017, y + u * railH(zz), zz); }),
        sheet(1, 38, (u, v) => { const zz = (0.5 - v) * 1.12, y = 0.012 + zz * zz * 0.20; return V(cx - 0.017, y + u * railH(zz), zz); }),
        sheet(1, 38, (u, v) => { const zz = (0.5 - v) * 1.12, y = 0.012 + zz * zz * 0.20; return V(cx + (u - 0.5) * 0.034, y, zz); }),
        put(plane(0.034, railH(0.56), 0, 0, 0, false), [cx, 0.012 + 0.56 * 0.56 * 0.20 + railH(0.56) * 0.5,  0.56], [0, 0, 0]),
        put(plane(0.034, railH(0.56), 0, 0, 0, false), [cx, 0.012 + 0.56 * 0.56 * 0.20 + railH(0.56) * 0.5, -0.56], [0, PI, 0]),
      );
    }
    for (const zz of [Z_REAR, -0.13, 0.15, Z_FRONT]) {
      rail.push(bar(0.270, 0.020, 0.064, [0, 0.074 + zz * zz * 0.20, zz], [0, 0, 0], 0.005));
    }
    kit.add('rockerWood', rail, C('#5b7466'));
  });
}

/** Живая лошадка-качалка: математически точное качение параболических полозьев по полу БЕЗ проскальзывания и БЕЗ единого миллиметра провала в пол! */
export function rockingHorseLive(R, { onCreak, materials = null } = {}) {
  const k = new Kit();
  rockingHorse(k, 0, 0, 0);
  const horseMats = materials ?? new Proxy(horseCoatMaterials(), { get: (t, key) => t[key] ?? R[key] });
  const g = k.build('лошадка', horseMats);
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
      outEye.set(-leanSide * .25, 1.155 - Math.abs(lean) * .14, -.11 + lean * .50).applyMatrix4(pivot.matrixWorld);
      outLook.set(0, .92 - lean * .30, 1.55).applyMatrix4(pivot.matrixWorld);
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
