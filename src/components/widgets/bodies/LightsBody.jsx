import useOrionStore from '../../../store/useOrionStore';
import { LIGHT_DEVICE_TYPES } from '../../../data/mockData';
import Switch from '../Switch';
import { rowsFit } from './bodyUtils';
import { Empty, Row } from './ui';

/**
 * Éclairage d'une pièce : une ligne par lampe avec son interrupteur.
 * @param {{ widget: Object, bh: number, mobile?: boolean }} props
 */
export default function LightsBody({ widget, bh, mobile }) {
  const devices = useOrionStore((s) => s.devices);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const selectDevice = useOrionStore((s) => s.selectDevice);
  // Ordre stable : ne pas trier par état allumé/éteint, sinon la ligne cliquée
  // saute en haut de la liste à chaque bascule du switch.
  const lights = Object.values(devices).filter(
    (d) => LIGHT_DEVICE_TYPES.has(d.type) && (widget.room === 'all' || d.room === widget.room)
  );
  if (!lights.length) return <Empty>Aucun éclairage dans cette pièce</Empty>;
  return lights.slice(0, mobile ? lights.length : rowsFit(bh, 28, 6)).map((d) => {
    const known = !d.pending && !d.offline;
    return (
      <Row key={d.id}>
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
            !known
              ? 'bg-rose-400/70'
              : d.on
                ? 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.8)]'
                : 'bg-slate-600'
          }`}
        />
        <button type="button" onClick={() => selectDevice(d.id)} className="min-w-0 flex-1 truncate text-left text-slate-200">
          {d.name}
        </button>
        {known && d.on && d.brightness != null && <span className="text-[9px] text-slate-500">{d.brightness}%</span>}
        {known ? (
          <Switch on={d.on} onClick={() => toggleDevice(d.id)} label={d.name} />
        ) : (
          <span className="text-[9px] text-slate-500">{d.pending ? 'Sync' : 'Off'}</span>
        )}
      </Row>
    );
  });
}
