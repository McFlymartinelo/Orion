// Client Matter (Open Home Foundation Matter Server — paquet npm `matter-server`,
// ou python-matter-server) : protocole WebSocket JSON-RPC identique, donc le même
// client fonctionne avec l'un ou l'autre.
// Orion devient contrôleur Matter : les appareils (prise Sonoff WS01TPE-E,
// interrupteurs Orb-MW1 / Orb-MW2…) sont appairés au serveur Matter une fois,
// puis pilotés en local sans cloud.
//
// Mapping deviceId Orion → node_id Matter via MATTER_DEVICES dans .env
// Ex. : MATTER_DEVICES=matter-prise:12,matter-salon:14
//
// Serveur requis : `npm run matter:server` (paquet npm `matter-server`, port 5580).
// L'API WebSocket est identique à celle de python-matter-server (Home Assistant),
// donc le même client fonctionne avec l'un ou l'autre.

import 'dotenv/config';
import WebSocket from 'ws';

const REQUEST_TIMEOUT_MS = 15000;
const CONNECT_TIMEOUT_MS = 6000;
const COMMISSION_TIMEOUT_MS = 120000;
const RECONNECT_MIN_MS = 2000;
const RECONNECT_MAX_MS = 30000;
const CONFIGURED_QUERY_TIMEOUT_MS = 8000;
const DEFAULT_URL = 'ws://127.0.0.1:5580/ws';

/** Identifiants de clusters / attributs Matter (spec 1.4). */
export const MATTER_CLUSTER = {
  ON_OFF: 6,
  LEVEL_CONTROL: 8,
  BASIC_INFORMATION: 40,
  ELECTRICAL_POWER: 144,
  ELECTRICAL_ENERGY: 145,
};

export const MATTER_ATTR = {
  ON_OFF: 0,
  CURRENT_LEVEL: 0,
  PRODUCT_NAME: 3,
  NODE_LABEL: 5,
  VOLTAGE: 4,
  ACTIVE_POWER: 8,
  ACTIVE_CURRENT: 9,
  CUMULATIVE_ENERGY_IMPORTED: 1,
};

export class MatterUnavailableError extends Error {}

/** Parse "id:nodeId,id2:nodeId2" → Map<id, nodeId>. */
export function parseMatterDevices(raw = process.env.MATTER_DEVICES) {
  const map = new Map();
  if (!raw?.trim()) return map;
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(':');
    if (colon <= 0) continue;
    const id = trimmed.slice(0, colon).trim();
    const nodeId = Number(trimmed.slice(colon + 1).trim());
    if (id && Number.isInteger(nodeId) && nodeId > 0) map.set(id, nodeId);
  }
  return map;
}

export function isMatterConfigured() {
  return parseMatterDevices().size > 0;
}

export function getMatterServerUrl() {
  return process.env.MATTER_SERVER_URL?.trim() || DEFAULT_URL;
}

/** "1/6/0" → { endpoint: 1, cluster: 6, attribute: 0 } */
export function parseAttributePath(path) {
  const [endpoint, cluster, attribute] = String(path).split('/').map(Number);
  if (![endpoint, cluster, attribute].every(Number.isInteger)) return null;
  return { endpoint, cluster, attribute };
}

