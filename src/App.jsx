import { lazy, Suspense, useEffect, useLayoutEffect } from 'react';
import AppHeader from './components/AppHeader';
import Dashboard from './components/Dashboard';
import HomeScreen from './components/home/HomeScreen';
import RoomsPage from './components/RoomsPage';
import AirPage from './components/AirPage';
import EnergyPage from './components/EnergyPage';
import FullscreenPrompt from './components/FullscreenPrompt';
import StandbyScreen from './components/standby/StandbyScreen';
import MobileTabBar from './components/mobile/MobileTabBar';
import ToastHost from './components/ToastHost';
import useOrionStore from './store/useOrionStore';
import useLayoutStore, { uiScaleFactor } from './store/useLayoutStore';
import useEnergyStore from './store/useEnergyStore';
import useClimateProgramStore from './store/useClimateProgramStore';
import useNotificationsStore from './store/useNotificationsStore';
import useRealtimeStore from './store/useRealtimeStore';
import useRealtime from './hooks/useRealtime';
import useServerSchedules from './hooks/useServerSchedules';
import { measuredPlugWatts, measuredWatts } from './data/energy';
import { useTier, useIsPhone } from './hooks/useMediaQuery';
import usePolling from './hooks/usePolling';
import useScheduler from './hooks/useScheduler';
import useIdle from './hooks/useIdle';
import useWakeLock from './hooks/useWakeLock';
import { lockLandscapeOnLargeScreen } from './utils/fullscreen';

// Chargée seulement si elle est activée : l'interface actuelle ne s'alourdit pas.
// Si elle ne se charge pas (hors ligne, mise à jour en cours), on revient à l'actuelle.
const RefonteApp = lazy(() =>
  import('./refonte/RefonteApp').catch((err) => {
    console.warn('[refonte] chargement impossible', err);
    useLayoutStore.getState().setNewInterface(false);
    return { default: () => null };
  })
);

const Veille = lazy(() =>
  import('./refonte/veille/Veille').catch(() => ({ default: StandbyScreen }))
);

const NETATMO_POLL_INTERVAL_MS = 5 * 60 * 1000; // Netatmo ne rafraîchit ses capteurs que toutes les ~5-10 min
const TUYA_POLL_INTERVAL_MS = 2 * 60 * 1000; // état clim Tuya (éviter le rate-limit 412)
const MIDEA_POLL_INTERVAL_MS = 30 * 1000; // état clim Midea locale (LAN)
const KASA_POLL_INTERVAL_MS = 30 * 1000; // prises Kasa locales (on + watts)
const MATTER_POLL_INTERVAL_MS = 30 * 1000; // appareils Matter locaux (on + watts)
const ZIGBEE_POLL_INTERVAL_MS = 2 * 60 * 1000; // têtes thermostatiques (pile, rapport lent)
const YEELIGHT_POLL_INTERVAL_MS = 2 * 60 * 1000; // rubans Yeelight (connexion persistante côté serveur)
const ALEXA_POLL_INTERVAL_MS = 2 * 60 * 1000; // Echo (volume / DND via API Amazon)
const TV_POLL_INTERVAL_MS = 60 * 1000; // état TV Philips (LAN local, jointSPACE)
const HUE_POLL_INTERVAL_MS = 30 * 1000; // état réel des lampes Hue (bridge local)
const ENERGY_SAMPLE_INTERVAL_MS = 30 * 1000; // relevé de l'historique de puissance (page Énergie)
const ENERGY_FIRST_SAMPLE_DELAY_MS = 8 * 1000; // laisse le temps à la 1re synchro Kasa

// Quand le flux temps réel (SSE) est connecté, le polling ne sert plus que de
// filet de sécurité : sa cadence est fortement ralentie.
const LIVE_FALLBACK_FACTOR = 6;
const withLiveFallback = (baseMs) => () =>
  useRealtimeStore.getState().connected ? baseMs * LIVE_FALLBACK_FACTOR : baseMs;

// Délai Tuya : si l'API a rate-limité (412), on ralentit fortement le polling.
const tuyaPollDelay = () => {
  const { tuya } = useOrionStore.getState();
  const base =
    tuya.error && /412|rate|bloqué|security risk/i.test(tuya.error)
      ? 15 * 60 * 1000
      : TUYA_POLL_INTERVAL_MS;
  return useRealtimeStore.getState().connected ? base * LIVE_FALLBACK_FACTOR : base;
};

