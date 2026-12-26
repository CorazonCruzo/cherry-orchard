// Дореволюционная резная деревянная детская кровать конца XIX века (в духе Абрамцева / Поленова / Мелихова),
// пухлые подушки без центрального полюсного залома, натуральный текстиль в цветовой триаде Матюшина (Зорвед, IV тетрадь)
// и тёплые игрушки эпохи на кровати: антикварный плюшевый мишка 1900-х, льняной зайчик и раскрытая книга сказок.
import * as THREE from 'three';
import { occupy } from './plan.js';
import { Kit, C, bar, fielded, plane, onSheet, lathe, put, tube, sheet, sawn, V, TAU, lerp } from './kit.js';
import { AT } from './textures.js';

const PI = Math.PI;
const clamp01 = x => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Точное расположение кровати в детской (стены: x0 = -7.36, z1 = 6.56; плинтусы: x = -7.340, z = 6.540).
// При ry = PI:
//   - западный край (local_x = +0.478) -> world_x = -6.80 - 0.478 = -7.278 (+6.2 см запаса до плинтуса -7.340!)
//   - южный край изголовья (local_z = -0.89) -> world_z = 5.60 + 0.89 = 6.490 (+5.0 см запаса до плинтуса 6.540!)
// Ни один миллиметр кровати или текстиля не входит в стены!
export const BED_AT = [-6.80, 0, 5.60];
export const BED_RY = PI;

// Палитра по «Справочнику по цвету» М. В. Матюшина (Зорвед, IV тетрадь, табл. 25, 26, 27, 30-2):
// Среда (обои/пол): тёплая слоновая кость и серо-голубая полоса;
// Основной (дерево кровати): медовый антикварный орех / карельская берёза;
// Сцепляющий (текстиль и ленты): пыльный серо-голубой селадон (#8ca1a4) + сухая роза/мумия (#c08d87) + небелёный вологодский лён (#f0e8d8).
const WOOD_MAIN  = C('#b8885a');
const WOOD_PANEL = C('#a27348');
const WOOD_CARVE = C('#c89a6b');
const BRASS      = C('#cca962');

/**
 * Поворотная точёная стойка кровати (лёгкая 14-гранная токарная форма с латунным башмачком,
 * квадратным узлом крепления царг и резным деревянным жёлудем-навершием).
 */
function bedPost(kit, x, z, topY) {
  // Латунный башмачок-наконечник ножки на полу (y = 0..0.032)
  kit.add('metal', put(lathe([
    [.013, 0], [.016, .010], [.018, .026], [.017, .034],
  ], 12), [x, 0, z]), BRASS);

  // Нижняя точёная ножка-балясина (y = 0.032..0.245)
  kit.add('wood', put(lathe([
    [.017, .032], [.015, .055], [.024, .115], [.028, .175], [.022, .225], [.025, .248],
  ], 14), [x, 0, z]), WOOD_MAIN);

  // Квадратный столярный блок для чистого безщелевого стыка с царгами (y = 0.245..0.415)
  kit.add('wood', bar(.054, .172, .054, [x, .331, z], [0, 0, 0], .004), WOOD_MAIN);

  // Верхняя точёная колонка с усадебными колечками (y = 0.415..topY)
  const h = topY - .415;
  kit.add('wood', put(lathe([
    [.025, 0], [.029, .016], [.023, .036], [.025, h * .45],
    [.023, h * .82], [.029, h * .89], [.021, h * .95], [.026, h],
  ], 14), [x, .415, z]), WOOD_MAIN);

  // Тонкий латунный поясок у основания навершия
  kit.add('metal', put(lathe([
    [.022, 0], [.026, .006], [.021, .014],
  ], 14), [x, topY, z]), BRASS);

  // Резная деревянная шишка-жёлудь навершия
  kit.add('wood', put(lathe([
    [.019, .012], [.029, .030], [.031, .050], [.024, .072], [.010, .090], [0, .096],
  ], 14), [x, topY, z]), WOOD_CARVE);
}

/** Тонкая точёная балясина-веретено для ажурных просветов спинки (10 граней — легко и изящно!). */
function spindle(kit, x, z, y0, y1) {
  const h = y1 - y0;
  kit.add('wood', put(lathe([
    [.010, 0], [.012, h * .08], [.008, h * .18], [.013, h * .50],
    [.008, h * .82], [.012, h * .92], [.010, h],
  ], 10), [x, y0, z]), WOOD_CARVE);
}

/** Удобная обёртка над sawn(): принимает массив 2D-точек [[x, y], …] и выдавливает симметрично по Z на depth. */
function sawnPts(pts, depth) {
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  sh.closePath();
  return sawn(sh, depth);
}

/** Резное фигурное навершие спинки (мягкая неорусская / усадебная арка-кокошник с плавными плечиками). */
function carvedArch(halfW, yBase, archH, thickness, steps = 22) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = t * 2 - 1; // -1 .. +1
    const x = u * halfW;
    // Благородная плавная S-арка (выше в центре, с мягкими волнистыми «ушками» у стоек)
    const au = Math.abs(u);
    const centerBell = Math.pow(Math.cos(au * PI * .5), 1.45);
    const ear = .14 * Math.exp(-Math.pow((au - .78) / .16, 2));
    const y = yBase + archH * (centerBell + ear);
    pts.push([x, y]);
  }
  pts.push([halfW, yBase - .036], [-halfW, yBase - .036]);
  return sawnPts(pts, thickness);
}

