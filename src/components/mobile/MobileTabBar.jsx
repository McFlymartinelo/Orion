import { useEffect, useState } from 'react';
import { Check, Footprints, Home, LayoutGrid, Settings, Wind, X, Zap } from 'lucide-react';
import useLayoutStore, { HOME_MODES, THEMES } from '../../store/useLayoutStore';
import useAirData from '../../hooks/useAirData';
import { triggeredAirAlerts } from '../../utils/airAdvice';
import { toggleAwayMode } from '../../utils/awayMode';
import StandbySettings from '../standby/StandbySettings';
import ComfortSettings from '../comfort/ComfortSettings';
import ConfigBackupSettings from '../settings/ConfigBackupSettings';
import DisplayScaleSettings from '../settings/DisplayScaleSettings';
import InterfaceSettings from '../settings/InterfaceSettings';

const TABS = [
  { id: 'home', label: 'Maison', icon: Home },
  { id: 'rooms', label: 'Pièces', icon: LayoutGrid },
  { id: 'air', label: 'Air', icon: Wind },
  { id: 'energy', label: 'Énergie', icon: Zap },
];

/**
 * Barre de navigation basse du téléphone. Les trois premiers onglets changent
 * de page ; « Réglages » ouvre une feuille avec l'accueil, le thème et la veille.
 */
export default function MobileTabBar() {
  const page = useLayoutStore((s) => s.page);
  const setPage = useLayoutStore((s) => s.setPage);
  const homeMode = useLayoutStore((s) => s.homeMode);
  const setHomeMode = useLayoutStore((s) => s.setHomeMode);
  const theme = useLayoutStore((s) => s.theme);
  const setTheme = useLayoutStore((s) => s.setTheme);
  const airAlertsEnabled = useLayoutStore((s) => s.airAlertsEnabled);
  const awayMode = useLayoutStore((s) => s.awayMode);
  const air = useAirData();
  const airAlert = airAlertsEnabled && triggeredAirAlerts(air.data).length > 0;
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (!settingsOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSettingsOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen]);

  return (
    <>
      <nav
        aria-label="Navigation principale"
        className="relative z-50 shrink-0 border-t border-border bg-[#0d0b1a]/95 backdrop-blur-md"
      >
        <div className="grid grid-cols-5 px-1 pb-[calc(4px+var(--safe-bottom))] pt-1">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = page === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPage(id)}
                aria-current={active ? 'page' : undefined}
                aria-label={id === 'air' && airAlert ? 'Air, alerte en cours' : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-field text-[11px] font-medium transition-colors ${
                  active ? 'text-accent-hover' : 'text-muted-2 hover:text-text'
                }`}
              >
                <Icon size={22} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                <span>{label}</span>
                {id === 'air' && airAlert && (
                  <span
                    aria-hidden="true"
                    className="absolute right-3 top-2 h-1.5 w-1.5 rounded-full bg-[#f5b453] shadow-[0_0_8px_#f5b453]"
                  />
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-field text-[11px] font-medium transition-colors ${
              settingsOpen ? 'text-accent-hover' : 'text-muted-2 hover:text-text'
            }`}
          >
            <Settings size={22} strokeWidth={settingsOpen ? 2.2 : 1.8} aria-hidden="true" />
            <span>Réglages</span>
          </button>
        </div>
      </nav>

      {settingsOpen && (
        <>
          <button
            type="button"
            aria-label="Fermer les réglages"
            onClick={() => setSettingsOpen(false)}
            className="fixed inset-0 z-[110] bg-black/55"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-settings-title"
            className="orion-sheet-up fixed inset-x-0 bottom-0 z-[120] max-h-[82dvh] overflow-y-auto overscroll-contain rounded-t-panel border-t border-border bg-surface p-4 pb-[calc(16px+var(--safe-bottom))] shadow-[0_-18px_60px_rgba(0,0,0,0.55)]"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 id="mobile-settings-title" className="text-[18px] font-semibold text-text">
                Réglages
              </h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Fermer les réglages"
                className="flex h-11 w-11 items-center justify-center rounded-field border border-border text-muted transition-colors hover:border-accent-hover/70 hover:text-text"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={awayMode}
              onClick={toggleAwayMode}
              className={`mb-2 flex min-h-12 w-full items-center justify-between gap-2 rounded-field border px-3 py-2 text-left transition-colors ${
                awayMode
                  ? 'border-[#f5b45388] bg-[#f5b4531f] text-[#f5d19b]'
                  : 'border-border bg-surface-2 text-text'
              }`}
            >
              <span className="flex items-center gap-2 text-[13px] font-medium">
                <Footprints size={17} aria-hidden="true" />
                Mode absent
              </span>
              <span className="text-[11px] text-muted-2">{awayMode ? 'Actif' : 'Désactivé'}</span>
            </button>

            <p className="px-1 pb-1 pt-1 text-[12px] font-semibold text-muted-2">Accueil</p>
            {HOME_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                role="menuitemradio"
                aria-checked={homeMode === mode.id}
                onClick={() => {
                  setHomeMode(mode.id);
                  setSettingsOpen(false);
                }}
                className="flex min-h-12 w-full items-center justify-between gap-2 rounded-field px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06]"
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-text">{mode.label}</span>
                  <span className="block text-[11px] text-muted-2">{mode.description}</span>
                </span>
                {homeMode === mode.id && (
                  <Check size={16} className="shrink-0 text-accent-hover" aria-hidden="true" />
                )}
              </button>
            ))}

            <p className="px-1 pb-1 pt-2.5 text-[12px] font-semibold text-muted-2">Thème</p>
            {THEMES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={theme === item.id}
                onClick={() => setTheme(item.id)}
                className="flex min-h-12 w-full items-center justify-between rounded-field px-2.5 py-2 text-left text-[13px] text-text transition-colors hover:bg-white/[0.06]"
              >
                {item.label}
                {theme === item.id && (
                  <Check size={16} className="text-accent-hover" aria-hidden="true" />
                )}
              </button>
            ))}

            <InterfaceSettings />
            <DisplayScaleSettings />
            <StandbySettings />
            <ComfortSettings />
            <ConfigBackupSettings />
          </div>
        </>
      )}
    </>
  );
}
