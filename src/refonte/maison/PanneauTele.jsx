import { useCallback, useEffect, useRef, useState } from 'react';
import useOrionStore from '../../store/useOrionStore';
import { hexToRgb } from '../../data/tvAmbilight';
import { activityLabel, tvPowerLabel } from '../../utils/tvFormat';
import TvPairingModal from '../../components/TvPairingModal';
import useRefonteStore from '../useRefonteStore';
import { Icone, Interrupteur, Segments } from '../elements';
import { TRACES } from '../traces';

const SOURCES = [
  { valeur: 'tv', nom: 'TV' },
  { valeur: 'hdmi-1', nom: 'HDMI 1' },
  { valeur: 'hdmi-2', nom: 'HDMI 2' },
  { valeur: 'hdmi-3', nom: 'HDMI 3' },
  { valeur: 'hdmi-4', nom: 'HDMI 4' },
];

const CROIX = [
  ['haut', 'Haut', 'CursorUp'],
  ['bas', 'Bas', 'CursorDown'],
  ['gauche', 'Gauche', 'CursorLeft'],
  ['droite', 'Droite', 'CursorRight'],
];

const AMBILIGHT = [
  {
    nom: 'Suivre l’image',
    vue: 'conic-gradient(#ff4a3d, #ffdca8, #6fe08a, #6f93ff, #b07bff, #ff4a3d)',
    patch: { power: 'On', mode: 'internal' },
  },
  ...[
    ['Chaud', '#ffdca8'],
    ['Rouge', '#ff4a3d'],
    ['Bleu', '#6f93ff'],
    ['Violet', '#b07bff'],
  ].map(([nom, hex]) => ({
    nom,
    vue: hex,
    patch: { power: 'On', mode: 'manual', color: hexToRgb(hex) },
  })),
  { nom: 'Éteint', vue: '#2b2940', patch: { power: 'Off' } },
];

const MEME_TOUCHE_MS = 150;
const ATTENTE_REPETITION_MS = 400;
const REPETITION_MS = 250;

/** L'Ambilight courant, ou -1 si la TV affiche une couleur choisie ailleurs. */
function ambilightActuel(ambilight) {
  if (!ambilight?.power) return -1;
  if (ambilight.power === 'Off') return AMBILIGHT.length - 1;
  if (ambilight.mode === 'internal') return 0;
  const { r, g, b } = ambilight.color ?? {};
  return AMBILIGHT.findIndex(
    ({ patch }) => patch.color && patch.color.r === r && patch.color.g === g && patch.color.b === b
  );
}

/** Envoi des touches : ignore les doubles envois, répète tant que l'on maintient. */
function useTouches() {
  const envoyer = useOrionStore((s) => s.sendTvKey);
  const dernieres = useRef(new Map());
  const minuteurs = useRef({});

  const presser = useCallback(
    (touche) => {
      const t = Date.now();
      if (t - (dernieres.current.get(touche) ?? 0) < MEME_TOUCHE_MS) return;
      dernieres.current.set(touche, t);
      envoyer(touche);
    },
    [envoyer]
  );
  const arreter = useCallback(() => {
    clearTimeout(minuteurs.current.attente);
    clearInterval(minuteurs.current.repetition);
  }, []);
  useEffect(() => arreter, [arreter]);

  /** Propriétés d'un bouton que l'on peut maintenir. */
  const maintenir = (touche) => ({
    onClick: (e) => e.detail === 0 && presser(touche),
    onPointerDown: () => {
      arreter();
      presser(touche);
      minuteurs.current.attente = setTimeout(() => {
        minuteurs.current.repetition = setInterval(() => presser(touche), REPETITION_MS);
      }, ATTENTE_REPETITION_MS);
    },
    onPointerUp: arreter,
    onPointerLeave: arreter,
    onPointerCancel: arreter,
    onContextMenu: (e) => e.preventDefault(),
  });
  return { presser, maintenir };
}

/**
 * Télécommande de la TV du séjour.
 * @param {{page?: boolean}} props `page` : page entière du téléphone, sans retour.
 */
