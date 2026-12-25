import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('birinchi ekran tinchligi', () => {
  let onLoad: (() => void) | undefined;
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubGlobal('document', { readyState: 'loading' });
    vi.stubGlobal('window', { addEventListener: (_: string, f: () => void) => { onLoad = f; }, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms) });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("og'ir ish sahifa yuklangandan keyin boshlanadi, keyingisi darhol", async () => {
    const { whenCalm } = await import('./calm');
    const a = vi.fn(); const b = vi.fn(); const c = vi.fn();
    whenCalm(a);
    whenCalm(b)();                    // bekor qilindi
    vi.advanceTimersByTime(10_000);
    expect(a).not.toHaveBeenCalled(); // sahifa hali yuklanmagan
    onLoad!();
    vi.advanceTimersByTime(1500);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
    whenCalm(c);
    expect(c).toHaveBeenCalledTimes(1);
  });

  it('tejamkor aloqa', async () => {
    const { thrifty } = await import('./calm');
    expect([{ saveData: true }, { effectiveType: '2g' }, { effectiveType: 'slow-2g' }].map((n) => thrifty(n))).toEqual([true, true, true]);
    expect([undefined, {}, { effectiveType: '3g' }, { effectiveType: '4g' }].map((n) => thrifty(n))).toEqual([false, false, false, false]);
  });
});
