import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { formatPctFr, formatTempFr } from '../../utils/airQuality';

const PAD = { top: 12, right: 10, bottom: 22, left: 38 };
const RANGE_MS = { '24h': 24 * 3_600_000, '7d': 7 * 24 * 3_600_000 };
const GAP_MS = { '24h': 75 * 60_000, '7d': 6 * 3_600_000 };
const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });
const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const DAY_HOUR = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

// Bulle de valeur : dimensions communes au cadre et au texte.
const BUBBLE_W = 152;
const BUBBLE_HEADER_H = 20;
const BUBBLE_ROW_H = 16;
const BUBBLE_PAD = 8;

const toNumber = (value) => {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

function useElementSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const update = () => {
      setSize({ width: element.clientWidth, height: element.clientHeight });
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}

function formatValue(metric, value) {
  if (value == null) return '—';
  if (metric === 'indoorTemp' || metric === 'outdoorTemp') return formatTempFr(value);
  if (metric === 'indoorHumidity') return formatPctFr(value);
  return `${Math.round(value)}\u00A0ppm`;
}

function formatTick(metric, value) {
  if (value == null) return '';
  if (metric === 'indoorTemp' || metric === 'outdoorTemp') {
    return Number(value).toFixed(1).replace('.', ',');
  }
  return String(Math.round(value));
}

function domainFor(metric, values) {
  const finite = values.filter((value) => value != null);
  if (metric === 'co2') {
    const max = finite.length ? Math.max(...finite) : 1000;
    return { min: 400, max: Math.max(1000, Math.ceil((max + 100) / 100) * 100) };
  }
  if (metric === 'indoorHumidity') {
    const min = finite.length ? Math.min(20, ...finite) : 20;
    const max = finite.length ? Math.max(80, ...finite) : 80;
    return { min: Math.floor(min / 10) * 10, max: Math.ceil(max / 10) * 10 };
  }
  if (!finite.length) return { min: 15, max: 25 };
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  if (Math.abs(max - min) < 0.5) return { min: min - 1, max: max + 1 };
  return { min: min - 1, max: max + 1 };
}

function segmentsOf(points, gapMs) {
  const valid = points
    .map((point) => ({
      at: typeof point.at === 'number' ? point.at : Date.parse(point.at),
      value: toNumber(point.value),
    }))
    .filter((point) => Number.isFinite(point.at))
    .sort((a, b) => a.at - b.at);

  const segments = [];
  let current = [];
  let previousAt = null;
  for (const point of valid) {
    if (point.value == null) {
      if (current.length) segments.push(current);
      current = [];
      previousAt = null;
      continue;
    }
    if (previousAt != null && point.at - previousAt > gapMs && current.length) {
      segments.push(current);
      current = [];
    }
    current.push(point);
    previousAt = point.at;
  }
  if (current.length) segments.push(current);
  return segments;
}

/**
 * Graphique SVG fait main (aucune dépendance) : courbes, seuils, bande de
 * confort, légende et valeur au toucher. Les trous de mesure interrompent la
 * courbe au lieu de la relier.
 * @param {{
 *   series: Array<{id: string, label: string, color: string, points: Array, dashed?: boolean}>,
 *   metric: 'indoorTemp'|'outdoorTemp'|'co2'|'indoorHumidity',
 *   range: '24h'|'7d',
 *   status?: 'idle'|'loading'|'ready'|'error',
 *   error?: string|null,
 *   showLegend?: boolean
 * }} props
 */
export default function AirChart({
  series = [],
  metric,
  range = '24h',
  status = 'ready',
  error = null,
  showLegend = true,
}) {
  const wrapRef = useRef(null);
  const svgRef = useRef(null);
  const size = useElementSize(wrapRef);
  const shadowId = `airchart-shadow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [activeAt, setActiveAt] = useState(null);
  const width = Math.max(260, size.width || 600);
  const height = Math.max(120, size.height || 220);
  const now = Date.now();
  const rangeMs = RANGE_MS[range] ?? RANGE_MS['24h'];
  const t0 = now - rangeMs;
  const t1 = now;
  const gapMs = GAP_MS[range] ?? GAP_MS['24h'];

  const prepared = useMemo(
    () =>
      series.map((item) => ({
        ...item,
        segments: segmentsOf(item.points ?? [], gapMs),
      })),
    [series, gapMs]
  );

  const allValues = useMemo(
    () =>
      series.flatMap((item) =>
        (item.points ?? []).map((point) => toNumber(point.value)).filter((value) => value != null)
      ),
    [series]
  );
  const domain = useMemo(() => domainFor(metric, allValues), [metric, allValues]);

  const plotW = Math.max(1, width - PAD.left - PAD.right);
  const plotH = Math.max(1, height - PAD.top - PAD.bottom);
  const xOf = (at) => PAD.left + Math.min(1, Math.max(0, (at - t0) / (t1 - t0))) * plotW;
  const yOf = (value) =>
    PAD.top + (1 - (value - domain.min) / Math.max(0.0001, domain.max - domain.min)) * plotH;

  const hasPoints = allValues.length > 0;

  const xLabels = useMemo(() => {
    if (range === '7d') {
      return [0, 1 / 3, 2 / 3, 1].map((fraction) =>
        fraction === 1
          ? 'Maint.'
          : WEEKDAY.format(new Date(t0 + fraction * rangeMs)).replace('.', '')
      );
    }
    return ['0\u00A0h', '8\u00A0h', '16\u00A0h', 'Maintenant'];
  }, [range, t0, rangeMs]);

  const activeValues = useMemo(() => {
    if (activeAt == null) return null;
    return prepared
      .map((item) => {
        let best = null;
        let bestGap = Infinity;
        for (const segment of item.segments) {
          for (const point of segment) {
            const gap = Math.abs(point.at - activeAt);
            if (gap < bestGap) {
              bestGap = gap;
              best = point;
            }
          }
        }
        if (!best || bestGap > 3 * gapMs) return null;
        return { ...item, value: best.value, at: best.at };
      })
      .filter(Boolean);
  }, [activeAt, prepared, gapMs]);

  const handlePointer = (event) => {
    const element = svgRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left - PAD.left) / plotW));
    setActiveAt(t0 + ratio * (t1 - t0));
  };

  const activeX = activeAt != null ? xOf(activeAt) : null;
  const hasActiveValues = Boolean(activeValues && activeValues.length > 0);
  const bubbleHeight = hasActiveValues
    ? BUBBLE_HEADER_H + activeValues.length * BUBBLE_ROW_H + BUBBLE_PAD
    : 0;
  // Bulle posée entre les courbes, centrée sur l'écart vertical des valeurs
  // lues. Si les courbes se superposent, on la sort au-dessus (ou en dessous).
  const activeYs = hasActiveValues ? activeValues.map((item) => yOf(item.value)) : [];
  const lineTop = activeYs.length ? Math.min(...activeYs) : 0;
  const lineBottom = activeYs.length ? Math.max(...activeYs) : 0;
  const bandHeight = lineBottom - lineTop;
  let desiredTop = lineTop + (bandHeight - bubbleHeight) / 2;
  if (activeYs.length > 1 && bandHeight < bubbleHeight + 8) {
    desiredTop = lineTop - bubbleHeight - 10;
    if (desiredTop < PAD.top + 2) desiredTop = lineBottom + 10;
  }
  const bubbleY = Math.min(
    Math.max(PAD.top + 2, desiredTop),
    Math.max(PAD.top + 2, height - PAD.bottom - bubbleHeight - 2)
  );
  // La bulle reste dans la zone de tracé : elle bascule à gauche du repère
  // quand elle dépasserait le bord droit.
  const preferredX =
    activeX == null
      ? 0
      : activeX + 10 + BUBBLE_W > width - PAD.right
        ? activeX - BUBBLE_W - 10
        : activeX + 10;
  const bubbleX = Math.min(
    Math.max(PAD.left + 2, preferredX),
    Math.max(PAD.left + 2, width - PAD.right - BUBBLE_W - 2)
  );
  const timeLabel =
    activeAt == null
      ? ''
      : range === '7d'
        ? DAY_HOUR.format(new Date(activeAt)).replace('.', '')
        : HOUR.format(new Date(activeAt));

  return (
    <div ref={wrapRef} className="flex h-full min-h-0 w-full flex-col">
      <div className="relative min-h-0 flex-1">
        <svg
          ref={svgRef}
          width="100%"
          height="100%"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Graphique ${metric} sur ${range === '7d' ? '7 jours' : '24 heures'}`}
          className="block touch-pan-y select-none"
          onPointerDown={handlePointer}
          onPointerMove={handlePointer}
          onPointerLeave={(event) => {
            if (event.pointerType !== 'touch') setActiveAt(null);
          }}
        >
          <defs>
            <filter id={shadowId} x="-25%" y="-25%" width="150%" height="160%">
              <feDropShadow
                dx="0"
                dy="2"
                stdDeviation="3"
                floodColor="#000000"
                floodOpacity="0.5"
              />
            </filter>
          </defs>

          {/* Bande de confort 40–60 % (humidité). */}
          {metric === 'indoorHumidity' && (
            <rect
              x={PAD.left}
              y={yOf(60)}
              width={plotW}
              height={Math.max(1, yOf(40) - yOf(60))}
              fill="#4ade80"
              opacity="0.12"
            />
          )}

          {/* Grille horizontale discrète. */}
          {[0, 0.5, 1].map((fraction) => {
            const value = domain.min + (domain.max - domain.min) * fraction;
            const y = yOf(value);
            return (
              <g key={fraction}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y}
                  y2={y}
                  stroke="#2a2547"
                  strokeWidth="1"
                />
                <text
                  x={PAD.left - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="#a49fc0"
                >
                  {formatTick(metric, value)}
                </text>
              </g>
            );
          })}

          {/* Seuils CO₂. */}
          {metric === 'co2' && (
            <>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={yOf(800)}
                y2={yOf(800)}
                stroke="#facc15"
                strokeDasharray="4 4"
                strokeWidth="1"
                opacity="0.8"
              />
              <text x={width - PAD.right} y={yOf(800) - 4} textAnchor="end" fontSize="8" fill="#facc15">
                800 ppm
              </text>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={yOf(1000)}
                y2={yOf(1000)}
                stroke="#fb923c"
                strokeDasharray="4 4"
                strokeWidth="1"
                opacity="0.85"
              />
              <text x={width - PAD.right} y={yOf(1000) - 4} textAnchor="end" fontSize="8" fill="#fb923c">
                1 000 ppm
              </text>
            </>
          )}

          {/* Courbes, interrompues sur les trous de mesure. */}
          {prepared.map((item) =>
            item.segments.map((segment, index) => {
              if (segment.length === 1) {
                return (
                  <circle
                    key={`${item.id}-${index}`}
                    cx={xOf(segment[0].at)}
                    cy={yOf(segment[0].value)}
                    r="2"
                    fill={item.color}
                  />
                );
              }
              const path = segment
                .map((point, pointIndex) => {
                  const command = pointIndex === 0 ? 'M' : 'L';
                  return `${command}${xOf(point.at).toFixed(1)} ${yOf(point.value).toFixed(1)}`;
                })
                .join(' ');
              return (
                <path
                  key={`${item.id}-${index}`}
                  d={path}
                  fill="none"
                  stroke={item.color}
                  strokeWidth="2"
                  strokeDasharray={item.dashed ? '7 5' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })
          )}

          {/* Repère tactile. */}
          {activeX != null && (
            <>
              <line
                x1={activeX}
                x2={activeX}
                y1={PAD.top}
                y2={height - PAD.bottom}
                stroke="#ece9f6"
                strokeDasharray="3 3"
                strokeWidth="1"
                opacity="0.55"
              />
              {activeValues?.map((item) => (
                <circle
                  key={item.id}
                  cx={xOf(item.at)}
                  cy={yOf(item.value)}
                  r="3"
                  fill={item.color}
                  stroke="#17142b"
                  strokeWidth="2"
                />
              ))}
              {hasActiveValues && (
                <g pointerEvents="none">
                  <rect
                    x={bubbleX}
                    y={bubbleY}
                    width={BUBBLE_W}
                    height={bubbleHeight}
                    rx="10"
                    fill="#141126"
                    stroke="#3a3363"
                    filter={`url(#${shadowId})`}
                  />
                  <text
                    x={bubbleX + 10}
                    y={bubbleY + 13.5}
                    fontSize="8.5"
                    letterSpacing="0.4"
                    fill="#a49fc0"
                  >
                    {timeLabel}
                  </text>
                  <line
                    x1={bubbleX + 10}
                    x2={bubbleX + BUBBLE_W - 10}
                    y1={bubbleY + BUBBLE_HEADER_H - 2}
                    y2={bubbleY + BUBBLE_HEADER_H - 2}
                    stroke="#2a2547"
                    strokeWidth="1"
                  />
                  {activeValues.map((item, index) => {
                    const rowY = bubbleY + BUBBLE_HEADER_H + 10 + index * BUBBLE_ROW_H;
                    return (
                      <g key={item.id}>
                        <circle cx={bubbleX + 14} cy={rowY - 3.5} r="2.5" fill={item.color} />
                        <text x={bubbleX + 21} y={rowY} fontSize="10" fill="#b7b1d3">
                          {item.label}
                        </text>
                        <text
                          x={bubbleX + BUBBLE_W - 10}
                          y={rowY}
                          textAnchor="end"
                          fontSize="10"
                          fontWeight="600"
                          fill={item.color}
                        >
                          {formatValue(metric, item.value)}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}
            </>
          )}

          {/* Axe X : quatre repères. */}
          {xLabels.map((label, index) => {
            const x = PAD.left + (plotW * index) / 3;
            return (
              <text
                key={label + index}
                x={x}
                y={height - 5}
                textAnchor={index === 0 ? 'start' : index === 3 ? 'end' : 'middle'}
                fontSize="9"
                fill="#a49fc0"
              >
                {label}
              </text>
            );
          })}

          {/* Axe Y. */}
          <line
            x1={PAD.left}
            x2={PAD.left}
            y1={PAD.top}
            y2={height - PAD.bottom}
            stroke="#2a2547"
            strokeWidth="1"
          />
        </svg>

        {(!hasPoints || status === 'loading' || status === 'error') && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="rounded-full border border-border bg-surface/90 px-3 py-1.5 text-[11px] text-muted">
              {status === 'loading'
                ? 'Chargement de l’historique…'
                : status === 'error'
                  ? error || 'Historique indisponible'
                  : 'Pas encore assez de mesures'}
            </p>
          </div>
        )}
      </div>

      {showLegend && (
      <div className="mt-1 flex min-h-4 shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-muted-2">
        {series.map((item) => (
          <span key={item.id} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-1.5 w-3 rounded-full"
              style={{ background: item.color }}
            />
            {item.label}
          </span>
        ))}
      </div>
      )}
    </div>
  );
}
