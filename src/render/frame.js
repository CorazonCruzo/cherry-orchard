// Общий буфер кадра. Глаз, солнце, лампы, ветер, дымка и свет комнат одни на всю усадьбу, но three рассылает их каждой из сотни программ
// заново: сотни команд в кадре об одном и том же. Здесь они лежат в одном блоке (std140, точка привязки 0), который видят все материалы,
// и обновляются одной командой на снимок. Общие карты (тени, маска крон, свет комнат) стоят в своих постоянных гнёздах и не переставляются от материала к материалу. Картинка от этого не меняется, а процессору остаётся время на ровный шаг.
import * as THREE from 'three';

const LAMPS = 3, type = v => typeof v === 'number' ? 'float' : v.isVector2 ? 'vec2' : v.isVector3 || v.isColor ? 'vec3' : v.isVector4 ? 'vec4' : v.isMatrix4 ? 'mat4' : null, SIZE = { float: 1, vec2: 2, vec3: 3, vec4: 4, mat4: 16 }, ALIGN = { float: 1, vec2: 2, vec3: 4, vec4: 4, mat4: 4 };
const own = { eView: { value: new THREE.Matrix4() }, eSunM: { value: [new THREE.Matrix4()] }, eLampM: { value: [new THREE.Matrix4()] }, eEye: { value: new THREE.Vector3() } }, lamp = { value: null }, _v = new THREE.Vector3();

