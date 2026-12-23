import { useEffect } from 'react';
import useOrionStore from '../../store/useOrionStore';
import useLayoutStore from '../../store/useLayoutStore';
import useWeatherStore from '../../store/useWeatherStore';
import { useOfflineServices } from '../../store/selectors';
import { co2Level } from '../../utils/airQuality';

const AIR = {
  good: 'L’air du séjour est bon.',
  fair: 'L’air du séjour est correct.',
  poor: 'L’air du séjour est à renouveler.',
  bad: 'L’air du séjour est mauvais, ouvrez une fenêtre.',
};

/** Phrase sous le titre : ce qui ne répond pas d'abord, puis dehors et l'air. */
export default function useSousTitre() {
  const absent = useLayoutStore((s) => s.awayMode);
  const muets = useOfflineServices();
  const netatmo = useOrionStore((s) => s.netatmo);
  const meteo = useWeatherStore((s) => s.data?.current?.temp);
  const syncWeather = useWeatherStore((s) => s.syncWeather);
  useEffect(() => {
    syncWeather();
  }, [syncWeather]);

  if (absent) return 'Mode absent actif. Le PC reste alimenté.';
  if (muets.length > 3) return `${muets.length} services ne répondent pas.`;
  const phrases = [];
  if (muets.length) {
    const noms = muets.map((m) => m.label);
    const liste = noms.length > 1 ? `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}` : noms[0];
    phrases.push(`${liste} ne ${noms.length > 1 ? 'répondent' : 'répond'} pas.`);
  }
  const dehors = netatmo.connected ? netatmo.outdoorTemp : meteo;
  if (dehors != null) phrases.push(`${Math.round(dehors)}° dehors.`);
  const air = netatmo.connected ? co2Level(netatmo.co2) : null;
  if (air) phrases.push(AIR[air.id]);
  return phrases.join(' ');
}
