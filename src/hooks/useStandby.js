import { useCallback, useEffect, useRef, useState } from 'react';

/** Durée du fondu d'entrée et de sortie. */
export const FADE_MS = 600;
const CLOCK_MS = 15 * 1000;
const SHIFT_MS = 5 * 60 * 1000;

/** Décale le contenu de quelques pixels pour éviter le marquage de la dalle. */
const SHIFTS = [
  { x: 0, y: 0 },
  { x: 7, y: 4 },
  { x: -6, y: 6 },
  { x: 5, y: -5 },
  { x: -7, y: -3 },
];

const WEEKDAY_FORMAT = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' });

function useClock(enabled) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!enabled) return undefined;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), CLOCK_MS);
    return () => clearInterval(id);
  }, [enabled]);
  return now;
}

function isNightAt(hour, start, end) {
  if (start === end) return false;
  return start > end ? hour >= start || hour < end : hour >= start && hour < end;
}

/** Prochaine occurrence d'une programmation (jour de la semaine inclus). */
function nextOccurrence(schedule, now) {
  const [hours, minutes] = schedule.at.split(':').map(Number);
  const days = Array.isArray(schedule.days) && schedule.days.length ? schedule.days : null;
  for (let offset = 0; offset < 8; offset += 1) {
    const date = new Date(now);
    date.setDate(now.getDate() + offset);
    date.setHours(hours, minutes, 0, 0);
    if (date.getTime() <= now.getTime()) continue;
    if (days && !days.includes(date.getDay())) continue;
    return date;
  }
  return null;
}

/** « aujourd'hui », « demain » ou le jour de la semaine. */
export function dayLabel(date, now) {
  const startOfDay = (value) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diff = Math.round((startOfDay(date) - startOfDay(now)) / 86_400_000);
  if (diff === 0) return "aujourd'hui";
  if (diff === 1) return 'demain';
  return WEEKDAY_FORMAT.format(date);
}

/**
 * Programmations actives, de la plus proche à la plus lointaine.
 * @param {Array<Object>} schedules
 * @param {Date} now
 * @returns {Array<{schedule: Object, at: Date}>}
 */
export function upcomingSchedules(schedules, now) {
  return schedules
    .filter((schedule) => schedule.enabled)
    .map((schedule) => ({ schedule, at: nextOccurrence(schedule, now) }))
    .filter((entry) => entry.at)
    .sort((a, b) => a.at - b.at);
}

/**
 * Comportement commun des écrans de veille : fondu, horloge, décalage anti-marquage
 * et réveil sans toucher ce qui se trouve dessous.
 * @param {{active: boolean, onWake?: Function, nightStart: number, nightEnd: number}} options
 */
export default function useStandby({ active, onWake, nightStart, nightEnd }) {
  const [mounted, setMounted] = useState(active);
  const [visible, setVisible] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [shift, setShift] = useState(0);
  const wakeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);
  const now = useClock(mounted);

  // Montage / fondu de sortie : l'overlay reste présent 600 ms après le réveil
  // pour absorber le clic synthétique du premier toucher.
  useEffect(() => {
    if (active) {
      setMounted(true);
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    const timer = setTimeout(() => setMounted(false), FADE_MS);
    return () => clearTimeout(timer);
  }, [active]);

  // Bloque pointerup/click juste après le réveil : évite qu'un « clic fantôme »
  // atteigne le bouton qui se trouvait sous l'écran de veille.
  useEffect(() => {
    if (!blocking) return undefined;
    const stop = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener('click', stop, true);
    document.addEventListener('pointerup', stop, true);
    const timer = setTimeout(() => setBlocking(false), FADE_MS + 200);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', stop, true);
      document.removeEventListener('pointerup', stop, true);
    };
  }, [blocking]);

  // Décale le contenu toutes les cinq minutes (anti-marquage).
  useEffect(() => {
    if (!mounted) return undefined;
    const id = setInterval(() => setShift((index) => (index + 1) % SHIFTS.length), SHIFT_MS);
    return () => clearInterval(id);
  }, [mounted]);

  // Le focus passe sur la surface de réveil : la première touche clavier
  // (Entrée, Espace) ne peut pas activer un bouton de l'écran en dessous.
  useEffect(() => {
    if (!active) return undefined;
    previousFocusRef.current = document.activeElement;
    const timer = setTimeout(() => wakeButtonRef.current?.focus({ preventScroll: true }), 0);
    return () => {
      clearTimeout(timer);
      const previous = previousFocusRef.current;
      if (previous && document.contains(previous)) previous.focus?.({ preventScroll: true });
    };
  }, [active]);

  const handleWake = useCallback(() => {
    setBlocking(true);
    onWake?.();
  }, [onWake]);

  const night = isNightAt(now.getHours(), nightStart, nightEnd);

  return { mounted, visible, shift: SHIFTS[shift], now, night, wakeButtonRef, handleWake };
}
