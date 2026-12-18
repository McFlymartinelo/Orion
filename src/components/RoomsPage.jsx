import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Power, Sparkles } from 'lucide-react';
import useOrionStore from '../store/useOrionStore';
import useLayoutStore from '../store/useLayoutStore';
import useAirData from '../hooks/useAirData';
import { DEVICE_TYPES, LIGHT_DEVICE_TYPES } from '../data/mockData';
import { formatTemp } from '../utils/format';
import { co2Level, formatPctFr } from '../utils/airQuality';
import { useIsMobile } from '../hooks/useMediaQuery';
import RoomNav from './rooms/RoomNav';
import LightCard from './rooms/LightCard';
import LightTuner from './rooms/LightTuner';
import RoomClimateCard from './rooms/RoomClimateCard';
import RoomAlexaCard from './rooms/RoomAlexaCard';
import RoomPlugsCard from './rooms/RoomPlugsCard';
import RoomTvCard from './rooms/RoomTvCard';

const EMPTY = [];
const LIGHT_TYPES = LIGHT_DEVICE_TYPES;

function surfaceLabel(surface) {
  return `${Number(surface).toLocaleString('fr-FR', { maximumFractionDigits: 2 })}\u00A0m²`;
}

/**
 * Fiche pièce tactile : navigation à gauche, lumières et équipements au centre,
 * réglage de la lampe sélectionnée à droite. La sélection est reflétée dans
 * l'URL (`?piece=…&lampe=…`) pour permettre les liens profonds depuis l'accueil.
 */
