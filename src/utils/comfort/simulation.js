import { timeOnDay } from './format';
import {
  DEFAULT_THERMAL,
  coolCop,
  forecastAt,
  heatCop,
  maintenanceThermalW,
  maxCoolThermalW,
  maxHeatThermalW,
} from './thermal';

// Une minute : un pas de 5 min dépasse la consigne et fausse les écarts de ~50 Wh.
const HEAT_STEP_MS = 60 * 1000;
const MAINT_STEP_MS = 15 * 60 * 1000;

/**
 * Simule une montée en température à puissance maximale. L'énergie électrique
 * est calculée avec le COP réel de chaque pas, ce qui permet de préférer un
 * départ où la clim a un meilleur rendement.
 */
export function simulatePreheat({
  direction = 'heat',
  startTs,
  readyTs,
  indoorStart,
  target,
  hourly,
  fallbackOutdoor,
  thermal = DEFAULT_THERMAL,
}) {
  let indoor = indoorStart;
  let timestamp = startTs;
  let electricKwh = 0;
  let thermalKwh = 0;
  let firstOutdoor = null;
  let firstPowerKw = null;
  let reachedAtTs = null;
  if (direction === 'heat' ? indoor >= target - 0.02 : indoor <= target + 0.02) {
    reachedAtTs = startTs;
  }

  while (timestamp < readyTs) {
    const outdoor = forecastAt(hourly, timestamp, fallbackOutdoor);
    if (outdoor == null) break;
    if (firstOutdoor == null) firstOutdoor = outdoor;

    const cop = direction === 'heat' ? heatCop(outdoor) : coolCop(outdoor);
    const dtSeconds = HEAT_STEP_MS / 1000;
    const holding = reachedAtTs != null;

    if (!holding) {
      const maxThermalW =
        direction === 'heat' ? maxHeatThermalW(outdoor, thermal) : maxCoolThermalW(outdoor);
      const lossW =
        direction === 'heat'
          ? thermal.heatLossWPerK * (indoor - outdoor) - thermal.internalGainW
          : thermal.heatLossWPerK * (outdoor - indoor) + thermal.internalGainW;
      const netW = direction === 'heat' ? maxThermalW - lossW : maxThermalW + lossW;
      if (netW <= 0) break;

      if (firstPowerKw == null) firstPowerKw = maxThermalW / cop / 1000;
      indoor +=
        direction === 'heat'
          ? (netW * dtSeconds) / thermal.effectiveCapacityJPerK
          : -(netW * dtSeconds) / thermal.effectiveCapacityJPerK;
      electricKwh += (maxThermalW / cop) * dtSeconds / 3_600_000;
      thermalKwh += (maxThermalW * dtSeconds) / 3_600_000;

      const targetReached =
        direction === 'heat' ? indoor >= target - 0.02 : indoor <= target + 0.02;
      if (targetReached) reachedAtTs = timestamp + HEAT_STEP_MS;
    } else {
      // Consigne atteinte : on maintient jusqu'à l'heure voulue. Cette énergie
      // compte dans le préchauffage, sinon un départ trop tôt paraîtrait gratuit.
      const thermalW = maintenanceThermalW(direction, target, outdoor, thermal);
      if (firstPowerKw == null) firstPowerKw = thermalW / cop / 1000;
      electricKwh += (thermalW / cop) * dtSeconds / 3_600_000;
      thermalKwh += (thermalW * dtSeconds) / 3_600_000;
    }

    timestamp += HEAT_STEP_MS;
  }

  const reached = reachedAtTs != null;
  return {
    reached,
    startTs,
    readyTs,
    durationMin: reached
      ? Math.round((reachedAtTs - startTs) / 60_000)
      : Math.round((timestamp - startTs) / 60_000),
    holdMinutes: reached ? Math.round((readyTs - reachedAtTs) / 60_000) : 0,
    indoorStart,
    indoorEnd: indoor,
    energyKwh: electricKwh,
    thermalKwh,
    cop: electricKwh > 0 ? thermalKwh / electricKwh : null,
    powerKw: firstPowerKw ?? 0,
    outdoorStart: firstOutdoor,
  };
}

/**
 * Cherche le départ le plus économe qui atteint la consigne à l'heure voulue.
 * On privilégie les départs après `preferredEarliestTs` (fin de la coupure
 * nocturne) ; si aucun n'est faisable, on autorise plus tôt et on le signale.
 */
