import { Lightbulb, Thermometer, Zap } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import useAirData from '../../hooks/useAirData';
import { estimateConsumption } from '../../data/energy';
import { LIGHT_DEVICE_TYPES } from '../../data/mockData';
import { formatTemp } from '../../utils/format';

function Stat({ icon: Icon, label, value, unit, tone = 'text-text' }) {
  return (
    <div className="flex min-h-[72px] min-w-0 flex-col justify-between rounded-card border border-border bg-surface px-3 py-2.5">
      <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-2">
        <Icon size={14} aria-hidden="true" />
        <span className="truncate">{label}</span>
      </span>
      <p className={`mt-1 truncate text-[18px] font-bold leading-6 tabular-nums ${tone}`}>
        {value}
        {unit && <span className="ml-0.5 text-[11px] font-semibold text-muted-2">{unit}</span>}
      </p>
    </div>
  );
}

/**
 * Résumé tactile de l'accueil téléphone : lumières allumées, température
 * intérieure et puissance estimée, sur une seule rangée de trois indicateurs.
 */
export default function MobileStats() {
  const devices = useOrionStore((s) => s.devices);
  const sejourSensorTemp = useOrionStore((s) => s.zigbee?.sensors?.sejour?.temperature);
  const air = useAirData();
  const indoorTemp = Number.isFinite(sejourSensorTemp) ? sejourSensorTemp : air.data?.indoorTemp;

  const lightsOn = Object.values(devices).filter(
    (device) => LIGHT_DEVICE_TYPES.has(device.type) && device.on
  ).length;
  const totalW = estimateConsumption(devices).totalW;

  return (
    <div className="grid grid-cols-3 gap-2 px-4" aria-label="Résumé de la maison">
      <Stat
        icon={Lightbulb}
        label="Lumières"
        value={lightsOn}
        unit={lightsOn === 1 ? 'allumée' : 'allumées'}
        tone="text-on"
      />
      <Stat
        icon={Thermometer}
        label="Intérieur"
        value={indoorTemp != null ? formatTemp(indoorTemp) : 'Non mesuré'}
      />
      <Stat
        icon={Zap}
        label="Puissance"
        value={Math.round(totalW)}
        unit="W"
        tone="text-on"
      />
    </div>
  );
}
