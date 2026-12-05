import { useMemo } from 'react';
import { ChevronRight, Flame, Lightbulb, Snowflake } from 'lucide-react';
import useComfortStore from '../../store/useComfortStore';
import useLayoutStore from '../../store/useLayoutStore';
import useOrionStore from '../../store/useOrionStore';
import useWeatherStore from '../../store/useWeatherStore';
import { formatCost, formatEnergy } from '../../data/energy';
import { buildComfortPlan } from '../../utils/comfortPlan';
import { useMinuteTick } from '../widgets/bodies/useMinuteTick';

/**
 * Résumé du programme de chauffage sur l'accueil : prochaine action, énergie
 * estimée du jour et accès direct à la page Énergie.
 * @param {{ variant?: 'full'|'phone' }} props
 */
export default function HomeEnergyAdvice({ variant = 'full' }) {
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const netatmo = useOrionStore((s) => s.netatmo);
  const weather = useWeatherStore((s) => s.data);
  const profile = useComfortStore((s) => s.profile);
  const setPage = useLayoutStore((s) => s.setPage);
  const now = useMinuteTick();

  const plan = useMemo(
    () => buildComfortPlan({ clim, netatmo, weather, profile, now }),
    [clim, netatmo, weather, profile, now]
  );

  const Icon =
    plan.context.direction === 'cool'
      ? Snowflake
      : plan.context.direction === 'heat'
        ? Flame
        : Lightbulb;
  const compact = variant === 'phone';

  return (
    <section className={`shrink-0 ${compact ? 'px-4' : 'px-4 pb-2'}`}>
      <button
        type="button"
        onClick={() => setPage('energy')}
        className={`flex w-full items-center gap-2.5 rounded-card border border-border bg-surface text-left transition-colors hover:border-accent-hover/60 hover:bg-surface-2 ${
          compact ? 'min-h-12 px-3 py-2' : 'min-h-11 px-3 py-1.5'
        }`}
        aria-label="Voir le programme de chauffage dans Énergie"
      >
        <span
          className={`flex shrink-0 items-center justify-center rounded-lg ${
            plan.context.direction === 'cool'
              ? 'bg-sky-400/15 text-sky-200'
              : plan.context.direction === 'heat'
                ? 'bg-amber-300/15 text-amber-200'
                : 'bg-white/10 text-slate-300'
          } ${compact ? 'h-8 w-8' : 'h-7 w-7'}`}
        >
          <Icon size={compact ? 15 : 13} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] font-semibold leading-4 text-text">
            {plan.hero.title}
          </span>
          <span className="block truncate text-[9.5px] leading-3.5 text-muted-2">
            {plan.hero.detail}
          </span>
        </span>
        <span className="hidden shrink-0 text-right text-[9px] leading-3 text-muted-2 sm:block">
          {plan.paused ? (
            <span className="capitalize">{plan.nextLabel}</span>
          ) : (
            <>
              {formatEnergy(plan.totals.kwh)}
              <br />
              {formatCost(plan.totals.kwh)}
            </>
          )}
        </span>
        <ChevronRight size={14} className="shrink-0 text-muted-2" aria-hidden="true" />
      </button>
    </section>
  );
}
