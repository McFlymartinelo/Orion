// Client Philips TV local — API JointSpace v6 (port 1926 HTTPS / 1925 HTTP).
//
// La TV 65OLED760/12 (plateforme Linux Philips) expose l'API jointSPACE avec un
// appairage par code PIN (digest_auth_pairing). Une fois appairée, toutes les
// commandes passent en local, sans cloud :
//   - touches (D-pad, Standby…), volume, saisie de texte, navigation web ;
//   - Ambilight (marche/arrêt, mode, couleur fixe) ;
//   - lecture d'état (veille, volume, source active).
//
// L'appairage se fait une seule fois via `npm run tv:auth`. Les identifiants
// (device id + auth_key) sont persistés dans server/.philips-tv-token.json
// (ou ORION_DATA_DIR en Docker), comme pour Hue / Midea.
//
// Références : home-assistant/core (integration philips_js) et
// elupus/ha-philipsjs, qui implémentent le même protocole.
//
// Ce fichier est une façade fine : l'implémentation est découpée dans
// `server/philipsTv/` (config, transport, digest, wol, pairing, état, commandes).

import 'dotenv/config';

export { PhilipsTvUnavailableError, PhilipsTvPairingError } from './philipsTv/errors.js';
export {
  getPhilipsTvStorePath,
  isPhilipsTvConfigured,
} from './philipsTv/config.js';
export { getSystemInfo, pairRequest, pairGrant } from './philipsTv/pairing.js';
export { getStatus } from './philipsTv/state.js';
export {
  TV_KEYS,
  sendKey,
  sendText,
  setPower,
  setVolume,
  setSource,
  browse,
  setAmbilight,
  listSources,
} from './philipsTv/commands.js';