// Relevé de secours de la puissance (mode dev sans serveur). On n'enregistre
// rien tant que les prises Kasa ne répondent pas : les valeurs seraient simulées.
const sampleMeasuredWatts = () => {
  const { devices, kasa, matter } = useOrionStore.getState();
  if (kasa.connected || matter.connected) {
    useEnergyStore.getState().addSample(
      Date.now(),
      measuredWatts(devices),
      measuredPlugWatts(devices)
    );
  }
};

const fetchServerSamples = () => useEnergyStore.getState().fetchSamples();
const syncClimateProgram = () => useClimateProgramStore.getState().fetchProgram({ force: true });

const syncNotifications = () => useNotificationsStore.getState().sync();

export default function App() {
  const theme = useLayoutStore((s) => s.theme);
  const uiScale = useLayoutStore((s) => s.uiScale);
  const newInterface = useLayoutStore((s) => s.newInterface);
  // La nouvelle interface est dessinée pour les tailles réelles des appareils.
  const scaleFactor = newInterface ? 1 : uiScaleFactor(uiScale);
  const page = useLayoutStore((s) => s.page);
  const homeMode = useLayoutStore((s) => s.homeMode);
  const standbyMinutes = useLayoutStore((s) => s.standbyMinutes);
  const standbyKeepAwake = useLayoutStore((s) => s.standbyKeepAwake);
  const standbyNightStart = useLayoutStore((s) => s.standbyNightStart);
  const standbyNightEnd = useLayoutStore((s) => s.standbyNightEnd);
  const syncNetatmo = useOrionStore((s) => s.syncNetatmo);
  const syncTuyaStatus = useOrionStore((s) => s.syncTuyaStatus);
  const syncMideaStatus = useOrionStore((s) => s.syncMideaStatus);
  const syncKasaStatus = useOrionStore((s) => s.syncKasaStatus);
  const syncMatterStatus = useOrionStore((s) => s.syncMatterStatus);
  const syncZigbeeStatus = useOrionStore((s) => s.syncZigbeeStatus);
  const syncYeelightStatus = useOrionStore((s) => s.syncYeelightStatus);
  const syncAlexaStatus = useOrionStore((s) => s.syncAlexaStatus);
  const syncHueStatus = useOrionStore((s) => s.syncHueStatus);
  const syncHueScenes = useOrionStore((s) => s.syncHueScenes);
  const syncTvStatus = useOrionStore((s) => s.syncTvStatus);
  const tier = useTier();
  const isPhone = useIsPhone();

  // Veille : inactivité → écran lisible de loin. `0` désactive tout.
  const { idle, wake, sleep } = useIdle({ timeoutMs: standbyMinutes * 60 * 1000 });
  // Le verrou d'écran suit l'option « Garder l'écran allumé ».
  useWakeLock(standbyKeepAwake);
  const pollOptions = { standby: idle };
  const EcranVeille = newInterface ? Veille : StandbyScreen;

  useScheduler();
  // Temps réel (SSE) + synchro des programmations avec le serveur.
  useRealtime();
  useServerSchedules();

  // La fiche d'un équipement (DeviceOverlay) n'est visible que sur la page
  // Maison : dès qu'on quitte cette page, on referme la sélection en cours.
  useEffect(() => {
    if (page !== 'home') useOrionStore.getState().clearSelection();
  }, [page]);

  // Thème actif posé sur <html> : les variables CSS (index.css) s'adaptent.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Palier d'affichage (phone / tablet / desktop) posé sur <html> pour la typographie.
  useLayoutEffect(() => {
    document.documentElement.dataset.tier = tier;
  }, [tier]);

  // PWA installée : paysage imposé sur la tablette murale, rotation libre sur
  // téléphone. Le manifeste ne peut pas varier selon l'appareil.
  useEffect(() => {
    lockLandscapeOnLargeScreen();
  }, []);

  // Tous les pollings passent par usePolling : pause onglet caché + reprise
  // immédiate au retour, pour ne plus consommer le réseau en arrière-plan.
  usePolling(syncNetatmo, withLiveFallback(NETATMO_POLL_INTERVAL_MS), pollOptions);
  usePolling(syncTuyaStatus, tuyaPollDelay, pollOptions);

  // Clim Midea (PortaSplit) : LAN local, polling court. Ne fait rien si le
  // device n'est pas marqué `mideaId` (fallback Tuya possible).
  usePolling(syncMideaStatus, withLiveFallback(MIDEA_POLL_INTERVAL_MS), pollOptions);
  // Prises : pas de ralentissement en temps réel, le SSE ne signale pas les
  // changements faits hors d'Orion (bouton, apps Kasa et eWeLink).
  usePolling(syncKasaStatus, KASA_POLL_INTERVAL_MS, pollOptions);
  usePolling(syncMatterStatus, MATTER_POLL_INTERVAL_MS, pollOptions);
  usePolling(syncZigbeeStatus, withLiveFallback(ZIGBEE_POLL_INTERVAL_MS), pollOptions);

  // Historique de puissance : la source fiable est le serveur, qui relève les
  // prises toutes les 30 s et persiste l'historique sur disque (donc pas de
  // trou quand ce navigateur est fermé ni après un rebuild Docker).
  usePolling(fetchServerSamples, ENERGY_SAMPLE_INTERVAL_MS, pollOptions);
  usePolling(syncClimateProgram, withLiveFallback(60 * 1000), pollOptions);
  usePolling(syncNotifications, withLiveFallback(60 * 1000), pollOptions);

  // Historique de puissance : relevé de secours tant que l'appli tourne, utilisé
  // si l'API /api/energy/samples n'est pas joignable (dev sans serveur). Le
  // premier relevé attend la synchro Kasa.
  usePolling(sampleMeasuredWatts, ENERGY_SAMPLE_INTERVAL_MS, {
    ...pollOptions,
    initialDelayMs: ENERGY_FIRST_SAMPLE_DELAY_MS,
  });

  usePolling(syncYeelightStatus, withLiveFallback(YEELIGHT_POLL_INTERVAL_MS), pollOptions);
  usePolling(syncAlexaStatus, withLiveFallback(ALEXA_POLL_INTERVAL_MS), pollOptions);
  usePolling(syncHueStatus, withLiveFallback(HUE_POLL_INTERVAL_MS), pollOptions);
  usePolling(syncHueScenes, withLiveFallback(5 * 60 * 1000), pollOptions);
  usePolling(syncTvStatus, withLiveFallback(TV_POLL_INTERVAL_MS), pollOptions);

  // Échelle globale : le contenu est mis en page dans une zone logique réduite
  // puis agrandi par transform, pour que toute l'interface (y compris les
  // feuilles et overlays fixed) suive le réglage « Taille de l'interface ».
  // `--orion-ui-scale` permet aux largeurs en vw (feuille latérale) de rester
  // proportionnelles à l'écran physique quel que soit le facteur choisi.
  const rootScaleStyle = {
    '--orion-ui-scale': String(scaleFactor),
    ...(scaleFactor !== 1
      ? {
          width: `calc(100% / ${scaleFactor})`,
          height: `calc(100% / ${scaleFactor})`,
          transform: `scale(${scaleFactor})`,
          transformOrigin: 'top left',
        }
      : {}),
  };

  return (
    <div
      className="orion-root relative flex h-full w-full items-center justify-center overflow-hidden text-slate-100"
      style={rootScaleStyle}
      data-ui-scale={uiScale}
      // Tablette : l'appui long sert aux gestes de l'app (plan, graphiques) ;
      // on empêche Chrome d'ouvrir son menu contextuel par-dessus.
      onContextMenu={(event) => {
        const target = event.target;
        if (
          target instanceof Element &&
          target.closest('input, textarea, select, [contenteditable="true"]')
        ) {
          return;
        }
        event.preventDefault();
      }}
    >
      <FullscreenPrompt />

      {/* Ambiance de fond */}
      <div className="orion-ambient pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-sky-500/10 blur-[120px]" />
        <div className="absolute -bottom-40 right-0 h-[480px] w-[480px] rounded-full bg-purple-500/10 blur-[120px]" />
      </div>

      {/* L’interface occupe toute la largeur de l’écran, sans cadre fixe. */}
      <div
        className="orion-frame relative flex h-full w-full flex-col overflow-hidden"
        inert={idle || undefined}
      >
        {newInterface ? (
          <Suspense fallback={null}>
            <RefonteApp onSleep={sleep} veille={idle} />
          </Suspense>
        ) : (
          <>
            {!isPhone && <AppHeader />}
            <div className="flex min-h-0 flex-1 flex-col">
              {page === 'home' && homeMode === 'simple' ? (
                <HomeScreen />
              ) : page === 'rooms' ? (
                <RoomsPage />
              ) : page === 'air' ? (
                <AirPage />
              ) : page === 'energy' ? (
                <EnergyPage />
              ) : (
                <Dashboard />
              )}
            </div>
            {isPhone && <MobileTabBar />}
          </>
        )}
      </div>

      <Suspense fallback={null}>
        <EcranVeille
          active={idle}
          onWake={wake}
          nightStart={standbyNightStart}
          nightEnd={standbyNightEnd}
        />
      </Suspense>
      <ToastHost variant={isPhone ? 'mobile' : 'default'} />
    </div>
  );
}
