import { BatteryLow, Bell, Droplets, Flame, Plug, Snowflake, Thermometer, Wind, Zap } from 'lucide-react';

function iconeDe({ type, sujet = '', reglage }) {
  if (sujet === 'co2') return Wind;
  if (sujet === 'humidite') return Droplets;
  if (sujet === 'froid') return Snowflake;
  if (reglage === 'pile') return BatteryLow;
  if (reglage === 'panne') return Plug;
  if (type === 'heating') return Flame;
  if (type === 'energy') return Zap;
  return type === 'climate' ? Thermometer : Bell;
}

/** Pastille ronde d'une alerte. @param {{alerte: Object}} props */
export default function IconeAlerte({ alerte }) {
  const Icone = iconeDe(alerte);
  return (
    <span className="r-alerte-icone" aria-hidden="true">
      <Icone size={22} />
    </span>
  );
}
