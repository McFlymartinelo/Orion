import { expect, test } from '@playwright/test';
import { brancherFauxServeur } from './faux-serveur';

// Application téléphone de la nouvelle interface, avec des appareils simulés.
async function ouvrir(page) {
  const erreurs = [];
  page.on('pageerror', (err) => erreurs.push(err.message));
  await page.clock.setSystemTime(new Date(2026, 11, 23, 20, 30));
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
  serveur.commandes.length = 0;
  return { ...serveur, erreurs };
}
const bouton = (page, name) => page.getByRole('button', { name, exact: true });
const titre = (page) => page.getByRole('heading', { level: 1 });

/** Fait glisser le doigt sur l'image. */
async function glisser(page, dx, dy) {
  const cadre = await page.locator('.r-scene').boundingBox();
  const x = cadre.x + cadre.width / 2;
  const y = cadre.y + cadre.height * 0.62;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) await page.mouse.move(x + (dx * i) / 8, y + (dy * i) / 8);
  await page.mouse.up();
}

test.describe('Téléphone, nouvelle interface', () => {
  test.beforeEach(({ page: _page }, testInfo) => {
    test.skip(testInfo.project.name !== 'telephone', 'application du téléphone');
  });

  test('pièces : gestes, luminosité, couleur et clim', async ({ page }) => {
    const { commandes, erreurs } = await ouvrir(page);
    await bouton(page, 'Cuisine').click();
    await expect(titre(page)).toHaveText('Cuisine');

    // Vers le haut : plus de lumière. De côté : pièce suivante, sans commande.
    await glisser(page, 0, -60);
    await expect.poll(() => commandes.at(-1)?.chemin).toBe('hue/lights/23');
    expect(commandes.at(-1).corps.bri).toBeGreaterThan(200);
    await page.waitForTimeout(500);
    commandes.length = 0;
    await glisser(page, -120, 0);
    await expect(titre(page)).toHaveText('Bureau');
    expect(commandes).toEqual([]);

    await bouton(page, 'Séjour').click();
    await bouton(page, 'Régler : Lampes de la TV').click();
    const feuille = page.getByRole('dialog');
    await feuille.getByRole('button', { name: 'Violet' }).click();
    await expect.poll(() => commandes.length).toBeGreaterThanOrEqual(2);
    commandes.forEach((c) => expect(c.chemin).toMatch(/hue\/lights\/(20|21)$/));
    await feuille.getByRole('button', { name: 'Terminé' }).click();
    await expect(feuille).toHaveCount(0);

    commandes.length = 0;
    await bouton(page, 'Régler la clim').click();
    await feuille.getByRole('button', { name: 'Monter la consigne' }).click();
    // La luminosité des lampes part avec un léger délai : on ne regarde que la clim.
    await expect
      .poll(() => commandes.filter((c) => c.chemin.startsWith('midea')))
      .toEqual([{ chemin: 'midea/control', corps: { targetTemp: 21 } }]);
    await feuille.getByRole('button', { name: 'Voir le programme' }).click();
    await expect(titre(page)).toHaveText('Programmations');
    expect(erreurs).toEqual([]);
  });

  test('scènes Hue du bureau, et refus du pont', async ({ page }, testInfo) => {
    const { commandes, etat, erreurs } = await ouvrir(page);
    await bouton(page, 'Cuisine').click();
    const scenes = page.getByRole('region', { name: 'Scènes Hue' });
    await expect(scenes).toHaveCount(0);
    await bouton(page, 'Bureau').click();
    const detente = scenes.getByRole('button', { name: 'Détente' });
    await detente.click();
    await expect(detente).toHaveAttribute('aria-pressed', 'true');
    expect(commandes.map((c) => decodeURIComponent(c.chemin))).toEqual(['hue/scenes/Bureau-Détente']);

    // Refusée : le message le dit et la scène en place reste affichée.
    etat.refusHue = 'Le pont Hue l’a refusée (essai).';
    const lecture = scenes.getByRole('button', { name: 'Lecture' });
    await lecture.click();
    await expect(
      page.getByText('Scène « Lecture » non appliquée. Le pont Hue l’a refusée (essai).')
    ).toBeVisible();
    await expect(lecture).toHaveAttribute('aria-pressed', 'false');
    await expect(detente).toHaveAttribute('aria-pressed', 'true');
    // Même refusée une seconde fois, la scène déjà en place prévient aussi.
    await detente.click();
    await expect(page.getByText(/^Scène « Détente » non appliquée/)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('bureau.png') });
    await bouton(page, 'Séjour').click();
    await expect(scenes).toBeVisible();
    await page.waitForTimeout(700);
    await page.screenshot({ path: testInfo.outputPath('sejour.png') });
    expect(erreurs).toEqual([]);
  });

  test('le retour d’Android ferme écran par écran', async ({ page }) => {
    const { erreurs } = await ouvrir(page);
    await bouton(page, 'Plus').click();
    await page.getByRole('button', { name: /^Enceintes/ }).click();
    await bouton(page, 'Faire une annonce').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(titre(page)).toHaveText('Enceintes');
    await page.goBack();
    await expect(titre(page)).toHaveText('Plus');
    await page.goBack();
    await expect(titre(page)).toHaveText('Séjour et cuisine allumés');

    // Fermer à l'écran puis revenir ne doit pas sauter d'étape.
    await bouton(page, 'Séjour').click();
    await bouton(page, 'Régler : Lustre').click();
    await bouton(page, 'Terminé').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.waitForTimeout(200);
    await page.goBack();
    await expect(titre(page)).toHaveText('Séjour et cuisine allumés');
    expect(erreurs).toEqual([]);
  });

  test('enceintes et programmations', async ({ page }) => {
    const { commandes, erreurs } = await ouvrir(page);
    await bouton(page, 'Plus').click();
    await page.getByRole('button', { name: /^Enceintes/ }).click();
    await bouton(page, 'Ne pas déranger : Chambre').click();
    await expect.poll(() => commandes).toEqual([
      { chemin: 'alexa/devices/alexa-chambre', corps: { on: false } },
    ]);
    commandes.length = 0;
    await bouton(page, 'Faire une annonce').click();
    await bouton(page, 'Bureau').click();
    await page.getByLabel('Message').fill('À table');
    await bouton(page, 'Envoyer l’annonce').click();
    await expect(page.getByText('Annonce envoyée.')).toBeVisible();
    // Ni la chambre (ne pas déranger), ni le bureau (décoché).
    expect(commandes.map((c) => c.chemin.replace('alexa/devices/alexa-', '')).sort()).toEqual([
      'cuisine',
      'salon',
      'sdb',
    ]);
    await page.keyboard.press('Escape');

    await bouton(page, 'Revenir à Plus').click();
    await page.getByRole('button', { name: /^Programmations/ }).click();
    commandes.length = 0;
    await bouton(page, 'Ajouter une programmation').click();
    const feuille = page.getByRole('dialog');
    await feuille.getByLabel('Nom').fill('Couvre-feu');
    await feuille.getByLabel('Heure').fill('23:15');
    await feuille.getByRole('button', { name: 'dimanche' }).click();
    await feuille.getByRole('button', { name: 'Ajouter' }).click();
    await expect(page.getByRole('switch', { name: 'Couvre-feu' })).toBeVisible();
    await expect.poll(() => commandes.at(-1)?.chemin).toBe('schedules');
    expect(commandes.at(-1).corps.schedules.at(-1)).toMatchObject({
      at: '23:15',
      scene: 'lights-off',
      enabled: true,
    });
    expect(commandes.at(-1).corps.schedules.at(-1).days).not.toContain(0);
    expect(erreurs).toEqual([]);
  });

  test('la barre d’état est comptée une fois et l’image reste sous le titre', async ({ page }) => {
    await page.setViewportSize({ width: 364, height: 794 });
    await page.addInitScript(() =>
      document.addEventListener('DOMContentLoaded', () =>
        document.documentElement.style.setProperty('--safe-top', '41px')
      )
    );
    const { erreurs } = await ouvrir(page);
    const haut = async () => (await titre(page).boundingBox()).y;
    expect(await haut()).toBeLessThan(42);
    expect(await haut()).toBeGreaterThanOrEqual(34);
    await expect
      .poll(async () => {
        const texte = await page.locator('.r-tel-titre').boundingBox();
        const clim = await page.locator('.r-pastille').boundingBox();
        return clim.y - (texte.y + texte.height);
      })
      .toBeGreaterThan(0);

    await bouton(page, 'Énergie').click();
    expect(await haut()).toBeLessThan(42);
    const texte = await page.locator('.r-energie-titre').boundingBox();
    const image = await page.locator('.r-energie-image').boundingBox();
    expect(image.y).toBeGreaterThanOrEqual(texte.y + texte.height);
    const endroits = page.getByRole('group', { name: 'Consommation par endroit' });
    await endroits.getByRole('button', { name: /^Bureau/ }).click();
    await expect(page.locator('.r-repere > span')).toHaveText(/^Bureau \d+ W$/);
    expect(erreurs).toEqual([]);
  });

  test('aucun écran ne déborde, même sur un petit téléphone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    const { commandes, erreurs } = await ouvrir(page);
    const verifier = async (nom) => {
      const debord = await page.evaluate(() =>
        [...document.querySelectorAll('.refonte :is(button, input, h1, h2, p, li, dd)')]
          .filter((el) => {
            if (el.closest('.r-scene, .r-puces, .r-sources, .r-energie-image')) return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
          })
          .map((el) => el.outerHTML.slice(0, 90))
      );
      expect(debord, nom).toEqual([]);
    };
    await verifier('Maison');
    await bouton(page, 'Séjour').click();
    await verifier('Séjour');
    await bouton(page, 'TV').click();
    await verifier('TV');
    await bouton(page, 'Confort').click();
    await verifier('Confort');
    await bouton(page, 'Énergie').click();
    await verifier('Énergie');
    await bouton(page, 'Historique et moyennes').click();
    await page.locator('.r-lignes button', { hasText: 'Mercredi 16' }).click();
    await expect(page.locator('.r-lignes dl')).toContainText('Pas mesuré');
    await verifier('Historique');
    for (const nom of ['Programmations', 'Enceintes', 'Cave', 'Commandes', 'Services', 'Réglages', 'Notifications']) {
      await bouton(page, 'Plus').click();
      await page.getByRole('button', { name: new RegExp(`^${nom}`) }).click();
      await verifier(nom);
    }
    await bouton(page, 'Régler les notifications').click();
    await verifier('Réglages des notifications');
    expect(commandes).toEqual([]);
    expect(erreurs).toEqual([]);
  });
});
