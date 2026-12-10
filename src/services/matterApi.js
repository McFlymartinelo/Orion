// Service frontend Matter (contrôleur local matterjs-server).
// Toutes les requêtes passent par le proxy Express (/api/matter/*).
// Un device Orion est relié à un nœud Matter via son flag `matterId: true`
// (mapping id Orion → node_id dans MATTER_DEVICES du .env).

const TIMEOUT_MS = 20000;

async function request(method, path, body) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
    return json;
  } finally {
    clearTimeout(t);
  }
}

/**
 * Statuts de tous les appareils Matter mappés.
 * [{ id, nodeId, on, brightness, watts, voltage, energyKwh, channels } | { id, error }]
 */
export function fetchMatterStatuses() {
  return request('GET', '/api/matter/devices');
}

/** Statut d'un appareil : { id, nodeId, on, brightness, watts, energyKwh, channels }. */
export function fetchMatterStatus(deviceId) {
  return request('GET', `/api/matter/devices/${encodeURIComponent(deviceId)}`);
}

/** État du serveur Matter : { configured, connected, url, nodeCount, devices }. */
export function fetchMatterServerStatus() {
  return request('GET', '/api/matter/status');
}

/** Tous les nœuds connus du serveur (pour remplir MATTER_DEVICES). */
export function fetchMatterNodes() {
  return request('GET', '/api/matter/nodes');
}

/**
 * Appaire un appareil : { code, ssid?, password? } → { nodeId }.
 * `code` = code du QR Sonoff ou code manuel à 11 chiffres.
 */
export function commissionMatter({ code, ssid, password }) {
  return request('POST', '/api/matter/commission', { code, ssid, password });
}

/**
 * Ouvre une fenêtre multi-admin et renvoie le code à saisir dans Alexa
 * (Appareil → Autres assistants et applis → Add Another).
 */
export function openMatterPairingWindow(deviceId, timeout) {
  return request('POST', `/api/matter/devices/${encodeURIComponent(deviceId)}/pairing-window`, {
    timeout,
  });
}

/** Allume/éteint et/ou règle l'intensité : { on?, brightness?, channel? }. */
export function setMatterState(deviceId, patch) {
  return request('PUT', `/api/matter/devices/${encodeURIComponent(deviceId)}`, patch);
}

/**
 * Envoie un patch (on / brightness) si le device a matterId.
 * Met à jour le store dès la réponse.
 */
export function syncMatter(device, patch, applyResult) {
  if (!device?.matterId || !patch) return;
  const body = {};
  if (typeof patch.on === 'boolean') body.on = patch.on;
  if (patch.brightness != null) body.brightness = patch.brightness;
  if (patch.channel != null) body.channel = patch.channel;
  if (!Object.keys(body).length) return;

  setMatterState(device.id, body)
    .then((result) => {
      applyResult?.(device.id, {
        on: result.on,
        brightness: result.brightness ?? device.brightness,
        watts: result.watts ?? 0,
        voltage: result.voltage ?? null,
        energyKwh: result.energyKwh ?? null,
        hasMeter: result.hasMeter ?? false,
      });
    })
    .catch(console.warn);
}
