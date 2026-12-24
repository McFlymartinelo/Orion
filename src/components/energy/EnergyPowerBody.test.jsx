import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import EnergyPowerBody from './EnergyPowerBody';
import { initialDevices } from '../../data/mockData';

const now = Date.now();
const from = now - 60 * 60 * 1000;
const allPlugs = [
  initialDevices['tplink-clim'],
  initialDevices['tplink-verres'],
  initialDevices['matter-prise-pc'],
];

function makeEnergy(overrides = {}) {
  const samples = [
    [now - 30 * 60 * 1000, 228, { 'matter-prise-pc': 219, 'tplink-clim': 9 }],
    [now - 29 * 60 * 1000, 200, { 'matter-prise-pc': 190, 'tplink-clim': 10 }],
  ];
  const points = samples.map(([t, watts]) => [t, watts]);
  return {
    periodId: '1h',
    setPeriodId: vi.fn(),
    points,
    from,
    to: now,
    segments: [points],
    gaps: [],
    coverage: 1,
    kasaConnected: true,
    samples,
    allPlugs,
    ...overrides,
  };
}

describe('EnergyPowerBody', () => {
  it('affiche la courbe globale puis celle d’une prise choisie', () => {
    render(<EnergyPowerBody energy={makeEnergy()} w={400} />);

    expect(screen.getByRole('img', { name: 'Courbe de puissance · Global' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Prise à afficher' }));
    expect(screen.getByRole('listbox', { name: 'Prise à afficher' })).toBeTruthy();
    fireEvent.click(screen.getByRole('option', { name: 'Prise PC' }));

    expect(screen.getByRole('img', { name: 'Courbe de puissance · Prise PC' })).toBeTruthy();
    expect(screen.queryByRole('img', { name: 'Courbe de puissance · Global' })).toBeNull();
  });

  it('explique qu’une prise n’a pas encore d’historique sur les anciens relevés', () => {
    const energy = makeEnergy();
    const legacySamples = energy.points;
    render(<EnergyPowerBody energy={{ ...energy, samples: legacySamples }} w={400} />);

    fireEvent.click(screen.getByRole('button', { name: 'Prise à afficher' }));
    fireEvent.click(screen.getByRole('option', { name: 'Prise PC' }));

    expect(
      screen.getByText(/Aucune mesure pour Prise PC sur la période/)
    ).toBeTruthy();
  });
});
