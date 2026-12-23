import { SOURCES } from './calculs';

/** Choix de la prise à afficher, qui sert aussi de légende. */
export default function Sources({ source, onSource }) {
  return (
    <div role="group" aria-label="Prise à afficher" className="r-sources">
      <button type="button" aria-pressed={!source} onClick={() => onSource(null)}>
        Tout
      </button>
      {SOURCES.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={source === s.id}
          onClick={() => onSource(source === s.id ? null : s.id)}
        >
          <i style={{ background: s.couleur }} />
          {s.nom}
          {!s.prise && ' estimé'}
        </button>
      ))}
    </div>
  );
}
