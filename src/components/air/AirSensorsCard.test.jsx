import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import AirSensorsCard from './AirSensorsCard';
import useOrionStore from '../../store/useOrionStore';

const initialOrion = useOrionStore.getState();

beforeEach(() => {
  useOrionStore.setState(initialOrion, true);
});

describe('AirSensorsCard', () => {
  it('ne rend rien sans capteur Zigbee', () => {
    const { container } = render(<AirSensorsCard />);
    expect(container.textContent).toBe('');
  });

  it('affiche les capteurs par pièce avec température, humidité et pile', () => {
    useOrionStore.setState({
      zigbee: {
        ...initialOrion.zigbee,
        sensors: {
          chambre2: {
            room: 'chambre2',
            name: 'Temp Bureau',
            temperature: 22,
            humidity: 45.6,
            battery: 100,
            trend: 'stable',
            available: true,
            error: null,
            lastSeen: new Date().toISOString(),
          },
          chambre1: {
            room: 'chambre1',
            name: 'Temp Chambre',
            temperature: 21.2,
            humidity: 52.3,
            battery: 88,
            trend: 'up',
            available: true,
            error: null,
            lastSeen: new Date(Date.now() - 5 * 60_000).toISOString(),
          },
        },
      },
    });

    render(<AirSensorsCard />);

    expect(screen.getByText('Thermomètres Zigbee')).toBeTruthy();
    expect(screen.getByText('2/2 en ligne')).toBeTruthy();
    expect(screen.getByText('Chambre 1')).toBeTruthy();
    expect(screen.getByText('Chambre 2')).toBeTruthy();
    expect(screen.getByText(/21,2/)).toBeTruthy();
    expect(screen.getByText(/22,0/)).toBeTruthy();
    // Les pièces suivent l'ordre du plan / de la navigation (Chambre 2 avant Chambre 1).
    const names = screen.getAllByText(/^Chambre [12]$/).map((node) => node.textContent);
    expect(names).toEqual(['Chambre 2', 'Chambre 1']);
  });

  it('signale un capteur hors ligne tout en gardant la dernière mesure', () => {
    useOrionStore.setState({
      zigbee: {
        ...initialOrion.zigbee,
        sensors: {
          chambre1: {
            room: 'chambre1',
            name: 'Temp Chambre',
            temperature: 21.2,
            humidity: 52.3,
            battery: 88,
            available: false,
            error: 'capteur hors ligne',
            lastSeen: new Date(Date.now() - 10 * 60_000).toISOString(),
          },
        },
      },
    });

    render(<AirSensorsCard />);

    expect(screen.getByText('0/1 en ligne')).toBeTruthy();
    expect(screen.getByText('hors ligne')).toBeTruthy();
    expect(screen.getByText(/Dernier relevé il y a 10/)).toBeTruthy();
    expect(screen.getByText(/21,2/)).toBeTruthy();
  });
});
