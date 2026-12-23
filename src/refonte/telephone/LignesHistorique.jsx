import { euros, kwhTexte } from '../format';
import { SOURCES, totalDe } from '../energie/calculs';

/**
 * Détail de l'historique, une ligne par jour ou par mois. Toucher une ligne
 * donne la part de chaque prise.
 * @param {{titre: string, liste: Array<Object>, vu: string|null, onVu: Function, nommer: Function}} props
 */
export default function LignesHistorique({ titre, liste, vu, onVu, nommer }) {
  const max = Math.max(0.01, ...liste.map((r) => totalDe(r) ?? 0));
  return (
    <section className="r-lignes">
      <h2 className="r-titre">{titre}</h2>
      <ul>
        {[...liste].reverse().map((r) => {
          const parts = SOURCES.filter((s) => r[s.id] > 0);
          const total = totalDe(r);
          return (
            <li key={r.cle}>
              <button
                type="button"
                aria-expanded={vu === r.cle}
                onClick={() => onVu(vu === r.cle ? null : r.cle)}
              >
                <span>
                  <strong>{nommer(r.cle)}</strong>
                  <span>{kwhTexte(total)}</span>
                  <b>{euros(total)}</b>
                </span>
                <span aria-hidden="true" style={{ width: `${((total ?? 0) / max) * 100}%` }}>
                  {parts.map((s) => (
                    <i key={s.id} style={{ flexGrow: r[s.id], background: s.couleur }} />
                  ))}
                </span>
              </button>
              {vu === r.cle && (
                <dl>
                  {SOURCES.map((s) => (
                    <div key={s.id}>
                      <dt>
                        <i style={{ background: s.couleur }} />
                        {s.nom}
                      </dt>
                      <dd>{r[s.id] == null ? 'Pas mesuré' : kwhTexte(r[s.id])}</dd>
                      <dd>{euros(r[s.id])}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
