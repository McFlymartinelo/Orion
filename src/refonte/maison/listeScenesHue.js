import { DEVICE_TYPES } from '../../data/mockData';
import useOrionStore from '../../store/useOrionStore';
import useToastStore from '../../store/useToastStore';
import { LAMPES, joignable, lampesDe } from './lampes';

/** Scènes mises en avant, dans cet ordre, quand elles existent. */
const PREFEREES = ['Lumineux', 'Lecture', 'Détente', 'Veilleuse'];

const lampesHue = (devices, piece) =>
  lampesDe(piece)
    .flatMap((cle) => LAMPES[cle].ids)
    .map((id) => devices[id])
    .filter((d) => d?.hueId && [DEVICE_TYPES.HUE, DEVICE_TYPES.HUE_PLAY].includes(d.type));

/**
 * Scènes de l'application Hue qui ne touchent que les lampes d'une pièce,
 * rangées par groupe Hue, le plus grand d'abord.
 * @param {Array<Object>} scenes
 * @param {Object} devices
 * @param {string} piece
 * @returns {{groupes: Array<{nom: string, scenes: Array<Object>}>, favorites: Array<Object>}}
 */
export function scenesDe(scenes, devices, piece) {
  const ici = new Set(lampesHue(devices, piece).map((d) => d.hueId));
  const parNom = new Map();
  scenes
    .filter((s) => s.lights.length && s.lights.every((l) => ici.has(l)))
    .forEach((s) => {
      const nom = s.groupName || 'Autres';
      parNom.set(nom, [...(parNom.get(nom) ?? []), s]);
    });
  const groupes = [...parNom]
    .map(([nom, liste]) => ({ nom, scenes: liste }))
    .sort((a, b) => b.scenes[0].lights.length - a.scenes[0].lights.length);
  const principales = groupes[0]?.scenes ?? [];
  const preferees = PREFEREES.map((nom) => principales.find((s) => s.name === nom)).filter(Boolean);
  const autres = principales.filter((s) => !preferees.includes(s));
  return { groupes, favorites: [...preferees, ...autres].slice(0, PREFEREES.length) };
}

/** @returns {boolean} au moins une lampe de la scène répond. */
export const sceneJouable = (devices, scene) =>
  Object.values(devices).some((d) => scene.lights.includes(d.hueId) && joignable(d));

/** Joue une scène Hue et prévient si le pont la refuse. @param {Object} scene */
export async function jouerSceneHue(scene) {
  if (await useOrionStore.getState().applyHueScene(scene.id)) return;
  const { error } = useOrionStore.getState().hue;
  // Délai dépassé : le message du navigateur n'apprend rien.
  const raison = !error || /abort/i.test(error) ? 'Orion n’a pas eu de réponse.' : error;
  useToastStore
    .getState()
    .show({ message: `Scène « ${scene.name} » non appliquée. ${raison}`, tone: 'warning' });
}
