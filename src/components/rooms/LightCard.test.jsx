import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import LightCard from './LightCard';

const DEVICE = {
  id: 'hue-salon-1',
  name: 'Lumière Salon 1',
  type: 'hue',
  room: 'sejour',
  on: true,
  brightness: 65,
  color: '#ffb877',
  pending: false,
  offline: false,
};

describe('LightCard', () => {
  it('utilise le switch pour allumer/éteindre sans sélectionner la carte', () => {
    const onSelect = vi.fn();
    const onToggle = vi.fn();
    render(
      <LightCard device={DEVICE} selected={false} onSelect={onSelect} onToggle={onToggle} />
    );

    fireEvent.click(screen.getByRole('switch', { name: 'Éteindre Lumière Salon 1' }));

    expect(onToggle).toHaveBeenCalledWith('hue-salon-1');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('désactive le switch quand la lampe est hors ligne', () => {
    const onToggle = vi.fn();
    render(
      <LightCard
        device={{ ...DEVICE, offline: true }}
        selected={false}
        onSelect={() => {}}
        onToggle={onToggle}
      />
    );

    const sw = screen.getByRole('switch');
    expect(sw.disabled).toBe(true);
    fireEvent.click(sw);
    expect(onToggle).not.toHaveBeenCalled();
  });
});
