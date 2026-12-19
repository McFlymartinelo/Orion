import { describe, expect, it } from 'vitest';
import {
  levelToPercent,
  normalizeMatterNode,
  parseAttributePath,
  parseMatterDevices,
  percentToLevel,
} from './matterClient.js';

describe('parseMatterDevices', () => {
  it('lit le mapping id:nodeId séparé par des virgules', () => {
    const map = parseMatterDevices('matter-prise:12, matter-salon:14');

    expect(map.get('matter-prise')).toBe(12);
    expect(map.get('matter-salon')).toBe(14);
    expect(map.size).toBe(2);
  });

  it('ignore les entrées invalides', () => {
    const map = parseMatterDevices('sans-deux-points,a:abc,b:0,c:3');

    expect([...map.entries()]).toEqual([['c', 3]]);
  });

  it('renvoie une Map vide sans configuration', () => {
    expect(parseMatterDevices('').size).toBe(0);
    expect(parseMatterDevices(undefined).size).toBe(0);
  });
});

describe('parseAttributePath', () => {
  it('décompose endpoint/cluster/attribut', () => {
    expect(parseAttributePath('1/6/0')).toEqual({ endpoint: 1, cluster: 6, attribute: 0 });
  });

  it('refuse un chemin incomplet', () => {
    expect(parseAttributePath('1/6')).toBeNull();
  });
});

describe('conversions de niveau', () => {
  it('convertit les niveaux Matter en pourcentage', () => {
    expect(levelToPercent(0)).toBe(0);
    expect(levelToPercent(254)).toBe(100);
    expect(levelToPercent(127)).toBe(50);
    expect(levelToPercent(null)).toBeNull();
  });

  it('convertit les pourcentages en niveau Matter', () => {
    expect(percentToLevel(0)).toBe(0);
    expect(percentToLevel(100)).toBe(254);
    expect(percentToLevel(150)).toBe(254);
    expect(percentToLevel(undefined)).toBeNull();
  });
});

describe('normalizeMatterNode', () => {
  it('lit une prise avec mesure d’énergie', () => {
    const node = {
      node_id: 12,
      available: true,
      attributes: {
        '0/40/3': 'WS01TPE-E',
        '0/40/5': 'Prise Salon',
        '1/6/0': true,
        '1/144/8': 42_500, // mW
        '1/144/4': 231_500, // mV
        '1/144/9': 184, // mA
        '1/145/1': { energy: 1_234_567 }, // mWh
      },
    };

    const status = normalizeMatterNode(node, { id: 'matter-prise' });

    expect(status).toMatchObject({
      id: 'matter-prise',
      nodeId: 12,
      name: 'Prise Salon',
      available: true,
      on: true,
      channels: [{ endpoint: 1, on: true, brightness: null }],
      watts: 42.5,
      voltage: 231.5,
      current: 0.184,
      hasMeter: true,
    });
    expect(status.energyKwh).toBeCloseTo(1.234567, 6);
  });

  it('lit un compteur indexé par numéro de champ, sur un autre endpoint', () => {
    const node = { node_id: 2, attributes: { '1/6/0': true, '2/145/1': { 0: 2_500_000 } } };
    expect(normalizeMatterNode(node).energyKwh).toBeCloseTo(2.5, 6);
  });

  it('gère un interrupteur deux canaux', () => {
    const node = {
      node_id: 14,
      attributes: {
        '0/40/3': 'MINI-2GS-E',
        '1/6/0': true,
        '1/8/0': 254,
        '2/6/0': false,
      },
    };

    const status = normalizeMatterNode(node);

    expect(status.id).toBe('matter-14');
    expect(status.name).toBe('MINI-2GS-E');
    expect(status.on).toBe(true);
    expect(status.brightness).toBe(100);
    expect(status.channels).toEqual([
      { endpoint: 1, on: true, brightness: 100 },
      { endpoint: 2, on: false, brightness: null },
    ]);
    expect(status.hasMeter).toBe(false);
    expect(status.watts).toBeNull();
  });

  it('retombe sur le nom produit puis sur l’identifiant', () => {
    const node = { node_id: 20, attributes: { '0/40/3': 'Orb-MW1' } };

    expect(normalizeMatterNode(node).name).toBe('Orb-MW1');
    expect(normalizeMatterNode({ node_id: 21, attributes: {} }).name).toBe('Matter 21');
  });

  it('refuse un nœud sans identifiant', () => {
    expect(normalizeMatterNode({})).toBeNull();
    expect(normalizeMatterNode(null)).toBeNull();
  });
});
