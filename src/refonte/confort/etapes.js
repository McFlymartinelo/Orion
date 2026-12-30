import useClimateProgramStore from '../../store/useClimateProgramStore';
import useComfortStore from '../../store/useComfortStore';
import useOrionStore from '../../store/useOrionStore';
import useScheduleStore from '../../store/useScheduleStore';
import useWeatherStore from '../../store/useWeatherStore';
import { buildClimateProgram, buildComfortPlan } from '../../utils/comfortPlan';
import { degreSuivant, degres } from '../maison/clim';
import { heure } from '../format';

/** Réglage du profil de confort lié à chaque étape : les deux restent d'accord. */
const PROFIL = {
  's-comfort-morning': 'morningTarget',
  's-comfort-evening': 'eveningTarget',
  's-comfort-evening-mid': 'eveningMidTarget',
  's-comfort-evening-low': 'eveningLowTarget',
};

const NOMS = {
  's-comfort-morning': 'Préchauffage du matin',
  's-comfort-leave': 'Départ',
  's-comfort-evening': 'Préchauffage du soir',
  's-comfort-evening-mid': 'Soirée',
  's-comfort-evening-low': 'Fin de soirée',
  's-comfort-night': 'Nuit',
};

export const JOURS = [
  { id: 1, lettre: 'L', nom: 'lundi' },
  { id: 2, lettre: 'M', nom: 'mardi' },
  { id: 3, lettre: 'M', nom: 'mercredi' },
  { id: 4, lettre: 'J', nom: 'jeudi' },
  { id: 5, lettre: 'V', nom: 'vendredi' },
  { id: 6, lettre: 'S', nom: 'samedi' },
  { id: 0, lettre: 'D', nom: 'dimanche' },
];

const minutes = (at) => Number(at.slice(0, 2)) * 60 + Number(at.slice(3));

/** Nom affiché d'une étape. @param {Object} e Événement du programme. */
export const nomEtape = (e) => NOMS[e.id] ?? e.label;

/**
 * Étapes du jour dans l'ordre vécu : la coupure de minuit ferme la soirée.
 * @param {Object|null} programme
 */
export const etapes = (programme) =>
  [...(programme?.events ?? [])].sort(
    (a, b) => (minutes(a.at) || 1440) - (minutes(b.at) || 1440)
  );

const actif = (programme, date) =>
  Boolean(programme?.enabled) && programme.days.includes(date.getDay());

/**
 * Consignes du programme pour la journée, en heures : [{de, a, consigne}].
 * @param {Object|null} programme @param {Date} date
 */
export function paliers(programme, date) {
  if (!actif(programme, date)) return [];
  const liste = etapes(programme);
  return liste.flatMap((e, i) => {
    if (!e.on || e.targetTemp == null) return [];
    const fin = liste[i + 1] ? minutes(liste[i + 1].at) || 1440 : 1440;
    return [{ de: minutes(e.at) / 60, a: fin / 60, consigne: e.targetTemp }];
  });
}

/**
 * Phrase sur la prochaine étape du jour, ou '' s'il n'y en a plus.
 * @param {Object|null} programme @param {Date} date
 */
export function prochaineEtape(programme, date) {
  if (!actif(programme, date)) return '';
  const maintenant = date.getHours() * 60 + date.getMinutes();
  const e = etapes(programme).find((x) => (minutes(x.at) || 1440) > maintenant);
  if (!e) return '';
  const quand = e.at === '00:00' ? 'minuit' : heure(e.at);
  if (!e.on) return `Le programme coupe la clim à ${quand}.`;
  return e.targetTemp == null
    ? `Le programme l’allume à ${quand}.`
    : `Le programme passe à ${degres(e.targetTemp)} à ${quand}.`;
}

/** Recopie dans les programmations locales, qui servent si le serveur est arrêté. */
function copierEnLocal(programme) {
  const { upsertSchedule } = useScheduleStore.getState();
  programme.events.forEach((e) =>
    upsertSchedule({ ...e, days: programme.days, enabled: programme.enabled })
  );
}

const ATTENTE_MS = 700;
let minuterie = null;

/**
 * Affiche tout de suite le programme modifié et l'envoie au serveur après une
 * courte pause, pour regrouper les appuis répétés. En cas d'échec, celui du
 * serveur est relu.
 */
function enregistrer(programme) {
  useClimateProgramStore.setState({ program: programme, error: null });
  clearTimeout(minuterie);
  minuterie = setTimeout(async () => {
    const { saveProgram, fetchProgram } = useClimateProgramStore.getState();
    try {
      copierEnLocal(await saveProgram(programme));
    } catch (err) {
      await fetchProgram({ force: true });
      useClimateProgramStore.setState({ error: err.message });
    }
  }, ATTENTE_MS);
}

/** Monte ou baisse de 1° la consigne d'une étape. @param {string} id @param {1|-1} sens */
export function ajusterEtape(id, sens) {
  const { program } = useClimateProgramStore.getState();
  const events = program.events.map((e) =>
    e.id === id ? { ...e, targetTemp: Math.min(24, Math.max(16, degreSuivant(e.targetTemp, sens))) } : e
  );
  if (PROFIL[id]) {
    const { targetTemp } = events.find((e) => e.id === id);
    useComfortStore.getState().setProfile({ [PROFIL[id]]: targetTemp });
  }
  enregistrer({ ...program, events });
}

/** Change l'heure d'une étape. @param {string} id @param {string} at « HH:MM » */
export function deplacerEtape(id, at) {
  const { program } = useClimateProgramStore.getState();
  enregistrer({ ...program, events: program.events.map((e) => (e.id === id ? { ...e, at } : e)) });
}

/** Ajoute ou retire un jour ; il en reste toujours un. @param {number} jour */
export function basculerJour(jour) {
  const { program } = useClimateProgramStore.getState();
  const days = program.days.includes(jour)
    ? program.days.filter((j) => j !== jour)
    : [...program.days, jour];
  if (!days.length) return;
  useComfortStore.getState().setProfile({ days });
  enregistrer({ ...program, days });
}

/** Active ou coupe le programme sans l'effacer. @param {boolean} enabled */
export function activerProgramme(enabled) {
  enregistrer({ ...useClimateProgramStore.getState().program, enabled });
}

/**
 * Crée le programme du jour depuis le profil de confort et la météo.
 * @returns {boolean} faux s'il ne fait ni assez froid ni assez chaud.
 */
export function creerProgramme() {
  const { devices, netatmo } = useOrionStore.getState();
  const { profile } = useComfortStore.getState();
  const plan = buildComfortPlan({
    clim: devices['clim-mobile'],
    netatmo,
    weather: useWeatherStore.getState().data,
    profile,
  });
  if (!plan.morning || !plan.evening) return false;
  enregistrer(
    buildClimateProgram({
      morning: plan.morning,
      evening: plan.evening,
      profile,
      direction: plan.context.direction,
    })
  );
  return true;
}

/** « du lundi au vendredi », « tous les jours »… @param {number[]} [jours] */
export function nomJours(jours) {
  if (!jours || jours.length === 7) return 'tous les jours';
  if (!jours.length) return 'aucun jour';
  const cle = [...jours].sort().join('');
  if (cle === '12345') return 'du lundi au vendredi';
  if (cle === '06') return 'le week-end';
  return JOURS.filter((j) => jours.includes(j.id))
    .map((j) => j.nom.slice(0, 3))
    .join(', ');
}
