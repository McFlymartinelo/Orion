// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Même instance CommonJS que celle chargée par alexaClient.js.
const AlexaRemote = createRequire(import.meta.url)('alexa-remote2');

let dataDir;
let client;

async function loadClient({ cookie = true } = {}) {
  if (cookie) {
    fs.writeFileSync(
      path.join(dataDir, '.alexa-cookie.json'),
      JSON.stringify({
        loginCookie: 'a=b',
        localCookie: 'csrf=1',
        csrf: '1',
        refreshToken: 'jeton',
        tokenDate: 0, // périmé : force le renouvellement
        macDms: { adp_token: 'x' },
        dataVersion: 2,
      })
    );
  }
  vi.resetModules();
  client = await import('./alexaClient.js');
}

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orion-alexa-'));
  vi.stubEnv('ORION_DATA_DIR', dataDir);
  vi.stubEnv('ALEXA_DEVICES', 'alexa-salon:SERIE');
  vi.useFakeTimers();
  for (const method of ['log', 'warn', 'error']) {
    vi.spyOn(console, method).mockImplementation(() => {});
  }
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('session Alexa', () => {
  it('remonte la cause du refus sans ouvrir le login, puis se reconnecte seule', async () => {
    const refresh = vi
      .spyOn(AlexaRemote.prototype, 'refreshCookie')
      .mockImplementation((callback) => callback(new Error('EAI_AGAIN')));
    const login = vi
      .spyOn(AlexaRemote.prototype, 'generateCookie')
      .mockImplementation(() => {});
    await loadClient();

    await expect(client.ensureAlexa()).rejects.toThrow('EAI_AGAIN');
    expect(login).not.toHaveBeenCalled();
    expect(client.getAlexaStatus()).toMatchObject({ ready: false });
    expect(client.getAlexaStatus().nextRetryAt).not.toBeNull();
    // Entre deux tentatives : erreur immédiate, sans nouvel appel à Amazon.
    await expect(client.listEchoDevices()).rejects.toThrow('EAI_AGAIN');
    expect(refresh).toHaveBeenCalledTimes(1);

    vi.spyOn(AlexaRemote.prototype, 'init').mockImplementation((_o, callback) => callback());
    await vi.advanceTimersByTimeAsync(30_000);
    expect(client.getAlexaStatus()).toMatchObject({ ready: true, error: null, nextRetryAt: null });
  });

  it('espace les tentatives jusqu’à 5 minutes', async () => {
    const init = vi
      .spyOn(AlexaRemote.prototype, 'init')
      .mockImplementation((_o, callback) => callback(new Error('panne')));
    await loadClient();
    client.ensureAlexa().catch(() => {});

    for (const [index, delay] of [30, 60, 120, 240, 300, 300].entries()) {
      await vi.advanceTimersByTimeAsync(delay * 1000 - 1);
      expect(init).toHaveBeenCalledTimes(index + 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(init).toHaveBeenCalledTimes(index + 2);
    }
  });

  it('réessaie quand un renouvellement périodique échoue', async () => {
    let notify;
    const init = vi.spyOn(AlexaRemote.prototype, 'init').mockImplementation((_o, callback) => {
      notify = callback;
      callback();
    });
    await loadClient();
    await client.ensureAlexa();

    notify(new Error('coupure'));
    expect(client.getAlexaStatus()).toMatchObject({ ready: false, error: 'coupure' });
    await expect(client.listEchoDevices()).rejects.toThrow('coupure');
    await vi.advanceTimersByTimeAsync(30_000);
    expect(init).toHaveBeenCalledTimes(2);
    expect(client.getAlexaStatus().ready).toBe(true);
  });

  it('abandonne une tentative sans réponse et ignore sa réponse tardive', async () => {
    const callbacks = [];
    vi.spyOn(AlexaRemote.prototype, 'init').mockImplementation((_o, callback) => {
      callbacks.push(callback);
    });
    await loadClient();
    client.ensureAlexa().catch(() => {});

    await vi.advanceTimersByTimeAsync(60_000);
    expect(client.getAlexaStatus().error).toMatch(/pas répondu/);
    callbacks[0]();
    expect(client.getAlexaStatus().ready).toBe(false);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(callbacks).toHaveLength(2);
  });

  it('sans cookie, attend le login sans bloquer les requêtes', async () => {
    let notify;
    vi.spyOn(AlexaRemote.prototype, 'init').mockImplementation((_o, callback) => {
      notify = callback;
      callback(new Error('Please open http://127.0.0.1:3001/ with your browser'));
    });
    await loadClient({ cookie: false });

    const request = expect(client.listEchoDevices()).rejects.toThrow('En attente du login');
    await vi.advanceTimersByTimeAsync(8_000);
    await request;

    notify();
    expect(client.getAlexaStatus().ready).toBe(true);
  });
});
