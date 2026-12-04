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