/** Скульптурная резная розетка-медальон в центре изголовья (деликатный барельеф, минимум треугольников). */
function carvedMedallion(kit, x, y, z) {
  kit.at([x, y, z], 0, () => {
    // Резной овальный ободок
    kit.add('wood', put(new THREE.TorusGeometry(.058, .0085, 7, 20), [0, 0, .018], [0, 0, 0], [1.45, .82, .55]), WOOD_CARVE);
    // Внутренний резной цветочек-листочек (6 лепестков)
    const petals = [put(new THREE.SphereGeometry(.016, 10, 8), [0, 0, .022], [0, 0, 0], [1.1, .9, .45])];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      petals.push(put(
        new THREE.SphereGeometry(.014, 8, 6),
        [Math.cos(a) * .038, Math.sin(a) * .022, .020],
        [0, 0, a],
        [1.55, .62, .38],
      ));
    }
    kit.add('wood', petals, WOOD_CARVE);
  });
}

/**
 * Пышная мягкая пуховая подушка на ДЕКАРТОВОЙ сетке (u, v ∈ [-1, 1] × [-1, 1]):
 * 0 центрального полюсного залома, естественный мягкий объём пуха, деликатная просадка от тяжести
 * и благородная плоская оксфордская окантовка (ушки-бортик) с тонким кантом по шву!
 */
function cartesianPillow(kit, p, rot, {
  w = .56, d = .38, h = .074, flange = .034,
  tone = '#f5f0e4', pipeTone = '#e7decb', bin = 'cloth', seed = 0,
} = {}) {
  kit.tilt(p, rot, () => {
    const hw = w * .5, hd = d * .5;
    const pillowPt = (u, v, sign) => {
      // u, v ∈ [-1, 1]
      const r2 = u * u + v * v;
      // Мягкие слегка вытянутые уголки подушки
      const cornerFlare = 1 + .048 * (u * u) * (v * v);
      const px = u * hw * cornerFlare;
      const pz = v * hd * cornerFlare;
      // Суперэллиптический купол: абсолютно гладкий в центре, пышный по площади, мягко сходящийся к шву!
      const edgeX = Math.max(0, 1 - Math.pow(Math.abs(u), 3.1));
      const edgeZ = Math.max(0, 1 - Math.pow(Math.abs(v), 3.1));
      const dome = Math.pow(edgeX * edgeZ, .54);
      // Пух чуть тяжелее и полнее в нижней половине подушки (+v)
      const slump = 1 + .15 * v * (1 - .35 * Math.abs(v));
      // Деликатная уютная ложбинка от головы (мягкая, без радиальных полос!)
      const dimple = 1 - (sign > 0 ? .095 : .03) * Math.exp(-2.8 * r2);
      // Едва заметные живые складки ткани к уголкам
      const fold = .0032 * Math.sin(u * 4.2 + v * 2.8 + seed) * dome;
      const py = sign * h * dome * slump * dimple + fold;
      return V(px, py, pz);
    };

    const topGeo = sheet(20, 14, (s, t) => pillowPt(s * 2 - 1, t * 2 - 1, 1), {
      uv: (s, t) => [s, t], up: true,
    });
    const botGeo = sheet(16, 10, (s, t) => pillowPt(s * 2 - 1, t * 2 - 1, -1), {
      uv: (s, t) => [s, t],
    });
    kit.add(bin, [topGeo, botGeo], bin === 'bedThrow' ? null : C(tone));

    // Точный обход декартова периметра (u, v ∈ [-1, 1]) — кант и оксфордский бортик совпадают с краем подушки до 0.0 мм!
    const perimUV = [];
    const M = 10;
    for (let i = 0; i < M; i++) perimUV.push([lerp(-1, 1, i / M), -1]);
    for (let i = 0; i < M; i++) perimUV.push([1, lerp(-1, 1, i / M)]);
    for (let i = 0; i < M; i++) perimUV.push([lerp(1, -1, i / M), 1]);
    for (let i = 0; i < M; i++) perimUV.push([-1, lerp(1, -1, i / M)]);

    const edgePt = (u, v, push = 0) => {
      const flare = 1 + .048 * (u * u) * (v * v);
      const nlen = Math.hypot(u, v) || 1;
      const cPush = push + .0060 * (u * u) * (v * v);
      return [u * hw * flare + (u / nlen) * cPush, 0, v * hd * flare + (v / nlen) * cPush];
    };
    const perim = perimUV.map(([u, v]) => edgePt(u, v, .0042));
    kit.add('cloth', tube(perim, .0058, 6, { closed: true }), C(pipeTone));

    // Мягкий плоский оксфордский бортик (ушки наволочки) точно по тому же декартову периметру (замкнут без щели!)
    if (flange > 0) {
      const Np = perimUV.length;
      const fr = sheet(Np, 3, (s, t) => {
        const fi = s * Np;
        const i0 = Math.floor(fi) % Np, i1 = (i0 + 1) % Np, f = fi - Math.floor(fi);
        const u = lerp(perimUV[i0][0], perimUV[i1][0], f);
        const v = lerp(perimUV[i0][1], perimUV[i1][1], f);
        const [bx, , bz] = edgePt(u, v, .0020);
        // Мягкое скругление ушков на углах (чуть короче по диагонали, без острых шипов)
        const nlen = Math.hypot(u, v) || 1;
        const cornerSoft = 1 - .14 * (u * u) * (v * v);
        const wave = .0030 * Math.sin(s * TAU * 8 + seed) * t - .009 * t * t;
        return V(bx + (u / nlen) * flange * cornerSoft * t, wave, bz + (v / nlen) * flange * cornerSoft * t);
      }, { uv: (s, t) => [s * 3.5, t], up: true });
      kit.add('cloth', fr, C(tone));
    }
  });
}

