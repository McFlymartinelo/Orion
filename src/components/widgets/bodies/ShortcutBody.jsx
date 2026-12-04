import { DoorOpen, Power, Snowflake, Sparkles } from 'lucide-react';
import useOrionStore from '../../../store/useOrionStore';

/**
 * Commande rapide : éteindre, absence, clim et ambiance.
 * @param {{ bh: number, mobile?: boolean }} props
 */
export default function ShortcutBody({ bh, mobile }) {
  const applyScene = useOrionStore((s) => s.applyScene);
  const activeScene = useOrionStore((s) => s.activeScene);
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const actions = [
    { key: 'off', Icon: Power, label: 'Éteindre', run: () => applyScene('lights-off') },
    { key: 'away', Icon: DoorOpen, label: 'Absence', run: () => applyScene('depart') },
    {
      key: 'clim',
      Icon: Snowflake,
      label: clim?.on ? 'Clim off' : 'Clim on',
      run: () => clim && toggleDevice(clim.id),
      active: clim?.on,
    },
    {
      key: 'scene',
      Icon: Sparkles,
      label: 'Ambiance',
      run: () => applyScene('salon-sam'),
      active: activeScene === 'salon-sam',
    },
  ];
  return (
    <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5" style={mobile ? undefined : { gridAutoRows: 'minmax(0, 1fr)' }}>
      {actions.map(({ key, Icon, label, run, active }) => (
        <button
          key={key}
          type="button"
          onClick={run}
          className={`orion-chip flex min-h-0 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-1 text-[9px] font-semibold uppercase tracking-wide transition active:scale-95 ${
            active
              ? 'border-sky-400/50 bg-sky-400/15 text-white'
              : 'border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.07]'
          } ${mobile ? 'min-h-[56px]' : ''} ${bh < 64 ? 'flex-row' : 'flex-col'}`}
        >
          <Icon size={mobile ? 16 : 13} className={active ? 'text-sky-300' : 'text-slate-400'} />
          <span className="truncate">{label}</span>
        </button>
      ))}
    </div>
  );
}
