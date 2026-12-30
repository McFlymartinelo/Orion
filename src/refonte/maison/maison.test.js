import { beforeEach, describe, expect, it } from 'vitest';
import useOrionStore from '../../store/useOrionStore';
import { PLONGEE, deFace, nouvelleVue, projeter, situer, tour36 } from '../appart3d/camera';
import { degreSuivant, etatClim, mesureDe } from './clim';
import { applyHueLightsToDevices } from '../../store/slices/helpers';
import { enPlace } from './scenes';
import { scenesDe } from './listeScenesHue';
import { LAMPES, basculerPiece, blancsDe, choisirBlanc, etatLampe, lumieres, titreMaison } from './lampes';

const depart = useOrionStore.getState().devices;
const joindre = (patchs = {}) =>
  Object.fromEntries(
    Object.entries(depart).map(([id, d]) => [id, { ...d, pending: false, offline: false, ...patchs[id] }])
  );

describe('lampes de la maison', () => {
  beforeEach(() => useOrionStore.setState({ devices: joindre() }));

  it('chaque luminaire correspond à des appareils de sa pièce', () => {
    Object.values(LAMPES).forEach(({ ids, piece }) =>
      ids.forEach((id) => expect(depart[id]?.room, id).toBe(piece))
    );
  });

  it('ne donne pas pour allumée une lampe injoignable', () => {
    const devices = joindre({ 'hue-cuisine': { on: true, offline: true } });
    expect(etatLampe(devices, 'cuisine')).toMatchObject({ joignable: false, on: false });
    expect(lumieres(devices).lum.cuisine).toBe(0);
  });

  it('signale la lampe qui n’a pas d’identifiant', () => {
    const devices = joindre({ 'hue-wc': { on: true, hueId: null } });
    expect(etatLampe(devices, 'wc')).toMatchObject({ reliee: false, joignable: false, on: false });
  });

  it('teinte les lampes colorées et garde le blanc d’origine des autres', () => {
    const { teintes } = lumieres(
      joindre({
        'hue-cuisine': { on: true, color: '#ffd9a0' },
        'hue-bureau': { on: true, color: '#3050ff' },
        'yeelight-tv': { on: true, color: '#b07bff' },
      })
    );
    expect(teintes).toEqual({ bureau: '#3050ff', ruban: '#b07bff' });
  });

  it('allume une pièce sans commander les lampes injoignables, même réglées à zéro', () => {
    useOrionStore.setState({
      devices: joindre({
        'hue-bureau': { brightness: 0 },
        'hueplay-bureau-gauche': { offline: true },
      }),
    });
    basculerPiece('chambre2');
    const { devices } = useOrionStore.getState();
    expect(devices['hue-bureau']).toMatchObject({ on: true, brightness: 60 });
    expect(devices['hueplay-bureau-gauche'].on).toBe(false);
    expect(devices['hueplay-bureau-droite'].on).toBe(true);
  });

  it('écrit le titre en toutes lettres', () => {
    const on = { on: true };
    expect(titreMaison(joindre(), false)).toBe('Tout est éteint');
    expect(titreMaison(joindre(), true)).toBe('Personne à la maison');
    expect(titreMaison(joindre({ 'hue-cuisine': on, 'hue-entree': on }), false)).toBe(
      'Cuisine et entrée allumées'
    );
    expect(titreMaison(joindre({ 'hue-cuisine': on, 'hue-wc': { on: true, hueId: 24 } }), false)).toBe(
      'Cuisine et WC allumés'
    );
  });
});

