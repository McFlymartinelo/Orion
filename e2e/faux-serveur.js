const cle = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const HEURE = 3_600_000;

/** Compteurs de deux mois : les prises Matter n'existent que depuis 4 jours. */
function compteurs(maintenant, annee, mois) {
  const fin = Math.min(maintenant, new Date(annee, mois, 1) - 1);
  const debut = new Date(annee, mois - 2, 1);
  const moyen = { 'tplink-verres': 0.11, 'tplink-clim': 1.6, 'tplink-serveur': 1.2, 'matter-prise-tv': 1.7, 'matter-prise-pc': 0.6, 'matter-prise-pc-accessoires': 0.3 };
  const series = Object.entries(moyen).map(([id, kwh]) => {
    const days = [];
    for (let d = new Date(debut); d <= fin; d.setDate(d.getDate() + 1)) {
      if (id.startsWith('matter-') && maintenant - d > 4 * 24 * HEURE) continue;
      const part = cle(d) === cle(new Date(maintenant)) ? 0.7 : 1;
      days.push({ date: cle(d), kwh: kwh * part * (1 + 0.3 * Math.sin(d.getDate() * 1.7)) });
    }
    const ceMois = cle(new Date(maintenant)).slice(0, 7);
    const months =
      id.startsWith('matter-')
        ? [{ month: ceMois, kwh: kwh * 3.7 }]
        : Array.from({ length: 4 }, (_, i) => {
            const d = new Date(maintenant);
            return {
              month: cle(new Date(d.getFullYear(), d.getMonth() - 3 + i, 1)).slice(0, 7),
              kwh: kwh * 28,
            };
          });
    return { id, days, months };
  });
  return { days: [], months: [], plugs: [], series };
}

/** Relevés de puissance depuis minuit, avec un arrêt d'Orion entre 3 h et 4 h. */
function releves(maintenant) {
  const debut = new Date(maintenant).setHours(0, 0, 0, 0);
  const samples = [];
  for (let t = debut; t < maintenant; t += 4 * 60_000) {
    const h = (t - debut) / HEURE;
    if (h >= 3 && h < 4) continue;
    const clim = h > 6 && h < 10 ? 380 : h > 16 ? 240 : 0;
    const pc = h > 12 && h < 14 ? 90 : 4;
    const plugs = { 'tplink-clim': clim, 'tplink-serveur': 50, 'matter-prise-pc': pc, 'matter-prise-pc-accessoires': 25, 'tplink-verres': 0, 'matter-prise-tv': 62 };
    samples.push([t, clim + pc + 137, plugs]);
  }
  return samples;
}

const points = (maintenant, base, ampleur, jours) =>
  Array.from({ length: jours * 48 }, (_, i) => {
    const t = maintenant - (jours * 48 - 1 - i) * HEURE / 2;
    return {
      at: new Date(t).toISOString(),
      value: base + ampleur * Math.sin(((t % (24 * HEURE)) / (24 * HEURE)) * 6.28 - 2),
    };
  });

/**
 * Imite le serveur Orion : aucun appareil réel n'est joint. Les commandes
 * modifient l'état simulé et sont notées dans `commandes`.
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<{commandes: Array<{chemin: string, corps: Object}>, etat: Object}>}
 */
