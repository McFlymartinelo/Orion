import { useEffect, useState } from 'react';
import useOrionStore from '../store/useOrionStore';
import { RENDU_GROUPES, RENDU_GROUPES_ACTIFS } from '../data/renduGroups';
import { hexToRgb, kelvinToHex, rgbToHex } from '../utils/hueColor';

/** Rendus générés par scripts/rendu-webp.mjs (public/models/appart/rendu). */
const BASE = '/models/appart/rendu';
const FONDU_JOUR_SOIR_MS = 1500;
const FONDU_CALQUE_MS = 700;
const CHOIX = [
  { id: 'auto', label: 'Auto' },
  { id: 'jour', label: 'Jour' },
  { id: 'soir', label: 'Soir' },
];

/** Soir de 19 h à 7 h (choix « Auto »). */
function estSoir(date) {
  const h = date.getHours();
  return h >= 19 || h < 7;
}

/** plus-lighter = addition, comme les calques exportés ; screen si le navigateur ne le connaît pas. */
const MODE_FUSION =
  typeof CSS !== 'undefined' && CSS.supports?.('mix-blend-mode', 'plus-lighter') ? 'plus-lighter' : 'screen';

/** Luminosité 0..1 d'un groupe : celle de son appareil le plus lumineux allumé. */
function luminositeGroupe(devices, groupe) {
  return RENDU_GROUPES[groupe].appareils.reduce((max, id) => {
    const d = devices[id];
    return d?.on ? Math.max(max, (d.brightness ?? 60) / 100) : max;
  }, 0);
}

const COULEUR_DEFAUT = '#ffd9a0';

/** Appareils allumés d'une liste d'ids, en { hex, poids } (poids = luminosité). */
function itemsAllumes(devices, ids) {
  return ids.flatMap((id) => {
    const d = devices[id];
    if (!d?.on) return [];
    const hex = d.color ?? kelvinToHex(d.kelvin);
    return hex ? [{ hex, poids: d.brightness ?? 60 }] : [];
  });
}

/** Moyenne des couleurs pondérée par la luminosité, ou null si rien à moyenner. */
function moyenneCouleurs(items) {
  let r = 0;
  let g = 0;
  let b = 0;
  let poids = 0;
  for (const { hex, poids: p } of items) {
    const [R, G, B] = hexToRgb(hex);
    r += R * p;
    g += G * p;
    b += B * p;
    poids += p;
  }
  return poids > 0 ? rgbToHex([r / poids, g / poids, b / poids]) : null;
}

/**
 * Couleur d'un calque : celle de l'appareil le plus lumineux du groupe.
 * Un calque est une seule image, donc on ne mélange pas deux teintes.
 */
function couleurGroupe(devices, groupe) {
  const items = itemsAllumes(devices, RENDU_GROUPES[groupe].appareils);
  if (!items.length) return COULEUR_DEFAUT;
  return items.reduce((max, it) => (it.poids > max.poids ? it : max)).hex;
}

// Groupes qui possèdent réellement un calque Blender (la TV n'en a pas : sa
// pastille suffit, sans zone lumineuse ni masque 404).
const GROUPES_CALQUES = RENDU_GROUPES_ACTIFS.filter(
  (groupe) => !RENDU_GROUPES[groupe].sansCalque
);

// Certains calques (cave à vin) n'éclairent qu'un volume local : ils ne
// participent pas à la teinte d'ambiance générale de l'appartement.
const GROUPES_AMBIANCE = GROUPES_CALQUES.filter(
  (groupe) => !RENDU_GROUPES[groupe].sansAmbiance
);

/** Teinte d'ambiance : moyenne de toutes les lumières allumées du rendu. */
function couleurAmbiance(devices) {
  const ids = GROUPES_AMBIANCE.flatMap((groupe) => RENDU_GROUPES[groupe].appareils);
  return moyenneCouleurs(itemsAllumes(devices, ids)) ?? COULEUR_DEFAUT;
}

