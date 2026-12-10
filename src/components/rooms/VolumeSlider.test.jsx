import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import VolumeSlider from './VolumeSlider';

describe('VolumeSlider', () => {
  it('expose le volume et signale les changements', () => {
    const onChange = vi.fn();
    render(<VolumeSlider value={40} onChange={onChange} label="Volume de la TV" />);

    const slider = screen.getByRole('slider', { name: 'Volume de la TV' });
    expect(slider.value).toBe('40');

    fireEvent.change(slider, { target: { value: '65' } });
    expect(onChange).toHaveBeenCalledWith(65);
  });

  it('borne la valeur affichée entre 0 et 100', () => {
    render(<VolumeSlider value={140} label="Volume" />);
    expect(screen.getByRole('slider', { name: 'Volume' }).value).toBe('100');
  });

  it('désactive le curseur quand demandé', () => {
    render(<VolumeSlider value={30} label="Volume" disabled />);
    expect(screen.getByRole('slider', { name: 'Volume' }).disabled).toBe(true);
  });
});