class Frame {
  constructor() { this.items = []; this.names = new Set(); this.size = 0; this.lines = []; this.maps = []; }
  /** Объявить значения общими. Числа ложатся в блок, картам достаются гнёзда с последнего вниз: three занимает их с нулевого вверх. */
  share(set) {
    for (const [name, u] of Object.entries(set)) {
      if (/^t[A-Z]/.test(name)) { this.map(name, u); continue; }
      const list = Array.isArray(u.value), first = list ? u.value[0] : u.value, t = first == null ? null : type(first); if (!t) continue; if (this.names.has(name)) throw new Error(`Общее значение «${name}» объявлено дважды`);
      const a = list ? 4 : ALIGN[t], at = Math.ceil(this.size / a) * a, step = Math.ceil(SIZE[t] / 4) * 4, n = list ? u.value.length : 1; this.size = at + (list ? step * n : SIZE[t]); this.items.push({ u, at, step, list, n, t }); this.names.add(name); this.lines.push(`${t} ${name}${list ? `[${n}]` : ''};`);
    } return this;
  }
  map(name, u) { this.maps.push({ name, u, slot: 15 - this.maps.length }); this.names.add(name); }
  lampMap() { this.map('eLampMap', lamp); }
  /** Гнёзда вписываются в программу один раз, когда ею впервые пользуются. */
  attach(renderer) {
    const gl = renderer.getContext(), use = gl.useProgram.bind(gl), known = new WeakSet(); this.r = renderer;
    gl.useProgram = p => { use(p); if (!p || known.has(p)) return; known.add(p); for (const { name, slot } of this.maps) { const at = gl.getUniformLocation(p, name); if (at) gl.uniform1i(at, slot); } };
  }
  begin() {   // лампы и солнце — в координатах глаза, как их ждут формулы three
    this.size = Math.ceil(this.size / 4) * 4; this.sunAt = this.size; this.size += 8; this.lampAt = this.size; this.size += 12 * LAMPS; this.data = new Float32Array(this.size);
    this.head = `struct DirectionalLight { vec3 direction; vec3 color; };\nstruct PointLight { vec3 position; vec3 color; float distance; float decay; };\nlayout(std140) uniform Estate { ${this.lines.join(' ')} DirectionalLight eSuns[1]; PointLight eLamps[${LAMPS}]; };\n#define viewMatrix eView\n#define cameraPosition eEye\n#define modelViewMatrix (eView*modelMatrix)\n#define directionalShadowMatrix eSunM\n#define pointShadowMatrix eLampM\n#define directionalLights eSuns\n#define pointLights eLamps\n`;
  }
  /** Перевести шейдеры материала на общий блок: вставки three раскрываются, из объявлений уходит всё, что уже лежит в блоке. */
  adopt(shader) {
    if (!this.head) this.begin(); const gone = new Set([...this.names, 'directionalLights', 'pointLights', 'directionalShadowMatrix', 'pointShadowMatrix', 'pointShadowMap']);
    const unfold = s => s.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (_, k) => { if (THREE.ShaderChunk[k] === undefined) throw new Error(`Нет вставки ${k}`); return unfold(THREE.ShaderChunk[k]); });
    const strip = s => unfold(s).replace(/struct (?:PointLight|DirectionalLight) \{[^}]*\};/g, '').replace(/\buniform\s+((?:highp|mediump|lowp)\s+)?(\w+)\s+([^;{}]+);/g, (all, p = '', t, names) => { const keep = names.split(',').filter(n => !gone.has(n.trim().split(/[\s[]/)[0])); return keep.length ? `uniform ${p}${t} ${keep.join(',').trim()};` : ''; });
    const f = strip(shader.fragmentShader), maps = this.maps.map(({ name }) => name).filter(n => n === 'eLampMap' ? /pointShadowMap/.test(f) : new RegExp(`\\b${n}\\b`).test(f)).map(n => n === 'tRoom' ? 'uniform highp sampler3D tRoom;' : n === 'eLampMap' ? 'uniform sampler2D eLampMap[1];\n#define pointShadowMap eLampMap' : `uniform highp sampler2D ${n};`).join('\n');
    shader.vertexShader = this.head + strip(shader.vertexShader); shader.fragmentShader = `${this.head}${maps}\n${f}`; for (const k of this.names) delete shader.uniforms[k];
  }
  /** Одна отправка на снимок: после карт теней, до первой вещи. */
  send(renderer, camera, sun, lamps) {
    if (!this.head) return; const gl = renderer.getContext(), d = this.data, view = camera.matrixWorldInverse; own.eView.value.copy(view); own.eEye.value.setFromMatrixPosition(camera.matrixWorld); own.eSunM.value[0].copy(sun.shadow.matrix); own.eLampM.value[0].copy(lamps[0].shadow.matrix);
    for (const { u, at, step, list, n, t } of this.items) { const v = u.value; if (list) for (let i = 0; i < n; i++) t === 'float' ? d[at + i * step] = v[i] : v[i].toArray(d, at + i * step); else t === 'float' ? d[at] = v : v.toArray(d, at); }
    const s = this.sunAt; _v.copy(sun.position).sub(sun.target.position).transformDirection(view).toArray(d, s); d[s + 4] = sun.color.r * sun.intensity; d[s + 5] = sun.color.g * sun.intensity; d[s + 6] = sun.color.b * sun.intensity;
    for (let i = 0; i < LAMPS; i++) { const l = lamps[i], k = this.lampAt + i * 12; _v.setFromMatrixPosition(l.matrixWorld).applyMatrix4(view).toArray(d, k); d[k + 4] = l.color.r * l.intensity; d[k + 5] = l.color.g * l.intensity; d[k + 6] = l.color.b * l.intensity; d[k + 7] = l.distance; d[k + 8] = l.decay; }
    lamp.value = lamps[0].shadow.map?.texture ?? null; const { state, properties } = renderer;
    for (const { u, slot } of this.maps) { const t = u.value, flat = !t?.isData3DTexture; if (t && !t.isRenderTargetTexture && !t.isDepthTexture && t.version > 0 && properties.get(t).__version !== t.version) renderer.initTexture(t); state.activeTexture(gl.TEXTURE0 + slot); state.bindTexture(flat ? gl.TEXTURE_2D : gl.TEXTURE_3D, t ? properties.get(t).__webglTexture : undefined); } state.activeTexture(gl.TEXTURE0);
    if (!this.buffer) this.buffer = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, this.buffer); gl.bufferData(gl.UNIFORM_BUFFER, d, gl.DYNAMIC_DRAW); if (!this.bound) { this.bound = true; gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.buffer); }
  }
}
export const frame = new Frame().share(own);
