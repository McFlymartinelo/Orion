import { ELECTRICITY_PRICE_PER_KWH } from '../data/energy';

/**
 * Modèle thermique volontairement simple et transparent.
 *
 * - `heatLossWPerK` : déperdition estimée du logement (W par °C d'écart).
 * - `internalGainW` : apports internes (occupants, appareils) qui réduisent le besoin.
 * - `effectiveCapacityJPerK` : inertie effective pour un préchauffage.
 * - `maxThermalWAt7` / `maxThermalDropWPerK` : puissance thermique de la clim,
 *   qui baisse quand il fait plus froid dehors.
 *
 * Calibration du 06/12/2026 : `heatLossWPerK` passe de 65 à 28 W/K, ajusté
 * sur la consommation réelle de la prise « Clim » (compteur Kasa) et sur le
 * planning réel (2–5 h à 20 °C, 7–8 h 45 à 21 °C, 16 h 30–18 h 15 à 21 °C,
 * 20 h 30–23 h à 20 °C). Sur les 10 jours ouvrés du 23 novembre au 4 décembre
 * 2026 (températures extérieures Open-Meteo de Trappes, 1,1 à 6,9 °C), le
 * meilleur ajustement donne 27–28 W/K avec `internalGainW` fixé à 100 W
 * (RMSE ≈ 0,5 kWh/j, biais ≈ 0) ; on retient 28 W/K.
 *
 * L'historique Netatmo intérieur/extérieur a aussi été utilisé pour tenter de
 * séparer la déperdition des apports internes via la décroissance nocturne.
 * Il donne une constante de temps courte (C ≈ 1,3 MJ/K, UA ≈ 130 W/K,
 * Qint ≈ 1 800 W), mais ne reproduit pas la consommation journalière : le
 * logement reste autour de 20 °C clim coupée. Cela trahit un apport de base
 * important (chauffage individuel de secours, apports internes, inertie du
 * bâtiment) que ce modèle mono-zone ne sait pas isoler. Le logement étant au
 * dernier étage (toiture au-dessus, un seul voisin), sa déperdition physique
 * est probablement plus élevée : les 28 W/K sont une déperdition « effective »
 * qui absorbe ces apports, pas l'enveloppe réelle. Les relances manuelles de
 * la clim, hors planning, expliquent aussi une partie de la variabilité jour
 * à jour. La calibration sur l'énergie journalière reste donc la référence.
 * `internalGainW` reste à 100 W, les autres valeurs sont des ordres de grandeur.
 */
export const DEFAULT_THERMAL = {
  heatLossWPerK: 28,
  internalGainW: 100,
  effectiveCapacityJPerK: 5_000_000,
  maxThermalWAt7: 3300,
  maxThermalDropWPerK: 80,
};

const HEAT_STEP_MS = 5 * 60 * 1000;
const MAINT_STEP_MS = 15 * 60 * 1000;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const num = (value) => {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const pad = (value) => String(value).padStart(2, '0');

/** Nombre avec virgule française, sans zéro inutile : 20 / 20,5. */
const fmtNumber = (value) => {
  const n = Math.round(Number(value) * 10) / 10;
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
};

/** Température lisible : « 20 °C » / « 20,5 °C ». */
const fmtTemp = (value) => `${fmtNumber(value)}\u00A0°C`;

/** Heure locale « HH:MM » d'un timestamp. */
export function formatClock(timestamp) {
  const date = new Date(timestamp);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Minutes depuis minuit d'une heure « HH:MM ». */
export function clockMinutes(at) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(at ?? ''));
  return match ? Number(match[1]) * 60 + Number(match[2]) : 8 * 60;
}

/** Durée lisible : « 1 h 20 », « 45 min ». */
export function formatDuration(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours && rest) return `${hours}\u00A0h ${pad(rest)}`;
  if (hours) return `${hours}\u00A0h`;
  return `${rest}\u00A0min`;
}

