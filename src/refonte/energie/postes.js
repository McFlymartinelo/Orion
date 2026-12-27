import { ALEXA_IDLE_W, estimateConsumption } from '../../data/energy';
import useOrionStore from '../../store/useOrionStore';
import { basculerClim, etatClim } from '../maison/clim';
import { LAMPES, basculerLampe, etatLampe, sansLampesMuettes } from '../maison/lampes';
import { euros, kwhTexte, watts } from '../format';
import { SOURCES } from './calculs';

const couleur = (id) => SOURCES.find((s) => s.id === id).couleur;
const MULTIPRISE_1 = 'meuble-tv-1';
const MULTIPRISE_TV = 'meuble-tv-2';

/** Éteint toutes les lampes allumées. */
function toutEteindre() {
  const { devices } = useOrionStore.getState();
  Object.keys(LAMPES)
    .filter((cle) => etatLampe(devices, cle).on)
    .forEach(basculerLampe);
}

/** Puissance d'une prise : `null` si elle ne répond pas. */
function lirePrise(d) {
  if (!d || d.offline || d.pending) return null;
  return d.on ? d.watts || 0 : 0;
}

/**
 * Tout ce qui consomme en ce moment, mesuré par une prise ou estimé.
 * @param {Object} devices Appareils du store.
 * @param {Object} tv État de la TV du store.
 * @param {{moyennes: Object, climJour: number|null}} infos
 */
