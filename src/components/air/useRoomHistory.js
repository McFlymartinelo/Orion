import { useEffect, useState } from 'react';
import { simulatedHistory } from '../../services/netatmoSimulation';

const ENDPOINT = '/api/zigbee/sensors/history';
const TIMEOUT_MS = 8000;
const EMPTY = { status: 'idle', rooms: {}, error: null };

/** Décalages des pièces simulées par rapport à la sonde du séjour. */
const SIMULATED_OFFSETS = {
  temperature: { chambre1: -2.1, chambre2: -1.2 },
  humidity: { chambre1: 6, chambre2: 3 },
};

function normalizeRooms(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const rooms = {};
  for (const [room, points] of Object.entries(raw)) {
    if (!Array.isArray(points)) continue;
    rooms[room] = points
      .map((point) => ({ at: point?.at, value: Number(point?.value) }))
      .filter((point) => typeof point.at === 'string' && Number.isFinite(point.value));
  }
  return rooms;
}

/**
 * Historique simulé des chambres (mode démonstration sans Netatmo) : la
 * courbe du séjour décalée et légèrement déphasée.
 * @param {'temperature'|'humidity'} metric
 * @param {'24h'|'7d'} range
 * @returns {Record<string, Array<{at: string, value: number}>>}
 */
export function simulatedRoomHistory(metric, range) {
  const source = simulatedHistory(metric === 'humidity' ? 'indoorHumidity' : 'indoorTemp', range);
  return Object.fromEntries(
    Object.entries(SIMULATED_OFFSETS[metric] ?? {}).map(([room, offset], index) => [
      room,
      source.points.map((point, i) => ({
        at: point.at,
        value: Math.round((point.value + offset + Math.sin(i / 5 + index) * 0.3) * 10) / 10,
      })),
    ])
  );
}

/**
 * Charge l'historique par pièce des thermomètres Zigbee (relevé serveur).
 * @param {'temperature'|'humidity'|null} metric `null` : rien à charger (CO₂).
 * @param {'24h'|'7d'} range
 * @param {{simulated?: boolean}} [options]
 * @returns {{status: 'idle'|'loading'|'ready'|'error', rooms: Record<string, Array<{at: string, value: number}>>, error: string|null}}
 */
export default function useRoomHistory(metric, range, { simulated = false } = {}) {
  const [state, setState] = useState(EMPTY);

  useEffect(() => {
    if (!metric) {
      setState(EMPTY);
      return undefined;
    }
    if (simulated) {
      setState({ status: 'ready', rooms: simulatedRoomHistory(metric, range), error: null });
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    setState((previous) => ({ ...previous, status: 'loading', error: null }));
    fetch(`${ENDPOINT}?metric=${metric}&range=${range}`, { signal: controller.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body?.error || `Historique des pièces HTTP ${res.status}`);
        if (!cancelled) setState({ status: 'ready', rooms: normalizeRooms(body?.rooms), error: null });
      })
      .catch((err) => {
        if (!cancelled) {
          setState({
            status: 'error',
            rooms: {},
            error: err.name === 'AbortError' ? 'Historique des pièces : délai dépassé' : err.message,
          });
        }
      })
      .finally(() => clearTimeout(timeout));

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [metric, range, simulated]);

  return state;
}