/**
 * Prochaine occurrence d'une heure, en respectant les jours autorisés.
 * @param {string} at Heure « HH:MM ».
 * @param {number} now Timestamp courant.
 * @param {number[]|undefined} days Jours autorisés (0 = dimanche).
 * @returns {number}
 */
export function nextDailyTime(at, now, days) {
  const totalMinutes = clockMinutes(at);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const allowed = Array.isArray(days)
    ? days.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    : [];
  const start = new Date(now);
  let fallback = null;

  for (let offset = 0; offset <= 8; offset += 1) {
    const candidate = new Date(start);
    candidate.setDate(start.getDate() + offset);
    candidate.setHours(hours, minutes, 0, 0);
    const timestamp = candidate.getTime();
    if (timestamp <= now + 60_000) continue;
    if (!fallback) fallback = timestamp;
    if (!allowed.length || allowed.includes(candidate.getDay())) return timestamp;
  }
  return fallback ?? now + 24 * 3_600_000;
}

/** Même heure, sur le jour calendaire du timestamp fourni. */
export function timeOnDay(timestamp, at) {
  const totalMinutes = clockMinutes(at);
  const date = new Date(timestamp);
  date.setHours(Math.floor(totalMinutes / 60), totalMinutes % 60, 0, 0);
  return date.getTime();
}

/** « aujourd'hui », « demain » ou le nom du jour. */
export function dayLabel(timestamp, now) {
  const target = new Date(timestamp);
  const current = new Date(now);
  const startTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const startCurrent = new Date(
    current.getFullYear(),
    current.getMonth(),
    current.getDate()
  ).getTime();
  const diff = Math.round((startTarget - startCurrent) / 86_400_000);
  if (diff === 0) return "aujourd'hui";
  if (diff === 1) return 'demain';
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long' }).format(target);
}

/** COP de la clim en chauffage, dégradé par le froid extérieur. */
export function heatCop(outdoorTemp) {
  const outdoor = num(outdoorTemp) ?? 7;
  return clamp(3.3 - 0.1 * (7 - outdoor), 1.4, 3.6);
}

/** COP de la clim en froid. */
export function coolCop(outdoorTemp) {
  const outdoor = num(outdoorTemp) ?? 30;
  return clamp(2.9 + 0.04 * (outdoor - 30), 1.8, 3.4);
}

/** Puissance thermique maximale de la clim en chauffage (W). */
export function maxHeatThermalW(outdoorTemp, thermal = DEFAULT_THERMAL) {
  const outdoor = num(outdoorTemp) ?? 7;
  return clamp(
    thermal.maxThermalWAt7 - thermal.maxThermalDropWPerK * (7 - outdoor),
    1600,
    3800
  );
}

/** Puissance thermique maximale de la clim en froid (W). */
export function maxCoolThermalW(outdoorTemp) {
  const outdoor = num(outdoorTemp) ?? 30;
  return clamp(2600 + 40 * (outdoor - 30), 1800, 3400);
}

/** Besoin thermique de maintien (W) pour une consigne. */
export function maintenanceThermalW(direction, target, outdoorTemp, thermal = DEFAULT_THERMAL) {
  const targetTemp = num(target);
  const outdoor = num(outdoorTemp);
  if (targetTemp == null || outdoor == null) return 0;
  if (direction === 'heat') {
    return Math.max(0, thermal.heatLossWPerK * (targetTemp - outdoor) - thermal.internalGainW);
  }
  return Math.max(0, thermal.heatLossWPerK * (outdoor - targetTemp) + thermal.internalGainW);
}

/** Puissance électrique de maintien (W). */
export function maintenanceElectricW(
  direction,
  target,
  outdoorTemp,
  thermal = DEFAULT_THERMAL
) {
  const cop = direction === 'heat' ? heatCop(outdoorTemp) : coolCop(outdoorTemp);
  return maintenanceThermalW(direction, target, outdoorTemp, thermal) / cop;
}

