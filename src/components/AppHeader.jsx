import { useEffect, useMemo, useState } from 'react';
import { Check, Footprints, Maximize2, Minimize2, RefreshCw, Settings } from 'lucide-react';
import useOrionStore from '../store/useOrionStore';
import useLayoutStore, { HOME_MODES, THEMES } from '../store/useLayoutStore';
import useRealtimeStore from '../store/useRealtimeStore';
import useWeatherStore from '../store/useWeatherStore';
import useAirData from '../hooks/useAirData';
import { triggeredAirAlerts } from '../utils/airAdvice';
import { toggleAwayMode } from '../utils/awayMode';
import StandbySettings from './standby/StandbySettings';
import ComfortSettings from './comfort/ComfortSettings';
import ConfigBackupSettings from './settings/ConfigBackupSettings';
import DisplayScaleSettings from './settings/DisplayScaleSettings';
import InterfaceSettings from './settings/InterfaceSettings';
import {
  enterBrowserFullscreen,
  exitBrowserFullscreen,
  isBrowserFullscreen,
  isStandalonePwa,
} from '../utils/fullscreen';

const TIME_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const NAV = [
  { id: 'home', label: 'Maison' },
  { id: 'rooms', label: 'Pièces' },
  { id: 'air', label: 'Air' },
  { id: 'energy', label: 'Énergie' },
  { id: 'network', label: 'Réseau' },
];

