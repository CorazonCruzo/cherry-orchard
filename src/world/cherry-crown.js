// Побеги — пространственные веера. Букетные веточки несут группы цветков
// на собственных цветоножках и по отдельности сложенные вдоль жилки листья.
import * as THREE from 'three';
import { V, rng, tube, merge, mesh, TAU, smooth, lerp } from '../core/util.js';
import { pathX, pathHalf } from './layout.js';
import { scaffold } from './cherry-form.js';

const up = V(0, 1, 0);
function lateral(dir, roll) {
  const axis = Math.abs(dir.y) > .94 ? V(1,0,0) : up;
  return V().crossVectors(dir, axis).normalize().applyAxisAngle(dir, roll);
}

// Световой объём с шагом 18 см. Пропускание вдоль шести направлений
// даёт мягкое затенение и направление к открытой части неба для каждой почки.
function daylight(buds) {
  const box = new THREE.Box3(), center = V();
  for (const b of buds) { box.expandByPoint(b.p); center.add(b.p); }
  if (buds.length) center.multiplyScalar(1 / buds.length);
  center.y -= .24;
  const step = .18, origin = box.min.clone().addScalar(-step*2);
  const [w,h,d] = box.getSize(V()).multiplyScalar(1/step).ceil().addScalar(5).toArray();
  const cells = w*h*d, mass = new Float32Array(cells);
  for (const b of buds) {
    const p = b.p.clone().sub(origin).multiplyScalar(1/step).round();
    b.cell = p.x + w*(p.y + h*p.z);
    mass[b.cell] += b.count*.0118;
  }
  const axes = [];
  for (const [stride,size] of [[1,w],[w,h],[w*h,d]]) {
    const a = new Float32Array(cells), b = new Float32Array(cells);
    // Каждый луч начинается на границе объёма с чистого неба.
    const span = stride*size;
    for (let start=0; start<cells; start+=span) {
      for (let i=start+stride; i<start+span; i++) a[i] = .80*a[i-stride] + mass[i-stride];
      for (let i=start+span-stride-1; i>=start; i--) b[i] = .80*b[i+stride] + mass[i+stride];
    }
    axes.push(a,b);
  }
  const radial = V();
  for (const bud of buds) {
    const i = bud.cell;
    const [l,r,lo,hi,f,b] = axes.map(a => Math.exp(-mass[i]*.46 -
      .26*a[i] - .13*(a[i-1]+a[i+1]+a[i-w]+a[i+w]+a[i-w*h]+a[i+w*h])));
    bud.sky = Math.min(1, Math.max(0, (l+r+lo*.30+hi*2.75+f+b)/7.05));
    radial.copy(bud.p).sub(center);
    if (radial.lengthSq() > 1e-4) radial.normalize(); else radial.set(0, 1, 0);
    // Сочетание локального просвета в вокселях и макро-купола кроны даёт живую лепку объёма без провала в серый.
    bud.normal = V(r-l, hi-lo+.10, b-f).multiplyScalar(1.05)
      .addScaledVector(radial, .52)
      .addScaledVector(bud.dir, .20).normalize();
  }
}

