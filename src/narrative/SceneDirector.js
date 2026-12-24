// Режиссёр сцены — единственная дверь для будущего слоя эссе. Знает зоны, настроения, предметы, звук
// и «каналы преображения»; не знает ничего о содержании текста. Доступен как window.estateDirector.
import { clamp, easeSine, lerp } from '../core/util.js';
import { MOODS } from '../atmosphere/moods.js';

export class SceneDirector {
  constructor(stage) {
    this.stage = stage; this.listeners = new Map(); this.chapters = new Map(); this.bindings = []; this.tweens = new Map(); this.current = { zone: null, mood: null, chapter: null };
    /** Каналы: имя → { value, apply(v), min, max }. Любую величину сцены можно плавно вести из эссе. */
    this.channels = new Map();
  }
  // ── События: zone, mood, wind, item, samovar, lamp, chapter, channel, cue ──
  on(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type).add(fn); return () => this.listeners.get(type)?.delete(fn); }
  once(type, fn) { const off = this.on(type, e => { off(); fn(e); }); return off; }
  emit(type, detail = {}) { for (const fn of [...this.listeners.get(type) ?? [], ...this.listeners.get('*') ?? []]) fn({ type, ...detail }); for (const b of this.bindings) if (b.on === type && (!b.when || b.when(detail))) { if (b.once && b.fired) continue; b.fired = true; this.say(b.text, b); b.run?.(detail, this); } }

  // ── Камера и атмосфера ──
  /** Перелёт камеры в зону. → Promise */
  async goTo(id, opt = {}) { const z = this.stage.registry.get(id); if (!z) throw new Error(`Нет зоны «${id}»`); this.emit('zone:leave', { zone: this.current.zone, to: id }); this.current.zone = id; this.emit('zone:start', { zone: id }); const ok = await this.stage.rig.fly(z, opt); if (ok !== false) this.emit('zone', { zone: id }); return ok; }
  /** Произвольный кадр: { eye, look, fov?, focus?, aperture?, seconds? } */
  frame(pose) { return this.stage.rig.fly({ id: 'frame', orbit: 0, yaw: [-.5, .5], pitch: [-.3, .3], fov: 46, focus: 4, aperture: .4, ...pose }, pose); }
  async setMood(id, { seconds = 7 } = {}) { const m = MOODS[id]; if (!m) throw new Error(`Нет настроения «${id}»`); this.current.mood = id; this.stage.applyMoodSide(id, seconds); this.emit('mood:start', { mood: id }); await this.stage.atmosphere.go(id, seconds); this.emit('mood', { mood: id }); }
  /** 0 — штиль, .35 — ветерок, 1 — порыв. */
  setWind(v) { this.stage.wind.set(v); this.emit('wind', { value: v }); }

  // ── Предметы ──
  get samovar() {
    const s = this.stage.samovar, d = this;
    return {
      stoke() { s.setDraft(true); d.stage.audio?.ember(); d.emit('samovar', { act: 'stoke' }); },
      draft(open) { const on = open === undefined ? s.toggleDraft() : (s.setDraft(open), s.draftOpen); on ? d.stage.audio?.ember() : d.stage.audio?.metal(.05); d.emit('samovar', { act: on ? 'draft-open' : 'draft-close' }); return on; },
      toggleDraft() { return this.draft(); },
      brew(on = !s.isBrewing) { const ok = s.pourTea(on); if (ok) d.stage.audio?.china(.04); d.emit('samovar', { act: on ? 'brew-start' : 'brew-stop' }); return ok; },
      tap(open = !s.tapOpen) { s.setTap(open); d.emit('samovar', { act: open ? 'tap-open' : 'tap-close' }); },
      refill() { s.refill(); d.stage.audio?.china(.04); d.emit('samovar', { act: 'refill' }); return true; },
      get temperature() { return s.temp; }, get boiling() { return s.boiling; }, get draftOpen() { return s.draftOpen; }, get water() { return s.water; }, get cup() { return d.stage.cups.pour.level; },
      settle: (t, f) => s.settle(t, f),
    };
  }
  /** Лампы: 'table' — на веранде; 'dining', 'seni', 'nursery', 'study' — в комнатах; 'all' — все. on: true, false, доля 0…1 или ничего — переключить. */
  lamp(on, id = 'table') { const s = this.stage; if (id === 'all') on ??= !(s.lamp.target > .5 || Object.values(s.rooms.lamps).some(v => v > .4)); if (id === 'table' || id === 'all') { s.lamp.set(on ?? s.lamp.target < .5); this.emit('lamp', { id: 'table', on: s.lamp.target > .5 }); } if (id !== 'table') { s.rooms.setLamp(id, on); for (const k of id === 'all' ? Object.keys(s.rooms.lamps) : [id]) this.emit('lamp', { id: k, on: s.rooms.isLit(k) }); } }
  /** Звуковая реплика: 'string' — далёкий звук лопнувшей струны, 'axe' — топор в саду, 'thunder', 'cuckoo'. */
  cue(name, opt) { this.stage.audio?.cue(name, opt); this.emit('cue', { name }); }

  // ── Преображение ──
  channel(name, def) { this.channels.set(name, { min: 0, max: 1, value: 0, ...def }); return this; }
  /** Плавно вести канал: transform('bloom', 0, { seconds: 40 }) — сад облетает. */
  transform(name, to, { seconds = 6, ease = easeSine } = {}) { const c = this.channels.get(name); if (!c) throw new Error(`Нет канала «${name}»`); to = clamp(to, c.min, c.max); this.tweens.get(name)?.done(false); if (seconds <= 0) { c.value = to; c.apply(to); return Promise.resolve(true); } return new Promise(done => this.tweens.set(name, { c, from: c.value, to, t: 0, T: seconds, ease, done })); }

  // ── Слой текста ──
  /** Глава: { id, zone?, mood?, wind?, channels?: {имя: значение}, text?, enter?(d), leave?(d), seconds? } */
  chapter(def) { this.chapters.set(def.id, def); return this; }
  async play(id) { const c = this.chapters.get(id); if (!c) throw new Error(`Нет главы «${id}»`); const prev = this.chapters.get(this.current.chapter); await prev?.leave?.(this); this.current.chapter = id; this.emit('chapter:start', { chapter: id }); const s = c.seconds, jobs = []; if (c.mood && c.mood !== this.current.mood) jobs.push(this.setMood(c.mood, s === undefined ? {} : { seconds: s })); if (c.wind !== undefined) this.setWind(c.wind); for (const [k, v] of Object.entries(c.channels ?? {})) jobs.push(this.transform(k, v, s === undefined ? {} : { seconds: s })); if (c.zone) jobs.push(this.goTo(c.zone, s === undefined ? {} : { seconds: s })); if (c.text) this.say(c.text, c); await c.enter?.(this); await Promise.all(jobs); this.emit('chapter', { chapter: id }); }
  /** Привязать фрагмент к событию: bind({ on: 'samovar', when: e => e.act === 'stoke', text: '…', once: true }) */
  bind(b) { this.bindings.push(b); return () => { this.bindings = this.bindings.filter(x => x !== b); }; }
  /** Показать фрагмент на бумажной полосе. Пустая строка убирает её. */
  say(text, opt = {}) { if (text !== undefined) this.stage.ui?.say(text, opt); }

  update(dt) { for (const [name, w] of this.tweens) { w.t = Math.min(1, w.t + dt / w.T); w.c.value = lerp(w.from, w.to, w.ease(w.t)); w.c.apply(w.c.value); if (w.t >= 1) { this.tweens.delete(name); w.done(true); this.emit('channel', { name, value: w.to }); } } }
  get state() { const s = this.stage; return { ...this.current, wind: s.wind.target, lamp: s.lamp.target, lamps: { table: s.lamp.target, ...s.rooms.lamps }, area: s.rooms.area ?? 'garden', temperature: Math.round(s.samovar.temp), cup: s.cups.pour.level, channels: Object.fromEntries([...this.channels].map(([k, c]) => [k, c.value])) }; }
}
