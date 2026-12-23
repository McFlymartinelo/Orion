import { useState } from 'react';
import { decimalesDe, graduer, minuit, nombre } from '../format';

const JOUR_MS = 86_400_000;
const TROU_MS = 2 * 3_600_000;
const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

/** Écarte les noms trop proches en bout de courbe (en % de la hauteur). */
function placerNoms(series, ecart = 9) {
  const tri = [...series].sort((a, b) => a.y - b.y).map((s) => ({ ...s }));
  for (let i = 1; i < tri.length; i += 1) {
    const manque = ecart - (tri[i].y - tri[i - 1].y);
    if (manque > 0) {
      tri[i - 1].y -= manque / 2;
      tri[i].y += manque / 2;
    }
  }
  for (let i = 1; i < tri.length; i += 1) tri[i].y = Math.max(tri[i].y, tri[i - 1].y + ecart);
  return Object.fromEntries(tri.map((s) => [s.id, s.y]));
}

/** Tracé SVG d'une série, coupé là où Orion n'a rien relevé. */
function tracer(points, X, Y) {
  return points
    .map(([t, v], i) => {
      const saut = !i || t - points[i - 1][0] > TROU_MS;
      return `${saut ? 'M' : 'L'}${(X(t) * 10).toFixed(1)} ${(Y(v) * 3).toFixed(1)}`;
    })
    .join(' ');
}

const plusProche = (points, t) => {
  const p = points.reduce(
    (m, x) => (!m || Math.abs(x[0] - t) < Math.abs(m[0] - t) ? x : m),
    null
  );
  return p && Math.abs(p[0] - t) <= TROU_MS / 2 ? p : null;
};

/**
 * Courbes par pièce, depuis minuit ou sur 7 jours. Toucher la courbe donne les
 * valeurs à cette heure.
 * @param {{nom: string, series: Array<{id: string, nom: string, couleur: string, points: Array<[number, number]>}>, paliers: Array<{de: number, a: number, consigne: number}>, unite: string, decimales: number, ecartMin: number, semaine: boolean, maintenant: number}} props
 */
export default function Courbes({ nom, series, paliers, unite, decimales, ecartMin, semaine, maintenant }) {
  const [vise, setVise] = useState(null);
  const debut = semaine ? minuit(maintenant - 6 * JOUR_MS) : minuit(maintenant);
  const fin = semaine ? minuit(maintenant) + JOUR_MS : debut + JOUR_MS;
  const visibles = series
    .map((s) => ({ ...s, points: s.points.filter(([t]) => t >= debut && t <= maintenant) }))
    .filter((s) => s.points.length);

  if (!visibles.length) {
    return <p className="r-courbes-vide">Aucun relevé sur cette période.</p>;
  }

  const valeurs = visibles.flatMap((s) => s.points.map(([, v]) => v));
  valeurs.push(...paliers.map((p) => p.consigne));
  let bas = Math.min(...valeurs);
  let haut = Math.max(...valeurs);
  if (haut - bas < ecartMin) {
    const centre = (haut + bas) / 2;
    bas = centre - ecartMin / 2;
    haut = centre + ecartMin / 2;
  }
  const g = graduer(bas, haut);
  const X = (t) => ((t - debut) / (fin - debut)) * 100;
  const Y = (v) => 100 - ((v - g.min) / (g.max - g.min)) * 100;
  const noms = placerNoms(visibles.map((s) => ({ id: s.id, y: Y(s.points.at(-1)[1]) })));

  const lus =
    vise == null
      ? []
      : visibles.map((s) => ({ ...s, p: plusProche(s.points, vise) })).filter((s) => s.p);
  const viser = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const t = debut + ((e.clientX - r.left) / r.width) * (fin - debut);
    setVise(Math.min(maintenant, Math.max(debut, t)));
  };
  const auClavier = (e) => {
    const sens = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === 'Escape') setVise(null);
    if (!sens) return;
    e.preventDefault();
    const pas = semaine ? 3 * 3_600_000 : 1_800_000;
    setVise((t) => Math.min(maintenant, Math.max(debut, (t ?? maintenant) + sens * pas)));
  };
  const date = vise == null ? null : new Date(vise);
  const reperes = semaine
    ? Array.from({ length: 7 }, (_, i) => {
        const d = new Date(debut);
        d.setDate(d.getDate() + i);
        return { x: X(d.getTime()), texte: i === 6 ? 'auj.' : JOURS[d.getDay()] };
      })
    : [0, 6, 12, 18, 24].map((h) => ({ x: (h / 24) * 100, texte: `${h} h` }));
  const dire = (v) => `${nombre(v, decimales)}${unite}`;

  return (
    <div
      className="r-courbes"
      role="img"
      tabIndex={0}
      aria-label={`${nom}. ${visibles.map((s) => `${s.nom} ${dire(s.points.at(-1)[1])}`).join(', ')}`}
      onPointerDown={viser}
      onPointerMove={viser}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setVise(null)}
      onKeyDown={auClavier}
    >
      {g.valeurs.map((v) => (
        <div key={v} className="r-grille" style={{ top: `${Y(v)}%` }}>
          <span>{nombre(v, decimalesDe(g.pas))}</span>
        </div>
      ))}
      <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
        {paliers.map((p) => (
          <path
            key={p.de}
            className="r-palier"
            d={`M${(p.de / 24) * 1000} ${Y(p.consigne) * 3}H${(p.a / 24) * 1000}`}
          />
        ))}
        {visibles.map((s) => (
          <path key={s.id} d={tracer(s.points, X, Y)} stroke={s.couleur} />
        ))}
      </svg>
      {visibles.map((s) => {
        const [t, v] = s.points.at(-1);
        return (
          <span key={s.id}>
            <i
              className="r-bout"
              style={{ left: `${X(t)}%`, top: `${Y(v)}%`, background: s.couleur }}
            />
            <b style={{ left: `${X(t)}%`, top: `${noms[s.id]}%` }}>{s.nom}</b>
          </span>
        );
      })}
      {date && lus.length > 0 && (
        <>
          <span className="r-viseur" style={{ left: `${X(vise)}%` }} />
          <div
            role="status"
            className="r-bulle"
            style={X(vise) < 50 ? { left: `${X(vise)}%` } : { right: `${100 - X(vise)}%` }}
          >
            <strong>
              {semaine && `${JOURS[date.getDay()]} `}
              {date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </strong>
            {lus.map((s) => (
              <span key={s.id}>
                <i style={{ background: s.couleur }} />
                {s.nom}
                <strong>{dire(s.p[1])}</strong>
              </span>
            ))}
          </div>
        </>
      )}
      <div className="r-reperes">
        {reperes.map((r) => (
          <span key={r.texte} style={{ left: `${r.x}%` }}>
            {r.texte}
          </span>
        ))}
      </div>
    </div>
  );
}
