import useOrionStore from '../../store/useOrionStore';
import useLayoutStore from '../../store/useLayoutStore';
import { LIGHT_DEVICE_TYPES } from '../../data/mockData';
import { deactivateAwayMode } from '../../utils/awayMode';
import useRefonteStore from '../useRefonteStore';

/** Ambiances d'Orion, avec leurs couleurs. */
const AMBIANCES = [
  { id: 'salon-sam', nom: 'Séjour', points: ['#ffe2b8', '#b79bff', '#ff9ad5'] },
  { id: 'cinema', nom: 'Cinéma', points: ['#d8453f', '#4d6fd0'] },
  { id: 'nuit', nom: 'Nuit', points: ['#4a4666'] },
];

/** L'ambiance est-elle toujours en place ? Non dès qu'une de ses lampes a changé. */
function enPlace(state, id) {
  if (state.activeScene !== id) return false;
  const { deviceStates } = state.scenes.find((s) => s.id === id);
  return Object.entries(deviceStates).every(([cle, voulu]) => {
    const d = state.devices[cle];
    return !d || !LIGHT_DEVICE_TYPES.has(d.type) || Boolean(d.on) === voulu.on;
  });
}

function jouer(id) {
  const state = useOrionStore.getState();
  // Une ambiance défaite entre-temps se remet au lieu de s'éteindre.
  if (state.activeScene === id && !enPlace(state, id)) {
    useOrionStore.setState({ activeScene: null });
  }
  state.applyScene(id);
}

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
