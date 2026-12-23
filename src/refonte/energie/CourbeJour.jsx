import { useState } from 'react';
import { graduer, nombre, watts } from '../format';
import { PAS_PAR_JOUR, SOURCES, troncons } from './calculs';

const HEURES = [0, 6, 12, 18, 24];
const instant = (i) => `${Math.floor(i / 2)} h${i % 2 ? ' 30' : ''}`;

/**
 * Puissance de chaque prise depuis minuit, empilée. Toucher donne le détail.
 * @param {{courbe: Array<Object|null>, source: string|null, titre: string, sousTitre: string, action: React.ReactNode}} props
 */
export default function CourbeJour({ courbe, source, titre, sousTitre, action }) {
  const [vise, setVise] = useState(null);
  // Du bas vers le haut : le reste estimé sert de socle.
  const empiles = [...SOURCES].reverse().filter((s) => !source || s.id === source);
  const somme = (c) => empiles.reduce((t, s) => t + (c?.[s.id] ?? 0), 0);
  const g = graduer(0, Math.max(20, ...courbe.map(somme)), 3);
  const X = (i) => ((i + 0.5) / PAS_PAR_JOUR) * 1000;
  const Y = (w) => 300 - (w / g.max) * 300;

  const bas = courbe.map(() => 0);
  const aires = empiles.map((s) => {
    const dessous = [...bas];
    courbe.forEach((c, i) => {
      bas[i] += c?.[s.id] ?? 0;
    });
    const d = troncons(courbe)
      .map(([a, b]) => {
        const xs = Array.from({ length: b - a + 1 }, (_, k) => a + k);
        // Un tronçon va du début de sa première demi-heure à la fin de la dernière.
        const bords = (t) => [
          `${X(a - 0.5)} ${Y(t[a])}`,
          ...xs.map((i) => `${X(i)} ${Y(t[i])}`),
          `${X(b + 0.5)} ${Y(t[b])}`,
        ];
        return `M${bords(bas).join('L')}L${bords(dessous).reverse().join('L')}Z`;
      })
      .join('');
    return { ...s, d };
  });

  const c = vise == null ? null : courbe[vise];
  const viser = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - r.left) / r.width) * PAS_PAR_JOUR);
    setVise(Math.max(0, Math.min(courbe.length - 1, i)));
  };
  const auClavier = (e) => {
    const sens = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === 'Escape') setVise(null);
    if (!sens) return;
    e.preventDefault();
    setVise((i) => Math.max(0, Math.min(courbe.length - 1, (i ?? courbe.length) + sens)));
  };
  const detail = c
    ? [...empiles]
        .reverse()
        .filter((s) => c[s.id] > 0)
        .map((s) => `${s.nom} ${nombre(c[s.id])}`)
        .join(', ')
    : 'Orion n’a rien relevé à ce moment';

  return (
    <section>
      <div className="r-courbe-tete">
        <div role="status">
          <h2 className="r-titre">
            {vise == null ? titre : `${c ? watts(somme(c)) : 'Pas de relevé'} à ${instant(vise)}`}
          </h2>
          <p>{vise == null ? sousTitre : detail}</p>
        </div>
        {action}
      </div>
      <div
        className="r-aires"
        role="img"
        tabIndex={0}
        aria-label="Puissance de chaque prise depuis minuit"
        onPointerDown={viser}
        onPointerMove={viser}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setVise(null)}
        onBlur={() => setVise(null)}
        onKeyDown={auClavier}
      >
        {g.valeurs.map((v) => (
          <div key={v} className="r-grille" style={{ top: `${Y(v) / 3}%` }}>
            <span>{v === g.max ? watts(v) : nombre(v)}</span>
          </div>
        ))}
        <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
          {aires.map((a) => (
            <path key={a.id} d={a.d} fill={a.couleur} />
          ))}
        </svg>
        {vise != null && <span className="r-viseur" style={{ left: `${X(vise) / 10}%` }} />}
        <div className="r-reperes">
          {HEURES.map((h) => (
            <span key={h} style={{ left: `${(h / 24) * 100}%` }}>
              {h} h
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
