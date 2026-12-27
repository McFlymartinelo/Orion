import { expect, test } from '@playwright/test';
import { brancherFauxServeur } from './faux-serveur';

// Notifications : cloche, bandeau, liste, réglages et veille, avec un serveur simulé.
const MAINTENANT = new Date(2026, 11, 23, 20, 42).getTime();
const MIN = 60_000;
const alerte = (sujet, minutes, plus) => ({
  id: `${sujet}@1`, sujet, reglage: 'air', type: 'climate', severity: 'warning', message: '', conseil: '',
  ponctuelle: false, debut: MAINTENANT - minutes * MIN, alerteA: MAINTENANT - minutes * MIN,
  fin: null, resolue: false, rappelA: null, ...plus,
});
const PANNE = alerte('panne-yeelight-sejour', 0, {
  reglage: 'panne', type: 'system', title: 'Yeelight Séjour ne répond plus', message: 'Sans réponse depuis 10 min.',
});
const CRITIQUE = alerte('co2', 0, {
  severity: 'critical', title: 'CO₂ critique', message: '1 430 ppm mesurés à la maison.', conseil: 'Ouvrez une fenêtre.',
});
const PASSEES = [
  alerte('energy', 78, { reglage: 'conso', type: 'energy', title: 'Surconsommation', message: '2 640 W mesurés.', fin: MAINTENANT - 61 * MIN, resolue: true }),
  alerte('co2', 150, { id: 'co2@0', title: 'CO₂ élevé', message: '1 060 ppm mesurés à la maison.', fin: MAINTENANT - 127 * MIN, resolue: true }),
  alerte('feu', 282, { reglage: 'clim', type: 'heating', severity: 'info', ponctuelle: true, title: 'Chauffage démarré', message: 'Consigne 21°. Programme de 16:00.', fin: MAINTENANT - 270 * MIN }),
];

async function ouvrir(page, journal, reglagesPage = {}) {
  const erreurs = [];
  page.on('pageerror', (err) => erreurs.push(err.message));
  await page.clock.setSystemTime(MAINTENANT);
  const serveur = await brancherFauxServeur(page);
  serveur.etat.notifications.journal = journal;
  await page.addInitScript((plus) => {
    localStorage.setItem(
      'orion-layout-v1',
      JSON.stringify({ state: { newInterface: true, ...plus }, version: 5 })
    );
  }, reglagesPage);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Séjour et cuisine allumés');
  const passer = page.getByRole('button', { name: 'Continuer sans plein écran' });
  if (await passer.isVisible().catch(() => false)) await passer.click();
  serveur.commandes.length = 0;
  return { ...serveur, erreurs };
}
const bouton = (page, name) => page.getByRole('button', { name, exact: true });

test('bandeau, cloche et liste', async ({ page }, info) => {
  const { erreurs } = await ouvrir(page, [PANNE, ...PASSEES]);
  const bandeau = page.getByRole('status').filter({ hasText: 'Yeelight Séjour' });
  await expect(bandeau).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: info.outputPath('bandeau.png') });
  await bouton(page, 'Voir').click();
  await expect(bandeau).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Séjour');
  if (info.project.name === 'tablette') {
    await page.goto('/');
    await bouton(page, 'Continuer sans plein écran').click();
  } else await page.goBack();
  await bouton(page, 'Notifications, 1 en cours').click();
  await expect(page.getByRole('heading', { name: 'En cours' })).toBeVisible();
  await expect(page.getByText('Retour à la normale à 19:41.')).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath('liste.png') });

  if (info.project.name === 'tablette') {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  } else {
    await bouton(page, 'Régler les notifications').click();
    await expect(page.getByRole('switch', { name: 'Surconsommation' })).toBeEnabled();
    await page.screenshot({ path: info.outputPath('reglages.png') });
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Notifications');
    await page.goBack();
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Séjour et cuisine allumés');
  await expect(bouton(page, 'Notifications, 1 en cours')).toBeVisible();
  await expect(bandeau).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('cloche.png') });
  expect(erreurs).toEqual([]);
});

test('humidité et froid dans la liste', async ({ page }, info) => {
  const { erreurs } = await ouvrir(page, [
    alerte('humidite', 5, { title: 'Humidité élevée', message: '71 % d’humidité à la maison.', conseil: 'Aérez 10 minutes.' }),
    alerte('froid', 9, { title: 'Intérieur frais', message: '15,8° à l’intérieur.', conseil: 'Pensez au chauffage.' }),
  ]);
  await bouton(page, 'Notifications, 2 en cours').click();
  await expect(page.getByText('15,8° à l’intérieur. Pensez au chauffage.')).toBeVisible();
  await expect(page.getByText('71 % d’humidité à la maison. Aérez 10 minutes.')).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('air.png') });
  expect(erreurs).toEqual([]);
});

