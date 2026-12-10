import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ENERGY_WIDGET_TYPES } from '../data/energyWidgets';
import { ENERGY_COLS, MAX_ENERGY_ROWS } from '../layout/energyLayout';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Les cartes de la page Énergie, avec leur position et taille de départ dans la
 * grille libre de 12 colonnes (`x`, `y` en cellules, `w` en colonnes, `h` en
 * lignes). L'utilisateur peut ensuite les poser où il veut.
 */
export const DEFAULT_ENERGY_WIDGETS = [
  { id: 'energy-advice', type: 'energy-advice', x: 0, y: 0, w: 12, h: 24 },
  { id: 'energy-power', type: 'energy-power', x: 0, y: 24, w: 8, h: 24 },
  { id: 'energy-plugs', type: 'energy-plugs', x: 8, y: 24, w: 4, h: 24 },
  { id: 'energy-history', type: 'energy-history', x: 8, y: 48, w: 4, h: 26 },
  { id: 'energy-rooms', type: 'energy-rooms', x: 0, y: 48, w: 8, h: 18 },
];

function sanitizeWidget(raw) {
  if (!raw || !ENERGY_WIDGET_TYPES[raw.type]) return null;
  const widget = { type: raw.type };
  if (typeof raw.id === 'string') widget.id = raw.id;
  if (Number.isFinite(raw.w)) widget.w = clamp(Math.round(raw.w), 1, ENERGY_COLS);
  if (Number.isFinite(raw.x)) widget.x = Math.max(0, Math.round(raw.x));
  if (Number.isFinite(raw.y)) widget.y = Math.max(0, Math.round(raw.y));
  if (Number.isFinite(raw.h)) widget.h = clamp(Math.round(raw.h), 1, MAX_ENERGY_ROWS);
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
      // Remplace toute la disposition (déplacement / redimensionnement libres).
      setWidgets: (widgets) => set({ widgets }),
      // Glisser-déposer de la vue empilée (téléphone / tablette portrait) :
      // la carte prend la place de celle survolée et les autres glissent.
      moveWidgetTo: (id, targetId) =>
        set((state) => {
          const from = state.widgets.findIndex((w) => w.id === id);
          const to = state.widgets.findIndex((w) => w.id === targetId);
          if (from < 0 || to < 0 || from === to) return state;
          const widgets = [...state.widgets];
          const [moved] = widgets.splice(from, 1);
          widgets.splice(to, 0, moved);
          return { widgets };
        }),
      resetLayout: () => set({ widgets: DEFAULT_ENERGY_WIDGETS }),
    }),
    {
      name: 'orion-energy-layout-v3',
      version: 2,
      partialize: (state) => ({ widgets: state.widgets }),
      // v2 : passage d'une disposition compactée automatiquement à une grille
      // libre (x/y/w/h). On repart de la disposition par défaut, les anciennes
      // coordonnées n'étant plus comparables.
      migrate: () => ({ widgets: DEFAULT_ENERGY_WIDGETS }),
      merge: (persisted, current) => {
        const saved = Array.isArray(persisted?.widgets)
          ? persisted.widgets.map(sanitizeWidget).filter(Boolean)
          : [];
        // L'ordre des widgets est significatif pour la vue empilée : on le
        // conserve tel qu'enregistré, puis on complète avec les types absents.
        const byType = new Map(
          DEFAULT_ENERGY_WIDGETS.map((fallback) => [fallback.type, fallback])
        );
        const known = new Set(saved.map((widget) => widget.type));
        const widgets = [
          ...saved.map((widget) => {
            const merged = { ...byType.get(widget.type), ...widget };
            merged.w = clamp(merged.w, 1, ENERGY_COLS);
            merged.x = clamp(merged.x, 0, ENERGY_COLS - merged.w);
            return merged;
          }),
          ...DEFAULT_ENERGY_WIDGETS.filter((fallback) => !known.has(fallback.type)),
        ];
        return { ...current, widgets };
      },
    }
  )
);

export default useEnergyLayoutStore;
