import { formatCost, formatEnergy, formatWatts } from '../../data/energy';
import Switch from '../widgets/Switch';

/**
 * Carte « Par prise » : puissance et compteur de chaque prise avec compteur.
 * Les prises Kasa et Matter déclarées restent visibles même
 * hors ligne ou en attente de synchro, avec leur état, pour ne jamais les
 * faire disparaître de l'affichage.
 */
export default function EnergyPlugsBody({ energy }) {
  const { allPlugs, rooms, maxPlug, selectDevice, toggleDevice } = energy;
  const isOnline = (d) => !d.offline && !d.pending;
  const shown = allPlugs.filter((d) => d.kasaId || d.matterId || isOnline(d));
  const hiddenCount = allPlugs.length - shown.length;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden pr-0.5">
        {shown.map((d) => {
          const known = isOnline(d);
          const watts = known && d.on ? d.watts || 0 : 0;
          const value = !known
            ? d.pending
              ? 'Synchro…'
              : 'Hors ligne'
            : d.on
              ? formatWatts(d.watts)
              : 'Éteinte';
          return (
            <div key={d.id} className={known ? '' : 'opacity-60'}>
              <div className="flex min-w-0 items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => selectDevice(d.id)}
                  className="min-w-0 flex-1 truncate text-left font-medium text-slate-100"
                  title="Ouvrir le détail"
                >
                  {d.name}
                </button>
                <b className="tabular-nums text-white">{value}</b>
                {!d.alwaysOn && (
                  <Switch
                    on={known && Boolean(d.on)}
                    disabled={!known}
                    onClick={() => toggleDevice(d.id)}
                    label={d.name}
                  />
                )}
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-sky-400"
                  style={{ width: `${(watts / maxPlug) * 100}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-slate-500">
                {rooms.find((r) => r.id === d.room)?.name} ·{' '}
                {known ? (
                  <>
                    compteur {formatEnergy(d.energyKwh)} · {formatCost(d.energyKwh)}
                    {d.voltage != null && ` · ${Math.round(d.voltage)} V`}
                  </>
                ) : d.pending ? (
                  'synchro en cours'
                ) : (
                  'prise hors ligne'
                )}
              </p>
            </div>
          );
        })}
        {!shown.length && <p className="text-xs text-slate-500">Aucune prise avec compteur.</p>}
        {hiddenCount > 0 && (
          <p className="mt-2 text-[10px] text-amber-300/80">
            {hiddenCount} prise
            {hiddenCount > 1 ? 's' : ''} hors ligne ou en synchro masquée
            {hiddenCount > 1 ? 's' : ''}.
          </p>
        )}
      </div>
    </div>
  );
}
