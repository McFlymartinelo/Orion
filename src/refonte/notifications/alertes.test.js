import { beforeEach, describe, expect, it } from 'vitest';
import useNotificationsStore, { cleBandeau } from '../../store/useNotificationsStore';
import { aAnnoncer, enCours, plusTot, textePasse } from './alertes';

const T = new Date(2026, 11, 27, 20, 42).getTime();
const MIN = 60_000;
const alerte = (id, plus = {}) => ({
  id, severity: 'warning', title: id, message: `${id}.`, debut: T, alerteA: T, fin: null, rappelA: null, ...plus,
});
const annonce = (journal, plus = {}, now = T) =>
  aAnnoncer({ journal, fermes: [], calme: false, test: null, ...plus }, now)?.id;

describe('bandeau', () => {
  const urgente = alerte('co2', { severity: 'critical', alerteA: T - 60 * MIN });

  it('annonce l’urgence d’abord, même ancienne ; le reste seulement s’il est récent', () => {
    expect(annonce([alerte('hue'), urgente])).toBe('co2');
    expect(annonce([alerte('hue')])).toBe('hue');
    expect(annonce([alerte('hue')], {}, T + 3 * MIN)).toBeUndefined();
  });

  it('se tait si l’alerte est fermée, finie ou reportée', () => {
    expect(annonce([urgente], { fermes: [cleBandeau(urgente)] })).toBeUndefined();
    expect(annonce([{ ...urgente, fin: T }])).toBeUndefined();
    expect(annonce([{ ...urgente, rappelA: T + MIN }])).toBeUndefined();
    // Rappelée : l'annonce change, la fermeture d'avant ne compte plus.
    expect(annonce([{ ...urgente, alerteA: T }], { fermes: [cleBandeau(urgente)] })).toBe('co2');
  });

  it('la nuit, ne garde que l’urgence', () => {
    expect(annonce([alerte('hue')], { calme: true })).toBeUndefined();
    expect(annonce([urgente], { calme: true })).toBe('co2');
  });
});

describe('liste', () => {
  it('sépare ce qui dure de ce qui est passé', () => {
    const journal = [
      alerte('hue'),
      alerte('feu', { severity: 'info', debut: T - MIN }),
      alerte('co2', { fin: T, resolue: true, debut: T - 2 * MIN }),
      alerte('hier', { fin: T, debut: T - 24 * 60 * MIN }),
    ];
    expect(enCours(journal).map((a) => a.id)).toEqual(['hue']);
    expect(plusTot(journal, T).map((a) => a.id)).toEqual(['feu', 'co2']);
    expect(textePasse(journal[2])).toBe('co2. Retour à la normale à 20:42.');
    expect(textePasse(journal[1])).toBe('feu.');
  });
});

describe('store', () => {
  beforeEach(() => useNotificationsStore.setState({ journal: [], fermes: [], test: null }));

  it('retient les bandeaux fermés et ignore une réponse invalide', () => {
    const { appliquer, fermer, montrerTest } = useNotificationsStore.getState();
    appliquer({ journal: [alerte('hue')], calme: true });
    appliquer({ error: 'panne' });
    expect(useNotificationsStore.getState()).toMatchObject({ calme: true, journal: [{ id: 'hue' }] });
    montrerTest({ id: 'test-1', title: 'Test Orion' });
    expect(useNotificationsStore.getState().test).toMatchObject({ title: 'Test Orion', fin: null });
    fermer([alerte('hue')]);
    expect(useNotificationsStore.getState()).toMatchObject({ test: null, fermes: [`hue/${T}`] });
    expect(localStorage.getItem('orion-bandeaux-fermes-v1')).toContain('hue');
  });
});
