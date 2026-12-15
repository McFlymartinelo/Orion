import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  setLightState: vi.fn(),
  setStripState: vi.fn(),
  setPlugPower: vi.fn(),
  setMatterState: vi.fn(),
  setZigbeeState: vi.fn(),
  sendMideaControl: vi.fn(),
  sendClimateCommands: vi.fn(),
  setAlexaDeviceState: vi.fn(),
  setTvPower: vi.fn(),
  setTvAmbilight: vi.fn(),
}));

vi.mock('./hueClient.js', () => ({ setLightState: mocks.setLightState }));
vi.mock('./yeelightClient.js', () => ({ setStripState: mocks.setStripState }));
vi.mock('./kasaClient.js', () => ({ setPlugPower: mocks.setPlugPower }));
vi.mock('./matterClient.js', () => ({ setMatterState: mocks.setMatterState }));
vi.mock('./zigbeeClient.js', () => ({ setZigbeeState: mocks.setZigbeeState }));
vi.mock('./mideaClient.js', () => ({ sendControl: mocks.sendMideaControl }));
vi.mock('./tuyaClient.js', () => ({ sendClimateCommands: mocks.sendClimateCommands }));
vi.mock('./alexaClient.js', () => ({ setDeviceState: mocks.setAlexaDeviceState }));
vi.mock('./philipsTvClient.js', () => ({
  setPower: mocks.setTvPower,
  setAmbilight: mocks.setTvAmbilight,
}));

const { applyDevicePatch, applySceneOnServer, applyDeviceScheduleOnServer } = await import(
  './deviceActions.js'
);

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset().mockResolvedValue({});
});

describe('applyDevicePatch', () => {
  it('convertit une lampe Hue en état bridge', async () => {
    const result = await applyDevicePatch('hue-salon-1', {
      on: true,
      brightness: 50,
      color: '#ff0000',
    });
    expect(result.failed).toEqual([]);
    expect(mocks.setLightState).toHaveBeenCalledWith(
      '10',
      expect.objectContaining({ on: true, sat: 254 })
    );
  });

  it('envoie une commande clim Midea avec les bons champs', async () => {
    await applyDevicePatch('clim-mobile', { on: true, mode: 'heat', targetTemp: 20, color: '#fff' });
    expect(mocks.sendMideaControl).toHaveBeenCalledWith({
      on: true,
      mode: 'heat',
      targetTemp: 20,
    });
    expect(mocks.sendClimateCommands).not.toHaveBeenCalled();
  });

  it('pilote une prise Kasa et un ruban Yeelight', async () => {
    await applyDevicePatch('tplink-verres', { on: false });
    await applyDevicePatch('yeelight-tv', { on: true, brightness: 40, color: '#123456' });
    expect(mocks.setPlugPower).toHaveBeenCalledWith('tplink-verres', false);
    expect(mocks.setStripState).toHaveBeenCalledWith('yeelight-tv', {
      on: true,
      brightness: 40,
      color: '#123456',
    });
  });

  it('remonte les erreurs d’intégration sans tout interrompre', async () => {
    mocks.setPlugPower.mockRejectedValueOnce(new Error('prise hors ligne'));
    const result = await applyDevicePatch('tplink-verres', { on: true });
    expect(result.failed).toEqual([{ integration: 'kasa', error: 'prise hors ligne' }]);
  });

  it('refuse un équipement inconnu', async () => {
    await expect(applyDevicePatch('inconnu', { on: true })).rejects.toThrow(/inconnu/i);
  });
});

describe('applySceneOnServer', () => {
  it('applique la scène Départ (prises + clim + TV, pas le PC)', async () => {
    const result = await applySceneOnServer('depart');
    expect(result.failed).toEqual([]);
    expect(mocks.setPlugPower).toHaveBeenCalledWith('tplink-verres', false);
    expect(mocks.setPlugPower).toHaveBeenCalledWith('tplink-clim', false);
    expect(mocks.setPlugPower).not.toHaveBeenCalledWith('tplink-pc', expect.anything());
    expect(mocks.sendMideaControl).toHaveBeenCalledWith({ on: false });
    expect(mocks.setTvPower).toHaveBeenCalledWith(false);
  });

  it('applique Ambilight sur la scène Cinéma', async () => {
    await applySceneOnServer('cinema');
    expect(mocks.setTvPower).toHaveBeenCalledWith(true);
    expect(mocks.setTvAmbilight).toHaveBeenCalledWith({ power: 'On', mode: 'internal' });
  });

  it('refuse une scène inconnue', async () => {
    await expect(applySceneOnServer('nope')).rejects.toThrow(/inconnue/i);
  });
});

describe('applyDeviceScheduleOnServer', () => {
  it('transmet le patch clim d’une programmation', async () => {
    await applyDeviceScheduleOnServer({
      device: 'clim-mobile',
      on: true,
      mode: 'heat',
      targetTemp: 20.5,
    });
    expect(mocks.sendMideaControl).toHaveBeenCalledWith({
      on: true,
      mode: 'heat',
      targetTemp: 20.5,
    });
  });
});
