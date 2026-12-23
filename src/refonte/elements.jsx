/** Icône au trait, dessinée à partir d'un tracé SVG de 24 × 24. */
export function Icone({ trace, taille = 22, couleur = 'currentColor', epaisseur = 2 }) {
  return (
    <svg
      aria-hidden="true"
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke={couleur}
      strokeWidth={epaisseur}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={trace} />
    </svg>
  );
}

/** Interrupteur. @param {{nom: string, on: boolean, disabled?: boolean, onClick: Function}} props */
export function Interrupteur({ nom, on, disabled = false, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={nom}
      disabled={disabled}
      onClick={onClick}
      className="r-bascule"
    >
      <span className="r-inter" aria-hidden="true" />
    </button>
  );
}

/**
 * Rangée de choix exclusifs.
 * @param {{nom: string, choix: Array<{valeur: *, nom: string}>, valeur: *, onChoix: Function, disabled?: boolean, colonnes?: string}} props
 */
export function Segments({ nom, choix, valeur, onChoix, disabled = false, colonnes }) {
  return (
    <div
      role="group"
      aria-label={nom}
      className="r-segments"
      style={{ gridTemplateColumns: colonnes ?? `repeat(${choix.length}, minmax(0, 1fr))` }}
    >
      {choix.map((c) => (
        <button
          key={c.valeur}
          type="button"
          disabled={disabled}
          aria-pressed={c.valeur === valeur}
          onClick={() => onChoix(c.valeur)}
        >
          {c.nom}
        </button>
      ))}
    </div>
  );
}
