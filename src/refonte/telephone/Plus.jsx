import { useEffect, useMemo, useState } from 'react';
import useActivityStore from '../../store/useActivityStore';
import useLayoutStore from '../../store/useLayoutStore';
import useOrionStore from '../../store/useOrionStore';
import useScheduleStore from '../../store/useScheduleStore';
import useClimateProgramStore from '../../store/useClimateProgramStore';
import useAirData from '../../hooks/useAirData';
import { deviceProfile } from '../../data/deviceProfiles';
import { fetchVinoraSummary } from '../../services/vinoraApi';
import { AIR_ALERT_THRESHOLDS, triggeredAirAlerts } from '../../utils/airAdvice';
import { vinoraErrorLabel } from '../../utils/vinoraError';
import { Icone, Interrupteur } from '../elements';
import { euros, kwhTexte, minuit, nombre, watts } from '../format';
import { degres } from '../maison/clim';
import { Reglages } from '../PageReglages';
import { TRACES } from '../traces';
import useRefonteStore from '../useRefonteStore';
import Enceintes from './Enceintes';
import Programmations from './Programmations';
import { lireServices, toutVerifier } from './services';

const aLHeure = (t) =>
  new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

function Ligne({ nom, detail, onClick }) {
  return (
    <li>
      <button type="button" className="r-vers r-haute" onClick={onClick}>
        <span>
          <strong>{nom}</strong>
          <small>{detail}</small>
        </span>
        <Icone trace={TRACES.droite} taille={20} epaisseur={2.4} />
      </button>
    </li>
  );
}

function Info({ nom, children }) {
  return (
    <li>
      <strong>{nom}</strong>
      <span>{children}</span>
    </li>
  );
}

function Cave() {
  const cave = useOrionStore((s) => s.devices['cave-a-vin']);
  const { fixedKwhPerDay } = deviceProfile(cave);
  const [vinora, setVinora] = useState(null);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    let parti = false;
    fetchVinoraSummary()
      .then((v) => !parti && setVinora(v))
      .catch((err) => !parti && setErreur(vinoraErrorLabel(err.message)));
    return () => {
      parti = true;
    };
  }, []);

  return (
    <>
      <p className="r-grand-chiffre">
        <strong>{degres(cave.tempC)}</strong> réglés sur la cave
      </p>
      <ul className="r-liste r-infos">
        <Info nom="Bouteilles">
          {vinora
            ? `${nombre(vinora.bottlesCount)}${vinora.stale ? ', dernière valeur connue' : ''}`
            : (erreur ?? 'Lecture…')}
        </Info>
        {vinora?.referenceCount != null && (
          <Info nom="Vins différents">{nombre(vinora.referenceCount)}</Info>
        )}
        <Info nom="Consommation">≈ {watts(cave.watts)} en continu</Info>
        <Info nom="Par jour">≈ {kwhTexte(fixedKwhPerDay)}</Info>
        <Info nom="Par an">≈ {euros(fixedKwhPerDay * 365)}</Info>
      </ul>
      <p>
        Orion ne mesure ni ne pilote la cave. Pour changer la température, utilisez ses propres
        boutons.
      </p>
    </>
  );
}

function Alertes() {
  const journal = useActivityStore((s) => s.entries);
  const actives = useLayoutStore((s) => s.airAlertsEnabled);
  const setActives = useLayoutStore((s) => s.setAirAlertsEnabled);
  const air = useAirData();
  const enCours = triggeredAirAlerts(air.data);
  const debut = minuit(new Date());
  const jour = journal.filter((e) => e.at >= debut);

  return (
    <>
      <section>
        <h2 className="r-titre">En ce moment</h2>
        <ul className="r-liste r-infos">
          {enCours.length ? (
            enCours.map((a) => (
              <Info key={a.id} nom={a.label}>
                {a.detail}
              </Info>
            ))
          ) : (
            <li>
              <span>Aucune alerte sur l’air de la maison.</span>
            </li>
          )}
        </ul>
      </section>
      <section>
        <h2 className="r-titre">Me prévenir pour</h2>
        <ul className="r-liste">
          <li>
            <span className="r-texte">
              <strong>Air de la maison</strong>
              <small>
                CO₂ au-dessus de {nombre(AIR_ALERT_THRESHOLDS.co2)} ppm, humidité au-dessus de{' '}
                {AIR_ALERT_THRESHOLDS.humidity} %, moins de {AIR_ALERT_THRESHOLDS.indoorMin}°
              </small>
            </span>
            <Interrupteur
              nom="Air de la maison"
              on={actives}
              onClick={() => setActives(!actives)}
            />
          </li>
        </ul>
      </section>
      <section>
        <h2 className="r-titre">Commandes d’aujourd’hui</h2>
        {jour.length ? (
          <ul className="r-journal">
            {jour.map((e) => (
              <li key={e.id}>
                <time>{aLHeure(e.at)}</time>
                {e.label}
              </li>
            ))}
          </ul>
        ) : (
          <p>Rien n’a été commandé depuis ce téléphone.</p>
        )}
      </section>
    </>
  );
}

