import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { recallScene } from './hueClient.js';

const repondre = (corps) =>
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => corps })));

describe('recallScene', () => {
  beforeEach(() => {
    vi.stubEnv('HUE_BRIDGE_IP', '192.0.2.1');
    vi.stubEnv('HUE_API_KEY', 'cle-de-test');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('active la scène sur son groupe', async () => {
    repondre([{ success: { '/groups/1/action/scene': 'abc' } }]);
    await recallScene('abc', '1');
    const [url, init] = fetch.mock.calls[0];
    expect(url).toMatch(/\/groups\/1\/action$/);
    expect(JSON.parse(init.body)).toEqual({ scene: 'abc' });
  });

  it('signale un refus du pont malgré sa réponse HTTP 200', async () => {
    repondre([{ error: { type: 7, description: 'invalid value' } }]);
    await expect(recallScene('abc', '1')).rejects.toThrow(/refusée \(invalid value\)/);
  });
});
