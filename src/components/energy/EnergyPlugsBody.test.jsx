import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import EnergyPlugsBody from './EnergyPlugsBody';
import EnergyRoomsBody from './EnergyRoomsBody';
import { initialDevices } from '../../data/mockData';

const PC = initialDevices['matter-prise-pc'];

describe('EnergyPlugsBody', () => {
  it('affiche la prise PC même en attente de synchronisation', () => {
    render(
      <EnergyPlugsBody
        energy={{
          plugs: [],
          allPlugs: [{ ...PC, pending: true, offline: false, watts: 0 }],
          rooms: [{ id: 'chambre2', name: 'Bureau' }],
          maxPlug: 1,
          selectDevice: vi.fn(),
          toggleDevice: vi.fn(),
        }}
      />
    );

    expect(screen.getAllByText('Prise PC').length).toBeGreaterThan(0);
    expect(screen.getByText('Synchro…')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Prise PC' }).disabled).toBe(true);
    expect(screen.queryByText(/hors ligne ou en synchro masquée/)).toBeNull();
  });

  it('affiche la puissance de la prise PC quand elle est en ligne', () => {
    render(
      <EnergyPlugsBody
        energy={{
          plugs: [{ ...PC, pending: false, offline: false, on: true, watts: 219 }],
          allPlugs: [{ ...PC, pending: false, offline: false, on: true, watts: 219 }],
          rooms: [{ id: 'chambre2', name: 'Bureau' }],
          maxPlug: 219,
          selectDevice: vi.fn(),
          toggleDevice: vi.fn(),
        }}
      />
    );

    expect(screen.getByText('219 W')).toBeTruthy();
    expect(screen.getByText(/Bureau · compteur/)).toBeTruthy();
  });
});

describe('EnergyRoomsBody', () => {
  it('détaille la prise PC dans Bureau, même hors ligne', () => {
    render(
      <EnergyRoomsBody
        energy={{
          rooms: [{ id: 'chambre2', name: 'Bureau' }],
          counterKwh: 0,
          byRoom: [
            {
              id: 'chambre2',
              measuredW: 0,
              estimatedW: 3,
              totalW: 3,
              plugs: [
                { ...PC, watts: 0, offline: true, pending: false },
              ],
              fixedLoads: [],
              powerGroups: [],
              lightsW: 0,
              alexaW: 3,
            },
          ],
          estimate: {
            measuredW: 0,
            lightsW: 0,
            alexaW: 3,
            fixedW: 0,
            groupEstimatedW: 0,
            baseW: 40,
            totalW: 43,
            lightsOn: 0,
            alexaCount: 1,
          },
        }}
      />
    );

    expect(screen.getByText('Bureau')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Afficher le détail de Bureau' }));
    expect(screen.getByText('Prise PC')).toBeTruthy();
    expect(screen.getByText('hors ligne')).toBeTruthy();
  });
});
