import { Fan, Minus, Plus, Snowflake } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import { formatTemp } from '../../utils/format';

const MODE_LABELS = {
  cool: 'Froid',
  heat: 'Chaud',
  fan: 'Ventilation',
  dry: 'Déshumidification',
  auto: 'Auto',
};

const GAUGE_RADIUS = 34;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

function Gauge({ target }) {
  const ratio = Math.min(1, Math.max(0, (target - 16) / (30 - 16)));
  return (
    <div className="relative h-[98px] w-[98px] shrink-0" aria-hidden="true">
      <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90">
        <circle cx="44" cy="44" r={GAUGE_RADIUS} fill="none" stroke="#2a2547" strokeWidth="7" />
        <circle
          cx="44"
          cy="44"
          r={GAUGE_RADIUS}
          fill="none"
          stroke="#7dd3fc"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={GAUGE_CIRCUMFERENCE}
          strokeDashoffset={GAUGE_CIRCUMFERENCE * (1 - ratio)}
          style={{ filter: 'drop-shadow(0 0 5px rgba(125,211,252,0.45))' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[22px] font-bold leading-none tabular-nums text-text">{target}°</span>
        <span className="mt-0.5 text-[9px] text-muted-2">consigne</span>
      </div>
    </div>
  );
}

/**
 * Carte climatisation de la pièce : jauge circulaire de consigne, température
 * réelle et trois modes tactiles (Froid / Ventilation / Off).
 */
export default function RoomClimateCard({ device }) {
  const indoorTemp = useOrionStore((s) => s.netatmo.indoorTemp);
  const adjustTargetTemp = useOrionStore((s) => s.adjustTargetTemp);
  const setClimateMode = useOrionStore((s) => s.setClimateMode);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);

  if (!device) return null;

  const target = device.targetTemp ?? 21;
  const current = device.currentTemp ?? indoorTemp;
  const known = !device.pending && !device.offline;
  const modeLabel = device.on ? (MODE_LABELS[device.mode] ?? 'Auto') : 'En veille';

  const chooseMode = (mode) => {
    if (!device.on) toggleDevice(device.id);
    setClimateMode(device.id, mode);
  };

  return (
    <article
      className="flex min-h-[218px] min-w-0 flex-col rounded-card border border-border bg-surface p-3"
      aria-label="Climatisation"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold text-text">Climatisation</h3>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
            known && device.on ? 'bg-cold/15 text-cold' : 'bg-surface-2 text-muted-2'
          }`}
        >
          {known ? modeLabel : device.pending ? 'Synchro…' : 'Hors ligne'}
        </span>
      </div>

      <div className="flex flex-1 items-center justify-between gap-1 py-1">
        <button
          type="button"
          onClick={() => adjustTargetTemp(device.id, -1)}
          aria-label="Baisser la consigne"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-text transition-colors hover:border-accent-hover/60"
        >
          <Minus size={17} aria-hidden="true" />
        </button>

        <Gauge target={target} />

        <button
          type="button"
          onClick={() => adjustTargetTemp(device.id, 1)}
          aria-label="Augmenter la consigne"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-text transition-colors hover:border-accent-hover/60"
        >
          <Plus size={17} aria-hidden="true" />
        </button>
      </div>

      <p className="text-[11px] leading-4 text-muted">
        Pièce à <span className="font-semibold text-text">{formatTemp(current)}</span>
      </p>

      <div className="mt-2 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => chooseMode('cool')}
          aria-pressed={device.on && device.mode === 'cool'}
          className={`flex min-h-11 items-center justify-center gap-1 rounded-field border text-[11px] font-semibold transition-colors ${
            device.on && device.mode === 'cool'
              ? 'border-cold/70 bg-cold/15 text-cold'
              : 'border-border bg-surface-2 text-muted hover:border-cold/50 hover:text-text'
          }`}
        >
          <Snowflake size={13} aria-hidden="true" />
          Froid
        </button>
        <button
          type="button"
          onClick={() => chooseMode('fan')}
          aria-pressed={device.on && device.mode === 'fan'}
          className={`flex min-h-11 items-center justify-center gap-1 rounded-field border text-[11px] font-semibold transition-colors ${
            device.on && device.mode === 'fan'
              ? 'border-accent bg-accent/20 text-text'
              : 'border-border bg-surface-2 text-muted hover:border-accent-hover/50 hover:text-text'
          }`}
        >
          <Fan size={13} aria-hidden="true" />
          Ventil.
        </button>
        <button
          type="button"
          onClick={() => {
            if (device.on) toggleDevice(device.id);
          }}
          aria-pressed={!device.on}
          className={`flex min-h-11 items-center justify-center rounded-field border text-[11px] font-semibold transition-colors ${
            !device.on
              ? 'border-border bg-surface-2 text-text'
              : 'border-border bg-surface-2 text-muted hover:border-rose-400/60 hover:text-rose-200'
          }`}
        >
          Off
        </button>
      </div>

      {!known && !device.pending && (
        <p className="mt-1 text-[10px] leading-4 text-[#f5d19b]">Clim injoignable pour le moment.</p>
      )}
    </article>
  );
}
