import KasaHistory from '../KasaHistory';
import { FIXED_LOADS } from '../../data/energy';

/**
 * Charges fixes présentées comme des « prises » dans l'historique : elles
 * n'ont pas de compteur Kasa, donc leur série est synthétique (valeur
 * constante par jour). La cave à vin en fait partie.
 */
const FIXED_PLUGS = FIXED_LOADS.map((load) => ({
  id: `fixed-${load.id}`,
  name: `${load.name} (moy.)`,
  color: load.color,
  kwhPerDay: load.kwhPerDay,
  virtual: true,
}));

export default function EnergyHistoryBody({ energy, w, bh, mobile }) {
  // L'historique du compteur est celui des prises Kasa (stocké dans la prise).
  // Les prises Matter (Sonoff) n'ont pas de série jour/mois : elles restent
  // visibles dans « Par prise » et dans la puissance instantanée.
  const kasaPlugs = energy.allPlugs.filter((plug) => !plug.matterId);
  if (!kasaPlugs.length) {
    return <p className="text-xs text-slate-500">Aucune prise avec compteur.</p>;
  }
  return (
    <KasaHistory
      plugs={kasaPlugs}
      fixedPlugs={FIXED_PLUGS}
      bare
      showHeader={false}
      w={w}
      bh={bh}
      mobile={mobile}
    />
  );
}
