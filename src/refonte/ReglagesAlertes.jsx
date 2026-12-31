import { useEffect, useState } from 'react';
import useLayoutStore from '../store/useLayoutStore';
import {
  changerReglagesAlertes,
  lireReglagesAlertes,
  testerAlertes,
} from '../services/alertesApi';
import { Interrupteur } from './elements';

const ALERTES = [
  { id: 'air', nom: 'Air de la maison', detail: 'CO₂ dès 1 000 ppm, humidité au-dessus de 65 %, moins de 17° ou plus de 28°' },
  { id: 'panne', nom: 'Appareil injoignable', detail: 'Après 10 minutes sans réponse' },
  { id: 'pile', nom: 'Pile des thermomètres', detail: 'À 20 % ou moins' },
  { id: 'clim', nom: 'Chauffage', detail: 'Démarrage, coupure ou échec du programme' },
  { id: 'conso', nom: 'Surconsommation' },
];
const HEURES = [
  { id: 'nuitDebut', nom: 'Début du calme' },
  { id: 'nuitFin', nom: 'Fin du calme' },
];
const WATTS = new Intl.NumberFormat('fr-FR');

function Ligne({ nom, detail, on, disabled, onClick }) {
  return (
    <li>
      <span className="r-texte">
        <strong>{nom}</strong>
        <small>{detail}</small>
      </span>
      <Interrupteur nom={nom} on={on} disabled={disabled} onClick={onClick} />
    </li>
  );
}

/** Alertes envoyées par le serveur, communes à tous les appareils. @param {{titre: string}} props */
export default function ReglagesAlertes({ titre }) {
  const setPastille = useLayoutStore((s) => s.setAirAlertsEnabled);
  const [lu, setLu] = useState(null);
  const [message, setMessage] = useState('Lecture des réglages…');
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    let parti = false;
    lireReglagesAlertes()
      .then((r) => {
        if (parti) return;
        setLu(r);
        setMessage('');
      })
      .catch(() => !parti && setMessage('Le serveur Orion ne répond pas : réglages indisponibles.'));
    return () => {
      parti = true;
    };
  }, []);

  const changer = async (id, valeur) => {
    const avant = lu.reglages[id];
    const avec = (v) => (r) => ({ ...r, reglages: { ...r.reglages, [id]: v } });
    setLu(avec(valeur));
    setMessage('');
    try {
      await changerReglagesAlertes({ [id]: valeur });
      // La pastille d'alerte de cet appareil suit le même choix.
      if (id === 'air') setPastille(valeur);
    } catch {
      setLu(avec(avant));
      setMessage('Réglage non enregistré : le serveur ne répond pas.');
    }
  };

  const tester = async () => {
    setEnvoi(true);
    setMessage('');
    const ok = await testerAlertes().then((r) => r.ok, () => false);
    const reussi = lu.canaux.length ? 'Notification de test envoyée.' : 'Test affiché sur les écrans.';
    setMessage(ok ? reussi : 'La notification de test n’est pas partie.');
    setEnvoi(false);
  };

  return (
    <section>
      <h2 className="r-titre">{titre}</h2>
      <ul className="r-liste">
        {ALERTES.map((a) => (
          <Ligne
            key={a.id}
            nom={a.nom}
            detail={a.detail ?? `À partir de ${WATTS.format(lu?.seuilConso ?? 2500)} W`}
            on={Boolean(lu?.reglages[a.id])}
            disabled={!lu}
            onClick={() => changer(a.id, !lu.reglages[a.id])}
          />
        ))}
      </ul>
      <h2 className="r-titre r-quand">Quand</h2>
      <ul className="r-liste">
        <Ligne
          nom="Calme la nuit"
          detail="Seulement les urgences"
          on={Boolean(lu?.reglages.nuit)}
          disabled={!lu}
          onClick={() => changer('nuit', !lu.reglages.nuit)}
        />
      </ul>
      {lu?.reglages.nuit &&
        HEURES.map(({ id, nom }) => (
          <label key={id} className="r-ligne r-courte">
            <strong>{nom}</strong>
            <input
              type="time"
              required
              value={lu.reglages[id]}
              onChange={(e) => e.target.value && changer(id, e.target.value)}
            />
          </label>
        ))}
      {lu?.reglages.nuit && lu.reglages.nuitDebut === lu.reglages.nuitFin && (
        <p className="r-note">Les deux heures sont identiques : le calme ne s’applique pas.</p>
      )}
      {lu?.reglages.air && (
        <p className="r-note">Un CO₂ critique prévient toujours, à toute heure.</p>
      )}
      {lu && !lu.canaux.length && (
        <p className="r-note">
          Les alertes s’affichent dans Orion. Pour les recevoir téléphone verrouillé, reliez ntfy au
          serveur.
        </p>
      )}
      <p className="r-note" role="status">
        {message}
      </p>
      {lu && (
        <button type="button" className="r-bouton" disabled={envoi} onClick={tester}>
          {envoi ? 'Envoi…' : 'Envoyer un test'}
        </button>
      )}
    </section>
  );
}
