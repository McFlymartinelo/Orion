import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { initialDevices } from '../data/mockData';
import WineCellarWidget from './WineCellarWidget';
import { fetchVinoraSummary, VinoraUnavailableError } from '../services/vinoraApi';

vi.mock('../services/vinoraApi', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, fetchVinoraSummary: vi.fn() };
});

const DEVICE = initialDevices['cave-a-vin'];

describe('WineCellarWidget', () => {
  beforeEach(() => {
    vi.mocked(fetchVinoraSummary).mockReset();
  });

  it('affiche le nombre de bouteilles et de références renvoyé par Vinora', async () => {
    vi.mocked(fetchVinoraSummary).mockResolvedValue({
      bottlesCount: 9,
      referenceCount: 2,
      updatedAt: '2026-12-15T10:00:00.000Z',
      stale: false,
    });

    render(<WineCellarWidget device={DEVICE} />);

    expect(await screen.findByText('9')).toBeTruthy();
    expect(screen.getByText('2 références')).toBeTruthy();
    expect(screen.getByText('Bouteilles en cave')).toBeTruthy();
  });

  it('reste lisible quand Vinora est indisponible', async () => {
    vi.mocked(fetchVinoraSummary).mockRejectedValue(
      new VinoraUnavailableError('Vinora : délai dépassé')
    );

    render(<WineCellarWidget device={DEVICE} />);

    expect(await screen.findByText('Vinora indisponible')).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();
  });
});
