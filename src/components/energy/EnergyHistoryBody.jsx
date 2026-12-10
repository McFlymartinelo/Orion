import KasaHistory from '../KasaHistory';

export default function EnergyHistoryBody({ energy, w, bh, mobile }) {
  if (!energy.allPlugs.length) {
    return <p className="text-xs text-slate-500">Aucune prise avec compteur.</p>;
  }
  return (
    <KasaHistory
      plugs={energy.allPlugs}
      bare
      showHeader={false}
      w={w}
      bh={bh}
      mobile={mobile}
    />
  );
}
