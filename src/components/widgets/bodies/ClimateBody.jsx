import useOrionStore from '../../../store/useOrionStore';
import Switch from '../Switch';
import { fmtTemp } from './bodyUtils';
import { Empty, Tile } from './ui';

/**
 * Climatisation : consigne, mode actuel et bascule marche/arrêt.
 * @param {{ bh: number }} props
 */
export default function ClimateBody({ bh }) {
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const selectDevice = useOrionStore((s) => s.selectDevice);
  if (!clim) return <Empty>Climatisation indisponible</Empty>;
  const modeLabel = { cool: 'Froid', fan: 'Ventilation', dry: 'Déshumidification' }[clim.mode] ?? clim.mode;
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => selectDevice(clim.id)}
        className="min-w-0 flex-1 text-left"
        aria-label="Ouvrir le détail de la climatisation"
      >
        <div className="flex">
          <Tile
            label={`Clim · actuel ${fmtTemp(clim.currentTemp)}`}
            value={`${clim.targetTemp}°`}
            unit="consigne"
            showSub={bh >= 60}
            sub={`Mode ${modeLabel}`}
          />
        </div>
      </button>
      <Switch on={clim.on} onClick={() => toggleDevice(clim.id)} label="Climatisation" />
    </div>
  );
}
