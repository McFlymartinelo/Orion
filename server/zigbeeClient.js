// Client Zigbee (Zigbee2MQTT via MQTT) — têtes thermostatiques TRVZB et capteurs.
// Orion ne parle pas Zigbee directement : Zigbee2MQTT (sur la box maison) fait
// le pont radio et publie un état JSON par appareil.
//
// Mapping deviceId Orion → nom Zigbee2MQTT via ZIGBEE_DEVICES dans .env
// Ex. : ZIGBEE_DEVICES=trv-chambre1:trv_chambre1,trv-chambre2:trv_chambre2
// Mapping pièce Orion → nom Zigbee2MQTT via ZIGBEE_SENSORS dans .env
// Ex. : ZIGBEE_SENSORS=sejour:capteur_sejour,chambre1:capteur_chambre1
//
// Sujets utilisés :
//   zigbee2mqtt/<nom>            état publié par Z2M
//   zigbee2mqtt/<nom>/set        commandes
//   zigbee2mqtt/bridge/state     online / offline

import 'dotenv/config';
import mqtt from 'mqtt';
import { broadcast } from './events.js';

const CONNECT_TIMEOUT_MS = 8000;
const STATE_TIMEOUT_MS = 4000;
const DEFAULT_URL = 'mqtt://127.0.0.1:1883';
const DEFAULT_BASE_TOPIC = 'zigbee2mqtt';

export class ZigbeeUnavailableError extends Error {}

function parseMapping(raw) {
  const map = new Map();
  if (!raw?.trim()) return map;
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(':');
    if (colon <= 0) continue;
    const id = trimmed.slice(0, colon).trim();
    const name = trimmed.slice(colon + 1).trim().replace(/\/+$/, '');
    if (id && name) map.set(id, name);
  }
  return map;
}

/** Parse "id:nomZ2M,id2:nom2" → Map<id, nom>. */
export function parseZigbeeDevices(raw = process.env.ZIGBEE_DEVICES) {
  return parseMapping(raw);
}

/** Parse "pièce:nomZ2M,pièce2:nom2" → Map<pièce, nom>. */
export function parseZigbeeSensors(raw = process.env.ZIGBEE_SENSORS) {
  return parseMapping(raw);
}

export function isZigbeeConfigured() {
  return parseZigbeeDevices().size > 0 || parseZigbeeSensors().size > 0;
}

export function getMqttUrl() {
  return process.env.MQTT_URL?.trim() || DEFAULT_URL;
}

function baseTopic() {
  return process.env.ZIGBEE2MQTT_BASE_TOPIC?.trim() || DEFAULT_BASE_TOPIC;
}

