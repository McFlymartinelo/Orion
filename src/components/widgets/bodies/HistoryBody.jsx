import { useMemo } from 'react';
import useEnergyStore, { HISTORY_MS } from '../../../store/useEnergyStore';
import { formatEnergy, formatWatts } from '../../../data/energy';
import { analyse } from '../../energy/energyUtils';
import { useMinuteTick } from './useMinuteTick';

/**
 * Historique énergétique : courbe de puissance mesurée sur 24 h.
 * @param {{ mobile?: boolean }} props
 */
export default function HistoryBody({ mobile }) {
  const samples = useEnergyStore((s) => s.samples);
  const now = useMinuteTick();
  const from = now - HISTORY_MS;
  const points = useMemo(() => samples.filter(([t]) => t >= from), [samples, from]);
  const { segments, kwh, peak } = useMemo(() => analyse(points), [points]);
  const hasHistory = points.length > 1;
  const max = Math.max(20, peak * 1.15);
  const x = (t) => ((t - from) / HISTORY_MS) * 300;
  const y = (watts) => 40 - (watts / max) * 34;
  const line = (segment) =>
    segment.map(([t, watts], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(watts).toFixed(1)}`).join(' ');

  return (
    <>
      <div className="flex shrink-0 items-baseline gap-2">
        <p className="orion-watts font-display text-xl font-bold leading-6 tabular-nums text-white">
          {formatEnergy(hasHistory ? kwh : null)}
        </p>
        <span className="min-w-0 truncate text-[9px] font-semibold text-slate-500">
          24 h · pic {formatWatts(hasHistory ? peak : null)}
        </span>
      </div>
      {hasHistory ? (
        <svg
          viewBox="0 0 300 44"
          preserveAspectRatio="none"
          className={mobile ? 'h-24 w-full overflow-visible' : 'min-h-0 w-full flex-1 overflow-visible'}
          role="img"
          aria-label="Historique de puissance sur 24 heures"
        >
          {[11, 22, 33].map((row) => (
            <line
              key={row}
              x1="0"
              x2="300"
              y1={row}
              y2={row}
              className="stroke-white/10"
              strokeDasharray="4 6"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {segments.map((segment, index) => {
            if (!segment.length) return null;
            const path = line(segment);
            return (
              <g key={index}>
                {segment.length > 1 && (
                  <path
                    d={`${path} L${x(segment[segment.length - 1][0])} 44 L${x(segment[0][0])} 44Z`}
                    className="fill-sky-400/10"
                  />
                )}
                <path
                  d={path}
                  fill="none"
                  className="stroke-sky-400"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            );
          })}
        </svg>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col justify-center">
          <p className="text-[11px] text-slate-400">Historique en cours de collecte</p>
          <p className="mt-0.5 text-[9px] leading-snug text-slate-500">
            Les relevés s’enregistrent lorsque Orion est ouvert.
          </p>
        </div>
      )}
    </>
  );
}
