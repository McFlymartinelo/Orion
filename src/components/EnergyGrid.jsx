import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import WidgetCard from './widgets/WidgetCard';
import { ENERGY_WIDGET_TYPES } from '../data/energyWidgets';
import useEnergyLayoutStore from '../store/useEnergyLayoutStore';
import {
  ENERGY_COLS,
  MAX_ENERGY_ROWS,
  moveWidget,
  resizeWidget,
  snapCell,
  widgetRect,
} from '../layout/energyLayout';
import { clamp, computeFullMetrics, gridDensity, rowsFor, spanFor } from '../layout/widgetLayout';

/**
 * Grille libre de la page Énergie.
 *
 * Chaque carte a une position (`x`, `y`) et une taille (`w`, `h`) en cellules.
 * La glisser la pose exactement là où on la lâche ; les cartes qui se trouvent
 * dessous descendent pour lui faire de la place. Le redimensionnement suit le
 * même principe et n'est jamais refusé : la page grandit et défile au besoin.
 */
export default function EnergyGrid({ energy }) {
  const widgets = useEnergyLayoutStore((s) => s.widgets);
  const locked = useEnergyLayoutStore((s) => s.locked);
  const stageRef = useRef(null);
  const toastTimer = useRef(null);
  const dragTimerRef = useRef(null);
  const [frame, setFrame] = useState({ w: 0, availableH: 0 });
  const [resizing, setResizing] = useState(null);
  const [move, setMove] = useState(null); // { id, dx, dy, target, w, h }
  const [toast, setToast] = useState('');

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 1900);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  useEffect(() => () => clearInterval(dragTimerRef.current), []);

  useEffect(() => {
    const el = stageRef.current;
    const page = el?.parentElement;
    if (!el || !page) return undefined;
    const update = () => {
      const w = el.clientWidth;
      const availableH = Math.max(0, Math.round(page.clientHeight - el.offsetTop - 12));
      setFrame((previous) =>
        previous.w === w && previous.availableH === availableH
          ? previous
          : { w, availableH }
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(page);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const density = useMemo(() => gridDensity(frame.availableH), [frame.availableH]);
  const region = useMemo(() => {
    if (!frame.w) return null;
    return computeFullMetrics({ width: frame.w, height: MAX_ENERGY_ROWS * density.row, ...density })
      .right;
  }, [frame.w, density]);

  const rectById = useMemo(
    () => new Map(region ? widgets.map((widget) => [widget.id, widgetRect(region, widget)]) : []),
    [widgets, region]
  );

  const stageHeight = useMemo(() => {
    if (!region) return 0;
    const bottom = widgets.reduce(
      (max, widget) => Math.max(max, (widget.y + widget.h) * region.row - region.gap),
      0
    );
    // Pendant un glisser, la zone de dépôt peut être plus basse que la
    // disposition actuelle : on agrandit la page pour qu'elle reste visible.
    const previewBottom = move?.target
      ? (move.target.y + move.h) * region.row - region.gap
      : 0;
    return Math.max(frame.availableH, Math.round(Math.max(bottom, previewBottom)));
  }, [widgets, region, frame.availableH, move]);

  const limitsOf = useCallback(
    (widget) => {
      if (!region) return null;
      const type = ENERGY_WIDGET_TYPES[widget.type];
      return {
        minW: spanFor(region, type.minW) ?? 1,
        maxW: ENERGY_COLS - widget.x,
        minH: Math.min(rowsFor(type.minH, region.row, region.gap), MAX_ENERGY_ROWS),
      };
    },
    [region]
  );

  /* ───── Glisser-déposer : pose libre sur la grille ───── */
  const onMoveStart = (e, id) => {
    if (locked) return;
    if (e.button !== undefined && e.button !== 0) return;
    const base = useEnergyLayoutStore.getState().widgets;
    const widget = base.find((item) => item.id === id);
    const rect = rectById.get(id);
    const stage = stageRef.current;
    if (!widget || !rect || !stage || !region) return;

    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);

    const stageRect = stage.getBoundingClientRect();
    const offsetX = e.clientX - stageRect.left - rect.left;
    const offsetY = e.clientY - stageRect.top - rect.top;
    const startX = e.clientX;
    const startY = e.clientY;
    const page = stage.parentElement;
    const startScrollTop = page?.scrollTop ?? 0;
    let lastX = e.clientX;
    let lastY = e.clientY;
    let target = { x: widget.x, y: widget.y };
    setMove({ id, dx: 0, dy: 0, target, w: widget.w, h: widget.h });

    const applyTarget = () => {
      const liveStageRect = stage.getBoundingClientRect();
      target = snapCell(
        region,
        {
          left: lastX - offsetX - liveStageRect.left,
          top: lastY - offsetY - liveStageRect.top,
        },
        widget.w
      );
      // Le décalage compense aussi le défilement de la page : la carte reste
      // sous le doigt même quand on approche du bord et que la page défile.
      setMove({
        id,
        dx: lastX - startX,
        dy: lastY - startY + ((page?.scrollTop ?? 0) - startScrollTop),
        target,
        w: widget.w,
        h: widget.h,
      });
    };

    const onPointerMove = (event) => {
      lastX = event.clientX;
      lastY = event.clientY;
      applyTarget();
    };

    // Défilement automatique quand on approche du haut/bas de la page.
    const autoScroll = () => {
      if (!page) return;
      const bounds = page.getBoundingClientRect();
      const edge = 48;
      const step = 12;
      let delta = 0;
      if (lastY > bounds.bottom - edge) delta = step;
      else if (lastY < bounds.top + edge) delta = -step;
      if (!delta) return;
      const before = page.scrollTop;
      page.scrollTop = before + delta;
      if (page.scrollTop !== before) applyTarget();
    };
    const scrollTimer = setInterval(autoScroll, 16);
    dragTimerRef.current = scrollTimer;

    const end = () => {
      clearInterval(scrollTimer);
      dragTimerRef.current = null;
      handle.removeEventListener('pointermove', onPointerMove);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      if (target.x !== widget.x || target.y !== widget.y) {
        useEnergyLayoutStore.getState().setWidgets(moveWidget(base, id, target.x, target.y));
        showToast('Widget déplacé · disposition enregistrée');
      }
      setMove(null);
    };
    handle.addEventListener('pointermove', onPointerMove);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };

  /* ───── Redimensionnement libre (largeur / hauteur) ───── */
  const onResizeStart = (e, id, axis) => {
    if (locked) return;
    if (e.button !== undefined && e.button !== 0) return;
    const base = useEnergyLayoutStore.getState().widgets;
    const widget = base.find((item) => item.id === id);
    const limits = widget ? limitsOf(widget) : null;
    if (!widget || !limits || !region) return;

    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);

    const unit = axis === 'w' ? region.cw + region.gap : region.row;
    const startX = e.clientX;
    const startY = e.clientY;
    const start = axis === 'w' ? widget.w : widget.h;
    const lo = axis === 'w' ? limits.minW : limits.minH;
    const hi = axis === 'w' ? limits.maxW : MAX_ENERGY_ROWS;
    const page = stageRef.current?.parentElement;
    const startScrollTop = page?.scrollTop ?? 0;
    let lastX = e.clientX;
    let lastY = e.clientY;
    let current = start;
    setResizing(id);

    const applyResize = () => {
      // Le défilement de la page compte comme un agrandissement : on peut
      // étirer une carte plus haut que l'écran sans lâcher la poignée.
      const delta =
        axis === 'w'
          ? lastX - startX
          : lastY - startY + ((page?.scrollTop ?? 0) - startScrollTop);
      const next = clamp(start + Math.round(delta / unit), lo, hi);
      if (next === current) return;
      current = next;
      const plan = resizeWidget(base, id, axis === 'w' ? { w: next } : { h: next });
      useEnergyLayoutStore.getState().setWidgets(plan);
    };

    const onPointerMove = (event) => {
      lastX = event.clientX;
      lastY = event.clientY;
      applyResize();
    };

    // Agrandir vers le bas au-delà de l'écran : la page défile avec la poignée.
    const autoScroll = () => {
      if (!page || axis === 'w') return;
      const bounds = page.getBoundingClientRect();
      const edge = 48;
      const step = 12;
      let delta = 0;
      if (lastY > bounds.bottom - edge) delta = step;
      else if (lastY < bounds.top + edge) delta = -step;
      if (!delta) return;
      const before = page.scrollTop;
      page.scrollTop = before + delta;
      if (page.scrollTop !== before) applyResize();
    };
    const scrollTimer = setInterval(autoScroll, 16);
    dragTimerRef.current = scrollTimer;

    const end = () => {
      clearInterval(scrollTimer);
      dragTimerRef.current = null;
      handle.removeEventListener('pointermove', onPointerMove);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      setResizing(null);
    };
    handle.addEventListener('pointermove', onPointerMove);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };

  const onResizeKey = (e, id, axis) => {
    if (locked) return;
    const dir = (axis === 'w' ? { ArrowRight: 1, ArrowLeft: -1 } : { ArrowDown: 1, ArrowUp: -1 })[
      e.key
    ];
    const store = useEnergyLayoutStore.getState();
    const widget = store.widgets.find((item) => item.id === id);
    const limits = widget ? limitsOf(widget) : null;
    if (!dir || !widget || !limits) return;
    e.preventDefault();

    const current = axis === 'w' ? widget.w : widget.h;
    const lo = axis === 'w' ? limits.minW : limits.minH;
    const hi = axis === 'w' ? limits.maxW : MAX_ENERGY_ROWS;
    const next = clamp(current + dir, lo, hi);
    if (next !== current) {
      store.setWidgets(
        resizeWidget(store.widgets, id, axis === 'w' ? { w: next } : { h: next })
      );
    }
  };

  const targetRect =
    move?.target && region
      ? widgetRect(region, { x: move.target.x, y: move.target.y, w: move.w, h: move.h })
      : null;

  return (
    <div
      ref={stageRef}
      className="relative mt-2.5 min-h-0 shrink-0"
      style={{ height: stageHeight }}
    >
      {targetRect && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-2xl border-2 border-dashed border-sky-400/60 bg-sky-400/[0.08]"
          style={{
            left: targetRect.left,
            top: targetRect.top,
            width: targetRect.width,
            height: targetRect.height,
          }}
        />
      )}

      {region &&
        widgets.map((widget) => {
          const rect = rectById.get(widget.id);
          const moving = move?.id === widget.id;
          return (
            <WidgetCard
              key={widget.id}
              widget={widget}
              types={ENERGY_WIDGET_TYPES}
              rect={rect}
              state={
                resizing === widget.id ? 'active' : move ? (moving ? 'active' : 'frozen') : null
              }
              locked
              positionLocked={locked}
              bodyProps={{ energy }}
              moving={moving}
              moveOffset={moving ? { x: move.dx, y: move.dy } : null}
              onMoveStart={(e) => onMoveStart(e, widget.id)}
              onResizeStart={(e, axis) => onResizeStart(e, widget.id, axis)}
              onResizeKey={(e, axis) => onResizeKey(e, widget.id, axis)}
            />
          );
        })}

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