function asNumber(value) {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Niveau Matter 0-254 → pourcentage 0-100. */
export function levelToPercent(level) {
  const n = asNumber(level);
  if (n == null) return null;
  return Math.round((Math.max(0, Math.min(254, n)) / 254) * 100);
}

/** Pourcentage 0-100 → niveau Matter 0-254. */
export function percentToLevel(percent) {
  const n = asNumber(percent);
  if (n == null) return null;
  return Math.round((Math.max(0, Math.min(100, n)) / 100) * 254);
}

function readAttr(node, endpoint, cluster, attribute) {
  return node?.attributes?.[`${endpoint}/${cluster}/${attribute}`];
}

function endpointsOf(node) {
  const endpoints = new Set([1]);
  for (const path of Object.keys(node?.attributes ?? {})) {
    const parsed = parseAttributePath(path);
    if (parsed) endpoints.add(parsed.endpoint);
  }
  return [...endpoints].sort((a, b) => a - b);
}

/** Première valeur numérique trouvée pour un attribut, tous endpoints confondus. */
function findNumber(node, cluster, attribute) {
  for (const endpoint of endpointsOf(node)) {
    const value = asNumber(readAttr(node, endpoint, cluster, attribute));
    if (value != null) return value;
  }
  return null;
}

/**
 * Compteur cumulé en mWh. Il peut être sur un autre endpoint que le relais, et
 * la structure arrive indexée par nom (`energy`) ou par numéro de champ (`0`).
 */
function findEnergyMwh(node) {
  for (const endpoint of endpointsOf(node)) {
    const raw = readAttr(
      node,
      endpoint,
      MATTER_CLUSTER.ELECTRICAL_ENERGY,
      MATTER_ATTR.CUMULATIVE_ENERGY_IMPORTED
    );
    const value = asNumber(raw && typeof raw === 'object' ? raw.energy ?? raw['0'] : raw);
    if (value != null) return value;
  }
  return null;
}

/**
 * Convertit un nœud brut du serveur Matter en statut Orion.
 * @param {Object} node Nœud tel que renvoyé par le serveur Matter (« matter-server »).
 * @param {{ id?: string }} [options] Identifiant Orion (sinon `matter-<nodeId>`).
 * @returns {Object|null}
 */
export function normalizeMatterNode(node, { id } = {}) {
  if (!node || !Number.isInteger(Number(node.node_id))) return null;
  const nodeId = Number(node.node_id);

  const channels = [];
  for (const endpoint of endpointsOf(node)) {
    const on = readAttr(node, endpoint, MATTER_CLUSTER.ON_OFF, MATTER_ATTR.ON_OFF);
    if (typeof on !== 'boolean') continue;
    channels.push({
      endpoint,
      on,
      brightness: levelToPercent(
        readAttr(node, endpoint, MATTER_CLUSTER.LEVEL_CONTROL, MATTER_ATTR.CURRENT_LEVEL)
      ),
    });
  }

  const primary = channels[0] ?? null;
  const powerMw = findNumber(node, MATTER_CLUSTER.ELECTRICAL_POWER, MATTER_ATTR.ACTIVE_POWER);
  const voltageMv = findNumber(node, MATTER_CLUSTER.ELECTRICAL_POWER, MATTER_ATTR.VOLTAGE);
  const currentMa = findNumber(node, MATTER_CLUSTER.ELECTRICAL_POWER, MATTER_ATTR.ACTIVE_CURRENT);
  const energyMwh = findEnergyMwh(node);

  return {
    id: id ?? `matter-${nodeId}`,
    nodeId,
    name:
      readAttr(node, 0, MATTER_CLUSTER.BASIC_INFORMATION, MATTER_ATTR.NODE_LABEL) ||
      readAttr(node, 0, MATTER_CLUSTER.BASIC_INFORMATION, MATTER_ATTR.PRODUCT_NAME) ||
      `Matter ${nodeId}`,
    available: node.available !== false,
    channels,
    // `on` = premier canal (les appareils multi-gangs exposent `channels`).
    on: primary ? primary.on : null,
    brightness: primary ? primary.brightness : null,
    watts: powerMw == null ? null : powerMw / 1000,
    voltage: voltageMv == null ? null : voltageMv / 1000,
    current: currentMa == null ? null : currentMa / 1000,
    energyKwh: energyMwh == null ? null : energyMwh / 1_000_000,
    hasMeter: powerMw != null || energyMwh != null,
  };
}

// ── État de la connexion ─────────────────────────────────────────────────────

let socket = null;
let connecting = null;
let connected = false;
let nextMessageId = 1;
const pending = new Map(); // message_id → { resolve, reject, timer }
const nodes = new Map(); // node_id → nœud brut
let lastError = null;
let reconnectTimer = null;
let reconnectDelay = RECONNECT_MIN_MS;

function scheduleReconnect() {
  if (reconnectTimer || !isMatterConfigured()) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    ensureConnection().catch(() => {
      reconnectDelay = Math.min(reconnectDelay * 2, RECONNECT_MAX_MS);
    });
  }, reconnectDelay);
  reconnectTimer.unref?.();
}

