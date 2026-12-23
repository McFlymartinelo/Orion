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
export const PAGES = ['home', 'rooms', 'air', 'energy'];
/** Pages propres à la nouvelle interface. */
export const NEW_PAGES = [...PAGES, 'tv', 'settings'];
export const HOME_MODES = [
  { id: 'simple', label: 'Simplifié', description: 'Résumé, scènes et rendu' },
  { id: 'widgets', label: 'Widgets personnalisables', description: 'Grille de widgets' },
];
export const THEMES = [
  { id: 'orion', label: 'Classique' },
  { id: 'mockup', label: 'Maquette' },
];

/** Échelles d'affichage globales (facteur appliqué à toute l'interface). */
export const UI_SCALES = [
  { id: 'normal', label: 'Normal', factor: 1 },
  { id: 'large', label: 'Grand', factor: 1.1 },
  { id: 'xlarge', label: 'Très grand', factor: 1.2 },
];

/**
 * Facteur d'échelle associé à l'identifiant stocké.
 * @param {string} id
 * @returns {number}
 */
export const uiScaleFactor = (id) =>
  UI_SCALES.find((scale) => scale.id === id)?.factor ?? 1;

// En mode tablette (< 1600 px, hors téléphone), l'interface est un peu
// agrandie par défaut (110 %) pour rester confortable à bout de bras.
// Le web/PC (≥ 1600 px) et le téléphone gardent l'échelle normale.
const DEFAULT_UI_SCALE =
  typeof window !== 'undefined' &&
  window.innerWidth >= 768 &&
  window.innerHeight > 500 &&
  window.innerWidth < 1600
    ? 'large'
    : 'normal';

const MAX_ROWS = 80;

// Lien profond depuis l'accueil ou une notification : `?piece=sejour`
// (et éventuellement `&lampe=hue-salon-1`). On démarre directement sur la
// fiche pièce, la page elle-même valide l'identifiant et l'URL.
const INITIAL_PIECE =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('piece')
    : null;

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
      // Accueil affiché : « simple » (résumé hiérarchisé) ou « widgets » (ancienne grille).
      homeMode: 'simple',
      // Veille : délai d'inactivité en minutes (0 = jamais), verrouillage de
      // l'écran allumé et plage horaire pendant laquelle l'écran s'assombrit.
      standbyMinutes: 3,
      standbyKeepAwake: false,
      standbyNightStart: 22,
      standbyNightEnd: 7,
      // Alertes air (CO₂, humidité, température basse) : pastille sur l'onglet
      // et notification discrète sur l'accueil. Persisté avec la disposition.
      airAlertsEnabled: true,
      // Mode absent : drapeau posé par le bouton « Mode absent » (scène Départ).
      awayMode: false,
      // Taille de l'interface : 'normal' (100 %), 'large' (110 %) ou 'xlarge' (120 %).
      uiScale: DEFAULT_UI_SCALE,
      // Nouvelle interface ; l'ancienne reste accessible dans les réglages (par appareil).
      newInterface: true,
      // Page affichée ('home' | 'rooms' | 'air' | 'energy') : volontairement hors persistance, on démarre sur la maison.
      page: INITIAL_PIECE ? 'rooms' : 'home',
      // Pièce sélectionnée sur la page « Pièces » (hors persistance, comme la page).
      selectedRoomId: INITIAL_PIECE || 'sejour',

      setPage: (page) =>
        set((s) => ({ page: (s.newInterface ? NEW_PAGES : PAGES).includes(page) ? page : 'home' })),
      // On repart de la maison : les deux interfaces n'ont pas les mêmes pages.
      setNewInterface: (enabled) => set({ newInterface: Boolean(enabled), page: 'home' }),
      setTheme: (theme) => set({ theme: THEMES.some((t) => t.id === theme) ? theme : DEFAULT_THEME }),
      setHomeMode: (homeMode) =>
        set({ homeMode: HOME_MODES.some((m) => m.id === homeMode) ? homeMode : 'simple' }),
      // 0 = jamais (veille désactivée).
      setStandbyMinutes: (minutes) =>
        set({ standbyMinutes: clamp(Math.round(Number(minutes) || 0), 0, 60) }),
      setStandbyKeepAwake: (keepAwake) => set({ standbyKeepAwake: Boolean(keepAwake) }),
      setStandbyNightStart: (hour) =>
        set({ standbyNightStart: clamp(Math.round(Number(hour) || 0), 0, 23) }),
      setStandbyNightEnd: (hour) =>
        set({ standbyNightEnd: clamp(Math.round(Number(hour) || 0), 0, 23) }),
      setAirAlertsEnabled: (enabled) => set({ airAlertsEnabled: Boolean(enabled) }),
      setAwayMode: (awayMode) => set({ awayMode: Boolean(awayMode) }),
      setUiScale: (uiScale) =>
        set({ uiScale: UI_SCALES.some((scale) => scale.id === uiScale) ? uiScale : 'normal' }),
      setSelectedRoomId: (selectedRoomId) => set({ selectedRoomId }),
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
      version: 6,
      // v5 : nouvelle disposition web/PC (3 colonnes, 13 widgets, cartes plus
      // aérées) et demi-largeur pour Température + Qualité de l'air. On
      // réinitialise une fois sur chaque appareil pour l'appliquer, puis tout
      // est conservé.
      // v6 : la nouvelle interface devient celle de tous les appareils, une fois ;
      // ensuite, le choix fait dans les réglages est conservé.
      migrate: (persisted, version) => ({
        ...persisted,
        ...(version < 5 && { widgets: DEFAULT_WIDGETS, heroFrac: DEFAULT_HERO_FRAC }),
        newInterface: true,
      }),
      partialize: (s) => ({
        widgets: s.widgets,
        heroFrac: s.heroFrac,
        theme: s.theme,
        homeMode: s.homeMode,
        standbyMinutes: s.standbyMinutes,
        standbyKeepAwake: s.standbyKeepAwake,
        standbyNightStart: s.standbyNightStart,
        standbyNightEnd: s.standbyNightEnd,
        airAlertsEnabled: s.airAlertsEnabled,
        awayMode: s.awayMode,
        uiScale: s.uiScale,
        newInterface: s.newInterface,
      }),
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
          homeMode: HOME_MODES.some((m) => m.id === persisted?.homeMode)
            ? persisted.homeMode
            : current.homeMode,
          standbyMinutes: Number.isFinite(persisted?.standbyMinutes)
            ? clamp(Math.round(persisted.standbyMinutes), 0, 60)
            : current.standbyMinutes,
          standbyKeepAwake:
            typeof persisted?.standbyKeepAwake === 'boolean'
              ? persisted.standbyKeepAwake
              : current.standbyKeepAwake,
          standbyNightStart: Number.isInteger(persisted?.standbyNightStart)
            ? clamp(persisted.standbyNightStart, 0, 23)
            : current.standbyNightStart,
          standbyNightEnd: Number.isInteger(persisted?.standbyNightEnd)
            ? clamp(persisted.standbyNightEnd, 0, 23)
            : current.standbyNightEnd,
          airAlertsEnabled:
            typeof persisted?.airAlertsEnabled === 'boolean'
              ? persisted.airAlertsEnabled
              : current.airAlertsEnabled,
          awayMode:
            typeof persisted?.awayMode === 'boolean' ? persisted.awayMode : current.awayMode,
          uiScale: UI_SCALES.some((scale) => scale.id === persisted?.uiScale)
            ? persisted.uiScale
            : current.uiScale,
          newInterface: persisted?.newInterface !== false,
        };
      },
    }
  )
);

export default useLayoutStore;