function asNumber(value) {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Consigne 16,5 → 16.5 ; bornée 4-35 °C avec un pas de 0,5. */
export function roundSetpoint(value) {
  const n = asNumber(value);
  if (n == null) return null;
  return clamp(Math.round(n * 2) / 2, 4, 35);
}

function normalizeMode(mode) {
  if (mode === true) return 'heat';
  if (mode === false) return 'off';
  const value = String(mode ?? '').toLowerCase();
  if (['off', 'heat', 'auto', 'cool'].includes(value)) return value;
  return null;
}

/**
 * Convertit un état Zigbee2MQTT (TRVZB ou thermostat générique) en statut Orion.
 * @param {Object} state Payload JSON de `zigbee2mqtt/<nom>`.
 * @param {{ id?: string, name?: string }} [options]
 * @returns {Object|null}
 */
export function normalizeZigbeeDevice(state, { id, name } = {}) {
  if (!state || typeof state !== 'object') return null;

  let mode = normalizeMode(state.system_mode);
  if (!mode && (state.state === 'ON' || state.state === 'OFF')) {
    mode = state.state === 'ON' ? 'heat' : 'off';
  }

  const linkQuality = asNumber(state.linkquality);
  return {
    id: id ?? name ?? 'zigbee',
    name: name ?? state.friendly_name ?? id ?? 'Zigbee',
    available: linkQuality == null ? true : linkQuality > 0,
    on: mode ? mode !== 'off' : null,
    mode,
    targetTemp: asNumber(state.occupied_heating_setpoint ?? state.current_heating_setpoint),
    currentTemp: asNumber(state.local_temperature ?? state.current_temperature),
    valveOpening: asNumber(state.valve_opening_degree ?? state.position),
    battery: asNumber(state.battery),
    childLock: state.child_lock === 'LOCK',
    openWindow: state.open_window === 'ON',
    runningState: state.running_state ?? null,
    externalTemp: asNumber(state.external_temperature_input),
    temperatureSource: state.temperature_sensor_select ?? null,
    hasExternalSensor:
      'external_temperature_input' in state || 'temperature_sensor_select' in state,
  };
}

/**
 * Convertit un état Zigbee2MQTT de capteur (SNZB-02D, SNZB-02P, autre
 * thermomètre/hygromètre) en mesure Orion.
 * @param {Object} state Payload JSON de `zigbee2mqtt/<nom>`.
 * @param {{ room?: string, name?: string }} [options]
 * @returns {Object|null}
 */
export function normalizeZigbeeSensor(state, { room, name } = {}) {
  if (!state || typeof state !== 'object') return null;

  const linkQuality = asNumber(state.linkquality);
  return {
    room: room ?? name ?? 'zigbee',
    name: name ?? state.friendly_name ?? room ?? 'Zigbee',
    temperature: asNumber(state.temperature ?? state.local_temperature),
    humidity: asNumber(state.humidity),
    battery: asNumber(state.battery),
    voltage: asNumber(state.voltage),
    linkQuality,
    available: linkQuality == null ? true : linkQuality > 0,
  };
}

/**
 * Traduit un patch Orion en commande Zigbee2MQTT (`/set`).
 * @param {{ on?: boolean, mode?: string, targetTemp?: number, externalTemp?: number,
 *   temperatureSource?: string, childLock?: boolean, openWindow?: boolean }} patch
 * @returns {Object}
 */
export function buildZigbeeCommand(patch = {}) {
  const command = {};

  if (typeof patch.on === 'boolean') command.system_mode = patch.on ? 'heat' : 'off';
  const mode = normalizeMode(patch.mode);
  if (mode) command.system_mode = mode;

  if (patch.targetTemp != null) {
    const target = roundSetpoint(patch.targetTemp);
    if (target == null) throw new ZigbeeUnavailableError(`Consigne invalide : ${patch.targetTemp}`);
    command.occupied_heating_setpoint = target;
  }

  if (patch.externalTemp != null) {
    const external = asNumber(patch.externalTemp);
    if (external == null) throw new ZigbeeUnavailableError('Température externe invalide');
    command.external_temperature_input = clamp(Math.round(external * 10) / 10, 0, 99.9);
  }

  if (patch.temperatureSource) {
    const source = String(patch.temperatureSource);
    if (!['local_temperature', 'remote_temperature'].includes(source)) {
      throw new ZigbeeUnavailableError(`Source de température inconnue : ${source}`);
    }
    command.temperature_sensor_select = source;
  }

  if (patch.childLock != null) command.child_lock = patch.childLock ? 'LOCK' : 'UNLOCK';
  if (patch.openWindow != null) command.open_window = patch.openWindow ? 'ON' : 'OFF';

  return command;
}

// ── État de la connexion ─────────────────────────────────────────────────────

let client = null;
let connecting = null;
let connected = false;
let bridgeOnline = null;
const states = new Map(); // nom Z2M → dernier état JSON
const stateSeenAt = new Map(); // nom Z2M → horodatage du dernier message reçu
const waiters = new Map(); // nom Z2M → [{ resolve, timer, predicate }]
let lastError = null;
let broadcastTimer = null;

// Les capteurs publient plusieurs messages rapprochés (température, humidité,
// pile) : on regroupe la notification SSE pour n'en envoyer qu'une.
function scheduleZigbeeBroadcast() {
  if (broadcastTimer) return;
  broadcastTimer = setTimeout(() => {
    broadcastTimer = null;
    broadcast('state', { resource: 'zigbee', at: Date.now() });
  }, 300);
  broadcastTimer.unref?.();
}

function topicFor(name, suffix = '') {
  return `${baseTopic()}/${name}${suffix}`;
}

function resolveWaiters(name, state) {
  const list = waiters.get(name);
  if (!list?.length) return;
  const remaining = [];
  for (const waiter of list) {
    if (waiter.predicate(state)) {
      clearTimeout(waiter.timer);
      waiter.resolve(state);
    } else {
      remaining.push(waiter);
    }
  }
  if (remaining.length) waiters.set(name, remaining);
  else waiters.delete(name);
}

function handleMessage(topic, payload) {
  const text = payload.toString();
  if (topic === `${baseTopic()}/bridge/state`) {
    bridgeOnline = text === 'online';
    return;
  }

  const prefix = `${baseTopic()}/`;
  if (!topic.startsWith(prefix)) return;
  const name = topic.slice(prefix.length);
  if (!name || name.includes('/')) return; // ignore /set, /availability…
  let state;
  try {
    state = JSON.parse(text);
  } catch {
    return;
  }
  states.set(name, state);
  stateSeenAt.set(name, Date.now());
  resolveWaiters(name, state);
  scheduleZigbeeBroadcast();
}

/** Ouvre la connexion MQTT (idempotent). */
export async function ensureZigbeeConnection() {
  if (connected && client) return;
  if (connecting) return connecting;

  connecting = new Promise((resolve, reject) => {
    const url = getMqttUrl();
    const mqttClient = mqtt.connect(url, {
      username: process.env.MQTT_USERNAME?.trim() || undefined,
      password: process.env.MQTT_PASSWORD || undefined,
      reconnectPeriod: 3000,
      connectTimeout: CONNECT_TIMEOUT_MS,
      clientId: `orion-${Math.random().toString(16).slice(2, 8)}`,
    });
    client = mqttClient;

    const timer = setTimeout(() => {
      mqttClient.end(true);
      client = null;
      reject(new ZigbeeUnavailableError(`Broker MQTT injoignable (${url})`));
    }, CONNECT_TIMEOUT_MS);

    mqttClient.once('connect', () => {
      clearTimeout(timer);
      connected = true;
      lastError = null;
      mqttClient.subscribe(`${baseTopic()}/bridge/state`, { qos: 0 });
      const names = new Set([
        ...parseZigbeeDevices().values(),
        ...parseZigbeeSensors().values(),
      ]);
      for (const name of names) {
        mqttClient.subscribe(topicFor(name), { qos: 0 });
        // Demande l'état complet : Z2M répond même si le message n'est pas retenu.
        mqttClient.publish(topicFor(name, '/get'), '', { qos: 0 });
      }
      resolve();
    });

    mqttClient.on('message', handleMessage);
    mqttClient.on('error', (err) => {
      lastError = err.message;
    });
    mqttClient.on('close', () => {
      connected = false;
    });
  }).finally(() => {
    connecting = null;
  });

  return connecting;
}

/** Coupe la connexion (tests / arrêt propre). */
export function closeZigbee() {
  if (client) client.end(true);
  client = null;
  connected = false;
  for (const list of waiters.values()) {
    for (const waiter of list) clearTimeout(waiter.timer);
  }
  waiters.clear();
}

export function getZigbeeStatus() {
  return {
    configured: isZigbeeConfigured(),
    connected,
    bridgeOnline,
    url: getMqttUrl(),
    baseTopic: baseTopic(),
    topics: [...states.keys()],
    devices: [...parseZigbeeDevices().keys()],
    sensors: [...parseZigbeeSensors().entries()].map(([room, name]) => ({ room, name })),
    lastError,
  };
}

function nameFor(deviceId) {
  const name = parseZigbeeDevices().get(deviceId);
  if (!name) {
    throw new ZigbeeUnavailableError(
      `Aucun appareil Zigbee pour "${deviceId}" — ajoutez-le dans ZIGBEE_DEVICES (ex. ${deviceId}:trv_chambre1)`
    );
  }
  return name;
}

function waitForState(name, predicate, timeoutMs = STATE_TIMEOUT_MS) {
  const current = states.get(name);
  if (current && predicate(current)) return Promise.resolve(current);

  return new Promise((resolve) => {
    const entry = {
      predicate,
      resolve,
      timer: setTimeout(() => {
        const list = waiters.get(name) ?? [];
        waiters.set(
          name,
          list.filter((item) => item !== entry)
        );
        // On renvoie le dernier état connu plutôt qu'une erreur : la commande
        // est partie, l'appareil peut simplement répondre en différé.
        resolve(states.get(name) ?? null);
      }, timeoutMs),
    };
    waiters.set(name, [...(waiters.get(name) ?? []), entry]);
  });
}

/**
 * Statut d'une tête thermostatique (id Orion).
 * @param {string} deviceId
 * @returns {Promise<Object>}
 */
export async function getZigbeeDeviceStatus(deviceId) {
  const name = nameFor(deviceId);
  await ensureZigbeeConnection();
  let state = states.get(name);
  if (!state) {
    client.publish(topicFor(name, '/get'), '', { qos: 0 });
    state = await waitForState(name, () => true, STATE_TIMEOUT_MS);
  }
  if (!state) {
    throw new ZigbeeUnavailableError(
      `Aucun état publié par Zigbee2MQTT pour "${name}" (nom incorrect ou appareil hors ligne)`
    );
  }
  const status = normalizeZigbeeDevice(state, { id: deviceId, name });
  if (!status) throw new ZigbeeUnavailableError(`État Zigbee illisible pour "${name}"`);
  return status;
}

/** Statuts de tous les appareils listés dans ZIGBEE_DEVICES. */
export async function getAllZigbeeStatuses() {
  const ids = [...parseZigbeeDevices().keys()];
  return Promise.all(
    ids.map(async (id) => {
      try {
        return await getZigbeeDeviceStatus(id);
      } catch (err) {
        return { id, error: err.message };
      }
    })
  );
}

const SENSOR_STATE_TIMEOUT_MS = 2500;

async function readZigbeeSensor(room, name) {
  let state = states.get(name);
  if (!state) {
    // Certains capteurs dorment : on redemande l'état, puis on abandonne vite
    // si aucun message n'arrive (la prochaine synchro réessaiera).
    client?.publish(topicFor(name, '/get'), '', { qos: 0 });
    state = await waitForState(name, () => true, SENSOR_STATE_TIMEOUT_MS);
  }
  if (!state) {
    return {
      room,
      name,
      error: `Aucun état publié par Zigbee2MQTT pour "${name}" (capteur hors ligne ou nom incorrect)`,
    };
  }
  const sensor = normalizeZigbeeSensor(state, { room, name });
  if (!sensor) return { room, name, error: `État Zigbee illisible pour "${name}"` };
  const seenAt = stateSeenAt.get(name);
  return { ...sensor, lastSeen: seenAt ? new Date(seenAt).toISOString() : null };
}

/**
 * Statuts des thermomètres/hygromètres listés dans ZIGBEE_SENSORS.
 * Chaque entrée contient `room`, `name`, `temperature`, `humidity`, `battery`,
 * `linkQuality`, `available`, `lastSeen` — ou `{ room, name, error }`.
 */
export async function getAllZigbeeSensorStatuses() {
  const entries = [...parseZigbeeSensors().entries()];
  if (!entries.length) return [];
  await ensureZigbeeConnection();
  return Promise.all(entries.map(([room, name]) => readZigbeeSensor(room, name)));
}

function publishSet(name, command) {
  if (!connected) throw new ZigbeeUnavailableError('Broker MQTT non connecté');
  client.publish(topicFor(name, '/set'), JSON.stringify(command), { qos: 1 });
}

/**
 * Envoie une commande à une tête (consigne, mode, verrouillage…).
 * @param {string} deviceId
 * @param {Object} patch Voir buildZigbeeCommand.
 * @returns {Promise<Object>} Statut relu après commande.
 */
export async function setZigbeeState(deviceId, patch = {}) {
  const name = nameFor(deviceId);
  const command = buildZigbeeCommand(patch);
  if (!Object.keys(command).length) {
    throw new ZigbeeUnavailableError(
      'Rien à envoyer : body attendu { on | targetTemp | mode | externalTemp | … }'
    );
  }
  await ensureZigbeeConnection();
  publishSet(name, command);

  const expected = {};
  if ('occupied_heating_setpoint' in command) {
    expected.targetTemp = command.occupied_heating_setpoint;
  }
  if ('system_mode' in command) expected.mode = normalizeMode(command.system_mode);
  for (const key of [
    'external_temperature_input',
    'temperature_sensor_select',
    'child_lock',
    'open_window',
  ]) {
    if (key in command) expected[key] = command[key];
  }

  const state = await waitForState(name, (next) => {
    const normalized = normalizeZigbeeDevice(next, { id: deviceId, name }) ?? {};
    if ('targetTemp' in expected && normalized.targetTemp !== expected.targetTemp) return false;
    if ('mode' in expected && normalized.mode !== expected.mode) return false;
    for (const key of Object.keys(expected)) {
      if (key === 'targetTemp' || key === 'mode') continue;
      if (next[key] !== expected[key]) return false;
    }
    return true;
  });

  const status = state ? normalizeZigbeeDevice(state, { id: deviceId, name }) : null;
  return status ?? (await getZigbeeDeviceStatus(deviceId));
}

/**
 * Pousse la température d'un capteur de pièce dans la valve (corrige le biais
 * du radiateur). Le TRVZB bascule alors sur `remote_temperature`.
 * La synchronisation doit être réémise régulièrement (toutes les 30 min).
 * @param {string} deviceId
 * @param {number} temperature °C
 * @param {{ setSource?: boolean }} [options]
 */
export async function setZigbeeExternalTemperature(deviceId, temperature, { setSource = true } = {}) {
  const patch = { externalTemp: temperature };
  if (setSource) patch.temperatureSource = 'remote_temperature';
  return setZigbeeState(deviceId, patch);
}
