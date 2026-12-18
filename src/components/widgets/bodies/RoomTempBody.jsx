import useOrionStore from '../../../store/useOrionStore';
import { trendArrow } from '../../../utils/airQuality';
import { clampRatio, fmtPct, fmtTemp } from './bodyUtils';

/**
 * Température d'une pièce : capteur Zigbee de la pièce s'il est configuré
 * (ZIGBEE_SENSORS), sinon station Netatmo pour le séjour.
 * @param {{ widget: Object, bh: number }} props
 */
export default function RoomTempBody({ widget, bh }) {
  const rooms = useOrionStore((s) => s.rooms);
  const netatmo = useOrionStore((s) => s.netatmo);
  const isGlobal = widget.room === 'all';
  const roomId = isGlobal ? 'sejour' : widget.room;
  const sensor = useOrionStore((s) => s.zigbee?.sensors?.[roomId] ?? null);
  const room = rooms.find((r) => r.id === roomId);

  const sensorTemp = Number.isFinite(sensor?.temperature) ? sensor.temperature : null;
  const netatmoTemp =
    roomId === 'sejour' && Number.isFinite(netatmo.indoorTemp) ? netatmo.indoorTemp : null;
  const temp = sensorTemp ?? netatmoTemp;
  const fromZigbee = sensorTemp != null;

  if (temp == null) {
    const message = sensor
      ? sensor.error
        ? 'Capteur Zigbee hors ligne.'
        : 'Capteur Zigbee en attente de mesure…'
      : 'Aucun capteur de température dans cette pièce.';
    return (
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        <p className="truncate text-[11px] font-semibold text-slate-200">{room?.name ?? 'Pièce'}</p>
        <p className="mt-0.5 text-[9px] leading-snug text-slate-500">{message}</p>
      </div>
    );
  }

  const humidity = fromZigbee
    ? Number.isFinite(sensor.humidity)
      ? sensor.humidity
      : null
    : Number.isFinite(netatmo.indoorHumidity)
      ? netatmo.indoorHumidity
      : null;
  const comfort = temp < 18 ? 'Frais' : temp > 25 ? 'Chaud' : 'Confortable';
  const tone =
    temp < 18 || temp > 25 ? 'text-amber-300' : 'text-emerald-300';
  const ratio = clampRatio((temp - 16) / 10);
  const marker = Math.min(98, Math.max(2, ratio * 100));
  const offline = fromZigbee && (sensor.available === false || Boolean(sensor.error));
  const subline = [
    isGlobal ? 'Séjour' : room?.name ?? 'Pièce',
    humidity != null ? fmtPct(humidity) : null,
    fromZigbee && sensor.battery != null ? `pile ${Math.round(sensor.battery)} %` : null,
    offline ? 'hors ligne' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const trend = trendArrow(fromZigbee ? sensor.trend : netatmo.tempTrend);

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center gap-1">
      <div className="flex min-w-0 items-end gap-2">
        <p className="orion-watts font-display text-xl font-bold leading-6 tabular-nums text-white">
          {fmtTemp(temp)}
          <span className="ml-1 text-[10px] text-amber-300">{trend}</span>
        </p>
        <div className="min-w-0 pb-0.5">
          <p className={`truncate text-[10px] font-semibold ${offline ? 'text-slate-400' : tone}`}>
            {comfort}
          </p>
          <p className="truncate text-[9px] text-slate-500" title={subline}>
            {subline}
          </p>
        </div>
      </div>
      {bh >= 58 && (
        <div className="relative h-1.5 shrink-0 overflow-hidden rounded-full bg-gradient-to-r from-sky-400/50 via-emerald-400/60 to-amber-400/60">
          <span
            className="absolute top-1/2 h-3 w-1 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            style={{ left: `calc(${marker}% - 2px)` }}
          />
        </div>
      )}
    </div>
  );
}
