import { formatCost, formatEnergy, formatWatts } from '../../data/energy';
import Switch from '../widgets/Switch';

export default function EnergyPlugsBody({ energy }) {
  const { plugs, allPlugs, rooms, maxPlug, selectDevice, toggleDevice } = energy;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden pr-0.5">
        {plugs.map((d) => {
          const watts = d.on ? d.watts || 0 : 0;
          return (
            <div key={d.id}>
              <div className="flex min-w-0 items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => selectDevice(d.id)}
                  className="min-w-0 flex-1 truncate text-left font-medium text-slate-100"
                  title="Ouvrir le détail"
                >
                  {d.name}
                </button>
                <b className="tabular-nums text-white">{d.on ? formatWatts(d.watts) : 'Éteinte'}</b>
                <Switch on={d.on} onClick={() => toggleDevice(d.id)} label={d.name} />
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-sky-400"
                  style={{ width: `${(watts / maxPlug) * 100}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-slate-500">
                {rooms.find((r) => r.id === d.room)?.name} · compteur {formatEnergy(d.energyKwh)} ·{' '}
                {formatCost(d.energyKwh)}
                {d.voltage != null && ` · ${Math.round(d.voltage)} V`}
              </p>
            </div>
          );
        })}
        {!plugs.length && <p className="text-xs text-slate-500">Aucune prise avec compteur.</p>}
        {allPlugs.length > plugs.length && (
          <p className="mt-2 text-[10px] text-amber-300/80">
            {allPlugs.length - plugs.length} prise
            {allPlugs.length - plugs.length > 1 ? 's' : ''} hors ligne ou en synchro masquée
            {allPlugs.length - plugs.length > 1 ? 's' : ''}.
          </p>
        )}
      </div>
    </div>
  );
}
