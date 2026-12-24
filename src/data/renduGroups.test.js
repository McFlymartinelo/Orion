import { describe, expect, it } from 'vitest';
import { RENDU_GROUPES, RENDU_GROUPES_ACTIFS } from './renduGroups';
import { initialDevices } from './mockData';

describe('RENDU_GROUPES', () => {
  it('active la prise PC dans le rendu, sans calque lumineux', () => {
    expect(RENDU_GROUPES.pc.appareils).toEqual(['matter-prise-pc']);
    expect(initialDevices['matter-prise-pc']).toBeDefined();
    expect(RENDU_GROUPES.pc.sansCalque).toBe(true);
    expect(RENDU_GROUPES_ACTIFS).toContain('pc');
  });

  it('ouvre la fiche de la prise PC au toucher pour ne pas couper le PC', () => {
    expect(RENDU_GROUPES.pc.ouvreFiche).toBe(true);
    expect(RENDU_GROUPES.pc_accessoires.ouvreFiche).toBe(true);
  });
});
