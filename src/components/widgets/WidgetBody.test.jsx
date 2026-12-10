import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import WidgetBody from './WidgetBody';
import useOrionStore from '../../store/useOrionStore';
import useActivityStore from '../../store/useActivityStore';
import useScheduleStore, { DEFAULT_SCHEDULES } from '../../store/useScheduleStore';
import useEnergyStore from '../../store/useEnergyStore';

const initialOrion = useOrionStore.getState();

const energy = {
  periodId: 'day',
  setPeriodId: () => {},
  points: [],
  from: 0,
  to: 0,
  segments: [],
  gaps: [],
  coverage: 0,
  firstSample: null,
  kasaConnected: false,
  plugs: [],
  allPlugs: [],
  rooms: [],
  maxPlug: 1,
  selectDevice: () => {},
  toggleDevice: () => {},
  byRoom: [],
  counterKwh: null,
  estimate: {
    measuredW: 0,
    lightsW: 0,
    alexaW: 0,
    baseW: 0,
    totalW: 0,
    lightsOn: 0,
    alexaCount: 0,
  },
};

beforeEach(() => {
  useOrionStore.setState(initialOrion, true);
  useActivityStore.setState({ entries: [] });
  useScheduleStore.setState({ schedules: DEFAULT_SCHEDULES, lastRun: {} });
  useEnergyStore.setState({ samples: [] });
});

const CASES = [
  { type: 'summary', expected: 'Lumières' },
  { type: 'air', expected: /Intérieur/ },
  { type: 'climate', expected: 'consigne' },
  { type: 'scenes', expected: 'Salon + SAM' },
  { type: 'lights', expected: 'Lumière Salon 1' },
  { type: 'plugs', expected: 'Prise Cave à vin' },
  { type: 'alexa', expected: 'Alexa Salon' },
  { type: 'connections', expected: 'Netatmo' },
  { type: 'history', expected: 'Historique en cours de collecte' },
  { type: 'activity', expected: 'Aucune action récente.' },
  { type: 'schedule', expected: 'Réveil' },
  {
    type: 'weather',
    expected: /^(Chargement…|Prévisions indisponibles|Station Netatmo)$/,
  },
  { type: 'airquality', expected: 'Inconnu' },
  { type: 'roomtemp', room: 'sejour', expected: 'Confortable' },
  { type: 'shortcut', expected: 'Éteindre' },
  { type: 'energy-power', expected: /aucun relevé/ },
  { type: 'energy-plugs', expected: 'Aucune prise avec compteur.' },
  { type: 'energy-history', expected: 'Aucune prise avec compteur.' },
  { type: 'energy-rooms', expected: 'Aucun équipement connu.' },
  { type: 'energy-advice', expected: /Maintien à|(Préchauffage|Maintien) (matin|soir)|Températures douces|Mesures en attente|Programme en pause|(Chauffage|Clim) coupée? cette nuit|Absence ·|Rendement estimé|Départ avant 7 h|matin sera juste|soir sera juste|Programme plus économe/ },
];

describe('WidgetBody', () => {
  it.each(CASES)('rend le widget « $type »', async ({ type, room = 'all', expected }) => {
    render(
      <WidgetBody
        widget={{ id: 'w-test', type, room }}
        w={320}
        bh={140}
        energy={energy}
      />
    );

    expect(await screen.findByText(expected)).toBeTruthy();
  });

  it('ne rend rien pour un type inconnu', () => {
    const { container } = render(<WidgetBody widget={{ id: 'w-x', type: 'inconnu' }} w={320} bh={140} />);
    expect(container.textContent).toBe('');
  });
});