/**
 * Старинный плюшевый мишка 1900-х (в духе раннего Штайфа / московской усадебной игрушки):
 * тёплый золотисто-охристый мохер, светлая мордочка и ладошки, вышитый носик, стеклянные глазки
 * и пыльно-бирюзовый шёлковый бант (сцепляющий цвет Зорведа!). Сидит уютно, прислонившись к подушкам.
 */
function antiqueTeddyBear(kit, p, rot) {
  kit.tilt(p, rot, () => {
    const fur   = C('#b68450');
    const buff  = C('#dfd0b3');
    const nose  = C('#362218');
    const eye   = C('#161311');
    const rib   = C('#6d8c8b'); // пыльный селадон-бирюза (сцепляющий Зорведа)

    // Плюшевое грушевидное туловище с лёгким винтажным горбиком на спинке (лёгкая гладкая топология!)
    kit.add('cloth', [
      put(lathe([
        [0, 0], [.054, .008], [.076, .036], [.078, .078], [.068, .122], [.052, .156], [.032, .172], [0, .178],
      ], 14), [0, 0, 0], [-.14, 0, 0], [1.0, 1.0, .92]),
      put(new THREE.SphereGeometry(.054, 12, 8), [0, .076, .032], [0, 0, 0], [.82, 1.02, .72]),
    ], fur);
    kit.add('cloth', put(new THREE.SphereGeometry(.044, 10, 8), [0, .074, .048], [0, 0, 0], [.76, .92, .45]), buff);

    // Округлая плюшевая голова, чуть наклонённая набок с тёплым выражением
    kit.tilt([0, .212, .012], [.12, .14, -.10], () => {
      kit.add('cloth', [
        put(new THREE.SphereGeometry(.056, 14, 10), [0, 0, 0], [0, 0, 0], [1.02, .96, 1.04]),
        put(new THREE.SphereGeometry(.021, 9, 7), [-.044, .040, -.004], [0, .25, .40], [1.0, 1.0, .52]),
        put(new THREE.SphereGeometry(.021, 9, 7), [ .044, .040, -.004], [0, -.25, -.40], [1.0, 1.0, .52]),
      ], fur);
      kit.add('cloth', [
        put(new THREE.SphereGeometry(.028, 10, 8), [0, -.012, .048], [.12, 0, 0], [.92, .78, 1.15]),
        put(new THREE.SphereGeometry(.012, 7, 5), [-.044, .040, .003], [0, .25, .40], [1.0, 1.0, .35]),
        put(new THREE.SphereGeometry(.012, 7, 5), [ .044, .040, .003], [0, -.25, -.40], [1.0, 1.0, .35]),
      ], buff);
      kit.add('china', [
        put(new THREE.SphereGeometry(.0065, 8, 6), [-.021, .012, .048]),
        put(new THREE.SphereGeometry(.0065, 8, 6), [ .021, .012, .048]),
      ], eye);
      kit.add('cloth', [
        put(new THREE.SphereGeometry(.0095, 8, 6), [0, -.004, .076], [0, 0, 0], [1.22, .78, .72]),
        tube([[0, -.010, .075], [0, -.021, .072]], .0024, 5),
        tube([[-.012, -.022, .068], [0, -.021, .072], [.012, -.022, .068]], .0022, 5, { steps: 5 }),
      ], nose);
    });

    // Шарнирные плюшевые лапки (ручки мягко опущены вперёд, ножки расслабленно раскинуты на одеяле!)
    for (const s of [-1, 1]) {
      kit.add('cloth', tube([
        [s * .058, .138, .004],
        [s * .088, .106, .034],
        [s * .078, .068, .068],
      ], .021, 7, { steps: 6 }), fur);
      kit.add('cloth', put(new THREE.SphereGeometry(.020, 8, 6), [s * .076, .062, .072], [0, 0, 0], [.92, 1.08, .92]), fur);
      kit.add('cloth', put(new THREE.SphereGeometry(.014, 7, 5), [s * .068, .060, .076], [0, s * .4, 0], [.65, .95, .45]), buff);

      kit.add('cloth', tube([
        [s * .044, .034, .022],
        [s * .068, .032, .092],
        [s * .082, .034, .148],
      ], .025, 8, { steps: 6 }), fur);
      kit.add('cloth', put(new THREE.SphereGeometry(.027, 8, 6), [s * .086, .038, .158], [.15, s * .25, 0], [.85, 1.22, .72]), fur);
      kit.add('cloth', put(new THREE.SphereGeometry(.021, 8, 6), [s * .089, .038, .172], [.15, s * .25, 0], [.78, 1.12, .35]), buff);
    }

    // Шёлковая ленточка и мягкий бант на шее
    kit.add('cloth', [
      put(new THREE.TorusGeometry(.044, .0065, 5, 14), [0, .162, .006], [PI * .52, 0, 0], [1.0, .92, 1.0]),
      put(new THREE.SphereGeometry(.012, 7, 5), [0, .158, .048]),
      put(new THREE.SphereGeometry(.024, 8, 6), [-.024, .156, .048], [0, .25, .28], [1.35, .62, .38]),
      put(new THREE.SphereGeometry(.024, 8, 6), [ .024, .156, .048], [0, -.25, -.28], [1.35, .62, .38]),
      tube([[-.006, .152, .048], [-.020, .124, .058], [-.028, .100, .062]], .0055, 5, { steps: 4 }),
      tube([[ .006, .152, .048], [ .018, .122, .059], [ .024, .098, .064]], .0055, 5, { steps: 4 }),
    ], rib);
  });
}

