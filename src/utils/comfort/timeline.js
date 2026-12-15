import { fmtNumber, fmtTemp } from './format';

/**
 * Construit la frise des phases de la journée (nuit, préchauffages, maintiens,
 * absence) à partir des phases matin et soir.
 */
export function buildTimeline({
  morningPhase,
  eveningPhase,
  offLabel,
  profile,
  morningTarget,
  eveningTarget,
  morningHoldKwh,
  eveningHoldKwh,
}) {
  return [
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
}
