import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Check, RefreshCw, Settings } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import useLayoutStore, { HOME_MODES, THEMES } from '../../store/useLayoutStore';
import useWeatherStore from '../../store/useWeatherStore';
import { LIGHT_DEVICE_TYPES } from '../../data/mockData';
import { estimateConsumption } from '../../data/energy';
import StandbySettings from '../standby/StandbySettings';

const TIME_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const SHORT_DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});
const HOUR_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit' });

const CONDITION_WORDS = {
  clear: 'ciel dégagé',
  partly: 'peu nuageux',
  cloudy: 'nuageux',
  rain: 'pluie',
  drizzle: 'bruine',
  fog: 'brouillard',
  snow: 'neige',
  storm: 'orage',
  night: 'nuit',
};

const NAV = [
  { id: 'home', label: 'Maison' },
  { id: 'rooms', label: 'Pièces' },
  { id: 'energy', label: 'Énergie' },
  { id: 'network', label: 'Réseau' },
];

/** Prépositions françaises pour situer les lumières allumées. */
const ROOM_PREPOSITION = {
  balcon: 'sur le balcon',
  sejour: 'au séjour',
  cuisine: 'dans la cuisine',
  entree: "dans l'entrée",
  rangement: 'dans le rangement',
  chambre2: 'dans la chambre 2',
  degagement: 'dans le dégagement',
  wc: 'dans les WC',
  chambre1: 'dans la chambre 1',
  sdb: 'dans la salle de bain',
};

