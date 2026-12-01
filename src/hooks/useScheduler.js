import { useEffect } from 'react';
import useOrionStore from '../store/useOrionStore';
import useScheduleStore from '../store/useScheduleStore';

const TICK_MS = 20 * 1000;

const pad = (value) => String(value).padStart(2, '0');
const dayKey = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Exécute les programmations locales dont l'heure correspond à la minute courante. */
function runDueSchedules() {
  const now = new Date();
  const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const today = dayKey(now);
  const weekday = now.getDay();
  const scheduleStore = useScheduleStore.getState();
  const orion = useOrionStore.getState();

  for (const schedule of scheduleStore.schedules) {
    if (!schedule.enabled || schedule.at !== hhmm) continue;
    if (schedule.days && !schedule.days.includes(weekday)) continue;
    if (scheduleStore.lastRun[schedule.id] === today) continue;

    if (schedule.scene) orion.applyScene(schedule.scene);
    if (schedule.device) {
      const device = orion.devices[schedule.device];
      if (device && typeof schedule.on === 'boolean' && device.on !== schedule.on) {
        orion.toggleDevice(schedule.device);
      }
    }
    scheduleStore.markRun(schedule.id, today);
  }
}

/**
 * À brancher une seule fois dans l'application : vérifie les programmations
 * toutes les 20 secondes. Elles ne s'exécutent que lorsque Orion est ouvert.
 */
export default function useScheduler() {
  useEffect(() => {
    runDueSchedules();
    const id = setInterval(runDueSchedules, TICK_MS);
    return () => clearInterval(id);
  }, []);
}
