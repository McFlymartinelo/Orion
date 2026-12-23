import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useClimateProgramStore from '../../store/useClimateProgramStore';
import useComfortStore from '../../store/useComfortStore';
import useScheduleStore from '../../store/useScheduleStore';
import { ajusterEtape, basculerJour, etapes, nomJours, paliers, prochaineEtape } from './etapes';

const program = {
  enabled: true,
  days: [1, 2, 3, 4, 5],
  events: [
    { id: 's-comfort-night', at: '00:00', on: false, device: 'clim-mobile', label: 'n' },
    { id: 's-comfort-morning', at: '07:00', on: true, targetTemp: 20, device: 'clim-mobile', label: 'm' },
    { id: 's-comfort-leave', at: '09:00', on: false, device: 'clim-mobile', label: 'l' },
    { id: 's-comfort-evening-low', at: '21:00', on: true, targetTemp: 20.5, device: 'clim-mobile', label: 's' },
  ],
};
const mercredi = (h) => new Date(2026, 11, 23, h);

describe('programme de chauffage', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('range minuit en fin de journée et décrit la suite', () => {
    expect(etapes(program).at(-1).id).toBe('s-comfort-night');
    expect(paliers(program, mercredi(8))).toEqual([
      { de: 7, a: 9, consigne: 20 },
      { de: 21, a: 24, consigne: 20.5 },
    ]);
    expect(prochaineEtape(program, mercredi(12))).toBe('Le programme passe à 20,5° à 21 h.');
    expect(prochaineEtape(program, mercredi(22))).toBe('Le programme coupe la clim à minuit.');
    // Samedi, ou programme coupé : rien à annoncer.
    expect(prochaineEtape(program, new Date(2026, 11, 26, 12))).toBe('');
    expect(paliers({ ...program, enabled: false }, mercredi(8))).toEqual([]);
  });

  it('regroupe les appuis en un seul envoi et garde le profil d’accord', async () => {
    const envois = [];
    vi.stubGlobal('fetch', async (_url, { body }) => {
      envois.push(JSON.parse(body));
      return { ok: true, json: async () => JSON.parse(body) };
    });
    useClimateProgramStore.setState({ program, status: 'ready' });
    ajusterEtape('s-comfort-morning', 0.5);
    ajusterEtape('s-comfort-morning', 0.5);
    basculerJour(6);
    expect(envois).toHaveLength(0);
    await vi.runAllTimersAsync();
    expect(envois).toHaveLength(1);
    expect(envois[0].events[1].targetTemp).toBe(21);
    expect(envois[0].days).toContain(6);
    expect(useComfortStore.getState().profile).toMatchObject({ morningTarget: 21 });
    const local = useScheduleStore.getState().schedules.find((s) => s.id === 's-comfort-morning');
    expect(local).toMatchObject({ targetTemp: 21, enabled: true });
  });

  it('revient au programme du serveur si l’envoi échoue', async () => {
    vi.stubGlobal('fetch', async (_url, { method }) =>
      method === 'GET'
        ? { ok: true, json: async () => program }
        : { ok: false, status: 500, json: async () => ({ error: 'disque plein' }) }
    );
    useClimateProgramStore.setState({ program, status: 'ready' });
    ajusterEtape('s-comfort-morning', -1);
    await vi.runAllTimersAsync();
    expect(useClimateProgramStore.getState()).toMatchObject({ program, error: 'disque plein' });
  });
});

describe('nomJours', () => {
  it('résume les jours en toutes lettres', () => {
    expect(nomJours()).toBe('tous les jours');
    expect(nomJours([5, 1, 2, 3, 4])).toBe('du lundi au vendredi');
    expect(nomJours([6, 0])).toBe('le week-end');
    expect(nomJours([3, 1])).toBe('lun, mer');
    expect(nomJours([])).toBe('aucun jour');
  });
});
