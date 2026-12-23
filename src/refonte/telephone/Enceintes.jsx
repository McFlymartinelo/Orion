import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useOrionStore from '../../store/useOrionStore';
import { setAlexaState } from '../../services/alexaApi';
import { CHAUD } from '../maison/lampes';
import Feuille from './Feuille';

const enceintesDe = (s) => Object.values(s.devices).filter((d) => d.alexaId);
const joignable = (d) => !d.offline && !d.pending;
const nomDe = (d) => d.name.replace(/^Alexa /, '');

/** Volume et silence de chaque enceinte Alexa. @param {{onAnnonce: Function}} props */
export default function Enceintes({ onAnnonce }) {
  const enceintes = useOrionStore(useShallow(enceintesDe));
  const { updateDevice, toggleDevice } = useOrionStore.getState();
  const pretes = enceintes.filter(joignable);

  return (
    <>
      <button
        type="button"
        className="r-bouton r-principal r-grand"
        disabled={!pretes.length}
        onClick={onAnnonce}
      >
        Faire une annonce
      </button>
      {!pretes.length && <p>Aucune enceinte ne répond pour le moment.</p>}
      <ul className="r-enceintes">
        {enceintes.map((d) => {
          const nom = nomDe(d);
          const ok = joignable(d);
          let etat = d.on ? `Volume ${d.volume ?? 0} %` : 'Ne pas déranger';
          if (!ok) etat = d.pending ? 'Connexion…' : 'Injoignable';
          return (
            <li key={d.id}>
              <div>
                <span>
                  <strong>{nom}</strong>
                  <small>{etat}</small>
                </span>
                <button
                  type="button"
                  className="r-bouton"
                  disabled={!ok}
                  aria-pressed={ok && !d.on}
                  aria-label={`Ne pas déranger : ${nom}`}
                  onClick={() => toggleDevice(d.id)}
                >
                  Ne pas déranger
                </button>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={d.volume ?? 0}
                disabled={!ok}
                aria-label={`Volume : ${nom}`}
                style={{ '--v': `${d.volume ?? 0}%`, '--c': CHAUD }}
                onChange={(e) => updateDevice(d.id, { volume: Number(e.target.value) })}
              />
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Message lu par les enceintes choisies. @param {{onFermer: Function}} props */
export function FeuilleAnnonce({ onFermer }) {
  const enceintes = useOrionStore(useShallow(enceintesDe)).filter((d) => joignable(d) && d.on);
  const [exclues, setExclues] = useState([]);
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(null);
  const choisies = enceintes.filter((d) => !exclues.includes(d.id));

  const envoyer = async (e) => {
    e.preventDefault();
    const message = texte.trim();
    if (!message || !choisies.length || envoi === 'cours') return;
    setEnvoi('cours');
    const retours = await Promise.allSettled(
      choisies.map((d) => setAlexaState(d.id, { speak: message }))
    );
    const ratees = choisies.filter((_, i) => retours[i].status === 'rejected').map(nomDe);
    if (ratees.length) setEnvoi(`Pas passée sur : ${ratees.join(', ')}.`);
    else {
      setEnvoi('Annonce envoyée.');
      setTexte('');
    }
  };

  return (
    <Feuille nom="Annonce" onFermer={onFermer}>
      <form onSubmit={envoyer}>
        <h2 className="r-titre">Faire une annonce</h2>
        <label>
          Message
          <input
            value={texte}
            maxLength={200}
            placeholder="Le repas est prêt"
            onChange={(e) => {
              setTexte(e.target.value);
              setEnvoi(null);
            }}
          />
        </label>
        <div role="group" aria-label="Enceintes" className="r-choix">
          {enceintes.map((d) => (
            <button
              key={d.id}
              type="button"
              className="r-bouton"
              aria-pressed={!exclues.includes(d.id)}
              onClick={() =>
                setExclues(
                  exclues.includes(d.id)
                    ? exclues.filter((id) => id !== d.id)
                    : [...exclues, d.id]
                )
              }
            >
              {nomDe(d)}
            </button>
          ))}
        </div>
        <p>Les enceintes en « Ne pas déranger » sont laissées tranquilles.</p>
        <p role="status">{envoi === 'cours' ? 'Envoi…' : envoi}</p>
        <button
          type="submit"
          className="r-bouton r-principal r-grand"
          disabled={!texte.trim() || !choisies.length || envoi === 'cours'}
        >
          Envoyer l’annonce
        </button>
      </form>
    </Feuille>
  );
}
