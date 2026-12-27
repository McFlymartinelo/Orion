import { beforeEach, describe, expect, it } from 'vitest';
import useLayoutStore from '../../store/useLayoutStore';
import useRefonteStore from '../useRefonteStore';
import { allerVoir } from './destination';

const etat = () => {
  const { piece, panneau, feuille, notifs } = useRefonteStore.getState();
  return { page: useLayoutStore.getState().page, piece, panneau, feuille: feuille?.type ?? null, notifs };
};
const rien = { page: 'home', piece: null, panneau: null, feuille: null, notifs: null };

describe('« Voir » mène au bon endroit', () => {
  beforeEach(() => {
    useRefonteStore.getState().fermer();
    useLayoutStore.getState().setPage('home');
  });

  it.each([
    ['CO₂', { type: 'climate', sujet: 'co2' }, { page: 'air' }],
    ['surconsommation', { type: 'energy', sujet: 'energy:Surconsommation' }, { page: 'energy' }],
    ['ruban du séjour', { type: 'system', sujet: 'panne-yeelight-sejour' }, { piece: 'sejour' }],
    ['prise du bureau', { type: 'system', sujet: 'panne-matter-prise-pc' }, { piece: 'chambre2' }],
    ['clim', { type: 'system', sujet: 'panne-midea' }, { piece: 'sejour', panneau: 'clim' }],
    ['chauffage', { type: 'heating', sujet: 'clim:soir' }, { piece: 'sejour', panneau: 'clim' }],
    ['panne générale', { type: 'system', sujet: 'panne-groupe' }, { notifs: 'liste' }],
    ['pont Hue', { type: 'system', sujet: 'panne-hue' }, { notifs: 'liste' }],
  ])('%s', (_nom, alerte, attendu) => {
    allerVoir(alerte, false);
    expect(etat()).toEqual({ ...rien, ...attendu });
  });

  it('téléphone : la clim s’ouvre dans sa feuille', () => {
    allerVoir({ type: 'heating' }, true);
    expect(etat()).toEqual({ ...rien, feuille: 'clim' });
  });
});
