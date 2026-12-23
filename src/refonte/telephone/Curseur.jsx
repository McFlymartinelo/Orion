/**
 * Grand curseur rempli de la couleur de la lampe, large comme le pouce.
 * @param {{nom: string, valeur: number, couleur: string, disabled?: boolean, onChange: Function, children?: React.ReactNode}} props
 */
export default function Curseur({ nom, valeur, couleur, disabled = false, onChange, children }) {
  return (
    <div className="r-curseur" data-disabled={disabled}>
      <div style={{ width: `${valeur}%`, background: couleur }} />
      <input
        type="range"
        min="0"
        max="100"
        value={valeur}
        disabled={disabled}
        aria-label={nom}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {children}
    </div>
  );
}
