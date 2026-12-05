import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import RoomClimateCard from './RoomClimateCard';
import useOrionStore from '../../store/useOrionStore';

const initialOrion = useOrionStore.getState();

const BASE_DEVICE = {
  id: 'clim-mobile',
  name: 'Clim Midea PortaSplit',
  type: 'clim-mobile',
  room: 'sejour',
  on: true,
  mode: 'cool',
  targetTemp: 21,
  currentTemp: 22.4,
  mideaId: true,
  pending: false,
  offline: false,
};

function installState(device) {
  useOrionStore.setState({
    ...initialOrion,
    devices: { ...initialOrion.devices, 'clim-mobile': { ...BASE_DEVICE, ...device } },
    netatmo: { ...initialOrion.netatmo, indoorTemp: 21.5 },
    toggleDevice: vi.fn(),
    setClimateMode: vi.fn(),
    adjustTargetTemp: vi.fn(),
    syncMideaStatus: vi.fn(),
    syncTuyaStatus: vi.fn(),
  });
}

beforeEach(() => {
  useOrionStore.setState(initialOrion, true);
  installState({});
});

describe('RoomClimateCard', () => {
  it('affiche les trois modes avec une clim Midea', () => {
    render(<RoomClimateCard device={{ ...BASE_DEVICE }} />);

    expect(screen.getByRole('button', { name: 'Froid' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chaud' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mode ventilation' })).toBeTruthy();
  });

  it('n’affiche pas le mode Chaud sans mideaId (clim Tuya)', () => {
    render(<RoomClimateCard device={{ ...BASE_DEVICE, mideaId: false }} />);

    expect(screen.getByRole('button', { name: 'Froid' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mode ventilation' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Chaud' })).toBeNull();
  });

  it('allume la clim puis applique Chaud quand elle est éteinte', () => {
    const device = { ...BASE_DEVICE, on: false };
    installState(device);
    render(<RoomClimateCard device={device} />);

    fireEvent.click(screen.getByRole('button', { name: 'Chaud' }));

    expect(useOrionStore.getState().toggleDevice).toHaveBeenCalledWith('clim-mobile');
    expect(useOrionStore.getState().setClimateMode).toHaveBeenCalledWith('clim-mobile', 'heat');
  });

  it('désactive le réglage de consigne en mode Ventilation', () => {
    render(<RoomClimateCard device={{ ...BASE_DEVICE, mode: 'fan' }} />);

    expect(screen.getByRole('button', { name: 'Baisser la consigne' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Augmenter la consigne' }).disabled).toBe(true);
  });

  it('désactive le réglage de consigne quand la clim est éteinte', () => {
    render(<RoomClimateCard device={{ ...BASE_DEVICE, on: false }} />);

    expect(screen.getByText(/Activez l'interrupteur pour régler/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Baisser la consigne' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Augmenter la consigne' }).disabled).toBe(true);
  });

  it('propose Réessayer quand la clim est injoignable', () => {
    const device = { ...BASE_DEVICE, offline: true };
    installState(device);
    render(<RoomClimateCard device={device} />);

    expect(screen.getByText('Injoignable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(useOrionStore.getState().syncMideaStatus).toHaveBeenCalled();
  });
});
