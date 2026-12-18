import useOrionStore from '../../../store/useOrionStore';
import { rowsFit } from './bodyUtils';
import { Row } from './ui';

/**
 * État des connexions aux services domotiques.
 * @param {{ bh: number, mobile?: boolean }} props
 */
export default function ConnectionsBody({ bh, mobile }) {
  const hue = useOrionStore((s) => s.hue);
  const netatmo = useOrionStore((s) => s.netatmo);
  const zigbee = useOrionStore((s) => s.zigbee);
  const kasa = useOrionStore((s) => s.kasa);
  const tuya = useOrionStore((s) => s.tuya);
  const alexa = useOrionStore((s) => s.alexa);
  const yeelight = useOrionStore((s) => s.yeelight);
  const items = [
    ['Netatmo', netatmo.connected],
    ['Zigbee', zigbee.connected],
    ['Hue', hue.connected],
    ['Kasa', kasa.connected],
    ['Tuya · Clim', tuya.connected],
    ['Alexa', alexa.connected],
    ['Yeelight', yeelight.connected],
  ];
  return items.slice(0, mobile ? items.length : rowsFit(bh, 26, 5)).map(([name, ok]) => (
    <Row key={name} h={26}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${ok ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]' : 'bg-slate-600'}`} />
      <span className="flex-1 truncate text-slate-200">{name}</span>
      <span className={`text-[10px] ${ok ? 'text-emerald-300/90' : 'text-slate-500'}`}>{ok ? 'Connecté' : 'Hors ligne'}</span>
    </Row>
  ));
}
