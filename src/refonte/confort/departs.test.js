import { describe, expect, it } from 'vitest';
import { DEFAULT_COMFORT_PROFILE as profil } from '../../store/useComfortStore';
import { ECART_UTILE, comparerDeparts, copActuel } from './departs';

const HEURE = 3_600_000;
/** Températures heure par heure du 28 décembre 2026 (lundi), répétées 4 jours. */
const FROID = [5, 4, 3, 2, 1, 0, 0, -1, -1, 0, 1, 3, 4, 5, 5, 5, 4, 2, 1, 1, 0, 0, 0, 0];
const le = (jour, h, m = 0) => new Date(2026, 11, jour, h, m).getTime();
const previsions = Array.from({ length: 96 }, (_, i) => ({
  at: new Date(le(28, 0) + i * HEURE).toISOString(),
  temp: FROID[i % 24],
}));
const programme = {
  enabled: true,
  days: [1, 2, 3, 4, 5],
  events: [
    { id: 's-comfort-morning', at: '06:50', on: true, mode: 'heat', targetTemp: 20 },
    { id: 's-comfort-evening', at: '15:30', on: true, mode: 'heat', targetTemp: 21 },
  ],
};
const base = { quand: 'soir', programme, profil, previsions, dedans: 20, maintenant: le(28, 20, 42) };
const a = (r, h, m = 0) => r.departs.find((d) => d.ts === le(29, h, m));

describe('comparerDeparts', () => {
  it('compare les départs de demain soir à une clim laissée allumée', () => {
    const r = comparerDeparts(base);
    expect(r.pretTs).toBe(le(29, 17));
    expect(r.coupureTs).toBe(le(29, 9));
    expect(a(r, 9).gain).toBe(0);
    // Couper la clim puis repartir l'après-midi, au plus doux, est le plus économe.
    expect(a(r, 14, 30).gain).toBeGreaterThan(100);
    expect(a(r, 14, 30).gain).toBeGreaterThan(a(r, 11).gain);
    expect(a(r, 14, 30).cop).toBeGreaterThan(r.reference.cop);
    expect(a(r, 16, 30)).toMatchObject({ atteint: false });
    r.departs.forEach((d) => expect(d.gain).toBe(r.reference.wh - d.wh));
  });

  it('garde le départ prévu quand changer n’apporte presque rien', () => {
    const matin = (at) =>
      comparerDeparts({
        ...base,
        quand: 'matin',
        programme: { ...programme, events: [{ ...programme.events[0], at }] },
      });
    const ecart = (r) => Math.max(...r.departs.filter((d) => d.atteint).map((d) => d.gain)) - r.departs.find((d) => d.prevu).gain;
    const r = matin('05:10');
    expect(r.departs.filter((d) => d.prevu)).toHaveLength(1);
    expect(r.departs[0].ts).toBe(le(29, 4));
    expect(ecart(r)).toBeLessThan(ECART_UTILE);
    expect(r.conseil).toMatchObject({ ts: le(29, 5, 10), prevu: true });
    // Dès l'écart utile, le meilleur départ est proposé.
    const limite = matin('05:50');
    expect(ecart(limite)).toBeGreaterThanOrEqual(ECART_UTILE);
    expect(limite.conseil.prevu).toBe(false);
  });

  it('pendant la coupure, compare à un lancement immédiat depuis la température mesurée', () => {
    const r = comparerDeparts({ ...base, dedans: 19, maintenant: le(28, 12, 10) });
    expect(r).toMatchObject({ enCours: true, pretTs: le(28, 17) });
    expect(r.reference.ts).toBe(le(28, 12, 10));
    expect(r.departs[0].ts).toBe(le(28, 12, 30));
  });

  it('saute le week-end et refuse d’inventer une météo', () => {
    const vendredi = new Date(2027, 0, 1, 20).getTime();
    expect(comparerDeparts({ ...base, maintenant: vendredi })).toBeNull();
    expect(comparerDeparts({ ...base, previsions: undefined })).toBeNull();
    expect(comparerDeparts({ ...base, previsions: previsions.slice(20, 32) })).toBeNull();
  });

  it('fonctionne sans programme, avec les réglages de confort', () => {
    const r = comparerDeparts({ ...base, programme: null });
    expect(r).toMatchObject({ etape: null, cible: profil.eveningTarget });
    expect(r.departs.some((d) => d.prevu)).toBe(false);
  });
});

describe('copActuel', () => {
  it('suit la température extérieure et le mode du programme', () => {
    expect(copActuel(programme, 8)).toBeCloseTo(3.4);
    expect(copActuel(null, null)).toBeNull();
    const froid = { events: [{ ...programme.events[1], mode: 'cool' }] };
    expect(copActuel(froid, 30)).toBeCloseTo(2.9);
  });
});
