import { hexToRgb, rgbToHex } from '../../utils/hueColor';
import Switch44 from './Switch44';

const clampPct = (value) => Math.min(100, Math.max(0, Math.round(Number(value) || 0)));

/**
 * Couleur adoucie pour l'affichage seulement : mélange à 25 % de blanc afin
 * d'éviter les aplats trop saturés (ex. #0000ff). La couleur envoyée à la
 * lampe reste `device.color`, inchangée.
 */
function displayColor(hex) {
  try {
    return rgbToHex(hexToRgb(hex).map((channel) => channel * 0.75 + 0.25));
  } catch {
    return hex;
  }
}

/**
 * Carte d'une lampe : pastille couleur réelle, interrupteur 44 × 26,
 * nom (2 lignes max), état et barre d'intensité. Toucher la carte la sélectionne ;
 * toucher l'interrupteur ne change pas la sélection. Une lampe hors ligne ou en
 * synchronisation n'est plus pilotable depuis la carte.
 */
export default function LightCard({ device, selected, onSelect, onToggle }) {
  const known = !device.pending && !device.offline;
  const on = Boolean(device.on);
  const lit = on && known;
  const color = displayColor(device.color || '#f5b453');
  const brightness = clampPct(device.brightness);
  const state = device.pending
    ? 'Synchronisation…'
    : device.offline
      ? 'Hors ligne'
      : on
        ? `Allumée · ${brightness}\u00A0%`
        : 'Éteinte';

  return (
    <article
      className={`relative flex h-[124px] min-w-0 flex-col overflow-hidden rounded-card border-2 bg-surface p-3 transition-colors duration-150 ${
        selected ? 'border-accent' : 'border-border hover:border-accent-hover/45'
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={`Sélectionner ${device.name}`}
        className="absolute inset-0 z-0 rounded-card outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-hover"
      />

      <div className="pointer-events-none relative z-10 flex min-h-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <span
            aria-hidden="true"
            className={`mt-1 h-8 w-8 shrink-0 rounded-full ${
              lit ? 'border-2 border-white/30' : 'border-2 border-[#5b5580]'
            }`}
            style={
              lit
                ? {
                    backgroundColor: color,
                    boxShadow: `0 0 12px ${color}`,
                  }
                : { backgroundColor: 'transparent' }
            }
          />
          <Switch44
            on={lit}
            disabled={!known}
            label={
              known
                ? `${on ? 'Éteindre' : 'Allumer'} ${device.name}`
                : `${device.name} injoignable`
            }
            onClick={() => {
              if (known) onToggle?.(device.id);
            }}
          />
        </div>

        <p
          className="mt-0.5 line-clamp-2 min-w-0 break-words text-[12px] font-semibold leading-4 text-text"
          title={device.name}
        >
          {device.name}
        </p>
        <p className={`truncate text-[11px] leading-4 ${lit ? 'text-on' : 'text-muted-2'}`}>
          {state}
        </p>
      </div>

      <div
        className="pointer-events-none absolute inset-x-3 bottom-2 h-1 overflow-hidden rounded-full bg-[#2a2547]"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${lit ? brightness : 0}%`,
            backgroundColor: lit ? color : 'transparent',
            boxShadow: lit ? `0 0 8px ${color}` : 'none',
          }}
        />
      </div>
    </article>
  );
}
