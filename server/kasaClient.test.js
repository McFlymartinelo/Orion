import { beforeEach, describe, expect, it, vi } from 'vitest';

const setPowerState = vi.hoisted(() => vi.fn());
vi.mock('tplink-smarthome-api', () => ({
  default: {
    Client: class {
      getDevice = async ({ host }) => ({ host, getPowerState: async () => true, setPowerState });
    },
  },
}));

const { KasaProtectedError, setPlugPower } = await import('./kasaClient.js');
const { default: useOrionStore } = await import('../src/store/useOrionStore.js');
const { scenes } = await import('../src/data/mockData.js');

describe('prise du serveur', () => {
  beforeEach(() => {
    setPowerState.mockReset();
    vi.stubEnv('KASA_DEVICES', 'tplink-serveur:192.0.2.1,tplink-verres:192.0.2.2');
  });

  it('refuse de se couper, sans gêner les autres prises', async () => {
    await expect(setPlugPower('tplink-serveur', false)).rejects.toBeInstanceOf(KasaProtectedError);
    expect(setPowerState).not.toHaveBeenCalled();
    await setPlugPower('tplink-verres', false);
    expect(setPowerState).toHaveBeenCalledWith(false);
  });

  it('peut être rallumée', async () => {
    await setPlugPower('tplink-serveur', true);
    expect(setPowerState).toHaveBeenCalledWith(true);
  });

  it('reste allumée dans le store et n’est dans aucune scène', () => {
    useOrionStore.getState().toggleDevice('tplink-serveur');
    expect(useOrionStore.getState().devices['tplink-serveur'].on).toBe(true);
    expect(scenes.some((s) => 'tplink-serveur' in (s.deviceStates ?? {}))).toBe(false);
  });
});