function crownGeometry(buds, random, leaf) {
  const g = new THREE.InstancedBufferGeometry();
  if (leaf) {
    // Острый кончик, прогиб вдоль жилки, приподнятые края.
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      -.25,0,0, .25,0,0, -.25,.53,.17, .25,.53,.17, -.25,1,-.035, .25,1,-.035, 0,.53,.088,
    ], 3));
    g.setIndex([0,1,6, 0,6,2, 6,1,3, 2,6,4, 6,3,5, 4,6,5,  0,1,5, 0,5,4]);
  } else {
    // У пяти лепестков свои сгибы и высота. В макроснимке первый смотрит вверх.
    const vertices = [0,0,0], indices = [];
    for (let i=0; i<10; i++) {
      const angle = Math.PI/2 + i*TAU/10;
      vertices.push(.54*Math.cos(angle), .54*Math.sin(angle),
        i%2 ? .215 : .105+.035*Math.sin(i*2));
      indices.push(0,i+1,(i+1)%10+1);
    }
    // Цветоножка и расширяющееся под венчиком ложе. Последние два
    // треугольника сохраняют тот же центр и всю текстуру при удалении.
    vertices.push(-.022,0,-1, .022,0,-1, 0,0,-.04,
      0,0,-.26, -.095,0,0, .095,0,0,
      -.5,-.5,0, .5,-.5,0, .5,.5,0, -.5,.5,0);
    indices.push(11,12,13, 14,15,16);
    g.userData.cup = indices.length;
    indices.push(0,17,18, 0,18,19, 0,19,20, 0,20,17, 11,12,13);
    indices.push(17,18,19, 17,19,20);
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setIndex(indices);
  }
  const amount = buds.reduce((n,b) => n + (leaf ? b.leaves : b.count),0);
  const sites = new THREE.InstancedBufferAttribute(new Float32Array(amount*4),4);
  // Позиция остаётся точной. Для единичных векторов и длин до 5 см
  // шаг 1/32767 (около 0,03 мм) достаточен, для рассеянного света — 1/127.
  const sides = new THREE.InstancedBufferAttribute(new Int16Array(amount*4),4,true);
  const axes = new THREE.InstancedBufferAttribute(new Int16Array(amount*4),4,true);
  const light = new THREE.InstancedBufferAttribute(new Int8Array(amount*4),4,true);
  let index = 0;
  const bounds = new THREE.Box3();
  for (const b of buds) {
    const count = leaf ? b.leaves : b.count;
    if (!count) continue;
    const tip = leaf && b.tip;
    const site = tip ? tip.p : b.p;
    const dir = tip ? tip.dir : b.dir;
    bounds.expandByPoint(site);
    let angle = random()*TAU;
    for (let i=0; i<count; i++) {
      angle += 2.4 + random.range(-.24,.24);
      const h = leaf ? (tip ? random.range(.22,.96) : random.range(-.95,.24))
        : 1 - (i+random.range(.05,.85))*1.22/count;
      const axis = lateral(dir,angle).multiplyScalar(Math.sqrt(1-h*h)).addScaledVector(dir,h);
      const side = lateral(axis, leaf ? random.gauss()*.75 : random()*TAU);
      const size = leaf ? random.range(.031,.052) : b.size * random.range(.86,1.11);
      const stem = leaf ? 0 : random.range(.023,.035) + .011*h;
      sites.setXYZW(index,site.x,site.y,site.z,tip ? tip.flex : b.flex);
      sides.setXYZW(index,side.x,side.y,side.z,size);
      axes.setXYZW(index,axis.x,axis.y,axis.z,stem);
      light.setXYZW(index,b.normal.x,b.normal.y,b.normal.z,b.sky);
      index++;
    }
  }
  // Детерминированное перемешивание экземпляров внутри секции: любой префикс 0..k равномерен по всей ветви,
  // что позволяет на дистанции >5 м плавно экономить ~35% цветков и овердро без малейшего «поппинга» и потери пышности.
  const order = new Uint32Array(amount);
  for (let i = 0; i < amount; i++) order[i] = i;
  const shuf = rng(amount * 131 + (leaf ? 17 : 53));
  for (let i = amount - 1; i > 0; i--) {
    const j = Math.floor(shuf() * (i + 1));
    const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
  }
  const sA = sites.array, dA = sides.array, xA = axes.array, lA = light.array;
  const sB = new Float32Array(sA.length), dB = new Int16Array(dA.length), xB = new Int16Array(xA.length), lB = new Int8Array(lA.length);
  for (let i = 0; i < amount; i++) {
    const src = order[i] * 4, dst = i * 4;
    for (let k = 0; k < 4; k++) { sB[dst + k] = sA[src + k]; dB[dst + k] = dA[src + k]; xB[dst + k] = xA[src + k]; lB[dst + k] = lA[src + k]; }
  }
  sites.array.set(sB); sides.array.set(dB); axes.array.set(xB); light.array.set(lB);

  g.setAttribute('aSite',sites);
  g.setAttribute('aSide',sides);
  g.setAttribute('aAxis',axes);
  g.setAttribute('aLight',light);
  g.instanceCount = amount;
  g.userData.total = amount;
  g.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
  g.boundingSphere.radius += .38;
  g.boundingBox = bounds.expandByScalar(.1);
  return g;
}

