import { useEffect, useState } from 'react';

export const PERIODS = [
  { id: '1h', label: '1 h', ms: 60 * 60 * 1000 },
  { id: '6h', label: '6 h', ms: 6 * 60 * 60 * 1000 },
  { id: '24h', label: '24 h', ms: 24 * 60 * 60 * 1000 },
];

// Au-delà de cet écart entre deux relevés, on considère que l'appli était fermée : on coupe la courbe.
export const GAP_MS = 5 * 60 * 1000;

const TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const fmtTime = (t) => TIME.format(new Date(t));

export function useNow(intervalMs = 15000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Découpe les relevés en segments continus et intègre l'énergie (kWh) sur chacun. */
export function analyse(points) {
  const segments = [];
  let current = [];
  let kwh = 0;
  let peak = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [t, w] = points[i];
    peak = Math.max(peak, w);
    const prev = points[i - 1];
    if (prev && t - prev[0] > GAP_MS) {
      segments.push(current);
      current = [];
    } else if (prev) {
      kwh += (((prev[1] + w) / 2) * ((t - prev[0]) / 3600000)) / 1000;
    }
    current.push(points[i]);
  }
  if (current.length) segments.push(current);
  return { segments, kwh, peak };
}

export const niceMax = (v) => {
  const steps = [50, 100, 200, 250, 500, 1000, 2000, 3000, 5000];
  return steps.find((s) => s >= v) ?? Math.ceil(v / 1000) * 1000;
};
