/**
 * Mode RENDU : groupe de lumière du script Blender (orion_rendu_maquette_v9.py, GROUPES_LUMIERE)
 * → appareil(s) Orion. Le calque d'un groupe s'affiche avec la luminosité du plus lumineux
 * de ses appareils allumés.
 *
 * Limite : le lustre séjour (5 appareils) n'a qu'un seul calque, donc il s'allume dès qu'un de ses
 * appareils est allumé, et prend la couleur du plus lumineux. Les Hue Play TV et les lampes du
 * bureau partagent chacune un calque unique (les deux appareils du groupe basculent ensemble).
 *
 * `appareils: []` = pas d'appareil dans Orion : le calque n'est jamais affiché.
 *
 * `hotspot` = position de la pastille dans le repère de l'image (x, y en %).
 * Pour les lampes au plafond, on ne garde que la MOITIÉ de l'écart entre la
 * projection de la lampe et celle du point au sol sous la lampe : la caméra du
 * rendu est orthographique à 35°, donc un point à 1,95 m sort ~16,8 % plus HAUT
 * dans l'image (~2,8 m de plan) et la pastille tomberait sur le canapé ou dans
 * la pièce voisine. Le compromis (~8,4 %) la laisse « sous » le luminaire tout
 * en la ramenant dans sa pièce. x/z restent ceux de la lampe.
 * Les appareils posés (TV, cave, rubans, PC…) gardent leur vraie hauteur.
 */
export const RENDU_GROUPES = {
  plafonnier_cuisine: { libelle: 'Plafonnier cuisine', appareils: ['hue-cuisine'], hotspot: { x: 53.7, y: 44.1 } },
  plafonnier_entree: { libelle: 'Plafonnier entrée', appareils: ['hue-entree'], hotspot: { x: 65.9, y: 55.8 } },
  plafonnier_degagement: { libelle: 'Plafonnier dégagement', appareils: ['hue-degagement'], hotspot: { x: 54.1, y: 63.8 } },
  plafonnier_bureau: { libelle: 'Plafonnier bureau', appareils: ['hue-bureau'], hotspot: { x: 44.6, y: 52.7 } },
  plafonnier_chambre1: { libelle: 'Plafonnier chambre 1', appareils: ['hue-chambre-1'], hotspot: { x: 33.1, y: 64.1 } },
  plafonnier_wc: { libelle: 'Plafonnier WC', appareils: ['hue-wc'], hotspot: { x: 54.1, y: 72.3 } },
  plafonnier_sdb: { libelle: 'Plafonnier salle de bain', appareils: ['yeelight-sdb'], hotspot: { x: 41.1, y: 79.9 } },
  // Ordre des globes = SALON_LUSTRE_IDS de FloorPlan3D.jsx (globe 1 → 5, x croissant)
  lustre_sejour: {
    libelle: 'Lustre séjour',
    appareils: ['hue-salon-1', 'hue-salon-2', 'hue-sam-3', 'hue-sam-2', 'hue-sam-1'],
    hotspot: { x: 69.1, y: 35.2 },
  },
  ruban_tv: { libelle: 'Ruban TV', appareils: ['yeelight-tv'], hotspot: { x: 74.5, y: 21.9 } },
  // Écran du séjour : toucher = allumer/veille, appui long = télécommande.
  // La TV n'a pas de calque Blender dédié (sansCalque) : seules la pastille et
  // sa couleur comptent, pas une zone lumineuse sur le rendu.
  tv: {
    libelle: 'TV',
    appareils: ['tv'],
    hotspot: { x: 72.4, y: 25.4 },
    sansCalque: true,
    // Un appareil (par opposition à une lampe) ouvre sa fiche 3D au toucher.
    ouvreFiche: true,
  },
  hueplay_tv: {
    libelle: 'Hue Play TV',
    appareils: ['hueplay-tv-gauche', 'hueplay-tv-droite'],
    // Descendu sous la pastille TV : les deux zones tactiles se chevauchaient.
    hotspot: { x: 73.6, y: 31.4 },
  },
  bande_sejour: { libelle: 'Ruban salon', appareils: ['yeelight-sejour'], hotspot: { x: 60.4, y: 40.7 } },
  cave: {
    libelle: 'Cave à vin',
    appareils: ['cave-a-vin'],
    hotspot: { x: 87.2, y: 41.2 },
    // Toucher la cave ouvre sa fiche (modèle 3D + suivi conso), sans la couper.
    ouvreFiche: true,
    // Petit volume lumineux local : il ne doit pas teinter toute l'ambiance.
    sansAmbiance: true,
  },
  // Clim Midea du séjour, devant la baie vitrée. Toucher ouvre sa fiche 3D
  // (modèle ClimModel), comme la cave à vin ; la clim n'a pas de calque lumineux
  // dans le rendu Blender, donc pas de zone éclairée associée.
  clim: {
    libelle: 'Clim Midea',
    appareils: ['clim-mobile'],
    hotspot: { x: 57, y: 33.5 },
    sansCalque: true,
    ouvreFiche: true,
  },
  lampes_bureau: {
    libelle: 'Lampes de bureau',
    appareils: ['hueplay-bureau-gauche', 'hueplay-bureau-droite'],
    hotspot: { x: 38.2, y: 57.6 },
  },
  // Prise PC : alimente le bureau (chambre 2). Ce n'est pas une lumière :
  // pas de calque d'éclairage, et un simple toucher ouvre la fiche au lieu de
  // couper l'alimentation du PC.
  pc: {
    libelle: 'Prise PC',
    appareils: ['matter-prise-pc'],
    hotspot: { x: 36.9, y: 53.1 },
    sansCalque: true,
    ouvreFiche: true,
  },
  pc_accessoires: {
    libelle: 'PC Accessoires',
    appareils: ['matter-prise-pc-accessoires'],
    hotspot: { x: 33, y: 55 },
    sansCalque: true,
    ouvreFiche: true,
  },
};

/** Groupes ayant au moins un appareil : seuls ceux-là ont un calque et un point cliquable. */
export const RENDU_GROUPES_ACTIFS = Object.keys(RENDU_GROUPES).filter(
  (groupe) => RENDU_GROUPES[groupe].appareils.length > 0
);