export default function RenduView({
  className = '',
  roundedClass = 'rounded-xl',
  showControls = true,
  showPoints = true,
  choix: choixControle,
  onChoixChange,
  dayLayerOpacity = 0,
  fit = 'contain',
  children = null,
}) {
  const devices = useOrionStore((s) => s.devices);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const [choixInterne, setChoixInterne] = useState('auto');
  const choix = choixControle ?? choixInterne;
  const setChoix = onChoixChange ?? setChoixInterne;
  const [maintenant, setMaintenant] = useState(() => new Date());
  const [points, setPoints] = useState(null);
  const [manquant, setManquant] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setMaintenant(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let annule = false;
    fetch(`${BASE}/lampes.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!annule && data) setPoints(data.groupes);
      })
      .catch(() => {});
    return () => {
      annule = true;
    };
  }, []);

  const soir = choix === 'soir' || (choix === 'auto' && estSoir(maintenant));
  const luminositeAmbiance = Math.max(
    0,
    ...GROUPES_AMBIANCE.map((g) => luminositeGroupe(devices, g))
  );
  const couleurAmbiante = couleurAmbiance(devices);

  /** Allume tous les appareils du groupe, ou les éteint tous s'ils sont déjà allumés. */
  function basculer(groupe) {
    const etat = useOrionStore.getState().devices;
    const appareils = RENDU_GROUPES[groupe].appareils;
    const allumer = !appareils.some((id) => etat[id]?.on);
    appareils.forEach((id) => {
      if (Boolean(etat[id]?.on) !== allumer) toggleDevice(id);
    });
  }

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center overflow-hidden ${roundedClass} bg-[#080914] ${className}`}
      style={{ containerType: 'size' }}
    >
      <div
        className="relative isolate shrink-0"
        style={
          fit === 'cover'
            ? { width: 'max(100cqw, calc(100cqh * 16 / 9))', aspectRatio: '16 / 9' }
            : { width: 'min(100cqw, calc(100cqh * 16 / 9))', aspectRatio: '16 / 9' }
        }
      >
        <img
          src={`${BASE}/jour.webp`}
          alt="Rendu en coupe de l’appartement, de jour"
          decoding="async"
          draggable={false}
          onError={() => setManquant(true)}
          className={`absolute inset-0 h-full w-full select-none ${fit === 'cover' ? 'object-cover' : ''}`}
          style={{ opacity: soir ? 0 : 1, transition: `opacity ${FONDU_JOUR_SOIR_MS}ms ease` }}
        />
        <img
          src={`${BASE}/soir_base.webp`}
          alt=""
          decoding="async"
          draggable={false}
          className={`absolute inset-0 h-full w-full select-none ${fit === 'cover' ? 'object-cover' : ''}`}
          style={{ opacity: soir ? 1 : 0, transition: `opacity ${FONDU_JOUR_SOIR_MS}ms ease` }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
          style={{
            backgroundColor: couleurAmbiante,
            mixBlendMode: MODE_FUSION,
            opacity: soir ? 0.12 * luminositeAmbiance : 0.08 * luminositeAmbiance * dayLayerOpacity,
            transition: `opacity ${FONDU_CALQUE_MS}ms ease, background-color ${FONDU_CALQUE_MS}ms ease`,
          }}
        />
        {GROUPES_CALQUES.map((groupe) => {
          const masque = `url(${BASE}/calques/${groupe}.webp)`;
          return (
            <div
              key={groupe}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
              style={{
                backgroundColor: couleurGroupe(devices, groupe),
                maskImage: masque,
                WebkitMaskImage: masque,
                maskMode: 'luminance',
                maskSize: '100% 100%',
                WebkitMaskSize: '100% 100%',
                mixBlendMode: MODE_FUSION,
                opacity: soir
                  ? luminositeGroupe(devices, groupe)
                  : luminositeGroupe(devices, groupe) * dayLayerOpacity,
                transition: `opacity ${FONDU_CALQUE_MS}ms ease, background-color ${FONDU_CALQUE_MS}ms ease`,
              }}
            />
          );
        })}
        {children}
        {showPoints &&
          soir &&
          points &&
          RENDU_GROUPES_ACTIFS.map((groupe) => {
            const p = points[groupe];
            if (!p) return null;
            const allume = luminositeGroupe(devices, groupe) > 0;
            const couleur = couleurGroupe(devices, groupe);
            const groupeData = RENDU_GROUPES[groupe];
            const libelle = groupeData.libelle;
            const ouvreFiche = Boolean(groupeData.ouvreFiche);
            return (
              <button
                key={groupe}
                type="button"
                onClick={() => {
                  if (ouvreFiche) {
                    const cible = groupeData.appareils[0];
                    if (cible) useOrionStore.getState().selectDevice(cible);
                  } else {
                    basculer(groupe);
                  }
                }}
                aria-label={
                  ouvreFiche
                    ? `Ouvrir la fiche : ${libelle}`
                    : `${allume ? 'Éteindre' : 'Allumer'} : ${libelle}`
                }
                aria-pressed={ouvreFiche ? undefined : allume}
                title={ouvreFiche ? `Ouvrir la fiche · ${libelle}` : libelle}
                className={`absolute z-10 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border transition ${
                  allume ? '' : 'border-white/60 bg-black/40 hover:bg-white/30'
                }`}
                style={{
                  left: `${p.x * 100}%`,
                  top: `${p.y * 100}%`,
                  ...(allume
                    ? {
                        backgroundColor: couleur,
                        borderColor: couleur,
                        boxShadow: `0 0 12px 4px ${couleur}80`,
                      }
                    : {}),
                }}
              />
            );
          })}
        {manquant && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-slate-300">
            Rendus absents : lance node scripts/rendu-webp.mjs (voir le commentaire du script).
          </div>
        )}
      </div>
      {showControls && (
        <div
          role="group"
          aria-label="Ambiance du rendu"
          className="absolute bottom-3 left-3 z-20 flex overflow-hidden rounded-xl border border-white/15 bg-black/55 backdrop-blur-md"
        >
          {CHOIX.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setChoix(id)}
              aria-pressed={choix === id}
              className={`px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide transition md:px-3 ${
                choix === id ? 'bg-sky-400/20 text-sky-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
