import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getVinoraSummary,
  isVinoraConfigured,
  resetVinoraCache,
  resolveVinoraBaseUrl,
  VinoraUnavailableError,
} from './vinoraClient.js';

const ENV_KEYS = ['VINORA_API_URL', 'VINORA_API_TOKEN'];

describe('vinoraClient', () => {
  const originalEnv = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) originalEnv[key] = process.env[key];
    process.env.VINORA_API_URL = 'http://vinora.test';
    process.env.VINORA_API_TOKEN = 'jeton-test';
    resetVinoraCache();
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (originalEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnv[key];
    }
    resetVinoraCache();
  });

  it('signale une intégration non configurée', async () => {
    delete process.env.VINORA_API_URL;
    expect(isVinoraConfigured()).toBe(false);
    await expect(getVinoraSummary()).rejects.toBeInstanceOf(VinoraUnavailableError);
  });

  it('interroge le pont Vinora avec le jeton partagé puis met en cache', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ bottlesCount: 9, referenceCount: 2, updatedAt: '2026-12-15T10:00:00.000Z' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const summary = await getVinoraSummary();
    expect(summary).toMatchObject({ bottlesCount: 9, referenceCount: 2, stale: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://vinora.test/api/integrations/orion/summary');
    expect(init.headers.Authorization).toBe('Bearer jeton-test');

    await getVinoraSummary();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await getVinoraSummary({ force: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('conserve la dernière valeur connue si Vinora devient injoignable', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ bottlesCount: 9, referenceCount: 2 }),
      })
      .mockRejectedValueOnce(new Error('ECONNREFUSED'));
    vi.stubGlobal('fetch', fetchMock);

    await getVinoraSummary();
    const stale = await getVinoraSummary({ force: true });
    expect(stale).toMatchObject({ bottlesCount: 9, referenceCount: 2, stale: true });
  });

  it('remonte l’erreur du pont Vinora sans cache disponible', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 401,
        json: async () => ({ error: 'Jeton d’intégration invalide.' }),
      }))
    );
    await expect(getVinoraSummary()).rejects.toThrow('Jeton d’intégration invalide.');
  });

  it('donne un message explicite si le jeton est refusé sans corps JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) }))
    );
    await expect(getVinoraSummary()).rejects.toThrow(/Jeton Vinora refusé.*ORION_BRIDGE_TOKEN/);
  });

  it('indique l’URL injoignable en cas d’échec réseau', async () => {
    const err = new Error('fetch failed');
    err.cause = { code: 'ECONNREFUSED' };
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(err));
    await expect(getVinoraSummary()).rejects.toThrow(
      'Vinora injoignable (http://vinora.test) : ECONNREFUSED'
    );
  });
});

describe('resolveVinoraBaseUrl', () => {
  it('réécrit localhost vers host.docker.internal dans Docker', () => {
    expect(resolveVinoraBaseUrl('http://localhost:3000', { inDocker: true })).toBe(
      'http://host.docker.internal:3000'
    );
    expect(resolveVinoraBaseUrl('http://127.0.0.1:3000/', { inDocker: true })).toBe(
      'http://host.docker.internal:3000'
    );
  });

  it('laisse les URLs distantes et le mode hors Docker inchangés', () => {
    expect(resolveVinoraBaseUrl('https://vinora.martylab.fr', { inDocker: true })).toBe(
      'https://vinora.martylab.fr'
    );
    expect(resolveVinoraBaseUrl('http://localhost:3000', { inDocker: false })).toBe(
      'http://localhost:3000'
    );
    expect(resolveVinoraBaseUrl('   ')).toBeNull();
  });
});
