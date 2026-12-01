import { useEffect, useState } from 'react';

export const PERIODS = [
  { id: '1h', label: '1 h', ms: 60 * 60 * 1000 },
  { id: '6h', label: '6 h', ms: 6 * 60 * 60 * 1000 },
  { id: '24h', label: '24 h', ms: 24 * 60 * 60 * 1000 },
];

// Au-delà de cet écart entre deux relevés, on considère qu'Orion n'a pas mesuré
// (serveur arrêté, rebuild, panne réseau) : on coupe la courbe et on hache la zone.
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
  const gaps = [];
  let current = [];
  let kwh = 0;
  let peak = 0;
  let measuredMs = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [t, w] = points[i];
    peak = Math.max(peak, w);
    const prev = points[i - 1];
    if (prev && t - prev[0] > GAP_MS) {
      gaps.push({ from: prev[0], to: t, ms: t - prev[0] });
      segments.push(current);
      current = [];
    } else if (prev) {
      const dt = t - prev[0];
      measuredMs += dt;
      kwh += (((prev[1] + w) / 2) * (dt / 3600000)) / 1000;
    }
    current.push(points[i]);
  }
  if (current.length) segments.push(current);
  return { segments, kwh, peak, gaps, measuredMs };
}

/** « 45 s », « 12 min », « 2 h 10 » — durée lisible pour la couverture des relevés. */
export function formatDuration(ms) {
  const total = Math.max(0, Number(ms) || 0);
  if (total < 60_000) return `${Math.round(total / 1000)} s`;
  const minutes = Math.round(total / 60_000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${String(rest).padStart(2, '0')}` : `${hours} h`;
}

export const niceMax = (v) => {
  const steps = [50, 100, 200, 250, 500, 1000, 2000, 3000, 5000];
  return steps.find((s) => s >= v) ?? Math.ceil(v / 1000) * 1000;
};
