import './notifications.css';
import { Bell } from 'lucide-react';
import useNotificationsStore from '../../store/useNotificationsStore';
import useRefonteStore from '../useRefonteStore';
import { enCours } from './alertes';

/** Ouvre la liste ; le chiffre compte les problèmes en cours. */
export default function Cloche() {
  const nombre = useNotificationsStore((s) => enCours(s.journal).length);
  const ouverte = useRefonteStore((s) => Boolean(s.notifs));
  const ouvrir = () => {
    const { journal, fermer } = useNotificationsStore.getState();
    fermer(enCours(journal));
    useRefonteStore.getState().ouvrirNotifs('liste');
  };
  return (
    <button
      type="button"
      className="r-bouton r-rond r-cloche"
      aria-label={nombre ? `Notifications, ${nombre} en cours` : 'Notifications'}
      aria-expanded={ouverte}
      onClick={ouvrir}
    >
      <Bell size={22} aria-hidden="true" />
      {nombre > 0 && <span aria-hidden="true">{nombre}</span>}
    </button>
  );
}
