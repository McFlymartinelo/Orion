import { Fan, Flame, Minus, Plus, Power, Snowflake } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import { formatTemp } from '../../utils/format';
import Switch44 from './Switch44';

// Une couleur par mode : elle sert à la fois à la ligne d'état, au bouton
// actif et au dégradé très léger de la carte quand la clim tourne.
const MODE_CONFIG = {
  cool: {
    label: 'Froid',
    Icon: Snowflake,
    color: '#7dd3fc',
    text: '#bfe8ff',
    tint: 'rgba(125,211,252,.14)',
    cardFrom: '#1b2a44',
    border: '#2f4f70',
  },
  heat: {
    label: 'Chaud',
    Icon: Flame,
    color: '#fb923c',
    text: '#fed7aa',
    tint: 'rgba(251,146,60,.14)',
    cardFrom: '#3a2418',
    border: '#7a4423',
  },
  fan: {
    label: 'Ventilation',
    Icon: Fan,
    color: '#a78bfa',
    text: '#ddd6fe',
    tint: 'rgba(167,139,250,.14)',
    cardFrom: '#251d44',
    border: '#4b3f86',
  },
};

const MODE_IDS = ['cool', 'heat', 'fan'];

/** Ramène les modes inconnus (auto, dry…) sur le mode froid pour l'affichage. */
function displayMode(mode) {
  return mode === 'heat' || mode === 'fan' ? mode : 'cool';
}

/**
 * Phrase courte sous la température : écart à la consigne, ou brassage d'air.
 * @param {'cool'|'heat'|'fan'} mode
 * @param {number|null} current
 * @param {number} target
 * @returns {string}
 */
function indicationFor(mode, current, target) {
  if (mode === 'fan') return "brasse l'air";
  if (current == null) return '';
  const diff = mode === 'cool' ? current - target : target - current;
  if (diff > 0.15) {
    const degrees = Math.max(1, Math.ceil(diff));
    return mode === 'cool' ? `encore ${degrees}° à baisser` : `encore ${degrees}° à monter`;
  }
  return 'consigne atteinte';
}

/**
 * Carte climatisation compacte de la fiche pièce (≈168 px de large sur la
 * tablette) : interrupteur, état coloré, température de la pièce, consigne
 * −/+ et trois modes tactiles. Les modes restent accessibles quand la clim est
 * en veille : les toucher l'allume dans le mode choisi. Une clim sans `mideaId`
 * (Tuya) ne gère pas le chaud : le bouton Chaud est alors masqué.
 *
 * @param {{device: Object}} props
 */
