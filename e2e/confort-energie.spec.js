import { expect, test } from '@playwright/test';
import { brancherFauxServeur } from './faux-serveur';

// Pages Confort et Énergie de la nouvelle interface, à la taille de la tablette.
test.use({ viewport: { width: 1097, height: 640 } });

/** Ouvre une page avec des appareils simulés, un jour fixe à 17 h 30. */
async function ouvrir(page, onglet) {
  const erreurs = [];
  page.on('pageerror', (err) => erreurs.push(err.message));
  await page.clock.setSystemTime(new Date(2026, 11, 23, 17, 30));
  const serveur = await brancherFauxServeur(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      'orion-layout-v1',
      JSON.stringify({ state: { newInterface: true }, version: 5 })
    );
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Séjour et cuisine allumés');
  const passer = page.getByRole('button', { name: 'Continuer sans plein écran' });
  if (await passer.isVisible().catch(() => false)) await passer.click();
  await page.getByRole('button', { name: onglet }).first().click();
  return { ...serveur, erreurs };
}

test.describe('Confort et Énergie, nouvelle interface', () => {
  test.beforeEach(({ page: _page }, testInfo) => {
    test.skip(testInfo.project.name === 'telephone', 'pages de la tablette');
  });

  test('confort : courbes par pièce, consigne et programme', async ({ page }) => {
    const { commandes, erreurs } = await ouvrir(page, /^Confort/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('21,4° au séjour, l’air est bon');
    await expect(page.getByText('Le programme passe à 20,5° à 18 h 30.')).toBeVisible();
    const courbes = page.locator('.r-courbes');
    await expect(courbes).toHaveAccessibleName(/Séjour .*Bureau .*Chambre /);

    // Toucher la courbe donne l'heure et les trois pièces.
    const cadre = await courbes.boundingBox();
    await page.mouse.click(cadre.x + cadre.width / 2, cadre.y + 60);
    await expect(courbes.getByRole('status')).toContainText('12:0');
    await expect(courbes.getByRole('status')).toContainText('Chambre');
    await page.getByRole('button', { name: /^CO₂/ }).click();
    await expect(courbes).toHaveAccessibleName(/^CO₂\. Séjour \d+ ppm$/);

    await page.getByRole('button', { name: 'Monter la consigne' }).click();
    await expect.poll(() => commandes.at(-1)?.corps).toEqual({ targetTemp: 21 });

    commandes.length = 0;
    await page.getByRole('button', { name: 'Modifier le programme' }).click();
    await page.getByRole('button', { name: 'Monter : Soirée' }).click();
    await page.getByRole('button', { name: 'Monter : Soirée' }).click();
    await page.getByRole('button', { name: 'dimanche' }).click();
    const envois = () => commandes.filter((c) => c.chemin === 'climate/schedule');
    await expect.poll(() => envois().length).toBe(1);
    expect(envois()[0].corps.days).not.toContain(0);
    expect(envois()[0].corps.events.find((e) => e.at === '18:30').targetTemp).toBe(21.5);
    expect(erreurs).toEqual([]);
  });

  test('énergie : direct, prises et historique', async ({ page }) => {
    const { commandes, erreurs } = await ouvrir(page, 'Énergie');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^\d+ W en ce moment$/);
    await expect(page.getByRole('heading', { name: /€ aujourd’hui$/ })).toBeVisible();

    const aires = page.locator('.r-aires');
    const cadre = await aires.boundingBox();
    await page.mouse.click(cadre.x + cadre.width * (7.75 / 24), cadre.y + 40);
    await expect(page.getByText(/Clim 380/)).toBeVisible();
    // Entre 3 h et 4 h, Orion était arrêté : pas de zéro inventé.
    await page.mouse.click(cadre.x + cadre.width * (3.25 / 24), cadre.y + 40);
    await expect(page.getByRole('heading', { name: 'Pas de relevé à 3 h' })).toBeVisible();

    // Sur l'image, aucune étiquette n'en recouvre une autre ni un point voisin.
    const reperes = page.locator('.r-repere');
    await expect(reperes).toHaveCount(6);
    const boites = await reperes.evaluateAll((els) =>
      els.flatMap((el, n) =>
        ['span', 'i'].map((q) => {
          const { left, right, top, bottom } = el.querySelector(`:scope > ${q}`).getBoundingClientRect();
          return { n, nom: `${el.textContent} (${q})`, left, right, top, bottom };
        })
      )
    );
    const heurts = boites.flatMap((a, i) =>
      boites
        .slice(i + 1)
        .filter((b) => a.n !== b.n && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
        .map((b) => `${a.nom} / ${b.nom}`)
    );
    expect(heurts).toEqual([]);
    await page.getByRole('button', { name: /^Bureau \d+ W$/ }).click();
    await expect(page.getByText(/^Bureau : \d+ W$/)).toBeVisible();
    await page.getByRole('button', { name: /^Bureau \d+ W$/ }).click();

    // Le PC se lit mais ne se coupe pas d'ici ; les verres, si.
    await expect(page.getByRole('switch', { name: 'PC du bureau' })).toHaveCount(0);
    await page.getByRole('switch', { name: 'Verres' }).click();
    await expect
      .poll(() => commandes)
      .toEqual([{ chemin: 'kasa/devices/tplink-verres', corps: { on: false } }]);

    await page.getByRole('button', { name: 'Historique et moyennes' }).click();
    const tableau = page.getByRole('table');
    await expect(tableau.locator('tbody tr')).toHaveCount(23);
    // La prise du PC n'existe que depuis 4 jours.
    const ligne = (nom) => tableau.locator('tbody tr', { hasText: nom });
    await expect(ligne('Vendredi 18').locator('td').first()).toHaveText('–');
    await expect(ligne('Lundi 21').locator('td').first()).toHaveText(/^\d,\d\d$/);
    await page.getByRole('button', { name: 'Mois précédent' }).click();
    await expect(page.getByText('Novembre 2026')).toBeVisible();
    await expect(tableau.locator('tbody tr')).toHaveCount(30);
    await page.getByRole('button', { name: '12 mois' }).click();
    await expect(tableau.locator('tbody tr')).toHaveCount(4);
    await page.getByRole('button', { name: 'Revenir à Énergie' }).click();
    await expect(page.getByRole('heading', { name: 'Où part le courant' })).toBeVisible();
    expect(erreurs).toEqual([]);
  });

  test('bureau : les accessoires du PC se coupent, pas le PC', async ({ page }) => {
    const { commandes } = await ouvrir(page, 'Maison');
    await page.getByRole('button', { name: 'Bureau', exact: true }).first().click();
    await expect(page.getByText('Allumée, 85 W')).toBeVisible();
    await expect(page.getByText('Allumée, 25 W')).toBeVisible();
    await expect(page.getByRole('switch', { name: 'Prise du PC' })).toHaveCount(0);
    await page.getByRole('switch', { name: 'PC Accessoires' }).click();
    await expect
      .poll(() => commandes)
      .toEqual([{ chemin: 'matter/devices/matter-prise-pc-accessoires', corps: { on: false } }]);
  });

  test('le panneau clim mène au programme', async ({ page }) => {
    await ouvrir(page, 'Maison');
    await page.getByRole('button', { name: 'Régler la clim' }).click();
    await page.getByRole('button', { name: 'Voir le programme' }).click();
    await expect(page.getByRole('heading', { name: 'Programme de chauffage' })).toBeVisible();
    await page.getByRole('button', { name: /^Confort/ }).click();
    await expect(page.locator('.r-courbes')).toBeVisible();
  });
});