function Services() {
  const state = useOrionStore();
  const [cours, setCours] = useState(false);
  const verifier = async () => {
    setCours(true);
    await toutVerifier();
    setCours(false);
  };
  return (
    <>
      <ul className="r-liste r-infos">
        {lireServices(state).map((s) => (
          <li key={s.id} data-muet={!s.ok}>
            <strong>{s.nom}</strong>
            <span>
              {s.ok ? (s.etat ?? 'En ligne') : `Ne répond pas${s.vu ? `, vu à ${aLHeure(s.vu)}` : ''}`}
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="r-bouton r-grand" disabled={cours} onClick={verifier}>
        {cours ? 'Vérification…' : 'Tout vérifier'}
      </button>
    </>
  );
}

const ECRANS = {
  programmes: 'Programmations',
  enceintes: 'Enceintes',
  cave: 'Cave à vin',
  alertes: 'Alertes',
  services: 'Services',
  reglages: 'Réglages',
};

function Sommaire({ ouvrir }) {
  const state = useOrionStore();
  const schedules = useScheduleStore((s) => s.schedules);
  const chauffage = useClimateProgramStore((s) => s.program?.enabled);
  const air = useAirData();
  const alertesActives = useLayoutStore((s) => s.airAlertsEnabled);
  const alertes = triggeredAirAlerts(air.data);
  const muets = useMemo(() => lireServices(state).filter((s) => !s.ok), [state]);
  const actives = schedules.filter((s) => s.enabled && !s.id.startsWith('s-comfort-')).length;
  const autres = `${actives || 'aucune'} autre${actives > 1 ? 's' : ''} active${actives > 1 ? 's' : ''}`;

  let air2 = 'L’air de la maison est bon';
  if (alertes.length) air2 = alertes.map((a) => a.label).join(', ');
  if (!alertesActives) air2 = 'Coupées';
  let services = 'Tout est en ligne';
  if (muets.length === 1) services = `${muets[0].nom} ne répond pas`;
  if (muets.length > 1) services = `${muets.length} services ne répondent pas`;

  return (
    <>
      <h1 className="r-titre">Plus</h1>
      <section>
        <h2 className="r-titre">La maison</h2>
        <ul className="r-liste">
          <Ligne
            nom="Programmations"
            detail={`${chauffage ? 'Chauffage suivi' : 'Chauffage non suivi'}, ${autres}`}
            onClick={() => ouvrir('programmes')}
          />
          <Ligne
            nom="Enceintes"
            detail="Volume, annonce, ne pas déranger"
            onClick={() => ouvrir('enceintes')}
          />
          <Ligne nom="Cave à vin" detail="Bouteilles et consommation" onClick={() => ouvrir('cave')} />
        </ul>
      </section>
      <section>
        <h2 className="r-titre">Orion</h2>
        <ul className="r-liste">
          <Ligne nom="Alertes" detail={air2} onClick={() => ouvrir('alertes')} />
          <Ligne nom="Services" detail={services} onClick={() => ouvrir('services')} />
          <Ligne
            nom="Réglages"
            detail="Interface, veille, confort, sauvegarde"
            onClick={() => ouvrir('reglages')}
          />
        </ul>
      </section>
    </>
  );
}

/** Onglet Plus du téléphone : sommaire et écrans secondaires. */
export default function Plus() {
  const detail = useRefonteStore((s) => s.detail);
  const { setDetail, ouvrirFeuille } = useRefonteStore.getState();
  const titre = ECRANS[detail];
  const fetchProgram = useClimateProgramStore((s) => s.fetchProgram);
  useEffect(() => {
    fetchProgram();
  }, [fetchProgram]);

  return (
    <main key={titre ?? 'plus'} className="r-tel-page">
      {!titre && <Sommaire ouvrir={setDetail} />}
      {titre && (
        <header className="r-tel-entete">
          <button
            type="button"
            className="r-bouton r-rond"
            aria-label="Revenir à Plus"
            onClick={() => setDetail(null)}
          >
            <Icone trace={TRACES.gauche} epaisseur={2.4} />
          </button>
          <h1 className="r-titre">{titre}</h1>
        </header>
      )}
      {detail === 'programmes' && (
        <Programmations onOuvrir={(id) => ouvrirFeuille('programmation', id)} />
      )}
      {detail === 'enceintes' && <Enceintes onAnnonce={() => ouvrirFeuille('annonce')} />}
      {detail === 'cave' && <Cave />}
      {detail === 'alertes' && <Alertes />}
      {detail === 'services' && <Services />}
      {detail === 'reglages' && <Reglages telephone />}
    </main>
  );
}
