// Wake-on-LAN : résolution de la MAC et envoi du paquet magique.

import { execFile } from 'node:child_process';
import dgram from 'node:dgram';
import { promisify } from 'node:util';
import { env, readStore, patchStore } from './config.js';
import { PhilipsTvUnavailableError } from './errors.js';

const execFileAsync = promisify(execFile);

function normalizeMac(mac) {
  return String(mac || '').replace(/[^0-9a-f]/gi, '').toLowerCase();
}

export async function resolveMac(host) {
  const configured = normalizeMac(env('PHILIPS_TV_MAC') || readStore()?.mac);
  if (configured.length === 12) return configured;

  // Repli : lecture de la table ARP locale (utile en dev sur le même LAN).
  try {
    const args = process.platform === 'win32' ? ['-a', host] : ['-n', host];
    const { stdout } = await execFileAsync('arp', args, { timeout: 3000 });
    const match = stdout.match(/([0-9a-f]{2}[:-]){5}[0-9a-f]{2}/i);
    if (match) {
      const mac = normalizeMac(match[0]);
      patchStore({ mac });
      return mac;
    }
  } catch {
    // pas d'ARP disponible (souvent en Docker) : on continue sans MAC.
  }
  return '';
}

export function sendMagicPacket(mac, host) {
  const hex = normalizeMac(mac);
  if (hex.length !== 12) {
    throw new PhilipsTvUnavailableError(
      'Adresse MAC inconnue — renseigne PHILIPS_TV_MAC dans .env pour l’allumage WoL'
    );
  }

  const packet = Buffer.alloc(6 + 16 * 6, 0xff);
  for (let i = 0; i < 16; i += 1) {
    Buffer.from(hex, 'hex').copy(packet, 6 + i * 6);
  }

  // Broadcast + unicast : certains routeurs/AP bloquent le broadcast dirigé,
  // et la TV en veille réseau répond parfois mieux à un paquet unicast.
  const destinations = ['255.255.255.255', host.replace(/\.\d+$/, '.255'), host].filter(
    (address, index, list) => address && list.indexOf(address) === index
  );
  const ports = [9, 7];
  const targets = destinations.flatMap((address) => ports.map((port) => ({ address, port })));

  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket('udp4');
    let pending = targets.length;
    let failed = false;

    const finish = (err) => {
      if (failed) return;
      if (err) {
        failed = true;
        socket.close();
        reject(err);
        return;
      }
      pending -= 1;
      if (pending === 0) {
        socket.close();
        resolve();
      }
    };

    socket.once('error', (err) => finish(err));
    socket.bind(() => {
      try {
        socket.setBroadcast(true);
      } catch (err) {
        finish(err);
        return;
      }
      for (const { address, port } of targets) {
        socket.send(packet, 0, packet.length, port, address, (err) => finish(err));
      }
    });
  });
}
