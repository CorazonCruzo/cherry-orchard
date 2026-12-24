// Единая физическая оптика снежно-белого чеховского цветения (Prunus cerasus).
// Используется одинаково для геройских вишен, 3D-скульптурных цветков, средних close3d и всех 180 импосторов сада —
// благодаря этому ближние ветви и дальнее белое море сада живут в одном свете во всех 5 настроениях (утро, золото, полдень, гроза, сумерки).
export const CHERRY_LIGHT_GLSL = /* glsl */`
float cherryLum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }

// Рассеянный свет и многократное переотражение в снежно-белых лепестках:
// нижняя сторона облака остаётся светло-жемчужной (не проваливается в грязный серо-лиловый), а в сумерках бережно серебрится.
vec3 cherryIndirect(vec3 albedo, vec3 Nc, float openness, float skyChroma, float scatter) {
  float h = .66 + .22 * clamp(Nc.y, -1., 1.);
  vec3 hemi = mix(uAmbGnd, uAmbSky, h);
  vec3 diffuseSky = mix(vec3(cherryLum(hemi)), hemi, skyChroma);
  float ao = mix(.82, 1., clamp(openness, 0., 1.));
  vec3 multiScatter = vec3(cherryLum(uAmbSky)) * scatter * (1. - .45 * clamp(openness, 0., 1.));
  return albedo * ao * (diffuseSky + multiScatter);
}

// Прямой и проходящий свет сквозь тонкий фарфор лепестка (тёплый кремово-золотой просвет на контровом солнце).
vec3 cherryDirect(vec3 albedo, vec3 N, vec3 Np, vec3 L, vec3 V, vec3 sunCol, float sunVis, float transmission) {
  float nl = dot(N, L);
  float wrap = clamp((nl + .44) / 1.44, 0., 1.);
  float back = max(-dot(Np, L), 0.);
  float forward = pow(max(dot(-V, L), 0.), 4.0);
  vec3 throughTint = vec3(1., .975, .91);
  vec3 reflection = albedo * (.82 * wrap);
  vec3 through = albedo * throughTint * transmission * (.26 + .74 * back) * (.55 + .45 * forward);
  return sunCol * sunVis * (reflection + through) * 0.318309886;
}
`;