/** Température intérieure après une période sans chauffage. */
export function passiveTemp({ fromTs, toTs, fromTemp, outdoor, thermal = DEFAULT_THERMAL }) {
  const tau = thermal.effectiveCapacityJPerK / thermal.heatLossWPerK;
  const elapsedSeconds = Math.max(0, toTs - fromTs) / 1000;
  const outside = num(outdoor) ?? 7;
  return outside + (fromTemp - outside) * Math.exp(-elapsedSeconds / tau);
}

/** Température prévue par Open-Meteo au timestamp demandé (à ±2 h). */
export function forecastAt(hourly, timestamp, fallback) {
  if (!Array.isArray(hourly) || !hourly.length) return num(fallback);
  let best = null;
  for (const point of hourly) {
    const at = Date.parse(point?.at);
    const temp = num(point?.temp);
    if (!Number.isFinite(at) || temp == null) continue;
    const diff = Math.abs(at - timestamp);
    if (!best || diff < best.diff) best = { diff, temp };
  }
  return best && best.diff <= 2 * 3_600_000 ? best.temp : num(fallback);
}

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
function baselineEnergy({ dayTs, profile, hourly, fallbackOutdoor, thermal }) {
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

/**
 * Construit le programme de climat complet (matin, départ, soir, baisses
 * progressives, nuit). C'est ce programme qui est envoyé au serveur pour
 * continuer à tourner tablette éteinte.
 */
export function buildClimateProgram({ morning, evening, profile, direction = 'heat' }) {
  return {
    enabled: true,
    days: profile.days,
    events: [
      {
        id: 's-comfort-morning',
        at: morning.startAt,
        label: morning.label ?? 'Préchauffage matin',
        device: 'clim-mobile',
        on: true,
        mode: direction,
        targetTemp: morning.target,
      },
      {
        id: 's-comfort-leave',
        at: profile.leaveAt,
        label: 'Clim off · départ',
        device: 'clim-mobile',
        on: false,
      },
      {
        id: 's-comfort-evening',
        at: evening.startAt,
        label: evening.label ?? 'Préchauffage soir',
        device: 'clim-mobile',
        on: true,
        mode: direction,
        targetTemp: evening.target,
      },
      {
        id: 's-comfort-evening-mid',
        at: profile.eveningMidAt,
        label: `Confort soir · ${fmtNumber(profile.eveningMidTarget)}°`,
        device: 'clim-mobile',
        on: true,
        mode: direction,
        targetTemp: profile.eveningMidTarget,
      },
      {
        id: 's-comfort-evening-low',
        at: profile.eveningLowAt,
        label: `Confort soir · ${fmtNumber(profile.eveningLowTarget)}°`,
        device: 'clim-mobile',
        on: true,
        mode: direction,
        targetTemp: profile.eveningLowTarget,
      },
      {
        id: 's-comfort-night',
        at: profile.nightOffAt,
        label: 'Clim off · nuit',
        device: 'clim-mobile',
        on: false,
      },
    ],
  };
}

/**
 * Transforme le programme en programmations locales (affichage + repli si le
 * serveur est indisponible). Le programme est idempotent : identifiants fixes.
 */
export function buildComfortSchedules({ morning, evening, profile, direction = 'heat' }) {
  return buildClimateProgram({ morning, evening, profile, direction }).events.map((event) => ({
    ...event,
    days: profile.days,
    enabled: true,
  }));
}

/**
 * Construit le programme de confort du jour : préchauffage matin, maintien,
 * absence, préchauffage soir, maintien jusqu'à la coupure de nuit.
 *
 * @param {Object} input
 * @param {Object|null} input.clim
 * @param {Object|null} input.netatmo
 * @param {Object|null} input.weather
 * @param {Object} input.profile
 * @param {number} [input.now]
 * @param {Object} [input.thermal]
 * @returns {Object}
 */
export function buildComfortPlan({
  clim,
  netatmo,
  weather,
  profile,
  now = Date.now(),
  thermal = DEFAULT_THERMAL,
}) {
  const indoor = num(netatmo?.indoorTemp) ?? num(clim?.currentTemp);
  const outdoor = num(netatmo?.outdoorTemp) ?? num(weather?.current?.temp);
  const hourly = weather?.hourly;
  const simulated = netatmo?.connected === false;

  const direction =
    outdoor == null
      ? 'heat'
      : outdoor <= 18 || (indoor != null && indoor < 19.5)
        ? 'heat'
        : outdoor >= 24
          ? 'cool'
          : null;

  const baseContext = {
    indoor,
    outdoor,
    direction,
    simulated,
    updatedAt: now,
    profile,
    thermal,
  };

  if (indoor == null || outdoor == null || direction == null) {
    return {
      context: baseContext,
      mode: direction ?? 'mild',
      hero: {
        id: 'unknown',
        kind: 'unknown',
        title: direction == null ? 'Températures douces' : 'Mesures en attente',
        detail:
          direction == null
            ? 'Ni chauffage ni climatisation ne semblent nécessaires pour l’instant.'
            : 'Les températures intérieure et extérieure sont nécessaires pour calculer le programme.',
        tone: 'info',
      },
      timeline: [],
      totals: { kwh: 0, cost: 0, baselineKwh: 0, baselineCost: 0, savingsKwh: 0, savingsCost: 0 },
      tips: [],
      next: null,
    };
  }

  const heating = direction === 'heat';
  const morningTarget = heating ? profile.morningTarget : 25;
  const eveningTarget = heating ? profile.eveningTarget : 25;
  const morningReadyTs = nextDailyTime(profile.morningReadyAt, now, profile.days);
  const eveningReadyTs = nextDailyTime(profile.returnAt, now, profile.days);
  const today = new Date(now).getDay();
  const paused =
    Array.isArray(profile.days) &&
    profile.days.length > 0 &&
    !profile.days.includes(today);
  const morningDayTs = timeOnDay(morningReadyTs, '00:00');
  const morningNightOffTs = timeOnDay(morningReadyTs, profile.nightOffAt);
  const morningNightEndTs = timeOnDay(morningReadyTs, profile.nightEndAt);
  const morningLeaveTs = timeOnDay(morningReadyTs, profile.leaveAt);
  const eveningLeaveTs = timeOnDay(eveningReadyTs, profile.leaveAt);
  const eveningNightOffTs = timeOnDay(eveningReadyTs, profile.nightOffAt);
  const nextNightOffTs =
    eveningNightOffTs > eveningReadyTs
      ? eveningNightOffTs
      : eveningNightOffTs + 24 * 3_600_000;

  // Température estimée au départ du préchauffage : on laisse la pièce se
  // refroidir passivement depuis l'arrêt précédent.
  const morningDecayStartTs = Math.max(morningNightOffTs, now < morningReadyTs ? now : morningNightOffTs);
  const morningDecayStartTemp =
    now < morningReadyTs && now >= morningNightOffTs ? indoor : eveningTarget;
  const eveningDecayStartTs = Math.max(eveningLeaveTs, now < eveningReadyTs ? now : eveningLeaveTs);
  const eveningDecayStartTemp =
    now < eveningReadyTs && now >= eveningLeaveTs ? indoor : morningTarget;

  const morningIndoorAtStart = (startTs) =>
    passiveTemp({
      fromTs: morningDecayStartTs,
      toTs: startTs,
      fromTemp: morningDecayStartTemp,
      outdoor: forecastAt(hourly, startTs, outdoor),
      thermal,
    });
  const eveningIndoorAtStart = (startTs) =>
    passiveTemp({
      fromTs: eveningDecayStartTs,
      toTs: startTs,
      fromTemp: eveningDecayStartTemp,
      outdoor: forecastAt(hourly, startTs, outdoor),
      thermal,
    });

  const morningPlan = optimizeStart({
    direction,
    readyTs: morningReadyTs,
    target: morningTarget,
    earliestTs: Math.max(morningNightOffTs, morningReadyTs - 4 * 3_600_000),
    latestTs: morningReadyTs - 15 * 60_000,
    preferredEarliestTs: morningNightEndTs,
    indoorAtStart: morningIndoorAtStart,
    hourly,
    fallbackOutdoor: outdoor,
    thermal,
  });

  const eveningPlan = optimizeStart({
    direction,
    readyTs: eveningReadyTs,
    target: eveningTarget,
    earliestTs: Math.max(eveningLeaveTs, eveningReadyTs - 4 * 3_600_000),
    latestTs: eveningReadyTs - 15 * 60_000,
    preferredEarliestTs: eveningLeaveTs,
    indoorAtStart: eveningIndoorAtStart,
    hourly,
    fallbackOutdoor: outdoor,
    thermal,
  });

  const morningHoldKwh = morningPlan
    ? maintenanceEnergy({
        direction,
        startTs: morningReadyTs,
        endTs: morningLeaveTs,
        target: morningTarget,
        hourly,
        fallbackOutdoor: outdoor,
        thermal,
      })
    : 0;

  const eveningMidTs = Math.max(
    eveningReadyTs,
    timeOnDay(eveningReadyTs, profile.eveningMidAt)
  );
  const eveningLowTs = Math.max(eveningMidTs, timeOnDay(eveningReadyTs, profile.eveningLowAt));
  const eveningEndTs = Math.max(eveningLowTs, nextNightOffTs);
  const todayEveningMidTs = timeOnDay(now, profile.eveningMidAt);
  const todayEveningLowTs = timeOnDay(now, profile.eveningLowAt);
  const eveningTargetNow =
    now < todayEveningMidTs
      ? eveningTarget
      : now < todayEveningLowTs
        ? profile.eveningMidTarget
        : profile.eveningLowTarget;

  const eveningHoldKwh = eveningPlan
    ? maintenanceEnergy({
        direction,
        startTs: eveningReadyTs,
        endTs: eveningMidTs,
        target: eveningTarget,
        hourly,
        fallbackOutdoor: outdoor,
        thermal,
      }) +
      maintenanceEnergy({
        direction,
        startTs: eveningMidTs,
        endTs: eveningLowTs,
        target: profile.eveningMidTarget,
        hourly,
        fallbackOutdoor: outdoor,
        thermal,
      }) +
      maintenanceEnergy({
        direction,
        startTs: eveningLowTs,
        endTs: eveningEndTs,
        target: profile.eveningLowTarget,
        hourly,
        fallbackOutdoor: outdoor,
        thermal,
      })
    : 0;

  const morningKwh = (morningPlan?.energyKwh ?? 0) + morningHoldKwh;
  const eveningKwh = (eveningPlan?.energyKwh ?? 0) + eveningHoldKwh;
  const totalKwh = morningKwh + eveningKwh;
  const baselineKwh = baselineEnergy({
    dayTs: morningDayTs,
    profile: { ...profile, morningTarget, eveningTarget },
    hourly,
    fallbackOutdoor: outdoor,
    thermal,
  });
  const savingsKwh = Math.max(0, baselineKwh - totalKwh);

  const heatWord = heating ? 'Préchauffage' : 'Rafraîchissement';
  const offLabel = heating ? 'Chauffage coupé' : 'Clim coupée';
  const morningPhase = {
    id: 'morning',
    label: `${heatWord} matin`,
    target: morningTarget,
    startAt: morningPlan ? formatClock(morningPlan.startTs) : profile.nightEndAt,
    readyAt: profile.morningReadyAt,
    startTs: morningPlan?.startTs ?? null,
    readyTs: morningReadyTs,
    durationMin: morningPlan?.durationMin ?? 0,
    energyKwh: morningPlan?.energyKwh ?? 0,
    cop: morningPlan?.cop ?? null,
    powerKw: morningPlan?.powerKw ?? null,
    feasible: Boolean(morningPlan?.feasible),
    beforeNightEnd: Boolean(morningPlan?.beforePreferred),
    holdKwh: morningHoldKwh,
    indoorAtStart: morningPlan?.indoorStart ?? null,
  };
  const eveningPhase = {
    id: 'evening',
    label: `${heatWord} soir`,
    target: eveningTarget,
    startAt: eveningPlan ? formatClock(eveningPlan.startTs) : profile.leaveAt,
    readyAt: profile.returnAt,
    startTs: eveningPlan?.startTs ?? null,
    readyTs: eveningReadyTs,
    durationMin: eveningPlan?.durationMin ?? 0,
    energyKwh: eveningPlan?.energyKwh ?? 0,
    cop: eveningPlan?.cop ?? null,
    powerKw: eveningPlan?.powerKw ?? null,
    feasible: Boolean(eveningPlan?.feasible),
    beforeNightEnd: false,
    holdKwh: eveningHoldKwh,
    indoorAtStart: eveningPlan?.indoorStart ?? null,
    midAt: profile.eveningMidAt,
    midTarget: profile.eveningMidTarget,
    lowAt: profile.eveningLowAt,
    lowTarget: profile.eveningLowTarget,
    currentTarget: eveningTargetNow,
  };

  const timeline = [
    {
      id: 'night',
      label: 'Nuit',
      from: profile.nightOffAt,
      to: morningPhase.startAt,
      detail: offLabel,
      energyKwh: 0,
    },
    {
      id: 'morning-preheat',
      label: morningPhase.label,
      from: morningPhase.startAt,
      to: profile.morningReadyAt,
      detail: `${fmtTemp(morningTarget)} · ${
        morningPhase.feasible ? 'faisable' : 'limite'
      }`,
      energyKwh: morningPhase.energyKwh,
      accent: true,
    },
    {
      id: 'morning-hold',
      label: 'Maintien matin',
      from: profile.morningReadyAt,
      to: profile.leaveAt,
      detail: 'Portes fermées, consigne stable',
      energyKwh: morningHoldKwh,
    },
    {
      id: 'away',
      label: 'Absence',
      from: profile.leaveAt,
      to: eveningPhase.startAt,
      detail: offLabel,
      energyKwh: 0,
    },
    {
      id: 'evening-preheat',
      label: eveningPhase.label,
      from: eveningPhase.startAt,
      to: profile.returnAt,
      detail: `${fmtTemp(eveningTarget)} · ${
        eveningPhase.feasible ? 'faisable' : 'limite'
      }`,
      energyKwh: eveningPhase.energyKwh,
      accent: true,
    },
    {
      id: 'evening-hold',
      label: 'Maintien soir',
      from: profile.returnAt,
      to: profile.nightOffAt,
      detail: `${fmtNumber(eveningTarget)}° → ${fmtNumber(
        profile.eveningMidTarget
      )}° à ${profile.eveningMidAt} → ${fmtNumber(profile.eveningLowTarget)}° à ${
        profile.eveningLowAt
      }`,
      energyKwh: eveningHoldKwh,
    },
  ];

  const nowMinutes = new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const morningStartMin = clockMinutes(morningPhase.startAt);
  const morningReadyMin = clockMinutes(profile.morningReadyAt);
  const leaveMin = clockMinutes(profile.leaveAt);
  const eveningStartMin = clockMinutes(eveningPhase.startAt);
  const eveningReadyMin = clockMinutes(profile.returnAt);
  const nightOffMin = clockMinutes(profile.nightOffAt);

  let phase = 'night';
  if (nowMinutes < morningStartMin) phase = 'night';
  else if (nowMinutes < morningReadyMin) phase = 'morning-preheat';
  else if (nowMinutes < leaveMin) phase = 'morning-hold';
  else if (nowMinutes < eveningStartMin) phase = 'away';
  else if (nowMinutes < eveningReadyMin) phase = 'evening-preheat';
  else if (nightOffMin <= morningStartMin || nowMinutes < nightOffMin) phase = 'evening-hold';
  else phase = 'night';

  const maintMorningW = maintenanceElectricW(
    direction,
    morningTarget,
    forecastAt(hourly, now, outdoor) ?? outdoor,
    thermal
  );
  const maintEveningW = maintenanceElectricW(
    direction,
    eveningTargetNow,
    forecastAt(hourly, now, outdoor) ?? outdoor,
    thermal
  );

  const eveningStepText =
    now < todayEveningMidTs
      ? `Baisse à ${fmtTemp(profile.eveningMidTarget)} à ${
          profile.eveningMidAt
        }, puis ${fmtTemp(profile.eveningLowTarget)} à ${profile.eveningLowAt}.`
      : now < todayEveningLowTs
        ? `Baisse à ${fmtTemp(profile.eveningLowTarget)} à ${profile.eveningLowAt}.`
        : 'Consigne basse jusqu’à la coupure.';

  let hero;
  const nextMorningLabel = dayLabel(morningReadyTs, now);

  if (phase === 'night') {
    hero = {
      id: 'night',
      kind: 'night',
      title: heating ? 'Chauffage coupé cette nuit' : 'Clim coupée cette nuit',
      detail: `Reprise vers ${morningPhase.startAt} (${nextMorningLabel}) pour ${Math.round(
        morningTarget
      )}\u00A0°C à ${profile.morningReadyAt}.`,
      tone: 'info',
    };
  } else if (phase === 'morning-preheat') {
    const remaining = Math.max(
      0,
      Math.round((morningReadyTs - now) / 60_000)
    );
    hero = {
      id: 'morning-preheat',
      kind: 'morning-preheat',
      title: `${heatWord} matin · ${fmtTemp(morningTarget)}`,
      detail: `Départ ${morningPhase.startAt}${
        morningPhase.durationMin ? ` (≈ ${formatDuration(morningPhase.durationMin)})` : ''
      }, prêt à ${profile.morningReadyAt}${
        remaining > 0 && now >= morningPlan?.startTs ? ` · encore ${formatDuration(remaining)}` : ''
      }.`,
      at: morningPhase.startAt,
      readyAt: profile.morningReadyAt,
      plan: morningPhase,
      tone: heating ? 'heat' : 'cool',
    };
  } else if (phase === 'morning-hold') {
    hero = {
      id: 'morning-hold',
      kind: 'hold',
      title: `Maintien à ${fmtTemp(morningTarget)}`,
      detail: `La clim tourne à environ ${Math.round(maintMorningW)}\u00A0W. Coupure à ${
        profile.leaveAt
      }.`,
      plan: morningPhase,
      tone: heating ? 'heat' : 'cool',
    };
  } else if (phase === 'away') {
    hero = {
      id: 'away',
      kind: 'away',
      title: `Absence · ${heating ? 'chauffage coupé' : 'clim coupée'}`,
      detail: `Reprise vers ${eveningPhase.startAt} pour ${Math.round(
        eveningTarget * 10
      ) / 10}\u00A0°C à ${profile.returnAt}.`,
      tone: 'info',
    };
  } else if (phase === 'evening-preheat') {
    const remaining = Math.max(0, Math.round((eveningReadyTs - now) / 60_000));
    hero = {
      id: 'evening-preheat',
      kind: 'evening-preheat',
      title: `${heatWord} soir · ${fmtTemp(eveningTarget)}`,
      detail: `Départ ${eveningPhase.startAt}${
        eveningPhase.durationMin ? ` (≈ ${formatDuration(eveningPhase.durationMin)})` : ''
      }, prêt à ${profile.returnAt}${
        remaining > 0 && now >= eveningPlan?.startTs ? ` · encore ${formatDuration(remaining)}` : ''
      }.`,
      at: eveningPhase.startAt,
      readyAt: profile.returnAt,
      plan: eveningPhase,
      tone: heating ? 'heat' : 'cool',
    };
  } else {
    hero = {
      id: 'evening-hold',
      kind: 'hold',
      title: `Maintien à ${fmtTemp(eveningTargetNow)}`,
      detail: `La clim tourne à environ ${Math.round(maintEveningW)}\u00A0W. ${eveningStepText} Coupure à ${
        profile.nightOffAt
      }.`,
      plan: eveningPhase,
      tone: heating ? 'heat' : 'cool',
    };
  }

  const tips = [];
  if (clim?.on && clim?.mode && clim.mode !== direction) {
    tips.push({
      id: 'mode',
      title: heating ? 'La clim est en mode froid' : 'La clim est en mode chauffage',
      detail: `Le programme va la passer en ${heating ? 'chauffage' : 'froid'} aux heures prévues.`,
      priority: 100,
    });
  }
  if (heating) {
    tips.push({
      id: 'cop',
      title: `Rendement estimé : COP ${heatCop(outdoor).toFixed(1)}`,
      detail: `À ${Math.round(outdoor)}\u00A0°C dehors, maintenir ${Math.round(
        morningTarget
      )}\u00A0°C demande environ ${Math.round(maintMorningW)}\u00A0W. Plus il fait froid, plus le COP baisse.`,
      priority: 50,
    });
  }
  if (morningPlan?.beforePreferred) {
    tips.push({
      id: 'early-start',
      title: 'Départ avant 7 h',
      detail: `Pour tenir ${fmtTemp(morningTarget)} à ${
        profile.morningReadyAt
      }, la clim doit démarrer avant ${profile.nightEndAt}. C’est le départ le plus tardif possible.`,
      priority: 90,
    });
  }
  if (morningPlan && !morningPlan.feasible) {
    tips.push({
      id: 'morning-limit',
      title: 'Le matin sera juste',
      detail: `Avec ${Math.round(outdoor)}\u00A0°C dehors, la clim n’atteindra pas ${Math.round(
        morningTarget
      )}\u00A0°C à ${profile.morningReadyAt} en partant de ${Math.round(
        morningPlan.indoorStart
      )}\u00A0°C.`,
      priority: 95,
    });
  }
  if (eveningPlan && !eveningPlan.feasible) {
    tips.push({
      id: 'evening-limit',
      title: 'Le soir sera juste',
      detail: `Prévoyez un peu plus de temps ou une consigne légèrement plus basse.`,
      priority: 85,
    });
  }
  if (savingsKwh > 0.2) {
    tips.push({
      id: 'savings',
      title: 'Programme plus économe',
      detail: `En coupant la nuit et pendant l’absence, vous évitez environ ${savingsKwh.toFixed(
        1
      )}\u00A0kWh par jour.`,
      priority: 60,
    });
  }

  if (paused) {
    hero = {
      id: 'paused',
      kind: 'paused',
      title: 'Programme en pause',
      detail: `Prochain programme ${dayLabel(morningReadyTs, now)} : ${profile.morningReadyAt} et ${profile.returnAt}. Les estimations ci-dessous concernent cette journée.`,
      tone: 'info',
    };
  }

  return {
    context: baseContext,
    mode: direction,
    paused,
    hero,
    timeline,
    morning: morningPhase,
    evening: eveningPhase,
    totals: {
      kwh: totalKwh,
      cost: totalKwh * ELECTRICITY_PRICE_PER_KWH,
      baselineKwh,
      baselineCost: baselineKwh * ELECTRICITY_PRICE_PER_KWH,
      savingsKwh,
      savingsCost: savingsKwh * ELECTRICITY_PRICE_PER_KWH,
    },
    maintenanceW: {
      morning: maintMorningW,
      evening: maintEveningW,
    },
    cop: heating ? heatCop(outdoor) : coolCop(outdoor),
    tips: tips.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)),
    nextLabel: dayLabel(morningReadyTs, now),
    next: phase === 'night' || phase === 'away' ? 'schedule' : null,
  };
}
