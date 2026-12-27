import { expect, test } from '@playwright/test';
import { brancherFauxServeur } from './faux-serveur';

// Veille, départ, réglages et alertes, avec des appareils simulés.
async function ouvrir(page, heure = 20) {
  const erreurs = [];
  page.on('pageerror', (err) => erreurs.push(err.message));
  await page.clock.setSystemTime(new Date(2026, 11, 23, heure, 30));
  const serveur = await brancherFauxServeur(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Séjour et cuisine allumés');
  const passer = page.getByRole('button', { name: 'Continuer sans plein écran' });
  if (await passer.isVisible().catch(() => false)) await passer.click();
  serveur.commandes.length = 0;
  return { ...serveur, erreurs };
}
const bouton = (page, name) => page.getByRole('button', { name, exact: true });

test.describe('Finitions, nouvelle interface', () => {
  test('veille : le toucher réveille sans rien déclencher dessous', async ({ page }, info) => {
    test.skip(info.project.name === 'telephone', 'le bouton Veille est sur la tablette');
    const { commandes, erreurs } = await ouvrir(page);
    await bouton(page, 'Veille').click();
    const veille = page.locator('.r-veille');
    await expect(veille).toHaveCSS('opacity', '1');
    await expect(veille).toContainText('20:30');
    await expect(veille).toContainText('Séjour et cuisine allumés');
    await expect(veille).toContainText('Réveil demain à 7 h 30');
    await expect(veille).toContainText('21,4°');
    await page.waitForTimeout(900);
    const ambiance = await bouton(page, 'Cinéma').boundingBox();
    await page.touchscreen.tap(ambiance.x + 20, ambiance.y + 20);
    await expect(veille).toHaveCount(0);
    expect(commandes).toEqual([]);
    expect(erreurs).toEqual([]);
  });

  test('veille de nuit : fond noir, sans image', async ({ page }, info) => {
    test.skip(info.project.name === 'telephone', 'le bouton Veille est sur la tablette');
    await ouvrir(page, 23);
    await bouton(page, 'Veille').click();
    await expect(page.locator('.r-veille')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    await expect(page.locator('.r-veille img')).toHaveCount(0);
  });

  test('départ depuis les réglages, puis retour', async ({ page }, info) => {
    const { commandes, etat, erreurs } = await ouvrir(page);
    const reglages = async () => {
      if (info.project.name === 'telephone') await bouton(page, 'Plus').click();
      await page.getByRole('button', { name: /^Réglages/ }).click();
    };
    await reglages();
    const absent = page.getByRole('switch', { name: /Mode absent/ });
    await absent.click();
    await expect(page.getByRole('dialog')).toContainText('attend votre retour');
    expect(commandes).toEqual([]);
    await bouton(page, 'Tout couper').click();
    await expect(absent).toHaveAttribute('aria-checked', 'true');
    const prise = () => etat.kasa.find((p) => p.id === 'tplink-clim').on;
    await expect.poll(prise).toBe(false);

    commandes.length = 0;
    await absent.click();
    await expect(absent).toHaveAttribute('aria-checked', 'false');
    // Au retour, seule la prise de la clim est rétablie.
    await expect.poll(prise).toBe(true);
    expect(commandes).toEqual([{ chemin: 'kasa/devices/tplink-clim', corps: { on: true } }]);
    expect(erreurs).toEqual([]);
  });

  test('alertes et écran', async ({ page }, info) => {
    const telephone = info.project.name === 'telephone';
    const { commandes, erreurs } = await ouvrir(page);
    if (telephone) await bouton(page, 'Plus').click();
    await page.getByRole('button', { name: telephone ? /^Notifications/ : /^Réglages/ }).click();
    if (telephone) await bouton(page, 'Régler les notifications').click();
    const chauffage = page.getByRole('switch', { name: 'Chauffage', exact: true });
    await expect(chauffage).toHaveAttribute('aria-checked', 'false');
    await chauffage.click();
    await expect(chauffage).toHaveAttribute('aria-checked', 'true');
    await bouton(page, 'Envoyer un test').click();
    await expect(page.getByText('Notification de test envoyée.')).toBeVisible();
    expect(commandes).toEqual([
      { chemin: 'notifications/reglages', corps: { clim: true } },
      { chemin: 'notifications/test', corps: {} },
    ]);

    if (telephone) {
      await page.goBack();
      await page.goBack();
      await page.getByRole('button', { name: /^Réglages/ }).click();
    }
    await page.getByLabel('Mise en veille').selectOption({ label: 'Après 10 min' });
    await page.getByLabel('Retour', { exact: true }).fill('18:15');
    await expect(page.getByText('Recalculez le programme')).toBeVisible();
    await page.reload();
    const garde = await page.evaluate(() => [
      JSON.parse(localStorage.getItem('orion-layout-v1')).state.standbyMinutes,
      JSON.parse(localStorage.getItem('orion-comfort-v1')).state.profile.returnAt,
    ]);
    expect(garde).toEqual([10, '18:15']);
    expect(erreurs).toEqual([]);
  });

  test('tablette : ajoute une programmation depuis les réglages', async ({ page }, info) => {
    test.skip(info.project.name === 'telephone', 'couvert par telephone.spec');
    const { commandes } = await ouvrir(page);
    await bouton(page, 'Réglages').click();
    await bouton(page, 'Ajouter une programmation').click();
    await page.getByLabel('Nom').fill('Couvre-feu');
    await bouton(page, 'Ajouter').click();
    await expect(page.getByRole('switch', { name: 'Couvre-feu' })).toBeVisible();
    await expect.poll(() => commandes.at(-1)?.chemin).toBe('schedules');
  });
});
