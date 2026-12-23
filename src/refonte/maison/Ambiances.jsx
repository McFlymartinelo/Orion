import useOrionStore from '../../store/useOrionStore';
import useLayoutStore from '../../store/useLayoutStore';
import { deactivateAwayMode } from '../../utils/awayMode';
import useRefonteStore from '../useRefonteStore';
import { AMBIANCES, enPlace, jouer } from './scenes';

/** Rangée des ambiances, ou sortie du mode absent. */
export default function Ambiances() {
  const absent = useLayoutStore((s) => s.awayMode);
  const active = useOrionStore((s) => AMBIANCES.find((a) => enPlace(s, a.id))?.id);
  const setDepart = useRefonteStore((s) => s.setDepart);

  if (absent) {
    return (
      <button type="button" className="r-bouton r-principal" onClick={deactivateAwayMode}>
        Désactiver le mode absent
      </button>
    );
  }
  return (
    <>
      {AMBIANCES.map((a) => (
        <button
          key={a.id}
          type="button"
          className="r-bouton r-ambiance"
          aria-pressed={active === a.id}
          onClick={() => jouer(a.id)}
        >
          <span aria-hidden="true">
            {a.points.map((c) => (
              <i key={c} style={{ background: c }} />
            ))}
          </span>
          {a.nom}
        </button>
      ))}
      <button type="button" className="r-bouton r-ambiance" onClick={() => setDepart(true)}>
        Départ
      </button>
    </>
  );
}
