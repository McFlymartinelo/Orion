import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useIdle from './useIdle';

describe('useIdle', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('sleep() met en veille aussitôt, puis un geste ultérieur réveille', () => {
    const { result } = renderHook(() => useIdle({ timeoutMs: 180000 }));
    act(() => result.current.sleep());
    act(() => window.dispatchEvent(new Event('pointermove')));
    expect(result.current.idle).toBe(true);
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current.idle).toBe(true);
    act(() => window.dispatchEvent(new Event('pointerdown')));
    expect(result.current.idle).toBe(false);
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current.idle).toBe(false);
  });
});
