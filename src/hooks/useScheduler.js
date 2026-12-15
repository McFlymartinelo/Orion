import { useEffect } from 'react';
import useOrionStore from '../store/useOrionStore';
import useScheduleStore from '../store/useScheduleStore';
import useClimateProgramStore from '../store/useClimateProgramStore';
import { logActivity } from '../store/slices/helpers';
import { DEVICE_TYPES } from '../data/mockData';

const TICK_MS = 20 * 1000;

const pad = (value) => String(value).padStart(2, '0');
const dayKey = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Exécute les programmations locales dont l'heure correspond à la minute courante. */
function runDueSchedules() {
  const scheduleStore = useScheduleStore.getState();
  // Le serveur exécute déjà les programmations (tablette éteinte comprise) :
  // on ne double pas les commandes.
  if (scheduleStore.serverManaged) return;
  const now = new Date();
  const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const today = dayKey(now);
  const weekday = now.getDay();
  const orion = useOrionStore.getState();
  const climateProgram = useClimateProgramStore.getState();
  const serverActive =
    climateProgram.status === 'ready' && climateProgram.program?.enabled === true;

  for (const schedule of scheduleStore.schedules) {
    if (!schedule.enabled || schedule.at !== hhmm) continue;
    const previousWeekday = (weekday + 6) % 7;
    const midnightFromPrevious =
      schedule.at === '00:00' && schedule.days?.includes(previousWeekday);
    if (schedule.days && !schedule.days.includes(weekday) && !midnightFromPrevious) continue;
    if (scheduleStore.lastRun[schedule.id] === today) continue;

    if (schedule.scene) orion.applyScene(schedule.scene);
    if (schedule.device) {
      const device = orion.devices[schedule.device];
      if (device) {
        // Le programme serveur est la source de vérité pour la clim : il
        // continue même tablette éteinte. On évite un double envoi.
        if (device.type === DEVICE_TYPES.CLIM_MOBILE && serverActive) {
          scheduleStore.markRun(schedule.id, today);
          continue;
        }
        const patch = {};
        if (typeof schedule.on === 'boolean') patch.on = schedule.on;
        if (schedule.mode) patch.mode = schedule.mode;
        if (Number.isFinite(schedule.targetTemp)) patch.targetTemp = schedule.targetTemp;

        if (device.type === DEVICE_TYPES.CLIM_MOBILE) {
          if (Object.keys(patch).length) orion.setClimateState(schedule.device, patch);
        } else if (typeof schedule.on === 'boolean' && device.on !== schedule.on) {
          orion.toggleDevice(schedule.device);
        }
        logActivity(`Programmation « ${schedule.label} »`, 'schedule');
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
