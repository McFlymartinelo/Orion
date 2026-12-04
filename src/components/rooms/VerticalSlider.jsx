import { useRef } from 'react';

const clamp = (value) => Math.min(100, Math.max(0, Math.round(value)));

/**
 * Grand curseur vertical tactile (88 px de large, hauteur fluide 140–250 px).
 * Quand la lampe est injoignable, la jauge reste vide et grise : on ne montre
 * jamais la dernière valeur connue comme si elle était encore active.
 * Accessible au clavier : flèches ±5, Home / End.
 */
export default function VerticalSlider({
  value,
  onChange,
  color = '#f5b453',
  label = 'Intensité',
  disabled = false,
}) {
  const trackRef = useRef(null);
  const draggingRef = useRef(false);
  const safeValue = clamp(value);
  const displayValue = disabled ? 0 : safeValue;

  const valueFromPointer = (event) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.height === 0) return;
    const ratio = 1 - (event.clientY - rect.top) / rect.height;
    onChange?.(clamp(ratio * 100));
  };

  const handlePointerDown = (event) => {
    if (disabled) return;
    draggingRef.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    valueFromPointer(event);
  };

  const handlePointerMove = (event) => {
    if (!draggingRef.current || disabled) return;
    valueFromPointer(event);
  };

  const endDrag = (event) => {
    draggingRef.current = false;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const handleKeyDown = (event) => {
    if (disabled) return;
    let next = null;
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') next = safeValue + 5;
    else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') next = safeValue - 5;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = 100;
    if (next == null) return;
    event.preventDefault();
    onChange?.(clamp(next));
  };

  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-2">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={displayValue}
        aria-valuetext={disabled ? 'Indisponible' : `${safeValue}\u00A0%`}
        aria-disabled={disabled || undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={handleKeyDown}
        className={`relative min-h-[140px] w-[88px] max-h-[250px] flex-1 touch-none select-none overflow-hidden rounded-field border border-border outline-none focus-visible:ring-2 focus-visible:ring-accent-hover ${
          disabled ? 'bg-[#2a2547]' : 'bg-surface-2'
        }`}
      >
        {!disabled && (
          <>
            <div
              className="absolute inset-x-0 bottom-0"
              style={{
                height: `${safeValue}%`,
                background: `linear-gradient(to top, ${color}, ${color}b3)`,
                boxShadow: `0 0 18px ${color}55`,
              }}
            />
            <div
              className="absolute inset-x-2 border-t border-white/70"
              style={{ bottom: `calc(${safeValue}% - 1px)` }}
              aria-hidden="true"
            />
          </>
        )}
      </div>
      <p className="text-[13px] font-semibold tabular-nums text-text">
        {disabled ? '—' : `${safeValue}\u00A0%`}
      </p>
    </div>
  );
}
