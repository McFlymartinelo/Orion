/**
 * Interrupteur compact mais réellement tactile : piste 40 × 22 px et cible
 * 44 × 44 px (marges verticales négatives pour ne pas agrandir les lignes).
 * La piste garde la classe `orion-switch` pour les surcharges de thème.
 */
export default function Switch({ on, onClick, label, disabled = false }) {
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
      className="relative -my-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span
        aria-hidden="true"
        data-on={on ? 'true' : 'false'}
        className={`orion-switch relative flex h-[22px] w-10 shrink-0 items-center rounded-full transition-colors ${
          on ? 'bg-sky-400/80' : 'bg-white/15'
        }`}
      >
        {/* Position de la pastille gérée par CSS (`--orion-switch-travel`) :
            pas de classe translate ici, sinon elle se cumule avec le transform
            des surcharges mobiles et la pastille sort de la piste. */}
        <span className="orion-switch-thumb absolute left-[3px] top-[3px] h-4 w-4 rounded-full bg-white shadow-sm" />
      </span>
    </button>
  );
}
