import { useEffect, useState } from 'react';
import useLayoutStore from '../store/useLayoutStore';
import {
  changerReglagesAlertes,
  lireReglagesAlertes,
  testerAlertes,
} from '../services/alertesApi';
import { Interrupteur } from './elements';

const ALERTES = [
  { id: 'air', nom: 'Air de la maison', detail: 'CO₂ à partir de 1 000 ppm, ou plus de 28°' },
  { id: 'panne', nom: 'Appareil injoignable', detail: 'Après 10 minutes sans réponse' },
  { id: 'clim', nom: 'Chauffage', detail: 'Démarrage, coupure ou échec du programme' },
];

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

  const basculer = async (id) => {
    const on = !lu.reglages[id];
    const avec = (valeur) => (r) => ({ ...r, reglages: { ...r.reglages, [id]: valeur } });
    setLu(avec(on));
    setMessage('');
    try {
      await changerReglagesAlertes({ [id]: on });
      // La pastille d'alerte de cet appareil suit le même choix.
      if (id === 'air') setPastille(on);
    } catch {
      setLu(avec(!on));
      setMessage('Réglage non enregistré : le serveur ne répond pas.');
    }
  };

  const tester = async () => {
    setEnvoi(true);
    setMessage('');
    const ok = await testerAlertes().then((r) => r.ok, () => false);
    setMessage(ok ? 'Alerte de test envoyée.' : 'L’alerte de test n’est pas partie.');
    setEnvoi(false);
  };

  return (
    <section>
      <h2 className="r-titre">{titre}</h2>
      <ul className="r-liste">
        {ALERTES.map((a) => (
          <li key={a.id}>
            <span className="r-texte">
              <strong>{a.nom}</strong>
              <small>{a.detail}</small>
            </span>
            <Interrupteur
              nom={a.nom}
              on={Boolean(lu?.reglages[a.id])}
              disabled={!lu}
              onClick={() => basculer(a.id)}
            />
          </li>
        ))}
      </ul>
      {lu && !lu.canaux.length && (
        <p className="r-note">
          Rien n’est envoyé pour l’instant : aucun service de notification n’est relié à Orion.
        </p>
      )}
      <p className="r-note" role="status">
        {message}
      </p>
      {lu?.canaux.length > 0 && (
        <button type="button" className="r-bouton" disabled={envoi} onClick={tester}>
          {envoi ? 'Envoi…' : 'Envoyer un test'}
        </button>
      )}
    </section>
  );
}
