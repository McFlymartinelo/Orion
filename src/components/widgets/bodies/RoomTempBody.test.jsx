import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import RoomTempBody from './RoomTempBody';
import useOrionStore from '../../../store/useOrionStore';

const initialOrion = useOrionStore.getState();

beforeEach(() => {
  useOrionStore.setState(initialOrion, true);
});

describe('RoomTempBody', () => {
  it('affiche un capteur Zigbee dans une pièce autre que le séjour', () => {
    useOrionStore.setState({
      zigbee: {
        ...initialOrion.zigbee,
        sensors: {
          chambre1: {
            room: 'chambre1',
            temperature: 19.4,
            humidity: 53.2,
            battery: 88,
            trend: 'up',
            available: true,
            error: null,
          },
        },
      },
    });

    render(<RoomTempBody widget={{ type: 'roomtemp', room: 'chambre1' }} bh={80} />);

    expect(screen.getByText('19,4°')).toBeTruthy();
    expect(screen.getByText('Confortable')).toBeTruthy();
    expect(screen.getByText(/53\s?%|53\u00A0%/)).toBeTruthy();
    expect(screen.getByText(/pile 88 %/)).toBeTruthy();
    expect(screen.getByText('↗')).toBeTruthy();
  });

  it('signale une pièce sans capteur', () => {
    render(<RoomTempBody widget={{ type: 'roomtemp', room: 'cuisine' }} bh={80} />);

    expect(screen.getByText('Aucun capteur de température dans cette pièce.')).toBeTruthy();
  });

  it('retombe sur Netatmo au séjour sans capteur Zigbee', () => {
    render(<RoomTempBody widget={{ type: 'roomtemp', room: 'sejour' }} bh={80} />);

    expect(screen.getByText('21,4°')).toBeTruthy();
    expect(screen.getByText(/Séjour/)).toBeTruthy();
  });
});
