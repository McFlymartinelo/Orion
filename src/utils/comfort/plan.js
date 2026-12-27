import { ELECTRICITY_PRICE_PER_KWH } from '../../data/energy';
import { dayLabel, nextDailyTime, num } from './format';
import { buildHero, buildTips } from './hero';
import { computePlanPhases } from './planPhases';
import { DEFAULT_THERMAL, coolCop, heatCop } from './thermal';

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
  const hourly = weather?.hourlyTemps ?? weather?.hourly;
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

  const phases = computePlanPhases({
    direction,
    heating,
    profile,
    now,
    indoor,
    outdoor,
    hourly,
    thermal,
    morningTarget,
    eveningTarget,
    morningReadyTs,
    eveningReadyTs,
  });

  const hero = buildHero({
    phase: phases.phase,
    heating,
    heatWord: phases.heatWord,
    profile,
    now,
    morningPhase: phases.morningPhase,
    eveningPhase: phases.eveningPhase,
    morningTarget,
    eveningTarget,
    morningPlan: phases.morningPlan,
    eveningPlan: phases.eveningPlan,
    morningReadyTs,
    eveningReadyTs,
    maintMorningW: phases.maintMorningW,
    maintEveningW: phases.maintEveningW,
    eveningTargetNow: phases.eveningTargetNow,
    eveningStepText: phases.eveningStepText,
  });

  const tips = buildTips({
    heating,
    clim,
    direction,
    outdoor,
    morningTarget,
    maintMorningW: phases.maintMorningW,
    morningPlan: phases.morningPlan,
    eveningPlan: phases.eveningPlan,
    savingsKwh: phases.savingsKwh,
    profile,
  });

  const { paused, totalKwh, baselineKwh, savingsKwh } = phases;
  const finalHero = paused
    ? {
        id: 'paused',
        kind: 'paused',
        title: 'Programme en pause',
        detail: `Prochain programme ${dayLabel(morningReadyTs, now)} : ${profile.morningReadyAt} et ${profile.returnAt}. Les estimations ci-dessous concernent cette journée.`,
        tone: 'info',
      }
    : hero;

  return {
    context: baseContext,
    mode: direction,
    paused,
    hero: finalHero,
    timeline: phases.timeline,
    morning: phases.morningPhase,
    evening: phases.eveningPhase,
    totals: {
      kwh: totalKwh,
      cost: totalKwh * ELECTRICITY_PRICE_PER_KWH,
      baselineKwh,
      baselineCost: baselineKwh * ELECTRICITY_PRICE_PER_KWH,
      savingsKwh,
      savingsCost: savingsKwh * ELECTRICITY_PRICE_PER_KWH,
    },
    maintenanceW: {
      morning: phases.maintMorningW,
      evening: phases.maintEveningW,
    },
    cop: heating ? heatCop(outdoor) : coolCop(outdoor),
    tips: tips.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)),
    nextLabel: dayLabel(morningReadyTs, now),
    next: phases.phase === 'night' || phases.phase === 'away' ? 'schedule' : null,
  };
}