export default function RoomsPage() {
  const devices = useOrionStore((s) => s.devices);
  const rooms = useOrionStore((s) => s.rooms);
  const scenes = useOrionStore((s) => s.scenes);
  const netatmo = useOrionStore((s) => s.netatmo);
  const zigbeeSensors = useOrionStore((s) => s.zigbee?.sensors);
  const air = useAirData();
  const activeScene = useOrionStore((s) => s.activeScene);
  const applyScene = useOrionStore((s) => s.applyScene);
  const setRoomLights = useOrionStore((s) => s.setRoomLights);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);

  const selectedRoomId = useLayoutStore((s) => s.selectedRoomId);
  const setSelectedRoomId = useLayoutStore((s) => s.setSelectedRoomId);
  const setPage = useLayoutStore((s) => s.setPage);

  const isMobile = useIsMobile();
  const [selectedLampId, setSelectedLampId] = useState(() => {
    if (typeof window === 'undefined') return null;
    const lampe = new URLSearchParams(window.location.search).get('lampe');
    return lampe && devices[lampe] && LIGHT_TYPES.has(devices[lampe].type) ? lampe : null;
  });
  const skipAutoSelect = useRef(Boolean(selectedLampId));

  const devicesByRoom = useMemo(() => {
    const byRoom = {};
    for (const device of Object.values(devices)) {
      if (!device.room) continue;
      (byRoom[device.room] ||= []).push(device);
    }
    return byRoom;
  }, [devices]);

  const room = rooms.find((item) => item.id === selectedRoomId) ?? rooms[0];
  const roomDevices = devicesByRoom[room.id] ?? EMPTY;
  const lights = useMemo(
    () => roomDevices.filter((device) => LIGHT_TYPES.has(device.type)),
    [roomDevices]
  );
  const plugs = useMemo(
    () => roomDevices.filter((device) => device.type === DEVICE_TYPES.TPLINK),
    [roomDevices]
  );
  const climate = roomDevices.find((device) => device.type === DEVICE_TYPES.CLIM_MOBILE);
  const alexa = roomDevices.find((device) => device.type === DEVICE_TYPES.ALEXA);
  const tv = roomDevices.find((device) => device.type === DEVICE_TYPES.TV);
  const selectedLamp = lights.find((device) => device.id === selectedLampId) ?? null;

  const roomScene = useMemo(() => {
    const roomDeviceIds = new Set(roomDevices.map((device) => device.id));
    return (
      scenes.find((scene) => {
        const ids = Object.keys(scene.deviceStates ?? {});
        return ids.length > 0 && ids.every((id) => roomDeviceIds.has(id));
      }) ?? null
    );
  }, [scenes, roomDevices]);

  const lightOn = lights.filter((light) => light.on).length;
  const lightTotal = lights.length;
  const lightSummary =
    lightTotal === 0
      ? 'Aucune lumière pilotable'
      : lightOn === 0
        ? `Aucune lumière allumée sur ${lightTotal}`
        : `${lightOn} lumière${lightOn > 1 ? 's' : ''} allumée${lightOn > 1 ? 's' : ''} sur ${lightTotal}`;

  const roomSensor = zigbeeSensors?.[room.id] ?? null;
  const sensorTemp = Number.isFinite(roomSensor?.temperature) ? roomSensor.temperature : null;
  const sensorHumidity = Number.isFinite(roomSensor?.humidity) ? roomSensor.humidity : null;
  const roomTemp =
    sensorTemp ??
    (room.id === 'sejour' ? air.data?.indoorTemp ?? netatmo.indoorTemp : climate?.currentTemp ?? null);
  const roomHumidity =
    sensorHumidity ??
    (room.id === 'sejour' ? air.data?.indoorHumidity ?? netatmo.indoorHumidity : null);
  const co2Info =
    room.id === 'sejour' && air.data?.co2 != null ? co2Level(air.data.co2) : null;
  const contextParts = [
    surfaceLabel(room.surface),
    lightSummary,
    roomTemp != null ? formatTemp(roomTemp) : null,
    roomHumidity != null ? `Humidité ${formatPctFr(roomHumidity)}` : null,
  ].filter(Boolean);

  // Lien profond : la pièce (et éventuellement la lampe) peut venir de l'URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const piece = params.get('piece');
    const lampe = params.get('lampe');
    const lampDevice = lampe ? devices[lampe] : null;

    if (lampDevice && LIGHT_TYPES.has(lampDevice.type)) {
      setSelectedRoomId(lampDevice.room);
      setSelectedLampId(lampDevice.id);
    } else if (piece && rooms.some((item) => item.id === piece)) {
      setSelectedRoomId(piece);
    }
    // Uniquement au montage : la suite du composant pilote l'URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sur ordinateur, la première lampe est prête à être réglée. Sur mobile,
  // le panneau reste fermé tant que l'utilisateur n'a pas touché une carte.
  useEffect(() => {
    if (skipAutoSelect.current) {
      skipAutoSelect.current = false;
      return;
    }
    if (!lights.length) {
      if (selectedLampId != null) setSelectedLampId(null);
      return;
    }
    if (selectedLampId && lights.some((light) => light.id === selectedLampId)) return;
    setSelectedLampId(isMobile ? null : lights[0].id);
  }, [lights, selectedLampId, isMobile]);

  // Maintient l'URL synchronisée avec la pièce et la lampe sélectionnées.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('piece', room.id);
    if (selectedLampId) url.searchParams.set('lampe', selectedLampId);
    else url.searchParams.delete('lampe');
    window.history.replaceState(null, '', url);
  }, [room.id, selectedLampId]);

  // En quittant la fiche pièce, on retire les paramètres de lien profond.
  useEffect(
    () => () => {
      const url = new URL(window.location.href);
      url.searchParams.delete('piece');
      url.searchParams.delete('lampe');
      window.history.replaceState(null, '', url);
    },
    []
  );

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const piece = params.get('piece');
      const lampe = params.get('lampe');
      const lampDevice = lampe ? devices[lampe] : null;
      if (lampDevice && LIGHT_TYPES.has(lampDevice.type)) {
        setSelectedRoomId(lampDevice.room);
        setSelectedLampId(lampDevice.id);
      } else if (piece && rooms.some((item) => item.id === piece)) {
        setSelectedRoomId(piece);
        setSelectedLampId(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [devices, rooms, setSelectedRoomId]);

  // Feuille « Réglage » sur mobile : Échap la referme.
  useEffect(() => {
    if (!isMobile || !selectedLamp) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSelectedLampId(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isMobile, selectedLamp]);

  const selectRoom = (roomId) => {
    setSelectedRoomId(roomId);
    setSelectedLampId(null);
  };

  const equipment = [];
  // La clim d'abord : c'est l'équipement qu'on vient régler le plus souvent,
  // et la carte TV non appairée prenait toute la largeur au-dessus d'elle.
  if (climate) equipment.push(<RoomClimateCard key="climate" device={climate} />);
  if (tv) equipment.push(<RoomTvCard key="tv" device={tv} />);
  if (alexa) equipment.push(<RoomAlexaCard key="alexa" device={alexa} />);
  if (plugs.length) {
    // Quatre équipements en trois colonnes : la TV en occupe deux, la carte
    // Prises prend les deux colonnes restantes pour ne pas laisser de vide.
    equipment.push(
      <RoomPlugsCard key="plugs" devices={plugs} span={equipment.length === 3} />
    );
  }
  const equipmentColumns =
    equipment.length >= 3
      ? 'sm:grid-cols-2 lg:grid-cols-3'
      : equipment.length === 2
        ? 'sm:grid-cols-2'
        : 'grid-cols-1';

  return (
    <div className="orion-home relative flex h-full min-h-0 w-full flex-col overflow-hidden text-text">
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 lg:flex-row lg:p-4">
        <RoomNav
          rooms={rooms}
          devicesByRoom={devicesByRoom}
          selectedRoomId={room.id}
          onSelect={selectRoom}
          onBack={() => setPage('home')}
        />

        <main className="orion-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain">
          <header className="relative z-30 flex shrink-0 flex-col gap-3 bg-[#0d0b1a] pb-2 pt-1 shadow-[0_10px_18px_rgba(13,11,26,0.92)] lg:sticky lg:top-0 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <h1 className="text-[30px] font-semibold leading-9 tracking-[-0.02em] text-text">
                {room.name}
              </h1>
              <p className="mt-1 text-[12px] leading-5 text-muted">
                {contextParts.map((part, index) => (
                  <Fragment key={part + index}>
                    {index > 0 && ' · '}
                    {part}
                  </Fragment>
                ))}
                {co2Info && (
                  <>
                    {contextParts.length > 0 && ' · '}
                    <button
                      type="button"
                      onClick={() => setPage('air')}
                      aria-label={`CO₂ ${Math.round(air.data.co2)}\u00A0ppm, ${co2Info.label.toLowerCase()} : voir la page Air`}
                      className="-my-3 inline-flex min-h-11 items-center rounded-field px-1 text-accent-hover underline decoration-accent-hover/40 underline-offset-2 transition-colors hover:text-text"
                    >
                      CO₂ {Math.round(air.data.co2)}
                      {'\u00A0'}ppm ({co2Info.label.toLowerCase()})
                    </button>
                  </>
                )}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {roomScene && (
                <button
                  type="button"
                  onClick={() => applyScene(roomScene.id)}
                  aria-pressed={activeScene === roomScene.id}
                  title={roomScene.description || roomScene.label}
                  className={`flex min-h-11 items-center gap-2 rounded-field border px-3 text-[12px] font-semibold transition-colors ${
                    activeScene === roomScene.id
                      ? 'border-accent-hover bg-accent text-white shadow-[0_0_18px_rgba(124,92,255,0.45)]'
                      : 'border-accent/60 bg-accent/15 text-text hover:bg-accent/25'
                  }`}
                >
                  <Sparkles size={15} aria-hidden="true" />
                  Ambiance · {roomScene.label}
                </button>
              )}
              {lights.length > 0 && (
                <button
                  type="button"
                  onClick={() => setRoomLights(room.id, false)}
                  className="flex min-h-11 items-center gap-2 rounded-field border border-text/20 bg-text px-3 text-[12px] font-semibold text-[#17142b] transition-colors hover:bg-white"
                >
                  <Power size={15} aria-hidden="true" />
                  Tout éteindre
                </button>
              )}
            </div>
          </header>

          {lights.length > 0 ? (
            <div className="grid scroll-mt-28 shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4">
              {lights.map((light) => (
                <LightCard
                  key={light.id}
                  device={light}
                  selected={light.id === selectedLamp?.id}
                  onSelect={() => setSelectedLampId(light.id)}
                  onToggle={toggleDevice}
                />
              ))}
            </div>
          ) : (
            <div className="flex min-h-[116px] shrink-0 items-center justify-center rounded-card border border-dashed border-border bg-surface/60 px-4 text-center">
              <p className="text-[12px] text-muted-2">
                Aucune lumière pilotable dans cette pièce.
              </p>
            </div>
          )}

          {equipment.length > 0 && (
            <div className={`grid scroll-mt-28 shrink-0 gap-2.5 ${equipmentColumns}`}>{equipment}</div>
          )}
        </main>

        <aside
          aria-label="Réglage"
          className="orion-scroll hidden w-[300px] shrink-0 flex-col overflow-y-auto rounded-panel border border-border bg-surface p-4 lg:flex"
        >
          <div className="mb-3 flex h-7 shrink-0 items-center">
            <h2 className="text-[15px] font-semibold text-text">Réglage</h2>
          </div>
          <div className="min-h-0 flex-1">
            <LightTuner device={selectedLamp} />
          </div>
        </aside>
      </div>

      {isMobile && selectedLamp && (
        <>
          <button
            type="button"
            aria-label="Fermer le réglage"
            onClick={() => setSelectedLampId(null)}
            className="fixed inset-0 z-40 bg-black/55"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Réglage de ${selectedLamp.name}`}
            className="orion-sheet-up fixed inset-x-0 bottom-0 z-50 max-h-[76dvh] overflow-y-auto rounded-t-panel border-t border-border bg-surface p-4 pb-[calc(16px+var(--safe-bottom))] shadow-[0_-18px_60px_rgba(0,0,0,0.55)]"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
            <LightTuner
              device={selectedLamp}
              mobile
              onClose={() => setSelectedLampId(null)}
            />
          </div>
        </>
      )}
    </div>
  );
}
