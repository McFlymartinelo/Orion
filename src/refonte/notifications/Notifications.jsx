import './notifications.css';
import { useEffect } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import useNotificationsStore from '../../store/useNotificationsStore';
import ReglagesAlertes from '../ReglagesAlertes';
import { Icone } from '../elements';
import { TRACES } from '../traces';
import useRefonteStore from '../useRefonteStore';
import IconeAlerte from './IconeAlerte';
import { enCours, heureDe, plusTot, texteEnCours, textePasse } from './alertes';

function Ligne({ alerte, texte }) {
  return (
    <li data-gravite={alerte.severity}>
      <IconeAlerte alerte={alerte} />
      <div>
        <p>
          <strong>{alerte.title}</strong>
          <time>{heureDe(alerte.debut)}</time>
        </p>
        <p>{texte}</p>
      </div>
    </li>
  );
}

function Listes() {
  const journal = useNotificationsStore((s) => s.journal);
  const maintenant = Date.now();
  const cours = enCours(journal);
  const passees = plusTot(journal, maintenant);
  const reporte = (a) => (a.rappelA > maintenant ? ` Rappel à ${heureDe(a.rappelA)}.` : '');
  return (
    <>
      {cours.length > 0 ? (
        <section>
          <h2 className="r-titre">En cours</h2>
          <ul className="r-alertes-cours">
            {cours.map((a) => (
              <Ligne key={a.id} alerte={a} texte={texteEnCours(a) + reporte(a)} />
            ))}
          </ul>
        </section>
      ) : (
        <p className="r-note">Tout va bien, rien en cours.</p>
      )}
      {passees.length > 0 && (
        <section>
          <h2 className="r-titre">Plus tôt aujourd’hui</h2>
          <ul className="r-alertes-passees">
            {passees.map((a) => (
              <Ligne key={a.id} alerte={a} texte={textePasse(a)} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Notifications de la tablette : panneau à droite. */
export function PanneauNotifications() {
  const fermer = useRefonteStore((s) => s.fermerNotifs);
  useEffect(() => {
    const surTouche = (e) => e.key === 'Escape' && fermer();
    document.addEventListener('keydown', surTouche);
    return () => document.removeEventListener('keydown', surTouche);
  }, [fermer]);

  return (
    <div className="r-notifs-voile" onClick={(e) => e.target === e.currentTarget && fermer()}>
      <section role="dialog" aria-modal="true" aria-labelledby="r-notifs" className="r-notifs">
        <header>
          <h1 id="r-notifs" className="r-titre">
            Notifications
          </h1>
          <button
            type="button"
            className="r-bouton r-rond"
            aria-label="Fermer"
            onClick={fermer}
            autoFocus
          >
            <Icone trace={TRACES.fermer} />
          </button>
        </header>
        <div className="r-notifs-corps">
          <Listes />
        </div>
      </section>
    </div>
  );
}

/** Notifications du téléphone : la liste, puis ses réglages. */
export function PageNotifications() {
  const ecran = useRefonteStore((s) => s.notifs);
  const { fermerNotifs, ouvrirNotifs } = useRefonteStore.getState();
  const reglages = ecran === 'reglages';
  return (
    <main key={ecran} className="r-tel-page">
      <header className="r-tel-entete">
        <button
          type="button"
          className="r-bouton r-rond"
          aria-label={reglages ? 'Revenir aux notifications' : 'Fermer les notifications'}
          onClick={() => (reglages ? ouvrirNotifs('liste') : fermerNotifs())}
        >
          <Icone trace={TRACES.gauche} epaisseur={2.4} />
        </button>
        <h1 className="r-titre">{reglages ? 'Réglages' : 'Notifications'}</h1>
        {!reglages && (
          <button
            type="button"
            className="r-bouton r-rond r-notifs-regler"
            aria-label="Régler les notifications"
            onClick={() => ouvrirNotifs('reglages')}
          >
            <SlidersHorizontal size={22} aria-hidden="true" />
          </button>
        )}
      </header>
      {reglages ? <ReglagesAlertes titre="Me prévenir pour" /> : <Listes />}
    </main>
  );
}
