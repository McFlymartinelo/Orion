import { Wind } from 'lucide-react';
import { CO2_THRESHOLDS } from '../../utils/airQuality';

const CX = 100;
const CY = 92;
const R = 78;

const polar = (angle) => {
  const radians = (angle * Math.PI) / 180;
  return { x: CX + R * Math.cos(radians), y: CY - R * Math.sin(radians) };
};

const arc = (fromRatio, toRatio) => {
  const start = polar(180 - fromRatio * 180);
  const end = polar(180 - toRatio * 180);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${R} ${R} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
};

const SEGMENTS = [
  { from: 0, to: CO2_THRESHOLDS.good / 2000, color: '#4ade80' },
  { from: CO2_THRESHOLDS.good / 2000, to: CO2_THRESHOLDS.fair / 2000, color: '#facc15' },
  { from: CO2_THRESHOLDS.fair / 2000, to: CO2_THRESHOLDS.poor / 2000, color: '#fb923c' },
  { from: CO2_THRESHOLDS.poor / 2000, to: 1, color: '#f43f5e' },
];

/**
 * Jauge demi-cercle CO₂ (4 couleurs de la charte) avec aiguille.
 * @param {{co2: number|null, level: {label: string, color: string}|null}} props
 */
export default function Co2Gauge({ co2, level }) {
  const value = co2 != null && Number.isFinite(Number(co2)) ? Number(co2) : null;
  const ratio = value == null ? 0 : Math.min(1, Math.max(0, value / 2000));
  const angle = 180 - ratio * 180;
  const needle = {
    x: CX + (R - 26) * Math.cos((angle * Math.PI) / 180),
    y: CY - (R - 26) * Math.sin((angle * Math.PI) / 180),
  };

  return (
    <section className="shrink-0 rounded-card border border-border bg-surface p-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[12px] font-semibold text-text">CO₂</h2>
        <Wind size={14} aria-hidden="true" className="text-muted-2" />
      </div>

      <div className="relative mx-auto h-[74px] w-[160px]">
        <svg
          viewBox="0 0 200 100"
          width="100%"
          height="100%"
          role="img"
          aria-label={
            value == null
              ? 'Jauge CO₂ : mesure indisponible'
              : `Jauge CO₂ : ${Math.round(value)} ppm, ${level?.label ?? 'niveau inconnu'}`
          }
        >
          {SEGMENTS.map((segment) => (
            <path
              key={segment.color}
              d={arc(segment.from, segment.to)}
              fill="none"
              stroke={segment.color}
              strokeWidth="13"
              strokeLinecap="butt"
            />
          ))}
          <line
            x1={CX}
            y1={CY}
            x2={needle.x}
            y2={needle.y}
            stroke="#ece9f6"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx={CX} cy={CY} r="4" fill="#ece9f6" />
          <circle cx={CX} cy={CY} r="1.8" fill="#17142b" />
        </svg>
      </div>

      <p
        className={`text-center font-bold leading-none tabular-nums text-text ${
          value == null ? 'text-[18px]' : 'text-[30px]'
        }`}
      >
        {value == null ? 'Non mesuré' : Math.round(value)}
        {value != null && <span className="ml-1 text-[11px] font-semibold text-muted-2">ppm</span>}
      </p>
      <p
        className="mt-1 text-center text-[11px] font-semibold"
        style={{ color: level?.color ?? '#a49fc0' }}
      >
        {level?.label ?? 'Station en attente'}
      </p>
      <p className="mt-1 text-center text-[10px] text-muted-2">Aérer au-delà de 1 000 ppm</p>
    </section>
  );
}
