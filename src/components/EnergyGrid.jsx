import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import WidgetCard from './widgets/WidgetCard';
import { ENERGY_WIDGET_TYPES } from '../data/energyWidgets';
import useEnergyLayoutStore from '../store/useEnergyLayoutStore';
import {
  COLS,
  clamp,
  computeFullMetrics,
  fitsWith,
  gridDensity,
  pack,
  placementRect,
} from '../layout/widgetLayout';

const PROBE_HEIGHT = 100000;
const MAX_WIDGET_ROWS = 80;

/**
 * Grille de la page Énergie : même moteur que les widgets de la page Maison
 * (auto-pack dans une région pleine largeur, resize largeur/hauteur).
 *
 * La hauteur de la scène s'adapte : elle remplit l'espace disponible, puis
 * grandit si l'utilisateur agrandit une carte. La page défile alors, au lieu de
 * refuser l'agrandissement ou de masquer une carte.
 */
export default function EnergyGrid({ energy }) {
  const widgets = useEnergyLayoutStore((s) => s.widgets);
  const stageRef = useRef(null);
  const [frame, setFrame] = useState({ w: 0, availableH: 0 });
  const [resizing, setResizing] = useState(null);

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

  const layout = useMemo(() => {
    if (!frame.w || !frame.availableH) return null;
    const density = gridDensity(frame.availableH);
    // Sonde très haute : donne la hauteur naturelle de la disposition, puis
    // sert de référence pour valider un redimensionnement (on peut dépasser la
    // hauteur de l'écran, la page défilera).
    const probe = computeFullMetrics({ width: frame.w, height: PROBE_HEIGHT, ...density });
    const natural = pack(widgets, probe, ENERGY_WIDGET_TYPES, true);
    const naturalBottom = natural.placements.reduce(
      (max, p) => Math.max(max, (p.row + p.rows) * probe.right.row - probe.right.gap),
      0
    );
    const height = Math.max(frame.availableH, naturalBottom);
    const metrics = computeFullMetrics({ width: frame.w, height, ...density });
    const packed = pack(widgets, metrics, ENERGY_WIDGET_TYPES, true, { fill: true });
    return { metrics, packed, probe, height };
  }, [widgets, frame]);

  const metrics = layout?.metrics ?? null;
  const packed = layout?.packed ?? null;
  const probe = layout?.probe ?? null;

  const placedById = useMemo(
    () => new Map((packed?.placements ?? []).map((p) => [p.widget.id, p])),
    [packed]
  );

  const resizeStep = useCallback(
    (id, key, next) => {
      const store = useEnergyLayoutStore.getState();
      if (!probe) return false;
      // Une hauteur choisie à la main doit être respectée telle quelle : sans
      // `hLocked`, le moteur la réduit à l'échelle du palier et le glissement
      // ne change rien à l'écran.
      const patch = key === 'h' ? { h: next, hLocked: true } : { w: next };
      if (!fitsWith(store.widgets, id, patch, probe, ENERGY_WIDGET_TYPES)) {
        return false;
      }
      store.updateWidget(id, patch);
      return true;
    },
    [probe]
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
    const hi = axis === 'w' ? COLS : MAX_WIDGET_ROWS;
    const startX = e.clientX;
    const startY = e.clientY;
    let cur = start;
    setResizing(id);

    const move = (ev) => {
      const delta = axis === 'w' ? ev.clientX - startX : ev.clientY - startY;
      const target = clamp(start + Math.round(delta / unit), lo, hi);
      while (cur !== target) {
        const next = cur + Math.sign(target - cur);
        if (resizeStep(id, key, next)) cur = next;
        else break;
      }
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      setResizing(null);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };

  const onResizeKey = (e, id, axis) => {
    const dir = (axis === 'w' ? { ArrowRight: 1, ArrowLeft: -1 } : { ArrowDown: 1, ArrowUp: -1 })[
      e.key
    ];
    const p = placedById.get(id);
    if (!dir || !p) return;
    e.preventDefault();
    const cur = axis === 'w' ? p.span : p.rows;
    const lo = axis === 'w' ? p.minSpan : p.minRows;
    const hi = axis === 'w' ? COLS : MAX_WIDGET_ROWS;
    const next = cur + dir;
    if (next < lo || next > hi || !resizeStep(id, axis === 'w' ? 'w' : 'h', next)) {
      setResizing(id);
      setTimeout(() => setResizing(null), 400);
    }
  };

  const hiddenCount = packed ? widgets.length - packed.placements.length : 0;

  return (
    <div
      ref={stageRef}
      className="relative mt-2.5 min-h-0 shrink-0"
      style={{ height: layout?.height ?? 0 }}
    >
      {metrics &&
        packed?.placements.map((p) => (
          <WidgetCard
            key={p.widget.id}
            widget={p.widget}
            types={ENERGY_WIDGET_TYPES}
            rect={placementRect(p, metrics)}
            state={resizing === p.widget.id ? 'active' : null}
            locked
            bodyProps={{ energy }}
            onResizeStart={(e, axis) => onResizeStart(e, p.widget.id, axis)}
            onResizeKey={(e, axis) => onResizeKey(e, p.widget.id, axis)}
          />
        ))}
      {hiddenCount > 0 && (
        <p className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[10px] text-amber-200">
          {hiddenCount} carte{hiddenCount > 1 ? 's' : ''} masquée
          {hiddenCount > 1 ? 's' : ''} : agrandissez la zone ou réduisez une carte.
        </p>
      )}
    </div>
  );
}