describe('lampes et scènes Hue', () => {
  const pont = (type, state) => ({ type, state: { on: true, bri: 178, reachable: true, ...state } });

  it('tient pour injoignable une lampe coupée au mur, que le pont dit allumée', () => {
    const devices = applyHueLightsToDevices(joindre(), {
      17: pont('Dimmable light', { reachable: false }),
      23: pont('Extended color light', { colormode: 'ct', ct: 366 }),
    });
    expect(etatLampe(devices, 'chambre')).toMatchObject({ joignable: false, on: false });
    expect(etatLampe(devices, 'cuisine')).toMatchObject({ joignable: true, on: true });
    expect(titreMaison(devices, false)).toBe('Cuisine allumée');
  });

  it('ne propose les blancs qu’aux ampoules qui savent les faire', () => {
    const devices = applyHueLightsToDevices(joindre(), {
      6: pont('Extended color light', { colormode: 'ct', ct: 250 }),
      22: pont('Dimmable light'),
    });
    expect(blancsDe(devices, 'entree')).toEqual([]);
    expect(blancsDe(devices, 'bureau').filter((b) => b.actif).map((b) => b.nom)).toEqual(['Neutre']);
  });

  it('choisir un blanc allume la lampe', () => {
    useOrionStore.setState({ devices: joindre({ 'hue-bureau': { supportsKelvin: true } }) });
    choisirBlanc('bureau', 4000);
    expect(useOrionStore.getState().devices['hue-bureau']).toMatchObject({ on: true, kelvin: 4000 });
  });

  it('une lampe injoignable ne défait pas une ambiance', () => {
    const state = useOrionStore.getState();
    const devices = joindre({ 'hue-chambre-1': { on: true, offline: true } });
    expect(enPlace({ ...state, devices, activeScene: 'nuit' }, 'nuit')).toBe(true);
  });

  it('range les scènes de la pièce par groupe et oublie la scène dès qu’une lampe change', () => {
    const scenes = [
      { id: 'a', name: 'Miami', groupName: 'TV', lights: [10, 11, 20, 21] },
      { id: 'b', name: 'Phantom', groupName: 'Lustre', lights: [7, 8, 9, 10, 11] },
      { id: 'c', name: 'Détente', groupName: 'Lustre', lights: [7, 8, 9, 10, 11] },
      { id: 'd', name: 'Miami', groupName: 'Bureau', lights: [6, 16, 19] },
    ];
    const { groupes, favorites } = scenesDe(scenes, joindre(), 'sejour');
    expect(groupes.map((g) => g.nom)).toEqual(['Lustre', 'TV']);
    expect(favorites.map((s) => s.id)).toEqual(['c', 'b']);

    const { hue, setBrightness } = useOrionStore.getState();
    useOrionStore.setState({ devices: joindre(), hue: { ...hue, scenes, activeSceneId: 'd' } });
    setBrightness('hue-salon-1', 20);
    expect(useOrionStore.getState().hue.activeSceneId).toBe('d');
    setBrightness('hue-bureau', 20);
    expect(useOrionStore.getState().hue.activeSceneId).toBeNull();
  });
});

describe('clim et mesures', () => {
  it('n’affiche jamais les valeurs de démonstration', () => {
    const state = useOrionStore.getState();
    expect(mesureDe({ ...state, devices: depart }, 'sejour')).toBeNull();
    const connecte = { ...state, netatmo: { ...state.netatmo, connected: true, indoorTemp: 20.7 } };
    expect(mesureDe(connecte, 'sejour').temperature).toBe(20.7);
    expect(mesureDe(connecte, 'cuisine')).toBeNull();
  });

  it('règle la consigne au degré entier', () => {
    expect([degreSuivant(20, 1), degreSuivant(20, -1)]).toEqual([21, 19]);
    expect([degreSuivant(20.5, 1), degreSuivant(20.5, -1)]).toEqual([21, 20]);
  });

  it('décrit la clim, y compris en panne', () => {
    const clim = { on: true, mode: 'heat', targetTemp: 21.5 };
    expect(etatClim(clim, 20)).toMatchObject({ etat: 'Chauffe à 21,5°', sous: 'Encore 1,5° à monter' });
    expect(etatClim({ ...clim, offline: true }, 20)).toMatchObject({
      on: false,
      etat: 'Ne répond pas',
      sous: 'Consigne inconnue',
      reglable: false,
    });
  });
});

describe('caméra', () => {
  it('revient exactement de face après un tour', () => {
    expect(tour36(-4.5)).toBe(31.5);
    expect(deFace({ ...nouvelleVue(), s: 36 })).toBe(true);
    expect(deFace({ ...nouvelleVue(), s: 1 })).toBe(false);
    const [x, y] = projeter([1, -3, 0.5], 0, PLONGEE);
    const [x2, y2] = projeter([1, -3, 0.5], 36, PLONGEE);
    expect(x2).toBeCloseTo(x);
    expect(y2).toBeCloseTo(y);
    expect(situer({ id: 'wc', x: 56, y: 75, centre: [4.9, -8.3] }, nouvelleVue())).toEqual([56, 75]);
  });
});
