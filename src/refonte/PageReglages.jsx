import { useEffect, useRef, useState } from 'react';
import useClimateProgramStore from '../store/useClimateProgramStore';
import useComfortStore from '../store/useComfortStore';
import useLayoutStore from '../store/useLayoutStore';
import { fetchStoredConfig, saveStoredConfig } from '../services/configApi';
import {
  applyConfigSnapshot,
  collectLocalConfig,
  downloadBackup,
  importBackupText,
} from '../utils/configBackup';
import ReglagesAlertes from './ReglagesAlertes';
import { creerProgramme } from './confort/etapes';
import { Icone } from './elements';
import { revenir } from './maison/depart';
import { AutresProgrammations } from './telephone/Programmations';
import { TRACES } from './traces';
import useRefonteStore from './useRefonteStore';

const HEURES = Array.from({ length: 24 }, (_, h) => ({ valeur: h, nom: `${h} h` }));
const DELAIS = [0, 1, 3, 5, 10, 30].map((m) => ({ valeur: m, nom: m ? `Après ${m} min` : 'Jamais' }));
const PRESENCE = [
  ['morningReadyAt', 'Prêt le matin'],
  ['leaveAt', 'Départ'],
  ['returnAt', 'Retour'],
  ['eveningMidAt', 'Première baisse'],
  ['eveningLowAt', 'Deuxième baisse'],
  ['nightOffAt', 'Coupure de nuit'],
  ['nightEndAt', 'Reprise au plus tôt'],
];
const DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
});

function LigneInter({ nom, detail, on, onClick }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="r-ligne">
      <span>
        <strong>{nom}</strong>
        {detail && <small>{detail}</small>}
      </span>
      <span className="r-inter" aria-hidden="true" />
    </button>
  );
}

function Choix({ nom, valeur, choix, onChoix }) {
  return (
    <select aria-label={nom} value={valeur} onChange={(e) => onChoix(Number(e.target.value))}>
      {choix.map((c) => (
        <option key={c.valeur} value={c.valeur}>
          {c.nom}
        </option>
      ))}
    </select>
  );
}

function Ecran() {
  const s = useLayoutStore();
  // Un délai choisi ailleurs reste affiché tel quel.
  const delais = DELAIS.some((d) => d.valeur === s.standbyMinutes)
    ? DELAIS
    : [...DELAIS, { valeur: s.standbyMinutes, nom: `Après ${s.standbyMinutes} min` }];
  return (
    <section>
      <h2 className="r-titre">Écran</h2>
      <div className="r-ligne">
        <strong>Mise en veille</strong>
        <Choix
          nom="Mise en veille"
          valeur={s.standbyMinutes}
          choix={delais}
          onChoix={s.setStandbyMinutes}
        />
      </div>
      <div className="r-ligne">
        <span>
          <strong>Veille sombre</strong>
          <small>L’heure seule, sur fond noir</small>
        </span>
        <span className="r-de-a">
          <Choix
            nom="Début de la veille sombre"
            valeur={s.standbyNightStart}
            choix={HEURES}
            onChoix={s.setStandbyNightStart}
          />
          à
          <Choix
            nom="Fin de la veille sombre"
            valeur={s.standbyNightEnd}
            choix={HEURES}
            onChoix={s.setStandbyNightEnd}
          />
        </span>
      </div>
      <LigneInter
        nom="Garder l’écran allumé"
        detail="Tant qu’Orion est ouvert"
        on={s.standbyKeepAwake}
        onClick={() => s.setStandbyKeepAwake(!s.standbyKeepAwake)}
      />
    </section>
  );
}

function Presence() {
  const profil = useComfortStore((s) => s.profile);
  const setProfil = useComfortStore((s) => s.setProfile);
  const erreur = useClimateProgramStore((s) => s.error);
  const serveur = useClimateProgramStore((s) => s.program);
  const [message, setMessage] = useState('');
  return (
    <section>
      <h2 className="r-titre">Heures du chauffage</h2>
      {PRESENCE.map(([cle, nom]) => (
        <label key={cle} className="r-ligne r-courte">
          <strong>{nom}</strong>
          <input
            type="time"
            required
            value={profil[cle]}
            onChange={(e) => {
              if (!e.target.value) return;
              setProfil({ [cle]: e.target.value });
              setMessage('Recalculez le programme pour appliquer ces heures.');
            }}
          />
        </label>
      ))}
      <button
        type="button"
        className="r-bouton"
        disabled={!serveur}
        onClick={() =>
          setMessage(
            creerProgramme()
              ? 'Programme recalculé et activé.'
              : 'Il manque les températures, ou il fait trop doux pour un programme.'
          )
        }
      >
        Recalculer le programme
      </button>
      <p className="r-note" role="status">
        {erreur ? 'Programme non enregistré : le serveur ne répond pas.' : message}
      </p>
    </section>
  );
}

