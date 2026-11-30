import { formatCost, formatEnergy, formatWatts } from '../../data/energy';

export default function EnergyRoomsBody({ energy }) {
  const { byRoom, maxRoom, counterKwh, unmeasured } = energy;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
        {byRoom.map((r) => (
          <div key={r.name} className="flex items-center gap-2 text-[11px]">
            <span className="w-20 shrink-0 truncate text-slate-300">{r.name}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-amber-300"
                style={{ width: `${(r.watts / maxRoom) * 100}%` }}
              />
            </div>
            <b className="w-14 shrink-0 text-right tabular-nums text-white">{formatWatts(r.watts)}</b>
          </div>
        ))}
      </div>
      <p className="mt-auto shrink-0 pt-3 text-[10px] leading-relaxed text-slate-500">
        Compteur cumulé des prises : <b className="text-slate-300">{formatEnergy(counterKwh)}</b> (
        {formatCost(counterKwh)}). {unmeasured} autre{unmeasured > 1 ? 's' : ''} équipement
        {unmeasured > 1 ? 's' : ''} (éclairage, Alexa…) sans compteur : consommation non mesurée.
      </p>
    </div>
  );
}
