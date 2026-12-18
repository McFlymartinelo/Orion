import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchZigbeeSensorStatuses, fetchZigbeeStatuses } from '../services/zigbeeApi';
import useOrionStore from './useOrionStore';

vi.mock('../services/zigbeeApi', () => ({
  fetchZigbeeStatuses: vi.fn(),
  fetchZigbeeSensorStatuses: vi.fn(),
}));

const initialState = useOrionStore.getState();

const sensorStatus = {
  room: 'sejour',
  name: 'capteur_sejour',
  temperature: 21.2,
  humidity: 48,
  battery: 90,
  linkQuality: 120,
  available: true,
  lastSeen: '2026-12-18T10:00:00.000Z',
};

beforeEach(() => {
  useOrionStore.setState(initialState, true);
  vi.clearAllMocks();
});

describe('syncZigbeeStatus — thermomètres', () => {
  it('mappe les capteurs par pièce et calcule la tendance', async () => {
    fetchZigbeeSensorStatuses.mockResolvedValue([sensorStatus]);

    await useOrionStore.getState().syncZigbeeStatus();

    let state = useOrionStore.getState();
    expect(state.zigbee.connected).toBe(true);
    expect(state.zigbee.error).toBeNull();
    expect(state.zigbee.sensors.sejour).toMatchObject({
      room: 'sejour',
      name: 'capteur_sejour',
      temperature: 21.2,
      humidity: 48,
      battery: 90,
      available: true,
      trend: null,
      error: null,
    });
    expect(fetchZigbeeStatuses).not.toHaveBeenCalled();

    fetchZigbeeSensorStatuses.mockResolvedValue([{ ...sensorStatus, temperature: 21.6 }]);
    await useOrionStore.getState().syncZigbeeStatus();
    state = useOrionStore.getState();
    expect(state.zigbee.sensors.sejour).toMatchObject({ temperature: 21.6, trend: 'up' });
  });

  it('conserve la dernière mesure quand le capteur passe hors ligne', async () => {
    fetchZigbeeSensorStatuses.mockResolvedValue([sensorStatus]);
    await useOrionStore.getState().syncZigbeeStatus();

    fetchZigbeeSensorStatuses.mockResolvedValue([
      { room: 'sejour', name: 'capteur_sejour', error: 'capteur hors ligne' },
    ]);
    await useOrionStore.getState().syncZigbeeStatus();

    const state = useOrionStore.getState();
    expect(state.zigbee.connected).toBe(false);
    expect(state.zigbee.error).toBe('capteur hors ligne');
    expect(state.zigbee.sensors.sejour).toMatchObject({
      temperature: 21.2,
      humidity: 48,
      available: false,
      error: 'capteur hors ligne',
    });
  });

  it('ne signale rien quand aucun capteur n’est configuré', async () => {
    fetchZigbeeSensorStatuses.mockResolvedValue([]);
    await useOrionStore.getState().syncZigbeeStatus();

    const state = useOrionStore.getState();
    expect(state.zigbee.connected).toBe(false);
    expect(state.zigbee.error).toBeNull();
    expect(state.zigbee.sensors).toEqual({});
  });

  it('marque les capteurs connus hors ligne si l’API échoue', async () => {
    fetchZigbeeSensorStatuses.mockResolvedValue([sensorStatus]);
    await useOrionStore.getState().syncZigbeeStatus();

    fetchZigbeeSensorStatuses.mockRejectedValue(new Error('broker MQTT injoignable'));
    await useOrionStore.getState().syncZigbeeStatus();

    const state = useOrionStore.getState();
    expect(state.zigbee.sensorsError).toBe('broker MQTT injoignable');
    expect(state.zigbee.sensors.sejour).toMatchObject({
      temperature: 21.2,
      available: false,
    });
  });
});
