import useOrionStore from '../../../store/useOrionStore';
import { airQualityLabel, clampRatio, fmtPct } from './bodyUtils';

/**
 * Qualité de l'air : indice CO₂ lisible, jauge et seuils.
 * @param {{ bh: number }} props
 */
export default function AirQualityBody({ bh }) {
  const netatmo = useOrionStore((s) => s.netatmo);
  const ppm = netatmo.co2;
  const quality = airQualityLabel(ppm);
  const ratio = clampRatio((ppm - 400) / 1600);
  const marker = Math.min(98, Math.max(2, ratio * 100));

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center gap-1.5">
      <div className="flex min-w-0 items-end gap-2">
        <p
          className={`orion-watts font-display text-xl font-bold leading-6 tabular-nums ${quality.tone}`}
        >
          {ppm != null ? Math.round(ppm) : '--'}
          <span className="ml-1 text-[10px] font-semibold text-slate-500">ppm CO₂</span>
        </p>
        <div className="ml-auto min-w-0 text-right">
          <p className={`truncate text-[10px] font-semibold ${quality.tone}`}>{quality.text}</p>
          <p className="truncate text-[9px] text-slate-500">{quality.advice}</p>
        </div>
      </div>
      <div className="relative h-1.5 shrink-0 overflow-hidden rounded-full bg-gradient-to-r from-emerald-400/70 via-amber-300/70 to-rose-400/70">
        {ppm != null && (
          <span
            className="absolute top-1/2 h-3 w-1 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            style={{ left: `calc(${marker}% - 2px)` }}
          />
        )}
      </div>
      {bh >= 58 && (
        <div className="flex min-w-0 items-center gap-3 text-[9px] text-slate-500">
          <span className="truncate">Hum. {fmtPct(netatmo.indoorHumidity)}</span>
          {netatmo.noise != null && <span className="truncate">Bruit {Math.round(netatmo.noise)} dB</span>}
          {netatmo.pressure != null && <span className="truncate">{Math.round(netatmo.pressure)} hPa</span>}
        </div>
      )}
    </div>
  );
}
