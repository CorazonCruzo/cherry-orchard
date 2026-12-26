// Двуязычная локализация (RU / EN) для «Вишнёвого сада».
// Мгновенное переключение без перезагрузки страницы, сохранение выбора в localStorage и ?lang=en|ru.

const STORAGE_KEY = 'cherry-orchard-lang';

export const STRINGS = {
  ru: {
    siteTitle: 'Вишнёвый сад',
    canvasAria: 'Трёхмерная сцена: веранда усадьбы и вишнёвый сад',
    parts: { garden: 'Сад и веранда', house: 'Дом' },
    zones: {
      overview:  { tab: 'Веранда',  title: 'Веранда и сад',    note: 'все только что вышли из-за стола' },
      table:     { tab: 'Стол',     title: 'За столом',        note: 'чай ещё тёплый' },
      samovar:   { tab: 'Самовар',  title: 'У самовара',       note: 'можно растопить и налить чаю' },
      orchard:   { tab: 'Сад',      title: 'Вишнёвый сад',     note: 'вся, вся белая' },
      grass:     { tab: 'В траве',  title: 'Прилечь в траве',  note: 'смотреть сквозь цветущие ветви в небо' },
      bench:     { tab: 'Скамья',   title: 'На скамье в саду', note: 'отсюда виден весь дом и сад' },
      threshold: { tab: 'Порог',    title: 'Порог столовой',   note: 'из прохлады — на свет' },
      dining:    { tab: 'Столовая', title: 'Столовая',         note: 'сервиз уже не полный' },
      seni:      { tab: 'Сени',     title: 'Сени',             note: 'саквояж с дороги, веточки вишни и шляпа на крючке' },
      nursery:   { tab: 'Детская',  title: 'Детская',          note: 'до сих пор называется детскою' },
      study:     { tab: 'Кабинет',  title: 'Кабинет отца',     note: 'часы идут, хотя их давно не заводили' },
    },
    moods: {
      morning: { short: 'Утро',    title: 'Раннее утро',         note: 'утренник, вишня вся в цвету' },
      golden:  { short: 'Золото',  title: 'Предвечернее золото', note: 'половина шестого' },
      noon:    { short: 'Полдень', title: 'Июньский полдень',    note: 'ленивая истома' },
      storm:   { short: 'Гроза',   title: 'Перед грозой',        note: 'сад притих и побелел' },
      dusk:    { short: 'Сумерки', title: 'Синие сумерки',       note: 'лампа уже зажжена' },
    },
    wind: { calm: 'штиль', breeze: 'ветерок', breezy: 'ветрено', gust: 'порыв', aria: 'Сила ветра' },
    ui: {
      navPlaces: 'Места усадьбы',
      navMoods: 'Время и погода',
      sound: 'Звук',
      soundTitle: 'Звук (клавиша M)',
      hide: 'Скрыть',
      hideTitle: 'Скрыть меню (клавиша H)',
      restore: 'Показать меню',
      restoreTitle: 'Вернуть навигацию (клавиша H)',
      langSwitch: 'EN',
      langTitle: 'Switch to English',
      keysBtn: 'Клавиши',
      keysTitle: 'Подсказка управления с клавиатуры',
      keyHint: n => `Клавиша ${n}`,
    },
    keys: {
      strollTitle: 'Прогулка по усадьбе',
      walk: 'идти',
      look: 'осмотр и высота',
      hideMenu: 'скрыть меню',
      horseTitle: 'Верхом на лошадке',
      horseForward: 'качнуться вперёд',
      horseBack: 'качнуться назад',
      horseLook: 'оглянуться',
      horseExit: 'слезть с лошадки',
    },
    horseCard: {
      title: 'Лошадка-качалка',
      rock: 'Качнуть рукой',
      ride: 'Сесть покачаться',
      dismount: 'Слезть с лошадки',
      hintOutside: 'Лошадка-качалка — нажать, чтобы качнуть или сесть',
      hintRiding: 'Нажимайте ↑ и ↓ в такт качанию · Esc — слезть',
    },
    rite: {
      aria: 'Самовар',
      boiling: 'кипит', singing: 'поёт', heating: 'нагревается', cooling: 'остывает', cold: 'холодный',
      closeDraft: 'Прикрыть поддувало', stoke: 'Поддуть угли', kindle: 'Растопить',
      putTeapot: 'Убрать заварник', moreTea: 'Добавить заварки', pourTea: 'Налить заварки',
      closeTap: 'Закрыть краник', drinkTea: 'Выпить чай', refill: 'Долить воды в самовар',
      pourBoil: 'Налить кипятка', pourWarm: 'Налить тёплой воды',
      dimLamp: 'Прикрутить фитиль', lightLamp: 'Зажечь лампу',
    },
    items: {
      putTeapot: 'Поставить заварник на место',
      pourTeaCup: 'Налить заварки в чашку',
      moreTea: 'Добавить заварки',
      pourTea: 'Налить заварки',
      closeTap: 'Закрыть краник',
      cupFullDrink: 'Чашка полна — выпить чай',
      drinkTea: 'Выпить чай',
      refill: 'Долить воды в самовар',
      pourHot: hot => hot ? 'Налить кипятка' : 'Налить тёплой воды',
      topUpHot: hot => hot ? 'Долить кипятка' : 'Долить тёплой воды',
      closeDraft: 'Прикрыть поддувало',
      stoke: 'Поддуть угли',
      kindleSamovar: 'Растопить самовар',
      waterCold: 'Вода ещё холодная. Растопить',
      waterTemp: t => `Вода ${t} °C`,
      pureBoilHint: 'Чистый кипяток — налейте заварки из чайника сверху',
      dimLamp: 'Прикрутить фитиль',
      lightLamp: 'Зажечь лампу',
      turnPage: 'Перевернуть страницу',
      standGrass: 'Встать с травы',
      lieGrass: 'Прилечь в траве и посмотреть на небо',
      standBench: 'Встать со скамьи',
      sitBench: 'Присесть на скамью в саду',
      shakeBough: 'Встряхнуть вишнёвую ветку',
      lamps: {
        dining: ['Зажечь висячую лампу', 'Прикрутить фитиль'],
        seni: ['Зажечь фонарь', 'Погасить фонарь'],
        nursery: ['Зажечь ночник', 'Погасить ночник'],
        study: ['Зажечь лампу на столе', 'Погасить лампу'],
      },
      clockTime: (h, m) => `На часах ${h}:${m}`,
      stoveClose: 'Прикрыть дверцу печи',
      stoveOpen: 'Открыть топку и затопить печь',
      topSpinning: 'Зажать и потянуть — подкрутить волчок',
      topIdle: 'Зажать и потянуть — запустить волчок',
      topAim: 'Потяните в сторону запуска и отпустите…',
      topPower: p => `Запуск волчка (${p < .45 ? 'мягко' : p < .78 ? 'уверенно' : 'сильно'}) — отпустите`,
      topLaunched: strong => strong ? 'Волчок пущен сильно!' : 'Волчок запущен',
      yulaAgain: 'Нажать на юлу ещё раз',
      yulaSpin: 'Запустить юлу',
      winOpen: 'Впустить ветерок из сада',
      winCalm: 'Притихнуть ветерок',
    },
    veil: {
      title: 'Вишнёвый сад',
      steps: {
        'накрываем на стол': 'накрываем на стол',
        'ждём ветра': 'ждём ветра',
      },
      gpuLost: 'Видеокарта взяла паузу. Сад откроется снова.',
    },
  },
  en: {
    siteTitle: 'The Cherry Orchard',
    canvasAria: '3D scene: Russian country estate veranda and blooming cherry orchard',
    parts: { garden: 'Orchard & Veranda', house: 'The House' },
    zones: {
      overview:  { tab: 'Veranda',  title: 'Veranda & Orchard', note: 'everyone has just risen from the table' },
      table:     { tab: 'Table',    title: 'At the Table',      note: 'the tea is still warm' },
      samovar:   { tab: 'Samovar',  title: 'By the Samovar',    note: 'kindle the coals and pour a cup' },
      orchard:   { tab: 'Orchard',  title: 'Cherry Orchard',    note: 'all, all in white blossom' },
      grass:     { tab: 'Grass',    title: 'In the Meadow',     note: 'gazing up through blossoming boughs' },
      bench:     { tab: 'Bench',    title: 'Garden Bench',      note: 'the whole house and orchard in view' },
      threshold: { tab: 'Doorway',  title: 'Dining Threshold',  note: 'from cool shade into golden light' },
      dining:    { tab: 'Dining',   title: 'Dining Room',       note: 'the porcelain service is no longer complete' },
      seni:      { tab: 'Entryway', title: 'Entryway (Seni)',   note: 'a travelling bag, cherry sprigs, a hat on its hook' },
      nursery:   { tab: 'Nursery',  title: 'The Nursery',       note: 'still called the nursery to this day' },
      study:     { tab: 'Study',    title: "Father's Study",    note: 'the clock still ticks, though long unwound' },
    },
    moods: {
      morning: { short: 'Dawn',     title: 'Early Morning',    note: 'cool morning dew, the orchard in full bloom' },
      golden:  { short: 'Golden',   title: 'Late Afternoon',   note: 'half past five' },
      noon:    { short: 'Noon',     title: 'June Noon',        note: 'lazy summer hush' },
      storm:   { short: 'Storm',    title: 'Before the Storm', note: 'the orchard hushes and turns pale' },
      dusk:    { short: 'Twilight', title: 'Blue Twilight',    note: 'the oil lamp is already lit' },
    },
    wind: { calm: 'still', breeze: 'breeze', breezy: 'windy', gust: 'gust', aria: 'Breeze strength' },
    ui: {
      navPlaces: 'Estate locations',
      navMoods: 'Light and weather',
      sound: 'Sound',
      soundTitle: 'Sound (key M)',
      hide: 'Hide',
      hideTitle: 'Hide controls (key H)',
      restore: 'Show controls',
      restoreTitle: 'Restore navigation (key H)',
      langSwitch: 'РУ',
      langTitle: 'Переключить на русский',
      keysBtn: 'Keys',
      keysTitle: 'Keyboard controls guide',
      keyHint: n => `Key ${n}`,
    },
    keys: {
      strollTitle: 'Walking the estate',
      walk: 'walk',
      look: 'look & height',
      hideMenu: 'hide controls',
      horseTitle: 'Astride the rocking horse',
      horseForward: 'lean forward',
      horseBack: 'lean back',
      horseLook: 'glance around',
      horseExit: 'dismount',
    },
    horseCard: {
      title: 'Rocking Horse',
      rock: 'Give a push',
      ride: 'Mount & rock',
      dismount: 'Dismount',
      hintOutside: 'Rocking horse — click to push or ride',
      hintRiding: 'Press ↑ and ↓ in rhythm to rock · Esc to dismount',
    },
    rite: {
      aria: 'Samovar',
      boiling: 'boiling', singing: 'singing', heating: 'warming', cooling: 'cooling', cold: 'cold',
      closeDraft: 'Close damper', stoke: 'Fan the embers', kindle: 'Kindle fire',
      putTeapot: 'Set teapot back', moreTea: 'Add more tea', pourTea: 'Pour tea concentrate',
      closeTap: 'Close tap', drinkTea: 'Drink tea', refill: 'Refill samovar',
      pourBoil: 'Pour boiling water', pourWarm: 'Pour warm water',
      dimLamp: 'Turn down wick', lightLamp: 'Light the lamp',
    },
    items: {
      putTeapot: 'Set the teapot back',
      pourTeaCup: 'Pour tea into the cup',
      moreTea: 'Add more tea',
      pourTea: 'Pour tea',
      closeTap: 'Close the tap',
      cupFullDrink: 'Cup is full — drink the tea',
      drinkTea: 'Drink tea',
      refill: 'Refill the samovar',
      pourHot: hot => hot ? 'Pour boiling water' : 'Pour warm water',
      topUpHot: hot => hot ? 'Top up with boiling water' : 'Top up with warm water',
      closeDraft: 'Close the damper',
      stoke: 'Fan the embers',
      kindleSamovar: 'Kindle the samovar',
      waterCold: 'Water is still cold — kindle fire',
      waterTemp: t => `Water ${t} °C`,
      pureBoilHint: 'Plain hot water — pour tea from the teapot on top',
      dimLamp: 'Turn down the wick',
      lightLamp: 'Light the lamp',
      turnPage: 'Turn the page',
      standGrass: 'Rise from the grass',
      lieGrass: 'Lie in the grass and watch the sky',
      standBench: 'Rise from the bench',
      sitBench: 'Sit on the garden bench',
      shakeBough: 'Shake the cherry bough',
      lamps: {
        dining: ['Light the hanging lamp', 'Turn down the wick'],
        seni: ['Light the entryway lantern', 'Extinguish the lantern'],
        nursery: ['Light the night lamp', 'Extinguish the night lamp'],
        study: ['Light the desk lamp', 'Extinguish the desk lamp'],
      },
      clockTime: (h, m) => `The clock reads ${h}:${m}`,
      stoveClose: 'Close the stove door',
      stoveOpen: 'Open firebox and light the stove',
      topSpinning: 'Hold and drag — spin the top again',
      topIdle: 'Hold and drag — launch the spinning top',
      topAim: 'Drag in the launch direction and release…',
      topPower: p => `Spinning top (${p < .45 ? 'gentle' : p < .78 ? 'steady' : 'strong'}) — release`,
      topLaunched: strong => strong ? 'Top spun hard!' : 'Top spinning',
      yulaAgain: 'Press the humming top again',
      yulaSpin: 'Spin the humming top',
      winOpen: 'Let the orchard breeze in',
      winCalm: 'Calm the breeze',
    },
    veil: {
      title: 'The Cherry Orchard',
      steps: {
        'накрываем на стол': 'laying the veranda table',
        'ждём ветра': 'awaiting the breeze',
        'собираем дом и веранду': 'building house and veranda',
        'сажаем вишнёвый сад': 'planting the cherry orchard',
        'готовим свет и небо': 'tuning light and sky',
        'расставляем комнаты': 'furnishing the rooms',
      },
      gpuLost: 'Graphics paused. The orchard will open again shortly.',
    },
  },
};

function detectLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'ru') return q;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'ru') return saved;
  } catch {}
  return 'ru';
}

let current = detectLang();
const listeners = new Set();

export const i18n = {
  get lang() { return current; },
  get t() { return STRINGS[current]; },
  setLang(lang) {
    if (lang !== 'ru' && lang !== 'en') return;
    if (lang === current) return;
    current = lang;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch {}
    document.documentElement.lang = lang;
    document.title = STRINGS[lang].siteTitle;
    const cv = document.getElementById('scene');
    if (cv) cv.setAttribute('aria-label', STRINGS[lang].canvasAria);
    listeners.forEach(fn => fn(lang, STRINGS[lang]));
  },
  toggle() { this.setLang(current === 'ru' ? 'en' : 'ru'); },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  stepText(ruText) { return STRINGS[current].veil.steps[ruText] ?? ruText; },
};

document.documentElement.lang = current;
document.title = STRINGS[current].siteTitle;