function handleClose() {
  connected = false;
  socket = null;
  for (const entry of pending.values()) {
    clearTimeout(entry.timer);
    entry.reject(new MatterUnavailableError('Connexion au serveur Matter perdue'));
  }
  pending.clear();
  scheduleReconnect();
}

function handleMessage(raw) {
  let message;
  try {
    message = JSON.parse(raw.toString());
  } catch {
    return;
  }

  if (message.message_id != null) {
    const key = String(message.message_id);
    const entry = pending.get(key);
    if (!entry) return;
    pending.delete(key);
    clearTimeout(entry.timer);
    if (message.error_code != null) {
      entry.reject(
        new MatterUnavailableError(message.details || `Erreur Matter (${message.error_code})`)
      );
    } else {
      entry.resolve(message.result);
    }
    return;
  }

  const { event, data } = message;
  if (!event || !data) return;

  if (event === 'node_added' || event === 'node_updated') {
    const nodeId = Number(data.node_id);
    if (!Number.isInteger(nodeId)) return;
    const existing = nodes.get(nodeId) ?? { node_id: nodeId, attributes: {} };
    nodes.set(nodeId, {
      ...existing,
      ...data,
      attributes: { ...existing.attributes, ...(data.attributes ?? {}) },
    });
    return;
  }

  if (event === 'attribute_updated') {
    // Format du serveur : [node_id, "endpoint/cluster/attribut", valeur].
    if (!Array.isArray(data)) return;
    const [nodeId, path, value] = data;
    const node = nodes.get(Number(nodeId));
    if (!node || !path) return;
    node.attributes = { ...node.attributes, [path]: value };
    return;
  }

  if (event === 'node_removed') {
    nodes.delete(Number(data.node_id));
  }
}

function send(command, args, timeoutMs = REQUEST_TIMEOUT_MS) {
  const ws = socket;
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    return Promise.reject(new MatterUnavailableError('Serveur Matter non connecté'));
  }
  const messageId = String(nextMessageId++);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(messageId);
      reject(new MatterUnavailableError(`Timeout Matter (${command})`));
    }, timeoutMs);
    pending.set(messageId, { resolve, reject, timer });
    ws.send(JSON.stringify({ message_id: messageId, command, args: args ?? {} }));
  });
}

function openSocket(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const timer = setTimeout(() => {
      ws.terminate();
      reject(new MatterUnavailableError(`Serveur Matter injoignable (${url}) : timeout`));
    }, CONNECT_TIMEOUT_MS);
    ws.once('open', () => {
      clearTimeout(timer);
      resolve(ws);
    });
    ws.once('error', (err) => {
      clearTimeout(timer);
      reject(new MatterUnavailableError(`Serveur Matter injoignable (${url}) : ${err.message}`));
    });
  });
}

/** Ouvre la connexion au serveur Matter (idempotent). */
export async function ensureConnection() {
  if (connected && socket?.readyState === WebSocket.OPEN) return;
  if (connecting) return connecting;

  connecting = (async () => {
    const url = getMatterServerUrl();
    const ws = await openSocket(url);
    socket = ws;
    ws.on('message', handleMessage);
    ws.on('close', handleClose);
    ws.on('error', (err) => {
      lastError = err.message;
    });

    try {
      const result = await send('start_listening', {}, CONFIGURED_QUERY_TIMEOUT_MS);
      nodes.clear();
      for (const node of result?.nodes ?? result ?? []) {
        const nodeId = Number(node.node_id);
        if (Number.isInteger(nodeId)) nodes.set(nodeId, node);
      }
      connected = true;
      reconnectDelay = RECONNECT_MIN_MS;
      lastError = null;
    } catch (err) {
      ws.terminate();
      socket = null;
      throw err;
    }
  })().finally(() => {
    connecting = null;
  });

  return connecting;
}

/** Coupe la connexion (tests / arrêt propre). */
export function closeMatter() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (socket) socket.terminate();
  socket = null;
  connected = false;
}

