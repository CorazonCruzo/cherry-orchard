// Тихий интерфейс: бумажная полоса снизу, час суток справа, ремарка у предмета. H прячет всё.
import { MOODS } from '../atmosphere/moods.js';
import { PARTS } from '../zones/zones.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const windName = v => v < .08 ? 'штиль' : v < .55 ? 'ветерок' : v < .85 ? 'ветрено' : 'порыв';

export class Interface {
  constructor(root, director, { zones, onSound, off = false }) {
    this.root = root; this.d = director; if (off) root.classList.add('off'); this.off = off;
    const head = el('header', 'title'), h = el('h1', '', 'Вишнёвый сад'); this.note = el('p'); head.append(h, this.note);
    const moods = this.moods = el('nav', 'moods slip'); moods.setAttribute('aria-label', 'Час и погода'); for (const [id, m] of Object.entries(MOODS)) { const b = el('button', 'pick', m.title); b.dataset.id = id; b.onclick = () => director.setMood(id); moods.append(b); }
    const bar = el('div', 'bar slip'), z = this.zones = el('nav', 'group zones'); z.setAttribute('aria-label', 'Места усадьбы'); for (const p of PARTS) { const g = el('div', 'part'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', p.title); g.append(el('span', 'part-name', p.title)); const row = el('div', 'part-row'); for (const q of zones.filter(q => q.part === p.id)) { const b = el('button', 'pick', q.tab); b.dataset.id = q.id; b.title = `${q.title}. Клавиша ${zones.indexOf(q) + 1}`; b.onclick = () => { b.blur(); director.goTo(q.id); }; row.append(b); } g.append(row); z.append(g); }
    const tools = el('div', 'group'), wind = el('label', 'wind'); this.windName = el('span'); this.wind = el('input'); Object.assign(this.wind, { type: 'range', min: 0, max: 1, step: .01 }); this.wind.setAttribute('aria-label', 'Сила ветра'); this.wind.oninput = () => director.setWind(+this.wind.value); wind.append(this.wind, this.windName);
    this.sound = el('button', 'pick', 'Звук'); this.sound.setAttribute('aria-pressed', 'false'); this.sound.onclick = () => { this.sound.blur(); onSound(); }; const hide = el('button', 'pick', 'Скрыть'); hide.title = 'Клавиша H'; hide.onclick = () => { hide.blur(); this.toggle(true); }; tools.append(wind, this.sound, hide); bar.append(z, tools);
    const show = this.showBtn = el('button', 'restore slip', 'Показать меню'); show.title = 'Вернуть навигацию (клавиша H)'; show.onclick = () => { show.blur(); this.toggle(false); };
    const rite = this.rite = el('section', 'rite slip'); rite.setAttribute('aria-label', 'Самовар'); const row = el('p'); this.riteState = el('em'); this.riteTemp = el('span'); row.append(this.riteState, this.riteTemp); const th = el('div', 'therm'); this.therm = el('i'); th.append(this.therm); const acts = el('div', 'acts'); this.bStoke = el('button', '', 'Поддуть угли'); this.bBrew = el('button', '', 'Налить заварки'); this.bTap = el('button', '', 'Налить кипятка'); this.bLamp = el('button', '', 'Зажечь лампу'); acts.append(this.bStoke, this.bBrew, this.bTap, this.bLamp); rite.append(row, th, acts); this.bStoke.onclick = () => director.samovar.toggleDraft(); this.bBrew.onclick = () => director.stage.touchTeapot(); this.bTap.onclick = () => director.stage.touchTap(); this.bLamp.onclick = () => director.lamp();
    this.remark = el('p', 'remark'); this.remark.setAttribute('aria-live', 'polite'); this.fragment = el('article', 'fragment slip'); root.append(head, moods, rite, this.remark, this.fragment, bar, show);
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName ?? '')) return; if (e.code === 'KeyH') this.toggle(); if (e.code === 'KeyM') onSound(); if (/^Digit[1-9]$/.test(e.code) && zones[+e.code.slice(5) - 1]) director.goTo(zones[+e.code.slice(5) - 1].id); });
    director.on('zone:start', e => this.mark(this.zones, e.zone)); director.on('mood:start', e => { this.mark(this.moods, e.mood); this.note.textContent = MOODS[e.mood].note; }); director.on('wind', e => this.setWind(e.value));
  }
  mark(nav, id) {
    nav.querySelectorAll('.pick').forEach(b => {
      const on = b.dataset.id === id;
      b.setAttribute('aria-pressed', String(on));
      if (on && nav.scrollWidth > nav.clientWidth + 2) {
        const left = Math.max(0, b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2);
        nav.scrollTo({ left, behavior: 'smooth' });
      }
    });
  }
  setWind(v) { this.wind.value = v; this.windName.textContent = windName(v); }
  setSound(on) { this.sound.setAttribute('aria-pressed', String(on)); }
  toggle(v = !this.root.classList.contains('hidden')) { this.root.classList.toggle('hidden', v); }
  hint(text) { if (text) this.remark.textContent = text; this.remark.classList.toggle('on', !!text); }
  say(text, { html = false } = {}) { if (text) html ? this.fragment.innerHTML = text : this.fragment.textContent = text; this.fragment.classList.toggle('on', !!text); }
  /** Показания самовара: только у самовара или пока идёт дело. */
  tick(s, cup, lamp, show) {
    if (this.off) return; this.rite.classList.toggle('on', show); if (!show) return; const t = Math.round(s.temp), name = s.boiling > .5 ? 'кипит' : s.singing > .45 ? 'поёт' : s.fire > .12 ? 'нагревается' : t > 45 ? 'остывает' : 'холодный';
    const set = (e, v) => { if (e.textContent !== v) e.textContent = v; }; set(this.riteState, name); set(this.riteTemp, `${t} °C`); this.therm.style.width = `${Math.max(0, (t - 20) / 80 * 100)}%`;
    set(this.bStoke, s.draftOpen ? 'Прикрыть поддувало' : s.fire > .12 ? 'Поддуть угли' : 'Растопить');
    set(this.bBrew, s.isBrewing ? 'Убрать заварник' : cup.teaAmt > .14 ? 'Добавить заварки' : 'Налить заварки');
    set(this.bTap, s.tapOpen ? 'Закрыть краник' : cup.level > .9 ? 'Выпить чай' : s.water <= .02 ? 'Долить воды в самовар' : s.temp >= 82 ? 'Налить кипятка' : 'Налить тёплой воды');
    set(this.bLamp, lamp.target > .5 ? 'Прикрутить фитиль' : 'Зажечь лампу');
  }
}
