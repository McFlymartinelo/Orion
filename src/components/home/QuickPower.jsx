import { useMemo } from 'react';
import useOrionStore from '../../store/useOrionStore';
import useLayoutStore from '../../store/useLayoutStore';
import useEnergyStore, { HISTORY_MS } from '../../store/useEnergyStore';
import { estimateConsumption } from '../../data/energy';

const CHART_W = 100;
const CHART_H = 30;

/** Sparkline de la puissance mesurée sur les dernières 24 h. */
function Sparkline({ points }) {
  const max = Math.max(1, ...points.map(([, watts]) => watts));
  const x = (index) => (index / Math.max(1, points.length - 1)) * CHART_W;
  const y = (watts) => CHART_H - (watts / max) * (CHART_H - 3) - 1.5;
  const line = points
    .map(([, watts], index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)} ${y(watts).toFixed(1)}`)
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${CHART_W} ${CHART_H}`}
      preserveAspectRatio="none"
      className="h-8 w-full"
      aria-hidden="true"
    >
      <path
        d={`${line} L${CHART_W} ${CHART_H} L0 ${CHART_H} Z`}
        className="fill-on/10"
      />
      <path
        d={line}
        fill="none"
        className="stroke-on"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/**
 * Carte puissance : watts instantanés estimés + sparkline 24 h issue de
 * `useEnergyStore`. Pendant la collecte, un squelette remplace la courbe.
 */
export default function QuickPower() {
  const devices = useOrionStore((s) => s.devices);
  const samples = useEnergyStore((s) => s.samples);
  const setPage = useLayoutStore((s) => s.setPage);

  const estimate = useMemo(() => estimateConsumption(devices), [devices]);
  const points = useMemo(() => {
    const cutoff = Date.now() - HISTORY_MS;
    return samples.filter(([timestamp]) => timestamp >= cutoff);
  }, [samples]);

  return (
    <button
      type="button"
      onClick={() => setPage('energy')}
      aria-label="Voir la page Énergie"
      className="flex h-full min-h-[110px] flex-col rounded-card border border-border bg-surface p-2.5 text-left transition-colors duration-150 hover:border-accent-hover/50 hover:bg-surface-2"
    >
      <div className="flex items-center justify-between gap-1">
        <p className="text-[11px] font-semibold text-muted">Puissance</p>
        <span className="text-[9px] text-muted-2">{'24\u00A0h'}</span>
      </div>

      <p className="mt-0.5 text-[26px] font-bold leading-none tabular-nums text-on">
        {Math.round(estimate.totalW)}
        <span className="ml-1 text-[12px] font-semibold text-muted-2">W</span>
      </p>

      <div className="orion-quick-chart mt-auto flex h-8 items-end">
        {points.length > 1 ? (
          <Sparkline points={points} />
        ) : (
          <div className="flex h-8 w-full items-end">
            <div className="orion-skeleton h-2 w-full rounded-full" aria-hidden="true" />
            <span className="sr-only">Historique de puissance en cours de collecte</span>
          </div>
        )}
      </div>

      <p className="orion-quick-foot mt-0.5 text-[9px] leading-3 text-muted-2">
        {points.length > 1 ? 'Relevé des 24 dernières heures' : 'Historique en cours de collecte'}
      </p>
    </button>
  );
}
