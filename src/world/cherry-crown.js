// Побеги — пространственные веера. Букетные веточки несут группы цветков
// на собственных цветоножках и по отдельности сложенные вдоль жилки листья.
import * as THREE from 'three';
import { V, rng, tube, merge, mesh, TAU, smooth, lerp } from '../core/util.js';
import { scaffold } from './cherry-form.js';

const up = V(0, 1, 0);
function lateral(dir, roll) {
  const axis = Math.abs(dir.y) > .94 ? V(1,0,0) : up;
  return V().crossVectors(dir, axis).normalize().applyAxisAngle(dir, roll);
}

// Световой объём с шагом 18 см. Пропускание вдоль шести направлений
// даёт мягкое затенение и направление к открытой части неба для каждой почки.
function daylight(buds) {
  const box = new THREE.Box3();
  for (const b of buds) box.expandByPoint(b.p);
  const step = .18, origin = box.min.clone().addScalar(-step*2);
  const [w,h,d] = box.getSize(V()).multiplyScalar(1/step).ceil().addScalar(5).toArray();
  const cells = w*h*d, mass = new Float32Array(cells);
  for (const b of buds) {
    const p = b.p.clone().sub(origin).multiplyScalar(1/step).round();
    b.cell = p.x + w*(p.y + h*p.z);
    mass[b.cell] += b.count*.015;
  }
  const axes = [];
  for (const [stride,size] of [[1,w],[w,h],[w*h,d]]) {
    const a = new Float32Array(cells), b = new Float32Array(cells);
    // Каждый луч начинается на границе объёма с чистого неба.
    const span = stride*size;
    for (let start=0; start<cells; start+=span) {
      for (let i=start+stride; i<start+span; i++) a[i] = .78*a[i-stride] + mass[i-stride];
      for (let i=start+span-stride-1; i>=start; i--) b[i] = .78*b[i+stride] + mass[i+stride];
    }
    axes.push(a,b);
  }
  for (const bud of buds) {
    const i = bud.cell;
    const [l,r,lo,hi,f,b] = axes.map(a => Math.exp(-mass[i]*.44 -
      .25*a[i] - .125*(a[i-1]+a[i+1]+a[i-w]+a[i+w]+a[i-w*h]+a[i+w*h])));
    bud.sky = (l+r+lo*.35+hi*2.65+f+b)/7;
    bud.normal = V(r-l, hi-lo+.12, b-f).addScaledVector(bud.dir, .24).normalize();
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
    // Чашечка с черешком от узла побега до завязи. Ось z смотрит от побега.
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      0,0,0, -.5,-.5,.18, .5,-.5,.17, .5,.5,.23, -.5,.5,.19,
      -.026,0,-1, .026,0,-1, 0,0,.04,
    ], 3));
    g.setIndex([0,1,2, 0,2,3, 0,3,4, 0,4,1, 5,6,7,  1,2,3, 1,3,4]);
  }
  const sites = [], sides = [], axes = [], light = [];
  const bounds = new THREE.Box3();
  for (const b of buds) {
    const count = leaf ? b.leaves : b.count;
    if (!count) continue;
    bounds.expandByPoint(b.p);
    let angle = random()*TAU;
    for (let i=0; i<count; i++) {
      angle += 2.4 + random.range(-.5,.5);
      const a = lateral(b.dir, angle);
      const axis = a.addScaledVector(b.dir, random.range(-.4,1.2));
      axis.y += random.range(-.38,.58);
      axis.normalize();
      const side = lateral(axis, leaf ? random.gauss()*.75 : random()*TAU);
      const size = leaf ? random.range(.037,.078) : b.size * random.range(.77,1.16);
      const stem = leaf ? 0 : random.range(.014,.034);
      sites.push(b.p.x,b.p.y,b.p.z,b.flex);
      sides.push(side.x,side.y,side.z, size);
      axes.push(axis.x,axis.y,axis.z,stem);
      light.push(b.normal.x,b.normal.y,b.normal.z,b.sky);
    }
  }
  for (const [name, values] of Object.entries({ aSite: sites, aSide: sides, aAxis: axes, aLight: light })) {
    g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), 4));
  }
  g.instanceCount = sites.length / 4;
  g.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
  g.boundingSphere.radius += .38;
  g.boundingBox = bounds.expandByScalar(.1);
  return g;
}

// Сначала плавно убираем изгиб в шейдере. Только когда поверхность уже
// совпадает с двумя дальними треугольниками, переключаем диапазон индексов.
// Учитываем приближение объектива, включая отдельную камеру зеркала.
function useCrownDetail(m) {
  const g = m.geometry, end = g.index.count - 6;
  const eye = V();
  m.onBeforeRender = (renderer, scene, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld).sub(m.position);
    const distance = g.boundingBox.distanceToPoint(eye);
    const zoom = camera.projectionMatrix.elements[5] * .445;
    const detail = 1 - smooth(2.65*zoom, 4.1*zoom, distance);
    m.material.uniforms.uDetail.value = detail;
    m.material.uniformsNeedUpdate = true;
    if (detail > 0) g.setDrawRange(0, end);
    else g.setDrawRange(end, 6);
  };
  m.onBeforeShadow = () => g.setDrawRange(0, end);
}

