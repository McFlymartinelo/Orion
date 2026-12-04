import { formatCost, formatEnergy, formatWatts } from '../../data/energy';

const roomName = (rooms, id) => rooms.find((room) => room.id === id)?.name ?? id;

export default function EnergyRoomsBody({ energy }) {
  const { byRoom, rooms, counterKwh, estimate } = energy;
  const { measuredW, lightsW, alexaW, baseW, totalW, lightsOn, alexaCount } = estimate;

  // Les prises sont mesurées, les lumières et Alexas estimées (puissance
  // nominale × luminosité). Le socle (frigo, box, veilles) n'est rattaché à
  // aucune pièce : il apparaît en dernier pour que la somme des barres = total.
  const rows = byRoom.map((room) => ({
    key: room.id,
    name: roomName(rooms, room.id),
    measuredW: room.measuredW,
    estimatedW: room.estimatedW,
    totalW: room.totalW,
  }));
  if (baseW > 0) {
    rows.push({
      key: 'base',
      name: 'Socle logement',
      measuredW: 0,
      estimatedW: baseW,
      totalW: baseW,
    });
  }
  const maxW = Math.max(1, ...rows.map((row) => row.totalW));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-3 pb-1 text-[9px] text-slate-500">
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-400" /> mesuré
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-300/80" /> estimé
        </span>
      </div>

      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
        {rows.map((row) => (
          <div key={row.key} className="flex items-center gap-2 text-[11px]">
            <span
              className={`w-24 shrink-0 truncate ${
                row.key === 'base' ? 'text-slate-500' : 'text-slate-300'
              }`}
            >
              {row.name}
            </span>
            <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-sky-400"
                style={{ width: `${(row.measuredW / maxW) * 100}%` }}
              />
              <div
                className="h-full bg-amber-300/80"
                style={{ width: `${(row.estimatedW / maxW) * 100}%` }}
              />
            </div>
            <b className="w-14 shrink-0 text-right tabular-nums text-white">
              {formatWatts(row.totalW)}
            </b>
          </div>
        ))}
        {!rows.length && <p className="text-xs text-slate-500">Aucun équipement connu.</p>}
      </div>

      <div className="mt-2 shrink-0 border-t border-white/10 pt-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[9px] uppercase tracking-wide text-slate-500">
            Total logement · estimé
          </p>
          <p className="font-display text-base font-bold text-emerald-300">{formatWatts(totalW)}</p>
        </div>
        <p className="text-[9px] leading-relaxed text-slate-400">
          Prises {formatWatts(measuredW)} · Lumières {formatWatts(lightsW)}
          {lightsOn > 0 && ` (${lightsOn} allumée${lightsOn > 1 ? 's' : ''})`} · Alexa{' '}
          {formatWatts(alexaW)}
          {alexaCount > 0 && ` (${alexaCount} enceintes)`} · Socle {formatWatts(baseW)}
        </p>
        <p className="text-[9px] leading-relaxed text-slate-500">
          ≈ {formatCost(totalW / 1000)}/h à cette puissance · compteur prises{' '}
          <b className="text-slate-300">{formatEnergy(counterKwh)}</b> ({formatCost(counterKwh)}).
        </p>
        <p className="text-[9px] leading-relaxed text-slate-500">
          Estimation hors chauffage, eau chaude et appareils non suivis.
        </p>
      </div>
    </div>
  );
}
