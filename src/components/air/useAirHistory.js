import { useEffect, useState } from 'react';
import { fetchNetatmoHistory } from '../../services/netatmoHistoryApi';
import { simulatedHistory } from '../../services/netatmoSimulation';

const EMPTY = { status: 'idle', points: [], error: null, unit: null };

/**
 * Charge un historique Netatmo, ou son équivalent simulé quand la station
 * n'est pas configurée.
 * @param {'indoorTemp'|'outdoorTemp'|'indoorHumidity'|'co2'} metric
 * @param {'24h'|'7d'} range
 * @param {{simulated?: boolean, enabled?: boolean}} [options]
 * @returns {{status: 'idle'|'loading'|'ready'|'error', points: Array, error: string|null, unit: string|null}}
 */
export default function useAirHistory(metric, range, { simulated = false, enabled = true } = {}) {
  const [state, setState] = useState(EMPTY);

  useEffect(() => {
    let cancelled = false;

    if (simulated) {
      const payload = simulatedHistory(metric, range);
      setState({
        status: 'ready',
        points: payload.points,
        error: null,
        unit: payload.unit,
      });
      return () => {
        cancelled = true;
      };
    }

    if (!enabled) {
      setState(EMPTY);
      return () => {
        cancelled = true;
      };
    }

    setState({ status: 'loading', points: [], error: null, unit: null });
    fetchNetatmoHistory(metric, range)
      .then((payload) => {
        if (!cancelled) {
          setState({
            status: 'ready',
            points: payload.points,
            error: null,
            unit: payload.unit,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setState({
            status: 'error',
            points: [],
            error: err.message,
            unit: null,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [metric, range, simulated, enabled]);

  return state;
}
