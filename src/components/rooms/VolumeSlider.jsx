import { useId } from 'react';

/**
 * Curseur de volume 0–100 partagé par les cartes TV et Alexa.
 *
 * Le rendu est dessiné en HTML (piste fine, remplissage coloré, gros pouce)
 * pour être identique sur les deux thèmes ; l'`input` natif reste présent,
 * invisible, et gère le tactile, la souris et le clavier (zone de 44 px).
 */
export default function VolumeSlider({
  value = 0,
  onChange,
  label = 'Volume',
  color = '#7c5cff',
  disabled = false,
}) {
  const id = useId();
  const percent = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <div
      className={`group relative flex h-11 min-w-0 flex-1 items-center rounded-full px-2 transition-opacity has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-white/40 ${
        disabled ? 'opacity-40' : ''
      }`}
    >
      <div className="pointer-events-none relative h-1.5 w-full rounded-full bg-[#2a2450]">
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-75"
          style={{
            width: `${percent}%`,
            backgroundColor: color,
            boxShadow: `0 0 10px ${color}66`,
          }}
        />
        <span
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-white shadow-[0_1px_4px_rgba(0,0,0,0.55)] transition-transform group-active:scale-110"
          style={{ left: `${percent}%`, borderColor: color }}
          aria-hidden="true"
        />
      </div>

      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={1}
        value={percent}
        disabled={disabled}
        onChange={(event) => onChange?.(Number(event.target.value))}
        aria-label={label}
        className="absolute inset-y-0 left-2 right-2 cursor-pointer appearance-none bg-transparent opacity-0 disabled:cursor-not-allowed"
      />
    </div>
  );
}
