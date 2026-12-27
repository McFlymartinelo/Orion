import { Plug, Zap } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import { ELECTRICITY_PRICE_PER_KWH } from '../../data/energy';
import Switch44 from './Switch44';

const fmtKwh = (value) => `${value.toFixed(2).replace('.', ',')}\u00A0kWh`;
const fmtEuro = (value) => `${value.toFixed(2).replace('.', ',')}\u00A0€`;

/**
 * Carte des prises de la pièce : puissance instantanée par prise et total
 * d'énergie du jour en kWh / €.
 * @param {{devices: Array<Object>, span?: boolean}} props `span` étend la carte
 * sur deux colonnes quand la grille d'équipements en compte trois.
 */
export default function RoomPlugsCard({ devices, span = false }) {
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  if (!devices?.length) return null;

  const hasEnergy = devices.some((device) => device.energyKwh != null);
  const energyKwh = devices.reduce((sum, device) => {
    const value = Number(device.energyKwh);
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);
  const totalWatts = devices.reduce(
    (sum, device) => sum + (device.on && !device.offline ? device.watts || 0 : 0),
    0
  );

  return (
    <article
      className={`orion-plugs-card flex min-h-[190px] min-w-0 flex-col rounded-card border border-border bg-surface p-3 ${
        span ? 'orion-plugs-card--span' : ''
      }`}
      aria-label="Prises de la pièce"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-text">
          <Plug size={14} className="text-[#a9e34b]" aria-hidden="true" />
          Prises
        </h3>
        <span className="flex items-center gap-1 text-[11px] font-semibold tabular-nums text-[#c7f284]">
          <Zap size={12} aria-hidden="true" />
          {Math.round(totalWatts)}&nbsp;W
        </span>
      </div>

      <div className="mt-2 flex min-h-0 flex-1 flex-col justify-center gap-1">
        {devices.map((device) => {
          const known = !device.pending && !device.offline;
          const watts = !known
            ? device.pending
              ? 'Sync'
              : '—'
            : device.on
              ? `${Math.round(device.watts || 0)}\u00A0W`
              : '0\u00A0W';
          return (
            <div
              key={device.id}
              className="orion-plug-row min-h-11 min-w-0 rounded-field bg-surface-2/60 px-2 py-1"
            >
              <span
                className={`orion-plug-dot h-1.5 w-1.5 shrink-0 rounded-full ${
                  !known
                    ? 'bg-rose-400/70'
                    : device.on
                      ? 'bg-on shadow-[0_0_7px_#f5b453]'
                      : 'bg-[#4a4570]'
                }`}
                aria-hidden="true"
              />
              {/* Nom et puissance : empilés quand la carte est étroite
                  (tablette murale), sur une ligne dès qu'elle s'élargit. */}
              <span
                className="orion-plug-name truncate text-[11px] leading-4 text-text"
                title={device.name}
              >
                {device.name}
              </span>
              <span className="orion-plug-watts text-[10px] leading-3 tabular-nums text-muted">
                {watts}
              </span>
              <span className="orion-plug-switch">
                {!device.alwaysOn && (
                  <Switch44
                    on={Boolean(device.on)}
                    disabled={!known}
                    label={`${device.on ? 'Éteindre' : 'Allumer'} ${device.name}`}
                    onClick={() => toggleDevice(device.id)}
                  />
                )}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 border-t border-border pt-2">
        <span className="text-[10px] text-muted-2">Aujourd’hui</span>
        <span className="ml-auto whitespace-nowrap text-[11px] font-semibold tabular-nums text-on">
          {hasEnergy ? `${fmtKwh(energyKwh)} · ${fmtEuro(energyKwh * ELECTRICITY_PRICE_PER_KWH)}` : '—'}
        </span>
      </div>
    </article>
  );
}
