import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DEFAULT_WIDGETS_COMPACT,
  DEFAULT_WIDGETS_WIDE,
  WIDGET_TYPES,
} from '../data/widgetCatalog';

// Deux dispositions par défaut : « compacte » pour la tablette (et téléphone),
// « large » pour le web/PC. Le choix se fait au chargement, donc chaque appareil
// part de sa propre base (le localStorage reste propre à chaque appareil).
const WIDE_VIEWPORT = typeof window !== 'undefined' && window.innerWidth >= 1600;
export const DEFAULT_HERO_FRAC = WIDE_VIEWPORT ? 0.34 : 0.28;
const DEFAULT_WIDGETS = WIDE_VIEWPORT ? DEFAULT_WIDGETS_WIDE : DEFAULT_WIDGETS_COMPACT;
export const DEFAULT_THEME = 'mockup';
export const PAGES = ['home', 'rooms', 'energy'];
export const THEMES = [
  { id: 'orion', label: 'Classique' },
  { id: 'mockup', label: 'Maquette' },
];
const MAX_ROWS = 80;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

let idCounter = 0;
export const makeWidgetId = () =>
  `w-${Date.now().toString(36)}${(idCounter++).toString(36)}`;

/** Nettoie un widget venant du stockage local (type inconnu, tailles invalides…). */
function sanitizeWidget(raw) {
  if (!raw || !WIDGET_TYPES[raw.type]) return null;
  const widget = {
    id: typeof raw.id === 'string' ? raw.id : makeWidgetId(),
    type: raw.type,
    room: typeof raw.room === 'string' ? raw.room : 'all',
  };
  if (Number.isFinite(raw.w)) widget.w = clamp(Math.round(raw.w), 1, 12);
  if (Number.isFinite(raw.h)) widget.h = clamp(Math.round(raw.h), 1, MAX_ROWS);
  if (Number.isFinite(raw.col)) widget.col = clamp(Math.round(raw.col), 0, 2);
  if (raw.hLocked === true) widget.hLocked = true;
  return widget;
}

/**
 * Disposition du tableau de bord : widgets présents (type, pièce, taille choisie)
 * et largeur du plan. Persisté dans localStorage. La validation « ça tient à
 * l'écran » est faite par le composant (qui connaît la taille de la scène).
 */
const useLayoutStore = create(
  persist(
    (set) => ({
      widgets: DEFAULT_WIDGETS,
      heroFrac: DEFAULT_HERO_FRAC,
      theme: DEFAULT_THEME,
      // Page affichée ('home' | 'rooms' | 'energy') : volontairement hors persistance, on démarre sur la maison.
      page: 'home',

      setPage: (page) => set({ page: PAGES.includes(page) ? page : 'home' }),
      setTheme: (theme) => set({ theme: THEMES.some((t) => t.id === theme) ? theme : DEFAULT_THEME }),
      addWidget: (widget) => set((s) => ({ widgets: [...s.widgets, widget] })),
      removeWidget: (id) => set((s) => ({ widgets: s.widgets.filter((w) => w.id !== id) })),
      updateWidget: (id, patch) =>
        set((s) => ({ widgets: s.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)) })),
      // Glisser-déposer : échange deux widgets dans l'ordre, l'ordre étant ce
      // qui détermine leur place dans la grille. Persisté automatiquement.
      swapWidgets: (id, targetId) =>
        set((s) => {
          const a = s.widgets.findIndex((w) => w.id === id);
          const b = s.widgets.findIndex((w) => w.id === targetId);
          if (a < 0 || b < 0 || a === b) return s;
          const widgets = [...s.widgets];
          const wa = widgets[a];
          const wb = widgets[b];
          // On échange aussi la colonne pour que chaque widget prenne la place
          // de l'autre, y compris d'une colonne à l'autre.
          widgets[a] = { ...wb, col: wa.col };
          widgets[b] = { ...wa, col: wb.col };
          return { widgets };
        }),
      setHeroFrac: (frac) => set({ heroFrac: clamp(frac, 0.28, 0.85) }),
      resetLayout: () => set({ widgets: DEFAULT_WIDGETS, heroFrac: DEFAULT_HERO_FRAC }),
    }),
    {
      name: 'orion-layout-v1',
      version: 3,
      // v3 : disposition tablette compacte (9 widgets, plan étroit, grande
      // colonne Éclairage). Sur le web/PC (≥ 1600 px), on conserve la
      // disposition existante pour ne pas casser les réglages déjà faits.
      migrate: (persisted) => {
        if (WIDE_VIEWPORT) return persisted;
        return { ...persisted, widgets: DEFAULT_WIDGETS, heroFrac: DEFAULT_HERO_FRAC };
      },
      partialize: (s) => ({ widgets: s.widgets, heroFrac: s.heroFrac, theme: s.theme }),
      merge: (persisted, current) => {
        const widgets = Array.isArray(persisted?.widgets)
          ? persisted.widgets.map(sanitizeWidget).filter(Boolean)
          : current.widgets;
        const seen = new Set();
        for (const w of widgets) {
          if (seen.has(w.id)) w.id = makeWidgetId();
          seen.add(w.id);
        }
        return {
          ...current,
          widgets,
          heroFrac: Number.isFinite(persisted?.heroFrac)
            ? clamp(persisted.heroFrac, 0.28, 0.85)
            : current.heroFrac,
          theme: THEMES.some((t) => t.id === persisted?.theme) ? persisted.theme : current.theme,
        };
      },
    }
  )
);

export default useLayoutStore;