export function getMatterStatus() {
  return {
    configured: isMatterConfigured(),
    connected,
    url: getMatterServerUrl(),
    nodeCount: nodes.size,
    devices: [...parseMatterDevices().keys()],
    lastError,
  };
}

function nodeIdFor(deviceId) {
  const nodeId = parseMatterDevices().get(deviceId);
  if (!nodeId) {
    throw new MatterUnavailableError(
      `Aucun node Matter pour "${deviceId}" — ajoutez-le dans MATTER_DEVICES (ex. ${deviceId}:12)`
    );
  }
  return nodeId;
}

async function fetchNode(nodeId) {
  const node = nodes.get(nodeId);
  if (node) return node;
  const result = await send('get_node', { node_id: nodeId }, REQUEST_TIMEOUT_MS);
  if (result) nodes.set(nodeId, result);
  return result;
}

/**
 * Tous les nœuds connus du serveur Matter (utile pour remplir MATTER_DEVICES).
 * @returns {Promise<Array<Object>>}
 */
export async function getMatterNodes() {
  await ensureConnection();
  if (!nodes.size) {
    const result = await send('get_nodes', {}, REQUEST_TIMEOUT_MS);
    for (const node of result?.nodes ?? result ?? []) {
      const nodeId = Number(node?.node_id);
      if (Number.isInteger(nodeId)) nodes.set(nodeId, node);
    }
  }
  return [...nodes.values()].map((node) => normalizeMatterNode(node)).filter(Boolean);
}

/**
 * Statut d'un appareil Orion (ON/OFF, intensité, puissance, énergie).
 * @param {string} deviceId
 * @returns {Promise<Object>}
 */
export async function getMatterNodeStatus(deviceId) {
  const nodeId = nodeIdFor(deviceId);
  await ensureConnection();
  const node = await fetchNode(nodeId);
  if (!node) throw new MatterUnavailableError(`Nœud Matter ${nodeId} introuvable côté serveur`);
  const status = normalizeMatterNode(node, { id: deviceId });
  if (!status) throw new MatterUnavailableError(`Nœud Matter ${nodeId} illisible`);
  return status;
}

/** Statuts de tous les appareils listés dans MATTER_DEVICES. */
export async function getAllMatterStatuses() {
  const entries = [...parseMatterDevices().keys()];
  const results = await Promise.all(
    entries.map(async (id) => {
      try {
        return await getMatterNodeStatus(id);
      } catch (err) {
        return { id, error: err.message };
      }
    })
  );
  return results;
}

function primaryEndpoint(node) {
  for (const endpoint of endpointsOf(node)) {
    if (typeof readAttr(node, endpoint, MATTER_CLUSTER.ON_OFF, MATTER_ATTR.ON_OFF) === 'boolean') {
      return endpoint;
    }
  }
  return 1;
}

/**
 * Relit un attribut après écriture (le serveur ne renvoie pas toujours
 * `attribute_updated` avant l'accusé de réception).
 */
async function refreshAttribute(nodeId, attributePath) {
  try {
    const value = await send('read_attribute', { node_id: nodeId, attribute_path: attributePath });
    const node = nodes.get(nodeId);
    if (node) node.attributes = { ...node.attributes, [attributePath]: value };
    return value;
  } catch {
    return null; // cluster absent (appareil sans mesure d'énergie, par exemple)
  }
}

/**
 * Allume / éteint et/ou règle l'intensité.
 * @param {string} deviceId
 * @param {{ on?: boolean, brightness?: number, channel?: number }} patch
 *   `channel` = endpoint Matter pour un interrupteur multi-gangs (1, 2, …).
 * @returns {Promise<Object>} Statut relu après écriture.
 */
