// Карты цвета и рельефа используют одну развёртку. Размер раппорта батиста
// и одеяла задан в метрах, у пледа весь путь от кромки до кромки занимает V=0…1.
import * as THREE from 'three';
import { rng, TAU } from '../core/util.js';
import { phys, std } from '../render/shading.js';
import { ANISO, canvas, tex } from '../world/textures.js';
import { R } from './materials.js';
import { AT, sheet_ } from './textures.js';

function texture(url, colorSpace, repeat, wrap = THREE.RepeatWrapping) {
  const t = new THREE.TextureLoader().load(url.href);
  t.colorSpace = colorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = ANISO;
  t.wrapS = t.wrapT = wrap;
  if (Array.isArray(repeat)) t.repeat.set(...repeat);
  else t.repeat.setScalar(repeat);
  return t;
}

// Печатный набор, цвет бумаги и затенение корешка взяты с общего листа.
// Миниатюру детской рисуем на отдельном оттиске, не меняя книги в кабинете.
function fairyTaleSpread() {
  const [x, y, w, h] = AT.spread;
  const [page, c] = canvas(w, h);
  const paper = sheet_().image;
  c.drawImage(paper, x, y, w, h, 0, 0, w, h);
  // Расширяем внутреннее поле под ленту вместе с плавной тенью сгиба.
  c.drawImage(paper, x + 358, y, 36, h, 358, 0, 56, h);
  c.drawImage(paper, x + 394, y, 302, h, 414, 0, 302, h);
  c.drawImage(paper, x + 437, y + 35, 220, 56, 437, 35, 220, 56);
  const r = rng(1904), ink = '#523b2d', red = '#9e4231', sage = '#566245';
  const path = (d, fill, stroke = ink, line = 1) => {
    const p = new Path2D(d);
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = line; c.stroke(p); }
  };
  const dot = (x, y, rx, ry, color, a = 0) => {
    c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU);
    c.fillStyle = color; c.fill();
  };
  c.save();
  c.translate(38, 44);
  c.beginPath(); c.rect(0, 0, 282, 250); c.clip();
  c.lineJoin = c.lineCap = 'round';
  const sky = c.createLinearGradient(0, 4, 0, 158);
  sky.addColorStop(0, '#7ca7ad'); sky.addColorStop(1, '#fae7bc');
  c.fillStyle = sky; c.fillRect(0, 0, 282, 250);
  dot(53, 53, 24, 24, '#f7da93');
  path('M-5 70Q20 60 32 64Q32 54 51 61Q72 50 85 62L128 66Z', '#ffefd1', null);
  path('M-5 98Q61 83 115 112T292 87V227H-5Z', '#819591', '#717c69');
  path('M-5 160Q55 139 112 146T293 124V257H-5Z', '#abb06d', sage);
  // Дальняя усадьба за штакетником и светлая тропка к крыльцу.
  path('M49 153Q92 163 62 195T54 254H142Q62 222 91 192T60 152Z', '#e3c58c', null);
  path('M19 120L43 98L68 118H96V149L19 157Z', '#eed19b');
  path('M13 123L42 94L87 96L103 118L66 120L42 100L19 124Z', '#a35a3e');
  for (const u of [24, 54, 71, 84]) path(`M${u} 126h8v14h-8ZM${u + 4} 126v14`, '#597476', '#fff2c7', 1.6);
  path('M37 155V131Q42 122 48 131V154M37 115l6 -6 6 6 -6 6Z', sage);
  for (let i = 0; i < 34; i++) {
    const u = i * 9;
    if (u < 30 || u > 68) path(`M${u} ${150 + Math.sin(i * .42) * 4}l3 -4 3 4v17h-6Z`, '#e2d0a3', '#806849');
  }
  // Крона состоит из небольших кистей с тенью и отдельными цветками.
  const tips = [[45, 17], [83, 38], [106, 16], [131, 63], [161, 33], [196, 16],
    [220, 47], [250, 22], [266, 76], [156, 84], [95, 71], [269, 109], [191, 62]];
  path('M178 204Q210 188 205 141Q203 100 164 80L117 47L170 71L201 95Q194 59 191 10Q201 19 204 54L214 84L253 42L220 98Q210 122 226 138L265 93L236 142Q224 159 230 184L246 201Q216 193 178 204Z', '#76523c', ink, 2);
  for (const [u, v] of tips) {
    const side = u < 200 ? -1 : 1;
    path(`M211 ${v + 38}Q${u - side * 9} ${v + 22} ${u} ${v}l2 17 16 -11`, null, ink, 2.5);
    for (let j = 0; j < 39; j++) {
      const a = u + 19 * r.gauss(), b = v + 13 * r.gauss();
      dot(a, b + 3, 6, 4, r.pick([sage, '#b48b79', '#967662']), r());
      dot(a, b, 6, 5, r.pick(['#f1c7af', '#e3c9b0', '#fff4d9']));
      for (let k = 0; k < 3; k++) dot(a + r.gauss() * 5, b - r() * 5, 2.4, 2, '#fff5dd');
      dot(a + 1, b - 1, .9, .9, '#b46857');
    }
  }
  for (let j = 0; j < 340; j++) {
    const u = r() * 282, v = r.range(165, 257);
    if (u > 55 && u < 94) continue;
    dot(u, v, r.range(.6, 1.8), r.range(1, 5), r.pick([sage, '#7c8843', '#fff1b9', '#d6c769']), r.gauss());
  }
  // Девочка смотрит вверх, придерживая на ветру край платка.
  path('M119 207Q106 209 100 222H123L130 199L139 219H159Q155 209 144 208L142 191Z', ink);
  path('M122 146Q121 158 116 167L97 207Q131 217 161 204Q144 169 138 142Z', red, ink, 1.7);
  path('M105 197Q130 205 154 194M113 203L117 195M125 204L125 196M137 203L135 195M149 201L145 193', null, '#efc375', 2);
  path('M127 139Q135 134 141 142L149 146Q156 140 160 134L166 139Q157 159 146 158L130 153Z', '#fff1ca');
  path('M159 135Q162 125 168 124L166 130Q174 132 165 139Z', '#e2af82');
  path('M117 132Q124 111 139 118L147 128L144 129Q144 139 131 139L123 146Z', '#efbd89');
  dot(139, 126, 1.3, 1.4, ink);
  path('M102 159Q114 138 113 126Q118 108 132 111L141 117Q128 116 129 136Q122 154 102 159Z', '#dfac58', ink, 1.6);
  path('M117 137Q123 121 126 118M111 153L121 144', null, '#fff3ce', 1.7);
  c.restore();
  // Двухцветная рамка и заставки с парными вишнями под набором.
  for (const center of [179, 537]) {
    c.strokeStyle = red; c.lineWidth = 1.4; c.strokeRect(center - 155, 24, 310, 428);
    c.strokeStyle = sage; c.lineWidth = .8; c.strokeRect(center - 151, 28, 302, 420);
    c.save(); c.translate(center, center < w / 2 ? 400 : 425);
    for (const s of [-1, 1]) {
      c.save(); c.scale(s, 1);
      path('M8 8Q9 -1 0 -9Q16 1 33 -5Q50 -12 66 0Q77 6 85 0', null, ink, 1.5);
      path('M22 -2Q37 -20 51 -11Q41 -2 22 -2M34 -5Q46 9 63 5Q52 -2 34 -5', sage);
      dot(8, 8, 6.2, 6.2, red); dot(6, 6, 1.6, 1.4, '#ffe2b5');
      dot(91, -1, 2.5, 2.5, red);
      c.restore();
    }
    c.restore();
  }
  c.strokeStyle = ink; c.lineWidth = 2; c.strokeRect(38, 44, 282, 250);
  return tex(page, { wrap: false });
}

