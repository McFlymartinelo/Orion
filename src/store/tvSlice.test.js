import { beforeEach, describe, expect, it, vi } from 'vitest';
import useOrionStore from './useOrionStore';
import useActivityStore from './useActivityStore';

const initialState = useOrionStore.getState();

function stubStatus(payload) {
  const fetchMock = vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => payload,
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  useOrionStore.setState(initialState, true);
  useActivityStore.setState({ entries: [] });
});

describe('syncTvStatus — anti-rebond', () => {
  it('n’envoie pas de seconde requête moins de 5 s après un échec', async () => {
    const fetchMock = stubStatus({
      available: false,
      paired: true,
      reachable: false,
      power: false,
      error: 'TV injoignable',
    });

    await useOrionStore.getState().syncTvStatus();
    await useOrionStore.getState().syncTvStatus();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Les boutons Réessayer / Rafraîchir forcent explicitement la synchro.
    await useOrionStore.getState().syncTvStatus({ force: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('ignore un appel pendant qu’une synchro est déjà en cours', async () => {
    let resolveRequest;
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        })
    );
    vi.stubGlobal('fetch', fetchMock);

    const first = useOrionStore.getState().syncTvStatus();
    const second = useOrionStore.getState().syncTvStatus();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveRequest({
      ok: true,
      status: 200,
      json: async () => ({ available: false, paired: true, power: false }),
    });
    await Promise.all([first, second]);
  });
});

describe('syncTvStatus — powerState', () => {
  it('passe à « on » quand la TV répond allumée', async () => {
    stubStatus({ available: true, paired: true, reachable: true, power: true });

    await useOrionStore.getState().syncTvStatus();

    const state = useOrionStore.getState();
    expect(state.tv.powerState).toBe('on');
    expect(state.devices.tv.on).toBe(true);
  });

  it('passe à « standby » quand la TV répond en veille', async () => {
    stubStatus({ available: true, paired: true, reachable: true, power: false });

    await useOrionStore.getState().syncTvStatus();

    const state = useOrionStore.getState();
    expect(state.tv.powerState).toBe('standby');
    expect(state.devices.tv.on).toBe(false);
  });

  it('passe à « off » quand la TV appairée est injoignable (réponse 200)', async () => {
    stubStatus({
      available: false,
      paired: true,
      reachable: false,
      power: false,
      error: 'TV injoignable',
    });

    await useOrionStore.getState().syncTvStatus();

    const state = useOrionStore.getState();
    expect(state.tv.powerState).toBe('off');
    expect(state.tv.paired).toBe(true);
    expect(state.devices.tv.on).toBe(false);
  });

  it('passe à « off » sur erreur réseau si la TV est appairée', async () => {
    useOrionStore.setState((state) => ({
      tv: { ...state.tv, paired: true, powerState: 'on' },
      devices: { ...state.devices, tv: { ...state.devices.tv, on: true } },
    }));
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('Réseau indisponible');
      })
    );

    await useOrionStore.getState().syncTvStatus({ force: true });

    const state = useOrionStore.getState();
    expect(state.tv.powerState).toBe('off');
    expect(state.devices.tv.on).toBe(false);
  });

  it('reste « unknown » si la TV n’a jamais été synchronisée', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('Réseau indisponible');
      })
    );

    await useOrionStore.getState().syncTvStatus({ force: true });

    expect(useOrionStore.getState().tv.powerState).toBe('unknown');
  });
});

describe('toggleTvPower', () => {
  it('met en veille si powerState vaut « on », sinon allume', () => {
    const setTvPower = vi.fn();
    useOrionStore.setState((state) => ({
      tv: { ...state.tv, powerState: 'on' },
      setTvPower,
    }));

    useOrionStore.getState().toggleTvPower();
    expect(setTvPower).toHaveBeenLastCalledWith(false);

    useOrionStore.setState((state) => ({ tv: { ...state.tv, powerState: 'off' } }));
    useOrionStore.getState().toggleTvPower();
    expect(setTvPower).toHaveBeenLastCalledWith(true);
  });
});

describe('sendTvText — confidentialité', () => {
  it('ne journalise jamais le contenu du texte envoyé', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) }))
    );

    useOrionStore.getState().sendTvText('mot-de-passe-secret');
    await Promise.resolve();

    const [entry] = useActivityStore.getState().entries;
    expect(entry.label).toBe('TV Philips · texte envoyé');
    expect(entry.label).not.toContain('mot-de-passe');
  });
});
