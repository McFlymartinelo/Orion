import { useEffect, useState } from 'react';

/** `true` tant que la requête média correspond (ex. « (max-width: 900px) »). */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches
  );

  useEffect(() => {
    const mql = window.matchMedia(query);
    const update = () => setMatches(mql.matches);
    update();
    mql.addEventListener?.('change', update);
    return () => mql.removeEventListener?.('change', update);
  }, [query]);

  return matches;
}

/*
 * Trois paliers d'affichage :
 *  - phone   : téléphone (OnePlus 15…) — une colonne, on défile
 *  - tablet  : tablette en portrait (Pad Lite…) — deux colonnes, on défile
 *  - desktop : tablette en paysage / PC — tableau fixe, plan + widgets
 *
 * Le palier `tablet` s'arrête à 1279 px : le Pad Lite en paysage (~1280×800
 * en CSS) bascule donc en mode « board », tandis qu'en portrait (~800 px) il
 * reste dans le palier tablette.
 */
// Un téléphone en paysage (844×390…) reste traité comme un téléphone :
// la hauteur trop faible impose une seule colonne.
export const PHONE_QUERY = '(max-width: 767px), (max-height: 500px)';
export const TABLET_QUERY = '(min-width: 768px) and (max-width: 1279px)';
export const MOBILE_QUERY = '(max-width: 1023px)';

/** Téléphone / petite tablette en portrait : on empile le plan et les widgets. */
export const useIsMobile = () => useMediaQuery(MOBILE_QUERY);
/** Téléphone seul : une colonne plein écran. */
export const useIsPhone = () => useMediaQuery(PHONE_QUERY);
/** Tablette tenue en portrait : deux colonnes empilées. */
export const useIsTablet = () => useMediaQuery(TABLET_QUERY);

/** Palier courant, posé sur `<html data-tier>` pour les réglages CSS. */
export function useTier() {
  const phone = useIsPhone();
  const tablet = useIsTablet();
  if (phone) return 'phone';
  if (tablet) return 'tablet';
  return 'desktop';
}
