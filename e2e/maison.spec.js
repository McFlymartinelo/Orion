import { expect, test } from '@playwright/test';
import { brancherFauxServeur } from './faux-serveur';

// Page Maison de la nouvelle interface, à la taille de la tablette murale.
test.use({ viewport: { width: 1097, height: 640 }, reducedMotion: 'no-preference' });

/** Ouvre la nouvelle interface avec des appareils simulés. */
async function ouvrir(page) {
  const erreurs = [];
  page.on('pageerror', (err) => erreurs.push(err.message));
  const serveur = await brancherFauxServeur(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      'orion-layout-v1',
      JSON.stringify({ state: { newInterface: true }, version: 5 })
    );
  });
  await page.goto('/');
  const passer = page.getByRole('button', { name: 'Continuer sans plein écran' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Séjour et cuisine allumés');
  if (await passer.isVisible().catch(() => false)) await passer.click();
  return { ...serveur, erreurs };
}

test.describe('Maison, nouvelle interface', () => {
  test.beforeEach(({ page: _page }, testInfo) => {
    test.skip(testInfo.project.name === 'telephone', 'page de la tablette');
  });

  test('lampes : pièce, luminosité et couleur envoient les bonnes commandes', async ({ page }) => {
    const { commandes, erreurs } = await ouvrir(page);
    await expect(page.getByText('8° dehors.')).toBeVisible();

    await page.getByRole('button', { name: 'Éteindre : Cuisine' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Séjour allumé');
    expect(commandes).toEqual([{ chemin: 'hue/lights/23', corps: { on: false } }]);

    commandes.length = 0;
    await page.getByRole('button', { name: 'Séjour', exact: true }).first().click();
    await page.getByLabel('Luminosité : Lustre').fill('30');
    await expect.poll(() => commandes.length).toBe(5);
    commandes.forEach((c) => expect(c.corps).toEqual({ on: true, bri: 76 }));

    commandes.length = 0;
    const lampesTv = page.locator('.r-lampe', { hasText: 'Lampes de la TV' });
    await lampesTv.getByRole('button', { name: 'Couleur' }).click();
    await lampesTv.getByRole('button', { name: /^Rouge/ }).click();
    await expect.poll(() => commandes.length).toBe(4);
    // La luminosité d'avant est renvoyée après la couleur, avec l'allumage.
    expect(commandes.slice(2).map((c) => c.corps.on)).toEqual([true, true]);
    expect(erreurs).toEqual([]);
  });

  test('blancs, scènes Hue et lampe injoignable', async ({ page }, testInfo) => {
    const { commandes, erreurs } = await ouvrir(page);
    await expect(page.getByRole('button', { name: 'Allumer : Chambre' })).toBeDisabled();

    await page.getByRole('button', { name: 'Bureau', exact: true }).click();
    const plafonnier = page.locator('.r-lampe', { hasText: 'Plafonnier' });
    await plafonnier.getByRole('button', { name: 'Blanc', exact: true }).click();
    await plafonnier.getByRole('button', { name: /^Blanc neutre/ }).click();
    await expect.poll(() => commandes.length).toBe(2);
    // Une lampe éteinte refuse un blanc : l'allumage part dans la même commande.
    expect(commandes[0]).toEqual({ chemin: 'hue/lights/6', corps: { on: true, ct: 250, sat: 0 } });
    await page.getByRole('button', { name: 'Revenir à l’appartement' }).click();

    commandes.length = 0;
    await page.getByRole('button', { name: 'Séjour', exact: true }).first().click();
    const scenes = page.getByRole('region', { name: 'Scènes Hue' });
    const detente = scenes.getByRole('button', { name: 'Détente' });
    await detente.click();
    await expect(detente).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('Luminosité : Lustre')).toHaveValue('40');
    expect(commandes.map((c) => decodeURIComponent(c.chemin))).toEqual(['hue/scenes/Lustre-Détente']);
    await page.screenshot({ path: testInfo.outputPath('scenes.png') });
    await scenes.getByRole('button', { name: /^Toutes les scènes/ }).click();
    await expect(scenes.getByRole('group', { name: 'TV' })).toContainText('Honolulu');
    await scenes.scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('toutes.png') });
    await page.getByLabel('Luminosité : Lustre').fill('30');
    await expect(detente).toHaveAttribute('aria-pressed', 'false');
    expect(erreurs).toEqual([]);
  });

  test('clim : pastille, consigne, mode et souffle', async ({ page }) => {
    const { commandes } = await ouvrir(page);
    await page.getByRole('button', { name: 'Régler la clim' }).click();
    const panneau = page.getByRole('region', { name: 'Climatisation' });
    await expect(panneau).toContainText('Consigne atteinte');
    await panneau.getByRole('button', { name: 'Monter la consigne' }).click();
    await expect(panneau.getByRole('status')).toContainText('21°');
    await expect.poll(() => commandes.at(-1)?.corps).toEqual({ targetTemp: 21 });
    await panneau.getByRole('button', { name: 'Forte' }).click();
    await expect.poll(() => commandes.at(-1)?.corps).toEqual({ fanSpeed: 3 });
    await panneau.getByRole('switch', { name: 'Climatisation' }).click();
    await expect.poll(() => commandes.at(-1)?.corps).toEqual({ on: false });
    await panneau.getByRole('button', { name: 'Rafraîchir' }).click();
    await expect.poll(() => commandes.at(-1)?.corps).toEqual({ on: true, mode: 'cool' });
    await panneau.getByRole('button', { name: 'Fermer' }).click();
    await expect(page.getByRole('button', { name: 'Tourner vers la gauche' })).toBeVisible();
  });

  test('cave : pastille, vue 3D et infos', async ({ page }, testInfo) => {
    const { commandes, erreurs } = await ouvrir(page);
    await page.screenshot({ path: testInfo.outputPath('accueil.png') });
    await page.getByRole('button', { name: 'Voir la cave à vin' }).click();
    const panneau = page.getByRole('region', { name: 'Cave à vin' });
    await expect(panneau).toContainText('Réglée sur 12,5°');
    await expect(panneau).toContainText('8,2 W en continu');
    await expect(panneau.locator('canvas')).toBeVisible();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: testInfo.outputPath('cave.png') });
    // La pastille reste entière à côté du panneau, ici comme au séjour.
    const libre = async (region) => {
      const pastille = await page.locator('.r-pastille.r-lecture').boundingBox();
      const cadre = await page.getByRole('region', { name: region, exact: true }).boundingBox();
      return cadre.x - (pastille.x + pastille.width);
    };
    await expect.poll(() => libre('Cave à vin')).toBeGreaterThan(0);
    await panneau.getByRole('button', { name: 'Fermer' }).click();
    await expect(page.getByRole('button', { name: 'Tourner vers la gauche' })).toBeVisible();
    // Passer de la clim à la cave puis fermer ramène à la vue générale, d'où l'on est parti.
    await page.getByRole('button', { name: 'Régler la clim' }).click();
    await page.getByRole('button', { name: 'Voir la cave à vin' }).click();
    await panneau.getByRole('button', { name: 'Fermer' }).click();
    await expect(page.getByRole('button', { name: 'Tourner vers la gauche' })).toBeVisible();
    await page.getByRole('button', { name: 'Séjour', exact: true }).first().click();
    await expect.poll(() => libre('Séjour')).toBeGreaterThan(0);
    await page.screenshot({ path: testInfo.outputPath('sejour.png') });
    expect(commandes).toEqual([]);
    expect(erreurs).toEqual([]);
  });

  test('télécommande et départ', async ({ page }) => {
    const { commandes } = await ouvrir(page);
    await page.getByRole('button', { name: 'Séjour', exact: true }).first().click();
    await page.getByRole('button', { name: 'Télécommande' }).click();
    await page.getByRole('button', { name: 'OK', exact: true }).click();
    await page.getByRole('button', { name: 'Monter le volume' }).click();
    await page.getByRole('button', { name: 'HDMI 2' }).click();
    await expect
      .poll(() => commandes.map((c) => c.corps))
      .toEqual([{ key: 'Confirm' }, { key: 'VolumeUp' }, { source: 'hdmi-2' }]);
    await page.getByRole('button', { name: 'Revenir', exact: true }).click();
    await page.getByRole('button', { name: 'Revenir à l’appartement' }).click();

    commandes.length = 0;
    await page.getByRole('button', { name: 'Départ' }).click();
    await page.getByRole('button', { name: 'Annuler' }).click();
    expect(commandes).toEqual([]);
    await page.getByRole('button', { name: 'Départ' }).click();
    await page.getByRole('button', { name: 'Tout couper' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Personne à la maison');
    expect(commandes.some((c) => c.chemin.includes('matter-prise-pc'))).toBe(false);
    await page.getByRole('button', { name: 'Désactiver le mode absent' }).click();
    await expect(page.getByRole('button', { name: 'Cinéma' })).toBeVisible();
  });

  test('3D : tourne au doigt puis revient de face', async ({ page }) => {
    const { erreurs } = await ouvrir(page);
    const etiquette = page.locator('.r-pastille', { hasText: 'Bureau' });
    const avant = await etiquette.boundingBox();
    await page.mouse.move(420, 520);
    await page.mouse.down();
    await page.mouse.move(560, 520, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator('.r-toile')).toHaveCSS('opacity', '1', { timeout: 20_000 });
    expect(Math.abs((await etiquette.boundingBox()).x - avant.x)).toBeGreaterThan(10);
    await page.getByRole('button', { name: 'De face' }).click();
    await expect(page.locator('.r-toile')).toHaveCSS('opacity', '0');
    await expect(page.getByRole('button', { name: 'De face' })).toHaveCount(0);
    // L'étiquette glisse jusqu'à sa place : on attend la fin du mouvement.
    await expect
      .poll(async () => Math.abs((await etiquette.boundingBox()).x - avant.x), { timeout: 3000 })
      .toBeLessThan(0.5);
    expect(erreurs).toEqual([]);
  });
});