/**
 * Тряпичный льняной зайчик ручной работы (небелёный лён, мягкие длинные висячие ушки с пыльно-розовой подкладкой
 * и приглушённый серо-голубой воротничок-жилетик) — лежит расслабленно на пуховом одеяле, мордочкой к комнате!
 */
function linenBunny(kit, p, rot) {
  kit.tilt(p, rot, () => {
    const flax  = C('#ebe2cf');
    const inner = C('#ca9a94');
    const vest  = C('#687c8a');
    const dark  = C('#2c221d');

    // Мягкое тельце (лежит вдоль Z, мордочка к -z, хвостик к +z)
    kit.add('cloth', [
      put(new THREE.SphereGeometry(.047, 12, 8), [0, .034, .022], [0, 0, 0], [.92, .74, 1.44]),
      put(new THREE.SphereGeometry(.038, 12, 8), [0, .054, -.058], [.14, .12, -.06], [.94, .92, 1.12]),
      put(new THREE.SphereGeometry(.016, 8, 6), [0, .036, .090]),
      tube([[-.032, .026, -.016], [-.056, .016, -.036], [-.066, .014, -.060]], .012, 6, { steps: 5 }),
      tube([[ .032, .026, -.014], [ .054, .020, -.004], [ .046, .015,  .030]], .012, 6, { steps: 5 }),
      tube([[-.026, .022,  .060], [-.044, .016,  .106], [-.046, .014,  .134]], .013, 6, { steps: 5 }),
      tube([[ .026, .022,  .060], [ .036, .018,  .102], [ .024, .014,  .132]], .013, 6, { steps: 5 }),
    ], flax);

    // Аккуратный льняной жилетик строго облегает середину туловища вдоль Z (0 выступов и перекосов!)
    kit.add('cloth', put(lathe([
      [.036, -.026], [.045, -.006], [.047, .020], [.044, .048], [.037, .062],
    ], 14), [0, .034, 0], [PI * .5, 0, 0], [.96, 1.0, .78]), vest);
    // Тонкий кружевной воротничок на шее зайчика
    kit.add('cloth', put(new THREE.TorusGeometry(.026, .0055, 5, 14), [0, .045, -.026], [.25, 0, 0]), C('#f7f2e8'));

    // Два длинных мягких висячих льняных ушка
    const ear = (side, sweepZ, droopY) => {
      const outerEar = sheet(6, 8, (u, v) => {
        const w = .018 * Math.sin(Math.pow(v, .65) * PI) + .004 * (1 - v);
        const s = (u * 2 - 1);
        const ex = side * (.018 + .026 * v + .018 * Math.sin(v * PI)) + s * w;
        const ey = .074 + .022 * Math.sin(v * PI * .7) - droopY * v * v + .004 * (1 - s * s);
        const ez = -.054 + sweepZ * v + .010 * Math.sin(v * PI);
        return V(ex, ey, ez);
      }, { up: true });
      const innerEar = sheet(5, 7, (u, v) => {
        const w = .011 * Math.sin(Math.pow(v, .65) * PI);
        const s = (u * 2 - 1);
        const ex = side * (.018 + .026 * v + .018 * Math.sin(v * PI)) + s * w;
        const ey = .071 + .022 * Math.sin(v * PI * .7) - droopY * v * v - .002;
        const ez = -.054 + sweepZ * v + .010 * Math.sin(v * PI);
        return V(ex, ey, ez);
      }, { up: true });
      kit.add('cloth', outerEar, flax);
      kit.add('cloth', innerEar, inner);
    };
    ear(-1,  .100, .050);
    ear( 1,  .052, .058);

    kit.add('cloth', put(new THREE.SphereGeometry(.0055, 7, 5), [-.004, .050, -.100], [0, 0, 0], [1.2, .8, .7]), inner);
    kit.add('china', [
      put(new THREE.SphereGeometry(.0038, 7, 5), [-.019, .060, -.088]),
      put(new THREE.SphereGeometry(.0038, 7, 5), [ .014, .062, -.090]),
    ], dark);
  });
}

