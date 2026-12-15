import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Box, Euro, Move3d, Zap } from 'lucide-react';
import useOrionStore from '../store/useOrionStore';
import { DEVICE_TYPES } from '../data/mockData';
import { deviceProfile, deviceAccent } from '../data/deviceProfiles';
import { deviceEnergy } from '../utils/deviceEnergy';
import { formatCost, formatEnergy, formatWatts } from '../data/energy';
import { tvPowerLabel } from '../utils/tvFormat';

// three.js + modèles procéduraux dans un chunk séparé : la fiche et ses
// statistiques s'affichent immédiatement, la 3D arrive juste après.
const DeviceStage = lazy(() => import('./device3d/DeviceStage'));

/** Compteur animé : évite les sauts brusques quand la puissance change. */
function useSmoothedNumber(target) {
  const [value, setValue] = useState(target ?? 0);
  const current = useRef(target ?? 0);

  useEffect(() => {
    if (target == null) {
      current.current = 0;
      setValue(0);
      return undefined;
    }
    const from = current.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 550);
      const eased = 1 - (1 - t) ** 3;
      const next = from + (target - from) * eased;
      current.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return target == null ? null : value;
}

function deviceStatus(device, tv) {
  if (device.type === DEVICE_TYPES.TV) return tvPowerLabel(tv);
  if (device.pending) return 'Synchronisation…';
  if (device.offline) return 'Hors ligne';
  if (device.type === DEVICE_TYPES.WINE_CELLAR) return 'En service';
  if (device.type === DEVICE_TYPES.ALEXA) return device.on ? 'Activée' : 'Coupée';
  return device.on ? 'Allumé' : 'Éteint';
}

function deviceIsOn(device, tv) {
  if (device.type === DEVICE_TYPES.WINE_CELLAR) return true;
  if (device.type === DEVICE_TYPES.TV) {
    const known = tv.paired && tv.powerState !== 'unknown';
    return known ? tv.powerState === 'on' : Boolean(device.on) && !device.offline;
  }
  return Boolean(device.on) && !device.offline;
}

function Stat({ icon: Icon, label, value, sub, accent, compact = false }) {
  if (compact) {
    return (
      <div className="flex min-w-0 items-center gap-1 px-1.5 py-1.5" title={`${label} : ${value}`}>
        <Icon size={11} aria-hidden="true" style={{ color: accent }} className="shrink-0" />
        <span className="truncate text-[8px] font-semibold uppercase tracking-[0.04em] text-white/40">
          {label}
        </span>
        <span className="ml-auto truncate text-[11px] font-semibold tabular-nums text-white">
          {value}
        </span>
      </div>
    );
  }
  return (
    <div className="min-w-0 px-3 py-2.5">
      <p className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/40">
        <Icon size={11} aria-hidden="true" style={{ color: accent }} />
        <span className="truncate">{label}</span>
      </p>
      <p className="mt-0.5 truncate text-[14px] font-semibold tabular-nums text-white">{value}</p>
      <p className="truncate text-[9px] leading-3 text-white/35">{sub}</p>
    </div>
  );
}

/**
 * En-tête visuel de la fiche appareil : modèle 3D animé + conso du moment.
 * Les contrôles existants restent rendus sous ce bloc par `DeviceOverlay`.
 */
export default function DeviceHero({ device, compact = false }) {
  const devices = useOrionStore((s) => s.devices);
  const tv = useOrionStore((s) => s.tv);
  const profile = useMemo(() => deviceProfile(device), [device]);
  const accent = deviceAccent(device, profile);
  const energy = useMemo(
    () => deviceEnergy(device, devices, { tvState: tv, profile }),
    [device, devices, tv, profile]
  );

  const power = useSmoothedNumber(energy?.powerW ?? null);
  const on = deviceIsOn(device, tv);
  const status = deviceStatus(device, tv);
  const measured = energy?.source === 'measured';

  const energyValue =
    energy?.dailyKwh == null
      ? '—'
      : measured
        ? formatEnergy(energy.dailyKwh)
        : `${formatEnergy(energy.dailyKwh)}/j`;
  const energyLabel = measured ? 'Aujourd’hui' : 'Énergie';
  const energySub = measured
    ? 'mesuré'
    : energy?.source === 'fixed'
      ? 'charge fixe / jour'
      : 'estimé / jour';
  const costSub = measured ? 'du jour' : 'estimé / jour';

  return (
    <section
      className="orion-fade-in relative overflow-hidden rounded-card border border-white/10 bg-[#090a11]"
      aria-label={`Aperçu 3D de ${device.name}`}
    >
      <div
        className={
          compact
            ? 'relative h-[110px] xl:h-[114px]'
            : 'relative h-[200px] sm:h-[220px] lg:h-[190px] xl:h-[200px] min-[1600px]:h-[248px]'
        }
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at 50% 36%, ${accent}30 0%, transparent 64%), radial-gradient(ellipse at 50% 100%, #17142b 0%, transparent 62%)`,
          }}
        />
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center">
              <span className="flex items-center gap-2 rounded-full border border-white/10 bg-black/35 px-3 py-1.5 text-[10px] text-white/45">
                <Box size={13} aria-hidden="true" />
                Préparation du modèle 3D…
              </span>
            </div>
          }
        >
          <DeviceStage key={device.id} device={device} profile={profile} />
        </Suspense>

        <div className="pointer-events-none absolute left-3 top-3 max-w-[74%]">
          <p className="text-[8px] font-semibold uppercase tracking-[0.2em] text-white/35">
            Modèle 3D
          </p>
          <p className="mt-0.5 truncate text-[13px] font-semibold leading-4 text-white">
            {profile.model}
          </p>
          <p className="truncate text-[10px] leading-4 text-white/45">{profile.tagline}</p>
          {!compact && profile.specs?.length > 0 && (
            <div className="mt-1.5 hidden flex-wrap gap-1 sm:flex">
              {profile.specs.slice(0, 3).map((spec) => (
                <span
                  key={spec.label}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[8px] text-white/50"
                >
                  {spec.label} · {spec.value}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/45 px-2.5 py-1 backdrop-blur-md">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={
              on
                ? { backgroundColor: accent, boxShadow: `0 0 8px 2px ${accent}99` }
                : { backgroundColor: 'rgba(255,255,255,0.28)' }
            }
            aria-hidden="true"
          />
          <span className="text-[9px] font-semibold text-white/70">{status}</span>
        </div>

        {!compact && (
          <div className="pointer-events-none absolute bottom-2 left-3 hidden items-center gap-1.5 rounded-full border border-white/10 bg-black/35 px-2 py-1 text-[9px] text-white/45 backdrop-blur-md sm:flex">
            <Move3d size={11} aria-hidden="true" />
            Glisser pour tourner
          </div>
        )}
      </div>

      <div className="relative grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-black/35">
        <Stat
          icon={Zap}
          label="Conso"
          value={formatWatts(power)}
          sub={energy?.detail ?? '—'}
          accent={accent}
          compact={compact}
        />
        <Stat
          icon={Activity}
          label={energyLabel}
          value={energyValue}
          sub={energySub}
          accent={accent}
          compact={compact}
        />
        <Stat
          icon={Euro}
          label="Coût"
          value={formatCost(energy?.dailyKwh)}
          sub={costSub}
          accent={accent}
          compact={compact}
        />
      </div>
    </section>
  );
}
