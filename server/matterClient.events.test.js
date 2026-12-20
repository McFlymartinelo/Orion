import { afterAll, describe, expect, it, vi } from 'vitest';
import { WebSocketServer } from 'ws';
import { closeMatter, getMatterNodeStatus } from './matterClient.js';

const server = new WebSocketServer({ port: 0, host: '127.0.0.1' });

afterAll(() => {
  closeMatter();
  server.close();
  vi.unstubAllEnvs();
});

describe('événements du serveur Matter', () => {
  it('applique attribute_updated, envoyé sous forme [nœud, chemin, valeur]', async () => {
    let client;
    server.on('connection', (ws) => {
      client = ws;
      ws.on('message', (raw) => {
        const { message_id } = JSON.parse(raw.toString());
        const node = { node_id: 2, attributes: { '1/6/0': true, '1/144/8': 175000 } };
        ws.send(JSON.stringify({ message_id, result: [node] }));
      });
    });
    vi.stubEnv('MATTER_DEVICES', 'matter-prise-tv:2');
    vi.stubEnv('MATTER_SERVER_URL', `ws://127.0.0.1:${server.address().port}`);

    await getMatterNodeStatus('matter-prise-tv');
    client.send(JSON.stringify({ event: 'attribute_updated', data: [2, '1/144/8', 49000] }));

    await vi.waitFor(async () => {
      expect((await getMatterNodeStatus('matter-prise-tv')).watts).toBe(49);
    });
  });
});
