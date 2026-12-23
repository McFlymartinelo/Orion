import useOrionStore from '../../store/useOrionStore';
import { deactivateAwayMode } from '../../utils/awayMode';

/** Quitte le mode absent et rétablit la prise de la clim, coupée au départ. */
export function revenir() {
  deactivateAwayMode();
  const { devices, toggleDevice } = useOrionStore.getState();
  const prise = devices['tplink-clim'];
  if (prise && !prise.on && !prise.offline && !prise.pending) toggleDevice(prise.id);
}
