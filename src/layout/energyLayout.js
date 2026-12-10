// Placement libre de la page Énergie : chaque carte a une position (x, y) et
// une taille (w, h) en cellules de la grille de 12 colonnes. Déplacer ou
// agrandir une carte décale vers le bas celles qui se trouvent dessous, au lieu
// de refuser le changement.

export const ENERGY_COLS = 12;
export const MAX_ENERGY_ROWS = 200;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Rectangle en pixels d'une carte dans la scène. */
export function widgetRect(region, widget) {
  return {
    left: widget.x * (region.cw + region.gap),
    top: widget.y * region.row,
    width: widget.w * region.cw + (widget.w - 1) * region.gap,
    height: widget.h * region.row - region.gap,
  };
}

/** Nombre de lignes occupées par la disposition (bord bas de la carte la plus basse). */
export function widgetsBottom(widgets) {
  return widgets.reduce((max, widget) => Math.max(max, widget.y + widget.h), 0);
}

/** Vérifie que deux rectangles de cellules se chevauchent. */
export function overlaps(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/** Position de cellule la plus proche d'un point (px) pour une carte de largeur `width`. */
export function snapCell(region, point, width) {
  return {
    x: clamp(Math.round(point.left / (region.cw + region.gap)), 0, ENERGY_COLS - width),
    y: Math.max(0, Math.round(point.top / region.row)),
  };
}

/**
 * Garde la carte `fixedId` exactement là où elle est, et décale vers le bas
 * toutes les cartes qui la chevauchent (puis celles qui se chevauchent à leur
 * tour). L'ordre du tableau d'entrée est conservé.
 */
export function resolveLayout(widgets, fixedId) {
  const fixed = widgets.find((widget) => widget.id === fixedId);
  if (!fixed) return widgets;

  const placed = [fixed];
  const result = new Map([[fixed.id, fixed]]);

  const others = widgets
    .filter((widget) => widget.id !== fixedId)
    .sort((a, b) => a.y - b.y || a.x - b.x);

  for (const widget of others) {
    let y = widget.y;
    let guard = 0;
    let blockers = placed.filter((placedWidget) => overlaps({ ...widget, y }, placedWidget));
    while (blockers.length) {
      y = Math.max(...blockers.map((blocker) => blocker.y + blocker.h));
      blockers = placed.filter((placedWidget) => overlaps({ ...widget, y }, placedWidget));
      if (++guard > 500) break;
    }
    const next = { ...widget, y };
    placed.push(next);
    result.set(widget.id, next);
  }

  return widgets.map((widget) => result.get(widget.id));
}

/** Déplace une carte en (x, y) puis résout les chevauchements. */
export function moveWidget(widgets, id, x, y) {
  const target = widgets.find((widget) => widget.id === id);
  if (!target) return widgets;
  const nextX = clamp(Math.round(x), 0, ENERGY_COLS - target.w);
  const nextY = Math.max(0, Math.round(y));
  if (nextX === target.x && nextY === target.y) return widgets;
  return resolveLayout(
    widgets.map((widget) => (widget.id === id ? { ...widget, x: nextX, y: nextY } : widget)),
    id
  );
}

/**
 * Change la largeur (`w`) ou la hauteur (`h`) d'une carte, puis résout les
 * chevauchements. `widgets` doit être la disposition de référence (celle du
 * début du redimensionnement) pour que réduire la taille restaure les cartes
 * décalées.
 */
export function resizeWidget(widgets, id, patch) {
  const target = widgets.find((widget) => widget.id === id);
  if (!target) return widgets;
  const next = { ...target };
  if (patch.w != null) {
    next.w = clamp(Math.round(patch.w), 1, ENERGY_COLS - target.x);
  }
  if (patch.h != null) {
    next.h = clamp(Math.round(patch.h), 1, MAX_ENERGY_ROWS);
  }
  return resolveLayout(
    widgets.map((widget) => (widget.id === id ? next : widget)),
    id
  );
}
