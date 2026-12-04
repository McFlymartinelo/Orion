import { ArrowLeft } from 'lucide-react';
import { LIGHT_DEVICE_TYPES } from '../../data/mockData';

function lightStats(devices = []) {
  const lights = devices.filter((device) => LIGHT_DEVICE_TYPES.has(device.type));
  return { total: lights.length, on: lights.filter((device) => device.on).length };
}

/**
 * Colonne gauche de la fiche pièce : retour à l'accueil + liste des pièces.
 * Sur téléphone, la liste devient une rangée de pastilles qui défile.
 */
export default function RoomNav({ rooms, devicesByRoom, selectedRoomId, onSelect, onBack }) {
  return (
    <nav aria-label="Pièces" className="flex w-full shrink-0 flex-col gap-2 lg:w-[210px] lg:min-h-0">
      <button
        type="button"
        onClick={onBack}
        className="flex min-h-11 w-fit items-center gap-2 rounded-field px-2 text-[12px] font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-text focus-visible:ring-2 focus-visible:ring-accent-hover lg:w-full lg:px-3"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Accueil
      </button>

      <div className="hidden h-6 items-center px-2 lg:flex">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-text">Pièces</h2>
      </div>

      <div className="orion-scroll orion-hscroll flex min-h-0 flex-1 gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden lg:pr-1">
        {rooms.map((room) => {
          const stats = lightStats(devicesByRoom[room.id] ?? []);
          const selected = room.id === selectedRoomId;
          const status =
            stats.total === 0
              ? 'Aucune lumière'
              : stats.on > 0
                ? `${stats.on} allumée${stats.on > 1 ? 's' : ''}`
                : 'Éteint';

          return (
            <button
              key={room.id}
              type="button"
              onClick={() => onSelect(room.id)}
              aria-current={selected ? 'true' : undefined}
              className={`orion-room-nav-btn flex min-h-14 w-[148px] shrink-0 flex-col justify-center rounded-field border px-3 py-1.5 text-left transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-accent-hover lg:w-full ${
                selected
                  ? 'border-accent bg-[#2c2552]'
                  : 'border-border bg-surface hover:border-accent-hover/50 hover:bg-surface-2'
              }`}
            >
              <span className="truncate text-[13px] font-semibold text-text">{room.name}</span>
              <span
                className={`orion-room-nav-status mt-0.5 truncate text-[11px] ${
                  stats.on > 0 ? 'text-on' : 'text-muted-2'
                }`}
              >
                {status}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
