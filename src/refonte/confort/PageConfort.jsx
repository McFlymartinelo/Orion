import { useEffect, useMemo, useState } from 'react';
import useClimateProgramStore from '../../store/useClimateProgramStore';
import useOrionStore from '../../store/useOrionStore';
import useWeatherStore from '../../store/useWeatherStore';
import { useIsPhone } from '../../hooks/useMediaQuery';
import useLayoutStore from '../../store/useLayoutStore';
import { useNow } from '../../components/energy/energyUtils';
import { co2Level, humidityLevel } from '../../utils/airQuality';
import { Segments } from '../elements';
import { cleJour, euros, kwhTexte, nombre } from '../format';
import ReglagesClim from '../maison/ReglagesClim';
import { ajusterConsigne, degres, etatClim, mesureDe } from '../maison/clim';
import useHistorique from '../energie/useHistorique';
import useRefonteStore from '../useRefonteStore';
import Courbes from './Courbes';
import Programme from './Programme';
import Rendement from './Rendement';
import { copActuel } from './departs';
import { paliers, prochaineEtape } from './etapes';
import useCourbes from './useCourbes';

/** Pièces mesurées ; chacune garde sa couleur partout. */
const PIECES = [
  { id: 'sejour', nom: 'Séjour', couleur: '#c98500' },
  { id: 'chambre2', nom: 'Bureau', couleur: '#3987e5' },
  { id: 'chambre1', nom: 'Chambre', couleur: '#d55181' },
];
const AIR = {
  good: { titre: 'l’air est bon', note: 'Au séjour, bon' },
  fair: { titre: 'l’air est correct', note: 'Au séjour, correct' },
  poor: { titre: 'il faut aérer', note: 'Au séjour, à aérer' },
  bad: { titre: 'ouvrez une fenêtre', note: 'Au séjour, mauvais' },
};
const HUMIDITE = { dry: 'Au séjour, trop sec', comfort: 'Au séjour, confortable', humid: 'Au séjour, trop humide' };
const TRACE = {
  temp: { nom: 'Température', unite: '°', decimales: 1, ecartMin: 3 },
  co2: { nom: 'CO₂', unite: ' ppm', decimales: 0, ecartMin: 300 },
  hum: { nom: 'Humidité', unite: ' %', decimales: 0, ecartMin: 15 },
  cop: { nom: 'Rendement' },
};
const PERIODES = [
  { valeur: '24h', nom: 'Aujourd’hui' },
  { valeur: '7d', nom: '7 jours' },
];
const auDixieme = (v) => degres(Math.round(v * 10) / 10);

