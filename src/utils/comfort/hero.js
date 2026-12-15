import { dayLabel, fmtTemp, formatDuration } from './format';
import { heatCop } from './thermal';

/**
 * Construit le bloc « hero » décrivant la phase en cours du programme.
 */
export function buildHero({
  phase,
  heating,
  heatWord,
  profile,
  now,
  morningPhase,
  eveningPhase,
  morningTarget,
  eveningTarget,
  morningPlan,
  eveningPlan,
  morningReadyTs,
  eveningReadyTs,
  maintMorningW,
  maintEveningW,
  eveningTargetNow,
  eveningStepText,
}) {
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

  return hero;
}

/**
 * Construit les conseils affichés sous le programme de confort.
 */
export function buildTips({
  heating,
  clim,
  direction,
  outdoor,
  morningTarget,
  maintMorningW,
  morningPlan,
  eveningPlan,
  savingsKwh,
  profile,
}) {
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
  return tips;
}
