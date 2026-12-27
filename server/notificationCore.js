// Logique pure des notifications hors écran : choix des alertes à envoyer et
// anti-spam (clé stable + délai minimum par gravité).

export const DEFAULT_COOLDOWNS_MS = {
  critical: 15 * 60 * 1000,
  warning: 60 * 60 * 1000,
  info: 4 * 60 * 60 * 1000,
};

/**
 * Clé stable d'une alerte : l'identifiant de certains items contient la valeur
 * mesurée (`co2-warning-1200`), on préfère type + titre pour ne pas spammer.
 * @param {Object} item
 * @returns {string}
 */
export function notificationKey(item) {
  if (!item) return '';
  if (item.cle) return item.cle;
  const type = item.type ?? 'system';
  const title = item.title ?? item.id ?? '';
  return `${type}:${title}`;
}

/**
 * Sélectionne les alertes à envoyer : jamais envoyées, ou dernier envoi plus
 * ancien que le délai de refroidissement de leur gravité.
 * @param {Array<Object>} items Alertes courantes.
 * @param {Record<string, {at: number}>} sent État des derniers envois.
 * @param {number} now Timestamp ms.
 * @param {Record<string, number>} [cooldowns]
 * @returns {Array<Object>}
 */
export function selectNotificationsToSend(items, sent = {}, now = Date.now(), cooldowns = DEFAULT_COOLDOWNS_MS) {
  if (!Array.isArray(items) || !items.length) return [];
  const out = [];
  const seen = new Set();
  for (const item of items) {
    const key = notificationKey(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const last = sent?.[key]?.at;
    const cooldown = item.delaiMs ?? cooldowns[item.severity] ?? cooldowns.warning ?? DEFAULT_COOLDOWNS_MS.warning;
    if (Number.isFinite(last) && now - last < cooldown) continue;
    out.push(item);
  }
  return out;
}

/**
 * Nettoie l'état des envois (garde 7 jours, borne le nombre d'entrées).
 * @param {Record<string, {at: number}>} sent
 * @param {number} now
 * @returns {Record<string, {at: number}>}
 */
export function pruneSentState(sent, now = Date.now(), maxAgeMs = 7 * 24 * 60 * 60 * 1000) {
  const entries = Object.entries(sent ?? {})
    .filter(([, value]) => Number.isFinite(value?.at) && now - value.at < maxAgeMs)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, 200);
  return Object.fromEntries(entries);
}

/** Message suivi du conseil éventuel. */
export const texteAlerte = (item) => [item?.message, item?.conseil].filter(Boolean).join(' ');

/** Les en-têtes HTTP n'acceptent pas les accents : codage RFC 2047, lu par ntfy. */
const enTete = (texte) =>
  /^[\x20-\x7e]*$/.test(texte) ? texte : `=?UTF-8?B?${Buffer.from(texte, 'utf-8').toString('base64')}?=`;

/**
 * Construit le message texte envoyé sur les canaux externes.
 * @param {Object} item
 * @returns {string}
 */
export function formatNotificationText(item) {
  const title = item?.title ?? 'Orion';
  const message = texteAlerte(item);
  return `[Orion] ${title}${message ? ` — ${message}` : ''}`;
}

/**
 * Construit la requête HTTP d'un canal à partir des variables d'environnement.
 * Retourne null si le canal n'est pas configuré.
 * @param {'ntfy'|'webhook'} channel
 * @param {Object} item
 * @param {Record<string, string|undefined>} [env]
 * @returns {{url: string, headers: Object, body: string}|null}
 */
export function buildChannelRequest(channel, item, env = process.env) {
  const text = formatNotificationText(item);
  if (channel === 'ntfy') {
    const url = env.NOTIFY_NTFY_URL?.trim();
    if (!url) return null;
    const headers = { 'Content-Type': 'text/plain; charset=utf-8' };
    if (env.NOTIFY_NTFY_TOKEN?.trim()) headers.Authorization = `Bearer ${env.NOTIFY_NTFY_TOKEN.trim()}`;
    headers.Title = enTete(item?.title ?? 'Orion');
    headers.Priority = item?.severity === 'critical' ? '5' : item?.severity === 'warning' ? '3' : '2';
    headers.Tags = item?.severity === 'critical' ? 'rotating_light' : 'warning';
    // Le titre est déjà affiché par ntfy : le corps ne le répète pas.
    return { url, headers, body: texteAlerte(item) || text };
  }
  if (channel === 'webhook') {
    const url = env.NOTIFY_WEBHOOK_URL?.trim();
    if (!url) return null;
    let host = '';
    try {
      host = new URL(url).hostname;
    } catch {
      return null;
    }
    let payload;
    if (host.includes('discord')) {
      payload = { username: 'Orion', content: text };
    } else if (host.includes('slack')) {
      payload = { text };
    } else {
      payload = {
        source: 'orion',
        id: item?.id ?? null,
        type: item?.type ?? 'system',
        severity: item?.severity ?? 'info',
        title: item?.title ?? 'Orion',
        message: texteAlerte(item),
        at: item?.at ?? new Date().toISOString(),
        text,
      };
    }
    return {
      url,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    };
  }
  return null;
}

/** Canaux configurés d'après l'environnement. */
export function configuredChannels(env = process.env) {
  const channels = [];
  if (env.NOTIFY_NTFY_URL?.trim()) channels.push('ntfy');
  if (env.NOTIFY_WEBHOOK_URL?.trim()) channels.push('webhook');
  return channels;
}