export function createBedMaterials() {
  // Метровый срез шириной полметра. У древесины и пор одна и та же
  // развёртка, в том числе на парных листах шпона и на точёных стойках.
  const wood = phys({
    map: texture(new URL('../../assets/wood-nursery-bed.webp', import.meta.url), THREE.SRGBColorSpace, [1, 2]),
    normalMap: texture(new URL('../../assets/wood-nursery-bed-n.webp', import.meta.url), THREE.NoColorSpace, [1, 2]),
    roughnessMap: texture(new URL('../../assets/wood-nursery-bed-r.webp', import.meta.url), THREE.NoColorSpace, [1, 2]),
    normalScale: new THREE.Vector2(.34, .34), roughness: .95,
    clearcoat: .22, clearcoatRoughness: .34, vertexColors: true,
    // Нормируем на средний линейный цвет среза. Оттенок каждой детали
    // задан в вершинах, на карте остаются переливы и рисунок волокон.
    color: new THREE.Color(1 / .50536, 1 / .28287, 1 / .11602),
  }, {
    room: true, gloss: true,
    // Широкий отсвет вощёных волокон берёт направление и цвет от
    // освещения комнаты. В порах он слабее, на скруглённых кромках сильнее.
    fEnd: /* glsl */`{
      vec3 light = gR.yzw + gG.yzw + gB.yzw;
      vec3 n = inverseTransformDirection(normal, viewMatrix);
      vec3 eye = inverseTransformDirection(geometryViewDir, viewMatrix);
      vec3 h = eye + light / max(length(light), .0001);
      float gleam = pow(saturate(dot(h, n) / max(length(h), .0001)), 16.);
      float edge = 1. - saturate(dot(eye, n));
      float wax = (.07 + .32 * gleam + .22 * edge * edge) * (1.35 - roughnessFactor);
      outgoingLight += roomE(n) * RECIPROCAL_PI * mix(diffuseColor.rgb, vec3(.98, .84, .62), .35) * wax;
    }`,
  });
  const mohair = [
    texture(new URL('../../assets/toy-mohair.webp', import.meta.url), THREE.SRGBColorSpace, 1 / .124),
    texture(new URL('../../assets/toy-mohair-n.webp', import.meta.url), THREE.NoColorSpace, 1 / .124),
  ];
  const flax = [
    texture(new URL('../../assets/toy-linen.webp', import.meta.url), THREE.SRGBColorSpace, 1 / .061),
    texture(new URL('../../assets/toy-linen-n.webp', import.meta.url), THREE.NoColorSpace, 1 / .061),
  ];
  const linen = [
    texture(new URL('../../assets/bed-linen.webp', import.meta.url), THREE.SRGBColorSpace, 2),
    texture(new URL('../../assets/bed-linen-n.webp', import.meta.url), THREE.NoColorSpace, 2),
  ];
  const quilt = [
    texture(new URL('../../assets/bed-quilt.webp', import.meta.url), THREE.SRGBColorSpace, 1 / .58),
    texture(new URL('../../assets/bed-quilt-n.webp', import.meta.url), THREE.NoColorSpace, 1 / .58),
  ];
  const wool = [
    texture(new URL('../../assets/bed-throw.webp', import.meta.url), THREE.SRGBColorSpace, 1, THREE.ClampToEdgeWrapping),
    texture(new URL('../../assets/bed-throw-n.webp', import.meta.url), THREE.NoColorSpace, 1, THREE.ClampToEdgeWrapping),
  ];
  const sprig = texture(new URL('../../assets/bed-sprig.webp', import.meta.url), THREE.SRGBColorSpace, 1, THREE.ClampToEdgeWrapping);
  const birds = texture(new URL('../../assets/nursery-art.webp', import.meta.url), THREE.SRGBColorSpace, 1, THREE.ClampToEdgeWrapping);
  const dolls = texture(new URL('../../assets/matryoshka.webp', import.meta.url), THREE.SRGBColorSpace, 1, THREE.ClampToEdgeWrapping);

  // Одна программа для всех тканей. Вышивка остаётся в координатах
  // наволочки, поверх её цвета и складок. Свет на ворсе берём из комнаты.
  function fabric([map, normalMap], relief, gain, nap, embroidered = false) {
    const material = std({
      map, normalMap, normalScale: new THREE.Vector2(relief, relief),
      vertexColors: true, roughness: .9, side: THREE.DoubleSide,
    }, {
      room: true, glow: { back: .28, fwd: .18, pow: 2.7 },
      uniforms: {
        uSprig: { value: embroidered }, tThread: { value: sprig },
        uGround: { value: new THREE.Color('#91b0b0') },
        uClothGain: { value: gain }, uNap: { value: nap },
        // Для тонкой саржи сдвигаем пороги фильтрации на один уровень mip.
        uFilterArea: { value: map === wool[0] ? 4 : 1 },
      },
      fPars: 'uniform bool uSprig; uniform sampler2D tThread; uniform vec3 uGround; uniform float uClothGain, uNap, uFilterArea;',
      fEnd: /* glsl */`{
        vec3 sun = gR.yzw + gG.yzw + gB.yzw;
        float facing = dot(inverseTransformDirection(normal, viewMatrix), sun) / max(length(sun), .0001);
        float rim = 1. - saturate(dot(normal, geometryViewDir));
        vec3 sky = roomE(vec3(0.)) * RECIPROCAL_PI;
        outgoingLight += sky * diffuseColor.rgb * (vec3(.03, .08, .16)
          + .52 * smoothstep(-.36, .96, facing) + uNap * rim * rim);
      }`,
    });
    // При уменьшении ткани расширяем область фильтрации цвета и нормали
    // вместе. Подменяем обе выборки до раскрытия вставок в frame.adopt().
    const compile = material.onBeforeCompile;
    material.onBeforeCompile = shader => {
      const color = /* glsl */`
        vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv);
        vec2 size = vec2(textureSize(map, 0));
        float area = abs(dx.x * dy.y - dx.y * dy.x) * size.x * size.y;
        float footprint = 1. + .77 * smoothstep(1.55, 6., area * uFilterArea);
        vec2 sx = dx * footprint, sy = dy * footprint;
        diffuseColor *= textureGrad(map, vMapUv, sx, sy);
        diffuseColor.rgb *= uClothGain;
        if (uSprig) {
          vec2 p = vec2(.65, .39) + vMapUv * .5 * vec2(4.55, -6.825);
          vec4 thread = texture2D(tThread, p);
          diffuseColor.rgb *= mix(vec3(1.), thread.rgb / uGround, thread.a);
        }
      `;
      const normal = /* glsl */`{
        vec3 yarn = textureGrad(normalMap, vNormalMapUv, sx, sy).xyz * 2. - 1.;
        normal = normalize(tbn * vec3(yarn.xy * normalScale, yarn.z));
      }`;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <map_fragment>', color)
        .replace('#include <normal_fragment_maps>', normal);
      compile(shader);
    };
    return material;
  }
  return {
    wood_bed: wood,
    nurseryArt2: std({ map: birds, roughness: .84 }, { room: true }),
    matryoshka: phys({
      map: dolls, vertexColors: true, roughness: .58,
      clearcoat: .18, clearcoatRoughness: .4,
    }, { room: true, gloss: true }),
    toy_mohair: fabric(mohair, .65, 1.09, .83),
    toy_linen: fabric(flax, .65, 1.16, .31),
    book_bed: std({ map: fairyTaleSpread(), roughness: .81 }, { room: true }),
    cloth_bed: fabric(linen, .88, 1.22, .22),
    cloth_sprig: fabric(linen, .88, 1.22, .22, true),
    cloth_quilt: fabric(quilt, .84, 1.16, .25),
    bedThrow: fabric(wool, .92, 1.03, .42),
    // Тот же ажур есть в сенях. Оттенок детского кружева задают вершины.
    pillowLace: R.pillowLace,
  };
}

// В инспекторе Kit.build читает R при сборке каждой части детской, включая
// шкаф и картины. После сборки возвращаем R. В Node карты не загружаем.
export function withBedMaterials(build) {
  // Кровать можно собрать и отдельно, и внутри уже подготовленной детской.
  if (typeof document === 'undefined' || Object.hasOwn(R, 'nurseryArt2')) return build();
  const bed = createBedMaterials(), original = Object.getOwnPropertyDescriptors(R);
  try {
    for (const [bin, value] of Object.entries(bed)) {
      Object.defineProperty(R, bin, { value, configurable: true, enumerable: true });
    }
    return build();
  } finally {
    for (const bin of Object.keys(bed)) {
      if (original[bin]) Object.defineProperty(R, bin, original[bin]);
      else delete R[bin];
    }
  }
}
