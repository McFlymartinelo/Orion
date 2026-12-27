import { useEffect, useMemo, useState } from 'react';
import useActivityStore from '../../store/useActivityStore';
import useOrionStore from '../../store/useOrionStore';
import useScheduleStore from '../../store/useScheduleStore';
import useClimateProgramStore from '../../store/useClimateProgramStore';
import useNotificationsStore from '../../store/useNotificationsStore';
import { Icone } from '../elements';
import { minuit } from '../format';
import InfosCave from '../maison/InfosCave';
import { degres } from '../maison/clim';
import { enCours } from '../notifications/alertes';
import { ReglagesTelephone } from '../PageReglages';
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

function Cave() {
  const cave = useOrionStore((s) => s.devices['cave-a-vin']);

  return (
    <>
      <p className="r-grand-chiffre">
        <strong>{degres(cave.tempC)}</strong> réglés sur la cave
      </p>
      <InfosCave cave={cave} />
      <p>
        Orion ne mesure ni ne pilote la cave. Pour changer la température, utilisez ses propres
        boutons.
      </p>
    </>
  );
}

function Commandes() {
  const journal = useActivityStore((s) => s.entries);
  const debut = minuit(new Date());
  const jour = journal.filter((e) => e.at >= debut);

  if (!jour.length) return <p>Rien n’a été commandé depuis ce téléphone.</p>;
  return (
    <ul className="r-journal">
      {jour.map((e) => (
        <li key={e.id}>
          <time>{aLHeure(e.at)}</time>
          {e.label}
        </li>
      ))}
    </ul>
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
  commandes: 'Commandes d’aujourd’hui',
  services: 'Services',
  reglages: 'Réglages',
};

function Sommaire({ ouvrir }) {
  const state = useOrionStore();
  const schedules = useScheduleStore((s) => s.schedules);
  const chauffage = useClimateProgramStore((s) => s.program?.enabled);
  const journal = useNotificationsStore((s) => s.journal);
  const ouvrirNotifs = useRefonteStore((s) => s.ouvrirNotifs);
  const muets = useMemo(() => lireServices(state).filter((s) => !s.ok), [state]);
  const actives = schedules.filter((s) => s.enabled && !s.id.startsWith('s-comfort-')).length;
  const autres = `${actives || 'aucune'} autre${actives > 1 ? 's' : ''} active${actives > 1 ? 's' : ''}`;

  const notifications =
    enCours(journal)
      .map((a) => a.title)
      .join(', ') || 'Rien en cours';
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
          <Ligne nom="Notifications" detail={notifications} onClick={() => ouvrirNotifs('liste')} />
          <Ligne
            nom="Commandes d’aujourd’hui"
            detail="Ce qui a été fait depuis ce téléphone"
            onClick={() => ouvrir('commandes')}
          />
          <Ligne nom="Services" detail={services} onClick={() => ouvrir('services')} />
          <Ligne
            nom="Réglages"
            detail="Veille, heures, sauvegarde"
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
      {detail === 'commandes' && <Commandes />}
      {detail === 'services' && <Services />}
      {detail === 'reglages' && <ReglagesTelephone />}
    </main>
  );
}
