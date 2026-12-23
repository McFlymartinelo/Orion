import { useState } from 'react';
import usePolling from '../../hooks/usePolling';
import { fetchNetatmoHistory } from '../../services/netatmoHistoryApi';

const NETATMO = { temp: 'indoorTemp', co2: 'co2', hum: 'indoorHumidity' };
const ZIGBEE = { temp: 'temperature', hum: 'humidity' };
const RELECTURE_MS = 10 * 60_000;

const enPoints = (liste) =>
  (Array.isArray(liste) ? liste : [])
    .map((p) => [Date.parse(p?.at), p?.value == null ? NaN : Number(p.value)])
    .filter(([t, v]) => Number.isFinite(t) && Number.isFinite(v));

async function lirePieces(metric, range) {
  const res = await fetch(`/api/zigbee/sensors/history?metric=${metric}&range=${range}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { rooms } = await res.json();
  return Object.fromEntries(Object.entries(rooms ?? {}).map(([id, l]) => [id, enPoints(l)]));
}

/**
 * Relevés réels d'une mesure, par pièce : `{sejour: [[instant, valeur], …]}`,
 * relus toutes les 10 minutes. Une source en panne n'efface pas l'autre.
 * @param {'temp'|'co2'|'hum'} mesure
 * @param {'24h'|'7d'} periode
 * @returns {{pret: boolean, pieces: Object<string, Array<[number, number]>>}}
 */
export default function useCourbes(mesure, periode) {
  const cle = `${mesure}:${periode}`;
  const [lu, setLu] = useState({});

  const lire = async (m, p, k) => {
    const [station, pieces] = await Promise.allSettled([
      fetchNetatmoHistory(NETATMO[m], p),
      ZIGBEE[m] ? lirePieces(ZIGBEE[m], p) : {},
    ]);
    const suivant = { ...(pieces.value ?? {}) };
    const sejour = enPoints(station.value?.points);
    if (sejour.length) suivant.sejour = sejour;
    setLu((avant) => ({
      ...avant,
      // Rien de lu cette fois : on garde les courbes déjà affichées.
      [k]: Object.keys(suivant).length ? suivant : (avant[k] ?? {}),
    }));
  };

  // Les trois mesures sont lues d'avance : changer d'onglet est immédiat.
  usePolling(
    () => Promise.all(Object.keys(NETATMO).map((m) => lire(m, '24h', `${m}:24h`))),
    RELECTURE_MS
  );
  usePolling(
    () => Promise.all(Object.keys(NETATMO).map((m) => lire(m, '7d', `${m}:7d`))),
    RELECTURE_MS,
    { enabled: periode === '7d' }
  );

  return { pret: cle in lu, pieces: lu[cle] ?? {} };
}
