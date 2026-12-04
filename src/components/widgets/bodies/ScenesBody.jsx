import useOrionStore from '../../../store/useOrionStore';

/**
 * Scènes rapides : une pastille par scène, la scène active est surlignée.
 * @param {{ w: number, bh: number, mobile?: boolean }} props
 */
export default function ScenesBody({ w, bh, mobile }) {
  const scenes = useOrionStore((s) => s.scenes);
  const activeScene = useOrionStore((s) => s.activeScene);
  const applyScene = useOrionStore((s) => s.applyScene);
  const cols = Math.max(2, Math.min(mobile ? 3 : 4, Math.floor(w / 92)));
  const rows = Math.max(1, Math.floor((bh + 6) / 46));
  const shown = mobile ? scenes : scenes.slice(0, cols * rows);
  return (
    <div
      className={mobile ? 'grid gap-1.5' : 'grid min-h-0 flex-1 gap-1.5'}
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`,
        ...(mobile ? { gridAutoRows: 'minmax(46px, auto)' } : { gridTemplateRows: `repeat(${rows}, minmax(0,1fr))` }),
      }}
    >
      {shown.map((scene) => (
        <button
          key={scene.id}
          type="button"
          onClick={() => applyScene(scene.id)}
          data-active={activeScene === scene.id}
          className={`orion-chip flex min-h-0 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-1.5 text-[10px] font-semibold uppercase tracking-wide transition active:scale-95 ${mobile ? 'min-h-[46px]' : ''} ${
            activeScene === scene.id
              ? 'border-sky-400/50 bg-sky-400/15 text-white shadow-[0_0_14px_rgba(56,189,248,0.25)]'
              : 'border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.07]'
          }`}
        >
          <span className="text-base leading-none">{scene.emoji}</span>
          <span className="truncate">{scene.label}</span>
        </button>
      ))}
    </div>
  );
}
