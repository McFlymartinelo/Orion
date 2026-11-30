// Appairage one-shot de la clim Midea (PortaSplit).
//
// 1. Renseigne dans .env :
//      MIDEA_HOST=192.168.1.125
//      MIDEA_ACCOUNT=ton-email@exemple.fr
//      MIDEA_PASSWORD=ton-mot-de-passe
//      MIDEA_REGION=DE        # EU = DE côté Midea
//      MIDEA_APP=smarthome    # ou nethome / auto
// 2. Ferme l'app SmartHome (une seule connexion locale à la fois).
// 3. Lance : npm run midea:auth
//
// Le token/key est écrit dans server/.midea-token.json (ou ORION_DATA_DIR en
// Docker). Tu peux ensuite retirer MIDEA_PASSWORD du .env : il n'est plus utile.

import {
  authenticateMidea,
  getMideaStorePath,
  hasMideaCredentials,
  MideaUnavailableError,
} from './mideaClient.js';

try {
  console.log('[midea] Découverte et appairage de la clim…');
  console.log('[midea] Pense à fermer l’app SmartHome/MSmartHome pendant l’opération.');

  const result = await authenticateMidea();

  console.log('');
  console.log('[midea] Appairage réussi.');
  console.log(`  Nom       : ${result.name ?? '—'}`);
  console.log(`  IP        : ${result.host}:${result.port}`);
  console.log(`  Device ID : ${result.id}`);
  console.log(`  SN        : ${result.sn ?? '—'}`);
  console.log(`  App/cloud : ${result.app} (${result.region})`);
  console.log('  Token/key : ok (stockés)');
  console.log(`  Fichier   : ${getMideaStorePath()}`);
  console.log('');
  console.log(
    `  État      : ${result.status.on ? 'allumée' : 'éteinte'}, ` +
      `${result.status.targetTemp ?? '—'}°C cible, ` +
      `${result.status.currentTemp ?? '—'}°C ambiant, ` +
      `mode ${result.status.mode ?? '—'}, ventilation ${result.status.fanSpeed ?? '—'}/3`
  );
  console.log('');
  console.log('[midea] Tu peux maintenant démarrer Orion (npm run dev:full ou docker compose up).');
} catch (err) {
  const message = err instanceof MideaUnavailableError ? err.message : err.message || String(err);
  console.error('');
  console.error(`[midea] Échec : ${message}`);
  if (err?.stack && !(err instanceof MideaUnavailableError)) {
    console.error(err.stack.split('\n').slice(0, 6).join('\n'));
  }
  if (!hasMideaCredentials()) {
    console.error('[midea] Vérifie MIDEA_ACCOUNT / MIDEA_PASSWORD / MIDEA_HOST dans .env.');
  }
  process.exitCode = 1;
}