export default function PanneauTele({ page = false }) {
  const tv = useOrionStore((s) => s.tv);
  const actualiser = useOrionStore((s) => s.syncTvStatus);
  const basculer = useOrionStore((s) => s.toggleTvPower);
  const setSource = useOrionStore((s) => s.setTvSource);
  const setAmbilight = useOrionStore((s) => s.setTvAmbilight);
  const couperSon = useOrionStore((s) => s.setTvMuted);
  const envoyerTexte = useOrionStore((s) => s.sendTvText);
  const fermer = useRefonteStore((s) => s.fermerPanneau);
  const { presser, maintenir } = useTouches();
  const [appairage, setAppairage] = useState(false);
  const [clavier, setClavier] = useState(false);
  const [texte, setTexte] = useState('');

  useEffect(() => {
    actualiser();
  }, [actualiser]);

  const on = tv.powerState === 'on';
  const activite = on ? activityLabel(tv.activity) : null;
  const source = SOURCES.find((s) => s.nom === activite)?.valeur;
  const ambilight = ambilightActuel(tv.ambilight);
  const { volume } = tv;

  const envoyer = (event) => {
    event.preventDefault();
    if (!texte.trim()) return;
    envoyerTexte(texte.trim());
    setTexte('');
  };

  return (
    <section aria-label="Télécommande" className={page ? 'r-tele r-tele-page' : 'r-panneau r-tele'}>
      <div className="r-panneau-tete">
        {!page && (
          <button type="button" className="r-bouton r-rond" onClick={fermer} aria-label="Revenir">
            <Icone trace={TRACES.gauche} taille={24} epaisseur={2.4} />
          </button>
        )}
        <div>
          {page ? <h1 className="r-titre">TV</h1> : <h2 className="r-titre">TV Philips 65″</h2>}
          <p>
            {tvPowerLabel(tv)}
            {activite && `, ${activite}`}
          </p>
        </div>
        <Interrupteur nom="TV" on={on} disabled={!tv.paired} onClick={basculer} />
      </div>

      {!tv.paired ? (
        <div className="r-vide">
          <p>
            Orion n’est pas encore relié à la TV. Il suffit de saisir une fois le code qu’elle
            affiche.
          </p>
          <button
            type="button"
            className="r-bouton r-principal"
            onClick={() => setAppairage(true)}
          >
            Relier la TV
          </button>
        </div>
      ) : (
        <>
          {tv.error && (
            <div role="alert" className="r-alerte">
              <span>{tv.error}</span>
              <button
                type="button"
                className="r-bouton"
                onClick={() => actualiser({ force: true })}
              >
                Réessayer
              </button>
            </div>
          )}
          {page && !on && (
            <button type="button" className="r-bouton r-principal r-grand" onClick={basculer}>
              Allumer la TV
            </button>
          )}
          <fieldset disabled={!on} className="r-touches">
            {tv.capabilities?.sources && (
              <Segments
                nom="Source"
                choix={SOURCES}
                valeur={source}
                onChoix={setSource}
                colonnes="44px repeat(4, minmax(0, 1fr))"
              />
            )}
            <div className="r-croix">
              {CROIX.map(([id, nom, touche]) => (
                <button key={id} type="button" data-sens={id} aria-label={nom} {...maintenir(touche)}>
                  <Icone trace={TRACES[id]} taille={24} epaisseur={2.4} />
                </button>
              ))}
              <button type="button" data-sens="ok" onClick={() => presser('Confirm')}>
                OK
              </button>
            </div>
            <div className="r-quatre">
              <button type="button" className="r-bouton" onClick={() => presser('Back')}>
                Retour
              </button>
              <button type="button" className="r-bouton" onClick={() => presser('Home')}>
                Accueil
              </button>
              <button
                type="button"
                className="r-bouton"
                aria-label="Lecture ou pause"
                onClick={() => presser('PlayPause')}
              >
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M3 5l9 7-9 7zM14 5h3v14h-3zM19 5h3v14h-3z" />
                </svg>
              </button>
              <button
                type="button"
                className="r-bouton"
                aria-expanded={clavier}
                onClick={() => setClavier(!clavier)}
              >
                Clavier
              </button>
            </div>
            {clavier && (
              <form className="r-clavier" onSubmit={envoyer}>
                <input
                  value={texte}
                  onChange={(e) => setTexte(e.target.value)}
                  placeholder="Texte à écrire sur la TV"
                  aria-label="Texte à écrire sur la TV"
                />
                <button type="submit" className="r-bouton r-principal" disabled={!texte.trim()}>
                  Envoyer
                </button>
              </form>
            )}
            <div className="r-paire">
              <div className="r-compteur">
                <button type="button" aria-label="Baisser le volume" {...maintenir('VolumeDown')}>
                  −
                </button>
                <button
                  type="button"
                  disabled={!volume}
                  aria-label={volume?.muted ? 'Rétablir le son' : 'Couper le son'}
                  onClick={() => couperSon()}
                >
                  <strong>Volume</strong>
                  <span>
                    {volume?.muted ? 'Coupé' : volume ? `${volume.percent ?? 0} %` : 'Inconnu'}
                  </span>
                </button>
                <button type="button" aria-label="Monter le volume" {...maintenir('VolumeUp')}>
                  +
                </button>
              </div>
              <div className="r-compteur">
                <button
                  type="button"
                  aria-label="Chaîne précédente"
                  onClick={() => presser('ChannelStepDown')}
                >
                  −
                </button>
                <div>
                  <strong>Chaîne</strong>
                  <span>TNT</span>
                </div>
                <button
                  type="button"
                  aria-label="Chaîne suivante"
                  onClick={() => presser('ChannelStepUp')}
                >
                  +
                </button>
              </div>
            </div>
            {tv.capabilities?.ambilight && (
              <div>
                <div className="r-ligne-info">
                  <strong>Ambilight</strong>
                  <span>{AMBILIGHT[ambilight]?.nom ?? 'Autre réglage'}</span>
                </div>
                <div className="r-pastilles r-large">
                  {AMBILIGHT.map((a, i) => (
                    <button
                      key={a.nom}
                      type="button"
                      aria-label={`Ambilight : ${a.nom}`}
                      aria-pressed={i === ambilight}
                      onClick={() => setAmbilight(a.patch)}
                    >
                      <span style={{ background: a.vue }} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </fieldset>
        </>
      )}
      <TvPairingModal open={appairage} onClose={() => setAppairage(false)} />
    </section>
  );
}
