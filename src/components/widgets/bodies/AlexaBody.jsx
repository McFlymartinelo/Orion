import useOrionStore from '../../../store/useOrionStore';
import { DEVICE_TYPES } from '../../../data/mockData';
import Switch from '../Switch';
import { rowsFit } from './bodyUtils';
import { Empty, Row } from './ui';

/**
 * Alexa : état et volume des enceintes Echo.
 * @param {{ bh: number, mobile?: boolean }} props
 */
export default function AlexaBody({ bh, mobile }) {
  const devices = useOrionStore((s) => s.devices);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const selectDevice = useOrionStore((s) => s.selectDevice);
  const echoes = Object.values(devices).filter((d) => d.type === DEVICE_TYPES.ALEXA);
  if (!echoes.length) return <Empty>Aucune enceinte Alexa</Empty>;
  return echoes.slice(0, mobile ? echoes.length : rowsFit(bh, 28, 6)).map((d) => {
    const known = !d.pending && !d.offline;
    return (
      <Row key={d.id}>
        <button type="button" onClick={() => selectDevice(d.id)} className="min-w-0 flex-1 truncate text-left text-slate-200">
          {d.name}
        </button>
        <span className="text-[10px] tabular-nums text-slate-400">
          {known ? `Vol. ${d.volume ?? '--'}%` : d.pending ? 'Sync' : 'Hors ligne'}
        </span>
        {known && <Switch on={d.on} onClick={() => toggleDevice(d.id)} label={d.name} />}
      </Row>
    );
  });
}
