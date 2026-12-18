import { useMemo } from 'react';
import { BatteryMedium, Droplets, Radio } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import { formatPctFr, formatTempFr, humidityLevel, trendArrow } from '../../utils/airQuality';

const asNumber = (value) => {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

function relativeAge(iso) {
  if (!iso) return null;
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return null;
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60_000));
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes}\u00A0min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours}\u00A0h`;
  return `il y a ${Math.floor(hours / 24)}\u00A0j`;
}

/**
 * Thermomètres Zigbee mappés par pièce (ZIGBEE_SENSORS) : dernière température,
 * humidité, pile, tendance et fraîcheur du relevé. Complète la station Netatmo
 * sur la page Air.
 */
export default function AirSensorsCard() {
  const rooms = useOrionStore((state) => state.rooms);
  const sensors = useOrionStore((state) => state.zigbee?.sensors);

  const entries = useMemo(() => {
    const order = new Map(rooms.map((room, index) => [room.id, index]));
    return Object.values(sensors ?? {})
      .map((sensor) => ({ sensor, room: rooms.find((room) => room.id === sensor.room) }))
      .sort(
        (a, b) =>
          (order.get(a.sensor.room) ?? Number.MAX_SAFE_INTEGER) -
          (order.get(b.sensor.room) ?? Number.MAX_SAFE_INTEGER)
      );
  }, [rooms, sensors]);

  if (entries.length === 0) return null;

  const online = entries.filter(
    ({ sensor }) => sensor.available !== false && !sensor.error
  ).length;

  return (
    <section
      aria-label="Thermomètres Zigbee"
      className="shrink-0 rounded-card border border-border bg-surface p-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[12px] font-semibold text-text">
          <Radio size={13} aria-hidden="true" className="text-muted-2" />
          Thermomètres Zigbee
        </h2>
        <span className="shrink-0 text-[10px] text-muted-2">
          {online}/{entries.length} en ligne
        </span>
      </div>

      <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {entries.map(({ sensor, room }) => {
          const temp = asNumber(sensor.temperature);
          const humidity = asNumber(sensor.humidity);
          const battery = asNumber(sensor.battery);
          const offline = sensor.available === false || Boolean(sensor.error);
          const humidityInfo = humidityLevel(humidity);
          const comfort =
            temp == null ? 'En attente' : temp < 18 ? 'Frais' : temp > 25 ? 'Chaud' : 'Confortable';
          const tempWarm = temp != null && (temp < 18 || temp > 25);
          const age = relativeAge(sensor.lastSeen);
          const detail = offline
            ? `Dernier relevé${age ? ` ${age}` : ''}`
            : [comfort, age].filter(Boolean).join(' · ');
          const title = [sensor.name, sensor.error].filter(Boolean).join(' · ') || undefined;

          return (
            <article
              key={sensor.room}
              title={title}
              className={`min-w-0 rounded-field border border-border bg-surface-2 px-2.5 py-2 ${
                offline ? 'opacity-75' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[11px] font-semibold text-text">
                  {room?.name ?? sensor.room}
                </p>
                <span className="flex shrink-0 items-center gap-1 text-[9px] text-muted-2">
                  {offline ? (
                    <span className="font-semibold text-[#f5b453]">hors ligne</span>
                  ) : (
                    battery != null && (
                      <span
                        className={`flex items-center gap-0.5 ${battery <= 20 ? 'text-[#f5b453]' : ''}`}
                      >
                        <BatteryMedium size={11} aria-hidden="true" />
                        {Math.round(battery)}
                        {'\u00A0'}%
                      </span>
                    )
                  )}
                </span>
              </div>

              <div className="mt-1 flex min-w-0 items-end justify-between gap-2">
                <p
                  className={`shrink-0 text-[22px] font-bold leading-6 tabular-nums ${
                    temp == null ? 'text-muted-2' : tempWarm ? 'text-[#f5b453]' : 'text-text'
                  }`}
                >
                  {temp != null ? formatTempFr(temp) : '—'}
                  {temp != null && sensor.trend && (
                    <span
                      className="ml-1 text-[11px] font-semibold text-[#f5b453]"
                      aria-hidden="true"
                    >
                      {trendArrow(sensor.trend)}
                    </span>
                  )}
                </p>
                <div className="min-w-0 text-right">
                  <p className="flex items-center justify-end gap-1 text-[12px] font-semibold tabular-nums text-text">
                    <Droplets size={11} aria-hidden="true" className="shrink-0 text-[#7dd3fc]" />
                    {humidity != null ? formatPctFr(humidity) : '—'}
                    {humidityInfo && (
                      <span
                        className="text-[9px] font-semibold"
                        style={{ color: humidityInfo.color }}
                      >
                        {humidityInfo.label}
                      </span>
                    )}
                  </p>
                  <p className="truncate text-[9px] leading-3 text-muted-2">{detail}</p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
