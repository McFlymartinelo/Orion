/**
 * Moteur de placement des widgets (module pur, sans React).
 *
 * L'espace utile est en « L » : la colonne à droite du plan (région `right`),
 * puis la bande sous le plan (région `bottom`). Chaque région est une grille
 * de 12 colonnes ; la hauteur est comptée en lignes de `row` px (10 à 16 px
 * selon la taille de l'écran, voir `gridDensity`).
 *
 * La colonne de droite s'étend sur toute la hauteur de la scène : un widget
 * qui a une hauteur explicite peut donc descendre sous le plan, dans la bande
 * du bas. Les collisions entre les deux régions sont testées en pixels.
 *
 * Une largeur / hauteur non personnalisée (widget.w / widget.h absents) suit la
 * taille par défaut du type et peut se réduire pour combler un trou.
 */

export const COLS = 12;
export const GAP = 10;
export const ROW = 10;
export const SPLITTER_W = 14;
export const MAX_PLACEHOLDER_ROWS = 16;
export const REGIONS = ['right', 'bottom'];

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/** Nombre de lignes nécessaires pour une hauteur visible de `px`. */
export const rowsFor = (px, row = ROW, gap = GAP) => Math.ceil((px + gap) / row);

/**
 * Densité de la grille selon la hauteur de la scène : les lignes restent
 * confortables sur PC (écran plus grand = lignes plus hautes), sans changer
 * le rendu de la tablette 1280×800.
 *
 * `airy` (web / PC) élargit la gouttière : les cartes respirent nettement en
 * haut et en bas au lieu de se toucher. La tablette garde la gouttière serrée
 * pour conserver toutes ses cartes à l'écran.
 */
export function gridDensity(height, airy = false) {
  const row = Math.round(clamp((height || 800) / 90, ROW, 16));
  return { row, gap: Math.round(row * (airy ? 1.8 : 1.1)) };
}

/**
 * Bornes de largeur du plan (px) selon la largeur disponible. `maxPlanW`
 * plafonne le plan sur les très grands écrans (ultrawide) pour qu'il ne
 * devienne pas une bande vide : au-delà, l'espace part aux widgets.
 */
export function heroBounds(width, maxPlanW = Infinity) {
  const baseMin = Math.round(width * 0.28);
  const max = Math.min(width - SPLITTER_W - 300, Math.round(maxPlanW));
  const min = Math.min(baseMin, Math.round(maxPlanW * 0.9));
  return { min: Math.max(0, Math.min(min, max)), max: Math.max(0, max) };
}

export function clampHeroWidth(width, frac, maxPlanW = Infinity) {
  const b = heroBounds(width, maxPlanW);
  return clamp(Math.round(frac * width), b.min, b.max);
}

/** Géométrie d'une grille pleine largeur (page Énergie, sans plan). */
export function computeFullMetrics({ width, height, row = ROW, gap = GAP }) {
  const region = {
    ox: 0,
    oy: 0,
    W: width,
    H: height,
    cw: (width - gap * (COLS - 1)) / COLS,
    rows: Math.max(0, Math.floor((height + gap) / row)),
    row,
    gap,
  };
  region.autoRows = region.rows;
  return {
    right: region,
    bottom: { ox: 0, oy: 0, W: 0, H: 0, cw: 0, rows: 0, autoRows: 0, row, gap },
  };
}

/** Géométrie des deux régions pour une largeur de plan donnée. */
export function computeMetrics({
  width,
  height,
  heroW,
  heroH,
  row = ROW,
  gap = GAP,
  // Sur le palier tablette, la colonne de droite s'arrête à la hauteur du plan
  // pour laisser la bande du bas s'étendre sur toute la largeur.
  rightHeight = height,
}) {
  const mk = (ox, oy, w, h) => ({
    ox,
    oy,
    W: w,
    H: h,
    cw: (w - gap * (COLS - 1)) / COLS,
    rows: Math.max(0, Math.floor((h + gap) / row)),
    row,
    gap,
  });

  const right = mk(heroW + SPLITTER_W, 0, width - heroW - SPLITTER_W, rightHeight);
  // Hauteur « automatique » de la colonne de droite : celle du plan. Les widgets
  // sans hauteur explicite restent dans cette zone ; ceux que l'on a étirés
  // peuvent utiliser toute la hauteur de l'écran.
  right.autoRows = Math.max(0, Math.floor((heroH + gap) / row));

  return {
    right,
    bottom: mk(0, heroH + gap, width, height - heroH - gap),
  };
}

