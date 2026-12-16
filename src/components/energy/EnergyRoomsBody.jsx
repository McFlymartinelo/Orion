import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { formatCost, formatEnergy, formatWatts } from '../../data/energy';

const roomName = (rooms, id) => rooms.find((room) => room.id === id)?.name ?? id;

/** Ligne de détail d'une pièce : « Clim 2,0 W », « Cave à vin 8,2 W »… */
function SubRow({ name, value, hint }) {
  return (
    <div
      className="flex items-center justify-between gap-2 text-[10px] leading-4 text-slate-500"
      title={hint}
    >
      <span className="min-w-0 truncate">{name}</span>
      <span className="shrink-0 tabular-nums text-slate-400">{value}</span>
    </div>
  );
}

/** Barre bleue (mesuré) + ambre (estimé), commune aux pièces et au socle. */
function PowerBar({ measuredW, estimatedW, maxW }) {
  return (
    <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
      <div
        className="h-full bg-sky-400"
        style={{ width: `${(measuredW / maxW) * 100}%` }}
      />
      <div
        className="h-full bg-amber-300/80"
        style={{ width: `${(estimatedW / maxW) * 100}%` }}
      />
    </div>
  );
}

/**
 * Groupe de prises d'une pièce (meuble TV) : total mesuré ou estimé, puis
 * répartition par appareil quand on déplie. La répartition d'un groupe mesuré
 * reste une estimation (on ne mesure que la multiprise entière).
 */
