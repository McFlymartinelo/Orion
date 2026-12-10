import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ENERGY_WIDGET_TYPES } from '../data/energyWidgets';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Les cartes de la page Énergie, avec leur taille par défaut. */
export const DEFAULT_ENERGY_WIDGETS = [
  { id: 'energy-advice', type: 'energy-advice', w: 12, h: 34, col: 0 },
  { id: 'energy-power', type: 'energy-power', w: 8, h: 28, col: 0 },
  { id: 'energy-plugs', type: 'energy-plugs', w: 4, h: 24, col: 2 },
  { id: 'energy-history', type: 'energy-history', w: 4, h: 34, col: 2 },
  { id: 'energy-rooms', type: 'energy-rooms', w: 8, h: 22, col: 0 },
];

function sanitizeWidget(raw) {
  if (!raw || !ENERGY_WIDGET_TYPES[raw.type]) return null;
  const widget = { type: raw.type };
  if (typeof raw.id === 'string') widget.id = raw.id;
  if (Number.isFinite(raw.w)) widget.w = clamp(Math.round(raw.w), 1, 12);
  if (Number.isFinite(raw.h)) widget.h = clamp(Math.round(raw.h), 1, 80);
  if (Number.isFinite(raw.col)) widget.col = clamp(Math.round(raw.col), 0, 2);
  if (raw.hLocked === true) widget.hLocked = true;
  return widget;
}

const useEnergyLayoutStore = create(
  persist(
    (set) => ({
      widgets: DEFAULT_ENERGY_WIDGETS,
      updateWidget: (id, patch) =>
        set((state) => ({
          widgets: state.widgets.map((widget) =>
            widget.id === id ? { ...widget, ...patch } : widget
          ),
        })),
      // Glisser-déposer : échange deux widgets dans l'ordre, l'ordre étant ce
      // qui détermine leur place dans la grille. Persisté automatiquement.
      swapWidgets: (id, targetId) =>
        set((state) => {
          const a = state.widgets.findIndex((w) => w.id === id);
          const b = state.widgets.findIndex((w) => w.id === targetId);
          if (a < 0 || b < 0 || a === b) return state;
          const widgets = [...state.widgets];
          const wa = widgets[a];
          const wb = widgets[b];
          widgets[a] = { ...wb, col: wa.col };
          widgets[b] = { ...wa, col: wb.col };
          return { widgets };
        }),
      resetLayout: () => set({ widgets: DEFAULT_ENERGY_WIDGETS }),
    }),
    {
      name: 'orion-energy-layout-v2',
      version: 1,
      partialize: (state) => ({ widgets: state.widgets }),
      merge: (persisted, current) => {
        const saved = Array.isArray(persisted?.widgets)
          ? persisted.widgets.map(sanitizeWidget).filter(Boolean)
          : [];
        // L'ordre des widgets est significatif (c'est lui qui décide de leur
        // place) : on le conserve tel qu'enregistré, puis on complète avec les
        // types absents de la sauvegarde.
        const byType = new Map(
          DEFAULT_ENERGY_WIDGETS.map((fallback) => [fallback.type, fallback])
        );
        const known = new Set(saved.map((widget) => widget.type));
        const widgets = [
          ...saved.map((widget) => ({ ...byType.get(widget.type), ...widget })),
          ...DEFAULT_ENERGY_WIDGETS.filter((fallback) => !known.has(fallback.type)),
        ];
        return { ...current, widgets };
      },
    }
  )
);

export default useEnergyLayoutStore;