function useClock(intervalMs = 15000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function greeting(hour) {
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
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

function NavSegmented({ page, onNavigate, className = '' }) {
  return (
    <nav aria-label="Pages" className={`flex h-11 items-stretch overflow-hidden rounded-field border border-border bg-surface ${className}`}>
      {NAV.map((tab) => {
        const active = page === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(tab)}
            aria-current={active ? 'page' : undefined}
            className={`min-w-0 flex-1 rounded-[10px] px-2.5 text-[12px] font-medium transition-colors duration-150 sm:px-3.5 ${
              active
                ? 'bg-accent text-white shadow-[0_0_16px_rgba(124,92,255,0.45)]'
                : 'text-muted hover:bg-surface-2 hover:text-text'
            }`}
          >
            <span className="whitespace-nowrap">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

/**
 * En-tête + résumé de l'accueil simplifié. Le titre et la phrase sont recalculés
 * depuis l'état réel des appareils : luminaires, puissance estimée, clim et météo.
 */
export default function HomeHeaderSummary({ variant = 'full' }) {
  const now = useClock();
  const devices = useOrionStore((s) => s.devices);
  const rooms = useOrionStore((s) => s.rooms);
  const netatmo = useOrionStore((s) => s.netatmo);
  const hue = useOrionStore((s) => s.hue);
  const kasa = useOrionStore((s) => s.kasa);
  const midea = useOrionStore((s) => s.midea);
  const tuya = useOrionStore((s) => s.tuya);
  const yeelight = useOrionStore((s) => s.yeelight);
  const alexa = useOrionStore((s) => s.alexa);
  const outdoorCondition = useOrionStore((s) => s.outdoorCondition);
  const page = useLayoutStore((s) => s.page);
  const setPage = useLayoutStore((s) => s.setPage);
  const homeMode = useLayoutStore((s) => s.homeMode);
  const setHomeMode = useLayoutStore((s) => s.setHomeMode);
  const theme = useLayoutStore((s) => s.theme);
  const setTheme = useLayoutStore((s) => s.setTheme);
  const weatherData = useWeatherStore((s) => s.data);
  const weatherStatus = useWeatherStore((s) => s.status);
  const weatherError = useWeatherStore((s) => s.error);
  const syncWeather = useWeatherStore((s) => s.syncWeather);

  const [popover, setPopover] = useState(null);
  const headerRef = useRef(null);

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
      { id: 'hue', label: 'Hue', service: hue },
      { id: 'kasa', label: 'Prises Kasa', service: kasa },
      { id: 'midea', label: 'Clim Midea', service: midea },
      { id: 'tuya', label: 'Clim Tuya', service: tuya },
      { id: 'yeelight', label: 'Yeelight', service: yeelight },
      { id: 'alexa', label: 'Alexa', service: alexa },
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
    [netatmo, hue, kasa, midea, tuya, yeelight, alexa, weatherStatus, weatherError]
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

  const lightsOn = useMemo(
    () =>
      Object.values(devices).filter(
        (device) => LIGHT_DEVICE_TYPES.has(device.type) && device.on
      ),
    [devices]
  );
  const roomsById = useMemo(() => new Map(rooms.map((room) => [room.id, room])), [rooms]);
  const estimate = useMemo(() => estimateConsumption(devices), [devices]);
  const clim = devices['clim-mobile'];

  const roomIds = [...new Set(lightsOn.map((light) => light.room))];
  const roomLabel =
    roomIds.length === 1
      ? ROOM_PREPOSITION[roomIds[0]] ?? roomsById.get(roomIds[0])?.name
      : null;

  const lightsPart = lightsOn.length
    ? `${lightsOn.length} lumière${lightsOn.length > 1 ? 's' : ''} allumée${lightsOn.length > 1 ? 's' : ''}${roomLabel ? ` ${roomLabel}` : ''}`
    : null;

  const outdoorTemp = weatherData?.current?.temp ?? netatmo.outdoorTemp;
  const rainHour = useMemo(() => {
    const hourly = weatherData?.hourly;
    if (!Array.isArray(hourly)) return null;
    return hourly.find((hour) => (hour.precipProb ?? 0) >= 45) ?? null;
  }, [weatherData]);

  const segments = [];
  if (lightsPart) segments.push({ key: 'lights', node: <span>{lightsPart}</span> });
  if (Number.isFinite(estimate.totalW)) {
    segments.push({
      key: 'power',
      node: <span>{`${Math.round(estimate.totalW)}\u00A0W consommés`}</span>,
    });
  }
  if (clim) {
    segments.push({
      key: 'clim',
      node: <span>{clim.on ? 'Clim en marche' : 'Clim en veille'}</span>,
    });
  }
  if (outdoorTemp != null) {
    segments.push({
      key: 'weather',
      node: (
        <span>
          {Math.round(outdoorTemp)}° dehors
          {rainHour ? `, pluie vers ${HOUR_FORMAT.format(new Date(rainHour.at))}\u00A0h` : ''}
        </span>
      ),
    });
  }
  if (weatherStatus === 'error' && !weatherData && outdoorTemp == null) {
    segments.push({
      key: 'weather-retry',
      node: (
        <button
          type="button"
          onClick={() => syncWeather({ force: true })}
          className="-my-2 inline-flex min-h-11 items-center gap-1 rounded-full border border-[#f5b45355] px-2 text-[13px] text-[#f5d19b] transition-colors hover:bg-[#f5b4531a]"
        >
          Météo indisponible · Réessayer
        </button>
      ),
    });
  }

  const statusTitle = lightsOn.length
    ? `${lightsOn.length} lumière${lightsOn.length > 1 ? 's' : ''} allumée${lightsOn.length > 1 ? 's' : ''}`
    : clim?.on
      ? 'la clim tourne'
      : 'la maison est calme';

  const dateLabel = DATE_FORMAT.format(now);
  const dateDisplay = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);

  if (variant === 'compact') {
    const shortDate = SHORT_DATE_FORMAT.format(now);
    const shortDateDisplay = shortDate.charAt(0).toUpperCase() + shortDate.slice(1);
    const conditionLabel = weatherData?.current?.label
      ? weatherData.current.label.toLowerCase()
      : CONDITION_WORDS[outdoorCondition] ?? null;
    const weatherLine = [
      Number.isFinite(outdoorTemp) ? `${Math.round(outdoorTemp)}°` : null,
      conditionLabel,
    ]
      .filter(Boolean)
      .join(' ');
    const statusLabel =
      offlineCount > 0
        ? `${offlineCount} hors ligne`
        : onlineCount > 0
          ? 'En ligne'
          : 'Mode simulé';

    return (
      <header className="flex shrink-0 items-start justify-between gap-3 px-4 pb-1 pt-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium leading-4 text-muted-2">
            {shortDateDisplay}
            {weatherLine ? ` · ${weatherLine}` : ''}
          </p>
          <h1 className="mt-1 text-[24px] font-semibold leading-7 tracking-[-0.02em] text-text">
            {greeting(now.getHours())}
          </h1>
        </div>
        <span
          className={`mt-0.5 flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-medium ${servicesTone}`}
        >
          <StatusDot
            state={offlineCount > 0 ? 'offline' : onlineCount > 0 ? 'online' : 'idle'}
          />
          {statusLabel}
        </span>
      </header>
    );
  }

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
      store.syncMideaStatus,
      store.syncTuyaStatus,
      store.syncYeelightStatus,
      store.syncAlexaStatus,
    ].forEach((sync) => {
      try {
        sync?.();
      } catch {
        /* une intégration peut refuser de démarrer sans configuration */
      }
    });
    syncWeather({ force: true });
  };

  return (
    <div ref={headerRef} className="shrink-0">
      <header
        className={`relative ${
          popover ? 'z-[90]' : ''
        } flex flex-col border-b border-border/60 bg-[#0d0b1a]/70 backdrop-blur-md lg:h-12 lg:flex-row lg:items-center lg:gap-3 lg:px-4`}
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
          <p className="mt-1 hidden text-[11px] text-muted-2 sm:block">
            {dateDisplay}
          </p>
        </div>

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
              aria-label="Réglages de l’accueil"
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

              <StandbySettings />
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
        </div>
      )}

      </header>

      <div className="px-4 pb-2 pt-2.5 lg:pb-1.5 lg:pt-1">
        <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-text sm:text-[30px]">
          {greeting(now.getHours())} — {statusTitle}
        </h1>
        {segments.length > 0 ? (
          <p className="mt-1 flex flex-wrap items-center text-[13px] leading-5 text-muted sm:text-[15px]">
            {segments.map((segment, index) => (
              <Fragment key={segment.key}>
                {index > 0 && (
                  <span aria-hidden="true" className="mx-1.5 text-muted-2">
                    ·
                  </span>
                )}
                {segment.node}
              </Fragment>
            ))}
          </p>
        ) : (
          <div className="mt-2 h-4 w-[min(460px,70%)] rounded-full orion-skeleton" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}
