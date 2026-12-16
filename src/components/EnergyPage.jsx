import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, LockOpen, RotateCcw } from 'lucide-react';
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
  estimateConsumption,
  formatCost,
  formatEnergy,
  formatWatts,
} from '../data/energy';
import { useIsMobile, useIsPhone } from '../hooks/useMediaQuery';
import { PERIODS, analyse, formatDuration, useNow } from './energy/energyUtils';

function Stat({ label, value, sub, tone = 'text-white', onClick }) {
  const content = (
    <>
      <p className="truncate text-[9px] uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-0.5 truncate font-display text-xl font-bold tabular-nums ${tone}`}>{value}</p>
      <p className="truncate text-[10px] text-slate-500">{sub}</p>
    </>
  );
  const className =
    'orion-tile min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2.5';
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${className} text-left transition-colors hover:border-white/25 hover:bg-white/[0.05] active:scale-[0.995]`}
      >
        {content}
      </button>
    );
  }
  return <div className={className}>{content}</div>;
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
  const setPage = useLayoutStore((s) => s.setPage);
  const mockup = useLayoutStore((s) => s.theme) === 'mockup';
  const widgets = useEnergyLayoutStore((s) => s.widgets);
  const resetLayout = useEnergyLayoutStore((s) => s.resetLayout);
  const locked = useEnergyLayoutStore((s) => s.locked);
  const toggleLocked = useEnergyLayoutStore((s) => s.toggleLocked);
  const isMobile = useIsMobile();
  const isPhone = useIsPhone();
  const [periodId, setPeriodId] = useState('6h');
  const [move, setMove] = useState(null); // { id, dx, dy, overId } pendant un glisser-déposer
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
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
  // Puissance mesurée (prises) + estimation des équipements non instrumentés
  // (lumières, Alexa) + socle : sert au total du logement et à la carte Par pièce.
  const estimate = useMemo(() => estimateConsumption(devices), [devices]);
  const nowWatts = estimate.measuredW;

  const from = now - period.ms;
  const points = useMemo(() => samples.filter(([t]) => t >= from), [samples, from]);
  const { segments, kwh, peak, gaps, measuredMs } = useMemo(() => analyse(points), [points]);
  const coverage = period.ms ? Math.min(1, measuredMs / period.ms) : 0;
  const partial = points.length > 1 && coverage < 0.9;
  const firstSample = samples[0]?.[0];
  // La cave et les groupes non mesurés (multiprise estimée du meuble TV) sont
  // des charges fixes : on les ajoute au prorata de la fenêtre réellement
  // relevée pour que le total et le coût restent justes.
  const estimatedKwh =
    (estimate.fixedW + (estimate.groupEstimatedW ?? 0)) * (measuredMs / 3_600_000) / 1000;
  const displayKwh = kwh + estimatedKwh;
  const counterKwh = plugs.reduce((sum, d) => sum + (d.energyKwh || 0), 0);
  const maxPlug = Math.max(1, ...plugs.map((d) => (d.on ? d.watts || 0 : 0)));

  // La fiche détaillée d'un équipement n'existe que sur la page Maison :
  // depuis Énergie, on ouvre la sélection puis on bascule sur l'accueil.
  const openDevice = (id) => {
    selectDevice(id);
    setPage('home');
  };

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
    selectDevice: openDevice,
    toggleDevice,
    byRoom: estimate.byRoom,
    counterKwh,
    estimate,
    samples,
  };

  const resetButton = (
    <button
      type="button"
      onClick={resetLayout}
      title="Réinitialiser la disposition"
      aria-label="Réinitialiser la disposition"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 transition hover:bg-white/[0.08] hover:text-white"
    >
      <RotateCcw size={13} />
    </button>
  );

  const showToast = (message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 1900);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const lockButton = (
    <button
      type="button"
      onClick={() => {
        toggleLocked();
        showToast(locked ? 'Positions déverrouillées' : 'Positions verrouillées');
      }}
      aria-pressed={locked}
      aria-label={
        locked ? 'Déverrouiller les positions des widgets' : 'Verrouiller les positions des widgets'
      }
      title={locked ? 'Déverrouiller les positions' : 'Verrouiller les positions'}
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition active:scale-95 ${
        locked
          ? 'border-amber-400/40 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
          : 'border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-white'
      }`}
    >
      {locked ? <Lock size={13} aria-hidden="true" /> : <LockOpen size={13} aria-hidden="true" />}
    </button>
  );

  /* ───── Glisser-déposer (mobile) : échange la place de deux widgets ───── */
  const onMoveStart = (e, id) => {
    if (locked) return;
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    let overId = null;
    setMove({ id, dx: 0, dy: 0, overId: null });

    const onPointerMove = (ev) => {
      const target = document
        .elementsFromPoint(ev.clientX, ev.clientY)
        .map((el) => el.closest?.('[data-widget-id]'))
        .find((el) => el && el.dataset.widgetId !== id);
      overId = target?.dataset.widgetId ?? null;
      setMove({ id, dx: ev.clientX - startX, dy: ev.clientY - startY, overId });
    };
    const end = () => {
      handle.removeEventListener('pointermove', onPointerMove);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      if (overId) {
        useEnergyLayoutStore.getState().moveWidgetTo(id, overId);
        showToast('Widget déplacé · disposition enregistrée');
      }
      setMove(null);
    };
    handle.addEventListener('pointermove', onPointerMove);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };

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
      className={`orion-mobile orion-scroll relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pb-3 ${
        mockup ? 'px-4' : 'px-3'
      }`}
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
            {locked
              ? 'Positions verrouillées · déverrouillez pour déplacer'
              : 'Glissez ⠿ pour placer · poignées droite/bas pour redimensionner'}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {lockButton}
            {resetButton}
          </div>
        </div>
      ) : (
        <div className="flex h-9 shrink-0 items-center gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Énergie</h2>
          <span className="hidden text-[9px] text-slate-500 xl:inline">
            {locked
              ? 'Positions verrouillées · déverrouillez pour déplacer'
              : 'Glissez ⠿ pour placer · poignées droite/bas pour redimensionner'}
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            {lockButton}
            {resetButton}
          </div>
        </div>
      )}

      <div className="grid shrink-0 grid-cols-2 gap-2 md:grid-cols-3 lg:flex lg:gap-2.5">
        <Stat
          label="Puissance actuelle"
          value={formatWatts(nowWatts)}
          sub={`${plugs.filter((d) => d.on).length}/${plugs.length} prises allumées`}
          tone="text-sky-300"
        />
        <Stat
          label="Total estimé"
          value={formatWatts(estimate.totalW)}
          sub={`dont ${formatWatts(estimate.estimatedW)} estimés`}
          tone="text-emerald-300"
        />
        <Stat
          label={`Consommé · ${period.label}`}
          value={formatEnergy(displayKwh)}
          sub={
            partial
              ? `relevés sur ${formatDuration(measuredMs)} / ${period.label} · + charges estimées`
              : 'relevés + cave et groupes estimés'
          }
          tone={partial ? 'text-amber-200' : 'text-white'}
        />
        <Stat
          label={`Coût estimé · ${period.label}`}
          value={formatCost(displayKwh)}
          sub={`à ${String(ELECTRICITY_PRICE_PER_KWH).replace('.', ',')} €/kWh`}
          tone="text-amber-300"
        />
        <Stat
          label="Cave à vin · fixe"
          value={`${formatEnergy(estimate.fixedKwhPerDay)}/j`}
          sub={`≈ ${formatWatts(estimate.fixedW)} en continu · ouvrir la fiche 3D`}
          tone="text-slate-300"
          onClick={() => openDevice('cave-a-vin')}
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
                positionLocked={locked}
                bodyProps={{ energy }}
                moving={move?.id === widget.id}
                moveOffset={move?.id === widget.id ? { x: move.dx, y: move.dy } : null}
                dropTarget={Boolean(move && move.overId === widget.id)}
                onMoveStart={locked ? undefined : (e) => onMoveStart(e, widget.id)}
              />
            ))}
          </div>
        </div>
      ) : (
        <EnergyGrid energy={energy} />
      )}

      <div
        role="status"
        aria-live="polite"
        className={`orion-toast pointer-events-none fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 rounded-xl border border-white/15 bg-[var(--orion-card-from)] px-4 py-2.5 text-[11px] shadow-2xl transition ${
          toast ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
        }`}
      >
        {toast}
      </div>
    </div>
  );
}
