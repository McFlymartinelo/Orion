import useOrionStore from '../../../store/useOrionStore';
import { co2Label, feelsLike, fmtPct, fmtTemp, netatmoAge } from './bodyUtils';
import { Row, Tile } from './ui';

/**
 * Air & climat : températures intérieure/extérieure, CO₂ et bruit.
 * @param {{ bh: number }} props
 */
export default function AirBody({ bh }) {
  const netatmo = useOrionStore((s) => s.netatmo);
  const feels = feelsLike(netatmo.outdoorTemp, netatmo.outdoorHumidity);
  const co2 = co2Label(netatmo.co2);
  return (
    <>
      <div className="flex gap-2">
        <Tile
          label={`Intérieur · ${fmtPct(netatmo.indoorHumidity)}`}
          value={fmtTemp(netatmo.indoorTemp)}
          showSub={bh >= 60}
          sub={
            netatmo.connected
              ? `Netatmo · ${netatmoAge(netatmo.lastSeen)}`
              : 'Valeurs simulées'
          }
        />
        <Tile
          label={`Extérieur · ${fmtPct(netatmo.outdoorHumidity)}`}
          value={fmtTemp(netatmo.outdoorTemp)}
          showSub={bh >= 60}
          sub={feels != null ? `Ressenti ${fmtTemp(feels)}` : ''}
        />
      </div>
      {bh >= 92 && (
        <Row h={26}>
          <span className="text-slate-400">CO₂ · {netatmo.co2 != null ? `${Math.round(netatmo.co2)} ppm` : '--'}</span>
          <b className={`ml-auto ${co2.tone}`}>{co2.text}</b>
          {netatmo.noise != null && <span className="text-slate-500">{Math.round(netatmo.noise)} dB</span>}
        </Row>
      )}
    </>
  );
}
