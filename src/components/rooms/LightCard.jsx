import Switch44 from './Switch44';

const clampPct = (value) => Math.min(100, Math.max(0, Math.round(Number(value) || 0)));

/**
 * Carte d'une lampe : pastille couleur réelle, interrupteur 44 × 26,
 * nom, état et barre d'intensité. Toucher la carte la sélectionne ; toucher
 * l'interrupteur ne change pas la sélection.
 */
export default function LightCard({ device, selected, onSelect, onToggle }) {
  const on = Boolean(device.on);
  const color = device.color || '#f5b453';
  const brightness = clampPct(device.brightness);
  const offlineSuffix = device.offline && !device.pending ? ' · hors ligne' : '';
  const state = device.pending
    ? 'Synchronisation…'
    : on
      ? `Allumée · ${brightness}\u00A0%${offlineSuffix}`
      : `Éteinte${offlineSuffix}`;

  return (
    <article
      className={`relative flex h-[116px] min-w-0 flex-col overflow-hidden rounded-card border-2 bg-surface p-3 transition-colors duration-150 ${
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

      <div className="pointer-events-none relative z-10 flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <span
            aria-hidden="true"
            className={`mt-1 h-8 w-8 shrink-0 rounded-full border ${
              on ? 'border-white/30' : 'border-white/10'
            }`}
            style={{
              backgroundColor: color,
              opacity: on ? 1 : 0.45,
              boxShadow: on ? `0 0 12px ${color}` : 'none',
            }}
          />
          <Switch44
            on={on}
            label={`${on ? 'Éteindre' : 'Allumer'} ${device.name}`}
            onClick={() => onToggle?.(device.id)}
          />
        </div>

        <p className="mt-0.5 min-w-0 truncate text-[12px] font-semibold leading-4 text-text" title={device.name}>
          {device.name}
        </p>
        <p className={`truncate text-[11px] leading-4 ${on ? 'text-on' : 'text-muted-2'}`}>{state}</p>
      </div>

      <div
        className="pointer-events-none absolute inset-x-3 bottom-2 h-1 overflow-hidden rounded-full bg-[#2a2547]"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${on ? brightness : 0}%`,
            backgroundColor: on ? color : 'transparent',
            boxShadow: on ? `0 0 8px ${color}` : 'none',
          }}
        />
      </div>
    </article>
  );
}