/** Раскрытая книга русских сказок (в духе изданий Билибина 1901–1903 гг.) с бордовой обложкой и ленточкой-закладкой. */
function fairyTaleBook(kit, p, rot) {
  kit.tilt(p, rot, () => {
    kit.add('hide', bar(.308, .005, .212, [0, .0025, 0], [0, 0, 0], .0015), C('#6d2b33'));
    const page = sd => sheet(10, 4, (u, v) => {
      const q = sd < 0 ? 1 - u : u;
      const arch = .005 + .018 * Math.sin(Math.min(1, q * 1.85) * PI * .58) * (1 - q * .70);
      return V(sd * q * .146, arch, (v - .5) * .198);
    }, { uv: (u, v) => [sd < 0 ? u * .5 : .5 + u * .5, 1 - v], up: true });
    kit.add('print', [page(-1), page(1)].map(g => onSheet(g, AT.spread)));
    // Шёлковая закладка лежит строго в ложбинке корешка и изящно свисает за нижний обрез страниц!
    kit.add('cloth', tube([
      [.001, .007, -.094],
      [.003, .007,  .000],
      [.008, .007,  .096],
      [.022, .002,  .140],
    ], .0030, 5, { steps: 8 }), C('#943742'));
  });
}

/**
 * Полная сборка резной деревянной кровати детской, 3 мягких подушек и 3 старинных игрушек на одеяле.
 * Совместима с хуком onPart(name, fn) для экспорта в Blender и веб-инспектора!
 */
