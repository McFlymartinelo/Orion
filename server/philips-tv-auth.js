// Appairage one-shot de la TV Philips (API jointSPACE, code PIN).
//
// Usage : npm run tv:auth
//
// La TV doit être allumée et sur le même réseau que la machine Orion. Le script
// déclenche l'affichage d'un code PIN sur l'écran, puis enregistre les
// identifiants dans server/.philips-tv-token.json (ou ORION_DATA_DIR en Docker).

import 'dotenv/config';
import { stdin as input, stdout as output } from 'node:process';
import readline from 'node:readline/promises';
import {
  getPhilipsTvStorePath,
  getSystemInfo,
  pairGrant,
  pairRequest,
} from './philipsTvClient.js';

const rl = readline.createInterface({ input, output });

try {
  console.log('Recherche de la TV Philips sur le réseau…');
  const system = await getSystemInfo();
  console.log(`TV détectée : ${system?.name || 'inconnue'}`);
  console.log('Regarde la TV : un code PIN à 4 chiffres va s’afficher.\n');

  const state = await pairRequest({ deviceName: 'Orion', appId: 'orion', appName: 'Orion' });
  const pin = (await rl.question('Code PIN affiché sur la TV : ')).trim();
  const credentials = await pairGrant(state, pin);

  console.log('\n✅ Appairage réussi.');
  console.log(`   Utilisateur : ${credentials.username}`);
  console.log(`   Identifiants enregistrés dans ${getPhilipsTvStorePath()}`);
  console.log('\nTu peux maintenant piloter la TV depuis Orion (npm run dev:full).');
} catch (err) {
  console.error(`\n❌ Appairage impossible : ${err.message}`);
  if (err.errorId === 'INVALID_PIN') {
    console.error('   Le code PIN est incorrect ou a expiré. Relance `npm run tv:auth`.');
  } else if (err.errorId === 'ACCESS_DENIED') {
    console.error('   La demande a été refusée sur la TV.');
  }
  process.exitCode = 1;
} finally {
  rl.close();
}
