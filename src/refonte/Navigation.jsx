import { useEffect, useState } from 'react';
import { House, Menu, SlidersHorizontal, Thermometer, Tv, Zap } from 'lucide-react';
import useLayoutStore from '../store/useLayoutStore';
import useAirData from '../hooks/useAirData';
import { triggeredAirAlerts } from '../utils/airAdvice';
import Cloche from './notifications/Cloche';
import useMoment from './useMoment';
import useRefonteStore from './useRefonteStore';

const HEURE = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

const ONGLETS = [
  { id: 'home', label: 'Maison' },
  { id: 'air', label: 'Confort' },
  { id: 'energy', label: 'Énergie' },
];

const ONGLETS_TELEPHONE = [
  { id: 'home', label: 'Maison', Icon: House },
  { id: 'tv', label: 'TV', Icon: Tv },
  { id: 'air', label: 'Confort', Icon: Thermometer },
  { id: 'energy', label: 'Énergie', Icon: Zap },
  { id: 'settings', label: 'Plus', Icon: Menu },
];

/** Onglet à marquer : une fiche pièce appartient à Maison. */
const ongletActif = (page) => (page === 'rooms' ? 'home' : page);

function useAlerteAir() {
  const active = useLayoutStore((s) => s.airAlertsEnabled);
  const air = useAirData();
  return active && triggeredAirAlerts(air.data).length > 0;
}

function Horloge() {
  const [maintenant, setMaintenant] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setMaintenant(new Date()), 5000);
    return () => clearInterval(id);
  }, []);
  return <time className="r-heure">{HEURE.format(maintenant)}</time>;
}

/**
 * En-tête de la tablette et du PC : pages, jour ou soir, veille, réglages, heure.
 * @param {{ onSleep: () => void }} props
 */
export function EnTete({ onSleep }) {
  const page = useLayoutStore((s) => s.page);
  const setPage = useLayoutStore((s) => s.setPage);
  const alerte = useAlerteAir();
  const actif = ongletActif(page);
  const { moment, basculer } = useMoment();
  const fermer = useRefonteStore((s) => s.fermer);

  /** Changer de page (ou retoucher Maison) referme la fiche ouverte. */
  const aller = (id) => {
    fermer();
    setPage(id);
  };

  return (
    <header className="r-entete">
      <nav aria-label="Pages">
        {ONGLETS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className="r-bouton r-onglet"
            onClick={() => aller(id)}
            aria-current={actif === id ? 'page' : undefined}
            aria-label={id === 'air' && alerte ? 'Confort, alerte en cours' : undefined}
          >
            {label}
            {id === 'air' && alerte && <span className="r-point" aria-hidden="true" />}
          </button>
        ))}
      </nav>
      <div className="r-entete-actions">
        {page === 'home' && (
          <button
            type="button"
            className="r-bouton"
            onClick={basculer}
            aria-label={moment === 'jour' ? 'Voir la version du soir' : 'Voir la version de jour'}
          >
            {moment === 'jour' ? 'Jour' : 'Soir'}
          </button>
        )}
        <button type="button" className="r-bouton" onClick={onSleep}>
          Veille
        </button>
        <Cloche />
        <button
          type="button"
          className="r-bouton r-rond"
          onClick={() => aller('settings')}
          aria-label="Réglages"
          aria-current={actif === 'settings' ? 'page' : undefined}
        >
          <SlidersHorizontal size={22} aria-hidden="true" />
        </button>
        <Horloge />
      </div>
    </header>
  );
}

/** Barre d'onglets du téléphone. */
export function BarreTelephone() {
  const page = useLayoutStore((s) => s.page);
  const setPage = useLayoutStore((s) => s.setPage);
  const alerte = useAlerteAir();
  const actif = ongletActif(page);
  const fermer = useRefonteStore((s) => s.fermer);

  return (
    <nav aria-label="Navigation principale" className="r-barre">
      {ONGLETS_TELEPHONE.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => {
            fermer();
            setPage(id);
          }}
          aria-current={actif === id ? 'page' : undefined}
          aria-label={id === 'air' && alerte ? 'Confort, alerte en cours' : undefined}
        >
          <Icon size={24} aria-hidden="true" />
          {label}
          {id === 'air' && alerte && <span className="r-point" aria-hidden="true" />}
        </button>
      ))}
    </nav>
  );
}