export async function brancherFauxServeur(page) {
  const typeHue = (id) => {
    if ([7, 8, 9].includes(id)) return 'Color temperature light';
    return [17, 18, 22].includes(id) ? 'Dimmable light' : 'Extended color light';
  };
  const lampe = (id, on, bri = 178, plus = {}) => ({
    type: typeHue(id),
    state: { on, bri, reachable: true, colormode: 'ct', ct: 366, ...plus },
  });
  const etat = {
    hue: Object.fromEntries(
      [6, 7, 8, 9, 10, 11, 16, 17, 18, 19, 20, 21, 22, 23].map((id) => [
        id,
        lampe(id, [7, 8, 9, 10, 11, 23].includes(id)),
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
      { id: 'tplink-serveur', on: true, watts: 50 },
    ],
  };
  // Coupée à l'interrupteur mural : le pont garde « allumée » comme dernier état.
  Object.assign(etat.hue[17].state, { on: true, reachable: false });
  const scenesHue = (groupe, noms, lights) =>
    noms.map((name) => ({ id: `${groupe}-${name}`, name, groupName: groupe, lights }));
  etat.scenes = [
    ...scenesHue('Bureau', ['Atténué', 'Détente', 'Lecture', 'Miami'], [6, 16, 19]),
    ...scenesHue('Lustre', ['Détente', 'Lecture', 'Lumineux', 'Phantom', 'Veilleuse'], [7, 8, 9, 10, 11]),
    ...scenesHue('TV', ['Honolulu', 'Miami'], [10, 11, 20, 21]),
  ];
  etat.programme = {
    enabled: true,
    days: [0, 1, 2, 3, 4, 5, 6],
    events: [
      ['night', '00:00'],
      ['morning', '06:50', 20],
      ['leave', '09:00'],
      ['evening', '16:00', 21],
      ['evening-mid', '18:30', 20.5],
      ['evening-low', '21:00', 20],
    ].map(([id, at, targetTemp]) => ({
      id: `s-comfort-${id}`,
      at,
      label: id,
      device: 'clim-mobile',
      on: targetTemp != null,
      ...(targetTemp && { mode: 'heat', targetTemp }),
    })),
  };
  etat.programmations = [
    { id: 's-reveil', at: '07:30', label: 'Réveil', enabled: true, days: [1, 2, 3, 4, 5] },
    { id: 's-depart', at: '09:00', label: 'Départ', scene: 'depart', enabled: false, days: [1, 2, 3, 4, 5] },
    { id: 's-lights-off', at: '23:00', label: 'Lumières off', scene: 'lights-off', enabled: true },
  ];
  etat.alertes = { reglages: { air: true, panne: true, pile: true, clim: false, conso: true, nuit: true, nuitDebut: '23:00', nuitFin: '07:00' }, canaux: ['ntfy'] };
  etat.notifications = { journal: [], calme: false, channels: ['ntfy'] };
  etat.alexa = ['salon', 'cuisine', 'bureau', 'chambre', 'sdb'].map((id, i) => ({
    id: `alexa-${id}`,
    on: true,
    volume: 50 - i * 5,
  }));
  const maintenant = await page.evaluate(() => Date.now()).catch(() => Date.now());
  const commandes = [];

  await page.route('**/api/**', async (route) => {
    const requete = route.request();
    const url = new URL(requete.url());
    const chemin = url.pathname.replace('/api/', '');
    const jours = url.searchParams.get('range') === '7d' ? 7 : 1;
    const repondre = (json) => route.fulfill({ json });
    if (requete.method() === 'GET') {
      const lectures = {
        'hue/lights': etat.hue,
        'hue/scenes': { scenes: etat.scenes },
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
        'zigbee/sensors': [
          { room: 'chambre1', temperature: 19.2, humidity: 51 },
          { room: 'chambre2', temperature: 20.8, humidity: 47 },
        ],
        'matter/devices': [
          { id: 'matter-prise-tv', on: true, watts: 62, energyKwh: 12, hasEmeter: true, hasMeter: true },
          { id: 'matter-prise-pc', on: true, watts: 85, energyKwh: 2, hasMeter: true },
          { id: 'matter-prise-pc-accessoires', on: true, watts: 25, energyKwh: 1, hasMeter: true },
        ],
        'climate/schedule': etat.programme,
        schedules: { initialized: true, schedules: etat.programmations },
        'alexa/devices': etat.alexa,
        'notifications/reglages': etat.alertes,
        'notifications/journal': etat.notifications,
        config: { available: false, config: null, updatedAt: 0 },
        'vinora/summary': { bottlesCount: 34, referenceCount: 21, stale: false },
        'energy/samples': { samples: releves(maintenant) },
      };
      if (chemin === 'kasa/history') {
        const d = new Date(maintenant);
        const annee = Number(url.searchParams.get('year')) || d.getFullYear();
        const mois = Number(url.searchParams.get('month')) || d.getMonth() + 1;
        return repondre(compteurs(maintenant, annee, mois));
      }
      if (chemin === 'netatmo/history') {
        const [base, ampleur] = {
          indoorTemp: [20.6, 1],
          co2: [720, 180],
          indoorHumidity: [46, 4],
          outdoorTemp: [6, 3],
        }[url.searchParams.get('metric')];
        return repondre({ available: true, points: points(maintenant, base, ampleur, jours) });
      }
      if (chemin === 'zigbee/sensors/history') {
        const hum = url.searchParams.get('metric') === 'humidity';
        return repondre({
          rooms: {
            chambre1: points(maintenant, hum ? 51 : 19, hum ? 4 : 0.5, jours),
            chambre2: points(maintenant, hum ? 47 : 20.2, hum ? 2 : 0.6, jours),
          },
        });
      }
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
    if (chemin.startsWith('hue/scenes/')) {
      if (etat.refusHue) return route.fulfill({ status: 502, json: { error: etat.refusHue } });
      const id = decodeURIComponent(chemin.slice('hue/scenes/'.length));
      const scene = etat.scenes.find((s) => s.id === id);
      scene.lights.forEach((l) => Object.assign(etat.hue[l].state, { on: true, bri: 102 }));
      return repondre({ ok: true, id, lights: etat.hue });
    }
    if (chemin.startsWith('yeelight/devices/')) {
      const ruban = etat.yeelight.find((r) => r.id === chemin.split('/').at(-1));
      return repondre(Object.assign(ruban, corps));
    }
    if (chemin === 'midea/control') {
      Object.assign(etat.midea, corps);
      return repondre({ status: etat.midea });
    }
    if (chemin === 'climate/schedule') return repondre(Object.assign(etat.programme, corps));
    if (chemin === 'schedules') {
      etat.programmations = corps.schedules;
      return repondre({ initialized: true, schedules: corps.schedules });
    }
    if (chemin === 'climate/schedule/enabled') {
      return repondre(Object.assign(etat.programme, corps));
    }
    if (chemin === 'notifications/rappel') {
      const alerte = etat.notifications.journal.find((a) => a.id === corps.id);
      alerte.rappelA = maintenant + corps.minutes * 60_000;
      return repondre({ ok: true });
    }
    if (chemin === 'notifications/reglages') {
      Object.assign(etat.alertes.reglages, corps);
      return repondre(etat.alertes);
    }
    if (chemin === 'tv/power') etat.tv.power = corps.on;
    if (chemin.startsWith('kasa/devices/')) {
      return repondre(Object.assign(etat.kasa.find((p) => chemin.endsWith(p.id)), corps));
    }
    return repondre({ ok: true });
  });
  return { commandes, etat };
}
