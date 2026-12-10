// Couleurs proposées pour l'Ambilight Philips (partagées par la télécommande
// et la carte TV de la fiche pièce).

export const AMBILIGHT_COLORS = [
  { name: 'Ambre', hex: '#f5b453' },
  { name: 'Bleu', hex: '#7dd3fc' },
  { name: 'Violet', hex: '#a78bfa' },
  { name: 'Vert', hex: '#22c55e' },
  { name: 'Rouge', hex: '#ef4444' },
  { name: 'Rose', hex: '#ec4899' },
  { name: 'Blanc', hex: '#f8fafc' },
];

/** Convertit une couleur `#rrggbb` au format attendu par jointSPACE. */
export function hexToRgb(hex) {
  const value = parseInt(hex.replace('#', ''), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}
