// Hub Server-Sent Events (SSE) : le serveur pousse les changements d'état aux
// navigateurs connectés pour éviter de tout interroger au polling.
// Le flux est volontairement unidirectionnel (serveur → client) : les
// commandes continuent de passer par les routes REST existantes.

const clients = new Set();
const HEARTBEAT_MS = 25_000;

function writeEvent(res, event, data) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    return true;
  } catch {
    clients.delete(res);
    return false;
  }
}

/**
 * Diffuse un événement à tous les clients SSE connectés.
 * @param {string} event Nom d'événement (`state`, `schedules`, `notifications`, `config`…).
 * @param {Object} data Charge utile sérialisable en JSON.
 */
export function broadcast(event, data) {
  for (const res of clients) writeEvent(res, event, data);
}

/** Nombre de clients SSE actuellement connectés (diagnostic / tests). */
export function getSseClientCount() {
  return clients.size;
}

/**
 * Enregistre la route `GET /api/events`.
 * @param {import('express').Express} app
 */
export function registerEventsRoute(app) {
  app.get('/api/events', (req, res) => {
    res.status(200);
    res.set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();
    res.write('retry: 3000\n\n');
    res.write(`event: hello\ndata: ${JSON.stringify({ at: Date.now() })}\n\n`);

    clients.add(res);
    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clients.delete(res);
      }
    }, HEARTBEAT_MS);
    heartbeat.unref?.();

    const cleanup = () => {
      clearInterval(heartbeat);
      clients.delete(res);
    };
    req.on('close', cleanup);
    req.on('error', cleanup);
  });
}

const RESOURCE_RE = /^\/api\/([^/?#]+)/;

/**
 * Middleware Express : après toute mutation réussie (`PUT`/`POST`/`DELETE`),
 * diffuse un événement `state` avec la ressource concernée (`hue`, `kasa`…).
 * Les clients rechargent alors uniquement l'intégration modifiée.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function broadcastStateMiddleware(req, res, next) {
  if (req.method !== 'PUT' && req.method !== 'POST' && req.method !== 'DELETE') {
    return next();
  }
  res.on('finish', () => {
    if (res.statusCode >= 400) return;
    const match = RESOURCE_RE.exec(req.originalUrl || req.url || '');
    if (!match) return;
    const resource = match[1];
    if (resource === 'events') return;
    broadcast('state', { resource, at: Date.now() });
  });
  return next();
}
