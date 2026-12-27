import {
  coolCop,
  forecastAt,
  heatCop,
  nextDailyTime,
  passiveTempForecast,
  simulatePreheat,
  timeOnDay,
} from '../../utils/comfortPlan';

const JOUR_MS = 86_400_000;
const DEMI_HEURE_MS = 1_800_000;
/** En dessous de cet écart (Wh), deux départs se valent. */
export const ECART_UTILE = 20;

/** Préchauffages comparés : étape du programme et réglages du profil. */
const MOMENTS = {
  matin: {
    etape: 's-comfort-morning',
    pret: 'morningReadyAt',
    cible: 'morningTarget',
    coupure: 'nightOffAt',
    avant: 'eveningLowTarget',
    montre: 4 * 3_600_000,
  },
  soir: {
    etape: 's-comfort-evening',
    pret: 'returnAt',
    cible: 'eveningTarget',
    coupure: 'leaveAt',
    avant: 'morningTarget',
    montre: JOUR_MS,
  },
};

const etapeDe = (programme, quand) =>
  programme?.events?.find((e) => e.id === MOMENTS[quand].etape && e.on) ?? null;
const sensDe = (etape) => (etape?.mode === 'cool' ? 'cool' : 'heat');

/**
 * COP de la clim en ce moment, ou `null` sans température extérieure.
 * @param {Object|null} programme @param {number|null} [dehors]
 */
export function copActuel(programme, dehors) {
  if (dehors == null) return null;
  return sensDe(etapeDe(programme, 'soir')) === 'cool' ? coolCop(dehors) : heatCop(dehors);
}

/**
 * Prochaine heure où le logement doit être à température.
 * @param {'matin'|'soir'} quand @param {Object} profil @param {number[]} jours @param {number} maintenant
 */
export const prochainPret = (quand, profil, jours, maintenant) =>
  nextDailyTime(profil[MOMENTS[quand].pret], maintenant, jours);

/**
 * Compare les heures de départ d'un préchauffage. L'économie se mesure par
 * rapport à une clim laissée allumée depuis la coupure, ou lancée maintenant
 * si la coupure est déjà passée. Toutes les énergies sont en Wh, à la dizaine.
 * @param {{quand: 'matin'|'soir', programme: Object|null, profil: Object, previsions: Array|undefined, dedans: number|null, maintenant: number}} entree
 * @returns {Object|null} `null` si les prévisions ne vont pas jusque-là.
 */
export function comparerDeparts({ quand, programme, profil, previsions, dedans, maintenant }) {
  const moment = MOMENTS[quand];
  const etape = etapeDe(programme, quand);
  const direction = sensDe(etape);
  const cible = etape?.targetTemp ?? profil[moment.cible];
  const pretTs = prochainPret(quand, profil, programme?.days ?? profil.days, maintenant);
  let coupureTs = timeOnDay(pretTs, profil[moment.coupure]);
  if (coupureTs >= pretTs) coupureTs -= JOUR_MS;

  const enCours = maintenant > coupureTs;
  const debutTs = enCours ? maintenant : coupureTs;
  const tempDebut = (enCours ? dedans : null) ?? profil[moment.avant];
  if (forecastAt(previsions, debutTs) == null || forecastAt(previsions, pretTs) == null) return null;

  const simuler = (ts) => {
    const r = simulatePreheat({
      direction,
      startTs: ts,
      readyTs: pretTs,
      indoorStart: passiveTempForecast({
        fromTs: debutTs,
        toTs: ts,
        fromTemp: tempDebut,
        hourly: previsions,
      }),
      target: cible,
      hourly: previsions,
    });
    return { ts, wh: Math.round(r.energyKwh * 100) * 10, cop: r.cop, atteint: r.reached, temp: r.indoorEnd };
  };

  const prevuTs = etape && programme.enabled ? timeOnDay(pretTs, etape.at) : null;
  const heures = new Set();
  const premier = Math.max(debutTs, pretTs - moment.montre);
  for (
    let ts = Math.ceil(premier / DEMI_HEURE_MS) * DEMI_HEURE_MS;
    ts < pretTs;
    ts += DEMI_HEURE_MS
  ) {
    heures.add(ts);
  }
  if (prevuTs >= premier && prevuTs < pretTs) heures.add(prevuTs);

  const reference = simuler(debutTs);
  const departs = [...heures]
    .sort((a, b) => a - b)
    .map((ts) => {
      const d = simuler(ts);
      return { ...d, gain: reference.wh - d.wh, prevu: ts === prevuTs };
    });
  // À énergie égale, le plus tardif : la clim tourne moins longtemps.
  const meilleur = departs
    .filter((d) => d.atteint)
    .reduce((a, b) => (a && a.wh < b.wh ? a : b), null);
  const prevu = departs.find((d) => d.prevu && d.atteint);
  const conseil =
    prevu && meilleur.gain - prevu.gain < ECART_UTILE ? prevu : (meilleur ?? departs[0] ?? null);

  return { etape, cible, pretTs, coupureTs, enCours, reference, departs, conseil };
}