function Sauvegarde() {
  const fichier = useRef(null);
  const [copie, setCopie] = useState(null);
  const [message, setMessage] = useState('');
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    let parti = false;
    fetchStoredConfig()
      .then((c) => !parti && setCopie(c))
      .catch(() => {});
    return () => {
      parti = true;
    };
  }, []);

  /** Lance une action et affiche ce qu'elle a donné. */
  const faire = async (action, echec) => {
    setOccupe(true);
    try {
      setMessage(await action());
    } catch (err) {
      setMessage(`${echec} : ${err.message}`);
    } finally {
      setOccupe(false);
    }
  };
  const recharger = () => {
    window.location.reload();
    return 'Réglages restaurés, Orion redémarre…';
  };

  return (
    <section>
      <h2 className="r-titre">Sauvegarde des réglages</h2>
      <p className="r-note">
        {copie?.available && copie.updatedAt
          ? `Dernière copie sur le serveur : ${DATE.format(new Date(copie.updatedAt))}.`
          : 'Aucune copie sur le serveur.'}
      </p>
      <div className="r-actions">
        <button
          type="button"
          className="r-bouton"
          disabled={occupe}
          onClick={() =>
            faire(async () => {
              setCopie(await saveStoredConfig(collectLocalConfig()));
              return 'Copie enregistrée sur le serveur.';
            }, 'Copie impossible')
          }
        >
          Copier sur le serveur
        </button>
        <button
          type="button"
          className="r-bouton"
          disabled={occupe || !copie?.available}
          onClick={() =>
            faire(async () => {
              const c = await fetchStoredConfig();
              if (!c?.config) throw new Error('aucune copie sur le serveur');
              applyConfigSnapshot(c.config);
              return recharger();
            }, 'Restauration impossible')
          }
        >
          Restaurer cette copie
        </button>
        <button
          type="button"
          className="r-bouton"
          onClick={() =>
            faire(async () => {
              downloadBackup(collectLocalConfig());
              return 'Fichier exporté.';
            }, 'Export impossible')
          }
        >
          Exporter
        </button>
        <button type="button" className="r-bouton" onClick={() => fichier.current.click()}>
          Importer
        </button>
      </div>
      <input
        ref={fichier}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Fichier de sauvegarde Orion"
        onChange={(e) => {
          const [choisi] = e.target.files;
          e.target.value = '';
          if (!choisi) return;
          faire(async () => {
            importBackupText(await choisi.text());
            return recharger();
          }, 'Import refusé');
        }}
      />
      <p className="r-note" role="status">
        {message}
      </p>
    </section>
  );
}

function Interface() {
  const setNewInterface = useLayoutStore((s) => s.setNewInterface);
  return (
    <section>
      <h2 className="r-titre">Interface</h2>
      <LigneInter
        nom="Nouvelle interface"
        detail="Désactivez-la pour retrouver l’ancienne sur cet appareil"
        on
        onClick={() => setNewInterface(false)}
      />
    </section>
  );
}

function LaMaison({ telephone }) {
  const absent = useLayoutStore((s) => s.awayMode);
  const setPage = useLayoutStore((s) => s.setPage);
  const setDepart = useRefonteStore((s) => s.setDepart);
  return (
    <section>
      <h2 className="r-titre">La maison</h2>
      <LigneInter
        nom="Mode absent"
        detail="Coupe les lumières, la TV, les verres et la clim"
        on={absent}
        onClick={() => (absent ? revenir() : setDepart(true))}
      />
      {!telephone && (
        <button type="button" className="r-ligne" onClick={() => setPage('rooms')}>
          <span>
            <strong>Toutes les pièces</strong>
            <small>Lampes, prises et enceintes, pièce par pièce</small>
          </span>
          <Icone trace={TRACES.droite} taille={20} epaisseur={2.4} />
        </button>
      )}
    </section>
  );
}

/** Réglages du téléphone : programmations et alertes ont leur propre écran dans Plus. */
export function ReglagesTelephone() {
  return (
    <>
      <LaMaison telephone />
      <Ecran />
      <Presence />
      <Sauvegarde />
      <Interface />
    </>
  );
}

/** Réglages de la tablette. */
export default function PageReglages() {
  const { ouvrirFeuille } = useRefonteStore.getState();
  return (
    <main className="r-page">
      <h1 className="r-titre">Réglages</h1>
      <div className="r-reglages">
        <div>
          <LaMaison />
          <div className="r-programmations">
            <AutresProgrammations
              titre="Programmations"
              onOuvrir={(id) => ouvrirFeuille('programmation', id)}
            />
          </div>
        </div>
        <div>
          <ReglagesAlertes titre="Alertes sur le téléphone" />
          <Ecran />
        </div>
        <div>
          <Presence />
          <Sauvegarde />
          <Interface />
        </div>
      </div>
    </main>
  );
}
