import { beforeEach, describe, expect, it } from 'vitest';
import useScheduleStore, { DEFAULT_SCHEDULES } from './useScheduleStore';

beforeEach(() => {
  useScheduleStore.setState({ schedules: DEFAULT_SCHEDULES, lastRun: {} });
});

describe('addSchedule', () => {
  it('ajoute une programmation de préchauffage complète', () => {
    const id = useScheduleStore.getState().addSchedule({
      at: '05:40',
      label: 'Préchauffage clim',
      device: 'clim-mobile',
      on: true,
      mode: 'heat',
      targetTemp: 20,
      days: [1, 2, 3, 4, 5],
      enabled: true,
    });

    const schedule = useScheduleStore.getState().schedules.find((item) => item.id === id);
    expect(schedule).toMatchObject({
      at: '05:40',
      label: 'Préchauffage clim',
      device: 'clim-mobile',
      on: true,
      mode: 'heat',
      targetTemp: 20,
      days: [1, 2, 3, 4, 5],
      enabled: true,
    });
  });

  it('refuse une heure invalide', () => {
    const id = useScheduleStore.getState().addSchedule({ at: '25:00', label: 'Test' });
    expect(id).toBeNull();
    expect(useScheduleStore.getState().schedules).toHaveLength(DEFAULT_SCHEDULES.length);
  });

  it('borne la consigne et ignore un mode inconnu', () => {
    const id = useScheduleStore.getState().addSchedule({
      at: '06:00',
      label: 'Test',
      mode: 'inconnu',
      targetTemp: 99,
    });
    const schedule = useScheduleStore.getState().schedules.find((item) => item.id === id);
    expect(schedule.mode).toBeUndefined();
    expect(schedule.targetTemp).toBe(30);
  });

  it('refuse une scène supprimée', () => {
    const id = useScheduleStore.getState().addSchedule({
      at: '08:00',
      label: 'Ancien réveil',
      scene: 'reveil',
    });
    expect(id).toBeNull();
  });
});

describe('upsertSchedule', () => {
  it('met à jour une programmation existante', () => {
    const id = useScheduleStore.getState().upsertSchedule({
      id: 's-comfort-morning',
      at: '06:00',
      label: 'Préchauffage matin',
      device: 'clim-mobile',
      on: true,
      mode: 'heat',
      targetTemp: 20,
      enabled: true,
    });

    const schedule = useScheduleStore.getState().schedules.find((item) => item.id === id);
    expect(id).toBe('s-comfort-morning');
    expect(schedule).toMatchObject({
      at: '06:00',
      enabled: true,
      targetTemp: 20,
      mode: 'heat',
    });
    expect(useScheduleStore.getState().schedules.filter((item) => item.id === id)).toHaveLength(1);
  });
});
