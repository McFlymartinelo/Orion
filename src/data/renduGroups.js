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
 */
export const RENDU_GROUPES = {
  plafonnier_cuisine: { libelle: 'Plafonnier cuisine', appareils: ['hue-cuisine'], hotspot: { x: 53.7, y: 35.9 } },
  plafonnier_entree: { libelle: 'Plafonnier entrée', appareils: ['hue-entree'], hotspot: { x: 65.9, y: 47.4 } },
  plafonnier_degagement: { libelle: 'Plafonnier dégagement', appareils: ['hue-degagement'], hotspot: { x: 54, y: 55.4 } },
  plafonnier_bureau: { libelle: 'Plafonnier bureau', appareils: ['hue-bureau'], hotspot: { x: 44.6, y: 44.3 } },
  plafonnier_chambre1: { libelle: 'Plafonnier chambre 1', appareils: ['hue-chambre-1'], hotspot: { x: 33.1, y: 55.7 } },
  plafonnier_wc: { libelle: 'Plafonnier WC', appareils: ['hue-wc'], hotspot: { x: 54.1, y: 63.9 } },
  plafonnier_sdb: { libelle: 'Plafonnier salle de bain', appareils: ['yeelight-sdb'], hotspot: { x: 41.1, y: 71.5 } },
  // Ordre des globes = SALON_LUSTRE_IDS de FloorPlan3D.jsx (globe 1 → 5, x croissant)
  lustre_sejour: {
    libelle: 'Lustre séjour',
    appareils: ['hue-salon-1', 'hue-salon-2', 'hue-sam-3', 'hue-sam-2', 'hue-sam-1'],
    hotspot: { x: 69.1, y: 27 },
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
  bande_sejour: { libelle: 'Ruban salon', appareils: ['yeelight-sejour'], hotspot: { x: 61.2, y: 36.3 } },
  cave: {
    libelle: 'Cave à vin',
    appareils: ['cave-a-vin'],
    hotspot: { x: 87.2, y: 41.2 },
    // Toucher la cave ouvre sa fiche (modèle 3D + suivi conso), sans la couper.
    ouvreFiche: true,
    // Petit volume lumineux local : il ne doit pas teinter toute l'ambiance.
    sansAmbiance: true,
  },
  lampes_bureau: {
    libelle: 'Lampes de bureau',
    appareils: ['hueplay-bureau-gauche', 'hueplay-bureau-droite'],
    hotspot: { x: 38.2, y: 57.6 },
  },
  pc: { libelle: 'PC', appareils: [], hotspot: { x: 36.9, y: 53.1 } },
};

/** Groupes ayant au moins un appareil : seuls ceux-là ont un calque et un point cliquable. */
export const RENDU_GROUPES_ACTIFS = Object.keys(RENDU_GROUPES).filter(
  (groupe) => RENDU_GROUPES[groupe].appareils.length > 0
);
