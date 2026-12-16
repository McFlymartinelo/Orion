import { lazy, Suspense, useEffect, useState } from 'react';
import { Box, Image as ImageIcon, Info, Map, Moon, Sun, X } from 'lucide-react';
import FloorPlanSVG from '../FloorPlanSVG';
import FloorPlan3DBoundary from '../FloorPlan3DBoundary';
import RenduView from '../RenduView';
import DeviceOverlay from '../DeviceOverlay';
import HomeHeaderSummary from './HomeHeaderSummary';
import AirStrip from './AirStrip';
import HomeEnergyAdvice from './HomeEnergyAdvice';
import AirAlertBanner from './AirAlertBanner';
import AwayBanner from './AwayBanner';
import SceneBar from './SceneBar';
import RenduHotspots from './RenduHotspots';
import RoomTiles from './RoomTiles';
import QuickClimate from './QuickClimate';
import QuickPower from './QuickPower';
import MobileStats from './MobileStats';
import { useIsPhone } from '../../hooks/useMediaQuery';

const FloorPlan3D = lazy(() => import('../FloorPlan3D'));

const VIEW_MODES = [
  { id: '2d', label: 'Plan 2D', icon: Map },
  { id: '3d', label: '3D', icon: Box },
  { id: 'render', label: 'Rendu', icon: ImageIcon },
];

/**
 * Aperçu de l'appartement (rendu, 3D ou plan 2D) avec ses contrôles. Partagé
 * entre l'accueil desktop/tablette et l'affichage plein écran du téléphone.
 */
function PlanPane({
  viewMode,
  onViewModeChange,
  dayMode,
  onDayModeChange,
  className = '',
  roundedClass = 'rounded-panel',
  compact = false,
}) {
  return (
    <section
      className={`relative overflow-hidden border border-border bg-surface shadow-[0_18px_60px_rgba(0,0,0,0.35)] ${roundedClass} ${className}`}
    >
      {viewMode === 'render' ? (
        <RenduView
          roundedClass={roundedClass}
          showControls={false}
          showPoints={false}
          choix={dayMode}
          onChoixChange={onDayModeChange}
          dayLayerOpacity={0.38}
          fit="cover"
        >
          <RenduHotspots />
        </RenduView>
      ) : viewMode === '3d' ? (
        <div className="classic-view h-full w-full p-3">
          <FloorPlan3DBoundary>
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-[12px] text-muted">
                  Préparation de la vue 3D…
                </div>
              }
            >
              <FloorPlan3D />
            </Suspense>
          </FloorPlan3DBoundary>
        </div>
      ) : (
        <div className="classic-view h-full w-full p-3">
          <FloorPlanSVG />
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2">
        <div
          role="group"
          aria-label="Vue de l’appartement"
          className="pointer-events-auto flex h-11 items-stretch overflow-hidden rounded-field border border-border bg-surface/90 shadow-lg backdrop-blur-md"
        >
          {VIEW_MODES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onViewModeChange(id)}
              aria-pressed={viewMode === id}
              className={`flex items-center gap-1.5 px-2.5 text-[11px] font-semibold transition-colors duration-150 sm:px-3 ${
                viewMode === id
                  ? 'bg-accent text-white'
                  : 'text-muted hover:bg-surface-2 hover:text-text'
              }`}
            >
              <Icon size={14} aria-hidden="true" />
              <span className="whitespace-nowrap">{label}</span>
            </button>
          ))}
        </div>

        {viewMode === 'render' && (
          <div
            role="group"
            aria-label="Ambiance du rendu"
            className="pointer-events-auto flex h-11 items-stretch overflow-hidden rounded-field border border-border bg-surface/90 shadow-lg backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => onDayModeChange('jour')}
              aria-pressed={dayMode === 'jour'}
              className={`flex items-center gap-1.5 px-2.5 text-[11px] font-semibold transition-colors duration-150 sm:px-3 ${
                dayMode === 'jour'
                  ? 'bg-accent text-white'
                  : 'text-muted hover:bg-surface-2 hover:text-text'
              }`}
            >
              <Sun size={14} aria-hidden="true" />
              <span className="whitespace-nowrap">Jour</span>
            </button>
            <button
              type="button"
              onClick={() => onDayModeChange('auto')}
              aria-pressed={dayMode === 'auto'}
              title="Bascule automatiquement entre jour et soir à 19 h"
              className={`flex items-center gap-1.5 px-2.5 text-[11px] font-semibold transition-colors duration-150 sm:px-3 ${
                dayMode === 'auto'
                  ? 'bg-accent text-white'
                  : 'text-muted hover:bg-surface-2 hover:text-text'
              }`}
            >
              <Moon size={14} aria-hidden="true" />
              <span className="whitespace-nowrap">Soir · auto</span>
            </button>
          </div>
        )}
      </div>

      {viewMode === 'render' && !compact && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex items-center">
          <p className="flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-surface/90 px-3 text-[10px] leading-4 text-muted shadow-lg backdrop-blur-md sm:text-[11px]">
            <Info size={12} className="shrink-0 text-accent-hover" aria-hidden="true" />
            Lampe : toucher = on/off · TV, cave, clim, prise PC : fiche 3D
          </p>
        </div>
      )}
    </section>
  );
}