function useClock(intervalMs = 15000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function serviceStatus(service) {
  if (service?.connected) return 'online';
  if (service?.syncing) return 'syncing';
  if (service?.error) return 'offline';
  return 'idle';
}

function StatusDot({ state }) {
  const tone =
    state === 'online'
      ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
      : state === 'syncing'
        ? 'bg-[#7c5cff] animate-pulse'
        : state === 'offline'
          ? 'bg-[#f5b453] shadow-[0_0_8px_#f5b453]'
          : 'bg-muted-2/50';
  return <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone}`} aria-hidden="true" />;
}

function NavSegmented({ page, onNavigate, className = '', airAlert = false }) {
  return (
    <nav
      aria-label="Pages"
      className={`flex h-11 items-stretch overflow-hidden rounded-field border border-border bg-surface ${className}`}
    >
      {NAV.map((tab) => {
        const active = page === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(tab)}
            aria-current={active ? 'page' : undefined}
            aria-label={tab.id === 'air' && airAlert ? 'Air, alerte en cours' : undefined}
            className={`relative min-w-0 flex-1 rounded-[10px] px-2.5 text-[12px] font-medium transition-colors duration-150 sm:px-3.5 ${
              active
                ? 'bg-accent text-white shadow-[0_0_16px_rgba(124,92,255,0.45)]'
                : 'text-muted hover:bg-surface-2 hover:text-text'
            }`}
          >
            <span className="whitespace-nowrap">{tab.label}</span>
            {tab.id === 'air' && airAlert && (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#f5b453] shadow-[0_0_8px_#f5b453]"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}

/**
 * En-tête commun à toutes les pages (hors téléphone) : logo, navigation
 * segmentée, état des services avec popover réseau, horloge et réglages.
 * Le thème d’affichage ne modifie pas cet en-tête.
 */
export default function AppHeader() {
  const now = useClock();
  const netatmo = useOrionStore((s) => s.netatmo);
  const hue = useOrionStore((s) => s.hue);
  const kasa = useOrionStore((s) => s.kasa);
  const midea = useOrionStore((s) => s.midea);
  const tuya = useOrionStore((s) => s.tuya);
  const yeelight = useOrionStore((s) => s.yeelight);
  const alexa = useOrionStore((s) => s.alexa);
  const tv = useOrionStore((s) => s.tv);
  const zigbee = useOrionStore((s) => s.zigbee);
  const page = useLayoutStore((s) => s.page);
  const setPage = useLayoutStore((s) => s.setPage);
  const homeMode = useLayoutStore((s) => s.homeMode);
  const setHomeMode = useLayoutStore((s) => s.setHomeMode);
  const theme = useLayoutStore((s) => s.theme);
  const setTheme = useLayoutStore((s) => s.setTheme);
  const airAlertsEnabled = useLayoutStore((s) => s.airAlertsEnabled);
  const awayMode = useLayoutStore((s) => s.awayMode);
  const realtimeConnected = useRealtimeStore((s) => s.connected);
  const air = useAirData();
  const airAlert = airAlertsEnabled && triggeredAirAlerts(air.data).length > 0;
  const weatherStatus = useWeatherStore((s) => s.status);
  const weatherError = useWeatherStore((s) => s.error);
  const syncWeather = useWeatherStore((s) => s.syncWeather);

  const [popover, setPopover] = useState(null);
  const [fullscreen, setFullscreen] = useState(() => isBrowserFullscreen());

  useEffect(() => {
    const onChange = () => setFullscreen(isBrowserFullscreen());
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (fullscreen) await exitBrowserFullscreen();
      else await enterBrowserFullscreen();
    } catch {
      /* refusé par le navigateur : la PWA installée reste la solution */
    }
  };

  useEffect(() => {
    syncWeather();
  }, [syncWeather]);

  useEffect(() => {
    if (!popover) return undefined;
    const onDown = (event) => {
      if (!event.target.closest?.('[data-home-popover]')) setPopover(null);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setPopover(null);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [popover]);

  const services = useMemo(
    () => [
      { id: 'netatmo', label: 'Netatmo', service: netatmo },
      { id: 'zigbee', label: 'Zigbee', service: zigbee },
      { id: 'hue', label: 'Hue', service: hue },
      { id: 'kasa', label: 'Prises Kasa', service: kasa },
      { id: 'midea', label: 'Clim Midea', service: midea },
      { id: 'tuya', label: 'Clim Tuya', service: tuya },
      { id: 'yeelight', label: 'Yeelight', service: yeelight },
      { id: 'alexa', label: 'Alexa', service: alexa },
      { id: 'tv', label: 'TV Philips', service: { connected: tv.available, syncing: tv.syncing, error: tv.error } },
      {
        id: 'weather',
        label: 'Météo',
        service: {
          connected: weatherStatus === 'ready',
          syncing: weatherStatus === 'loading',
          error: weatherStatus === 'error' ? weatherError ?? 'Indisponible' : null,
        },
      },
    ],
    [netatmo, zigbee, hue, kasa, midea, tuya, yeelight, alexa, tv, weatherStatus, weatherError]
  );

  const onlineCount = services.filter((s) => s.service.connected).length;
  const offlineCount = services.filter(
    (s) => !s.service.connected && Boolean(s.service.error)
  ).length;
  const servicesLabel =
    offlineCount > 0
      ? `${offlineCount} service${offlineCount > 1 ? 's' : ''} hors ligne`
      : onlineCount > 0
        ? `${onlineCount} service${onlineCount > 1 ? 's' : ''} en ligne`
        : 'Mode simulé';
  const servicesTone =
    offlineCount > 0
      ? 'border-[#f5b45366] bg-[#f5b45314] text-[#f5d19b]'
      : onlineCount > 0
        ? 'border-[#53dfa055] bg-[#16332c77] text-[#80efb9]'
        : 'border-border bg-surface text-muted';

  const navigate = (tab) => {
    if (tab.id === 'network') {
      setPopover((current) => (current === 'network' ? null : 'network'));
      return;
    }
    setPage(tab.id);
    setPopover(null);
  };

  const retryAll = () => {
    const store = useOrionStore.getState();
    [
      store.syncNetatmo,
      store.syncHueStatus,
      store.syncKasaStatus,
      store.syncMatterStatus,
      store.syncZigbeeStatus,
      store.syncMideaStatus,
      store.syncTuyaStatus,
      store.syncYeelightStatus,
      store.syncAlexaStatus,
      store.syncTvStatus,
    ].forEach((sync) => {
      try {
        sync?.();
      } catch {
        /* une intégration peut refuser de démarrer sans configuration */
      }
    });
    syncWeather({ force: true });
  };

  const dateLabel = DATE_FORMAT.format(now);
  const dateDisplay = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);

  return (
    <header
      className={`relative shrink-0 ${
        popover ? 'z-[90]' : ''
      } flex flex-col border-b border-border/60 bg-[#0d0b1a]/70 pb-1 backdrop-blur-md lg:h-[52px] lg:flex-row lg:items-center lg:gap-3 lg:px-4 lg:pb-0`}
    >
      <div className="flex h-12 items-center gap-3 px-4 lg:contents lg:px-0">
        <button
          type="button"
          onClick={() => {
            setPage('home');
            setPopover(null);
          }}
          aria-label="Accueil Orion"
          className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-field text-left lg:pl-0"
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-[11px] text-[15px] font-black text-white shadow-[0_0_20px_rgba(124,92,255,0.55)]"
            style={{
              background: 'linear-gradient(145deg,#7c5cff,#9d85ff 55%,#5b3fd6)',
              fontFamily: "'Orbitron', system-ui, sans-serif",
            }}
          >
            O
          </span>
          <span
            className="hidden text-[15px] font-bold tracking-[0.18em] text-text sm:block"
            style={{ fontFamily: "'Orbitron', system-ui, sans-serif" }}
          >
            ORION
          </span>
        </button>

        <NavSegmented
          page={popover === 'network' ? 'network' : page}
          onNavigate={navigate}
          airAlert={airAlert}
          className="order-2 w-full lg:order-2 lg:w-auto"
        />
      </div>

      <div className="flex h-12 items-center justify-end gap-2.5 px-4 lg:order-3 lg:ml-auto lg:h-auto lg:gap-3 lg:px-0">
        <button
          type="button"
          data-home-popover
          onClick={() => setPopover((current) => (current === 'network' ? null : 'network'))}
          aria-expanded={popover === 'network'}
          aria-label={`État des services : ${servicesLabel}`}
          className={`hidden h-11 items-center gap-2 rounded-full border px-3 text-[11px] font-medium transition-colors sm:flex ${servicesTone}`}
        >
          <StatusDot state={offlineCount > 0 ? 'offline' : onlineCount > 0 ? 'online' : 'idle'} />
          <span className="whitespace-nowrap">{servicesLabel}</span>
        </button>

        <div className="text-right leading-none">
          <p className="text-[22px] font-bold tabular-nums tracking-tight text-text">
            {TIME_FORMAT.format(now)}
          </p>
          <p className="mt-1 hidden text-[11px] text-muted-2 sm:block">{dateDisplay}</p>
        </div>

        <button
          type="button"
          onClick={toggleAwayMode}
          aria-pressed={awayMode}
          aria-label={awayMode ? 'Désactiver le mode absent' : 'Activer le mode absent'}
          title={
            awayMode
              ? 'Mode absent actif — toucher pour désactiver'
              : 'Mode absent : coupe lumières, TV, prises et clim'
          }
          className={`flex h-11 items-center gap-1.5 rounded-field border px-2.5 text-[11px] font-medium transition-colors ${
            awayMode
              ? 'border-[#f5b45388] bg-[#f5b4531f] text-[#f5d19b] shadow-[0_0_14px_rgba(245,180,83,0.25)]'
              : 'border-border bg-surface text-muted hover:border-accent-hover/70 hover:text-text'
          }`}
        >
          <Footprints size={17} aria-hidden="true" />
          <span className="hidden xl:inline">{awayMode ? 'Absent' : 'Mode absent'}</span>
        </button>

        {!isStandalonePwa() && (
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={fullscreen ? 'Quitter le plein écran' : 'Passer en plein écran'}
            title={fullscreen ? 'Quitter le plein écran' : 'Passer en plein écran'}
            className="flex h-11 w-11 items-center justify-center rounded-field border border-border bg-surface text-muted transition-colors hover:border-accent-hover/70 hover:text-text"
          >
            {fullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        )}

        <div data-home-popover className="relative">
          <button
            type="button"
            onClick={() => setPopover((current) => (current === 'settings' ? null : 'settings'))}
            aria-label="Réglages"
            aria-expanded={popover === 'settings'}
            className="flex h-11 w-11 items-center justify-center rounded-field border border-border bg-surface text-muted transition-colors hover:border-accent-hover/70 hover:text-text"
          >
            <Settings size={18} />
          </button>

          {popover === 'settings' && (
            <div
              role="menu"
              aria-label="Réglages"
              className="orion-fade-in absolute right-0 top-full z-[80] mt-2 max-h-[calc(100dvh-120px)] w-72 overflow-y-auto rounded-card border border-border bg-surface-2 p-1.5 shadow-2xl"
            >
              <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold text-muted-2">
                Accueil
              </p>
              {HOME_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={homeMode === mode.id}
                  onClick={() => {
                    setHomeMode(mode.id);
                    setPopover(null);
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-field px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06]"
                >
                  <span className="min-w-0">
                    <span className="block text-[12px] font-medium text-text">{mode.label}</span>
                    <span className="block text-[10px] text-muted-2">{mode.description}</span>
                  </span>
                  {homeMode === mode.id && <Check size={14} className="shrink-0 text-accent-hover" />}
                </button>
              ))}

              <p className="px-2.5 pb-1 pt-2.5 text-[11px] font-semibold text-muted-2">
                Thème
              </p>
              {THEMES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={theme === item.id}
                  onClick={() => {
                    setTheme(item.id);
                    setPopover(null);
                  }}
                  className="flex min-h-11 w-full items-center justify-between rounded-field px-2.5 py-2 text-left text-[12px] text-text transition-colors hover:bg-white/[0.06]"
                >
                  {item.label}
                  {theme === item.id && <Check size={14} className="text-accent-hover" />}
                </button>
              ))}

              <InterfaceSettings />
              <DisplayScaleSettings />
              <StandbySettings />
              <ComfortSettings />
              <ConfigBackupSettings />
            </div>
          )}
        </div>
      </div>

      {popover === 'network' && (
        <div
          role="dialog"
          aria-label="État des services"
          data-home-popover
          className="orion-fade-in absolute right-4 top-full z-[80] mt-2 w-[min(92vw,320px)] rounded-card border border-border bg-surface-2 p-2 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
            <p className="text-[11px] font-semibold text-text">Services</p>
            <button
              type="button"
              onClick={retryAll}
              className="flex min-h-11 items-center gap-1.5 rounded-full border border-border px-2.5 text-[10px] font-medium text-muted transition-colors hover:border-accent-hover/70 hover:text-text"
            >
              <RefreshCw size={12} />
              Réessayer
            </button>
          </div>
          <ul className="space-y-0.5">
            {services.map(({ id, label, service }) => {
              const state = serviceStatus(service);
              return (
                <li key={id} className="flex items-center gap-2 rounded-field px-1.5 py-1.5 text-[11px]">
                  <StatusDot state={state} />
                  <span className="min-w-0 flex-1 truncate text-muted">{label}</span>
                  <span className="shrink-0 text-[10px] text-muted-2">
                    {state === 'online'
                      ? 'En ligne'
                      : state === 'syncing'
                        ? 'Synchro…'
                        : state === 'offline'
                          ? 'Hors ligne'
                          : 'Non connecté'}
                  </span>
                </li>
              );
            })}
          </ul>
          {offlineCount > 0 && (
            <p className="px-1.5 pt-1 text-[10px] leading-snug text-[#f5d19b]">
              {offlineCount} service{offlineCount > 1 ? 's' : ''} injoignable
              {offlineCount > 1 ? 's' : ''}. Vérifiez le serveur local, puis réessayez.
            </p>
          )}
          <p className="flex items-center gap-1.5 px-1.5 pt-1 text-[10px] text-muted-2">
            <StatusDot state={realtimeConnected ? 'online' : 'idle'} />
            {realtimeConnected ? 'Temps réel actif' : 'Mode polling (temps réel indisponible)'}
          </p>
        </div>
      )}
    </header>
  );
}
