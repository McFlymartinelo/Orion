/**
 * Détecte si Orion tourne déjà comme PWA installée (standalone/fullscreen)
 * ou dans le plein écran natif du navigateur.
 */
export function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  const standaloneMq = window.matchMedia(
    '(display-mode: standalone), (display-mode: fullscreen)'
  ).matches;
  const iosStandalone = window.navigator.standalone === true;
  return standaloneMq || iosStandalone;
}

/** `true` si le document est actuellement en plein écran navigateur. */
export function isBrowserFullscreen() {
  return Boolean(
    document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.msFullscreenElement
  );
}

/**
 * Demande le plein écran au navigateur et verrouille le paysage sur tablette.
 * Doit être appelé depuis un geste utilisateur.
 * @returns {Promise<boolean>} `true` si le plein écran a été accepté.
 */
export async function enterBrowserFullscreen() {
  const el = document.documentElement;
  const req =
    el.requestFullscreen ||
    el.webkitRequestFullscreen ||
    el.webkitRequestFullScreen ||
    el.msRequestFullscreen;
  if (!req) return false;
  await req.call(el);
  try {
    // Tablette : on garde l'orientation paysage. Téléphone : on laisse libre.
    if (window.innerWidth >= 1024) await screen.orientation?.lock?.('landscape');
  } catch {
    // Orientation lock non supporté / refusé — ignore
  }
  return true;
}

/** Quitte le plein écran navigateur, si actif. */
export async function exitBrowserFullscreen() {
  const fn =
    document.exitFullscreen ||
    document.webkitExitFullscreen ||
    document.msExitFullscreen;
  if (fn) await fn.call(document);
}

/**
 * PWA installée sur grand écran (tablette murale) : verrouille le paysage.
 * Le manifeste est statique (`orientation: 'any'`), il ne peut pas distinguer
 * téléphone et tablette : c'est donc le code qui force le paysage là où il
 * faut, et laisse le téléphone suivre sa rotation.
 * Sans effet dans un onglet de navigateur ou sur un écran < 1024 px.
 * @returns {Promise<boolean>} `true` si le paysage a été verrouillé.
 */
export async function lockLandscapeOnLargeScreen() {
  if (!isStandalonePwa()) return false;
  // Plus grand côté : une tablette en portrait (~800×1280) doit aussi être
  // verrouillée, alors qu'un téléphone (même en paysage) reste sous 1024.
  if (Math.max(window.innerWidth, window.innerHeight) < 1024) return false;
  try {
    await screen.orientation?.lock?.('landscape');
    return Boolean(screen.orientation?.lock);
  } catch {
    // Verrou refusé ou non supporté : la tablette murale reste de toute façon fixe.
    return false;
  }
}
