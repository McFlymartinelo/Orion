import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import FloorPlanPanel from './FloorPlanPanel';
import MockupHero from './mockup/MockupHero';
import MockupIntro from './mockup/MockupIntro';
import DeviceOverlay from './DeviceOverlay';
import WidgetCard from './widgets/WidgetCard';
import { CatalogModal, ConfigModal } from './widgets/WidgetModals';
import { DROP_PRIORITY, WIDGET_TYPES } from '../data/widgetCatalog';
import { APARTMENT_NAME, APARTMENT_REF } from '../data/mockData';
import { useIsMobile, useIsPhone } from '../hooks/useMediaQuery';
import useLayoutStore, { DEFAULT_HERO_FRAC } from '../store/useLayoutStore';
import {
  COLS,
  SPLITTER_W,
  canAddAny,
  clamp,
  clampHeroWidth,
  computeMetrics,
  fitsWith,
  freeRect,
  gridDensity,
  heroBounds,
  pack,
  placementRect,
} from '../layout/widgetLayout';

/** Hauteur fixe du plan (selon le thème) : seule sa largeur varie (séparateur). */
const HERO_H = { orion: 430, mockup: 410 };
const SPLIT_STEP = 4;

/**
 * Widgets réellement affichés pour une géométrie donnée. Si tout ne tient pas,
 * on retire d'abord les widgets du bas (voir DROP_PRIORITY) avant de laisser le
 * moteur masquer le reste. Les widgets retirés restent dans la disposition et
 * réapparaissent dès que l'écran est assez grand.
 */
function fitWidgets(widgets, metrics) {
  if (!metrics || pack(widgets, metrics, WIDGET_TYPES).ok) return widgets;
  let list = widgets;
  for (const type of DROP_PRIORITY) {
    if (!list.some((w) => w.type === type)) continue;
    list = list.filter((w) => w.type !== type);
    if (pack(list, metrics, WIDGET_TYPES).ok) return list;
  }
  return list;
}

/**
 * Tableau de bord : plan 2D/3D à hauteur fixe + widgets répartis dans l'espace en « L »
 * (à droite du plan, puis en dessous). Tout tient dans la zone visible, sans défilement.
 */
