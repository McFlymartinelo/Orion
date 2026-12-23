import { useEffect } from 'react';
import { BASE } from './moteur';

const CALQUES = [
  'lustre', 'bande', 'hueplay', 'ruban', 'cuisine', 'entree', 'degagement',
  'bureau', 'lampes', 'chambre', 'sdb', 'wc', 'cave',
];

/**
 * L'appartement : images de face superposées, une par lumière, et canevas 3D qui
 * prend le relais dès qu'on tourne la vue.
 * @param {{pilote: import('./pilote').default, lampes: {lum: Object, teintes: Object, jour: boolean}, toile: number}} props
 */
export default function Appart3D({ pilote, lampes, toile }) {
  const { lum, teintes, jour } = lampes;

  useEffect(() => pilote.eclairer(lampes), [pilote, lampes]);

  return (
    <div className="r-appart">
      <div ref={pilote.noeud('photos')} className="r-photos">
        <img src={`${BASE}/face_base.webp`} alt="L’appartement vu en coupe" draggable="false" />
        <img
          src={`${BASE}/face_jour.webp`}
          alt=""
          draggable="false"
          style={{ opacity: jour ? 1 : 0, transitionDuration: '1.2s' }}
        />
        {CALQUES.map((cle) => (
          <div
            key={cle}
            className="r-calque"
            style={{ opacity: (lum[cle] || 0) * (jour ? 0.38 : 1) }}
          >
            <img
              src={`${BASE}/face_${cle}.webp`}
              alt=""
              draggable="false"
              style={teintes[cle] && { filter: 'grayscale(1) brightness(1.5)' }}
            />
            {teintes[cle] && <div className="r-teinte" style={{ background: teintes[cle] }} />}
          </div>
        ))}
      </div>
      <canvas key={toile} ref={pilote.noeud('toile')} aria-hidden="true" className="r-toile" />
    </div>
  );
}
