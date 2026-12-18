import { useMemo } from 'react';
import { ArrowRight, Thermometer } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import useLayoutStore from '../../store/useLayoutStore';
import { LIGHT_DEVICE_TYPES } from '../../data/mockData';
import { formatTemp } from '../../utils/format';
import Switch44 from '../rooms/Switch44';

/**
 * Tuiles des pièces. Toucher la tuile bascule toutes les lumières de la pièce ;
 * toucher le nom ouvre la fiche de la pièce (page « Pièces »).
 */
export default function RoomTiles({ variant = 'full' }) {
  const rooms = useOrionStore((s) => s.rooms);
  const devices = useOrionStore((s) => s.devices);
  const indoorTemp = useOrionStore((s) => s.netatmo.indoorTemp);
  const zigbeeSensors = useOrionStore((s) => s.zigbee?.sensors);
  const toggleRoomLights = useOrionStore((s) => s.toggleRoomLights);
  const setPage = useLayoutStore((s) => s.setPage);
  const setSelectedRoomId = useLayoutStore((s) => s.setSelectedRoomId);

  const entries = useMemo(() => {
    const byRoom = new Map();
    for (const device of Object.values(devices)) {
      if (!LIGHT_DEVICE_TYPES.has(device.type) || !device.room) continue;
      if (!byRoom.has(device.room)) byRoom.set(device.room, []);
      byRoom.get(device.room).push(device);
    }

    return rooms
      .map((room) => {
        const lights = byRoom.get(room.id) ?? [];
        const sensorTemp = zigbeeSensors?.[room.id]?.temperature;
        return {
          room,
          total: lights.length,
          on: lights.filter((light) => light.on).length,
          temp: Number.isFinite(sensorTemp)
            ? sensorTemp
            : room.id === 'sejour'
              ? indoorTemp
              : null,
        };
      })
      .filter((entry) => entry.total > 0);
  }, [rooms, devices, indoorTemp, zigbeeSensors]);

  const openRoom = (roomId) => {
    setSelectedRoomId(roomId);
    setPage('rooms');
  };

  if (variant === 'compact') {
    return (
      <section className="shrink-0" aria-label="Pièces">
        <div className="mb-2 flex items-center justify-between gap-2 px-4">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-text">Pièces</h2>
          <button
            type="button"
            onClick={() => setPage('rooms')}
            className="flex min-h-11 items-center gap-1 rounded-full px-1 text-[12px] font-medium text-muted transition-colors hover:text-text"
          >
            Tout voir
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>

        {entries.length > 0 ? (
          <ul className="mx-4 overflow-hidden rounded-card border border-border bg-surface">
            {entries.map(({ room, total, on, temp }) => {
              const anyOn = on > 0;
              const status =
                on === 0
                  ? `0 / ${total} allumée${total === 1 ? '' : 's'}`
                  : `${on} / ${total} allumée${on === 1 ? '' : 's'}`;

              return (
                <li key={room.id} className="border-b border-border/70 last:border-b-0">
                  <div className="flex min-h-16 items-center gap-1 pl-3 pr-1">
                    <button
                      type="button"
                      onClick={() => openRoom(room.id)}
                      className="flex min-h-16 min-w-0 flex-1 items-center gap-2.5 rounded-field text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-hover"
                    >
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                          anyOn
                            ? 'bg-on shadow-[0_0_10px_#f5b453]'
                            : 'bg-[#3a3560]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold leading-5 text-text">
                          {room.name}
                        </span>
                        <span
                          className={`block truncate text-[12px] leading-4 ${
                            anyOn ? 'text-[#f5d19b]' : 'text-muted-2'
                          }`}
                        >
                          {status}
                          {temp != null ? ` · ${formatTemp(temp)}` : ''}
                        </span>
                      </span>
                    </button>

                    <Switch44
                      on={anyOn}
                      onClick={() => toggleRoomLights(room.id)}
                      label={`${anyOn ? 'Éteindre' : 'Allumer'} les lumières de ${room.name}`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mx-4 flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-card border border-border bg-surface p-4 text-center">
            <p className="text-[12px] leading-snug text-muted">
              Aucune lumière pilotable n’est disponible pour l’instant.
            </p>
            <button
              type="button"
              onClick={() => setPage('rooms')}
              className="min-h-11 rounded-field border border-accent/60 bg-accent/15 px-3 text-[12px] font-semibold text-text transition-colors hover:bg-accent/25"
            >
              Voir les pièces
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden" aria-label="Pièces">
      <div className="mb-2 flex h-6 shrink-0 items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-text">Pièces</h2>
        <button
          type="button"
          onClick={() => setPage('rooms')}
          className="flex min-h-11 items-center gap-1 rounded-full px-1 text-[11px] font-medium text-muted transition-colors hover:text-text"
        >
          Tout voir
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>

      {entries.length > 0 ? (
        <div className="orion-home-rooms orion-scroll grid min-h-0 flex-1 auto-rows-[minmax(84px,1fr)] gap-2.5 overflow-y-auto overscroll-contain pr-0.5">
          {entries.map(({ room, total, on, temp }) => {
            const anyOn = on > 0;
            const status = anyOn
              ? `${on} / ${total} lumière${total > 1 ? 's' : ''} allumée${total > 1 ? 's' : ''}`
              : 'Tout éteint';
            const compactStatus = anyOn
              ? `${on}/${total} allumée${on > 1 ? 's' : ''}`
              : 'Tout éteint';

            return (
              <div
                key={room.id}
                className={`orion-room-tile relative flex min-h-[84px] flex-col overflow-hidden rounded-card border p-3 transition-colors duration-150 ${
                  anyOn
                    ? 'border-[#4a3a2a] bg-[#241f30]'
                    : 'border-border bg-surface hover:bg-surface-2'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleRoomLights(room.id)}
                  aria-pressed={anyOn}
                  aria-label={`${anyOn ? 'Éteindre' : 'Allumer'} les lumières de ${room.name}`}
                  className="absolute inset-0 z-0 rounded-card outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-hover"
                />

                <div className="pointer-events-none relative z-10 flex h-full min-h-0 flex-col justify-between gap-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        openRoom(room.id);
                      }}
                      className="orion-room-name pointer-events-auto min-h-11 min-w-0 max-w-full break-words py-2 text-left text-[13px] font-semibold leading-4 text-text transition-colors hover:text-accent-hover"
                    >
                      {room.name}
                    </button>
                    <span
                      className="orion-room-tile-inline-status hidden min-w-0 truncate text-[11px] leading-4"
                      aria-hidden="true"
                    >
                      <span className={anyOn ? 'text-[#f5d19b]' : 'text-muted-2'}>
                        · {compactStatus}
                      </span>
                    </span>
                    {anyOn && (
                      <span
                        className="orion-room-tile-dot ml-auto h-2 w-2 shrink-0 rounded-full bg-on shadow-[0_0_10px_#f5b453]"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="orion-room-tile-bottom flex items-end justify-between gap-2">
                    <p
                      className={`text-[11px] leading-4 ${
                        anyOn ? 'text-[#f5d19b]' : 'text-muted-2'
                      }`}
                    >
                      {status}
                    </p>
                    {temp != null && (
                      <p className="flex shrink-0 items-center gap-1 text-[11px] leading-4 text-muted">
                        <Thermometer size={11} aria-hidden="true" />
                        {formatTemp(temp)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex min-h-[120px] flex-1 flex-col items-center justify-center gap-2 rounded-card border border-border bg-surface p-4 text-center">
          <p className="text-[12px] leading-snug text-muted">
            Aucune lumière pilotable n’est disponible pour l’instant.
          </p>
          <button
            type="button"
            onClick={() => setPage('rooms')}
            className="min-h-11 rounded-field border border-accent/60 bg-accent/15 px-3 text-[11px] font-semibold text-text transition-colors hover:bg-accent/25"
          >
            Voir les pièces
          </button>
        </div>
      )}
    </section>
  );
}
