import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import DeviceOverlay from './DeviceOverlay';
import EnergyGrid from './EnergyGrid';
import WidgetCard from './widgets/WidgetCard';
import { ENERGY_WIDGET_TYPES } from '../data/energyWidgets';
import useOrionStore from '../store/useOrionStore';
import useLayoutStore from '../store/useLayoutStore';
import useEnergyStore from '../store/useEnergyStore';
import useEnergyLayoutStore from '../store/useEnergyLayoutStore';
import { APARTMENT_NAME, APARTMENT_REF, DEVICE_TYPES } from '../data/mockData';
import {
  ELECTRICITY_PRICE_PER_KWH,
  formatCost,
  formatEnergy,
  formatWatts,
  measuredWatts,
} from '../data/energy';
import { useIsMobile, useIsPhone } from '../hooks/useMediaQuery';
import { PERIODS, analyse, formatDuration, useNow } from './energy/energyUtils';

function Stat({ label, value, sub, tone = 'text-white' }) {
  return (
    <div className="orion-tile min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2.5">
      <p className="truncate text-[9px] uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-0.5 truncate font-display text-xl font-bold tabular-nums ${tone}`}>{value}</p>
      <p className="truncate text-[10px] text-slate-500">{sub}</p>
    </div>
  );
}

/**
 * Page « Énergie » : mêmes widgets que la page Maison (auto-pack, poignées
 * droite/bas), avec 4 cartes fixes. Sur mobile, elles s’empilent.
 */
