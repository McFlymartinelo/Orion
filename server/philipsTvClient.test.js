import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';

// Ce test parle à un faux serveur jointSPACE local : il ne touche ni la vraie
// TV, ni le fichier de jetons (ORION_DATA_DIR pointe vers un dossier temporaire).
let server;
let client;
let state;
let received;
let dataDir;

function sendJson(res, payload) {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => resolve(body));
  });
}

beforeAll(async () => {
  dataDir = mkdtempSync(path.join(os.tmpdir(), 'orion-tv-test-'));
  process.env.ORION_DATA_DIR = dataDir;
  process.env.PHILIPS_TV_HOST = '127.0.0.1';
  process.env.PHILIPS_TV_SCHEME = 'http';
  process.env.PHILIPS_TV_USER = 'utilisateur-test';
  process.env.PHILIPS_TV_PASS = 'mot-de-passe-test';
  process.env.PHILIPS_TV_MAC = '';
  // Le test couvre la logique API sans dépendre d'un port Cast réel.
  process.env.PHILIPS_TV_CAST_PORT = '0';
  delete process.env.PHILIPS_TV_PORT;
  delete process.env.PHILIPS_TV_DEBUG;

  server = http.createServer(async (req, res) => {
    const body = await readBody(req);
    received.push({ method: req.method, url: req.url, body });

    if (req.url.endsWith('/screenstate')) {
      if (req.method === 'GET') return sendJson(res, { screenstate: state.screen });
      if (req.method === 'POST') {
        state.screen = 'On';
        state.power = 'On';
        return sendJson(res, {});
      }
    }

    if (req.url.endsWith('/powerstate')) {
      if (req.method === 'GET') return sendJson(res, { powerstate: state.power });
      if (req.method === 'POST') {
        const payload = JSON.parse(body || '{}');
        if (payload.powerstate === 'On') state.power = 'On';
        if (payload.powerstate === 'Standby') state.power = 'Standby';
        return sendJson(res, {});
      }
    }

    if (req.url.endsWith('/audio/volume')) {
      return sendJson(res, { current: 30, min: 0, max: 60, muted: false });
    }

    if (req.url.endsWith('/input/key')) return sendJson(res, {});

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end('{}');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  process.env.PHILIPS_TV_PORT = String(port);

  client = await import('./philipsTvClient.js');
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  rmSync(dataDir, { recursive: true, force: true });
  delete process.env.ORION_DATA_DIR;
  delete process.env.PHILIPS_TV_HOST;
  delete process.env.PHILIPS_TV_PORT;
  delete process.env.PHILIPS_TV_SCHEME;
  delete process.env.PHILIPS_TV_USER;
  delete process.env.PHILIPS_TV_PASS;
  delete process.env.PHILIPS_TV_MAC;
  delete process.env.PHILIPS_TV_CAST_PORT;
});

beforeEach(() => {
  state = { screen: 'Standby', power: 'Standby' };
  received = [];
});

describe('setPower — mise en veille', () => {
  it('n’envoie aucune touche si la TV est déjà en veille', async () => {
    const result = await client.setPower(false);

    expect(result).toMatchObject({ ok: true, alreadyInState: true });
    expect(received.filter((request) => request.method === 'POST')).toHaveLength(0);
  });
});

describe('setPower — allumage', () => {
  it('réussit via l’API sans MAC quand la TV confirme l’allumage', async () => {
    const result = await client.setPower(true);

    expect(result).toMatchObject({ ok: true, method: 'screenstate', alreadyInState: false });
    const postUrls = received
      .filter((request) => request.method === 'POST')
      .map((request) => request.url);
    expect(postUrls.some((url) => url.endsWith('/screenstate'))).toBe(true);
    // Aucune touche Standby (bascule) n'est envoyée à l'allumage.
    expect(postUrls.some((url) => url.endsWith('/input/key'))).toBe(false);
  });

  it('ne renvoie rien si la TV est déjà allumée', async () => {
    state = { screen: 'On', power: 'On' };

    const result = await client.setPower(true);

    expect(result).toMatchObject({ ok: true, alreadyInState: true });
    expect(received.filter((request) => request.method === 'POST')).toHaveLength(0);
  });
});
