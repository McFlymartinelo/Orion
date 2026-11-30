/** Température avec une décimale, virgule française : 20,0° / 3,8°C. */
export function formatTemp(value, { unit = '°', decimals = 1 } = {}) {
  if (value == null || Number.isNaN(Number(value))) return '--';
  return `${Number(value).toFixed(decimals).replace('.', ',')}${unit}`;
}
