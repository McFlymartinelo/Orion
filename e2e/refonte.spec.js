import { expect, test } from '@playwright/test';

// Nouvelle interface (src/refonte) : activation, navigation, retour à l'ancienne.
test.describe('Nouvelle interface', () => {
  test('est celle de départ ; l’ancienne reste à portée', async ({ page }, testInfo) => {
    const erreurs = [];
    page.on('pageerror', (err) => erreurs.push(err.message));
    const telephone = testInfo.project.name === 'telephone';
    const passer = page.getByRole('button', { name: 'Continuer sans plein écran' });
    await page.goto('/');
    // C'est l'interface de départ.
    await expect(page.locator('.refonte')).toBeVisible();
    if (await passer.isVisible().catch(() => false)) await passer.click();

    const onglets = telephone ? ['TV', 'Énergie', 'Maison', 'Plus'] : ['Énergie', 'Maison', 'Réglages'];
    for (const nom of onglets) {
      await page.getByRole('button', { name: nom, exact: true }).first().click();
      const debord = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(debord, `débordement sur ${nom}`).toBeLessThanOrEqual(1);
    }
    if (telephone) await page.getByRole('button', { name: /^Réglages/ }).click();
    await page.getByRole('switch', { name: /Nouvelle interface/ }).click();
    await expect(page.locator('.refonte')).toHaveCount(0);
    // Le retour à l'ancienne est conservé, puis on peut revenir.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Bonjour|Bon après-midi|Bonsoir/);
    await expect(page.locator('.refonte')).toHaveCount(0);
    if (await passer.isVisible().catch(() => false)) await passer.click();
    await page.getByRole('button', { name: 'Réglages' }).first().click();
    await page.getByRole('switch', { name: /Nouvelle interface/ }).click();
    await expect(page.locator('.refonte')).toBeVisible();
    expect(erreurs).toEqual([]);
  });
});