// Сначала плавно убираем изгиб в шейдере. Только когда поверхность уже
// совпадает с двумя дальними треугольниками, переключаем диапазон индексов.
// На средней/дальней дистанции (>5 м) плавно сокращаем овердро без потери объёма.
// В проходе теней рисуем всегда 2-треугольный плоский силуэт (в 6× легче чашечки, та же тень!).
function useCrownDetail(m, isLeaf = false) {
  const g = m.geometry, flat = g.index.count - 6, cup = g.userData.cup ?? flat, total = g.userData.total ?? g.instanceCount;
  const eye = V();
  m.onBeforeRender = (renderer, scene, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld).sub(m.position);
    const zoom = camera.projectionMatrix.elements[5] * .445;
    const distance = g.boundingBox.distanceToPoint(eye)/zoom;
    const detail = isLeaf ? 1 - smooth(1.6, 2.7, distance) : 1 - smooth(2.3, 3.6, distance);
    const folds = 1 - smooth(1.65, 2.3, distance);
    // Ближние две вишни с веранды (5–7.5 м) держим на 100% плотности — без лишних 1-пиксельных щелей и мерцания!
    const far = smooth(8.2, 16.0, distance);
    const keep = 1 - .28 * far;
    const boost = 1 + .14 * far;
    g.instanceCount = far > 0 ? Math.min(total, Math.ceil(total * Math.min(1, keep + .085))) : total;
    m.material.uniforms.uDetail.value.set(detail,folds);
    m.material.uniforms.uFar.value.set(keep, boost, total);
    m.material.uniformsNeedUpdate = true;
    if (detail === 0) g.setDrawRange(flat,6);
    else if (folds === 0 && cup < flat) g.setDrawRange(cup,flat-cup);
    else g.setDrawRange(0,cup);
  };
  m.onBeforeShadow = () => { g.instanceCount = total; g.setDrawRange(flat, 6); };
}

/**
 * Экранно-адаптивная защита вишнёвых крон от ряби на дистанции веранды (4–14 м):
 * вблизи (< 3.6 м, в траве под ветвями) сохраняет всю ювелирную резкость лепестков и тычинок,
 * а с веранды мягко усредняет высокочастотную контрастность, mip-смещение и дрожание нормалей лепестков.
 */
function calmCherryMaterial(mat, isLeaf) {
  if (!mat || mat.userData._verandaCalm || typeof mat.fragmentShader !== 'string') return;
  mat.userData._verandaCalm = true;
  let fs = mat.fragmentShader;
  fs = fs.replace(
    'vec4 flower = texture2D(tFlower,vUv);',
    `float _cDist = length(cameraPosition - vWPos);
    float _cCalm = smoothstep(2.6, 5.8, _cDist);
    vec4 flower = texture2D(tFlower, vUv, 1.10 * _cCalm);`
  );
  fs = fs.replace(
    'float mask = stem ? 1. : smoothstep(.12, .8, flower.a);',
    `float _fwA = clamp(fwidth(flower.a), .05, .34);
    float mask = stem ? (1. - _cCalm * .92) : smoothstep(max(.08, .16 - _fwA * .45 - .05 * _cCalm), min(.92, .74 + _fwA * .45 + .10 * _cCalm), flower.a);`
  );
  fs = fs.replace(
    'sun = mix(through, .38 + .62 * aperture, sun);',
    'sun = mix(through, .38 + .62 * aperture, mix(sun, .52 + .48 * aperture, _cCalm * .34));'
  );
  if (isLeaf) {
    fs = fs.replace(
      'float direct = max(dot(normal,L),0.);',
      'vec3 _ln = normalize(mix(normal, macro, _cCalm * .78)); float direct = max(dot(_ln, L), 0.);'
    ).replace(
      'float back = max(dot(-normal,L),0.);',
      'float back = max(dot(-_ln, L), 0.);'
    );
  } else {
    fs = fs.replace(
      'vec3 albedo = flower.rgb * mix(vec3(.99,.98,.89),vec3(1.07,1.084,1.01),vSeed);',
      'vec3 _seedTint = mix(vec3(.99,.98,.89), vec3(1.07,1.084,1.01), vSeed); vec3 albedo = flower.rgb * mix(_seedTint, vec3(1.03, 1.03, .96), _cCalm * .80);'
    ).replace(
      'albedo = mix(albedo,vec3(.29,.32,.075),sepals);',
      'albedo = mix(albedo, vec3(.29,.32,.075), sepals * (1. - .90 * _cCalm));'
    ).replace(
      'vec3 N = normalize(mix(macro,normal,.34));',
      'vec3 N = normalize(mix(macro, normal, mix(.34, .06, _cCalm)));'
    ).replace(
      'cherryDirect(albedo,N,normal,L,V,uSunCol,sun,uCherryLight.z)',
      'cherryDirect(albedo, N, normalize(mix(normal, N, _cCalm * .88)), L, V, uSunCol, sun, uCherryLight.z)'
    );
  }
  mat.fragmentShader = fs;
  mat.needsUpdate = true;
}