/** Plus petit nombre de colonnes dont la largeur en px atteint `px` (null si impossible). */
export function spanFor(region, px) {
  for (let s = 1; s <= COLS; s += 1) {
    if (s * region.cw + (s - 1) * region.gap >= px) return s;
  }
  return null;
}

/**
 * Emprise d'une cellule pour les tests de collision. On utilise la cellule
 * entière (gouttière comprise) et non la taille visible : sinon un widget
 * pourrait démarrer une ligne plus tôt et manger la gouttière, ce qui collait
 * les cartes verticalement malgré un `gap` généreux.
 */
function footprint(region, row, col, span, rows) {
  return {
    left: region.ox + col * (region.cw + region.gap),
    top: region.oy + row * region.row,
    width: span * region.cw + (span - 1) * region.gap,
    height: rows * region.row,
  };
}

/** Rectangle visible (sans le GAP de fin) : sert au rendu. */
function visibleRect(region, row, col, span, rows) {
  return {
    left: region.ox + col * (region.cw + region.gap),
    top: region.oy + row * region.row,
    width: span * region.cw + (span - 1) * region.gap,
    height: rows * region.row - region.gap,
  };
}

function overlaps(a, b) {
  return (
    a.left < b.left + b.width &&
    a.left + a.width > b.left &&
    a.top < b.top + b.height &&
    a.top + a.height > b.top
  );
}

function isFree(rects, region, row, col, span, rows) {
  const rect = footprint(region, row, col, span, rows);
  return !rects.some((other) => overlaps(rect, other));
}

function findSpot(rects, region, span, rows, maxStartRow = region.rows - rows) {
  for (let r = 0; r <= maxStartRow; r += 1) {
    for (let c = 0; c + span <= COLS; c += 1) {
      if (isFree(rects, region, r, c, span, rows)) return { row: r, col: c };
    }
  }
  return null;
}

/** Même chose, mais dans une colonne imposée (widgets de la disposition par défaut). */
function findSpotInCol(rects, region, span, rows, col, maxStartRow) {
  for (let r = 0; r <= maxStartRow; r += 1) {
    if (isFree(rects, region, r, col, span, rows)) return { row: r, col };
  }
  return null;
}

function sizeIn(widget, type, regionName, region, forceMin) {
  const minSpan = spanFor(region, type.minW);
  const minRows = rowsFor(type.minH, region.row, region.gap);
  if (!minSpan || minRows > region.rows) return null;

  // Largeur par défaut des widgets sans largeur choisie : 3 colonnes quand la
  // zone est large (PC / ultrawide), 2 sur écran moyen, 1 sur tablette paysage.
  // Bande du bas : 4 par rangée, 3 sur très grand écran.
  const defaultSpan =
    regionName === 'right'
      ? region.W >= 1200
        ? COLS / 3
        : region.W >= 700
          ? COLS / 2
          : COLS
      : region.W >= 2200
        ? 3
        : 4;
  const span = forceMin ? minSpan : clamp(widget.w ?? defaultSpan, minSpan, COLS);

  const autoRows = regionName === 'right' ? region.autoRows ?? region.rows : region.rows;
  // Hauteur explicite = l'utilisateur a étiré le widget : il peut dépasser la
  // ligne du plan et descendre jusqu'en bas de la scène.
  const maxRows = forceMin || widget.h != null ? region.rows : Math.min(region.rows, autoRows);
  // La disposition par défaut est calibrée pour 3 colonnes. Sur une zone plus
  // étroite, on réduit ses hauteurs pour que davantage de widgets tiennent ;
  // une hauteur réglée à la main (`hLocked`) est toujours respectée.
  const capacity = region.W >= 1200 ? 3 : region.W >= 700 ? 2 : 1;
  const scale = capacity === 3 ? 1 : capacity === 2 ? 0.72 : 0.5;
  const wanted =
    widget.h != null
      ? widget.hLocked
        ? widget.h
        : Math.max(1, Math.round(widget.h * scale))
      : type.defR;
  const rows = forceMin ? minRows : clamp(wanted, minRows, maxRows);
  if (rows > maxRows) return null;

  return { span, rows, minSpan, minRows };
}

