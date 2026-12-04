import useOrionStore from '../../../store/useOrionStore';
import { useLightsOnCount, useTotalPower } from '../../../store/selectors';
import { DEVICE_TYPES } from '../../../data/mockData';
import { Tile } from './ui';

/**
 * Vue d'ensemble : nombre de lumières / prises actives et puissance totale.
 * @param {{ bh: number }} props
 */
export default function SummaryBody({ bh }) {
  const devices = useOrionStore((s) => s.devices);
  const list = Object.values(devices);
  const knownOn = (d) => Boolean(d.on) && !d.offline && !d.pending;
  const lights = useLightsOnCount();
  // On inclut la prise Clim (masquée du plan) : c'est elle qui alimente la clim.
  const plugs = list.filter((d) => d.type === DEVICE_TYPES.TPLINK && knownOn(d)).length;
  const watts = useTotalPower();
  return (
    <div className="flex gap-2">
      <Tile label="Lumières" value={lights} tone="text-amber-300" showSub={bh >= 60} sub="allumées" />
      <Tile label="Prises" value={plugs} tone="text-orange-300" showSub={bh >= 60} sub="actives" />
      <Tile label="Puissance" value={watts} unit="W" tone="text-sky-300" />
    </div>
  );
}
