// Утончённая редакционная навигация в духе La Belle Époque: тонкие SVG-глифы для мест и погоды,
// клавиатура, касания и карточка лошадки-качалки.
import { TouchControls } from './touch.js';
import { MOODS } from '../atmosphere/moods.js';
import { PARTS } from '../zones/zones.js';
import { i18n } from '../core/i18n.js';
import { ZONE_GLYPHS, MOOD_GLYPHS, TOOL_GLYPHS } from './glyphs.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const windWord = (v, t) => v < .08 ? t.wind.calm : v < .55 ? t.wind.breeze : v < .85 ? t.wind.breezy : t.wind.gust;

export class Interface {
  constructor(root, director, { zones, onSound, onMountHorse, onDismountHorse, onRockHorse, off = false }) {
    this.root = root; this.d = director; this.zonesList = zones;
    if (off) root.classList.add('off'); this.off = off;
    this.currentMood = 'golden';
    this.windVal = .34;
    this.soundState = false;
    this.soundPending = false;
    this.horseCardVisible = false;
    this.ridingHorse = false;
    this.keysDrawerOpen = false;
    this.langMenuOpen = false;

    // 1. Заголовок усадьбы слева сверху
    const head = this.head = el('header', 'title');
    this.heading = el('h1', '', '');
    this.note = el('p');
    head.append(this.heading, this.note);

    // 2. Пульт времени суток и состояний природы справа сверху: компактная глифовая колонка с короткими подписями
    const moods = this.moods = el('nav', 'moods slip');
    this.moodBtns = [];
    for (const [id] of Object.entries(MOODS)) {
      const b = el('button', 'pick mood-pick');
      b.dataset.id = id;
      const g = el('span', 'g-wrap'); g.innerHTML = MOOD_GLYPHS[id] ?? '';
      const lbl = el('span', 'm-label');
      b.append(lbl, g);
      b.onclick = () => { b.blur(); director.setMood(id); };
      moods.append(b);
      this.moodBtns.push({ id, b, lbl });
    }

    // 3. Полупрозрачная ретро-подсказка клавиш справа (автоматически раскрывается верхом на лошадке и по кнопке «Клавиши»)
    const keysCard = this.keysCard = el('aside', 'retro-keys slip');
    this.keysTitle = el('p', 'rk-title');
    this.keysList = el('div', 'rk-rows');
    keysCard.append(this.keysTitle, this.keysList);

    // 4. Нижняя навигационная полоса: глифы мест + ветер + звук + клавиши + RU/EN + скрыть
    const dock = this.dock = el('div', 'dock');
    const bar = this.bar = el('div', 'bar slip');
    const touch = this.touch = new TouchControls(this);
    const z = this.zones = el('nav', 'group zones');
    this.partEls = [];
    this.zoneBtns = [];
    for (const p of PARTS) {
      const g = el('div', 'part'); g.setAttribute('role', 'group');
      const pname = el('span', 'part-name');
      const row = el('div', 'part-row');
      for (const q of zones.filter(q => q.part === p.id)) {
        const b = el('button', 'pick zone-pick');
        b.dataset.id = q.id;
        const ic = el('span', 'g-wrap'); ic.innerHTML = ZONE_GLYPHS[q.id] ?? '';
        const tx = el('span', 'z-label');
        b.append(ic, tx);
        b.onclick = () => { b.blur(); director.goTo(q.id); };
        row.append(b);
        this.zoneBtns.push({ id: q.id, idx: zones.indexOf(q) + 1, b, tx });
      }
      g.append(pname, row); z.append(g);
      this.partEls.push({ id: p.id, g, pname });
    }

    const tools = el('div', 'group tools');
    const wind = el('label', 'wind');
    const windIcon = el('span', 'g-wrap wind-g'); windIcon.innerHTML = TOOL_GLYPHS.wind;
    this.windName = el('span', 'wind-txt');
    this.wind = el('input'); Object.assign(this.wind, { type: 'range', min: 0, max: 1, step: .01 });
    this.wind.oninput = () => director.setWind(+this.wind.value);
    wind.append(windIcon, this.wind, this.windName);

    this.sound = el('button', 'pick icon-btn'); this.sound.setAttribute('aria-pressed', 'false');
    this.soundIcon = el('span', 'g-wrap'); this.soundIcon.innerHTML = TOOL_GLYPHS.soundOff;
    this.sound.append(this.soundIcon);
    this.sound.onclick = () => { this.sound.blur(); onSound(); };

    this.keysBtn = el('button', 'pick icon-btn keys-btn'); this.keysBtn.setAttribute('aria-pressed', 'false');
    const keysIc = el('span', 'g-wrap'); keysIc.innerHTML = TOOL_GLYPHS.keys;
    this.keysBtn.append(keysIc);
    this.keysBtn.onclick = () => {
      this.keysBtn.blur();
      this.keysDrawerOpen = !this.keysDrawerOpen;
      this.keysBtn.setAttribute('aria-pressed', String(this.keysDrawerOpen));
      this.syncKeysCard();
    };

    // Глобальный выбор языка (9 языков как в chestnykh: всплывающий пергаментный список вверх над панелью)
    const langWrap = this.langWrap = el('div', 'lang-wrap');
    this.langBtn = el('button', 'pick lang-btn');
    this.langBtn.type = 'button';
    this.langBtn.setAttribute('aria-haspopup', 'listbox');
    this.langBtn.setAttribute('aria-expanded', 'false');
    const globeIc = el('span', 'g-wrap lang-globe'); globeIc.innerHTML = TOOL_GLYPHS.globe;
    this.langCode = el('span', 'lang-code');
    const chevIc = el('span', 'g-wrap lang-chev'); chevIc.innerHTML = TOOL_GLYPHS.chevUp;
    this.langBtn.append(globeIc, this.langCode, chevIc);

    this.langMenu = el('div', 'lang-menu slip');
    this.langMenu.setAttribute('role', 'listbox');
    this.langMenu.inert = true;
    this.langOpts = [];
    for (const [code, name] of Object.entries(i18n.languages)) {
      const opt = el('button', 'lang-opt');
      opt.type = 'button';
      opt.setAttribute('role', 'option');
      opt.lang = code;
      opt.dataset.lang = code;
      opt.append(el('span', 'lo-name', name), el('span', 'lo-code', code.toUpperCase()));
      opt.onclick = () => {
        i18n.setLang(code);
        this.setLangMenu(false);
        this.langBtn.blur();
      };
      this.langMenu.append(opt);
      this.langOpts.push({ code, opt });
    }
    this.langBtn.onclick = e => {
      e.stopPropagation();
      this.setLangMenu(!this.langMenuOpen);
    };
    langWrap.append(this.langBtn, this.langMenu);

    this.hideBtn = el('button', 'pick icon-btn');
    const hideIc = el('span', 'g-wrap'); hideIc.innerHTML = TOOL_GLYPHS.hide;
    this.hideBtn.append(hideIc);
    this.hideBtn.onclick = () => { this.hideBtn.blur(); this.toggle(true); };

    tools.append(touch.walk, wind, this.sound, this.keysBtn, langWrap, this.hideBtn);
    bar.append(z, tools);

    // Кнопка возврата скрытого меню
    const show = this.showBtn = el('button', 'restore slip');
    show.onclick = () => { show.blur(); this.toggle(false); };

    // 5. Карточка обряда самовара слева внизу
    const rite = this.rite = el('section', 'rite slip');
    const row = el('p'); this.riteState = el('em'); this.riteTemp = el('span'); row.append(this.riteState, this.riteTemp);
    const th = el('div', 'therm'); this.therm = el('i'); th.append(this.therm);
    const acts = el('div', 'acts');
    this.bStoke = el('button'); this.bBrew = el('button'); this.bTap = el('button'); this.bLamp = el('button');
    for (const [button, glyph] of [[this.bStoke, 'embers'], [this.bBrew, 'pot'], [this.bTap, 'water'], [this.bLamp, 'wick']]) {
      button.innerHTML = TOOL_GLYPHS[glyph];
      button.append(el('span'));
      button.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse') return;
        this.hint(button.getAttribute('aria-label'));
        director.stage.hintUntil = performance.now() + 1700;
      });
      acts.append(button);
    }
    rite.append(row, th, acts);
    this.bStoke.onclick = () => director.samovar.toggleDraft();
    this.bBrew.onclick = () => director.stage.touchTeapot();
    this.bTap.onclick = () => director.stage.touchTap();
    this.bLamp.onclick = () => director.lamp();

    // 6. Карточка лошадки-качалки (в детской: можно качнуть рукой или сесть покачаться от первого лица!)
    const horseCard = this.horseCard = el('section', 'horse-card slip');
    const hHead = el('div', 'hc-head');
    const hGlyph = el('span', 'g-wrap'); hGlyph.innerHTML = TOOL_GLYPHS.horse;
    this.hcTitle = el('em'); hHead.append(hGlyph, this.hcTitle);
    const hActs = el('div', 'acts');
    this.bHorseRock = el('button');
    this.bHorseRide = el('button', 'hc-primary');
    hActs.append(this.bHorseRock, touch.reins, this.bHorseRide);
    horseCard.append(hHead, hActs);
    this.bHorseRock.onclick = () => { this.bHorseRock.blur(); onRockHorse?.(); };
    this.bHorseRide.onclick = () => {
      this.bHorseRide.blur();
      if (this.ridingHorse) onDismountHorse?.(); else onMountHorse?.();
    };

    this.remark = el('p', 'remark'); this.remark.setAttribute('aria-live', 'polite');
    this.fragment = el('article', 'fragment slip');
    const colophon = this.colophon = el('a', 'colophon');
    colophon.target = '_blank';
    colophon.rel = 'noopener author';
    dock.append(rite, horseCard, touch.walkPad, this.remark, bar, colophon);
    root.append(head, moods, keysCard, this.fragment, dock, show);
    const align = () => this.centerZone(this.d.current.zone, 'instant');
    const resize = new ResizeObserver(align);
    resize.observe(z);
    // При подгрузке другого алфавита меняется ширина самих разделов, а не рамки.
    for (const { g } of this.partEls) resize.observe(g);
    z.addEventListener('scroll', () => this.fadeEdges(), { passive: true });

    // Закрытие списка языков по клику снаружи или по Esc
    addEventListener('pointerdown', e => {
      if (this.langMenuOpen && !this.langWrap.contains(e.target)) this.setLangMenu(false);
    });

    // Горячие клавиши + живая подсветка ретро-клавиш ↑ ↓ ← → при нажатии!
    this.liveKeys = new Set();
    addEventListener('keydown', e => {
      if (e.code === 'Escape' && this.langMenuOpen) { this.setLangMenu(false); this.langBtn.focus(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName ?? '')) return;
      if (e.code === 'KeyH') this.toggle();
      if (e.code === 'KeyM') onSound();
      if (/^Digit[1-9]$/.test(e.code) && zones[+e.code.slice(5) - 1]) director.goTo(zones[+e.code.slice(5) - 1].id);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'Escape'].includes(e.code)) {
        this.liveKeys.add(e.code);
        this.pulseRetroKeys();
      }
    });
    addEventListener('keyup', e => {
      if (this.liveKeys.delete(e.code)) this.pulseRetroKeys();
    });
    addEventListener('blur', () => { this.liveKeys.clear(); this.pulseRetroKeys(); });

    director.on('zone:start', e => {
      this.mark(this.zones, e.zone);
      touch.setWalking(false);
      this.setLangMenu(false);
      this.rite.classList.remove('on');
      if (e.zone !== 'nursery' || this.ridingHorse) this.setHorsePanel(false, false);
    });
    director.on('mood:start', e => {
      this.currentMood = e.mood;
      this.mark(this.moods, e.mood);
      this.note.textContent = i18n.t.moods[e.mood]?.note ?? MOODS[e.mood].note;
    });
    director.on('wind', e => this.setWind(e.value));

    this.applyLocale();
    i18n.onChange(() => this.applyLocale());
  }

  /** Обновить все тексты интерфейса при смене языка. */
  applyLocale() {
    const t = i18n.t;
    this.touch.localize();
    const coarse = this.touch.coarse.matches;
    this.heading.textContent = t.siteTitle;
    this.note.textContent = t.moods[this.currentMood]?.note ?? '';
    this.moods.setAttribute('aria-label', t.ui.navMoods);
    this.zones.setAttribute('aria-label', t.ui.navPlaces);
    this.wind.setAttribute('aria-label', t.wind.aria);
    this.windName.textContent = windWord(this.windVal, t);
    this.sound.title = this.soundPending ? t.ui.soundPrompt : coarse ? t.ui.sound : t.ui.soundTitle;
    this.sound.setAttribute('aria-label', t.ui.sound);
    this.keysBtn.title = t.ui.keysTitle;
    this.keysBtn.setAttribute('aria-label', t.ui.keysBtn);
    this.langCode.textContent = i18n.lang.toUpperCase();
    this.langBtn.title = `${t.ui.langLabel}: ${i18n.languages[i18n.lang]}`;
    this.langBtn.setAttribute('aria-label', t.ui.langLabel);
    this.langMenu.setAttribute('aria-label', t.ui.langLabel);
    for (const { code, opt } of this.langOpts) opt.setAttribute('aria-selected', String(code === i18n.lang));
    this.hideBtn.title = coarse ? t.ui.hide : t.ui.hideTitle;
    this.hideBtn.setAttribute('aria-label', t.ui.hide);
    this.showBtn.textContent = t.ui.restore;
    this.showBtn.title = coarse ? t.ui.restore : t.ui.restoreTitle;
    this.colophon.textContent = t.ui.author;
    this.colophon.href = i18n.lang === 'en' ? 'https://chestnykh.net/' : `https://chestnykh.net/?lang=${i18n.lang}`;
    this.colophon.title = t.ui.authorTitle;
    this.colophon.setAttribute('aria-label', t.ui.authorTitle);
    this.rite.setAttribute('aria-label', t.rite.aria);
    this.hcTitle.textContent = t.horseCard.title;
    this.bHorseRock.textContent = t.horseCard.rock;
    this.bHorseRide.textContent = this.ridingHorse ? t.horseCard.dismount : t.horseCard.ride;
    for (const p of this.partEls) {
      const label = t.parts[p.id] ?? p.id;
      p.pname.textContent = label;
      p.g.setAttribute('aria-label', label);
    }
    for (const z of this.zoneBtns) {
      const loc = t.zones[z.id];
      z.tx.textContent = loc?.tab ?? z.id;
      z.b.title = coarse ? loc?.title ?? z.id : `${loc?.title ?? z.id} · ${t.ui.keyHint(z.idx)}`;
    }
    for (const m of this.moodBtns) {
      const loc = t.moods[m.id];
      m.lbl.textContent = loc?.short ?? m.id;
      m.b.title = loc?.title ?? m.id;
      m.b.setAttribute('aria-label', m.b.title);
    }
    this.centerZone(this.d.current.zone, 'instant');
    if (this.rite.classList.contains('on')) {
      const { samovar, cups, lamp } = this.d.stage;
      this.tick(samovar, cups.pour, lamp, true);
    }
    if (this.ridingHorse) {
      this.hint(this.rideHint);
      this.d.stage.hintUntil = performance.now() + 3400;
    }
    else if (this.remark.classList.contains('on')) this.hint('');
    this.syncKeysCard();
  }

  get rideHint() { return this.touch.coarse.matches ? i18n.t.touch.rockHint : i18n.t.horseCard.hintRiding; }

  /** Показать/обновить карточку лошадки-качалки и режим катания от первого лица. */
  setHorsePanel(visible, riding = false) {
    if (this.ridingHorse !== riding) {
      this.touch.stop();
      if (riding) this.touch.setWalking(false);
      if (!riding) this.hint('');
    }
    this.root.classList.toggle('riding', riding);
    this.horseCardVisible = visible;
    this.ridingHorse = riding;
    this.horseCard.classList.toggle('on', visible && !this.off);
    this.bHorseRock.style.display = riding ? 'none' : '';
    this.bHorseRide.textContent = riding ? i18n.t.horseCard.dismount : i18n.t.horseCard.ride;
    this.syncKeysCard();
  }

  /** Отрисовать полупрозрачную ретро-подсказку клавиш справа (верхом на лошадке или при прогулке). */
  syncKeysCard() {
    const t = i18n.t.keys;
    const show = !this.touch.coarse.matches && !this.off && (this.ridingHorse || this.keysDrawerOpen);
    this.keysCard.classList.toggle('on', show);
    this.keysCard.classList.toggle('riding', this.ridingHorse);
    if (!show) return;
    this.keysTitle.textContent = this.ridingHorse ? t.horseTitle : t.strollTitle;
    const rows = this.ridingHorse
      ? [
          { keys: [['↑', 'ArrowUp KeyW']], text: t.horseForward },
          { keys: [['↓', 'ArrowDown KeyS']], text: t.horseBack },
          { keys: [['←', 'ArrowLeft KeyA'], ['→', 'ArrowRight KeyD']], text: t.horseLook },
          { keys: [['Esc', 'Escape']], text: t.horseExit },
        ]
      : [
          { keys: [['↑', 'ArrowUp KeyW'], ['↓', 'ArrowDown KeyS'], ['←', 'ArrowLeft KeyA'], ['→', 'ArrowRight KeyD']], text: t.walk },
          { keys: [['Shift', 'Shift'], ['↑↓←→', '']], text: t.look },
          { keys: [['H', 'KeyH']], text: t.hideMenu },
        ];
    this.keysList.innerHTML = '';
    for (const r of rows) {
      const row = el('div', 'rk-row');
      const grp = el('span', 'rk-caps');
      for (const [label, codes] of r.keys) {
        const cap = el('kbd', 'rkey', label);
        if (codes) cap.dataset.codes = codes;
        grp.append(cap);
      }
      row.append(grp, el('span', 'rk-lbl', r.text));
      this.keysList.append(row);
    }
    this.pulseRetroKeys();
  }

  pulseRetroKeys() {
    this.keysList.querySelectorAll('.rkey[data-codes]').forEach(cap => {
      const active = cap.dataset.codes.split(' ').some(c => this.liveKeys.has(c));
      cap.classList.toggle('down', active);
    });
  }

  fadeEdges() {
    const z = this.zones;
    z.classList.toggle('fade-left', z.scrollLeft > 2);
    z.classList.toggle('fade-right', z.scrollLeft < z.scrollWidth - z.clientWidth - 2);
  }
  centerZone(id, behavior) {
    const nav = this.zones, b = this.zoneBtns.find(z => z.id === id)?.b;
    if (b && nav.scrollWidth > nav.clientWidth + 2) {
      const left = nav.scrollLeft + b.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - b.offsetWidth) / 2;
      nav.scrollTo({ left, behavior });
    }
    this.fadeEdges();
  }
  mark(nav, id) {
    nav.querySelectorAll('.pick').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
    if (nav === this.zones) this.centerZone(id, this.d.stage.rig.reduced ? 'instant' : 'smooth');
  }
  setWind(v) { this.windVal = v; this.wind.value = v; this.windName.textContent = windWord(v, i18n.t); }
  setSound(on, pending = false) {
    this.soundState = !!on;
    this.soundPending = !this.soundState && !!pending;
    this.sound.setAttribute('aria-pressed', String(this.soundState));
    this.sound.classList.toggle('sound-pending', this.soundPending);
    this.sound.title = this.soundPending ? i18n.t.ui.soundPrompt : this.touch.coarse.matches ? i18n.t.ui.sound : i18n.t.ui.soundTitle;
    this.soundIcon.innerHTML = this.soundState ? TOOL_GLYPHS.soundOn : TOOL_GLYPHS.soundOff;
  }
  /** Открыть / закрыть выпадающий список 9 языков. */
  setLangMenu(open) {
    this.langMenuOpen = !!open;
    this.root.classList.toggle('choosing-lang', this.langMenuOpen);
    if (open) this.touch.stop();
    this.langMenu.classList.toggle('on', this.langMenuOpen);
    this.langMenu.inert = !this.langMenuOpen;
    this.langBtn.setAttribute('aria-expanded', String(this.langMenuOpen));
  }

  toggle(v = !this.root.classList.contains('hidden')) {
    if (v) { this.setLangMenu(false); this.touch.setWalking(false); }
    this.dock.inert = this.moods.inert = v;
    this.root.classList.toggle('hidden', v);
  }
  hint(text) {
    if (text) this.remark.textContent = this.touch.coarse.matches ? text.replace(/\s*—\s*/g, ' · ') : text;
    this.remark.classList.toggle('on', !!text);
  }
  say(text, { html = false } = {}) { if (text) html ? this.fragment.innerHTML = text : this.fragment.textContent = text; this.fragment.classList.toggle('on', !!text); }
  /** Показания самовара: только у самовара или пока идёт дело. */
  tick(s, cup, lamp, show) {
    if (this.off) return; this.rite.classList.toggle('on', show); if (!show) return;
    const rt = i18n.t.rite;
    const t = Math.round(s.temp), name = s.boiling > .5 ? rt.boiling : s.singing > .45 ? rt.singing : s.fire > .12 ? rt.heating : t > 45 ? rt.cooling : rt.cold;
    const set = (e, v) => { if (e.textContent !== v) e.textContent = v; };
    set(this.riteState, name); set(this.riteTemp, `${t} °C`);
    this.therm.style.width = `${Math.max(0, (t - 20) / 80 * 100)}%`;
    const short = i18n.t.touch;
    const action = (button, caption, active, full) => {
      set(button.lastElementChild, full);
      if (button.dataset.caption !== caption) button.dataset.caption = caption;
      if (button.getAttribute('aria-label') !== full) button.setAttribute('aria-label', full);
      button.classList.toggle('active', active);
    };
    action(this.bStoke, s.draftOpen ? short.close : short.embers, s.draftOpen, s.draftOpen ? rt.closeDraft : s.fire > .12 ? rt.stoke : rt.kindle);
    action(this.bBrew, s.isBrewing ? short.replace : short.tea, s.isBrewing, s.isBrewing ? rt.putTeapot : cup.teaAmt > .14 ? rt.moreTea : rt.pourTea);
    action(this.bTap, s.tapOpen ? short.close : cup.level > .9 ? short.drink : s.water <= .02 ? short.refill : short.water, s.tapOpen, s.tapOpen ? rt.closeTap : cup.level > .9 ? rt.drinkTea : s.water <= .02 ? rt.refill : s.temp >= 82 ? rt.pourBoil : rt.pourWarm);
    action(this.bLamp, lamp.target > .5 ? short.dim : short.lamp, lamp.target > .5, lamp.target > .5 ? rt.dimLamp : rt.lightLamp);
  }
}
