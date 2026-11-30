import { useRef, useState } from 'react';
import { formatWatts } from '../../data/energy';
import { fmtTime, niceMax } from './energyUtils';

const CHART_W = 1000;
const CHART_H = 300;

/** Courbe de puissance : SVG étiré + libellés HTML (texte net), lecture au survol. */
export default function PowerChart({ points, from, to, segments }) {
  const wrapRef = useRef(null);
  const [hover, setHover] = useState(null);
  const peak = points.reduce((m, [, w]) => Math.max(m, w), 0);
  const max = niceMax(Math.max(peak * 1.15, 20));
  const x = (t) => ((t - from) / (to - from)) * CHART_W;
  const y = (w) => CHART_H - 8 - (w / max) * (CHART_H - 20);
  const line = (seg) =>
    seg.map(([t, w], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(w).toFixed(1)}`).join(' ');

  const onMove = (e) => {
    if (!points.length) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const t = from + ((e.clientX - rect.left) / rect.width) * (to - from);
    let best = points[0];
    for (const p of points) if (Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p;
    setHover(best);
  };

  return (
    <div className="flex min-h-0 flex-1 gap-2">
      <div className="flex w-10 shrink-0 flex-col justify-between pb-6 text-right text-[9px] tabular-nums text-slate-500">
        <span>{max} W</span>
        <span>{Math.round(max / 2)}</span>
        <span>0</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div
          ref={wrapRef}
          className="relative min-h-0 flex-1 cursor-crosshair"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <svg
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
            role="img"
            aria-label="Courbe de puissance"
          >
            {[0, 0.5, 1].map((f) => (
              <line
                key={f}
                x1="0"
                x2={CHART_W}
                y1={y(max * f)}
                y2={y(max * f)}
                stroke="currentColor"
                className="text-white/10"
                vectorEffect="non-scaling-stroke"
                strokeDasharray={f ? '4 6' : undefined}
              />
            ))}
            {segments.map((seg, i) =>
              seg.length > 1 ? (
                <g key={i}>
                  <path
                    d={`${line(seg)} L${x(seg[seg.length - 1][0])} ${y(0)} L${x(seg[0][0])} ${y(0)}Z`}
                    className="fill-sky-400/15"
                  />
                  <path
                    d={line(seg)}
                    fill="none"
                    className="stroke-sky-400"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              ) : (
                <circle key={i} cx={x(seg[0][0])} cy={y(seg[0][1])} r="3" className="fill-sky-400" />
              )
            )}
          </svg>
          {hover && (
            <>
              <div
                className="pointer-events-none absolute inset-y-0 w-px bg-white/30"
                style={{ left: `${(x(hover[0]) / CHART_W) * 100}%` }}
              />
              <div
                className="pointer-events-none absolute top-1 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/15 bg-[var(--orion-modal)] px-2 py-1 text-[10px]"
                style={{ left: `clamp(48px, ${(x(hover[0]) / CHART_W) * 100}%, calc(100% - 48px))` }}
              >
                <b className="text-white">{formatWatts(hover[1])}</b>
                <span className="ml-1.5 text-slate-400">{fmtTime(hover[0])}</span>
              </div>
            </>
          )}
        </div>
        <div className="mt-1.5 flex h-4 justify-between text-[9px] tabular-nums text-slate-500">
          <span>{fmtTime(from)}</span>
          <span>{fmtTime((from + to) / 2)}</span>
          <span>{fmtTime(to)}</span>
        </div>
      </div>
    </div>
  );
}