export function buildNurseryBed(kit, onPart = null) {
  const [x, y0, z] = BED_AT;
  const ry = BED_RY;
  const part = (name, fn) => (onPart ? onPart(name, fn) : fn(kit));

  // Регистрируем габарит в карте мебели (для обхода и мягкой тени floorAO)
  occupy(x, z, .98, 1.80, { ry, y0: .22, y1: .62 });

  const W = .90, L = 1.72;
  const Z_DUV0 = -L / 2 + .58; // -0.28 (сразу перед подушками)
  const Z_DUV1 =  L / 2 - .03; // +0.83 (чисто внутри деревянного изножья!)

  // Позиции игрушек на поверхности одеяла (при ry = PI: -x к комнате, +x к стене, -z к изголовью, +z к изножью!)
  const BEAR_X = -.15, BEAR_Z = -.10;
  const BUNNY_X = .09, BUNNY_Z = .10;
  const BOOK_X = -.08, BOOK_Z = .49;

  // Единая функция высоты верха пухового одеяла
  const duvetTopY = (px, pz) => {
    const v = clamp01((pz - Z_DUV0) / (Z_DUV1 - Z_DUV0));
    const sx = clamp01(Math.abs(px) / .425);
    const endEnv = Math.sin(v * PI * .86 + .16);
    const puff = .082 * (1 - .36 * Math.pow(sx, 2.5)) * endEnv;
    const billow = .010 * Math.sin(v * 5.8 + .5) * Math.cos(sx * 2.1)
                 + .005 * Math.sin(px * 9.5 + v * 7.0) * (1 - .4 * sx);
    // Деликатные мягкие вмятинки в пухе строго под весом мишки и зайчика
    const dBear  = -.005 * Math.exp(-(((px - BEAR_X) / .14) ** 2 + ((pz - BEAR_Z) / .16) ** 2));
    const dBunny = -.004 * Math.exp(-(((px - BUNNY_X) / .12) ** 2 + ((pz - BUNNY_Z) / .14) ** 2));
    const footTuck = -.042 * smooth(.88, 1.0, v);
    return .512 + puff + billow + dBear + dBunny + footTuck;
  };

  // Точная высота самого верхнего слоя текстиля (одеяло / отворот простыни / мережка / тканый плед) в точке (px, pz)
  const beddingTopY = (px, pz) => {
    const s = clamp01((px + .425) / .85) * 1.42 - .66;
    let y = duvetTopY(px, pz);
    // Отворот простыни: zz ∈ [Z_DUV0 - 0.03, Z_DUV0 + 0.15 + 0.012*sin(s*2.4)]
    const tdEnd = Z_DUV0 + .15 + .012 * Math.sin(s * 2.4);
    const tdStart = Z_DUV0 - .03;
    if (pz >= tdStart && pz <= tdEnd) {
      const vt = clamp01((pz - tdStart) / (tdEnd - tdStart));
      y = Math.max(y, duvetTopY(px, Math.max(Z_DUV0, pz)) + .007 + .008 * Math.sin(vt * PI));
    }
    // Селадоновая мережка у края отворота
    const hem0 = Z_DUV0 + .126 + .012 * Math.sin(s * 2.4);
    if (pz >= hem0 - .004 && pz <= hem0 + .018) {
      y = Math.max(y, duvetTopY(px, Math.max(Z_DUV0, pz)) + .017);
    }
    // Тканый плед Зорвед: zz ∈ [0.24 + wave, 0.76 + wave]
    const thOff = .020 * Math.sin(s * 2.3 + .4);
    const th0 = .24 + thOff, th1 = .76 + thOff;
    if (pz >= th0 - .005 && pz <= th1 + .005) {
      const vt = clamp01((pz - th0) / (th1 - th0));
      let ty = duvetTopY(px, Math.min(Z_DUV1 - .01, pz)) + .014;
      if (s > -.64 && s < .74) {
        ty += .006 * Math.sin(vt * PI) + .005 * Math.sin(vt * 9.0 + s * 3.0);
      }
      y = Math.max(y, ty);
    }
    return y;
  };

  // ── 1. Резная деревянная кровать + матрас + пуховое одеяло + плед Зорвед ──
  part('Bed', k => k.at([x, y0, z], ry, () => {
    // 4 точёные резные угловые стойки с латунными башмачками и деревянными навершиями
    for (const s of [-1, 1]) {
      bedPost(k, s * W / 2, -L / 2, 1.06); // высокое изголовье
      bedPost(k, s * W / 2,  L / 2,  .74); // изящное изножье
    }

    // Резное изголовье (local_z = -L/2)
    {
      const zz = -L / 2;
      // Нижняя и верхняя горизонтальные обвязки
      k.add('wood', [
        bar(W - .04, .086, .040, [0, .338, zz], [0, 0, 0], .004),
        bar(W - .04, .054, .040, [0, .815, zz], [0, 0, 0], .004),
      ], WOOD_MAIN);
      // Резное арочное навершие изголовья (пик до y = 1.18 м)
      k.add('wood', put(carvedArch(W / 2 - .015, .845, .335, .034, 24), [0, 0, zz]), WOOD_MAIN);
      // Тонкий резной валик по верхнему контуру арки
      const crestPts = [];
      for (let i = 0; i <= 20; i++) {
        const u = (i / 20) * 2 - 1, au = Math.abs(u);
        const yy = .845 + .335 * (Math.pow(Math.cos(au * PI * .5), 1.45) + .14 * Math.exp(-Math.pow((au - .78) / .16, 2)));
        crestPts.push([u * (W / 2 - .018), yy + .003, zz]);
      }
      k.add('wood', tube(crestPts, .012, 7, { steps: 24 }), WOOD_CARVE);
      // Центральный резной медальон-розетка в арке изголовья
      carvedMedallion(k, 0, .975, zz);
      // Центральная филёнчатая панель изголовья (с обеих сторон, чтобы красиво смотрелась и сзади!)
      k.add('wood', bar(.50, .43, .022, [0, .595, zz], [0, 0, 0], .002), WOOD_PANEL);
      for (const side of [1, -1]) {
        k.add('wood', fielded(.48, .40, 0, .595, 0, .75).map(g => put(g, [0, 0, zz + side * .011], [0, side > 0 ? 0 : PI, 0])), WOOD_MAIN);
      }
      // Вертикальные бруски по бокам филёнки + по 2 точёные балясины в ажурных просветах
      for (const s of [-1, 1]) {
        k.add('wood', bar(.038, .44, .036, [s * .255, .595, zz], [0, 0, 0], .003), WOOD_MAIN);
        spindle(k, s * .328, zz, .375, .795);
        spindle(k, s * .386, zz, .375, .795);
      }
    }

    // Резное изножье (local_z = +L/2)
    {
      const zz = L / 2;
      k.add('wood', [
        bar(W - .04, .078, .038, [0, .332, zz], [0, 0, 0], .004),
        bar(W - .04, .048, .038, [0, .668, zz], [0, 0, 0], .004),
      ], WOOD_MAIN);
      k.add('wood', put(carvedArch(W / 2 - .015, .692, .148, .032, 20), [0, 0, zz]), WOOD_MAIN);
      const footPts = [];
      for (let i = 0; i <= 18; i++) {
        const u = (i / 18) * 2 - 1, au = Math.abs(u);
        const yy = .692 + .148 * (Math.pow(Math.cos(au * PI * .5), 1.45) + .12 * Math.exp(-Math.pow((au - .78) / .16, 2)));
        footPts.push([u * (W / 2 - .018), yy + .002, zz]);
      }
      k.add('wood', tube(footPts, .010, 7, { steps: 20 }), WOOD_CARVE);
      // Центральная филёнка изножья
      k.add('wood', bar(.52, .30, .022, [0, .515, zz], [0, 0, 0], .002), WOOD_PANEL);
      for (const side of [1, -1]) {
        k.add('wood', fielded(.50, .28, 0, .515, 0, .68).map(g => put(g, [0, 0, zz + side * .011], [0, side > 0 ? 0 : PI, 0])), WOOD_MAIN);
      }
      for (const s of [-1, 1]) {
        k.add('wood', bar(.034, .30, .034, [s * .265, .515, zz], [0, 0, 0], .003), WOOD_MAIN);
        spindle(k, s * .334, zz, .365, .648);
        spindle(k, s * .390, zz, .365, .648);
      }
    }

    // Фигурные боковые деревянные царги (с плавным вырезом-аркой по нижнему краю) + деревянное основание под матрас
    const railPts = [[-L / 2 + .02, .392], [L / 2 - .02, .392]];
    for (let i = 14; i >= 0; i--) {
      const t = i / 14;
      const rz = lerp(-L / 2 + .02, L / 2 - .02, t);
      const archLift = .034 * Math.sin(t * PI);
      railPts.push([rz, .258 + archLift]);
    }
    const sideRailGeo = sawnPts(railPts, .034);
    for (const s of [-1, 1]) {
      k.add('wood', put(sideRailGeo.clone(), [s * (W / 2 - .004), 0, 0], [0, PI / 2, 0]), WOOD_MAIN);
      // Верхний тонкий валик-калёвка вдоль боковой царги
      k.add('wood', bar(.038, .018, L - .04, [s * (W / 2 - .004), .398, 0], [0, 0, 0], .004), WOOD_CARVE);
    }
    // Сплошное деревянное днище-царга под матрасом (чтобы снизу кровать была полностью цельной!)
    k.add('wood', bar(W - .06, .024, L - .06, [0, .318, 0], [0, 0, 0], .002), WOOD_PANEL);

    // ── 2. Матрас и натуральная небелёная простыня ──
    k.add('cloth', bar(W - .055, .175, L - .085, [0, .418, 0], [0, 0, 0], .046), C('#f4efe3'));

    // ── 3. Объёмное пуховое одеяло из выстиранного натурального льна (#efe7d7) ──
    // Асимметричный естественный свес:
    //   - к комнате (local_x < 0): пышное скруглённое плечо мягко свешивается поверх царги до y = 0.255;
    //   - к стене (local_x > 0): аккуратно подткнуто вдоль верхнего края деревянной царги (0 касания стены!).
    const duvetPt = (s, zz, radExtra = 0, roomDrop = .252) => {
      const v = clamp01((zz - Z_DUV0) / (Z_DUV1 - Z_DUV0));
      // Верхняя поверхность матраса/одеяла: s ∈ [-0.66, +0.76]
      if (s >= -.66 && s <= .76) {
        const px = lerp(-.425, .425, (s + .66) / 1.42);
        return V(px, duvetTopY(px, zz) + radExtra, zz);
      }
      if (s < -.66) {
        // Сторона к КОМНАТЕ (-x в локальных): мягкое плечо + живой складчатый свес
        const q = (-.66 - s) / .34; // 0..1
        const yTop = duvetTopY(-.425, zz) + radExtra;
        const ySh = .502;
        const xOut = W / 2 + .046 + radExtra; // .496 + radExtra (> .467 царги!)
        if (q <= .42) {
          const th = (q / .42) * (PI * .5);
          return V(-(.425 + (xOut - .425) * Math.sin(th)), ySh + (yTop - ySh) * Math.cos(th), zz);
        }
        const td = (q - .42) / .58;
        const waveX = .008 * td + .009 * Math.sin(v * 14 + .6) * td;
        const waveY = .007 * Math.sin(v * 16 + .3) * td;
        return V(-(xOut + waveX), ySh - td * roomDrop + waveY, zz);
      }
      // Сторона к СТЕНЕ (+x в локальных): аккуратно подткнуто внутрь деревянной царги (x <= +0.448)
      const q = (s - .76) / .24; // 0..1
      const yTop = duvetTopY(.425, zz) + radExtra;
      const xWall = .434 + radExtra * .55;
      const th = q * (PI * .5);
      return V(.425 + (xWall - .425) * Math.sin(th), .418 + (yTop - .418) * Math.cos(th), zz);
    };

    const duvet = sheet(36, 30, (u, v) => duvetPt(u * 2 - 1, lerp(Z_DUV0, Z_DUV1, v), 0, .252), {
      uv: (u, v) => [u * 1.6, v * 2.0], up: true,
    });
    k.add('cloth', duvet, C('#f0e8d9'));

    // Свежий белоснежный отворот верхней простыни у изголовья одеяла + деликатная кайма-мережка селадонового тона
    const turndown = sheet(32, 10, (u, v) => {
      const s = u * 2 - 1;
      const zz = lerp(Z_DUV0 - .03, Z_DUV0 + .15, v) + .012 * Math.sin(s * 2.4) * v;
      const p = duvetPt(s, Math.max(Z_DUV0, zz), .007 + .008 * Math.sin(v * PI), .175);
      p.z = zz;
      return p;
    }, { uv: (u, v) => [u * 1.8, v * .5], up: true });
    k.add('cloth', turndown, C('#f8f5ec'));

    // Тонкая вышитая строчка-кайма по краю отворота простыни (строго поверх turndown без разрывов на плече!)
    const hemStrip = sheet(32, 2, (u, v) => {
      const s = u * 2 - 1;
      const zz = Z_DUV0 + .126 + v * .014 + .012 * Math.sin(s * 2.4);
      const p = duvetPt(s, Math.max(Z_DUV0, zz), .017, .170);
      p.z = zz;
      return p;
    }, { up: true });
    k.add('cloth', hemStrip, C('#859b9e'));

    // ── 4. Авторское тканое покрывало-плед Зорвед (assets/bed-textile.webp) в ногах кровати ──
    const throwGeo = sheet(34, 18, (u, v) => {
      const s = u * 2 - 1;
      const zz = lerp(.24, .76, v) + .020 * Math.sin(s * 2.3 + .4);
      const p = duvetPt(s, Math.min(Z_DUV1 - .01, zz), .014, .268);
      if (s > -.64 && s < .74) {
        p.y += .006 * Math.sin(v * PI) + .005 * Math.sin(v * 9.0 + s * 3.0);
      } else if (s <= -.64) {
        p.x -= .004 * Math.sin(v * 11.0);
      }
      return p;
    }, { uv: (u, v) => [u * 1.15, v * .75], up: true });
    k.add('bedThrow', throwGeo);
  }));

  // ── 5. Три очень мягкие уютные подушечки (триада Зорвед: вологодский лён + пыльный селадон + сухая роза) ──
  part('Pillows', k => k.at([x, y0, z], ry, () => {
    cartesianPillow(k, [.01, .694, -L / 2 + .21], [.78, .02, 0], {
      w: .64, d: .41, h: .084, flange: .034, tone: '#f6f1e6', pipeTone: '#e6decb', seed: .4,
    });
    cartesianPillow(k, [-.15, .636, -L / 2 + .465], [.48, .20, -.03], {
      w: .37, d: .33, h: .070, flange: .022, tone: '#8ea3a6', pipeTone: '#ebe4d5', seed: 1.9,
    });
    cartesianPillow(k, [.225, .616, -L / 2 + .455], [.44, -.24, .04], {
      w: .29, d: .24, h: .058, flange: .018, tone: '#c4938d', pipeTone: '#e7dfd0', bin: 'bedThrow', seed: 3.4,
    });
  }));

  // ── 6. Три тёплые игрушки эпохи (вместо прежней куклы): старинный мишка 1900-х, льняной зайчик и книга сказок ──
  part('Bed_Toys', k => k.at([x, y0, z], ry, () => {
    // Точный расчёт YXZ-углов Эйлера по касательной плоскости и нормали поверхности текстиля (100% совпадает с kit.tilt!)
    const surfaceEuler = (cx, cz, yaw, span = .11) => {
      const dYdX = (beddingTopY(cx + span, cz) - beddingTopY(cx - span, cz)) / (2 * span);
      const dYdZ = (beddingTopY(cx, cz + span) - beddingTopY(cx, cz - span)) / (2 * span);
      const up = V(-dYdX, 1, -dYdZ).normalize();
      const fwd0 = V(Math.sin(yaw), 0, Math.cos(yaw));
      const right = V().crossVectors(up, fwd0).normalize();
      const fwd = V().crossVectors(right, up).normalize();
      const m = new THREE.Matrix4().makeBasis(right, up, fwd);
      const e = new THREE.Euler().setFromRotationMatrix(m, 'YXZ');
      return { rot: [e.x, e.y, e.z], mat: m };
    };

    // 1) Антикварный плюшевый мишка уютно сидит у подушек лицом в комнату:
    //    опирается строго НА поверхность отворота/одеяла, обе ножки лежат поверх одеяла (0 мм утопления!)
    const bearY = Math.max(
      beddingTopY(BEAR_X, BEAR_Z),
      beddingTopY(BEAR_X - .05, BEAR_Z + .05),
    ) + .0065;
    antiqueTeddyBear(k, [BEAR_X, bearY, BEAR_Z], [-.085, -.72, -.02]);

    // 2) Мягкий льняной зайчик расслабленно отдыхает на пуховом одеяле (точно по наклону поверхности, 0 утопления и 0 парения!)
    const bunnyF = surfaceEuler(BUNNY_X, BUNNY_Z, 1.12, .09);
    const tmpP = V();
    let bunnyLift = beddingTopY(BUNNY_X, BUNNY_Z);
    for (const lx of [-.06, 0, .06]) {
      for (const lz of [-.07, 0, .06, .13]) {
        tmpP.set(lx, 0, lz).applyMatrix4(bunnyF.mat);
        bunnyLift = Math.max(bunnyLift, beddingTopY(BUNNY_X + tmpP.x, BUNNY_Z + tmpP.z) - tmpP.y);
      }
    }
    linenBunny(k, [BUNNY_X, bunnyLift + .0015, BUNNY_Z], bunnyF.rot);

    // 3) Раскрытая книга сказок лежит строго поверх тканого пледа Зорвед по его точной нормали (0 просветов, 0 парения!)
    const bookF = surfaceEuler(BOOK_X, BOOK_Z, -.32, .13);
    let bookLift = beddingTopY(BOOK_X, BOOK_Z);
    for (const lx of [-.154, -.077, 0, .077, .154]) {
      for (const lz of [-.106, -.053, 0, .053, .106]) {
        tmpP.set(lx, 0, lz).applyMatrix4(bookF.mat);
        bookLift = Math.max(bookLift, beddingTopY(BOOK_X + tmpP.x, BOOK_Z + tmpP.z) - tmpP.y);
      }
    }
    fairyTaleBook(k, [BOOK_X, bookLift + .0010, BOOK_Z], bookF.rot);
  }));
}