export default function Dashboard() {
  const stageRef = useRef(null);
  const toastTimer = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [drag, setDrag] = useState(null); // { id, blocked }
  const [split, setSplit] = useState(null); // { blocked }
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [configId, setConfigId] = useState(null);
  const [toast, setToast] = useState('');
  const [move, setMove] = useState(null); // { id, dx, dy, overId } pendant un glisser-déposer
  const isMobile = useIsMobile();
  const isPhone = useIsPhone();
  // Palier « tablette » : disposition compacte avec plan étroit, colonne
  // Éclairage haute et bande basse. Le web/PC garde la disposition large.
  const compactBoard =
    !isMobile && typeof window !== 'undefined' && window.innerWidth < 1600;

  const widgets = useLayoutStore((s) => s.widgets);
  const heroFrac = useLayoutStore((s) => s.heroFrac);
  const mockup = useLayoutStore((s) => s.theme) === 'mockup';
  // Ultrawide (21:9, 32:9…) : le plan prend toute la hauteur à gauche, les
  // widgets s'organisent sur plusieurs colonnes à droite.
  const ultrawide = Boolean(size.w && size.h && size.w >= 2400 && size.w / size.h >= 2.05);
  // Le plan grandit avec la hauteur disponible, sans prendre toute la place des widgets.
  // Plafond plus haut sur PC : le plan profite de la hauteur des grands écrans.
  const heroH = size.h
    ? compactBoard
      ? // Tablette : hauteur fixe (plan + colonne Éclairage), la bande basse
        // garde ~124 px pour les quatre cartes.
        Math.min(480, Math.max(300, size.h - 124))
      : ultrawide
        ? size.h
        : Math.round(Math.max(HERO_H[mockup ? 'mockup' : 'orion'] * 0.9, Math.min(760, size.h * 0.58)))
    : HERO_H[mockup ? 'mockup' : 'orion'];
  // Lignes / gouttières plus généreuses quand l'écran est grand (PC, 1440p…).
  // En web/PC on élargit aussi la gouttière pour bien séparer les cartes en
  // haut et en bas ; la tablette conserve sa densité compacte.
  const density = useMemo(
    () => gridDensity(size.h, !compactBoard),
    [size.h, compactBoard]
  );

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 1900);
  }, []);
  const resetLayout = () => {
    useLayoutStore.getState().resetLayout();
    showToast('Disposition par défaut restaurée');
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // Taille de la scène (zone sous la barre d'outils).
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isMobile]);

  // Le plan garde une largeur raisonnable par rapport à sa hauteur : le reste
  // de la largeur profite aux widgets au lieu d'étirer le plan.
  const maxPlanW = Math.round(heroH * (ultrawide ? 1.05 : 2.1));
  const heroW = size.w ? clampHeroWidth(size.w, heroFrac, maxPlanW) : 0;
  const heroPct = size.w
    ? (() => {
        const b = heroBounds(size.w, maxPlanW);
        return {
          min: Math.round((b.min / size.w) * 100),
          max: Math.round((b.max / size.w) * 100),
        };
      })()
    : { min: 28, max: 75 };
  const metrics = useMemo(
    () =>
      !isMobile && size.w
        ? computeMetrics({
            width: size.w,
            height: size.h,
            heroW,
            heroH,
            rightHeight: compactBoard ? heroH : size.h,
            ...density,
          })
        : null,
    [isMobile, size.w, size.h, heroW, heroH, compactBoard, density]
  );
  // Ce qui tient à l'écran : les widgets du bas sont retirés en priorité.
  const visibleWidgets = useMemo(() => fitWidgets(widgets, metrics), [widgets, metrics]);
  const packed = useMemo(
    () => (metrics ? pack(visibleWidgets, metrics, WIDGET_TYPES, true) : null),
    [visibleWidgets, metrics]
  );
  const placedById = useMemo(
    () => new Map((packed?.placements ?? []).map((p) => [p.widget.id, p])),
    [packed]
  );
  const hiddenCount = packed ? widgets.length - packed.placements.length : 0;
  const fits = Boolean(packed?.ok);
  const free = fits ? freeRect(packed.occ, metrics, WIDGET_TYPES) : null;
  const canAdd = useMemo(
    () => fits && canAddAny(visibleWidgets, metrics, WIDGET_TYPES),
    [fits, visibleWidgets, metrics]
  );

  /* ───── Redimensionnement d'un widget (largeur / hauteur) ───── */
  const resizeStep = useCallback(
    (id, key, next) => {
      const store = useLayoutStore.getState();
      const list = fitWidgets(store.widgets, metrics);
      // Largeur à la main : libère la colonne imposée. Hauteur à la main :
      // on la verrouille pour qu'elle ne soit plus réduite sur petit écran.
      const patch =
        key === 'w' ? { w: next, col: undefined } : { h: next, hLocked: true };
      if (!fitsWith(list, id, patch, metrics, WIDGET_TYPES)) return false;
      store.updateWidget(id, patch);
      return true;
    },
    [metrics]
  );

  const onResizeStart = (e, id, axis) => {
    if (e.button !== undefined && e.button !== 0) return;
    const p = placedById.get(id);
    if (!p) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);

    const key = axis === 'w' ? 'w' : 'h';
    const unit = axis === 'w' ? metrics[p.region].cw + metrics[p.region].gap : metrics[p.region].row;
    const start = axis === 'w' ? p.span : p.rows;
    const lo = axis === 'w' ? p.minSpan : p.minRows;
    const hi = axis === 'w' ? COLS : metrics[p.region].rows;
    const startX = e.clientX;
    const startY = e.clientY;
    let cur = start;
    setDrag({ id, blocked: false });

    const move = (ev) => {
      const delta = axis === 'w' ? ev.clientX - startX : ev.clientY - startY;
      const target = clamp(start + Math.round(delta / unit), lo, hi);
      let blocked = false;
      // On avance pas à pas : on s'arrête à la dernière taille qui tient encore à l'écran.
      while (cur !== target) {
        const next = cur + Math.sign(target - cur);
        if (resizeStep(id, key, next)) cur = next;
        else {
          blocked = true;
          break;
        }
      }
      setDrag({ id, blocked });
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      setDrag(null);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };

  const onResizeKey = (e, id, axis) => {
    const dir = (axis === 'w' ? { ArrowRight: 1, ArrowLeft: -1 } : { ArrowDown: 1, ArrowUp: -1 })[e.key];
    const p = placedById.get(id);
    if (!dir || !p) return;
    e.preventDefault();
    const cur = axis === 'w' ? p.span : p.rows;
    const lo = axis === 'w' ? p.minSpan : p.minRows;
    const hi = axis === 'w' ? COLS : metrics[p.region].rows;
    const next = cur + dir;
    if (next < lo || next > hi || !resizeStep(id, axis === 'w' ? 'w' : 'h', next)) {
      setDrag({ id, blocked: true });
      setTimeout(() => setDrag(null), 500);
      showToast('Taille limite pour l’espace disponible');
    }
  };

  /* ───── Glisser-déposer : échange la place de deux widgets ───── */
  const onMoveStart = (e, id) => {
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
        useLayoutStore.getState().swapWidgets(id, overId);
        showToast('Widget déplacé · disposition enregistrée');
      }
      setMove(null);
    };
    handle.addEventListener('pointermove', onPointerMove);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };

  /* ───── Séparateur plan / widgets ───── */
  const moveHero = (target) => {
    const width = size.w;
    const { min, max } = heroBounds(width, maxPlanW);
    const goal = clamp(Math.round(target), min, max);
    const store = useLayoutStore.getState();
    const metricsAt = (w) =>
      computeMetrics({
        width,
        height: size.h,
        heroW: w,
        heroH,
        rightHeight: compactBoard ? heroH : size.h,
        ...density,
      });
    let cur = clampHeroWidth(width, store.heroFrac, maxPlanW);
    const fitsAt = (w) => {
      const m = metricsAt(w);
      return pack(fitWidgets(store.widgets, m), m, WIDGET_TYPES).ok;
    };
    const validate = fitsAt(cur);
    let blocked = false;
    while (cur !== goal) {
      const next = cur + Math.sign(goal - cur) * Math.min(SPLIT_STEP, Math.abs(goal - cur));
      if (!validate || fitsAt(next)) cur = next;
      else {
        blocked = true;
        break;
      }
    }
    store.setHeroFrac(cur / width);
    setSplit((s) => (s ? { blocked } : s));
  };

  const onSplitDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setSplit({ blocked: false });
  };
  const onSplitMove = (e) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    moveHero(e.clientX - stageRef.current.getBoundingClientRect().left - SPLITTER_W / 2);
  };
  const onSplitUp = () => setSplit(null);
  const onSplitKey = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      moveHero(heroW + (e.key === 'ArrowLeft' ? -24 : 24));
    } else if (e.key === 'Home') {
      e.preventDefault();
      moveHero(DEFAULT_HERO_FRAC * size.w);
    }
  };

  /* ───── Ajout / retrait / réglage ───── */
  const addWidget = (candidate) => {
    if (!candidate) return;
    useLayoutStore.getState().addWidget(candidate);
    setCatalogOpen(false);
    const reduced = candidate.w != null || candidate.h != null;
    showToast(`${WIDGET_TYPES[candidate.type].name} ajouté${reduced ? ' · taille adaptée à l’espace' : ''}`);
  };
  const removeWidget = (id) => {
    const widget = widgets.find((w) => w.id === id);
    useLayoutStore.getState().removeWidget(id);
    setConfigId(null);
    if (widget) showToast(`${WIDGET_TYPES[widget.type].name} retiré · les autres widgets se réorganisent`);
  };
  const configWidget = widgets.find((w) => w.id === configId);

  const catalogModal = catalogOpen ? (
    <CatalogModal
      widgets={widgets}
      metrics={metrics}
      mobile={isMobile}
      onAdd={addWidget}
      onClose={() => setCatalogOpen(false)}
    />
  ) : null;

  const configModal = configWidget ? (
    <ConfigModal
      widget={configWidget}
      onChangeRoom={(room) => useLayoutStore.getState().updateWidget(configWidget.id, { room })}
      onRemove={() => removeWidget(configWidget.id)}
      onClose={() => setConfigId(null)}
    />
  ) : null;

  const toastNode = (
    <div
      role="status"
      aria-live="polite"
      className={`orion-toast pointer-events-none absolute bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-xl border border-white/15 bg-[var(--orion-card-from)] px-4 py-2.5 text-[11px] shadow-2xl transition ${
        toast ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
      }`}
    >
      {toast}
    </div>
  );

  /* ───── Téléphone / tablette portrait : plan + widgets empilés, la page défile ───── */
  if (isMobile) {
    // Une colonne sur téléphone, deux sur tablette tenue en portrait.
    const columns = isPhone ? 1 : 2;
    const available =
      size.w || (typeof window !== 'undefined' ? window.innerWidth - (mockup ? 32 : 24) : 360);
    const mobileWidth = columns === 1 ? available : Math.max(220, (available - 12) / 2);
    return (
      <div className="orion-mobile relative flex min-h-0 flex-1 flex-col px-3 pb-2">
        <div className="flex shrink-0 items-center gap-2 py-1.5">
          <div className="min-w-0">
            <p className="truncate text-[9px] font-extrabold tracking-[1.5px] text-[#a6a8c7]">
              TABLEAU DE BORD · {APARTMENT_NAME.toUpperCase()} {APARTMENT_REF}
            </p>
            <h1 className="truncate text-[15px] font-bold tracking-[-0.2px]">La maison, en un regard</h1>
          </div>
          <button
            type="button"
            onClick={resetLayout}
            title="Réinitialiser la disposition"
            aria-label="Réinitialiser la disposition"
            className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-400 transition active:scale-95"
          >
            <RotateCcw size={14} />
          </button>
          <button
            type="button"
            onClick={() => setCatalogOpen(true)}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-sky-400/50 bg-sky-400/10 px-3 py-2 text-[11px] font-semibold text-sky-100 transition active:scale-95"
          >
            <Plus size={14} />
            Ajouter
          </button>
        </div>

        <div ref={stageRef} className="orion-scroll min-h-0 flex-1 space-y-3 overflow-y-auto pb-5 pt-1">
          <div
            className="relative w-full overflow-hidden"
            style={{ height: isPhone ? 'clamp(200px, 52dvh, 460px)' : 'clamp(300px, 42dvh, 520px)' }}
          >
            <FloorPlanPanel />
          </div>

          <div className={`grid gap-3 ${columns === 2 ? 'grid-cols-2 items-start' : 'grid-cols-1'}`}>
            {widgets.map((widget) => (
              <WidgetCard
                key={widget.id}
                widget={widget}
                rect={{ width: mobileWidth }}
                mobile
                moving={move?.id === widget.id}
                moveOffset={move?.id === widget.id ? { x: move.dx, y: move.dy } : null}
                dropTarget={Boolean(move && move.overId === widget.id)}
                onMoveStart={(e) => onMoveStart(e, widget.id)}
                onConfigure={() => setConfigId(widget.id)}
                onRemove={() => removeWidget(widget.id)}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCatalogOpen(true)}
            className="orion-addslot flex h-24 w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-dashed border-white/20 bg-white/[0.02] text-[12px] text-slate-400 active:border-sky-400/60 active:bg-sky-400/5"
          >
            <span className="orion-addslot-plus flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/5">
              <Plus size={16} />
            </span>
            Ajouter un widget
          </button>
        </div>

        <DeviceOverlay />
        {catalogModal}
        {configModal}
        {toastNode}
      </div>
    );
  }

  return (
    <div
      className={`relative flex min-h-0 flex-1 flex-col pb-3 ${mockup ? 'px-4' : 'px-3'} ${
        compactBoard ? 'orion-compact' : ''
      }`}
    >
      {mockup ? (
        <MockupIntro
          canAdd={canAdd}
          hiddenCount={hiddenCount}
          onAdd={() => setCatalogOpen(true)}
          onReset={resetLayout}
        />
      ) : (
        <div className="flex h-9 shrink-0 items-center gap-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Tableau de bord</h2>
          {hiddenCount > 0 && (
            <span className="rounded-full border border-amber-400/40 px-2.5 py-0.5 text-[10px] text-amber-200">
              {hiddenCount} widget{hiddenCount > 1 ? 's' : ''} masqué{hiddenCount > 1 ? 's' : ''} : écran trop petit
            </span>
          )}
          <button
            type="button"
            onClick={resetLayout}
            title="Réinitialiser la disposition"
            aria-label="Réinitialiser la disposition"
            className="ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 transition hover:bg-white/[0.08] hover:text-white"
          >
            <RotateCcw size={13} />
          </button>
          <button
            type="button"
            onClick={() => setCatalogOpen(true)}
            disabled={!canAdd}
            title={canAdd ? 'Ajouter un widget' : 'Plus de place : réduisez ou retirez un widget'}
            className="flex items-center gap-1.5 rounded-full border border-sky-400/50 bg-sky-400/10 px-3.5 py-1.5 text-[11px] font-semibold text-sky-100 transition hover:enabled:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-40 disabled:grayscale"
          >
            <Plus size={13} />
            Ajouter
          </button>
        </div>
      )}

      <div ref={stageRef} className="relative min-h-0 flex-1">
        {metrics && (
          <>
            <div className="absolute left-0 top-0" style={{ width: heroW, height: heroH }}>
              {mockup ? <MockupHero /> : <FloorPlanPanel />}
            </div>

            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Largeur du plan et des widgets"
              aria-valuemin={heroPct.min}
              aria-valuemax={heroPct.max}
              aria-valuenow={Math.round((100 * heroW) / size.w)}
              tabIndex={0}
              title="Glisser pour redimensionner · double-clic pour réinitialiser"
              onPointerDown={onSplitDown}
              onPointerMove={onSplitMove}
              onPointerUp={onSplitUp}
              onPointerCancel={onSplitUp}
              onKeyDown={onSplitKey}
              onDoubleClick={() => moveHero(DEFAULT_HERO_FRAC * size.w)}
              className="group absolute top-0 z-10 flex cursor-col-resize touch-none items-center justify-center"
              style={{ left: heroW, width: SPLITTER_W, height: heroH }}
            >
              <span
                className={`w-[3px] rounded-full transition-all ${
                  split?.blocked
                    ? 'h-[90px] bg-rose-400'
                    : split
                      ? mockup
                        ? 'h-[90px] bg-gradient-to-b from-[#54d7f0] to-[#e866bd] shadow-[0_0_12px_#8e6ccc88]'
                        : 'h-[90px] bg-sky-400'
                      : mockup
                        ? 'h-[60px] bg-[#8270aa88] group-hover:h-[90px] group-hover:bg-gradient-to-b group-hover:from-[#54d7f0] group-hover:to-[#e866bd] group-hover:shadow-[0_0_12px_#8e6ccc88]'
                        : 'h-[60px] bg-slate-500/60 group-hover:h-[90px] group-hover:bg-sky-400'
                }`}
              />
              {mockup && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-[3px] top-[calc(50%-20px)] flex h-10 w-5 items-center justify-center rounded-[7px] border border-[#ffffff22] bg-[#19182d] text-[13px] text-[#bfc5dc]"
                >
                  ⋮
                </span>
              )}
            </div>

            {visibleWidgets.map((widget) => {
              const p = placedById.get(widget.id);
              if (!p) return null;
              const active = drag?.id === widget.id;
              return (
                <WidgetCard
                  key={widget.id}
                  widget={widget}
                  rect={placementRect(p, metrics)}
                  state={active ? (drag.blocked ? 'blocked' : 'active') : drag || split ? 'frozen' : null}
                  moving={move?.id === widget.id}
                  moveOffset={move?.id === widget.id ? { x: move.dx, y: move.dy } : null}
                  dropTarget={Boolean(move && move.overId === widget.id)}
                  onMoveStart={(e) => onMoveStart(e, widget.id)}
                  onConfigure={() => setConfigId(widget.id)}
                  onRemove={() => removeWidget(widget.id)}
                  onResizeStart={(e, axis) => onResizeStart(e, widget.id, axis)}
                  onResizeKey={(e, axis) => onResizeKey(e, widget.id, axis)}
                />
              );
            })}

            {free && (
              <button
                type="button"
                onClick={() => setCatalogOpen(true)}
                aria-label="Ajouter un widget"
                className={`orion-addslot absolute flex flex-col items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-dashed border-white/20 bg-white/[0.02] text-[11px] text-slate-400 hover:border-sky-400/60 hover:bg-sky-400/5 hover:text-sky-100 ${
                  drag || split ? '' : 'transition-[left,top,width,height] duration-200'
                }`}
                style={placementRect({ ...free }, metrics)}
              >
                <span className="orion-addslot-plus flex h-6 w-6 items-center justify-center rounded-lg border border-white/20 bg-white/5">
                  <Plus size={14} />
                </span>
                Ajouter un widget
              </button>
            )}
          </>
        )}
      </div>

      <DeviceOverlay />
      {catalogModal}
      {configModal}
      {toastNode}
    </div>
  );
}
