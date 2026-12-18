import { Minus, Plus, Power, RefreshCw } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import useLayoutStore from '../../store/useLayoutStore';
import { formatTemp } from '../../utils/format';

const MODE_LABELS = {
  cool: 'Froid',
  heat: 'Chaud',
  fan: 'Ventilation',
  dry: 'Déshumidification',
  auto: 'Auto',
};

/**
 * Carte climatisation : consigne en grand, boutons − / + de 44 px et état réel
 * de la pièce. En cas d'erreur, une action « Réessayer » remplace le texte.
 */
export default function QuickClimate({ variant = 'full' }) {
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const indoorTemp = useOrionStore((s) => s.netatmo.indoorTemp);
  const zigbeeSensors = useOrionStore((s) => s.zigbee?.sensors);
  const adjustTargetTemp = useOrionStore((s) => s.adjustTargetTemp);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const syncMideaStatus = useOrionStore((s) => s.syncMideaStatus);
  const syncTuyaStatus = useOrionStore((s) => s.syncTuyaStatus);
  const setPage = useLayoutStore((s) => s.setPage);

  if (!clim) {
    return (
      <article className="flex h-full min-h-[110px] flex-col justify-center gap-2 rounded-card border border-border bg-surface p-2.5">
        <p className="text-[12px] font-semibold text-text">Climatisation</p>
        <p className="text-[11px] leading-snug text-muted-2">
          Aucune clim n’est configurée pour le logement.
        </p>
        <button
          type="button"
          onClick={() => setPage('rooms')}
          className="min-h-11 rounded-field border border-accent/60 bg-accent/15 px-2 text-[11px] font-semibold text-text transition-colors hover:bg-accent/25"
        >
          Voir les pièces
        </button>
      </article>
    );
  }

  const target = clim.targetTemp ?? 21;
  // Le capteur Zigbee de la pièce est la référence quand il existe ; sinon au
  // séjour on affiche la sonde Netatmo plutôt que celle de la clim, qui peut
  // dériver de plus d'un degré.
  const sensorTemp = zigbeeSensors?.[clim.room]?.temperature;
  const referenceTemp =
    (Number.isFinite(sensorTemp) ? sensorTemp : null) ??
    (clim.room === 'sejour' ? indoorTemp : null);
  const current = referenceTemp ?? clim.currentTemp;
  const modeLabel = clim.on ? MODE_LABELS[clim.mode] ?? 'Auto' : 'En veille';
  const offline = clim.offline && !clim.pending;

  const retry = () => {
    if (clim.mideaId) syncMideaStatus();
    else if (clim.tuyaId) syncTuyaStatus();
  };

  if (variant === 'compact') {
    return (
      <article
        className="flex min-h-[80px] items-center gap-2 rounded-card border border-border bg-surface p-3"
        aria-label="Climatisation"
      >
        <button
          type="button"
          onClick={() => toggleDevice(clim.id)}
          aria-pressed={clim.on}
          aria-label={clim.on ? 'Mettre la climatisation en veille' : 'Allumer la climatisation'}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-field border transition-colors ${
            clim.on
              ? 'border-on/60 bg-on/10 text-on'
              : 'border-border text-muted-2 hover:border-accent-hover/60 hover:text-text'
          }`}
        >
          <Power size={17} />
        </button>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-muted">Climatisation</p>
          <p className="mt-0.5 text-[19px] font-bold leading-6 tabular-nums text-text">
            {target}°
            <span className="ml-1 text-[11px] font-medium text-muted-2">consigne</span>
          </p>
          {offline ? (
            <button
              type="button"
              onClick={retry}
              className="flex min-h-11 items-center gap-1 text-left text-[11px] leading-snug text-[#f5d19b] transition-colors hover:text-[#ffe1b0]"
            >
              <RefreshCw size={11} aria-hidden="true" />
              Clim injoignable · Réessayer
            </button>
          ) : (
            <p className="truncate text-[10px] leading-snug text-muted-2">
              {modeLabel}
              {current != null ? ` · pièce à ${formatTemp(current)}` : ''}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => adjustTargetTemp(clim.id, -1)}
          disabled={target <= 16}
          aria-label="Baisser la consigne"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-text transition-colors hover:border-accent-hover/60 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Minus size={18} />
        </button>
        <button
          type="button"
          onClick={() => adjustTargetTemp(clim.id, 1)}
          disabled={target >= 30}
          aria-label="Augmenter la consigne"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-text transition-colors hover:border-accent-hover/60 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Plus size={18} />
        </button>
      </article>
    );
  }

  return (
    <article
      className="flex h-full min-h-[110px] flex-col rounded-card border border-border bg-surface p-2"
      aria-label="Climatisation"
    >
      <div className="orion-quick-head flex h-11 items-center justify-between gap-1">
        <p className="text-[11px] font-semibold text-muted">Climatisation</p>
        <button
          type="button"
          onClick={() => toggleDevice(clim.id)}
          aria-pressed={clim.on}
          aria-label={clim.on ? 'Mettre la climatisation en veille' : 'Allumer la climatisation'}
          className={`flex h-11 w-11 items-center justify-center rounded-field border transition-colors ${
            clim.on
              ? 'border-on/60 bg-on/10 text-on'
              : 'border-border text-muted-2 hover:border-accent-hover/60 hover:text-text'
          }`}
        >
          <Power size={16} />
        </button>
      </div>

      <div className="orion-quick-center flex flex-1 items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => adjustTargetTemp(clim.id, -1)}
          disabled={target <= 16}
          aria-label="Baisser la consigne"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-text transition-colors hover:border-accent-hover/60 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Minus size={17} />
        </button>

        <div className="min-w-0 text-center">
          <p className="text-[26px] font-bold leading-none tabular-nums text-text">{target}°</p>
          <p className="mt-0.5 text-[9px] leading-3 text-muted-2">consigne</p>
        </div>

        <button
          type="button"
          onClick={() => adjustTargetTemp(clim.id, 1)}
          disabled={target >= 30}
          aria-label="Augmenter la consigne"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-text transition-colors hover:border-accent-hover/60 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Plus size={17} />
        </button>
      </div>

      {offline ? (
        <button
          type="button"
          onClick={retry}
          className="orion-quick-foot mt-0 flex min-h-7 items-center gap-1 text-left text-[10px] leading-snug text-[#f5d19b] transition-colors hover:text-[#ffe1b0]"
        >
          <RefreshCw size={11} aria-hidden="true" />
          Clim injoignable · Réessayer
        </button>
      ) : (
        <p className="orion-quick-foot mt-0 text-[10px] leading-snug text-muted-2">
          {modeLabel}
          {current != null ? ` · pièce à ${formatTemp(current)}` : ''}
        </p>
      )}
    </article>
  );
}
