// Единая физическая оптика снежно-белого чеховского цветения (Prunus cerasus).
// Используется одинаково для геройских вишен, 3D-скульптурных цветков, средних close3d и всех 180 импосторов сада —
// благодаря этому ближние ветви и дальнее белое море сада живут в одном свете во всех 5 настроениях (утро, золото, полдень, гроза, сумерки).
export const CHERRY_LIGHT_GLSL = /* glsl */`
float cherryLum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }

// Рассеянный свет и многократное переотражение в снежно-белых лепестках:
// тени внутри кроны ощутимо глубже, чем на освещённых шапках, но остаются чистым светлым жемчугом (без грязной серости).
vec3 cherryIndirect(vec3 albedo, vec3 Nc, float openness, float skyChroma, float scatter) {
  float h = .60 + .30 * clamp(Nc.y, -1., 1.);
  vec3 hemi = mix(uAmbGnd, uAmbSky, h);
  vec3 diffuseSky = mix(vec3(cherryLum(hemi)), hemi, skyChroma);
  float open = clamp(openness, 0., 1.);
  float ao = mix(.66, 1., open);
  vec3 multiScatter = vec3(cherryLum(uAmbSky)) * scatter * (.56 + .34 * open);
  return albedo * ao * (diffuseSky + multiScatter);
}

// Прямой и проходящий свет сквозь тонкий фарфор лепестка: выразительная светотень объёма кроны + тёплый кремовый просвет.
vec3 cherryDirect(vec3 albedo, vec3 N, vec3 Np, vec3 L, vec3 V, vec3 sunCol, float sunVis, float transmission) {
  float nl = dot(N, L);
  float wrap = clamp((nl + .34) / 1.34, 0., 1.);
  float back = max(-dot(Np, L), 0.);
  float forward = pow(max(dot(-V, L), 0.), 3.8);
  vec3 throughTint = vec3(1., .975, .90);
  vec3 reflection = albedo * (1.08 * wrap);
  vec3 through = albedo * throughTint * transmission * (.24 + .76 * back) * (.52 + .48 * forward);
  return sunCol * sunVis * (reflection + through) * 0.318309886;
}
`;
