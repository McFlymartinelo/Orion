import { afterEach, describe, expect, it, vi } from 'vitest';
import { lockLandscapeOnLargeScreen } from './fullscreen';

const originalMatchMedia = window.matchMedia;

/** Simule une PWA installée (`display-mode: standalone/fullscreen`). */
function mockPwaInstalled(installed) {
  Object.defineProperty(window, 'matchMedia', {
    value: vi.fn(() => ({
      matches: installed,
      addEventListener() {},
      removeEventListener() {},
    })),
    configurable: true,
  });
}

function mockViewport(width, height) {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: height, configurable: true });
}

function mockOrientationLock(lock) {
  Object.defineProperty(window.screen, 'orientation', {
    value: { lock },
    configurable: true,
  });
}

afterEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    value: originalMatchMedia,
    configurable: true,
  });
  delete window.screen.orientation;
  mockViewport(1024, 768);
  vi.restoreAllMocks();
});

describe('lockLandscapeOnLargeScreen', () => {
  it('verrouille le paysage sur une PWA installée en grand écran', async () => {
    mockPwaInstalled(true);
    mockViewport(1280, 800);
    const lock = vi.fn().mockResolvedValue();
    mockOrientationLock(lock);

    await expect(lockLandscapeOnLargeScreen()).resolves.toBe(true);
    expect(lock).toHaveBeenCalledWith('landscape');
  });

  it('verrouille aussi une tablette démarrée en portrait', async () => {
    mockPwaInstalled(true);
    mockViewport(800, 1280);
    const lock = vi.fn().mockResolvedValue();
    mockOrientationLock(lock);

    await expect(lockLandscapeOnLargeScreen()).resolves.toBe(true);
    expect(lock).toHaveBeenCalledWith('landscape');
  });

  it('laisse le téléphone libre', async () => {
    mockPwaInstalled(true);
    mockViewport(393, 852);
    const lock = vi.fn();
    mockOrientationLock(lock);

    await expect(lockLandscapeOnLargeScreen()).resolves.toBe(false);
    expect(lock).not.toHaveBeenCalled();
  });

  it('ne fait rien dans un onglet de navigateur', async () => {
    mockPwaInstalled(false);
    mockViewport(1280, 800);
    const lock = vi.fn();
    mockOrientationLock(lock);

    await expect(lockLandscapeOnLargeScreen()).resolves.toBe(false);
    expect(lock).not.toHaveBeenCalled();
  });

  it('ignore un verrou refusé par le navigateur', async () => {
    mockPwaInstalled(true);
    mockViewport(1280, 800);
    mockOrientationLock(vi.fn().mockRejectedValue(new Error('refusé')));

    await expect(lockLandscapeOnLargeScreen()).resolves.toBe(false);
  });
});
