import { cleJour, minuit } from '../format';

/**
 * Ce que l'on suit, du haut vers le bas des barres. `prise` : mesuré.
 * La prise du PC a mesuré la cave à vin jusqu'à la mi-décembre 2026 : ses
 * relevés ne comptent qu'à partir de `depuis`.
 */
export const SOURCES = [
  { id: 'pc', nom: 'PC', couleur: '#d55181', prise: 'tplink-pc', depuis: '2026-12-17' },
  { id: 'tv', nom: 'Meuble TV', couleur: '#3987e5', prise: 'matter-prise-tv' },
  { id: 'clim', nom: 'Clim', couleur: '#c98500', prise: 'tplink-clim' },
  { id: 'verres', nom: 'Verres', couleur: '#199e70', prise: 'tplink-verres' },
  { id: 'reste', nom: 'Reste', couleur: '#8f8a9f' },
];
export const PRISES = SOURCES.filter((s) => s.prise);

const JOUR_MS = 86_400_000;
const joursDuMois = (mois) => new Date(Number(mois.slice(0, 4)), Number(mois.slice(5)), 0).getDate();
/** Part écoulée de la journée, entre 0 et 1. */
const partDuJour = (now) => (now - minuit(now)) / JOUR_MS;

/** Mois voisin : ('2026-12', 1) → '2027-01'. @param {string} mois @param {number} n */
export function moisVoisin(mois, n) {
  const d = new Date(Number(mois.slice(0, 4)), Number(mois.slice(5)) - 1 + n, 1);
  return cleJour(d).slice(0, 7);
}

/**
 * Range les réponses de `/api/kasa/history` par source.
 * @param {Object[]} reponses
 * @returns {{jours: Object<string, Object<string, number>>, mois: Object<string, Object<string, number>>, muettes: string[]}}
 */
export function ranger(reponses) {
  const jours = {};
  const mois = {};
  const muettes = new Set();
  reponses.forEach((r) => {
    (r?.plugs ?? []).forEach((p) => {
      const s = PRISES.find((x) => x.prise === p.id);
      if (s && p.error) muettes.add(s.nom);
    });
    PRISES.forEach(({ id, prise, depuis = '' }) => {
      const serie = r?.series?.find((x) => x.id === prise);
      if (!serie) return;
      jours[id] ??= {};
      mois[id] ??= {};
      (serie.days ?? []).forEach((d) => {
        if (d.date >= depuis) jours[id][d.date] = d.kwh;
      });
      (serie.months ?? []).forEach((m) => {
        if (m.month > depuis.slice(0, 7)) mois[id][m.month] = m.kwh;
      });
    });
  });
  // Le mois où la prise a changé d'usage ne compte que ses jours valables.
  PRISES.filter((s) => s.depuis && jours[s.id]).forEach(({ id, depuis }) => {
    const m = depuis.slice(0, 7);
    const valables = Object.entries(jours[id]).filter(([d]) => d.startsWith(m));
    if (valables.length) mois[id][m] = valables.reduce((t, [, k]) => t + k, 0);
  });
  return { jours, mois, muettes: [...muettes] };
}

/** Total d'un rang ; `source` : une seule source. `null` : rien de connu. */
export function totalDe(rang, source = null) {
  if (source) return rang[source];
  const connus = SOURCES.map((s) => rang[s.id]).filter((v) => v != null);
  return connus.length ? connus.reduce((a, b) => a + b, 0) : null;
}

/** Premier mois connu, toutes prises confondues. */
export function premierMois(hist, now) {
  const tous = Object.values(hist.mois).flatMap((m) => Object.keys(m).filter((k) => m[k] > 0));
  return [...tous, cleJour(new Date(now)).slice(0, 7)].sort()[0];
}

/** Un jour : ce que chaque prise a compté, et le reste estimé. */
function rangJour(hist, date, resteW, now) {
  const rang = { cle: date };
  PRISES.forEach(({ id }) => {
    rang[id] = hist.jours[id]?.[date] ?? null;
  });
  const mesure = PRISES.some(({ id }) => rang[id] != null);
  const part = date === cleJour(new Date(now)) ? partDuJour(now) : 1;
  rang.reste = mesure ? (resteW * 24 * part) / 1000 : null;
  return rang;
}

/**
 * Lignes de l'historique.
 * @param {ReturnType<typeof ranger>} hist
 * @param {{periode: 'sem'|'mois'|'an', mois: string, resteW: number, now: number}} options
 * @returns {Array<Object>} Un rang par jour, ou par mois pour 'an'.
 */
