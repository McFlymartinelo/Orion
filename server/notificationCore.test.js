import { describe, expect, it } from 'vitest';
import {
  buildChannelRequest,
  configuredChannels,
  notificationKey,
  pruneSentState,
  selectNotificationsToSend,
} from './notificationCore.js';

const now = 1_800_000_000_000;

describe('notificationKey', () => {
  it('utilise type + titre pour une clé stable malgré la valeur mesurée', () => {
    expect(notificationKey({ id: 'co2-warning-1200', type: 'climate', title: 'CO₂ élevé' })).toBe(
      'climate:CO₂ élevé'
    );
  });
});

describe('selectNotificationsToSend', () => {
  it('renvoie les alertes jamais envoyées', () => {
    const items = [
      { id: 'co2-warning-1200', type: 'climate', severity: 'warning', title: 'CO₂ élevé' },
      { id: 'netatmo-unavailable', type: 'system', severity: 'warning', title: 'Netatmo indisponible' },
    ];
    expect(selectNotificationsToSend(items, {}, now)).toHaveLength(2);
  });

  it('respecte le délai de refroidissement par gravité', () => {
    const items = [{ id: 'co2-warning-1300', type: 'climate', severity: 'warning', title: 'CO₂ élevé' }];
    const sent = { 'climate:CO₂ élevé': { at: now - 10 * 60 * 1000 } };
    expect(selectNotificationsToSend(items, sent, now)).toEqual([]);
    const older = { 'climate:CO₂ élevé': { at: now - 61 * 60 * 1000 } };
    expect(selectNotificationsToSend(items, older, now)).toHaveLength(1);
  });

  it('ne renvoie pas deux fois la même alerte dans le même lot', () => {
    const items = [
      { id: 'a', type: 'climate', severity: 'critical', title: 'CO₂ critique' },
      { id: 'b', type: 'climate', severity: 'critical', title: 'CO₂ critique' },
    ];
    expect(selectNotificationsToSend(items, {}, now)).toHaveLength(1);
  });
});

describe('pruneSentState', () => {
  it('supprime les entrées trop anciennes', () => {
    const sent = {
      old: { at: now - 8 * 24 * 60 * 60 * 1000 },
      recent: { at: now - 1000 },
    };
    expect(Object.keys(pruneSentState(sent, now))).toEqual(['recent']);
  });
});

describe('buildChannelRequest', () => {
  const item = { id: 'x', type: 'climate', severity: 'critical', title: 'CO₂ critique', message: '1500 ppm' };

  it('construit une requête ntfy avec le titre et la priorité', () => {
    const req = buildChannelRequest('ntfy', item, {
      NOTIFY_NTFY_URL: 'https://ntfy.sh/orion-test',
      NOTIFY_NTFY_TOKEN: 'secret',
    });
    expect(req.url).toBe('https://ntfy.sh/orion-test');
    expect(req.headers.Authorization).toBe('Bearer secret');
    expect(req.headers.Priority).toBe('5');
    expect(req.headers.Title).toBe(`=?UTF-8?B?${Buffer.from('CO₂ critique').toString('base64')}?=`);
    expect(req.body).toBe('1500 ppm');
  });

  it('adapte le webhook à Discord, Slack ou générique', () => {
    const discord = buildChannelRequest('webhook', item, {
      NOTIFY_WEBHOOK_URL: 'https://discord.com/api/webhooks/1/abc',
    });
    expect(JSON.parse(discord.body)).toMatchObject({ content: expect.stringContaining('CO₂ critique') });

    const slack = buildChannelRequest('webhook', item, {
      NOTIFY_WEBHOOK_URL: 'https://hooks.slack.com/services/abc',
    });
    expect(JSON.parse(slack.body)).toHaveProperty('text');

    const generic = buildChannelRequest('webhook', item, {
      NOTIFY_WEBHOOK_URL: 'https://example.test/hook',
    });
    expect(JSON.parse(generic.body)).toMatchObject({ source: 'orion', severity: 'critical' });
  });

  it('retourne null si le canal n’est pas configuré', () => {
    expect(buildChannelRequest('ntfy', item, {})).toBeNull();
    expect(configuredChannels({})).toEqual([]);
    expect(
      configuredChannels({ NOTIFY_NTFY_URL: 'https://ntfy.sh/x', NOTIFY_WEBHOOK_URL: 'https://a.test' })
    ).toEqual(['ntfy', 'webhook']);
  });
});
