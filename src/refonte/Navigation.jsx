import { useEffect, useState } from 'react';
import { House, Menu, SlidersHorizontal, Thermometer, Tv, Zap } from 'lucide-react';
import useLayoutStore from '../store/useLayoutStore';
import useAirData from '../hooks/useAirData';
import { triggeredAirAlerts } from '../utils/airAdvice';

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
 * En-tête de la tablette et du PC : pages, veille, réglages, heure.
 * @param {{ onSleep: () => void }} props
 */
export function EnTete({ onSleep }) {
  const page = useLayoutStore((s) => s.page);
  const setPage = useLayoutStore((s) => s.setPage);
  const alerte = useAlerteAir();
  const actif = ongletActif(page);

  return (
    <header className="r-entete">
      <nav aria-label="Pages">
        {ONGLETS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className="r-bouton r-onglet"
            onClick={() => setPage(id)}
            aria-current={actif === id ? 'page' : undefined}
            aria-label={id === 'air' && alerte ? 'Confort, alerte en cours' : undefined}
          >
            {label}
            {id === 'air' && alerte && <span className="r-point" aria-hidden="true" />}
          </button>
        ))}
      </nav>
      <div className="r-entete-actions">
        <button type="button" className="r-bouton" onClick={onSleep}>
          Veille
        </button>
        <button
          type="button"
          className="r-bouton r-rond"
          onClick={() => setPage('settings')}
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

  return (
    <nav aria-label="Navigation principale" className="r-barre">
      {ONGLETS_TELEPHONE.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => setPage(id)}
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
