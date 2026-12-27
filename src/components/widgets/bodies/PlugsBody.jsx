import useOrionStore from '../../../store/useOrionStore';
import { DEVICE_TYPES } from '../../../data/mockData';
import Switch from '../Switch';
import { rowsFit } from './bodyUtils';
import { Row } from './ui';

/**
 * Prises & consommation : puissance instantanée et état de chaque prise Kasa.
 * @param {{ bh: number, mobile?: boolean }} props
 */
export default function PlugsBody({ bh, mobile }) {
  const devices = useOrionStore((s) => s.devices);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const selectDevice = useOrionStore((s) => s.selectDevice);
  const plugs = Object.values(devices).filter((d) => d.type === DEVICE_TYPES.TPLINK);
  const known = (d) => !d.pending && !d.offline;
  const total = Math.round(
    plugs.reduce((sum, d) => sum + (known(d) && d.on ? d.watts || 0 : 0), 0)
  );
  const listRows = rowsFit(bh - 28, 26, 5);
  return (
    <>
      <p className="orion-watts shrink-0 font-display text-xl font-bold leading-6 tabular-nums text-white">
        {total} <span className="text-[10px] font-semibold text-slate-500">W · consommation instantanée</span>
      </p>
      {(mobile || bh >= 60) &&
        plugs.slice(0, mobile ? plugs.length : listRows).map((d) => {
          const isKnown = known(d);
          return (
            <Row key={d.id} h={26}>
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  !isKnown
                    ? 'bg-rose-400/70'
                    : d.on
                      ? 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.8)]'
                      : 'bg-slate-600'
                }`}
              />
              <button type="button" onClick={() => selectDevice(d.id)} className="min-w-0 flex-1 truncate text-left text-slate-200">
                {d.name}
              </button>
              <span className="text-[10px] tabular-nums text-slate-400">
                {!isKnown
                  ? d.pending
                    ? 'Synchro…'
                    : 'Hors ligne'
                  : d.on
                    ? `${Math.round(d.watts || 0)} W`
                    : '0 W'}
              </span>
              {isKnown && !d.alwaysOn && <Switch on={d.on} onClick={() => toggleDevice(d.id)} label={d.name} />}
            </Row>
          );
        })}
    </>
  );
}
