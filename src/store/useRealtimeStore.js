import { create } from 'zustand';

/**
 * État de la connexion temps réel (SSE). Les boucles de polling lisent
 * `connected` pour ralentir leur cadence quand le flux est actif.
 */
const useRealtimeStore = create((set) => ({
  connected: false,
  lastEventAt: 0,
  setConnected: (connected) => set({ connected: Boolean(connected) }),
  noteEvent: () => set({ lastEventAt: Date.now() }),
}));

export default useRealtimeStore;
