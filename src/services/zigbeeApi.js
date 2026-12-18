// Service frontend Zigbee (têtes thermostatiques et capteurs via Zigbee2MQTT).
// Toutes les requêtes passent par le proxy Express (/api/zigbee/*).
// Un device Orion est relié à un appareil Zigbee2MQTT via son flag `zigbeeId`
// (mapping id Orion → nom Z2M dans ZIGBEE_DEVICES du .env).
// Les thermomètres sont mappés par pièce dans ZIGBEE_SENSORS (ex. sejour:capteur_sejour).

const TIMEOUT_MS = 15000;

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
 * Statuts de toutes les têtes : [{ id, on, mode, targetTemp, currentTemp,
 * battery, valveOpening, valve } | { id, error }]
 */
export function fetchZigbeeStatuses() {
  return request('GET', '/api/zigbee/devices');
}

/** Statut d'une tête : { id, on, mode, targetTemp, currentTemp, battery… } */
export function fetchZigbeeStatus(deviceId) {
  return request('GET', `/api/zigbee/devices/${encodeURIComponent(deviceId)}`);
}

/**
 * Mesures des thermomètres Zigbee : [{ room, name, temperature, humidity,
 * battery, linkQuality, lastSeen, available, trend } | { room, name, error }]
 */
export function fetchZigbeeSensorStatuses() {
  return request('GET', '/api/zigbee/sensors');
}

/** État du pont : { configured, connected, bridgeOnline, url, topics }. */
export function fetchZigbeeServerStatus() {
  return request('GET', '/api/zigbee/status');
}

/** Envoie une commande : { on?, mode?, targetTemp?, childLock?, openWindow? }. */
export function setZigbeeState(deviceId, patch) {
  return request('PUT', `/api/zigbee/devices/${encodeURIComponent(deviceId)}`, patch);
}

/** Pousse la température d'une pièce dans la valve (corrige le biais radiateur). */
export function setZigbeeExternalTemperature(deviceId, temperature, setSource = true) {
  return request(
    'PUT',
    `/api/zigbee/devices/${encodeURIComponent(deviceId)}/external-temperature`,
    { temperature, setSource }
  );
}

/**
 * Envoie un patch (on / targetTemp / mode) si le device a zigbeeId.
 * Met à jour le store dès la réponse.
 */
export function syncZigbee(device, patch, applyResult) {
  if (!device?.zigbeeId || !patch) return;
  const body = {};
  if (typeof patch.on === 'boolean') body.on = patch.on;
  if (patch.targetTemp != null) body.targetTemp = patch.targetTemp;
  if (['off', 'heat', 'auto'].includes(patch.mode)) body.mode = patch.mode;
  if (typeof patch.childLock === 'boolean') body.childLock = patch.childLock;
  if (typeof patch.openWindow === 'boolean') body.openWindow = patch.openWindow;
  if (!Object.keys(body).length) return;

  setZigbeeState(device.id, body)
    .then((result) => {
      applyResult?.(device.id, {
        on: result.on,
        mode: result.mode ?? device.mode,
        pending: false,
        offline: false,
        targetTemp: result.targetTemp ?? device.targetTemp,
        currentTemp: result.currentTemp ?? device.currentTemp,
        battery: result.battery ?? null,
        valveOpening: result.valveOpening ?? null,
        runningState: result.runningState ?? null,
      });
    })
    .catch(console.warn);
}