export function lirePostes(devices, tv, { moyennes, climJour }) {
  const e = estimateConsumption(sansLampesMuettes(devices));
  const groupe = (id) => e.powerGroups.find((g) => g.id === id);
  const multiprise1 = groupe(MULTIPRISE_1);
  const meuble = groupe(MULTIPRISE_TV);
  const resteW = e.baseW + e.fixedW + e.alexaW + multiprise1.totalW;
  const parMois = (w) => `Environ ${euros(w * 0.73)} par mois, branché jour et nuit.`;
  const enMoyenne = (id) =>
    moyennes[id] == null
      ? 'Mesuré par sa prise.'
      : `Mesuré par sa prise : ${kwhTexte(moyennes[id])} par jour en moyenne.`;
  const w = (id) => multiprise1.devices.find((d) => d.id === id)?.watts ?? 0;

  const clim = etatClim(devices['clim-mobile']);
  const verres = devices['tplink-verres'];
  const wVerres = lirePrise(verres);
  const wClim = lirePrise(devices['tplink-clim']);
  const wPc = lirePrise(devices['matter-prise-pc']);
  const accessoires = devices['matter-prise-pc-accessoires'];
  const wAccessoires = lirePrise(accessoires);
  const wServeur = lirePrise(devices['tplink-serveur']);

  const postes = [
    {
      id: 'clim',
      nom: 'Climatisation',
      w: wClim,
      groupe: 'clim',
      couleur: couleur('clim'),
      detail: climJour == null ? enMoyenne('clim') : `${kwhTexte(climJour)} depuis minuit, soit ${euros(climJour)}.`,
      inter: { on: clim.on, disabled: !clim.joignable, onClick: basculerClim },
    },
    {
      id: 'tv',
      nom: 'Meuble TV',
      w: meuble.totalW,
      estime: !meuble.measured,
      groupe: 'tv',
      couleur: couleur('tv'),
      detail: `${meuble.measured ? 'Mesuré par sa prise. ' : 'Prise injoignable. '}Répartition estimée : ${meuble.devices
        .filter((d) => d.watts >= 1)
        .sort((a, b) => b.watts - a.watts)
        .map((d) => `${d.name} ${watts(Math.round(d.watts))}`)
        .join(', ')}.`,
      inter: {
        nom: 'TV',
        on: tv.powerState === 'on',
        disabled: !['on', 'standby'].includes(tv.powerState),
        onClick: () => useOrionStore.getState().toggleTvPower(),
      },
    },
    {
      id: 'lumieres',
      nom: 'Lumières',
      w: e.lightsW,
      estime: true,
      groupe: 'lumieres bureau chambre',
      zero: 'Éteintes',
      couleur: couleur('reste'),
      detail: 'Estimées selon leur luminosité. Celles du meuble TV sont comptées avec lui.',
      inter: { on: e.lightsOn > 0, disabled: !e.lightsOn, onClick: toutEteindre },
    },
    {
      id: 'verres',
      nom: 'Verres',
      w: wVerres,
      groupe: 'verres',
      zero: 'Éteints',
      couleur: couleur('verres'),
      detail: enMoyenne('verres'),
      inter: {
        on: wVerres != null && Boolean(verres.on),
        disabled: wVerres == null,
        onClick: () => useOrionStore.getState().toggleDevice('tplink-verres'),
      },
    },
    {
      id: 'pc',
      nom: 'PC du bureau',
      w: wPc,
      groupe: 'bureau',
      couleur: couleur('pc'),
      detail: `${enMoyenne('pc')} Pas d’interrupteur ici, pour ne pas le couper par erreur.`,
    },
    {
      id: 'accessoires',
      nom: 'PC Accessoires',
      w: wAccessoires,
      groupe: 'bureau',
      zero: 'Éteints',
      couleur: couleur('accessoires'),
      detail: enMoyenne('accessoires'),
      inter: {
        on: wAccessoires != null && Boolean(accessoires.on),
        disabled: wAccessoires == null,
        onClick: () => useOrionStore.getState().toggleDevice('matter-prise-pc-accessoires'),
      },
    },
    {
      id: 'serveur',
      nom: 'Serveur Debian',
      w: wServeur ?? w('serveur-debian'),
      estime: wServeur == null,
      groupe: 'tv',
      couleur: couleur('serveur'),
      detail:
        wServeur == null
          ? `Prise injoignable. ${parMois(w('serveur-debian'))}`
          : `${enMoyenne('serveur')} Pas d’interrupteur ici : le couper arrêterait Orion.`,
    },
    ...[
      ['frigo', 'Frigo, chargeurs et divers', e.baseW, 'frigo'],
      ['box', 'Freebox et décodeur', w('freebox-ultra') + w('decodeur-free'), 'tv'],
      ['alexa', 'Enceintes Alexa', e.alexaW, 'alexa bureau chambre'],
      ['cave', 'Cave à vin', e.fixedW, 'cave'],
    ].map(([id, nom, puissance, g]) => ({
      id,
      nom,
      w: puissance,
      estime: true,
      groupe: g,
      couleur: couleur('reste'),
      detail: parMois(puissance),
    })),
  ].sort((a, b) => (b.w ?? -1) - (a.w ?? -1));

  const piece = (id) => e.byRoom.find((r) => r.id === id);
  const alexa = (id) => (piece(id)?.alexaW ? ALEXA_IDLE_W : 0);
  const bureau =
    (wPc ?? 0) + (wAccessoires ?? 0) + (piece('chambre2')?.lightsW ?? 0) + alexa('chambre2');
  const chambre = (piece('chambre1')?.lightsW ?? 0) + alexa('chambre1');
  // Position des points sur l'image, en pourcentage ; `cote` : place du nom sur
  // la tablette, choisie pour qu'aucun n'en recouvre un autre.
  const bulles = [
    { id: 'bureau', nom: 'Bureau', w: bureau, x: 40, y: 55, cote: 'gauche' },
    { id: 'chambre', nom: 'Chambre', w: chambre, x: 28, y: 65, cote: 'bas' },
    { id: 'frigo', nom: 'Frigo', w: e.baseW, x: 54.4, y: 42, cote: 'bas' },
    { id: 'cave', nom: 'Cave', w: e.fixedW, x: 87, y: 43, cote: 'bas' },
    { id: 'clim', nom: 'Clim', w: wClim ?? 0, x: 64.5, y: 22, cote: 'gauche' },
    { id: 'tv', nom: 'Coin TV', w: meuble.totalW + multiprise1.totalW + (wServeur ?? 0), x: 74, y: 34, cote: 'droite' },
  ]
    .filter((b) => b.w > 0)
    .sort((a, b) => b.w - a.w);

  return { postes, bulles, resteW, totalW: e.totalW, mesureW: e.measuredW };
}
