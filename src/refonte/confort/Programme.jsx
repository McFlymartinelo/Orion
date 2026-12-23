import { useEffect, useState } from 'react';
import useClimateProgramStore from '../../store/useClimateProgramStore';
import { Interrupteur } from '../elements';
import { heure } from '../format';
import { degres } from '../maison/clim';
import {
  JOURS,
  activerProgramme,
  ajusterEtape,
  basculerJour,
  creerProgramme,
  etapes,
  nomEtape,
} from './etapes';

/** Programme de chauffage tenu par le serveur : jours et consignes. */
export default function Programme() {
  const { program, status, error, fetchProgram } = useClimateProgramStore();
  const [refus, setRefus] = useState(false);

  useEffect(() => {
    fetchProgram();
  }, [fetchProgram]);

  const liste = etapes(program);
  if (!program) {
    return (
      <section className="r-programme" aria-label="Programme de chauffage">
        <h2 className="r-titre">Programme de chauffage</h2>
        <p>{status === 'error' ? 'Le serveur Orion ne répond pas.' : 'Lecture du programme…'}</p>
        {status === 'error' && (
          <button type="button" className="r-bouton" onClick={() => fetchProgram({ force: true })}>
            Réessayer
          </button>
        )}
      </section>
    );
  }
  if (!liste.length) {
    return (
      <section className="r-programme" aria-label="Programme de chauffage">
        <h2 className="r-titre">Programme de chauffage</h2>
        <p>
          {refus
            ? 'Il manque les températures, ou il fait trop doux pour chauffer ou rafraîchir.'
            : 'Aucun programme. Orion peut en créer un avec vos heures de présence et la météo.'}
        </p>
        <button
          type="button"
          className="r-bouton r-principal"
          onClick={() => setRefus(!creerProgramme())}
        >
          Créer et activer le programme
        </button>
      </section>
    );
  }

  return (
    <section className="r-programme" aria-label="Programme de chauffage">
      <header>
        <h2 className="r-titre">Programme de chauffage</h2>
        <Interrupteur
          nom="Programme de chauffage"
          on={program.enabled}
          onClick={() => activerProgramme(!program.enabled)}
        />
        <div role="group" aria-label="Jours du programme" className="r-jours">
          {JOURS.map((j) => (
            <button
              key={j.id}
              type="button"
              aria-label={j.nom}
              aria-pressed={program.days.includes(j.id)}
              onClick={() => basculerJour(j.id)}
            >
              {j.lettre}
            </button>
          ))}
        </div>
      </header>
      <ul data-coupe={!program.enabled}>
        {liste.map((e) => (
          <li key={e.id}>
            <time>{e.at === '00:00' ? 'Minuit' : heure(e.at)}</time>
            <span>{nomEtape(e)}</span>
            {e.on && e.targetTemp != null ? (
              <>
                <button
                  type="button"
                  className="r-bouton r-rond"
                  aria-label={`Baisser : ${nomEtape(e)}`}
                  onClick={() => ajusterEtape(e.id, -0.5)}
                >
                  −
                </button>
                <strong>{degres(e.targetTemp)}</strong>
                <button
                  type="button"
                  className="r-bouton r-rond"
                  aria-label={`Monter : ${nomEtape(e)}`}
                  onClick={() => ajusterEtape(e.id, 0.5)}
                >
                  +
                </button>
              </>
            ) : (
              <strong>{e.on ? 'Allumée' : 'Coupée'}</strong>
            )}
          </li>
        ))}
      </ul>
      <p role="status">
        {error
          ? `Modification non enregistrée : ${error}`
          : program.enabled
            ? 'Le serveur suit ce programme, même tablette éteinte.'
            : 'Programme coupé : la clim ne bouge que si vous la commandez.'}
      </p>
    </section>
  );
}
