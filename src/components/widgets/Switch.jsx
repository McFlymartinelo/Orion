export default function Switch({ on, onClick, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={`orion-switch relative h-[18px] w-8 shrink-0 rounded-full transition ${
        on ? 'bg-sky-400/80' : 'bg-white/15'
      }`}
    >
      <span
        className={`absolute left-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-transform ${
          on ? 'translate-x-3.5' : ''
        }`}
      />
    </button>
  );
}
