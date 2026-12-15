// Transport HTTP(S) bas niveau vers la TV Philips.

import http from 'node:http';
import https from 'node:https';
import { loadConfig, env } from './config.js';
import { PhilipsTvUnavailableError } from './errors.js';

const REQUEST_TIMEOUT_MS = 6000;

// La TV répond sur 1926 (HTTPS) et 1925 (HTTP). On privilégie HTTPS, avec repli
// automatique sur HTTP si le port sécurisé est fermé (firmware plus ancien).
let transport = {
  scheme: env('PHILIPS_TV_SCHEME', 'https') === 'http' ? 'http' : 'https',
  port: Number(env('PHILIPS_TV_PORT', '1926')) || 1926,
};

function fallbackTransport() {
  return transport.scheme === 'https'
    ? { scheme: 'http', port: 1925 }
    : { scheme: 'https', port: 1926 };
}

function rawRequest({ scheme, port, uri, method, body, authHeader }) {
  return new Promise((resolve, reject) => {
    const lib = scheme === 'https' ? https : http;
    const payload = body === undefined || body === null ? null : JSON.stringify(body);
    const { host } = loadConfig();
    if (!host) {
      reject(
        new PhilipsTvUnavailableError(
          'Renseigne PHILIPS_TV_HOST dans .env (adresse IP de la TV Philips).'
        )
      );
      return;
    }
    if (process.env.PHILIPS_TV_DEBUG) {
      // Le contenu de `unicode` peut être un mot de passe : jamais dans les logs.
      const debugBody =
        body && typeof body === 'object' && 'unicode' in body
          ? { ...body, unicode: '[masqué]' }
          : body;
      console.error(
        '[tv:debug:req]',
        JSON.stringify({ host, port, path: uri, method, body: debugBody })
      );
    }

    // Options strictement minimales, comme le `https.get` qui fonctionne sur
    // la TV : pas d'agent, pas d'ALPN, pas de header inutile.
    const headers = {};
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }
    if (authHeader) headers.Authorization = authHeader;

    const options = {
      host,
      port,
      path: uri,
      method,
      rejectUnauthorized: false,
      ...(Object.keys(headers).length ? { headers } : {}),
    };

    const req = lib.request(options, (res) => {
      let text = '';
      res.setEncoding('utf-8');
      res.on('data', (chunk) => {
        text += chunk;
      });
      res.on('end', () => {
        clearTimeout(timer);
        let json = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          json = null;
        }
        resolve({ status: res.statusCode, headers: res.headers, text, json });
      });
    });

    // Timeout purement client : ne modifie pas la requête envoyée à la TV.
    const timer = setTimeout(() => req.destroy(new Error('Délai dépassé')), REQUEST_TIMEOUT_MS);
    req.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    if (payload) req.write(payload);
    req.end();
  });
}

const unavailableFrom = (cause) => {
  const { host } = loadConfig();
  return new PhilipsTvUnavailableError(
    `TV injoignable sur ${host || 'PHILIPS_TV_HOST'} (${cause?.message ?? 'délai dépassé'})`
  );
};

export async function rawWithFallback(uri, options) {
  const call = (candidate) => rawRequest({ ...candidate, ...options, uri });

  try {
    const res = await call(transport);
    if (process.env.PHILIPS_TV_DEBUG) {
      console.error('[tv:debug]', transport.scheme, transport.port, options.method, uri, '→', res.status);
    }
    return res;
  } catch (err) {
    // On ne bascule de port que si celui-ci est fermé (ECONNREFUSED). Un
    // timeout ou EHOSTUNREACH signifie que la TV est éteinte/injoignable :
    // basculer ne servirait à rien et masquerait la vraie cause.
    if (err?.code !== 'ECONNREFUSED') throw unavailableFrom(err);

    const previous = transport;
    const next = fallbackTransport();
    try {
      const res = await call(next);
      // Sur les TV Titan OS, le port 1925 répond mais refuse les endpoints
      // authentifiés (403). Ne mémorise pas ce transport : force HTTPS.
      if (res.status === 403) {
        transport = previous;
        throw new PhilipsTvUnavailableError(
          'La TV refuse les commandes en HTTP (403). Force PHILIPS_TV_SCHEME=https et PHILIPS_TV_PORT=1926.',
          { status: 403 }
        );
      }
      // Mémorise le transport qui fonctionne pour les prochaines requêtes.
      transport = next;
      return res;
    } catch (fallbackErr) {
      transport = previous;
      if (fallbackErr instanceof PhilipsTvUnavailableError) throw fallbackErr;
      throw unavailableFrom(fallbackErr);
    }
  }
}
