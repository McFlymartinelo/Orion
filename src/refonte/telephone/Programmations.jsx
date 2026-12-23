import { useState } from 'react';
import useScheduleStore, { DEFAULT_SCHEDULES } from '../../store/useScheduleStore';
import Programme from '../confort/Programme';
import { JOURS, nomJours } from '../confort/etapes';
import { Icone, Interrupteur, Segments } from '../elements';
import { heure } from '../format';
import { TRACES } from '../traces';
import Feuille from './Feuille';

/** Actions que le serveur sait lancer seul. */
const ACTIONS = [
  { valeur: 'lights-off', nom: 'Éteindre' },
  { valeur: 'nuit', nom: 'Nuit' },
  { valeur: 'cinema', nom: 'Cinéma' },
];
const EFFETS = {
  'lights-off': 'Éteint toutes les lumières',
  nuit: 'Éteint les lumières, la TV et les verres',
  cinema: 'TV allumée, lumières rouges',
  depart: 'Coupe les lumières, la TV, les verres et la clim',
  'salon-sam': 'Allume le séjour',
};
const NOUVELLE = { label: '', at: '22:30', scene: 'lights-off', days: [0, 1, 2, 3, 4, 5, 6] };
const deBase = (id) => DEFAULT_SCHEDULES.some((s) => s.id === id);
/** Les étapes du chauffage se règlent dans le programme, juste au-dessus. */
const horsChauffage = (s) => !s.id.startsWith('s-comfort-');

function effetDe(s) {
  if (s.scene) return EFFETS[s.scene] ?? s.label;
  if (s.device) return s.on ? 'Allume un appareil' : 'Éteint un appareil';
  return 'Affiché sur l’écran de veille, sans action';
}

/** Ajout ou modification. @param {{initiale: Object, onFermer: Function}} props */
function FeuilleProgrammation({ initiale, onFermer }) {
  const { addSchedule, updateSchedule, removeSchedule } = useScheduleStore.getState();
  const [s, setS] = useState(initiale);
  const nouvelle = !initiale.id;
  const jours = s.days ?? NOUVELLE.days;
  const complet = Boolean(s.at) && jours.length > 0;

  const enregistrer = (e) => {
    e.preventDefault();
    if (!complet) return;
    const label = s.label.trim() || ACTIONS.find((a) => a.valeur === s.scene)?.nom || 'Programmation';
    if (nouvelle) addSchedule({ ...s, label, enabled: true });
    else updateSchedule(s.id, { at: s.at, days: jours, scene: s.scene, label });
    onFermer();
  };

  return (
    <Feuille nom={nouvelle ? 'Nouvelle programmation' : initiale.label} onFermer={onFermer}>
      <form onSubmit={enregistrer}>
        <h2 className="r-titre">{nouvelle ? 'Nouvelle programmation' : initiale.label}</h2>
        {!deBase(s.id) && (
          <>
            <label>
              Nom
              <input
                value={s.label}
                maxLength={40}
                placeholder="Extinction du soir"
                onChange={(e) => setS({ ...s, label: e.target.value })}
              />
            </label>
            {ACTIONS.some((a) => a.valeur === s.scene) && (
              <Segments
                nom="Action"
                choix={ACTIONS}
                valeur={s.scene}
                onChoix={(scene) => setS({ ...s, scene })}
              />
            )}
          </>
        )}
        <p>{effetDe(s)}</p>
        <label>
          Heure
          <input
            type="time"
            required
            value={s.at}
            onChange={(e) => setS({ ...s, at: e.target.value })}
          />
        </label>
        <div role="group" aria-label="Jours" className="r-jours">
          {JOURS.map((j) => (
            <button
              key={j.id}
              type="button"
              aria-label={j.nom}
              aria-pressed={jours.includes(j.id)}
              onClick={() =>
                setS({
                  ...s,
                  days: jours.includes(j.id) ? jours.filter((d) => d !== j.id) : [...jours, j.id],
                })
              }
            >
              {j.lettre}
            </button>
          ))}
        </div>
        <button type="submit" className="r-bouton r-principal r-grand" disabled={!complet}>
          {nouvelle ? 'Ajouter' : 'Enregistrer'}
        </button>
        {!nouvelle && !deBase(s.id) && (
          <button
            type="button"
            className="r-bouton r-grand"
            onClick={() => {
              removeSchedule(s.id);
              onFermer();
            }}
          >
            Supprimer
          </button>
        )}
      </form>
    </Feuille>
  );
}

/** Programmations hors chauffage. @param {{titre: string, onOuvrir: Function}} props */
export function AutresProgrammations({ titre, onOuvrir }) {
  const schedules = useScheduleStore((s) => s.schedules);
  const serveur = useScheduleStore((s) => s.serverManaged);
  const basculer = useScheduleStore((s) => s.toggleSchedule);
  const liste = schedules.filter(horsChauffage).sort((a, b) => a.at.localeCompare(b.at));

  return (
    <>
      <section>
        <h2 className="r-titre">{titre}</h2>
        <ul className="r-liste">
          {liste.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="r-vers r-haute"
                aria-label={`Modifier : ${s.label}`}
                onClick={() => onOuvrir(s.id)}
              >
                <span>
                  <strong>{s.label}</strong>
                  <small>
                    {heure(s.at)}, {nomJours(s.days)}
                  </small>
                  <small>{effetDe(s)}</small>
                </span>
                <Icone trace={TRACES.droite} taille={20} epaisseur={2.4} />
              </button>
              <Interrupteur nom={s.label} on={s.enabled} onClick={() => basculer(s.id)} />
            </li>
          ))}
        </ul>
        <p className="r-aide">
          {serveur
            ? 'Le serveur les lance, même Orion fermé.'
            : 'Serveur injoignable : elles ne marchent que si Orion reste ouvert.'}
        </p>
      </section>
      <button type="button" className="r-bouton r-grand" onClick={() => onOuvrir(null)}>
        Ajouter une programmation
      </button>
    </>
  );
}

/** Tout ce qui se déclenche à heure fixe. @param {{onOuvrir: Function}} props */
export default function Programmations({ onOuvrir }) {
  return (
    <>
      <Programme />
      <AutresProgrammations titre="Autres programmations" onOuvrir={onOuvrir} />
    </>
  );
}

/** Feuille ouverte depuis la liste ; `cle` nulle : ajout. */
export function FeuilleDeProgrammation({ cle, onFermer }) {
  const initiale = useScheduleStore((s) => s.schedules.find((x) => x.id === cle)) ?? NOUVELLE;
  return <FeuilleProgrammation initiale={initiale} onFermer={onFermer} />;
}
