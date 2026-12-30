import { describe, expect, it } from 'vitest';
import * as serveur from '../../server/climateScheduleCore.js';
import * as client from './consigne';

describe.each([['client', client], ['serveur', serveur]])('consigne entière, %s', (_nom, m) => {
  it('arrondit au degré, les demies vers le bas', () => {
    expect([20, 20.4, 20.5, 20.6, '21.5'].map(m.arrondirConsigne)).toEqual([20, 20, 20, 21, 21]);
  });

  it('accorde le libellé', () => {
    expect(m.libelleEntier('Confort soir · 20,5°')).toBe('Confort soir · 20°');
    expect(m.libelleEntier('Confort soir · 20°')).toBe('Confort soir · 20°');
  });
});
