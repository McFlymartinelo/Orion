import useOrionStore from '../../../store/useOrionStore';
import { clampRatio, fmtPct, fmtTemp } from './bodyUtils';

/**
 * Température d'une pièce (capteur Netatmo du séjour uniquement).
 * @param {{ widget: Object, bh: number }} props
 */
export default function RoomTempBody({ widget, bh }) {
  const rooms = useOrionStore((s) => s.rooms);
  const netatmo = useOrionStore((s) => s.netatmo);
  const room = rooms.find((r) => r.id === widget.room);
  const isGlobal = widget.room === 'all';
  // Un seul capteur Netatmo (séjour) : on l'annonce clairement dans les autres pièces.
  const hasSensor = isGlobal || widget.room === 'sejour';
  const temp = hasSensor ? netatmo.indoorTemp : null;

  if (!hasSensor) {
    return (
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        <p className="truncate text-[11px] font-semibold text-slate-200">{room?.name ?? 'Pièce'}</p>
        <p className="mt-0.5 text-[9px] leading-snug text-slate-500">
          Aucun capteur de température dans cette pièce.
        </p>
      </div>
    );
  }

  const comfort =
    temp == null ? '—' : temp < 18 ? 'Frais' : temp > 25 ? 'Chaud' : 'Confortable';
  const tone =
    temp == null
      ? 'text-slate-400'
      : temp < 18 || temp > 25
        ? 'text-amber-300'
        : 'text-emerald-300';
  const ratio = clampRatio((temp - 16) / 10);
  const marker = Math.min(98, Math.max(2, ratio * 100));

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center gap-1">
      <div className="flex min-w-0 items-end gap-2">
        <p className="orion-watts font-display text-xl font-bold leading-6 tabular-nums text-white">
          {fmtTemp(temp)}
          {netatmo.tempTrend === 'up' && <span className="ml-1 text-[10px] text-amber-300">↑</span>}
          {netatmo.tempTrend === 'down' && <span className="ml-1 text-[10px] text-sky-300">↓</span>}
        </p>
        <div className="min-w-0 pb-0.5">
          <p className={`truncate text-[10px] font-semibold ${tone}`}>{comfort}</p>
          <p className="truncate text-[9px] text-slate-500">
            {isGlobal ? 'Séjour' : room?.name} · {fmtPct(netatmo.indoorHumidity)}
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