export function plantCherry(group, tree, materials) {
  const { seed, p, s, ry, tall } = tree;
  const random = rng(seed), grain = rng(seed+901), wood = [], buds = [], limbs = [];

  // Форма ветвей задаётся в локальных координатах, ветер — в мировых.
  // Низкие сучья огибают скамью, ступеньки и просвет к столу.
  const shape = q => {
    const x = q.x + p.x, z = q.z + p.z;
    const seat = smooth(2.3, .9, Math.hypot(x+.1,z+7.3));
    const walk = smooth(1.65, .7, Math.abs(x-3.4));
    const lift = Math.max(seat, walk*.83);
    q.y += lift * (.51+.44*smooth(2.6,1.2,q.y)) * smooth(.72,1.42,q.y);
    return q;
  };
  function limb(points, radii, bends, sides, steps) {
    const n = points.length-1, phase = random()*TAU;
    const sample = (a,t) => {
      const i = Math.min(n-1, Math.floor(t*n));
      return lerp(a[i], a[i+1], t*n-i);
    };
    const old = radii[0] > .026;
    const knots = old ? points.map((_,i) => ({
      t:(i+grain.range(-.32,.32))/n, angle:grain()*TAU,
      rise:grain.range(.09,.38), width:grain.range(.12,.27)/n,
    })) : [];
    // Продольные гребни древесины закручиваются вокруг старых глазков.
    // На сучьях второго порядка сохраняем мелкий излом в каждом междоузлии.
    if (old) steps = n*9;
    const g = tube(points, t => sample(radii,t), sides, {
      steps, caps: false, uvScale: [Math.max(1,Math.round(radii[0]*TAU/.64)),1/.64],
      rough: !old ? null : (i,j,l) => {
        const t = i/steps;
        const a = TAU*j/sides + .61*Math.sin(3*l+phase) + .22*Math.cos(7*l);
        const join = t*n;
        const flare = .205*Math.exp(-Math.pow((join-.19)/.34,2));
        let relief = flare + .069*Math.sin(35*l + phase + 2*a) + .032*Math.cos(59*l+5*a);
        for (const knot of knots) {
          const dt = (t-knot.t)/knot.width;
          if (Math.abs(dt) > 3) continue;
          const ring = dt*dt + 3*(1-Math.cos(a-knot.angle));
          relief += knot.rise*(Math.exp(-ring*.68)-1.14*Math.exp(-ring*5));
        }
        return 1 + relief + .117*Math.sin(a*3+phase+l*4) + .065*Math.cos(5*a-l*3)
          + .042*Math.sin(9*a+l*7) + .056*Math.sin(17*l+phase+a*2);
      },
    });
    const uv = g.attributes.uv, flex = new Float32Array(uv.count);
    for (let i=0; i<uv.count; i++) {
      const t = Math.floor(i/(sides+1))/(steps || n);
      flex[i] = sample(bends,t);
      uv.setY(i, uv.getY(i) + phase + .035*Math.sin(uv.getX(i)*TAU*2+phase+t*3));
    }
    g.setAttribute('aFlex', new THREE.BufferAttribute(flex, 1));
    wood.push(g);
  }

  function bloom(q, dir, flex, tip) {
    const count = random() < .095 ? 0 : random.int(3,6);
    buds.push({ p:q, dir, flex, count, leaves: (tip || !count) ? random.int(3,5) : random.int(0,2),
      size: random.range(.032,.046) });
  }

  function shoot(base, baseFlex, dir, length, sideShoot) {
    const n = sideShoot ? 4 : 7, pts = [base], bends = [baseFlex], radii = [];
    const curl = lateral(dir, random()*TAU), arch = random.range(.06,.28);
    for (let i=1; i<=n; i++) {
      const t = i/n;
      const v = dir.clone().addScaledVector(curl, t*.55 + random.gauss()*.135);
      v.y += arch*(1-2*t) + random.gauss()*.09;
      const q = pts[i-1].clone().addScaledVector(v.normalize(),length/n);
      if (Math.hypot(q.x+p.x+.16, q.z+p.z+7.45)<1.22) q.y = Math.max(q.y,2.1);
      pts.push(q);
      bends.push(baseFlex + (sideShoot ? .44 : .34)*t*t);
    }
    for (let i=0; i<=n; i++) radii.push(lerp(sideShoot ? .0031 : .008, .0008, i/n));
    limb(pts,radii,bends,3,0);
    const count = Math.round(length*random.range(21,33));
    for (let j=0;j<count;j++) {
      const t = (.055+.945*(j+random.range(.1,.95))/count)*n, i = Math.floor(t);
      if (!sideShoot && t < 2.5 && random() < .8) continue;
      const a = pts[i], b = pts[i+1];
      bloom(a.clone().lerp(b,t-i),b.clone().sub(a).normalize(),lerp(bends[i],bends[i+1],t-i), j===count-1);
    }
    if (sideShoot) return;
    let angle = random()*TAU;
    for (let j=1; j<=n; j++) {
      if (random()<.15) continue;
      const v = pts[j].clone().sub(pts[j-1]).normalize();
      const side = lateral(v, angle += 2.4 + random.gauss()*.3);
      v.multiplyScalar(random.range(.5,1.4)).add(side);
      v.y += random.range(-.45,.6);
      shoot(pts[j],bends[j],v.normalize(),random.range(.24,.54)*(1-j*.036),true);
    }
  }

  for (const [parent,index,...nodes] of scaffold(tall)) {
    const pts = [], radii = [], bends = [];
    if (parent !== null) {
      const fork = limbs[parent];
      pts.push(fork.pts[index]);
      radii.push(nodes[0][3]*.011);
      bends.push(fork.bends[index]);
    }
    for (const [x,y,z,r] of nodes) {
      const a = V(x,y,z).multiplyScalar(s*.01).applyAxisAngle(up,ry);
      if (parent !== null && pts.length === 1) {
        // Первые сантиметры сук следует за направлением роста ствола.
        const leader = limbs[parent].pts;
        const dir = leader[index].clone().sub(leader[index-1]).normalize();
        a.addScaledVector(dir,.05);
      }
      a.y += .33*smooth(1.27,3.05,a.y);
      a.x += tree.lean * smooth(.15,2.7,a.y);
      if (y>110) {
        a.add(V(random.gauss()*.038, random.gauss()*.041, random.gauss()*.051));
        shape(a);
      }
      pts.push(a);
      radii.push(.01*r*(.67 + .35*smooth(2,10,r)));
      bends.push(.28*(1-smooth(0,6,r)));
    }
    const n = pts.length-1;
    limbs.push({pts,bends});
    limb(pts,radii,bends,parent===null ? 18 : 11,n*4);
    let angle = random()*TAU;
    const curve = new THREE.CatmullRomCurve3(pts);
    const start = parent===null ? 8 : Math.max(0,n-5);
    const count = random.int(7,11) + (parent === null ? 6 : 0);
    for (let i=0; i<count; i++) {
      const t = i===count-1 ? 1 : lerp(start/n,.97,(i+random())/count);
      const k = Math.min(Math.floor(t*n),n-1);
      const q = curve.getPoint(t), dir = curve.getTangent(t);
      const side = lateral(dir,angle += 2.4 + random.gauss()*.55);
      if (i<count-1) dir.multiplyScalar(random.range(.12,1.2)).add(side);
      dir.y += random.range(-.73,.86) + .25*smooth(2.2,1.4,q.y);
      if (q.y > 3.2) dir.y -= .36;
      const len = random.range(.36,.79);
      shoot(q,lerp(bends[k],bends[k+1],t*n-k),dir.normalize(),len,false);
    }
  }
  for (let i=0;i<6;i++) {
    const a = i*TAU/6 + random.range(-.23,.23);
    const foot = V(Math.cos(a),0,Math.sin(a));
    limb([limbs[0].pts[1], foot.clone().multiplyScalar(.18).setY(.08), foot.multiplyScalar(.51).setY(-.094)],
      [.07,.052,.02],[0,0,0],8,7);
  }
  // Короткие шпорцы вдоль старой древесины, между крупными разветвлениями.
  for (const {pts,bends} of limbs) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const n = pts.length-1;
    for (let k=0; k<n; k++) {
      if (pts[k].y < 1.52 || grain() < .34) continue;
      const t = grain.range(.14,.86), f = (k+t)/n;
      const at = curve.getPoint(f), tangent = curve.getTangent(f);
      const flex = lerp(bends[k],bends[k+1],t);
      const dir = lateral(tangent,grain()*TAU).addScaledVector(tangent,.72);
      dir.y += grain.range(-.47,.22);
      const size = grain.range(.19,.43);
      shoot(at,flex,dir.normalize(),size,true);
    }
  }
  daylight(buds);
  const parts = [[merge(wood,{aFlex:1}), materials.bark,'ствол и побеги'],
    [crownGeometry(buds,random,true), materials.leaf,'листва'],
    [crownGeometry(buds,random,false), materials.flower,'цветки']];
  for (const [geometry, material, name] of parts) {
    const m = mesh(geometry,material,{name:'вишня у веранды · '+name});
    m.position.copy(p);
    if (geometry.isInstancedBufferGeometry) useCrownDetail(m);
    m.customDepthMaterial = material.userData.depth;
    group.add(m);
  }
}