test('le bandeau ordinaire s’efface, l’urgent reste et se reporte', async ({ page }, info) => {
  const { commandes, erreurs } = await ouvrir(page, [CRITIQUE, PANNE]);
  const urgent = page.getByRole('alert').filter({ hasText: 'CO₂ critique' });
  await expect(urgent).toContainText('Ouvrez une fenêtre.');
  await page.waitForTimeout(11_000);
  await expect(urgent).toBeVisible();
  await page.screenshot({ path: info.outputPath('urgent.png') });
  await bouton(page, 'Rappeler dans 30 min').click();
  await expect(urgent).toHaveCount(0);
  expect(commandes).toEqual([{ chemin: 'notifications/rappel', corps: { id: 'co2@1', minutes: 30 } }]);

  const ordinaire = page.getByRole('status').filter({ hasText: 'Yeelight Séjour' });
  await expect(ordinaire).toBeVisible();
  await expect(ordinaire).toHaveCount(0, { timeout: 12_000 });
  await bouton(page, 'Notifications, 2 en cours').click();
  await expect(page.getByText('Rappel à 21:12.')).toBeVisible();
  expect(erreurs).toEqual([]);
});

for (const [largeur, hauteur] of [[1280, 800], [1097, 640], [1024, 768]]) {
  test(`le bandeau ne cache aucun bouton en ${largeur} × ${hauteur}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'tablette', 'place du bandeau sur la tablette');
    await page.setViewportSize({ width: largeur, height: hauteur });
    await ouvrir(page, [CRITIQUE]);
    await expect(page.getByRole('alert')).toBeVisible();
    await page.waitForTimeout(1500);
    const caches = await page.evaluate(() => {
      const b = document.querySelector('.r-bandeau').getBoundingClientRect();
      return [...document.querySelectorAll('.refonte button')]
        .filter((x) => !x.closest('.r-bandeau'))
        .filter((x) => {
          const c = x.getBoundingClientRect();
          return c.width && c.left < b.right && c.right > b.left && c.top < b.bottom && c.bottom > b.top;
        })
        .map((x) => x.getAttribute('aria-label') ?? x.textContent);
    });
    await page.screenshot({ path: info.outputPath('place.png') });
    expect(caches).toEqual([]);
  });
}

test('téléphone : Plus mène aux notifications et aux commandes', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone', 'onglet Plus');
  await ouvrir(page, [PANNE]);
  await bouton(page, 'Plus').click();
  await page.screenshot({ path: info.outputPath('plus.png') });
  await page.getByRole('button', { name: /^Commandes d’aujourd’hui/ }).click();
  await expect(page.getByText('Rien n’a été commandé depuis ce téléphone.')).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: /^Notifications.*Yeelight Séjour/ }).click();
  await expect(page.getByRole('heading', { name: 'En cours' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plus');
});

test('réglages : familles et calme de nuit', async ({ page }, info) => {
  const { commandes } = await ouvrir(page, []);
  if (info.project.name === 'tablette') await bouton(page, 'Réglages').click();
  else {
    await bouton(page, 'Notifications').click();
    await expect(page.getByText('Tout va bien, rien en cours.')).toBeVisible();
    await bouton(page, 'Régler les notifications').click();
  }
  await page.getByLabel('Début du calme').fill('22:30');
  await page.getByLabel('Fin du calme').fill('06:45');
  await page.screenshot({ path: info.outputPath('heures.png') });
  await page.getByRole('switch', { name: 'Calme la nuit' }).click();
  await expect(page.getByLabel('Début du calme')).toHaveCount(0);
  await page.getByRole('switch', { name: 'Surconsommation' }).click();
  await expect.poll(() => commandes.map((c) => c.corps)).toEqual([
    { nuitDebut: '22:30' },
    { nuitFin: '06:45' },
    { nuit: false },
    { conso: false },
  ]);
  await bouton(page, 'Envoyer un test').click();
  await expect(page.getByText('Notification de test envoyée.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('reglages.png') });
});

test('veille : seule l’urgence s’affiche, « Voir » réveille Orion', async ({ page }, info) => {
  test.skip(info.project.name !== 'tablette', 'le bouton Veille est sur la tablette');
  const { erreurs } = await ouvrir(page, [CRITIQUE, PANNE]);
  await bouton(page, 'Veille').click();
  const veille = page.locator('.r-veille');
  await expect(veille.getByRole('alert')).toContainText('CO₂ critique');
  await page.waitForTimeout(900);
  await page.screenshot({ path: info.outputPath('veille.png') });
  await veille.getByRole('button', { name: 'Voir' }).click();
  await expect(veille).toHaveCount(0);
  await expect(bouton(page, 'Confort')).toHaveAttribute('aria-current', 'page');
  expect(erreurs).toEqual([]);
});
