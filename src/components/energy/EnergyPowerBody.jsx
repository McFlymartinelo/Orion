import PowerChart from './PowerChart';
import { fmtTime, PERIODS } from './energyUtils';

export default function EnergyPowerBody({ energy }) {
  const {
    periodId,
    setPeriodId,
    points,
    from,
    to,
    segments,
    gaps,
    coverage,
    firstSample,
    kasaConnected,
  } = energy;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-1.5 flex shrink-0 flex-wrap items-center gap-2">
        <span className="text-[10px] text-slate-500">
          {firstSample ? `historique depuis ${fmtTime(firstSample)}` : 'aucun relevé pour l’instant'}
        </span>
        {points.length > 1 && coverage < 0.9 && (
          <span
            className="text-[10px] font-semibold text-amber-300/90"
            title="Zones hachurées = moments où Orion n’a rien relevé (serveur arrêté, rebuild…). Les données ne peuvent pas être reconstruites."
          >
            · {Math.max(1, Math.round(coverage * 100))} % mesuré
          </span>
        )}
        <div
          role="group"
          aria-label="Période"
          className="ml-auto flex overflow-hidden rounded-full border border-white/15 text-[10px] font-semibold"
        >
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === periodId}
              onClick={() => setPeriodId(p.id)}
              className={`px-2.5 py-1 transition ${
                p.id === periodId ? 'bg-sky-400/20 text-sky-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {points.length > 1 ? (
          <PowerChart points={points} from={from} to={to} segments={segments} gaps={gaps} />
        ) : (
          <div className="flex flex-1 items-center justify-center px-8 text-center text-xs leading-relaxed text-slate-500">
            {kasaConnected
              ? 'Collecte en cours : la courbe se construit au fil des relevés (toutes les 30 s).'
              : 'Les prises Kasa sont hors ligne : aucune mesure n’est enregistrée tant qu’elles ne répondent pas.'}
          </div>
        )}
        {!kasaConnected && points.length > 1 && (
          <p className="mt-2 shrink-0 text-[10px] text-amber-300/90">
            Prises Kasa hors ligne : les valeurs affichées sont simulées.
          </p>
        )}
      </div>
    </div>
  );
}
