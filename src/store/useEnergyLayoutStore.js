import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ENERGY_WIDGET_TYPES } from '../data/energyWidgets';
import { ENERGY_COLS, MAX_ENERGY_ROWS } from '../layout/energyLayout';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Disposition par défaut sur la tablette : deux colonnes.
 * À gauche la puissance puis l'historique, à droite la répartition par pièce,
 * les prises puis les conseils. Les deux colonnes se terminent à la même
 * hauteur (`y + h` = 106 lignes).
 */
export const DEFAULT_ENERGY_WIDGETS = [
  { id: 'energy-advice', type: 'energy-advice', x: 8, y: 61, w: 4, h: 45 },
  { id: 'energy-power', type: 'energy-power', x: 0, y: 0, w: 8, h: 34 },
  { id: 'energy-plugs', type: 'energy-plugs', x: 8, y: 34, w: 4, h: 27 },
  { id: 'energy-history', type: 'energy-history', x: 0, y: 34, w: 8, h: 72 },
  { id: 'energy-rooms', type: 'energy-rooms', x: 8, y: 0, w: 4, h: 34 },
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
      // Positions verrouillées : on ne peut plus glisser ni redimensionner les
      // cartes (les réglages internes restent actifs).
      locked: false,
      setLocked: (locked) => set({ locked: Boolean(locked) }),
      toggleLocked: () => set((state) => ({ locked: !state.locked })),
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
      version: 3,
      partialize: (state) => ({ widgets: state.widgets, locked: state.locked }),
      // v2 : passage d'une disposition compactée automatiquement à une grille
      // libre (x/y/w/h). v3 : disposition tablette deux colonnes. On repart de
      // la disposition par défaut, les anciennes coordonnées n'étant plus
      // comparables.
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
        return {
          ...current,
          widgets,
          locked: typeof persisted?.locked === 'boolean' ? persisted.locked : current.locked,
        };
      },
    }
  )
);

export default useEnergyLayoutStore;
