import { expect, test } from '@playwright/test';

const isPhone = (testInfo) => testInfo.project.name === 'telephone';

async function expectNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow, 'débordement horizontal').toBeLessThanOrEqual(1);
}

/** Ouvre l'accueil et ferme la proposition de plein écran (tablette tactile). */
async function openHome(page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const skipFullscreen = page.getByRole('button', { name: 'Continuer sans plein écran' });
  if (await skipFullscreen.isVisible().catch(() => false)) {
    await skipFullscreen.click();
  }
}

test.describe('Orion — parcours principaux', () => {
  test('l’accueil se charge sans erreur et sans débordement horizontal', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      /Bonjour|Bon après-midi|Bonsoir/
    );
    await expectNoHorizontalOverflow(page);
    expect(pageErrors).toEqual([]);
  });

  test('une scène affiche un toast annulable', async ({ page }) => {
    await openHome(page);

    await page.getByRole('button', { name: /Lumières off/ }).first().click();
    const toast = page.getByRole('status').filter({ hasText: 'Scène « Lumières off » appliquée' });
    await expect(toast).toBeVisible();
    await toast.getByRole('button', { name: 'Annuler' }).click();
    await expect(toast).toBeHidden();
  });

  test('tablette : navigation entre les pages et réglages', async ({ page }, testInfo) => {
    test.skip(isPhone(testInfo), 'navigation desktop/tablette uniquement');

    await openHome(page);
    const nav = page.getByRole('navigation', { name: 'Pages' });

    await nav.getByRole('button', { name: 'Air' }).click();
    await expect(page.getByRole('heading', { name: /Qualité de l.air|Air/ }).first()).toBeVisible();

    await nav.getByRole('button', { name: 'Énergie' }).click();
    await expect(page.getByRole('heading', { name: 'Consommation mesurée' })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await nav.getByRole('button', { name: 'Pièces' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await nav.getByRole('button', { name: 'Maison' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('tablette : réglages, export de sauvegarde et mode absent', async ({ page }, testInfo) => {
    test.skip(isPhone(testInfo), 'en-tête desktop/tablette uniquement');

    await openHome(page);

    await page.getByRole('button', { name: 'Réglages' }).click();
    const menu = page.getByRole('menu', { name: 'Réglages' });
    await expect(menu.getByText('Sauvegarde', { exact: true })).toBeVisible();
    const downloadPromise = page.waitForEvent('download');
    await menu.getByRole('button', { name: 'Exporter' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^orion-sauvegarde-\d{4}-\d{2}-\d{2}\.json$/);

    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Activer le mode absent|Désactiver le mode absent/ }).click();
    const toast = page.getByRole('status').filter({ hasText: 'Mode absent activé' });
    await expect(toast).toBeVisible();
    await toast.getByRole('button', { name: 'Annuler' }).click();
    await expect(toast).toBeHidden();
  });

  test('téléphone : barre d’onglets, pages et réglages', async ({ page }, testInfo) => {
    test.skip(!isPhone(testInfo), 'parcours téléphone uniquement');

    await openHome(page);
    await expectNoHorizontalOverflow(page);

    const tabbar = page.getByRole('navigation', { name: 'Navigation principale' });
    await expect(tabbar).toBeVisible();

    await tabbar.getByRole('button', { name: 'Énergie' }).click();
    await expect(page.getByRole('heading', { name: 'Consommation mesurée' })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await tabbar.getByRole('button', { name: 'Pièces' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await tabbar.getByRole('button', { name: 'Maison' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await tabbar.getByRole('button', { name: 'Réglages' }).click();
    const sheet = page.getByRole('dialog', { name: 'Réglages' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText('Sauvegarde', { exact: true })).toBeVisible();

    const away = sheet.getByRole('switch', { name: /Mode absent/ });
    await away.click();
    const toast = page.getByRole('status').filter({ hasText: 'Mode absent activé' });
    await expect(toast).toBeVisible();
    await toast.getByRole('button', { name: 'Annuler' }).click();
    await expect(toast).toBeHidden();
  });
});