export function optimizeStart({
  direction = 'heat',
  readyTs,
  target,
  earliestTs,
  latestTs,
  preferredEarliestTs,
  indoorAtStart,
  hourly,
  fallbackOutdoor,
  thermal = DEFAULT_THERMAL,
}) {
  if (latestTs <= earliestTs) return null;
  const feasible = [];
  const attempts = [];

  for (let startTs = earliestTs; startTs <= latestTs; startTs += 10 * 60_000) {
    const result = simulatePreheat({
      direction,
      startTs,
      readyTs,
      indoorStart: indoorAtStart(startTs),
      target,
      hourly,
      fallbackOutdoor,
      thermal,
    });
    attempts.push(result);
    if (result.reached) feasible.push(result);
  }

  const preferred = feasible.filter((item) => item.startTs >= preferredEarliestTs);
  if (preferred.length) {
    const best = preferred.reduce((a, b) => (b.energyKwh < a.energyKwh ? b : a));
    return {
      ...best,
      feasible: true,
      beforePreferred: false,
    };
  }

  // Aucun départ après la fin de la coupure nocturne : on prend le départ
  // faisable le plus tardif, pour chauffer le moins longtemps avant 7 h.
  if (feasible.length) {
    const best = feasible.reduce((a, b) => (b.startTs > a.startTs ? b : a));
    return {
      ...best,
      feasible: true,
      beforePreferred: true,
    };
  }

  if (!attempts.length) return null;
  const closest = attempts.reduce((a, b) => (b.indoorEnd > a.indoorEnd ? b : a));
  return {
    ...closest,
    feasible: false,
    beforePreferred: closest.startTs < preferredEarliestTs,
  };
}

/** Énergie électrique de maintien entre deux instants, météo heure par heure. */
export function maintenanceEnergy({
  direction = 'heat',
  startTs,
  endTs,
  target,
  hourly,
  fallbackOutdoor,
  thermal = DEFAULT_THERMAL,
}) {
  if (endTs <= startTs) return 0;
  let energyKwh = 0;
  for (let timestamp = startTs; timestamp < endTs; timestamp += MAINT_STEP_MS) {
    const outdoor = forecastAt(hourly, timestamp, fallbackOutdoor);
    if (outdoor == null) continue;
    const cop = direction === 'heat' ? heatCop(outdoor) : coolCop(outdoor);
    const thermalW = maintenanceThermalW(direction, target, outdoor, thermal);
    energyKwh += (thermalW / cop) * (MAINT_STEP_MS / 1000) / 3_600_000;
  }
  return energyKwh;
}

/** Consommation de maintien 24 h aux consignes de confort (référence). */
export function baselineEnergy({ dayTs, profile, hourly, fallbackOutdoor, thermal }) {
  const leaveTs = timeOnDay(dayTs, profile.leaveAt);
  const nightOffTs = timeOnDay(dayTs, profile.nightOffAt);
  const dayEnd = dayTs + 24 * 3_600_000;
  const morningKwh = maintenanceEnergy({
    direction: 'heat',
    startTs: dayTs,
    endTs: leaveTs,
    target: profile.morningTarget,
    hourly,
    fallbackOutdoor,
    thermal,
  });
  const eveningKwh = maintenanceEnergy({
    direction: 'heat',
    startTs: Math.max(leaveTs, nightOffTs),
    endTs: dayEnd,
    target: profile.eveningTarget,
    hourly,
    fallbackOutdoor,
    thermal,
  });
  // Le baseline passe de la consigne du matin à celle du soir à `leaveAt` :
  // il faut aussi l'énergie d'inertie pour ce saut de consigne (`maintenanceEnergy`
  // ne compte que le maintien). Sans ce terme, un logement très bien isolé
  // (faible déperdition) paraît ne rien économiser, car le préchauffage du soir
  // doit remonter l'inertie que le baseline n'a jamais laissé redescendre.
  const jumpK = Math.max(0, Number(profile.eveningTarget) - Number(profile.morningTarget));
  const jumpKwh =
    jumpK > 0
      ? (thermal.effectiveCapacityJPerK * jumpK) /
        3_600_000 /
        heatCop(forecastAt(hourly, leaveTs, fallbackOutdoor) ?? fallbackOutdoor)
      : 0;
  return morningKwh + eveningKwh + jumpKwh;
}