function GroupRows({ group, expanded, toggle }) {
  const key = `group:${group.id}`;
  const open = expanded.has(key);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-[10px] leading-4">
        <button
          type="button"
          onClick={() => toggle(key)}
          aria-expanded={open}
          aria-label={`${open ? 'Masquer' : 'Afficher'} le détail de ${group.name}`}
          title={group.name}
          className="flex min-w-0 items-center gap-1 text-left text-slate-400 transition hover:text-white"
        >
          <ChevronRight
            size={9}
            className={`shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
            aria-hidden="true"
          />
          <span className="truncate">{group.shortName ?? group.name}</span>
        </button>
        <span className="shrink-0 tabular-nums text-slate-300">{formatWatts(group.totalW)}</span>
        <span
          className={`w-7 shrink-0 text-right text-[8px] uppercase tracking-wide ${
            group.measured ? 'text-sky-300/80' : 'text-amber-300/80'
          }`}
        >
          {group.measured ? 'mes.' : 'est.'}
        </span>
      </div>

      {open && (
        <div className="ml-3 space-y-0.5 border-l border-white/10 pl-2">
          {group.measured && (
            <p className="text-[8px] leading-3 text-slate-600">Répartition estimée</p>
          )}
          {group.devices.map((device) => (
            <div
              key={device.id}
              className="flex items-center justify-between gap-2 text-[9px] leading-3 text-slate-500"
            >
              <span className="min-w-0 truncate">{device.name}</span>
              <span className="shrink-0 tabular-nums text-slate-400">
                {formatWatts(device.watts)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function EnergyRoomsBody({ energy }) {
  const { byRoom, rooms, counterKwh, estimate } = energy;
  const {
    measuredW,
    lightsW,
    alexaW,
    fixedW,
    groupEstimatedW = 0,
    baseW,
    totalW,
    lightsOn,
    alexaCount,
  } = estimate;

  // Chaque pièce garde son total, avec un dépliage des sous-éléments : groupes
  // du meuble TV, prises mesurées (clim, verres…), cave à vin, lumières, Alexa.
  const rows = byRoom.map((room) => ({
    key: room.id,
    name: roomName(rooms, room.id),
    measuredW: room.measuredW,
    estimatedW: room.estimatedW,
    totalW: room.totalW,
    plugs: room.plugs ?? [],
    fixedLoads: room.fixedLoads ?? [],
    powerGroups: room.powerGroups ?? [],
    lightsW: room.lightsW ?? 0,
    alexaW: room.alexaW ?? 0,
  }));

  // Ouvre par défaut la pièce qui porte une charge fixe (le séjour / la cave).
  const [expanded, setExpanded] = useState(() => {
    const withFixed = byRoom.find((room) => (room.fixedLoads ?? []).length > 0);
    return new Set(withFixed ? [withFixed.id] : []);
  });

  const toggle = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const maxW = Math.max(1, ...rows.map((row) => row.totalW), baseW);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-3 pb-1 text-[9px] text-slate-500">
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-400" /> mesuré
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-300/80" /> estimé
        </span>
        <span className="ml-auto text-slate-600">toucher une pièce</span>
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
        {rows.map((row) => {
          const subs = [
            ...row.plugs.map((plug) => {
              const unknown = Boolean(plug.offline || plug.pending);
              return {
                key: `plug-${plug.id}`,
                name: plug.name,
                value: unknown
                  ? plug.pending
                    ? 'synchro…'
                    : 'hors ligne'
                  : plug.watts > 0
                    ? formatWatts(plug.watts)
                    : 'éteinte',
                hint: unknown
                  ? 'Prise avec compteur, actuellement indisponible'
                  : 'Prise avec compteur (mesurée)',
              };
            }),
            ...row.fixedLoads.map((load) => ({
              key: `fixed-${load.id}`,
              name: load.name,
              value: formatWatts(load.watts),
              hint: 'Charge fixe estimée (moyenne mesurée)',
            })),
            ...(row.lightsW > 0
              ? [
                  {
                    key: 'lights',
                    name: 'Lumières',
                    value: formatWatts(row.lightsW),
                    hint: 'Ampoules allumées (nominal × luminosité)',
                  },
                ]
              : []),
            ...(row.alexaW > 0
              ? [
                  {
                    key: 'alexa',
                    name: 'Alexa',
                    value: formatWatts(row.alexaW),
                    hint: 'Veille et écoute permanentes',
                  },
                ]
              : []),
          ];
          const expandable = subs.length > 0 || row.powerGroups.length > 0;
          const open = expanded.has(row.key);

          return (
            <div key={row.key}>
              <div className="flex items-center gap-2 text-[11px]">
                {expandable ? (
                  <button
                    type="button"
                    onClick={() => toggle(row.key)}
                    aria-expanded={open}
                    aria-label={`${open ? 'Masquer' : 'Afficher'} le détail de ${row.name}`}
                    className="flex w-24 shrink-0 items-center gap-1 text-left text-slate-300 transition hover:text-white"
                  >
                    <ChevronRight
                      size={10}
                      className={`shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{row.name}</span>
                  </button>
                ) : (
                  <span className="flex w-24 shrink-0 items-center gap-1 text-slate-500">
                    <span className="w-[10px] shrink-0" aria-hidden="true" />
                    <span className="truncate">{row.name}</span>
                  </span>
                )}
                <PowerBar
                  measuredW={row.measuredW}
                  estimatedW={row.estimatedW}
                  maxW={maxW}
                />
                <b className="w-14 shrink-0 text-right tabular-nums text-white">
                  {formatWatts(row.totalW)}
                </b>
              </div>

              {open && expandable && (
                <div className="mb-1 ml-[14px] mt-0.5 space-y-0.5 border-l border-white/10 pl-2">
                  {row.powerGroups.map((group) => (
                    <GroupRows
                      key={group.id}
                      group={group}
                      expanded={expanded}
                      toggle={toggle}
                    />
                  ))}
                  {subs.map((sub) => (
                    <SubRow key={sub.key} name={sub.name} value={sub.value} hint={sub.hint} />
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {!rows.length && <p className="text-xs text-slate-500">Aucun équipement connu.</p>}

        {baseW > 0 && (
          <div
            className="flex items-center gap-2 text-[11px]"
            title="Estimation non rattachée à une pièce : frigo, veilles, chargeurs."
          >
            <span className="flex w-24 shrink-0 items-center gap-1 text-slate-500">
              <span className="w-[10px] shrink-0" aria-hidden="true" />
              <span className="truncate">Socle logement</span>
            </span>
            <PowerBar measuredW={0} estimatedW={baseW} maxW={maxW} />
            <b className="w-14 shrink-0 text-right tabular-nums text-white">
              {formatWatts(baseW)}
            </b>
          </div>
        )}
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
          {alexaCount > 0 && ` (${alexaCount} enceintes)`} · Fixes {formatWatts(fixedW)} · Groupes
          est. {formatWatts(groupEstimatedW)} · Socle {formatWatts(baseW)}
        </p>
        <p className="text-[9px] leading-relaxed text-slate-500">
          Socle = frigo, veilles, chargeurs — non rattaché à une pièce.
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