export default function EnergyPage() {
  const devices = useOrionStore((s) => s.devices);
  const rooms = useOrionStore((s) => s.rooms);
  const kasaConnected = useOrionStore((s) => s.kasa.connected);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const selectDevice = useOrionStore((s) => s.selectDevice);
  const samples = useEnergyStore((s) => s.samples);
  const mockup = useLayoutStore((s) => s.theme) === 'mockup';
  const widgets = useEnergyLayoutStore((s) => s.widgets);
  const resetLayout = useEnergyLayoutStore((s) => s.resetLayout);
  const isMobile = useIsMobile();
  const isPhone = useIsPhone();
  const [periodId, setPeriodId] = useState('6h');
  const now = useNow();
  const period = PERIODS.find((p) => p.id === periodId) ?? PERIODS[1];

  const allPlugs = useMemo(
    () =>
      Object.values(devices).filter(
        (d) => d.type === DEVICE_TYPES.TPLINK && d.hasEmeter !== false
      ),
    [devices]
  );
  const plugs = useMemo(
    () => allPlugs.filter((d) => !d.offline && !d.pending),
    [allPlugs]
  );
  const nowWatts = measuredWatts(devices);
  const measuredIds = new Set(allPlugs.map((d) => d.id));
  const unmeasured = Object.values(devices).filter(
    (d) => !d.hiddenOnMap && !d.offline && !d.pending && !measuredIds.has(d.id)
  ).length;

  const from = now - period.ms;
  const points = useMemo(() => samples.filter(([t]) => t >= from), [samples, from]);
  const { segments, kwh, peak, gaps, measuredMs } = useMemo(() => analyse(points), [points]);
  const coverage = period.ms ? Math.min(1, measuredMs / period.ms) : 0;
  const partial = points.length > 1 && coverage < 0.9;
  const firstSample = samples[0]?.[0];
  const counterKwh = plugs.reduce((sum, d) => sum + (d.energyKwh || 0), 0);

  const byRoom = useMemo(() => {
    const totals = new Map();
    for (const d of plugs) totals.set(d.room, (totals.get(d.room) || 0) + (d.on ? d.watts || 0 : 0));
    return [...totals.entries()]
      .map(([id, watts]) => ({ name: rooms.find((r) => r.id === id)?.name ?? id, watts }))
      .sort((a, b) => b.watts - a.watts);
  }, [plugs, rooms]);
  const maxPlug = Math.max(1, ...plugs.map((d) => (d.on ? d.watts || 0 : 0)));
  const maxRoom = Math.max(1, ...byRoom.map((r) => r.watts));

  const energy = {
    periodId,
    setPeriodId,
    points,
    from,
    to: now,
    segments,
    gaps,
    measuredMs,
    coverage,
    firstSample,
    kasaConnected,
    allPlugs,
    plugs,
    rooms,
    maxPlug,
    selectDevice,
    toggleDevice,
    byRoom,
    maxRoom,
    counterKwh,
    unmeasured,
  };

  const resetButton = !isMobile && (
    <button
      type="button"
      onClick={resetLayout}
      title="Réinitialiser la disposition"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 transition hover:bg-white/[0.08] hover:text-white"
    >
      <RotateCcw size={13} />
    </button>
  );

  // Deux colonnes de cartes sur tablette portrait, une seule sur téléphone.
  const mobileColumns = isPhone ? 1 : 2;
  const mobileWidth =
    typeof window !== 'undefined'
      ? mobileColumns === 1
        ? window.innerWidth - (mockup ? 32 : 24)
        : Math.max(220, (window.innerWidth - (mockup ? 32 : 24) - 12) / 2)
      : 360;

  return (
    <div
      className={`orion-mobile relative flex min-h-0 flex-1 flex-col pb-3 ${
        mockup ? 'px-4' : 'px-3'
      } ${isMobile ? 'overflow-y-auto' : 'lg:overflow-hidden'}`}
    >
      {mockup ? (
        <div className="mb-1.5 mt-1 flex h-[50px] shrink-0 items-center gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-[9px] font-extrabold tracking-[1.5px] text-[#a6a8c7]">
              ÉNERGIE · {APARTMENT_NAME.toUpperCase()} {APARTMENT_REF}
            </div>
            <h1 className="mt-[3px] text-[18px] font-bold tracking-[-0.3px]">Consommation mesurée</h1>
          </div>
          <span className="hidden text-[9px] text-slate-500 xl:inline">
            Poignées droite/bas pour redimensionner
          </span>
          {resetButton}
        </div>
      ) : (
        <div className="flex h-9 shrink-0 items-center gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Énergie</h2>
          <span className="hidden text-[9px] text-slate-500 xl:inline">
            Poignées droite/bas pour redimensionner
          </span>
          <div className="ml-auto">{resetButton}</div>
        </div>
      )}

      <div className="grid shrink-0 grid-cols-2 gap-2 md:grid-cols-4 lg:flex lg:gap-2.5">
        <Stat
          label="Puissance actuelle"
          value={formatWatts(nowWatts)}
          sub={`${plugs.filter((d) => d.on).length}/${plugs.length} prises allumées`}
          tone="text-sky-300"
        />
        <Stat
          label={`Consommé · ${period.label}`}
          value={formatEnergy(kwh)}
          sub={
            partial
              ? `relevés sur ${formatDuration(measuredMs)} / ${period.label}`
              : 'd’après l’historique relevé'
          }
          tone={partial ? 'text-amber-200' : 'text-white'}
        />
        <Stat
          label={`Coût estimé · ${period.label}`}
          value={formatCost(kwh)}
          sub={`à ${String(ELECTRICITY_PRICE_PER_KWH).replace('.', ',')} €/kWh`}
          tone="text-amber-300"
        />
        <Stat label={`Pic · ${period.label}`} value={points.length ? formatWatts(peak) : '—'} sub="puissance maximale relevée" />
      </div>

      {isMobile ? (
        <div className="mt-2.5 pb-3">
          <div
            className={`grid gap-3 ${
              mobileColumns === 2 ? 'grid-cols-2 items-start' : 'grid-cols-1'
            }`}
          >
            {widgets.map((widget) => (
              <WidgetCard
                key={widget.id}
                widget={widget}
                types={ENERGY_WIDGET_TYPES}
                rect={{ width: mobileWidth }}
                mobile
                locked
                bodyProps={{ energy }}
              />
            ))}
          </div>
        </div>
      ) : (
        <EnergyGrid energy={energy} />
      )}

      <DeviceOverlay />
    </div>
  );
}