function place(rects, widget, type, regionName, region, forceMin) {
  const base = sizeIn(widget, type, regionName, region, forceMin);
  if (!base) return null;

  // Colonne imposée (0/1/2) : uniquement quand la zone tient sur 3 colonnes.
  // Sinon on laisse le moteur choisir la meilleure place.
  const colHint =
    regionName === 'right' && widget.col != null && base.span * 3 === COLS
      ? clamp(Math.round(widget.col), 0, 2)
      : -1;

  // Largeur non personnalisée : on peut réduire pour combler un trou situé plus haut.
  const spans = [];
  if (colHint >= 0 || widget.w != null || forceMin) spans.push(base.span);
  else for (let s = base.span; s >= base.minSpan; s -= 1) spans.push(s);

  // Sans hauteur explicite, un widget de la colonne de droite reste au-dessus
  // de la ligne du plan : la bande du bas conserve sa largeur.
  const autoStart = regionName === 'right' && !forceMin && widget.h == null;
  const maxStartRow = autoStart
    ? Math.min(region.rows - base.rows, (region.autoRows ?? region.rows) - base.rows)
    : region.rows - base.rows;

  let best = null;
  for (const s of spans) {
    let spot =
      colHint >= 0
        ? findSpotInCol(rects, region, s, base.rows, colHint * base.span, maxStartRow)
        : null;
    // Colonne pleine : on retombe sur le placement automatique plutôt que de masquer.
    if (!spot) spot = findSpot(rects, region, s, base.rows, maxStartRow);
    if (!spot) continue;
    if (!best || spot.row < best.row || (spot.row === best.row && s > best.span)) {
      best = { ...spot, span: s };
    }
  }
  return best && { ...base, ...best };
}

/**
 * Étire les widgets du bas pour qu'ils touchent le bord de leur région.
 *
 * Chaque widget ne peut descendre que dans les colonnes qu'il occupe déjà : on
 * s'arrête au premier widget situé dessous. Les widgets côte à côte peuvent
 * donc finir à des hauteurs différentes, mais toute la hauteur disponible est
 * utilisée (plus de bande vide en bas de la page Énergie).
 */
function stretchToFill(placements, metrics) {
  const byRegion = new Map();
  for (const placement of placements) {
    const list = byRegion.get(placement.region) ?? [];
    list.push(placement);
    byRegion.set(placement.region, list);
  }

  for (const [regionName, list] of byRegion) {
    const region = metrics[regionName];
    if (!region || region.rows <= 0) continue;

    // Du bas vers le haut : un widget étiré ne décale jamais celui du dessus.
    list.sort((a, b) => b.row - a.row);
    for (const placement of list) {
      let limit = region.rows;
      for (const other of list) {
        if (other === placement || other.row < placement.row) continue;
        const horizontalOverlap =
          other.col < placement.col + placement.span &&
          other.col + other.span > placement.col;
        if (horizontalOverlap && other.row >= placement.row + placement.rows) {
          limit = Math.min(limit, other.row);
        }
      }
      const targetRows = limit - placement.row;
      if (targetRows > placement.rows) placement.rows = targetRows;
    }
  }
}

/**
 * Place tous les widgets dans l'ordre. En mode strict, renvoie `{ ok: false }` dès
 * qu'un widget ne tient pas ; en mode `lenient`, retente à taille minimale puis
 * ignore les widgets qui ne tiennent vraiment pas (`ok` reste false).
 *
 * `options.fill` étire les widgets du bas jusqu'au bord bas de la grille.
 */
