import { ArrowLeft } from 'lucide-react';
import useOrionStore from '../store/useOrionStore';
import { DEVICE_TYPES } from '../data/mockData';
import { deviceProfile } from '../data/deviceProfiles';
import ClimateControlWidget from './ClimateControlWidget';
import PlugControlWidget from './PlugControlWidget';
import LightControlWidget from './LightControlWidget';
import AssistantWidget from './AssistantWidget';
import TvControlWidget from './TvControlWidget';
import WineCellarWidget from './WineCellarWidget';
import DeviceHero from './DeviceHero';

function DeviceOverlayHeader({ device, onBack }) {
  const roomName = useOrionStore((s) => s.rooms.find((r) => r.id === device.room)?.name);
  const profile = deviceProfile(device);
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">
      <button
        type="button"
        onClick={onBack}
        className="flex h-11 items-center gap-2 rounded-full border border-border bg-surface-2 px-3.5 text-text transition hover:bg-[#2a2547] active:scale-95"
        aria-label="Retour"
      >
        <ArrowLeft size={18} />
        <span className="text-sm font-medium">Retour</span>
      </button>
      <div className="min-w-0">
        <p className="truncate text-[11px] text-muted-2">
          {roomName || 'Orion'} · {profile.model}
        </p>
        <h2 className="truncate text-base font-semibold text-text">{device.name}</h2>
      </div>
    </div>
  );
}

function deviceWidget(device) {
  switch (device.type) {
    case DEVICE_TYPES.CLIM_MOBILE:
      return <ClimateControlWidget deviceId={device.id} />;
    case DEVICE_TYPES.TPLINK:
      return <PlugControlWidget deviceId={device.id} />;
    case DEVICE_TYPES.HUE:
    case DEVICE_TYPES.HUE_PLAY:
    case DEVICE_TYPES.YEELIGHT_STRIP:
    case DEVICE_TYPES.YEELIGHT:
      return <LightControlWidget deviceId={device.id} />;
    case DEVICE_TYPES.ALEXA:
      return <AssistantWidget deviceId={device.id} />;
    case DEVICE_TYPES.TV:
      return <TvControlWidget deviceId={device.id} />;
    case DEVICE_TYPES.WINE_CELLAR:
      return <WineCellarWidget device={device} />;
    default:
      return (
        <div className="rounded-card border border-border bg-surface p-5 text-sm text-muted">
          Pas de contrôle pour cet équipement.
        </div>
      );
  }
}

// Équipements dont la fiche est une feuille latérale : 380 à 420 px en mode
// tablette (< 1600 px, cible principale), 560 px sur web/PC (≥ 1600 px) ;
// feuille montante sur téléphone.
const SIDE_SHEET_TYPES = new Set([
  DEVICE_TYPES.TV,
  DEVICE_TYPES.WINE_CELLAR,
  DEVICE_TYPES.CLIM_MOBILE,
]);

/**
 * Détail d'un équipement : panneau plein hauteur sur la moitié droite du tableau de bord
 * (positionné par rapport au conteneur `relative` du Dashboard, donc dans le cadre tablette).
 */
export default function DeviceOverlay() {
  const selectedDeviceId = useOrionStore((s) => s.selectedDeviceId);
  const device = useOrionStore((s) => (selectedDeviceId ? s.devices[selectedDeviceId] : null));
  const clearSelection = useOrionStore((s) => s.clearSelection);
  if (!device) return null;

  // TV, Cave à vin et Clim utilisent la même feuille latérale ; les autres
  // équipements gardent le panneau plein écran existant.
  const isSideSheet = SIDE_SHEET_TYPES.has(device.type);

  return (
    <div
      className={`orion-slide-in absolute right-0 z-40 flex w-full flex-col overflow-hidden bg-[var(--orion-overlay)] ${
        isSideSheet
          ? 'border-l border-white/10 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:top-auto max-lg:z-50 max-lg:max-h-[92dvh] max-lg:rounded-t-panel max-lg:border-t max-lg:border-l-0 lg:inset-y-0 lg:w-[380px] xl:w-[420px] min-[1600px]:w-[560px]'
          : 'inset-y-0 border-l border-white/10 max-lg:fixed max-lg:z-50 lg:w-1/2'
      }`}
    >
      <DeviceOverlayHeader device={device} onBack={clearSelection} />
      <div className="orion-scroll min-h-0 flex-1 overflow-y-auto p-3">
        <div className="flex flex-col gap-3">
          <DeviceHero device={device} />
          {deviceWidget(device)}
        </div>
      </div>
    </div>
  );
}
