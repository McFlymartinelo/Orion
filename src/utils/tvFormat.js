// Libellés lisibles de la TV Philips (source active, état d'alimentation).

// Les intents PlayTV exposent l'entrée HDMI dans le dernier segment de l'URI.
const HDMI_URI_LABELS = [
  ['HW5', 'HDMI 1'],
  ['HW6', 'HDMI 2'],
  ['HW7', 'HDMI 3'],
  ['HW8', 'HDMI 4'],
];

/**
 * Source / activité en cours, formulée pour l'interface.
 * @param {Object|null} activity Réponse `activities/tv` de jointSPACE.
 * @returns {string|null}
 */
export function activityLabel(activity) {
  if (!activity) return null;
  if (activity.channel?.name) return activity.channel.name;
  const uri = activity.intent?.extras?.uri;
  if (uri) {
    const match = HDMI_URI_LABELS.find(([suffix]) => String(uri).includes(suffix));
    if (match) return match[1];
    const tail = String(uri).split('/').filter(Boolean).pop();
    if (tail) return tail;
  }
  if (activity.component?.packageName) return activity.component.packageName;
  if (activity.component?.className) return activity.component.className;
  return 'En lecture';
}

/**
 * Libellé d'état de la TV à partir de `tv.powerState` et de l'appairage.
 * @param {{paired?: boolean, powerState?: string}} tv
 * @returns {string}
 */
export function tvPowerLabel(tv) {
  if (!tv?.paired) return 'Non appairée';
  switch (tv.powerState) {
    case 'on':
      return 'Allumée';
    case 'standby':
      return 'En veille';
    case 'off':
      return 'Éteinte';
    default:
      return 'État inconnu';
  }
}
