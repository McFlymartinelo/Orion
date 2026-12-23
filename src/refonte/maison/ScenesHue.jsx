import { useMemo, useState } from 'react';
import useOrionStore from '../../store/useOrionStore';
import { jouerSceneHue, sceneJouable, scenesDe } from './listeScenesHue';

function Rangee({ nom, scenes, active, devices }) {
  return (
    <div role="group" aria-label={nom} className="r-hue-rangee">
      {scenes.map((s) => (
        <button
          key={s.id}
          type="button"
          className="r-bouton"
          disabled={!sceneJouable(devices, s)}
          aria-pressed={active?.id === s.id}
          onClick={() => jouerSceneHue(s)}
        >
          {s.name}
        </button>
      ))}
    </div>
  );
}

/** Scènes de l'application Hue pour une pièce. @param {{piece: string}} props */
export default function ScenesHue({ piece }) {
  const devices = useOrionStore((s) => s.devices);
  const scenes = useOrionStore((s) => s.hue.scenes);
  const activeId = useOrionStore((s) => s.hue.activeSceneId);
  const [toutes, setToutes] = useState(false);
  const { groupes, favorites } = useMemo(
    () => scenesDe(scenes, devices, piece),
    [scenes, devices, piece]
  );
  if (!groupes.length) return null;

  const active = groupes.flatMap((g) => g.scenes).find((s) => s.id === activeId);
  const total = groupes.reduce((n, g) => n + g.scenes.length, 0);
  const commun = { active, devices };

  return (
    <section aria-label="Scènes Hue" className="r-hue">
      <div className="r-ligne-info">
        <strong>Scènes Hue</strong>
        {active && <span>{active.name}</span>}
      </div>
      {toutes ? (
        groupes.map((g) => (
          <div key={g.nom}>
            {groupes.length > 1 && <h2>{g.nom}</h2>}
            <Rangee nom={g.nom} scenes={g.scenes} {...commun} />
          </div>
        ))
      ) : (
        <Rangee nom={groupes[0].nom} scenes={favorites} {...commun} />
      )}
      {total > favorites.length && (
        <button
          type="button"
          className="r-hue-plus"
          aria-expanded={toutes}
          onClick={() => setToutes(!toutes)}
        >
          {toutes ? 'Réduire' : `Toutes les scènes (${total})`}
        </button>
      )}
    </section>
  );
}
