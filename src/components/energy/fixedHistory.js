/** Arrondi au Wh, comme les compteurs Kasa. */
export const roundKwh = (value) => Math.round(value * 1000) / 1000;

/**
 * Historique synthétique d'une charge fixe (cave à vin) : une valeur constante
 * par jour sur le mois courant et le mois précédent, comme les compteurs Kasa
 * qui ne conservent que ces deux mois. La journée en cours n'est comptée
 * qu'au prorata écoulé pour ne pas double-compter dans la prévision.
 * @param {{ id: string, kwhPerDay: number }} plug
 * @param {Date} [now]
 */
export function buildVirtualHistory(plug, now = new Date()) {
  const kwhPerDay = Number(plug.kwhPerDay) || 0;
  const days = [];
  const months = [];

  for (let offset = 1; offset >= 0; offset -= 1) {
    const cursor = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const year = cursor.getFullYear();
    const month = cursor.getMonth() + 1;
    const isCurrent = year === now.getFullYear() && month === now.getMonth() + 1;
    const lastDay = isCurrent ? now.getDate() : new Date(year, month, 0).getDate();
    let monthKwh = 0;

    for (let day = 1; day <= lastDay; day += 1) {
      const fraction =
        isCurrent && day === now.getDate()
          ? (now.getHours() + now.getMinutes() / 60) / 24
          : 1;
      const kwh = roundKwh(kwhPerDay * fraction);
      days.push({
        date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        kwh,
      });
      monthKwh += kwh;
    }

    months.push({ month: `${year}-${String(month).padStart(2, '0')}`, kwh: roundKwh(monthKwh) });
  }

  const elapsed = (now.getHours() + now.getMinutes() / 60) / 24;
  return {
    id: plug.id,
    days,
    months,
    todayKwh: roundKwh(kwhPerDay * elapsed),
    monthKwh: months[months.length - 1]?.kwh ?? null,
  };
}

/**
 * Ajoute les charges fixes à un historique agrégé de prises : totaux jour/mois,
 * `todayKwh`, `monthKwh` et une série par charge pour les barres empilées.
 * Les deux mois générés (courant + précédent) sont complétés ; les mois plus
 * anciens de l'historique réel restent inchangés.
 * @param {object} data
 * @param {Array<{ id: string, kwhPerDay: number }>} fixedPlugs
 * @param {Date} [now]
 */
export function addFixedToHistory(data, fixedPlugs, now = new Date()) {
  if (!data || !fixedPlugs.length) return data;

  const dayMap = new Map((data.days ?? []).map((day) => [day.date, day.kwh]));
  const monthMap = new Map((data.months ?? []).map((item) => [item.month, item.kwh]));
  const series = [...(data.series ?? [])];

  for (const plug of fixedPlugs) {
    const virtual = buildVirtualHistory(plug, now);
    for (const day of virtual.days) {
      dayMap.set(day.date, roundKwh((dayMap.get(day.date) ?? 0) + day.kwh));
    }
    for (const month of virtual.months) {
      monthMap.set(month.month, roundKwh((monthMap.get(month.month) ?? 0) + month.kwh));
    }
    series.push({ id: plug.id, host: null, days: virtual.days, months: virtual.months });
  }

  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const currentMonthKey = todayKey.slice(0, 7);

  return {
    ...data,
    days: [...dayMap.entries()]
      .map(([date, kwh]) => ({ date, kwh }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    months: [...monthMap.entries()]
      .map(([month, kwh]) => ({ month, kwh }))
      .sort((a, b) => a.month.localeCompare(b.month)),
    series,
    todayKwh: dayMap.has(todayKey) ? roundKwh(dayMap.get(todayKey)) : data.todayKwh ?? null,
    monthKwh: monthMap.has(currentMonthKey)
      ? roundKwh(monthMap.get(currentMonthKey))
      : data.monthKwh ?? null,
  };
}