export async function setMatterState(deviceId, patch = {}) {
  const nodeId = nodeIdFor(deviceId);
  if (!('on' in patch) && !('brightness' in patch)) {
    throw new MatterUnavailableError('Rien à envoyer : body attendu { on } et/ou { brightness }');
  }
  await ensureConnection();
  const node = (await fetchNode(nodeId)) ?? {};
  const endpoint = Number.isInteger(patch.channel) ? patch.channel : primaryEndpoint(node);

  if (typeof patch.on === 'boolean') {
    await send('write_attribute', {
      node_id: nodeId,
      attribute_path: `${endpoint}/${MATTER_CLUSTER.ON_OFF}/${MATTER_ATTR.ON_OFF}`,
      value: patch.on,
    });
  }

  if (patch.brightness != null) {
    const level = percentToLevel(patch.brightness);
    if (level == null) throw new MatterUnavailableError(`Intensité invalide : ${patch.brightness}`);
    await send('write_attribute', {
      node_id: nodeId,
      attribute_path: `${endpoint}/${MATTER_CLUSTER.LEVEL_CONTROL}/${MATTER_ATTR.CURRENT_LEVEL}`,
      value: level,
    });
  }

  // Relecture immédiate : évite un retour d'état périmé juste après l'action.
  await refreshAttribute(nodeId, `${endpoint}/${MATTER_CLUSTER.ON_OFF}/${MATTER_ATTR.ON_OFF}`);
  if (patch.brightness != null) {
    await refreshAttribute(nodeId, `${endpoint}/${MATTER_CLUSTER.LEVEL_CONTROL}/${MATTER_ATTR.CURRENT_LEVEL}`);
  }
  await refreshAttribute(nodeId, `${endpoint}/${MATTER_CLUSTER.ELECTRICAL_POWER}/${MATTER_ATTR.ACTIVE_POWER}`);
  await refreshAttribute(
    nodeId,
    `${endpoint}/${MATTER_CLUSTER.ELECTRICAL_ENERGY}/${MATTER_ATTR.CUMULATIVE_ENERGY_IMPORTED}`
  );

  return getMatterNodeStatus(deviceId);
}

/**
 * Appaire un appareil avec le code du QR (ou code manuel 11 chiffres).
 * Les identifiants WiFi servent au commissioning BLE d'un appareil neuf ;
 * à défaut, on retombe sur MATTER_WIFI_SSID / MATTER_WIFI_PASSWORD du .env.
 * @param {{ code: string, ssid?: string, password?: string }} options
 * @returns {Promise<{ nodeId: number }>}
 */
export async function commissionMatterDevice({ code, ssid, password } = {}) {
  const pairingCode = String(code ?? '').trim();
  if (!pairingCode) {
    throw new MatterUnavailableError('Code d’appairage manquant (QR ou code à 11 chiffres)');
  }
  const networkSsid = ssid?.trim() || process.env.MATTER_WIFI_SSID?.trim() || '';
  const networkPassword = password ?? process.env.MATTER_WIFI_PASSWORD ?? '';

  await ensureConnection();

  if (networkSsid) {
    await send('set_wifi_credentials', {
      ssid: networkSsid,
      credentials: networkPassword,
    });
  }

  const result = await send(
    'commission_with_code',
    { code: pairingCode, network_only: Boolean(networkSsid) },
    COMMISSION_TIMEOUT_MS
  );

  // Le serveur Matter renvoie le nœud complet ({ node_id, … }), pas son seul numéro.
  return { nodeId: Number(result?.node_id ?? result) };
}

/**
 * Ouvre une fenêtre d'appairage multi-admin : renvoie le code à saisir dans
 * Alexa (Appareil → Autres assistants et applis → Add Another).
 * @param {string} deviceId
 * @param {number} [timeoutSeconds=900]
 * @returns {Promise<{ code: string|null, timeout: number }>}
 */
export async function openMatterPairingWindow(deviceId, timeoutSeconds = 900) {
  const nodeId = nodeIdFor(deviceId);
  await ensureConnection();
  const timeout = Number.isFinite(timeoutSeconds) ? Math.max(60, Math.min(3600, timeoutSeconds)) : 900;
  const result = await send('open_commissioning_window', { node_id: nodeId, timeout }, 30000);
  return { code: result?.code ?? result?.pairing_code ?? null, timeout };
}

/** Retire un appareil du fabric Orion (le device reste dans les autres écosystèmes). */
export async function removeMatterNode(deviceId) {
  const nodeId = nodeIdFor(deviceId);
  await ensureConnection();
  await send('remove_node', { node_id: nodeId }, 30000);
  nodes.delete(nodeId);
  return { nodeId, removed: true };
}
