/**
 * Imite le serveur Orion : aucun appareil réel n'est joint. Les commandes
 * modifient l'état simulé et sont notées dans `commandes`.
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<{commandes: Array<{chemin: string, corps: Object}>, etat: Object}>}
 */
export async function brancherFauxServeur(page) {
  const lampe = (on, bri = 178, plus = {}) => ({
    state: { on, bri, reachable: true, colormode: 'ct', ct: 366, ...plus },
  });
  const etat = {
    hue: Object.fromEntries(
      [6, 7, 8, 9, 10, 11, 16, 17, 18, 19, 20, 21, 22, 23].map((id) => [
        id,
        lampe([7, 8, 9, 10, 11, 23].includes(id)),
      ])
    ),
    yeelight: [
      { id: 'yeelight-tv', on: true, brightness: 55, color: '#b07bff' },
      { id: 'yeelight-sejour', on: false, brightness: 50, color: '#6f93ff' },
      { id: 'yeelight-sdb', on: false, brightness: 70, color: '#ffd9a0' },
    ],
    midea: { on: true, targetTemp: 20.5, currentTemp: 21, mode: 'heat', fanSpeed: 2 },
    tv: {
      available: true,
      paired: true,
      power: true,
      volume: { min: 0, max: 60, current: 24, percent: 40, muted: false },
      ambilight: { power: 'On', mode: 'internal' },
      capabilities: { ambilight: true, sources: true },
    },
    kasa: [
      { id: 'tplink-verres', on: true, watts: 42 },
      { id: 'tplink-clim', on: true, watts: 69 },
      { id: 'tplink-pc', on: true, watts: 85 },
    ],
  };
  const commandes = [];

  await page.route('**/api/**', async (route) => {
    const requete = route.request();
    const chemin = new URL(requete.url()).pathname.replace('/api/', '');
    const repondre = (json) => route.fulfill({ json });
    if (requete.method() === 'GET') {
      const lectures = {
        'hue/lights': etat.hue,
        'hue/scenes': { scenes: [] },
        'yeelight/devices': etat.yeelight,
        'midea/status': etat.midea,
        'tv/status': etat.tv,
        'kasa/devices': etat.kasa,
        netatmo: {
          indoorTemp: 21.4,
          indoorHumidity: 46,
          outdoorTemp: 8,
          outdoorHumidity: 70,
          co2: 640,
        },
        'zigbee/sensors': [],
      };
      if (chemin in lectures) return repondre(lectures[chemin]);
      return route.fulfill({ status: 503, json: { error: 'non simulé' } });
    }
    let corps = {};
    try {
      corps = requete.postDataJSON() ?? {};
    } catch {
      /* requête sans corps */
    }
    commandes.push({ chemin, corps });
    if (chemin.startsWith('hue/lights/')) {
      Object.assign(etat.hue[chemin.split('/').at(-1)].state, corps);
      return repondre({ ok: true });
    }
    if (chemin.startsWith('yeelight/devices/')) {
      const ruban = etat.yeelight.find((r) => r.id === chemin.split('/').at(-1));
      return repondre(Object.assign(ruban, corps));
    }
    if (chemin === 'midea/control') {
      Object.assign(etat.midea, corps);
      return repondre({ status: etat.midea });
    }
    if (chemin === 'tv/power') etat.tv.power = corps.on;
    if (chemin.startsWith('kasa/devices/')) {
      return repondre(Object.assign(etat.kasa.find((p) => chemin.endsWith(p.id)), corps));
    }
    return repondre({ ok: true });
  });
  return { commandes, etat };
}
