// Зоны усадьбы. Декларативно: где стоит зритель, куда смотрит, как далеко может обернуться.
// orbit: 0 — поворот головы на месте, 1 — обход вокруг точки взгляда. tab — короткое имя на полосе, part — её раздел.
// Перелёт сам находит дорогу: по саду — через ступени, по дому — через двери (rooms/plan.js, route).
export const PARTS = [{ id: 'garden', title: 'Сад и веранда' }, { id: 'house', title: 'Дом' }];
/** Путь из сада на веранду: дорожка, ступени, площадка перед столом. */
export const PORCH = [[3.65, 1.15, -4.6], [3.5, 1.62, -2.3], [3.0, 1.68, -1.1]];
export const ZONES = [
  { id: 'overview', part: 'garden', tab: 'Веранда', title: 'Веранда и сад', note: 'все только что вышли из-за стола', eye: [-4.40, 1.64, 1.12], look: [.75, 1.02, -1.05], fov: 48, orbit: 0, yaw: [-2.45, .62], pitch: [-.30, .30], focus: 4.6, aperture: .20 },
  { id: 'table', part: 'garden', tab: 'Стол', title: 'За столом', note: 'чай ещё тёплый', eye: [-.86, 1.25, 1.12], look: [-.18, .90, -.52], fov: 47, orbit: .25, yaw: [-1.15, 1.05], pitch: [-.34, .34], focus: 1.3, aperture: .42 },
  { id: 'samovar', part: 'garden', tab: 'Самовар', title: 'У самовара', note: 'можно растопить и налить чаю', eye: [1.38, 1.17, .72], look: [.70, .985, -.09], fov: 40, orbit: 1, yaw: [-.60, .75], pitch: [-.42, .12], focus: .92, aperture: .8 },
  { id: 'orchard', part: 'garden', tab: 'Сад', title: 'Вишнёвый сад', note: 'вся, вся белая', eye: [4.5, .74, -10.5], look: [-.62, 1.74, -.6], fov: 56, orbit: 0, yaw: [-3.3, 3.3], pitch: [-.45, .55], focus: 7.5, aperture: .08 },
  { id: 'grass', part: 'garden', tab: 'В траве', title: 'Прилечь в траве', note: 'смотреть сквозь цветущие ветви в небо', eye: [-2.18, -.46, -6.58], look: [-3.10, 1.85, -5.82], fov: 56, orbit: 0, yaw: [-3.1, 3.1], pitch: [-.42, .66], focus: 1.74, aperture: .247 },
  { id: 'bench', title: 'На скамье в саду', note: 'отсюда виден весь сад и дом за спиной', eye: [.50, .42, -7.68], look: [5.45, .96, -14.55], fov: 50, orbit: 0, yaw: [-3.18, 3.18], pitch: [-.36, .52], focus: 6.5, aperture: .10 },
  { id: 'threshold', title: 'Порог столовой', note: 'из прохлады — на свет', eye: [1.30, 1.50, 3.22], look: [.30, 1.10, -.6], fov: 50, orbit: .1, yaw: [-.55, .55], pitch: [-.3, .3], focus: 4.0, aperture: .34 },
  { id: 'dining', part: 'house', tab: 'Столовая', title: 'Столовая', note: 'сервиз уже не полный', eye: [-.86, 1.55, 3.02], look: [2.55, 1.04, 7.9], fov: 50, orbit: .06, yaw: [-1.5, 1.5], pitch: [-.42, .46], focus: 4.4, aperture: .10 },
  { id: 'seni', part: 'house', tab: 'Сени', title: 'Сени', note: 'саквояж с дороги, веточки вишни и шляпа на крючке', eye: [5.92, 1.48, 6.24], look: [6.18, 1.10, 3.24], fov: 56, orbit: .04, yaw: [-1.2, 1.3], pitch: [-.45, .42], focus: 3.0, aperture: .10 },
  { id: 'nursery', part: 'house', tab: 'Детская', title: 'Детская', note: 'до сих пор называется детскою', eye: [-1.95, 1.50, 6.12], look: [-5.2, 1.08, 2.9], fov: 51, orbit: .05, yaw: [-1.3, 1.3], pitch: [-.42, .42], focus: 4.2, aperture: .10 },
  { id: 'study', part: 'house', tab: 'Кабинет', title: 'Кабинет отца', note: 'часы идут, хотя их давно не заводили', eye: [-1.92, 1.55, 7.12], look: [-5.35, 1.12, 9.95], fov: 50, orbit: .05, yaw: [-1.3, 1.3], pitch: [-.42, .42], focus: 4.0, aperture: .12 },
];
export const DEFAULT_ZONE = 'overview';
