import { fmtNumber } from './format';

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
