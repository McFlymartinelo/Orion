import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useLayoutStore from '../store/useLayoutStore';

vi.mock('./confort/PageConfort', () => ({ default: () => <p>nouveau confort</p> }));
vi.mock('./energie/PageEnergie', () => ({ default: () => <p>nouvelle énergie</p> }));
vi.mock('./maison/PageMaison', () => ({ default: () => <p>nouvelle maison</p> }));
vi.mock('./telephone/MaisonTelephone', () => ({ default: () => <p>maison du téléphone</p> }));
vi.mock('./maison/PanneauTele', () => ({ default: () => <p>télécommande</p> }));
vi.mock('../components/RoomsPage', () => ({ default: () => <p>écran pièces</p> }));

const { default: RefonteApp } = await import('./RefonteApp');

/** Simule un téléphone (`true`) ou une tablette (`false`) pour les requêtes média. */
const appareil = (telephone) =>
  vi.stubGlobal('matchMedia', () => ({ matches: telephone, addEventListener() {}, removeEventListener() {} }));

describe('RefonteApp', () => {
  beforeEach(() => act(() => useLayoutStore.getState().setNewInterface(true)));
  afterEach(() => act(() => useLayoutStore.getState().setNewInterface(false)));

  it('tablette : navigue, met en veille et revient à l’ancienne interface', () => {
    appareil(false);
    const onSleep = vi.fn();
    render(<RefonteApp onSleep={onSleep} />);
    expect(screen.getByText('nouvelle maison')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Confort/ }));
    expect(screen.getByText('nouveau confort')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Énergie' }));
    expect(screen.getByText('nouvelle énergie')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Veille' }));
    expect(onSleep).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }));
    fireEvent.click(screen.getByRole('switch', { name: /Nouvelle interface/ }));
    expect(useLayoutStore.getState()).toMatchObject({ newInterface: false, page: 'home' });
  });

  it('téléphone : cinq onglets, dont TV et Plus', () => {
    appareil(true);
    render(<RefonteApp onSleep={() => {}} />);
    expect(screen.getByText('maison du téléphone')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'TV' }));
    expect(screen.getByText('télécommande')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confort' }));
    expect(screen.getByText('nouveau confort')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Plus' }));
    fireEvent.click(screen.getByRole('button', { name: /^Réglages/ }));
    expect(screen.getByRole('switch', { name: /Nouvelle interface/ })).toBeTruthy();
    // Changer d'onglet referme l'écran ouvert dans Plus.
    fireEvent.click(screen.getByRole('button', { name: 'Maison' }));
    fireEvent.click(screen.getByRole('button', { name: 'Plus' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Plus');
  });
});

describe('réglage newInterface', () => {
  it('est désactivé par défaut et réserve les nouvelles pages à la refonte', () => {
    const { setPage, setNewInterface } = useLayoutStore.getState();
    expect(useLayoutStore.getState().newInterface).toBe(false);
    setPage('settings');
    expect(useLayoutStore.getState().page).toBe('home');
    setNewInterface(true);
    setPage('settings');
    expect(useLayoutStore.getState().page).toBe('settings');
    setNewInterface(false);
    expect(useLayoutStore.getState().page).toBe('home');
  });
});