/** Page Confort : température, air, clim et programme. */
export default function PageConfort() {
  const [mesure, setMesure] = useState('temp');
  const [periode, setPeriode] = useState('24h');
  const telephone = useIsPhone();
  const setPage = useLayoutStore((s) => s.setPage);
  const maintenant = useNow(60_000);
  const state = useOrionStore();
  const meteo = useWeatherStore((s) => s.data?.current?.temp);
  const syncWeather = useWeatherStore((s) => s.syncWeather);
  const programme = useClimateProgramStore((s) => s.program);
  const fetchProgram = useClimateProgramStore((s) => s.fetchProgram);
  const reglage = useRefonteStore((s) => s.detail === 'programme');
  const setDetail = useRefonteStore((s) => s.setDetail);
  const { pret, pieces } = useCourbes(mesure === 'cop' ? 'temp' : mesure, periode);
  const historique = useHistorique();

  useEffect(() => {
    syncWeather();
    fetchProgram();
  }, [syncWeather, fetchProgram]);

  const { netatmo, devices } = state;
  const sejour = mesureDe(state, 'sejour');
  const co2 = netatmo.connected ? netatmo.co2 : null;
  const air = AIR[co2Level(co2)?.id];
  const hum = sejour?.humidity ?? null;
  const dehors = netatmo.connected ? (netatmo.outdoorTemp ?? meteo) : meteo;
  const c = etatClim(devices['clim-mobile'], sejour?.temperature);
  const jour = new Date(maintenant);
  const cop = copActuel(programme, dehors);
  const kwhClim = historique.jours.clim?.[cleJour(jour)] ?? null;

  let titre = sejour ? `${auDixieme(sejour.temperature)} au séjour` : 'Pas de mesure au séjour';
  if (sejour && air) titre += `, ${air.titre}`;
  const phrases = [];
  if (!c.joignable) phrases.push(c.etat === 'Connexion…' ? 'Connexion à la clim…' : 'La clim ne répond pas.');
  else phrases.push(c.on ? `La clim est en marche : ${c.etat.toLowerCase()}.` : 'La clim est éteinte.');
  phrases.push(prochaineEtape(programme, jour));
  if (kwhClim != null) {
    // Un nombre et son unité restent sur la même ligne.
    phrases.push(
      `Aujourd’hui : ${kwhTexte(kwhClim)}, soit ${euros(kwhClim)}.`.replace(/(\d) /g, '$1\u00A0')
    );
  }

  const tuiles = [
    { id: 'temp', valeur: sejour ? auDixieme(sejour.temperature) : '–', note: 'Au séjour' },
    { id: 'co2', valeur: co2 != null ? `${nombre(co2)} ppm` : '–', note: air?.note ?? 'Pas de mesure' },
    {
      id: 'hum',
      valeur: hum != null ? `${nombre(hum)} %` : '–',
      note: HUMIDITE[humidityLevel(hum)?.id] ?? 'Pas de mesure',
    },
    {
      id: 'cop',
      valeur: cop ? `COP ${nombre(cop, 1)}` : '–',
      note: cop ? `Avec ${degres(Math.round(dehors))} dehors` : 'Pas de mesure dehors',
    },
  ];
  // Le téléphone range le programme avec les autres programmations, dans Plus.
  const versProgramme = () => {
    if (telephone) setPage('settings');
    setDetail(telephone ? 'programmes' : reglage ? null : 'programme');
  };
  const lignes = useMemo(
    () => (mesure === 'temp' && periode === '24h' ? paliers(programme, new Date(maintenant)) : []),
    [mesure, periode, programme, maintenant]
  );

  return (
    <main className="r-confort">
      <div>
        <h1 className="r-titre">{titre}</h1>
        <p className="r-sous">{phrases.filter(Boolean).join(' ')}</p>
      </div>
      <div className="r-consigne" data-eteinte={!c.on}>
        <button
          type="button"
          className="r-bouton r-rond"
          disabled={!c.reglable}
          aria-label="Baisser la consigne"
          onClick={() => ajusterConsigne(-0.5)}
        >
          −
        </button>
        <div role="status">
          <strong>{c.reglable ? degres(c.consigne) : '–'}</strong>
          <span>{c.on || !c.joignable ? 'Consigne' : 'Clim éteinte'}</span>
        </div>
        <button
          type="button"
          className="r-bouton r-rond"
          disabled={!c.reglable}
          aria-label="Monter la consigne"
          onClick={() => ajusterConsigne(0.5)}
        >
          +
        </button>
      </div>

      {telephone && (
        <div className="r-reglages-clim">
          <ReglagesClim />
        </div>
      )}

      {reglage ? (
        <Programme />
      ) : (
        <section aria-label="Mesures" className="r-mesurees">
          <div className="r-tuiles">
            {tuiles.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={mesure === t.id}
                onClick={() => setMesure(t.id)}
              >
                <span>{TRACE[t.id].nom}</span>
                <strong>{t.valeur}</strong>
                <small>{t.note}</small>
              </button>
            ))}
          </div>
          {mesure === 'cop' ? (
            <Rendement dedans={sejour?.temperature ?? null} maintenant={maintenant} />
          ) : (
            <>
              <div className="r-courbes-tete">
                {lignes.length > 0 ? (
                  <span className="r-legende-programme">Programme du chauffage</span>
                ) : (
                  <span />
                )}
                <Segments nom="Période" choix={PERIODES} valeur={periode} onChoix={setPeriode} />
              </div>
              {pret ? (
                <Courbes
                  key={`${mesure}${periode}`}
                  {...TRACE[mesure]}
                  series={PIECES.filter((p) => pieces[p.id]).map((p) => ({ ...p, points: pieces[p.id] }))}
                  paliers={lignes}
                  semaine={periode === '7d'}
                  maintenant={maintenant}
                />
              ) : (
                <p className="r-courbes-vide">Lecture des relevés…</p>
              )}
            </>
          )}
        </section>
      )}

      <aside>
        <h2 className="r-titre">Pièce par pièce</h2>
        <ul>
          {PIECES.map((p) => {
            const m = mesureDe(state, p.id);
            return (
              <li key={p.id}>
                <i style={{ background: p.couleur }} />
                {p.nom}
                <strong>{m ? auDixieme(m.temperature) : '–'}</strong>
              </li>
            );
          })}
          <li>
            Dehors
            <strong>{dehors != null ? auDixieme(dehors) : '–'}</strong>
          </li>
        </ul>
        <button
          type="button"
          className="r-bouton"
          onClick={versProgramme}
        >
          {reglage ? 'Revenir aux mesures' : 'Modifier le programme'}
        </button>
      </aside>
    </main>
  );
}