export default function RoomClimateCard({ device }) {
  const indoorTemp = useOrionStore((s) => s.netatmo.indoorTemp);
  const roomSensor = useOrionStore((s) => s.zigbee?.sensors?.[device?.room]);
  const adjustTargetTemp = useOrionStore((s) => s.adjustTargetTemp);
  const setClimateMode = useOrionStore((s) => s.setClimateMode);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const syncMideaStatus = useOrionStore((s) => s.syncMideaStatus);
  const syncTuyaStatus = useOrionStore((s) => s.syncTuyaStatus);

  if (!device) return null;

  const pending = Boolean(device.pending);
  const offline = Boolean(device.offline);
  const busy = Boolean(device.controlling);
  const known = !pending && !offline;
  const on = Boolean(device.on);
  const supportsHeat = Boolean(device.mideaId);
  const modeId = displayMode(device.mode);
  const mode = MODE_CONFIG[modeId];
  const colored = on && known;

  const target = device.targetTemp ?? 21;
  // Le capteur Zigbee de la pièce est la sonde de référence quand il existe.
  // Sinon, au séjour, Netatmo reste prioritaire sur la sonde de la clim (près
  // de l'unité, souvent en hauteur). Dans les autres pièces, la sonde de la
  // clim reste la seule source.
  const roomSensorTemp = Number.isFinite(roomSensor?.temperature)
    ? roomSensor.temperature
    : null;
  const netatmoTemp = roomSensorTemp == null && device.room === 'sejour' ? indoorTemp : null;
  const referenceTemp = roomSensorTemp ?? netatmoTemp;
  const current = referenceTemp ?? device.currentTemp;
  const currentSource = referenceTemp == null && current != null ? 'Clim' : 'Pièce';
  // On garde la sonde de la clim lisible en secondaire quand elle s'écarte
  // nettement de la référence (utile pour comprendre pourquoi la clim coupe
  // avant la température affichée).
  const climTemp = referenceTemp != null ? device.currentTemp ?? null : null;
  const showClimTemp =
    climTemp != null && referenceTemp != null && Math.abs(climTemp - referenceTemp) >= 0.5;
  const controlsDisabled = !known || busy;
  const modesDisabled = offline || pending || busy;
  const consigneDisabled = controlsDisabled || !on || modeId === 'fan';

  const statusLabel =
    pending || busy
      ? 'Synchro…'
      : offline
        ? 'Injoignable'
        : on
          ? `${mode.label} · en marche`
          : 'En veille';
  const statusColor = offline
    ? '#f5b453'
    : pending || busy || !on
      ? 'var(--color-muted-2)'
      : mode.color;

  const indication = offline
    ? `Dernier état connu : ${mode.label}, ${Math.round(target)}°`
    : pending
      ? ''
      : on
        ? indicationFor(modeId, current, target)
        : 'Clim éteinte';

  const ActiveIcon = on ? mode.Icon : Power;
  const iconColor = colored ? mode.color : 'var(--color-muted-2)';
  const modes = supportsHeat ? MODE_IDS : MODE_IDS.filter((id) => id !== 'heat');

  const chooseMode = (nextMode) => {
    if (modesDisabled) return;
    // Toucher un mode alors que la clim est éteinte l'allume dans ce mode.
    if (!on) toggleDevice(device.id);
    setClimateMode(device.id, nextMode);
  };

  const retry = () => {
    if (device.mideaId) syncMideaStatus();
    else if (device.tuyaId) syncTuyaStatus();
  };

  return (
    <article
      className="flex min-h-[320px] min-w-0 flex-col justify-between rounded-card border border-border bg-surface p-3"
      style={
        colored
          ? {
              backgroundImage: `linear-gradient(160deg, ${mode.cardFrom} 0%, #17142b 70%)`,
              borderColor: mode.border,
            }
          : undefined
      }
      aria-label="Climatisation"
      aria-busy={pending || busy || undefined}
    >
      {/* En-tête : icône du mode, titre sur une ligne, interrupteur 44 px. */}
      <div className="flex min-w-0 items-center gap-0.5">
        <span
          className="relative flex h-4 w-4 shrink-0 items-center justify-center"
          style={{ color: iconColor }}
        >
          <ActiveIcon size={16} aria-hidden="true" />
          {offline && (
            <span
              className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#f5b453] ring-2 ring-surface"
              aria-hidden="true"
            />
          )}
        </span>
        <h3 className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-4 tracking-[-0.01em] text-text">
          Climatisation
        </h3>
        <div className="-mr-1 shrink-0">
          <Switch44
            on={on}
            onClick={() => toggleDevice(device.id)}
            label={`${on ? 'Éteindre' : 'Allumer'} la climatisation`}
            disabled={controlsDisabled}
          />
        </div>
      </div>

      {/* Ligne d'état, toujours sur une seule ligne. */}
      <p
        className="truncate text-[12px] font-medium leading-4"
        style={{ color: statusColor }}
      >
        {statusLabel}
      </p>

      {/* Température de la pièce + écart à la consigne. */}
      <div className="min-w-0">
        <p className="text-[11px] leading-4 text-muted-2">{currentSource}</p>
        {pending ? (
          <div
            className="mt-0.5 h-8 w-20 animate-pulse rounded bg-white/10"
            aria-label="Température en cours de synchronisation"
          />
        ) : (
          <p className="mt-0.5 text-[30px] font-bold leading-8 tabular-nums text-text">
            {formatTemp(current)}
          </p>
        )}
        <p
          className="mt-0.5 min-h-3 text-[10px] leading-3"
          style={{ color: colored ? mode.color : 'var(--color-muted-2)' }}
        >
          {indication}
        </p>
        {showClimTemp && (
          <p className="mt-0.5 text-[9px] leading-3 text-muted-2">
            Sonde clim {formatTemp(climTemp)}
          </p>
        )}
      </div>

      {/* Consigne : − / valeur / +. En veille, la valeur laisse place à l'aide. */}
      {offline ? (
        <button
          type="button"
          onClick={retry}
          className="flex min-h-11 w-full items-center justify-center rounded-field border border-[#f5b45366] bg-[#f5b45314] text-[11px] font-semibold text-[#f5d19b] transition-colors hover:bg-[#f5b45324] active:scale-[0.99]"
        >
          Réessayer
        </button>
      ) : (
        <div
          className={`rounded-field border bg-surface-2 ${
            on ? 'border-border' : 'border-dashed border-border'
          } ${on && consigneDisabled ? 'opacity-40' : ''}`}
        >
          <div className="flex items-center justify-between gap-0.5 p-0.5">
            <button
              type="button"
              onClick={() => adjustTargetTemp(device.id, -1)}
              disabled={consigneDisabled}
              aria-label="Baisser la consigne"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field text-text transition-colors hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Minus size={16} aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1 text-center">
              {on ? (
                <>
                  <p className="text-[20px] font-bold leading-5 tabular-nums text-text">
                    {Math.round(target)}°
                  </p>
                  <p className="text-[10px] leading-3 text-muted-2">consigne</p>
                </>
              ) : (
                <p className="mx-auto break-words text-[9px] leading-[10px] text-muted-2">
                  Activez l&apos;interrupteur pour régler
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => adjustTargetTemp(device.id, 1)}
              disabled={consigneDisabled}
              aria-label="Augmenter la consigne"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field text-text transition-colors hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Modes : 3 boutons égaux, 2 seulement si la clim ne gère pas le chaud. */}
      <div
        role="group"
        aria-label="Mode"
        className={`grid gap-1 ${supportsHeat ? 'grid-cols-3' : 'grid-cols-2'}`}
      >
        {modes.map((id) => {
          const config = MODE_CONFIG[id];
          const Icon = config.Icon;
          const active = on && device.mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => chooseMode(id)}
              disabled={modesDisabled}
              aria-pressed={active}
              aria-label={id === 'fan' ? 'Mode ventilation' : undefined}
              className={`flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-1 rounded-field border px-1 text-[10px] font-semibold leading-3 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                active
                  ? ''
                  : 'border-border bg-surface-2 text-muted hover:border-accent-hover/40 hover:text-text'
              }`}
              style={
                active
                  ? {
                      borderColor: config.color,
                      backgroundColor: config.tint,
                      color: config.text,
                    }
                  : undefined
              }
            >
              <Icon size={18} aria-hidden="true" />
              <span className="truncate">{id === 'fan' ? 'Ventil.' : config.label}</span>
            </button>
          );
        })}
      </div>
    </article>
  );
}
