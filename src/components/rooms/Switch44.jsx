/**
 * Interrupteur tactile 44 × 26 px (cible de 44 × 44 px autour).
 * Utilisé par les cartes lampe et prise de la fiche pièce.
 */
export default function Switch44({ on, onClick, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.();
      }}
      className="pointer-events-auto relative z-20 -mr-1 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span
        className={`flex h-[26px] w-11 items-center rounded-full px-[3px] transition-colors duration-150 ${
          on ? 'bg-accent shadow-[0_0_10px_rgba(124,92,255,0.45)]' : 'bg-[#3a3560]'
        }`}
        aria-hidden="true"
      >
        <span
          className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150 ${
            on ? 'translate-x-[18px]' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}