/**
 * Accueil « simplifié » : en-tête + résumé, scènes, rendu Blender avec pastilles
 * tactiles, tuiles des pièces et raccourcis climatisation / puissance.
 * Sur téléphone, une composition verticale dédiée remplace l'empilement des
 * widgets ; le plan reste accessible en plein écran via « Voir le plan ».
 * Le Dashboard à widgets reste disponible via Réglages → Accueil.
 */
export default function HomeScreen() {
  const [viewMode, setViewMode] = useState('render');
  const [dayMode, setDayMode] = useState('auto');
  const [planOpen, setPlanOpen] = useState(false);
  const isPhone = useIsPhone();

  useEffect(() => {
    if (!planOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setPlanOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [planOpen]);

  if (isPhone) {
    return (
      <div className="orion-home relative flex h-full min-h-0 w-full flex-col overflow-hidden text-text">
        <AirAlertBanner />
        <HomeHeaderSummary variant="compact" />
        <AwayBanner />

        <div className="orion-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pb-4">
          <MobileStats />
          <AirStrip variant="phone" />
          <HomeEnergyAdvice variant="phone" />

          <div className="px-4">
            <button
              type="button"
              onClick={() => setPlanOpen(true)}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-field border border-border bg-surface text-[13px] font-medium text-text transition-colors hover:border-accent-hover/60 hover:bg-surface-2"
            >
              <Map size={17} className="text-accent-hover" aria-hidden="true" />
              Voir le plan
              <span className="text-[11px] text-muted-2">2D · 3D · Rendu</span>
            </button>
          </div>

          <SceneBar variant="compact" />
          <RoomTiles variant="compact" />

          <div className="px-4">
            <QuickClimate variant="compact" />
          </div>
        </div>

        {planOpen && (
          <div className="fixed inset-0 z-[100] flex flex-col bg-[#0d0b1a]">
            <header className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-3">
              <h2 className="text-[18px] font-semibold text-text">Plan de l’appartement</h2>
              <button
                type="button"
                onClick={() => setPlanOpen(false)}
                aria-label="Fermer le plan"
                className="flex h-11 w-11 items-center justify-center rounded-field border border-border bg-surface text-muted transition-colors hover:border-accent-hover/70 hover:text-text"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <div className="min-h-0 flex-1 px-3 pb-[calc(12px+var(--safe-bottom))]">
              <PlanPane
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                dayMode={dayMode}
                onDayModeChange={setDayMode}
                className="h-full"
                compact
              />
            </div>
          </div>
        )}

        <DeviceOverlay />
      </div>
    );
  }

  return (
    <div className="orion-home relative flex h-full min-h-0 w-full flex-col overflow-hidden text-text">
      <AirAlertBanner />
      <div className="orion-home-top flex shrink-0 flex-col">
        <HomeHeaderSummary />
        <AwayBanner />
        <AirStrip />
      </div>
      <HomeEnergyAdvice />
      <SceneBar />

      <div className="orion-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4 lg:flex-row lg:overflow-hidden">
        <PlanPane
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          dayMode={dayMode}
          onDayModeChange={setDayMode}
          className="h-[320px] shrink-0 sm:h-[360px] lg:h-auto lg:min-h-0 lg:flex-1"
        />

        <aside className="orion-home-aside flex shrink-0 flex-col gap-2.5 overflow-hidden">
          <RoomTiles />
          <div className="orion-home-quick grid shrink-0 grid-cols-2 gap-2.5">
            <QuickClimate />
            <QuickPower />
          </div>
        </aside>
      </div>

      <DeviceOverlay />
    </div>
  );
}
