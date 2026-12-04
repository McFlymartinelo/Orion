import { useEffect, useState } from 'react';

/**
 * Horloge locale rafraîchie chaque minute (journal, historique).
 * @returns {number} Timestamp courant en ms.
 */
export function useMinuteTick() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}
