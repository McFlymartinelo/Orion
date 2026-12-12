import * as THREE from 'three';

/** Petit canvas 2D, jamais utilisé hors navigateur. */
function canvas2d(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Halo doux (blanc au centre → transparent), utilisé derrière la TV et pour
 * les sources lumineuses. Une seule texture est créée par showcase.
 */
export function createGlowTexture() {
  const canvas = canvas2d(256, 256);
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.42)');
  gradient.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Ombre douce elliptique posée sous l'objet (pas de shadow map coûteuse). */
export function createShadowTexture() {
  const canvas = canvas2d(256, 256);
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  gradient.addColorStop(0, 'rgba(0,0,0,0.60)');
  gradient.addColorStop(0.45, 'rgba(0,0,0,0.28)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Écran d'ambiance de la TV : dégradé nocturne, soleil bas et bandes d'aurore.
 * Généré une fois par ouverture de la fiche.
 */
export function createScreenTexture() {
  const canvas = canvas2d(960, 540);
  const ctx = canvas.getContext('2d');

  const sky = ctx.createLinearGradient(0, 0, 0, 540);
  sky.addColorStop(0, '#060b18');
  sky.addColorStop(0.45, '#0e1730');
  sky.addColorStop(0.75, '#241332');
  sky.addColorStop(1, '#080a12');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 960, 540);

  // Soleil / halo chaud en bas à droite.
  const sun = ctx.createRadialGradient(690, 350, 10, 690, 350, 230);
  sun.addColorStop(0, 'rgba(255,190,120,0.95)');
  sun.addColorStop(0.22, 'rgba(255,130,110,0.55)');
  sun.addColorStop(0.55, 'rgba(130,80,180,0.20)');
  sun.addColorStop(1, 'rgba(30,20,60,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 960, 540);

  // Bandes d'aurore translucides.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i += 1) {
    const y = 120 + i * 42;
    const band = ctx.createLinearGradient(0, y, 960, y - 40);
    band.addColorStop(0, 'rgba(56,189,248,0)');
    band.addColorStop(0.45, `rgba(125,211,252,${0.08 - i * 0.012})`);
    band.addColorStop(0.7, `rgba(196,181,253,${0.10 - i * 0.015})`);
    band.addColorStop(1, 'rgba(244,114,182,0)');
    ctx.strokeStyle = band;
    ctx.lineWidth = 26 + i * 8;
    ctx.beginPath();
    ctx.moveTo(-60, y + 30);
    ctx.bezierCurveTo(260, y - 70, 620, y + 90, 1020, y - 20);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Horizon + fines étoiles.
  ctx.fillStyle = 'rgba(4,8,16,0.55)';
  ctx.fillRect(0, 430, 960, 110);
  for (let i = 0; i < 70; i += 1) {
    const x = (i * 137.5) % 960;
    const y = (i * 73.3) % 300;
    const alpha = 0.12 + ((i * 17) % 30) / 100;
    ctx.fillStyle = `rgba(220,235,255,${alpha})`;
    ctx.fillRect(x, y, 1.4, 1.4);
  }

  // Vignette pour asseoir l'image dans la dalle.
  const vignette = ctx.createRadialGradient(480, 270, 160, 480, 270, 620);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, 960, 540);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Bandeau « textile » de l'unité intérieure PortaSplit : gris chaud constellé
 * de micro-taches, pour lire la matière tissu au lieu d'un plastique lisse.
 */
export function createFabricTexture() {
  const canvas = canvas2d(256, 256);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c2bfba';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 14000; i += 1) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = Math.random();
    ctx.fillStyle =
      v > 0.5
        ? `rgba(255,255,255,${0.05 + Math.random() * 0.16})`
        : `rgba(90,86,82,${0.04 + Math.random() * 0.12})`;
    ctx.fillRect(x, y, 1 + Math.random() * 1.4, 1 + Math.random() * 1.4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

/**
 * Petit afficheur de climatiseur : consigne claire sur fond transparent.
 * Utilisé par ClimModel (unité intérieure du Midea PortaSplit).
 */
export function createClimateDisplayTexture(consigne = 21) {
  const canvas = canvas2d(256, 128);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = '#f7f5f1';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '300 96px Inter, system-ui, sans-serif';
  ctx.fillText(String(consigne), 128, 66);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Signature « ⊂ Midea » du bandeau, en clair sur fond transparent. */
export function createMideaLogoTexture() {
  const canvas = canvas2d(512, 128);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.strokeStyle = 'rgba(240,238,234,0.92)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(52, 64, 30, Math.PI * 0.62, Math.PI * 0.38, false);
  ctx.stroke();
  ctx.fillStyle = 'rgba(240,238,234,0.92)';
  ctx.font = '500 62px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('Midea', 96, 68);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
