import './notifications.css';
import { useEffect, useState } from 'react';
import { useIsPhone } from '../../hooks/useMediaQuery';
import { rappelerAlerte } from '../../services/alertesApi';
import useNotificationsStore, { cleBandeau } from '../../store/useNotificationsStore';
import { Icone } from '../elements';
import { TRACES } from '../traces';
import useRefonteStore from '../useRefonteStore';
import IconeAlerte from './IconeAlerte';
import { aAnnoncer, enCours, estUrgente, texteEnCours } from './alertes';
import { allerVoir } from './destination';

const DUREE_MS = 10_000;

/** Alerte à annoncer, réévaluée quand un rappel arrive à échéance. */
function useAnnonce() {
  const { journal, fermes, calme, test } = useNotificationsStore();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, [journal, test]);
  return aAnnoncer({ journal, fermes, calme, test }, now);
}

function Carte({ alerte, onVoir }) {
  const [erreur, setErreur] = useState('');
  const urgente = estUrgente(alerte);
  const { fermer, sync } = useNotificationsStore.getState();

  // L'urgence reste affichée ; le reste s'efface et se retrouve dans la liste.
  useEffect(() => {
    if (urgente) return undefined;
    const id = setTimeout(() => fermer([alerte]), DUREE_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- le message peut changer sans relancer le délai
  }, [urgente, fermer]);

  const reporter = async () => {
    try {
      await rappelerAlerte(alerte.id);
      fermer([alerte]);
      sync();
    } catch {
      setErreur('Rappel non enregistré : le serveur ne répond pas.');
    }
  };

  return (
    <div className="r-bandeau" data-gravite={alerte.severity} role={urgente ? 'alert' : 'status'}>
      <IconeAlerte alerte={alerte} />
      <p>
        <strong>{alerte.title}</strong>
        <span>{erreur || texteEnCours(alerte)}</span>
      </p>
      <button
        type="button"
        className="r-bandeau-fermer"
        aria-label="Fermer la notification"
        onClick={() => fermer([alerte])}
      >
        <Icone trace={TRACES.fermer} />
      </button>
      <div>
        <button type="button" className="r-bouton r-bandeau-voir" onClick={onVoir}>
          Voir
        </button>
        {urgente && (
          <button type="button" className="r-bouton" onClick={reporter}>
            Rappeler dans 30 min
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Bandeau de la dernière alerte. En veille, seules les urgences s'affichent.
 * @param {{urgences?: boolean, onVoir?: Function}} props
 */
export default function Bandeau({ urgences = false, onVoir }) {
  const alerte = useAnnonce();
  const telephone = useIsPhone();
  const listeOuverte = useRefonteStore((s) => s.notifs === 'liste');
  if (!alerte || (urgences ? !estUrgente(alerte) : listeOuverte)) return null;

  const voir = () => {
    const { journal, fermer } = useNotificationsStore.getState();
    // La liste montre tout ; une autre page ne montre que cette alerte.
    const seule = allerVoir(alerte, telephone);
    fermer(seule ? [alerte] : [alerte, ...enCours(journal)]);
    onVoir?.();
  };
  return <Carte key={cleBandeau(alerte)} alerte={alerte} onVoir={voir} />;
}
