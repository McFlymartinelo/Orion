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

/** Facteur d'échelle appliqué à l'interface (`.orion-root`). */
async function rootScale(page) {
  return page.evaluate(() => {
    const root = document.querySelector('.orion-root');
    const transform = root ? getComputedStyle(root).transform : 'none';
    if (!transform || transform === 'none') return 1;
    return new DOMMatrix(transform).a;
  });
}

test.describe('Orion — ancienne interface', () => {
  // Elle reste accessible dans les réglages : on l'ouvre comme un appareil qui l'a gardée.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      if (localStorage.getItem('orion-layout-v1')) return;
      localStorage.setItem(
        'orion-layout-v1',
        JSON.stringify({ state: { newInterface: false }, version: 6 })
      );
    })
  );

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

  test('tablette : les fiches Cave/TV/Clim vont jusqu’à ~41 % sans défilement', async ({
    page,
  }, testInfo) => {
    test.skip(isPhone(testInfo), 'feuille latérale tablette uniquement');

    await openHome(page);
    const scale = await rootScale(page);
    // En mode tablette, l'interface est agrandie par défaut (110 %).
    expect(scale).toBeCloseTo(1.1, 2);
    const viewport = page.viewportSize();

    const openCases = [
      ['Cave à vin. Ouvrir la fiche 3D.', /Cave à vin/],
      ['TV. Ouvrir la fiche 3D.', /TV Philips/],
      ['Clim Midea. Ouvrir la fiche 3D.', /Clim Midea/],
    ];

    for (const [buttonName, heading] of openCases) {
      await page.getByRole('button', { name: buttonName }).click();
      const sheet = page.locator('.orion-slide-in');
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole('heading', { name: heading }).first()).toBeVisible();

      // Largeur visuelle ≈ 40,7 % de l'écran, comme la « ligne rouge » demandée.
      const box = await sheet.boundingBox();
      expect(box.width / viewport.width).toBeGreaterThanOrEqual(0.39);
      expect(box.width / viewport.width).toBeLessThanOrEqual(0.425);

      // Le contenu tient entièrement dans la fiche : aucun défilement vertical
      // ni horizontal.
      const scroll = await sheet.locator('.orion-scroll').evaluate((el) => ({
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
      }));
      expect(scroll.scrollHeight).toBeLessThanOrEqual(scroll.clientHeight + 1);
      expect(scroll.scrollWidth).toBeLessThanOrEqual(scroll.clientWidth + 1);

      await sheet.getByRole('button', { name: 'Retour' }).first().click();
      await expect(sheet).toBeHidden();
    }
  });

  test('la fiche appareil n’est visible que sur la page Maison', async ({ page }, testInfo) => {
    test.skip(isPhone(testInfo), 'navigation desktop/tablette uniquement');

    await openHome(page);
    await page.getByRole('button', { name: 'Cave à vin. Ouvrir la fiche 3D.' }).click();
    await expect(page.locator('.orion-slide-in')).toBeVisible();

    // Changer de page referme la fiche : elle ne déborde pas sur Énergie.
    const nav = page.getByRole('navigation', { name: 'Pages' });
    await nav.getByRole('button', { name: 'Énergie' }).click();
    await expect(page.getByRole('heading', { name: 'Consommation mesurée' })).toBeVisible();
    await expect(page.locator('.orion-slide-in')).toHaveCount(0);

    // Retour à Maison : la fiche ne se rouvre pas toute seule.
    await nav.getByRole('button', { name: 'Maison' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.orion-slide-in')).toHaveCount(0);

    // Depuis Énergie, la tuile Cave ouvre bien la fiche… sur la page Maison.
    await nav.getByRole('button', { name: 'Énergie' }).click();
    await page.getByRole('button', { name: /Cave à vin · fixe/ }).click();
    await expect(page.locator('.orion-slide-in')).toBeVisible();
    await expect(
      page.locator('.orion-slide-in').getByRole('heading', { name: /Cave à vin/ })
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      /Bonjour|Bon après-midi|Bonsoir/
    );
  });

  test('tablette : réglage de la taille de l’interface', async ({ page }, testInfo) => {
    test.skip(isPhone(testInfo), 'réglages desktop/tablette uniquement');

    await openHome(page);
    await page.getByRole('button', { name: 'Réglages' }).click();
    const group = page.getByRole('group', { name: 'Taille de l’interface' });
    await expect(group).toBeVisible();

    await group.getByRole('button', { name: /Normal/ }).click();
    await expect.poll(() => rootScale(page)).toBeCloseTo(1, 2);

    await group.getByRole('button', { name: /Très grand/ }).click();
    await expect.poll(() => rootScale(page)).toBeCloseTo(1.2, 2);
    await expectNoHorizontalOverflow(page);

    await group.getByRole('button', { name: /Grand/ }).click();
    await expect.poll(() => rootScale(page)).toBeCloseTo(1.1, 2);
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
    expect(await rootScale(page)).toBeCloseTo(1, 2);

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