export function plantCherry(group, tree, materials) {
  calmCherryMaterial(materials.flower, false);
  calmCherryMaterial(materials.leaf, true);
  const { seed, p } = tree;
  const random = rng(seed), grain = rng(seed+901), wood = [], buds = [];
  const limbs = scaffold(tree);

  // Задаём высоту прохода мягкой огибающей. Прикладываем её один раз
  // ко всем точкам до интерполяции, чтобы ветвь не переламывалась у дорожки.
  function clearance(q) {
    const x = q.x+p.x, z = q.z+p.z;
    const walk = smooth(.62, .02, Math.abs(x-pathX(z))-pathHalf(z));
    const seat = smooth(1.65,.9,Math.hypot(x+.12,z+7.34));
    const blanket = smooth(1.16,.38,Math.hypot(x+2.18,z+6.58));
    return Math.max(2.23*walk, 2.1*seat, 1.46*blanket);
  }

  function limb(points, radii, bends, sides, steps) {
    const n = points.length-1, phase = grain()*TAU;
    const sample = (a,t) => {
      const i = Math.min(n-1, Math.floor(t*n));
      return lerp(a[i], a[i+1], t*n-i);
    };
    const trunk = radii[0] > .045;
    const knots = trunk ? points.map((_,i) => ({
      t: (i+grain.range(-.3,.3))/n, angle: grain()*TAU, rise: grain.range(.05,.17),
    })) : [];
    const g = tube(points, t => sample(radii,t), sides, {
      steps, caps: false, uvScale: [1, 1/.48],
      rough: !trunk ? null : (i,j,l) => {
        const t = i/steps, a = TAU*j/sides + .22*Math.sin(3*l+phase);
        let relief = .09*Math.exp(-Math.pow((t*n-.16)/.46,2));
        for (const knot of knots) {
          const dt = (t-knot.t)*n*6;
          if (Math.abs(dt) > 3) continue;
          const ring = dt*dt + 4*(1-Math.cos(a-knot.angle));
          relief += knot.rise*(Math.exp(-ring*.68)-1.14*Math.exp(-ring*5));
        }
        return 1 + relief + .036*Math.sin(a*3+phase+l*2) + .018*Math.cos(5*a-l*3)
          + .012*Math.sin(9*a+l*7) + .012*Math.sin(24*l+phase+a*2);
      },
    });
    const uv = g.attributes.uv, flex = new Float32Array(uv.count);
    for (let i=0; i<uv.count; i++) {
      const t = Math.floor(i/(sides+1))/(steps || n);
      flex[i] = sample(bends,t);
      uv.setY(i, uv.getY(i) + phase + .006*Math.sin(uv.getX(i)*TAU*2+phase+t*3));
    }
    g.setAttribute('aFlex', new THREE.BufferAttribute(flex, 1));
    wood.push(g);
  }

  // Зонтики чередуются по спирали. У каждого общий узел и своё направление,
  // крайние цветоножки короче и расходятся шире центральных.
  function bloom(q, tangent, roll, flex, tip) {
    const dir = lateral(tangent,roll).addScaledVector(tangent,tip ? 1.5 : random.range(-.34,.63));
    dir.y += random.range(-.32,.36);
    buds.push({ p:q, dir:dir.normalize(), flex, tip, count:random.int(4,8),
      leaves: tip ? random.int(4,6) : Number(random()<.47), size:random.range(.034,.046) });
  }

  function shoot(base, baseFlex, dir, length, sideShoot) {
    const n = sideShoot ? 4 : 6, pts = [base], bends = [baseFlex], radii = [];
    const curl = lateral(dir, random()*TAU);
    const sag = random.range(.23,.54) + .38*smooth(2.8,1.3,base.y);
    const floor = clearance(base);
    for (let i=1; i<=n; i++) {
      const t = i/n;
      const v = dir.clone().addScaledVector(curl, t*.34 + random.gauss()*.095);
      v.y += sag*(.42-1.68*t*t) + random.gauss()*.065;
      // На краю купола верхние кончики постепенно отклоняются наружу
      // и вниз. У оси остаются длинные побеги, тянущиеся прямо к свету.
      const prev = pts[i-1];
      const edge = smooth(.75,1.95,Math.hypot(prev.x,prev.z)/tree.width);
      const high = smooth(2.75,3.65,prev.y/tree.s);
      v.y -= .78*edge*high;
      const q = prev.clone().addScaledVector(v.normalize(),length/n);
      const limit = Math.max(.55, clearance(q));
      // Сохраняем дугу над проходом и не поднимаем заново уже поднятое основание.
      q.y = Math.max(q.y, limit - Math.max(0,floor-base.y)*(1-t));
      pts.push(q);
      bends.push(baseFlex + (sideShoot ? .39 : .34)*t*t);
    }
    for (let i=0; i<=n; i++) radii.push(lerp(sideShoot ? .0025 : .005, .00072, i/n));
    // У тонких 1–5-мм побегов в гуще соцветий оставляем ту же кривую для посадки почек,
    // а сам цилиндрик строим через узел — вдвое меньше невидимых треугольников коры при тех же точках цветения!
    const drawIdx = sideShoot ? [0, 2, 4] : [0, 2, 4, 6];
    limb(drawIdx.map(i => pts[i]), drawIdx.map(i => radii[i]), drawIdx.map(i => bends[i]), 3, 0);
    const count = Math.round(length*random.range(26,34));
    const tip = { p:pts[n], dir:pts[n].clone().sub(pts[n-1]).normalize(), flex:bends[n] };
    let roll = random()*TAU;
    for (let j=0; j<count; j++) {
      const t = (.035+(.96-.017/length)*(j+random.range(.15,.86))/count)*n, i = Math.floor(t);
      const a = pts[i], b = pts[i+1];
      bloom(a.clone().lerp(b,t-i),b.clone().sub(a).normalize(),roll += 2.4 + random.gauss()*.35,
        lerp(bends[i],bends[i+1],t-i), j===count-1 ? tip : null);
    }
    if (sideShoot) return;
    let angle = random()*TAU;
    for (let j=1; j<=n; j++) {
      if (random()<.17) continue;
      const v = pts[j].clone().sub(pts[j-1]).normalize();
      const side = lateral(v, angle += 2.4 + random.gauss()*.32);
      v.multiplyScalar(random.range(.72,1.68)).add(side);
      v.y += random.range(-.2,.26);
      shoot(pts[j],bends[j],v.normalize(),random.range(.22,.45)*(1-j*.025),true);
    }
  }

  for (const {points, radii, leader} of limbs) {
    const n = points.length-1;
    const bends = radii.map(r => .24*(1-smooth(.003,.035,r)));
    if (!leader) {
      bends[0] = 0;
      for (let j=1; j<=n; j++) {
        const q = points[j];
        q.y += Math.max(0,clearance(q)+.07-q.y)*smooth(0,.55,j/n);
      }
    }
    limb(points,radii,bends,leader ? 12 : 6,leader ? n*5 : n*2);
    if (points[0].y < 0) {
      for (let i=0; i<4; i++) {
        const a = i*TAU/4 + random.range(-.32,.32);
        const root = V(Math.cos(a),0,Math.sin(a));
        const foot = points[0].clone().lerp(points[1],.35);
        limb([foot.clone().setY(.15), foot.clone().addScaledVector(root,.095).setY(.056),
          foot.addScaledVector(root,.3).setY(-.055)], [.036,.029,.01],[0,0,0],6,5);
      }
    }

    const curve = new THREE.CatmullRomCurve3(points);
    const count = leader ? 9 : random.int(5,7);
    const start = leader ? (points.findIndex(v => v.y>1.38)-.45)/n : .13;
    let angle = random()*TAU;
    for (let i=0; i<count; i++) {
      const t = i===count-1 ? 1 : lerp(start,.98,(i+random())/count);
      const k = Math.min(Math.floor(t*n),n-1);
      const q = curve.getPoint(t), dir = curve.getTangent(t);
      const side = lateral(dir,angle += 2.4 + random.gauss()*.36);
      if (i<count-1) dir.multiplyScalar(random.range(.72,1.64)).add(side);
      dir.y += random.range(-.24,.33);
      if (q.y<1.95) dir.y -= .26;
      const length = random.range(.4,.7) * (1-.20*smooth(2.9,3.5,q.y));
      shoot(q,lerp(bends[k],bends[k+1],t*n-k),dir.normalize(),length,false);
    }
    // Короткие плодовые веточки в глубине купола.
    for (let k=1; k<n; k++) {
      if (points[k].y < 1.28 || random() < .18) continue;
      const t = random.range(.14,.86), f = (k+t)/n;
      const tangent = curve.getTangent(f);
      const dir = lateral(tangent,random()*TAU).addScaledVector(tangent,.66);
      shoot(curve.getPoint(f),lerp(bends[k],bends[k+1],t),dir.normalize(),random.range(.14,.32),true);
    }
  }

  // У концов двух длинных дуг идут вниз тонкие прошлогодние веточки.
  for (const {points, pendant} of limbs) {
    if (!pendant) continue;
    const tip = points.at(-1);
    for (let i=-1; i<=1; i++) {
      const dir = V(i*.57, -.74, Math.sign(tip.z)*.68).normalize();
      shoot(tip,.24,dir,pendant*random.range(.85,1.15),false);
    }
  }
  daylight(buds);
  const parts = [[merge(wood,{aFlex:1}), materials.bark,'ствол и побеги']];
  // Листву тоже делим на 4 квадранта, чтобы одна близкая ветка не держала все 10 тыс. листьев дерева в 6-треугольном режиме
  const leafQuads = Array.from({length:4}, () => []);
  for (const b of buds) if (b.leaves) leafQuads[(b.p.x>0) + 2*(b.p.z>0)].push(b);
  for (const q of leafQuads) if (q.length) parts.push([crownGeometry(q,random,true), materials.leaf,'листва']);
  // У зрителя под ветвями ближняя часть требует рельефа каждого лепестка,
  // дальнюю часть этого же дерева можно отрисовать более коротким списком индексов.
  const sections = Array.from({length:8}, () => []);
  for (const b of buds) sections[(b.p.x>0) + 2*(b.p.z>0) + 4*(b.p.y>2.36)].push(b);
  for (const section of sections) if (section.length) {
    parts.push([crownGeometry(section,random,false),materials.flower,'цветки']);
  }
  for (const [geometry, material, name] of parts) {
    const m = mesh(geometry,material,{name:'вишня у веранды · '+name});
    m.position.copy(p);
    if (geometry.isInstancedBufferGeometry) useCrownDetail(m, name === 'листва');
    m.customDepthMaterial = material.userData.depth;
    group.add(m);
  }
}