export function rangs(hist, { periode, mois, resteW, now }) {
  const auj = new Date(now);
  const ceMois = cleJour(auj).slice(0, 7);
  if (periode === 'sem') {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() - 6 + i);
      return rangJour(hist, cleJour(d), resteW, now);
    });
  }
  if (periode === 'mois') {
    const n = mois === ceMois ? auj.getDate() : joursDuMois(mois);
    return Array.from({ length: n }, (_, i) =>
      rangJour(hist, `${mois}-${String(i + 1).padStart(2, '0')}`, resteW, now)
    );
  }
  const debut = [premierMois(hist, now), moisVoisin(ceMois, -11)].sort()[1];
  const liste = [];
  for (let m = debut; m <= ceMois; m = moisVoisin(m, 1)) {
    const rang = { cle: m };
    PRISES.forEach(({ id }) => {
      rang[id] = hist.mois[id]?.[m] ?? null;
    });
    const nbJours = m === ceMois ? auj.getDate() - 1 + partDuJour(now) : joursDuMois(m);
    const mesure = PRISES.some(({ id }) => rang[id] != null);
    rang.reste = mesure ? (resteW * 24 * nbJours) / 1000 : null;
    liste.push(rang);
  }
  return liste;
}

/**
 * Moyenne par jour de chaque source, sur les seuls jours complets où elle a été
 * mesurée. Une prise installée récemment n'est donc pas sous-évaluée.
 * @returns {Object<string, number|null>} avec `total`, somme des moyennes.
 */
export function moyennes(hist, liste, { periode, resteW, now }) {
  const auj = cleJour(new Date(now));
  const res = { reste: (resteW * 24) / 1000 };
  PRISES.forEach(({ id }) => {
    const parJour = hist.jours[id] ?? {};
    let kwh = 0;
    let nb = 0;
    if (periode === 'an') {
      const premier = Object.keys(hist.mois[id] ?? {}).sort()[0];
      liste.forEach(({ cle, [id]: total }) => {
        const jours = Object.entries(parJour).filter(([d]) => d.startsWith(cle) && d < auj);
        if (jours.length) {
          kwh += jours.reduce((t, [, k]) => t + k, 0);
          nb += jours.length;
        } else if (total != null && cle !== premier && cle < auj.slice(0, 7)) {
          // Le premier mois est souvent entamé : sans détail, il est écarté.
          kwh += total;
          nb += joursDuMois(cle);
        }
      });
    } else {
      liste.forEach((r) => {
        if (r[id] == null || r.cle >= auj) return;
        kwh += r[id];
        nb += 1;
      });
    }
    res[id] = nb ? kwh / nb : null;
  });
  res.total = SOURCES.reduce((t, { id }) => t + (res[id] ?? 0), 0);
  return res;
}

/**
 * Consommation prévue à la fin du mois en cours : déjà consommé, plus la
 * moyenne pour le temps restant. `null` avant trois jours complets.
 */
export function prevision(liste, moyenne, source, now) {
  const auj = new Date(now);
  if (moyenne == null || auj.getDate() < 4) return null;
  const deja = liste.reduce((t, r) => t + (totalDe(r, source) ?? 0), 0);
  const restant = joursDuMois(cleJour(auj).slice(0, 7)) - auj.getDate() + 1 - partDuJour(now);
  return deja + moyenne * restant;
}

const PAS_MS = 30 * 60_000;
export const PAS_PAR_JOUR = JOUR_MS / PAS_MS;

/**
 * Puissance moyenne de chaque prise par demi-heure depuis minuit.
 * @param {Array<[number, number, Object?]>} releves `[instant, total, {prise: watts}]`
 * @param {number} resteW @param {number} now
 * @returns {Array<Object|null>} `null` : Orion n'a rien relevé.
 */
export function courbeDuJour(releves, resteW, now) {
  const debut = minuit(now);
  const cases = Array.from({ length: Math.min(PAS_PAR_JOUR, Math.floor((now - debut) / PAS_MS) + 1) }, () => ({}));
  releves.forEach(([t, , prises]) => {
    const c = cases[Math.floor((t - debut) / PAS_MS)];
    if (t < debut || !c || !prises) return;
    PRISES.forEach(({ id, prise }) => {
      if (prises[prise] == null) return;
      c[id] ??= [0, 0];
      c[id][0] += prises[prise];
      c[id][1] += 1;
    });
  });
  return cases.map((c) => {
    if (!Object.keys(c).length) return null;
    const rang = { reste: resteW };
    PRISES.forEach(({ id }) => {
      rang[id] = c[id] ? c[id][0] / c[id][1] : null;
    });
    return rang;
  });
}

/** Tronçons continus de la courbe : [[début, fin], …]. @param {Array} courbe */
export function troncons(courbe) {
  const liste = [];
  courbe.forEach((c, i) => {
    if (!c) return;
    if (i && courbe[i - 1]) liste.at(-1)[1] = i;
    else liste.push([i, i]);
  });
  return liste;
}
