import { Euro, Info, Snowflake, Zap } from 'lucide-react';
import useOrionStore from '../store/useOrionStore';
import useLayoutStore from '../store/useLayoutStore';
import { deviceProfile } from '../data/deviceProfiles';
import { deviceEnergy } from '../utils/deviceEnergy';
import { formatCost, formatEnergy, formatWatts } from '../data/energy';

/**
 * Fiche de la cave à vin : suivi énergétique d'une charge fixe, sans actionneur.
 * La consommation est déjà comptée dans les totaux de la page Énergie.
 */
export default function WineCellarWidget({ device }) {
  const devices = useOrionStore((s) => s.devices);
  const clearSelection = useOrionStore((s) => s.clearSelection);
  const setPage = useLayoutStore((s) => s.setPage);
  const profile = deviceProfile(device);
  const energy = deviceEnergy(device, devices, { profile });
  const temp = device.tempC ?? profile.tempC;
  const annual = energy?.dailyKwh != null ? energy.dailyKwh * 365 : null;

  const openEnergy = () => {
    clearSelection();
    setPage('energy');
  };

  return (
    <div className="orion-fade-in space-y-2.5">
      <div className="rounded-card border border-border bg-surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-2">
              Température de service
            </p>
            <p className="mt-1 text-[34px] font-semibold leading-9 tabular-nums text-[#fbbf24]">
              {temp != null ? `${String(temp).replace('.', ',')}\u00A0°C` : '—'}
            </p>
            <p className="mt-1 text-[11px] text-muted">
              Cave de service · suivi passif
            </p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field bg-[#fbbf2418] text-[#f5d19b]">
            <Snowflake size={20} aria-hidden="true" />
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-field border border-border bg-surface-2/60 px-3 py-2">
            <p className="flex items-center gap-1 text-[9px] uppercase tracking-[0.12em] text-muted-2">
              <Zap size={10} aria-hidden="true" />
              En continu
            </p>
            <p className="mt-0.5 text-[16px] font-semibold tabular-nums text-text">
              {formatWatts(energy?.powerW)}
            </p>
          </div>
          <div className="rounded-field border border-border bg-surface-2/60 px-3 py-2">
            <p className="flex items-center gap-1 text-[9px] uppercase tracking-[0.12em] text-muted-2">
              <Euro size={10} aria-hidden="true" />
              Coût
            </p>
            <p className="mt-0.5 text-[16px] font-semibold tabular-nums text-text">
              {annual != null ? `${formatCost(annual)}/an` : '—'}
            </p>
            <p className="text-[9px] text-muted-2">
              {formatEnergy(energy?.dailyKwh)} par jour
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-card border border-border bg-surface p-4">
        <div className="flex gap-2.5">
          <Info size={16} className="mt-0.5 shrink-0 text-accent-hover" aria-hidden="true" />
          <p className="text-[11px] leading-5 text-muted">
            Charge fixe suivie par Orion. La cave n’est plus branchée sur une prise
            connectée : sa consommation est intégrée aux totaux estimés, sans
            pilotage possible.
          </p>
        </div>
        <button
          type="button"
          onClick={openEnergy}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-field border border-accent/60 bg-accent/15 px-3 text-[12px] font-semibold text-text transition-colors hover:bg-accent/25 active:scale-[0.99]"
        >
          Voir le détail dans Énergie
        </button>
      </div>
    </div>
  );
}