export function pack(widgets, metrics, types, lenient = false, options = {}) {
  const rects = [];
  const placements = [];
  let ok = true;

  for (const widget of widgets) {
    const type = types[widget.type];
    let placed = null;
    let region = null;
    for (const force of lenient ? [false, true] : [false]) {
      for (const name of REGIONS) {
        placed = place(rects, widget, type, name, metrics[name], force);
        if (placed) {
          region = name;
          break;
        }
      }
      if (placed) break;
    }
    if (!placed) {
      ok = false;
      if (!lenient) return { ok: false, placements: [], occ: rects };
      continue;
    }
    const placement = { widget, region, ...placed };
    placements.push(placement);
    const regionMetrics = metrics[region];
    rects.push({
      ...footprint(regionMetrics, placement.row, placement.col, placement.span, placement.rows),
      region,
    });
  }

  if (ok && options.fill) {
    stretchToFill(placements, metrics);
    // Les emprises servent au calcul de la zone libre : on les reconstruit avec
    // les hauteurs étirées.
    rects.length = 0;
    for (const placement of placements) {
      const regionMetrics = metrics[placement.region];
      rects.push({
        ...footprint(
          regionMetrics,
          placement.row,
          placement.col,
          placement.span,
          placement.rows
        ),
        region: placement.region,
      });
    }
  }

  return { ok, placements, occ: rects };
}

/** Rectangle libre (en cellules) où un widget au moins pourrait tenir, ou null. */
export function freeRect(rects, metrics, types) {
  const typeList = Object.values(types);

  for (const name of REGIONS) {
    const region = metrics[name];
    const minRows = Math.min(...typeList.map((t) => rowsFor(t.minH, region.row, region.gap)));
    if (region.rows <= 0 || minRows > region.rows) continue;
    const spans = typeList.map((t) => spanFor(region, t.minW)).filter(Boolean);
    if (!spans.length) continue;
    const minSpan = Math.min(...spans);

    // Le bouton « Ajouter » de la colonne de droite reste dans la hauteur du
    // plan, pour laisser la bande du bas en pleine largeur.
    const maxStartRow =
      name === 'right'
        ? Math.min(region.rows - minRows, (region.autoRows ?? region.rows) - minRows)
        : region.rows - minRows;
    if (maxStartRow < 0) continue;

    const spot = findSpot(rects, region, minSpan, minRows, maxStartRow);
    if (!spot) continue;

    // Le bouton « Ajouter » reste compact : il ne s’étire pas sur toute la
    // largeur d’un écran ultrawide.
    const maxSpan = region.W >= 2200 ? 3 : region.W >= 1500 ? 4 : 6;
    const maxRows = Math.min(MAX_PLACEHOLDER_ROWS, region.W >= 1500 ? 10 : 16);
    let span = minSpan;
    while (
      span < maxSpan &&
      spot.col + span < COLS &&
      isFree(rects, region, spot.row, spot.col + span, 1, minRows)
    ) {
      span += 1;
    }
    let rows = minRows;
    while (
      rows < maxRows &&
      spot.row + rows < region.rows &&
      isFree(rects, region, spot.row + rows, spot.col, span, 1)
    ) {
      rows += 1;
    }
    return { region: name, ...spot, span, rows };
  }
  return null;
}

/**
 * Tente d'ajouter un widget : taille par défaut, puis tailles réduites jusqu'à ce
 * que l'ensemble tienne. Renvoie le widget (avec w/h éventuels) ou null.
 */
export function tryAdd(widgets, typeId, metrics, types, makeId) {
  const type = types[typeId];
  const { row, gap } = metrics.right;
  const minRows = rowsFor(type.minH, row, gap);
  for (const variant of [{}, { h: minRows }, { w: 1 }, { w: 1, h: minRows }]) {
    const candidate = {
      id: makeId(),
      type: typeId,
      room: type.room ? type.defaultRoom ?? 'sejour' : 'all',
      ...variant,
    };
    if (pack([...widgets, candidate], metrics, types).ok) return candidate;
  }
  return null;
}

export const canAddAny = (widgets, metrics, types) =>
  Object.keys(types).some((id) => tryAdd(widgets, id, metrics, types, () => '_probe'));

/** True si `widgets` avec `patch` appliqué à `id` tient toujours à l'écran. */
export function fitsWith(widgets, id, patch, metrics, types, options = {}) {
  const next = widgets.map((w) => (w.id === id ? { ...w, ...patch } : w));
  return pack(next, metrics, types, false, options).ok;
}

/** Rectangle en px d'un placement, dans le repère de la scène. */
export function placementRect(p, metrics) {
  return visibleRect(metrics[p.region], p.row, p.col, p.span, p.rows);
}

export { clamp };
