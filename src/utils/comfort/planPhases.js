import { clockMinutes, fmtTemp, formatClock, timeOnDay } from './format';
import { baselineEnergy, maintenanceEnergy, optimizeStart } from './simulation';
import {
  forecastAt,
  maintenanceElectricW,
  passiveTempForecast,
} from './thermal';
import { buildTimeline } from './timeline';

/**
 * Calcule les phases (matin/soir), la frise, les énergies et l'état courant
 * du programme de confort pour la journée en cours.
 */
export function computePlanPhases({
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
}) {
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
    passiveTempForecast({
      fromTs: morningDecayStartTs,
      toTs: startTs,
      fromTemp: morningDecayStartTemp,
      hourly,
      fallbackOutdoor: outdoor,
      thermal,
    });
  const eveningIndoorAtStart = (startTs) =>
    passiveTempForecast({
      fromTs: eveningDecayStartTs,
      toTs: startTs,
      fromTemp: eveningDecayStartTemp,
      hourly,
      fallbackOutdoor: outdoor,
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

  const timeline = buildTimeline({
    morningPhase,
    eveningPhase,
    offLabel,
    profile,
    morningTarget,
    eveningTarget,
    morningHoldKwh,
    eveningHoldKwh,
  });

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

  return {
    paused,
    heatWord,
    morningPlan,
    eveningPlan,
    morningPhase,
    eveningPhase,
    timeline,
    phase,
    maintMorningW,
    maintEveningW,
    eveningStepText,
    eveningTargetNow,
    totalKwh,
    baselineKwh,
    savingsKwh,
  };
}
