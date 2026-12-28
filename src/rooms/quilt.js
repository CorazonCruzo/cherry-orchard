// Метры по выкройке. У шёлка и расположения утяжек разные раппорты.
export const DAMASK = [.300, .190];
const ROW = .16, STEP = .184;
export const TUFT_REPEAT = [4 * ROW, 4 * STEP];

// В пределах 6 см достаточно одной ближайшей точки ряда. Небольшие
// отклонения ручной пиковки повторяются через четыре ряда и четыре шага.
export function tuft(s, z) {
  const row = Math.round((s - .064) / ROW);
  const start = .036 + (row & 1) * STEP * .5;
  const col = Math.round((z - start) / STEP);
  const phase = 4.71 * (row & 3) + 2.13 * (col & 3);
  const x = s - (.064 + row * ROW + .008 * Math.sin(phase));
  const y = z - (start + col * STEP + .007 * Math.cos(1.7 * phase));
  return { x, y, phase, r: Math.sqrt(x * x + y * y) };
}
