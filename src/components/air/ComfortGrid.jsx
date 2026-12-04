import { Droplets, Gauge, Thermometer, Volume2 } from 'lucide-react';
import {
  formatPctFr,
  formatTempFr,
  humidityLevel,
  noiseLevel,
  trendArrow,
  trendLabel,
} from '../../utils/airQuality';

function CellHeader({ icon: Icon, label }) {
  return (
    <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-2">
      <Icon size={12} aria-hidden="true" />
      <span className="truncate">{label}</span>
    </div>
  );
}

/**
 * Grille 2×2 des mesures secondaires. Une valeur absente masque sa case : la
 * grille se réorganise sans inventer de donnée.
 * @param {{data: Object|null, weather: Object|null}} props
 */
export default function ComfortGrid({ data, weather }) {
  if (!data) return null;

  const humidity = data.indoorHumidity;
  const humidityInfo = humidityLevel(humidity);
  const humidityRatio = Math.min(100, Math.max(0, Number(humidity) || 0));

  const noise = data.noise;
  const noiseInfo = noiseLevel(noise);
  const noiseBars = noise == null ? 0 : noise < 45 ? 1 : noise <= 60 ? 3 : 4;

  const pressure = data.pressure;
  const feels = weather?.current?.feels;

  const cells = [];

  if (humidity != null) {
    cells.push({
      id: 'humidity',
      node: (
        <>
          <CellHeader icon={Droplets} label="Humidité" />
          <p className="mt-0.5 flex items-baseline gap-1.5 text-[15px] font-bold tabular-nums text-text">
            {formatPctFr(humidity)}
            {humidityInfo && (
              <span className="text-[10px] font-semibold" style={{ color: humidityInfo.color }}>
                {humidityInfo.label}
              </span>
            )}
          </p>
          <div className="relative mt-2 h-1.5 w-full rounded-full bg-surface-2">
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-[40%] w-[20%] rounded-full bg-[#4ade80]/35"
            />
            <span
              aria-hidden="true"
              className="absolute top-1/2 h-2.5 w-1 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.8)]"
              style={{ left: `calc(${humidityRatio}% - 2px)` }}
            />
          </div>
          <p className="mt-1 text-[9px] text-muted-2">Zone de confort 40–60 %</p>
        </>
      ),
    });
  }

  if (noise != null) {
    cells.push({
      id: 'noise',
      node: (
        <>
          <CellHeader icon={Volume2} label="Bruit" />
          <p className="mt-0.5 flex items-baseline gap-1.5 text-[15px] font-bold tabular-nums text-text">
            {Math.round(noise)}
            <span className="text-[10px] font-semibold text-muted-2">dB</span>
            {noiseInfo && (
              <span className="text-[10px] font-semibold" style={{ color: noiseInfo.color }}>
                {noiseInfo.label}
              </span>
            )}
          </p>
          <div className="mt-2 flex h-4 items-end gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((bar) => (
              <span
                key={bar}
                className="w-1.5 rounded-full"
                style={{
                  height: `${4 + bar * 3}px`,
                  background: bar <= noiseBars ? noiseInfo?.color ?? '#4ade80' : '#2a2547',
                }}
              />
            ))}
          </div>
        </>
      ),
    });
  }

  if (pressure != null) {
    cells.push({
      id: 'pressure',
      node: (
        <>
          <CellHeader icon={Gauge} label="Pression" />
          <p className="mt-0.5 text-[15px] font-bold tabular-nums text-text">
            {Math.round(pressure)}
            <span className="ml-1 text-[10px] font-semibold text-muted-2">hPa</span>
          </p>
          <p className="mt-1 text-[10px] text-muted-2">
            <span aria-hidden="true" className="mr-1 text-[12px]">
              {trendArrow(data.pressureTrend)}
            </span>
            {trendLabel(data.pressureTrend)}
          </p>
        </>
      ),
    });
  }

  if (feels != null) {
    cells.push({
      id: 'feels',
      node: (
        <>
          <CellHeader icon={Thermometer} label="Ressenti dehors" />
          <p className="mt-0.5 text-[15px] font-bold tabular-nums text-cold">
            {formatTempFr(feels)}
          </p>
          <p className="mt-1 truncate text-[10px] text-muted-2">
            {weather?.current?.label ?? 'Température ressentie'}
          </p>
        </>
      ),
    });
  }

  if (cells.length === 0) return null;

  return (
    <div className="grid shrink-0 grid-cols-2 gap-2">
      {cells.map((cell, index) => (
        <section
          key={cell.id}
          className={`min-h-[86px] rounded-card border border-border bg-surface p-2.5 ${
            cells.length % 2 === 1 && index === cells.length - 1 ? 'col-span-2' : ''
          }`}
        >
          {cell.node}
        </section>
      ))}
    </div>
  );
}
