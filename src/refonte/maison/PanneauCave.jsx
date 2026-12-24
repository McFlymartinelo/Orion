import { Component, Suspense, lazy } from 'react';
import { deviceProfile } from '../../data/deviceProfiles';
import useOrionStore from '../../store/useOrionStore';
import { Icone } from '../elements';
import { TRACES } from '../traces';
import useRefonteStore from '../useRefonteStore';
import InfosCave from './InfosCave';
import { degres } from './clim';

// three.js n'est chargé qu'à l'ouverture de la fiche.
const DeviceStage = lazy(() => import('../../components/device3d/DeviceStage'));

/** Si la 3D échoue (pas de WebGL, fichier absent), les infos restent affichées. */
class Vue3D extends Component {
  state = { echec: false };

  static getDerivedStateFromError() {
    return { echec: true };
  }

  render() {
    if (this.state.echec) return <p>La vue 3D ne marche pas sur cet appareil.</p>;
    return <Suspense fallback={<p>La 3D se charge…</p>}>{this.props.children}</Suspense>;
  }
}

/** Fiche de la cave à vin : modèle 3D à tourner au doigt et infos. */
export default function PanneauCave() {
  const cave = useOrionStore((s) => s.devices['cave-a-vin']);
  const fermer = useRefonteStore((s) => s.fermerPanneau);
  return (
    <section aria-label="Cave à vin" className="r-panneau">
      <div className="r-panneau-tete">
        <div>
          <h1 className="r-titre">Cave à vin</h1>
          <p>Réglée sur {degres(cave.tempC)}</p>
        </div>
        <button type="button" className="r-bouton r-rond" onClick={fermer} aria-label="Fermer">
          <Icone trace={TRACES.fermer} taille={20} />
        </button>
      </div>
      <div className="r-cave-3d">
        <Vue3D>
          <DeviceStage device={cave} profile={{ ...deviceProfile(cave), fit: 1.05 }} />
        </Vue3D>
      </div>
      <InfosCave cave={cave} />
      <p className="r-note">
        Orion ne mesure ni ne pilote la cave : la consommation est une estimation.
      </p>
    </section>
  );
}
