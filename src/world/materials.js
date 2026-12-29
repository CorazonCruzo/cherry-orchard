// Материалы усадьбы: крашеное и голое дерево, латунь, серебро, фарфор, стекло, ткань.
import * as THREE from 'three';
import { std, phys, enliven } from '../render/shading.js';
import { wood, bentwood, linen, brass, porcelain, applyRep, cane, straw } from './textures.js';
import { ASSETS } from './assets.js';

const memo = {}; const once = (k, f) => memo[k] ??= f();

/**
 * Честный экранный Kaplanyan/Toksvig-фильтр шероховатости (r' = (r⁴ + c·σ_n²)^(1/4)) для основного блеска И лака clearcoat.
 * Вставляется строго ПОСЛЕ `#include <lights_physical_fragment>` (когда Three.js уже инициализировал `material.clearcoatRoughness`):
 * сохраняет глянец на гладких участках и смягчает блики на тонких кромках металла и фарфора.
 */
export function specAA(mat, { scale = 1.9, ccScale = 2.3, maxVar = .55, minR = 0, grazing = 0, centroid = false, radius = 0 } = {}) {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  const params = new THREE.Vector4(scale, ccScale, maxVar, minR);
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    // На тонком краю MSAA центр пикселя может быть за гранью. Берём
    // нормаль внутри покрытой части, чтобы не экстраполировать блик.
    if (centroid) for (const stage of ['vertexShader', 'fragmentShader']) {
      shader[stage] = shader[stage].replace('varying vec3 vNormal;', 'centroid varying vec3 vNormal;');
    }
    shader.uniforms.uSpecAA = { value: params };
    shader.uniforms.uGrazing = { value: grazing };
    shader.fragmentShader = 'uniform vec4 uSpecAA; uniform float uGrazing;\n' + shader.fragmentShader;
    // На точёной стенке ширину блика задаёт радиус кривизны (в метрах).
    // Производная направления луча даёт размер пикселя и не скачет
    // от треугольника к треугольнику на сплющенных у силуэта ложках.
    if (radius) {
      shader.uniforms.uSpecRadius = { value: radius };
      shader.fragmentShader = 'uniform float uSpecRadius;\n' + shader.fragmentShader;
    }
    const aa = radius ? /* glsl */`
      {
        float px = length(dFdx(vViewPosition.xy / vViewPosition.z)) * vViewPosition.z;
        float nv = abs(dot(nonPerturbedNormal, normalize(vViewPosition)));
        float spread = px / (uSpecRadius * max(nv, .26));
        // roughnessFactor уже содержит патину. material.roughness в Three
        // дополнительно включает нестабильные здесь производные нормали.
        float r = max(roughnessFactor, mix(uGrazing, uSpecAA.w, smoothstep(.035, .45, nv)));
        material.roughness = min(1., pow(r*r*r*r + uSpecAA.x*spread*spread, .25));
      }` : /* glsl */`
      /*specAA*/
      {
        vec3 _nx = dFdx( normal ), _ny = dFdy( normal );
        float _v = dot( _nx, _nx ) + dot( _ny, _ny );
        vec3 _gnx = dFdx( nonPerturbedNormal ), _gny = dFdy( nonPerturbedNormal );
        float _gv = dot( _gnx, _gnx ) + dot( _gny, _gny );
        float _var = min( max( _v, _gv ) * uSpecAA.x, uSpecAA.z );
        // Плоская фаска имеет нулевую дисперсию внутри треугольника.
        // На скользящем угле учитываем вытянутый след пикселя и на ней.
        float _nv = abs(dot(nonPerturbedNormal, normalize(vViewPosition)));
        float _floorR = max(uSpecAA.w, mix(uGrazing, 0., smoothstep(.04, .46, _nv)));
        float _r = max(material.roughness, _floorR);
        float _a2 = _r * _r;
        material.roughness = clamp( pow( _a2 * _a2 + _var, 0.25 ), 0.0525, 1.0 );
        #ifdef USE_CLEARCOAT
          vec3 _cnx = dFdx( clearcoatNormal ), _cny = dFdy( clearcoatNormal );
          float _cv = min( max( dot( _cnx, _cnx ) + dot( _cny, _cny ), _gv ) * uSpecAA.y, uSpecAA.z );
          float _cr = max(material.clearcoatRoughness, _floorR);
          float _ca2 = _cr * _cr;
          material.clearcoatRoughness = clamp( pow( _ca2 * _ca2 + _cv, 0.25 ), 0.0525, 1.0 );
        #endif
      }`;
    // frame.adopt() внутри enliven() уже раскрывает #include <lights_physical_fragment> и <lights_fragment_begin>,
    // поэтому вставляемся по живому якорю сразу после инициализации PhysicalMaterial и до расчёта всех бликов и IBL!
    if (shader.fragmentShader.includes('vec3 geometryPosition = - vViewPosition;')) {
      shader.fragmentShader = shader.fragmentShader.replace('vec3 geometryPosition = - vViewPosition;', `${aa}\nvec3 geometryPosition = - vViewPosition;`);
    } else {
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${aa}`);
    }
  };
  mat.customProgramCacheKey = () => prevKey.call(mat) + (centroid ? '|specAA-centroid' : '|specAA') + (radius ? '-radius' : '');
  mat.userData.plain = false;
  return mat;
}

// Одинаковая сатиновая полировка на ложках и подстаканниках. При ширине
// пикселя в несколько мм расширяем блик даже на плоской части чеканки.
export function satinSilver(color, finish = {}) {
  return specAA(std({ color, metalness: .82, roughness: .33, envMapIntensity: .96 }, {
    shade: false, ...finish,
    fPars: 'uniform vec3 uAmbSky, uAmbGnd;\n' + (finish.fPars ?? ''),
    fRough: /* glsl */`
      float pxSilver = length(dFdx(vViewPosition.xy / vViewPosition.z)) * vViewPosition.z;
      float satin = smoothstep(.00035, .00155, pxSilver);
      roughnessFactor += .14 * satin;
    `,
    fEnd: /* glsl */`{
      // Издалека в пиксель попадает целая дуга металла. В её среднем
      // отражении важны также прямой свет солнца и тёплый свет лампы.
      float distant = smoothstep(.0006, .0032, pxSilver);
      vec3 incident = vec3(0.);
      #if NUM_DIR_LIGHTS > 0
        incident = directLight.color;
      #endif
      #if NUM_POINT_LIGHTS > 0
        if (uLampCount > 0.) {
          IncidentLight lamp;
          getPointLightInfo(pointLights[0], geometryPosition, lamp);
          incident += lamp.color;
        }
      #endif
      vec3 ambient = (mix(uAmbGnd, uAmbSky, .34) + .055 * distant * incident) * diffuseColor.rgb;
      float spread = .20 + .40 * smoothstep(.38, .86, material.roughness);
      outgoingLight = mix(outgoingLight, ambient, satin * mix(spread, .76, distant));
    }`,
  }), { scale: 2.8, maxVar: .64, minR: .20, grazing: .42, centroid: true });
}
/** Старая краска поверх сосны: wear — насколько стёрта, tone — цвет слоя. Единый шейдер для всех крашеных досок дома (uTraffic через uniform). */
export function painted(tone, { wear = .3, rough = .62, bare = [1, 1, 1], traffic = false, env = 1, dew = null, nScale = .55 } = {}) {
  const w = applyRep(wood());
  return std({ map: w.map, normalMap: w.normalMap, roughnessMap: w.roughnessMap, normalScale: new THREE.Vector2(nScale, nScale), envMapIntensity: env }, {
    dew, uniforms: { uTone: { value: new THREE.Color(...tone) }, uBare: { value: new THREE.Color(...bare) }, uWear: { value: wear }, uRough: { value: rough }, uTraffic: { value: traffic ? 1 : 0 } },
    fPars: `uniform vec3 uTone, uBare; uniform float uWear, uRough, uTraffic; float gPaint;
      float ph(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); } float pn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y); }`,
    fColor: /* glsl */`
      { vec4 wood = texture2D(map, vMapUv, uTraffic * .85);
        float keep = wood.a, big = pn(vWPos.xz*1.7 + vWPos.y*2.3)*.6 + pn(vWPos.xy*5.1 + vWPos.z*4.)*.4; float th = uWear + (big - .5)*.34;
        if (uTraffic > .5) { vec2 q = vWPos.xz; float walk = (1. - smoothstep(.1, 1.5, length((q - vec2(.95, 1.9))*vec2(.8,1.)))) + (1. - smoothstep(.2, 1.3,length((q - vec2(3.5,-1.5))*vec2(.62,1.)))) + (1. - smoothstep(.1, .75,abs(q.y - 1.25 + .25*sin(q.x*1.3))))*.75 + (1. - smoothstep(.05, .45,abs(q.y + 1.18)))*.45; th += min(walk, 1.)*.30; th += (1. - smoothstep(-2.1, -1.75, q.y))*.22; }
        // На настиле границу краски усредняем по размеру пикселя на доске.
        // Производная самой маски прыгает при переходе через тонкое волокно.
        float span = fwidth(vMapUv.y) * float(textureSize(map, 0).y);
        float fw = mix(max(.055, fwidth(keep)*1.6), .125 + .105*smoothstep(.8, 7., span), uTraffic);
        gPaint = smoothstep(th - fw, th + fw, keep); float edge = smoothstep(th - .11 - fw, th - .01, keep)*(1. - gPaint);
        vec3 grain = wood.rgb, paint = uTone*(.86 + .22*keep + .10*big)*mix(vec3(1.), grain*2.1, .16);
        diffuseColor.rgb = mix(grain*uBare*(1. - .35*edge), paint, gPaint); diffuseColor.a = 1.; }`,
    fRough: 'roughnessFactor = mix(min(1., roughnessFactor*1.08), uRough + .12*(1. - gPaint), gPaint);',
  });
}
/**
 * Усадебная белая краска: топлёное молоко в несколько слоёв. Положена кистью вдоль волокна, ни сколов, ни чёрных штрихов;
 * только у подножий, в швах и на горизонтальных полочках легла тёплая патина.
 */
export function ivory(tone, { rough = .58, dew = null } = {}) {
  const w = applyRep(wood());
  return specAA(std({ map: w.map, normalMap: w.normalMap, normalScale: new THREE.Vector2(.12, .12) }, {
    dew, uniforms: { uTone: { value: new THREE.Color(...tone) }, uRough: { value: rough } },
    fPars: `uniform vec3 uTone; uniform float uRough; float gPat;
      float ph(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); } float pn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y); }`,
    fColor: /* glsl */`
      { vec2 grain = vWPos.xy*15. + vWPos.z*12.;
        float keep = 1. - smoothstep(.32, .92, length(fwidth(grain)));
        vec4 g = texture2D(map, vMapUv); float brush = dot(g.rgb, vec3(.3, .5, .2)) - .30, big = pn(vWPos.xz*1.3 + vWPos.y*.9)*.6 + pn(vWPos.xy*3.1 + vWPos.z*2.7)*.4, fine = mix(.5, pn(grain), keep);
        float foot = (1. - smoothstep(.0, .20, vWPos.y))*step(-.05, vWPos.y) + (1. - smoothstep(.0, .11, abs(vWPos.y - .965)))*.45; gPat = clamp(foot*(.35 + .75*fine) + smoothstep(.62, .95, big)*.30, 0., 1.);
        vec3 paint = uTone*(.955 + .085*big)*(1. + clamp(brush, -.18, .12)*.26); diffuseColor.rgb = mix(paint, paint*vec3(.80, .715, .585), gPat*.55); diffuseColor.a = 1.; }`,
    fRough: 'roughnessFactor = uRough + .16*gPat;',
  }), { scale: 1.2, maxVar: .25 });
}
// На белых ручках и на расписной чашке одна глазурь и один вариант USE_MAP.
function china(map, color = 0xffffff) {
  return specAA(phys({
    map, color, roughness: .105, clearcoat: .88, clearcoatRoughness: .062, envMapIntensity: 1.18, side: THREE.DoubleSide,
  }, { shade: false, glow: { back: .16, fwd: .12, pow: 3.2 }, glowTint: [.96, .78, .60] }),
  { scale: 2.1, ccScale: 2.6, maxVar: .58 });
}

/** Общая политура стола и гнутого бука. Оттенок, масштаб волокна и блеск у них разные. */
function polishedWood(bent) {
  const a = ASSETS.walnut ?? applyRep(bentwood());
  const scale = bent ? .10 : ASSETS.walnut ? .16 : .14;
  const base = {
    map: a.map, normalMap: a.normalMap, roughnessMap: a.roughnessMap,
    normalScale: new THREE.Vector2(scale, scale), roughness: 1,
    clearcoat: bent ? .34 : .26, clearcoatRoughness: bent ? .32 : .38, envMapIntensity: bent ? .92 : .88,
  };
  if (!ASSETS.walnut) return phys({ ...base, color: bent ? 0xdec4a8 : 0xc8a484 });
  return phys(base, {
    uniforms: {
      uFinish: { value: bent ? new THREE.Vector4(.98, .94, .85, .66) : new THREE.Vector4(1.02, .97, .89, .78) },
      uGrain: { value: bent ? new THREE.Vector3(5.4, 6.8, 4.7) : new THREE.Vector3(4.6, 6.2, 3.9) },
      uMacro: { value: bent ? new THREE.Vector2(.965, .07) : new THREE.Vector2(.96, .08) },
      uPolish: { value: bent ? new THREE.Vector3(.92, .06, -.05) : new THREE.Vector3(1.04, .07, -.06) },
      uLimits: { value: bent ? new THREE.Vector2(.28, .54) : new THREE.Vector2(.32, .62) },
    },
    fPars: 'uniform vec4 uFinish; uniform vec3 uGrain, uPolish; uniform vec2 uMacro, uLimits; float gGrain;',
    fColor: /* glsl */`{
      float lum = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
      gGrain = smoothstep(.040, .185, lum);
      vec3 warm = pow(max(diffuseColor.rgb, vec3(1e-4)), vec3(uFinish.w)) * uFinish.rgb;
      diffuseColor.rgb = warm * (uMacro.x + uMacro.y * sin(dot(vWPos, uGrain)));
    }`,
    fRough: 'roughnessFactor = clamp(roughnessFactor * uPolish.x + mix(uPolish.y, uPolish.z, gGrain), uLimits.x, uLimits.y);',
  });
}

export const M = {
  get trim() { return once('trim', () => ivory([.775, .705, .570], { rough: .62, dew: 'smoothstep(.55, .92, wn.y)*(1. - smoothstep(-1.95, -1.55, vWPos.z))*step(.3, vWPos.y)*step(vWPos.y, 1.2)' })); },            // слоновая кость: чуть теплее вишнёвого цвета
  get trimFine() { return once('trimFine', () => ivory([.795, .728, .592], { rough: .58 })); },
  get wall() { return once('wall', () => painted([.335, .375, .305], { wear: .225, rough: .74 })); }, // шалфейно-серый тёс
  get ceiling() { return once('ceil', () => ivory([.74, .725, .665], { rough: .82 })); },
  get floor() { return once('floor', () => painted([.60, .39, .19], { wear: .44, rough: .67, nScale: .18, bare: [1.38, 1.22, .94], traffic: true })); },
  get bare() { return once('bare', () => { const w = applyRep(wood()); return std({ map: w.map, normalMap: w.normalMap, roughnessMap: w.roughnessMap, color: 0xcfc8bc }); }); },
  get grey() { return once('grey', () => { const w = applyRep(wood()); return std({ map: w.map, normalMap: w.normalMap, normalScale: new THREE.Vector2(.26, .26), roughness: .86, envMapIntensity: .48, color: 0xb9b1a3 }, { dew: '.32*smoothstep(.55, .92, wn.y)*step(vWPos.z, -2.05)*(1. - smoothstep(1.4, 4.2, length(vWPos - cameraPosition)))' }); }); },
  get dark() { return once('dark', () => polishedWood(false)); },
  get bent() { return once('bent', () => polishedWood(true)); },
  get handle() { return once('handle', () => phys({ color: 0x24110a, roughness: .38, clearcoat: .7, clearcoatRoughness: .2 }, { shade: false })); },
  get brass() { return once('brass', () => { const b = brass(); return specAA(std({ map: b.map, roughnessMap: b.roughnessMap, normalMap: b.normalMap, normalScale: new THREE.Vector2(.07, .07), color: new THREE.Color(.84, .59, .24), metalness: 1, roughness: 1.08 }, { shade: false }), { scale: 2.8, maxVar: .66, minR: .15, grazing: .39 }); }); },
  get brassDull() { return once('brassDull', () => { const b = brass(); return specAA(std({ map: b.map, roughnessMap: b.roughnessMap, normalMap: b.normalMap, normalScale: new THREE.Vector2(.06, .06), color: new THREE.Color(.62, .42, .18), metalness: 1, roughness: 1.42 }, { shade: false }), { scale: 2.2, maxVar: .58, minR: .18, grazing: .40 }); }); },
  get silver() { return once('silver', () => satinSilver(new THREE.Color(.93, .92, .89))); },
  get iron() { return once('iron', () => std({ color: 0x1c1a19, metalness: .6, roughness: .62 }, { shade: false })); },
  // Твёрдый глазурованный кузнецовский костяной фарфор: звонкий глянец на гладких стенках + честный Kaplanyan-фильтр clearcoat против ряби кромок тарелок
  china(kind) { return once('china' + kind, () => china(porcelain(kind))); },
  get white() { return once('white', () => {
    const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    white.needsUpdate = true;
    return china(white, 0xfbf9f3);
  }); },
  glass(o = {}) { return once('glass' + JSON.stringify(o), () => { const m = std({ color: o.color ?? 0xf4f4f0, roughness: o.rough ?? .04, metalness: 0, transparent: true, side: o.side ?? THREE.DoubleSide, envMapIntensity: o.env ?? 1.0, depthWrite: o.depth ?? true }, { shade: o.shade ?? true, glass: { min: o.min ?? .04, max: o.max ?? .58, pow: o.pow ?? 2.6, spec: o.spec ?? .65 } }); return m; }); },
  cloth(color = 0xffffff, o = {}) { return once('cloth' + color + JSON.stringify(o), () => { const l = applyRep(linen()); return std({ map: l.map, normalMap: l.normalMap, normalScale: new THREE.Vector2(.5, .5), roughness: .94, color, side: THREE.DoubleSide }, { shade: o.shade ?? true, glow: { back: o.back ?? .22, fwd: .2, pow: 3 } }); }); },
  get cane() { return once('cane', () => { const c = cane(); return std({ map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(.18, .18), roughness: .74, side: THREE.DoubleSide }, { glow: { back: .16, fwd: .10 } }); }); },
  get straw() { return once('straw', () => std({ map: straw(), roughness: .78, side: THREE.DoubleSide }, { glow: { back: .3, fwd: .2 } })); },
  get void() { return once('void', () => enliven(new THREE.MeshStandardMaterial({ color: 0x0b0907, roughness: 1 }), {})); },
};
