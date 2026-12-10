import { describe, expect, it } from 'vitest';
import {
  moveWidget,
  overlaps,
  resizeWidget,
  resolveLayout,
  snapCell,
  widgetRect,
  widgetsBottom,
} from './energyLayout';

const REGION = { cw: 80, gap: 10, row: 10 };
const LAYOUT = [
  { id: 'a', x: 0, y: 0, w: 6, h: 2 },
  { id: 'b', x: 6, y: 0, w: 6, h: 2 },
  { id: 'c', x: 0, y: 2, w: 12, h: 2 },
];

describe('widgetRect', () => {
  it('convertit les cellules en pixels', () => {
    expect(widgetRect(REGION, { x: 2, y: 3, w: 2, h: 4 })).toEqual({
      left: 180,
      top: 30,
      width: 170,
      height: 30,
    });
  });
});

describe('snapCell', () => {
  it('colle au coin de cellule le plus proche', () => {
    expect(snapCell(REGION, { left: 175, top: 26 }, 2)).toEqual({ x: 2, y: 3 });
  });

  it('borne la carte dans la grille', () => {
    expect(snapCell(REGION, { left: -500, top: -400 }, 4)).toEqual({ x: 0, y: 0 });
    expect(snapCell(REGION, { left: 5000, top: 20 }, 4)).toEqual({ x: 8, y: 2 });
  });
});

describe('moveWidget', () => {
  it('pose la carte à la position demandée', () => {
    const next = moveWidget(LAYOUT, 'a', 6, 0);
    expect(next.find((w) => w.id === 'a')).toMatchObject({ x: 6, y: 0 });
  });

  it('décale vers le bas les cartes qui se chevauchent', () => {
    const next = moveWidget(LAYOUT, 'a', 6, 0);
    expect(next.find((w) => w.id === 'b')).toMatchObject({ x: 6, y: 2 });
    expect(next.find((w) => w.id === 'c')).toMatchObject({ y: 4 });
  });

  it('ne fait rien à une position identique', () => {
    expect(moveWidget(LAYOUT, 'a', 0, 0)).toBe(LAYOUT);
  });
});

describe('resizeWidget', () => {
  it('agrandit une carte et pousse les voisines vers le bas', () => {
    const next = resizeWidget(LAYOUT, 'a', { w: 12 });
    expect(next.find((w) => w.id === 'a')).toMatchObject({ w: 12 });
    expect(next.find((w) => w.id === 'b').y).toBeGreaterThanOrEqual(2);
  });

  it('revenir à la taille de départ restaure les cartes poussées', () => {
    const enlarged = resizeWidget(LAYOUT, 'a', { w: 12 });
    const restored = resizeWidget(LAYOUT, 'a', { w: 6 });
    expect(restored).toEqual(LAYOUT);
    expect(enlarged).not.toEqual(restored);
  });

  it('borne la largeur à la place restante', () => {
    const next = resizeWidget(LAYOUT, 'b', { w: 20 });
    expect(next.find((w) => w.id === 'b')).toMatchObject({ x: 6, w: 6 });
  });
});

describe('resolveLayout', () => {
  it('garde la carte fixée exactement où elle est', () => {
    const next = resolveLayout(
      [
        { id: 'a', x: 3, y: 4, w: 4, h: 3 },
        { id: 'b', x: 0, y: 0, w: 12, h: 2 },
      ],
      'a'
    );
    expect(next.find((w) => w.id === 'a')).toMatchObject({ x: 3, y: 4 });
  });
});

describe('helpers', () => {
  it('détecte le chevauchement de cellules', () => {
    expect(overlaps({ x: 0, y: 0, w: 2, h: 2 }, { x: 1, y: 1, w: 2, h: 2 })).toBe(true);
    expect(overlaps({ x: 0, y: 0, w: 2, h: 2 }, { x: 2, y: 0, w: 2, h: 2 })).toBe(false);
  });

  it('calcule le bord bas de la disposition', () => {
    expect(widgetsBottom(LAYOUT)).toBe(4);
  });
});
