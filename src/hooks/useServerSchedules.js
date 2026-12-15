import { useEffect } from 'react';
import { startScheduleSync } from '../services/scheduleSync';

/**
 * Branche la synchronisation des programmations avec le serveur pendant toute
 * la durée de vie de l'application.
 */
export default function useServerSchedules() {
  useEffect(() => startScheduleSync(), []);
}
