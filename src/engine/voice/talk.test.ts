import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveSnap } from './live';

const made = vi.hoisted(() => ({ live: [] as { onUpdate?: (s: unknown) => void }[], call: [] as { onUpdate?: (s: unknown) => void }[] }));
vi.mock('./live', () => ({
  LiveSession: class {
    snap = {}; onUpdate?: (s: unknown) => void;
    constructor() { made.live.push(this); }
    start = async () => undefined; end = () => undefined; tune = () => undefined;
    record = () => ({ durationMs: 600_000, speakingMs: 0, numbers: undefined });
  },
}));
vi.mock('./call', () => ({
  VoiceCall: class {
    onUpdate?: (s: unknown) => void;
    constructor() { made.call.push(this); }
    start = async () => undefined; dispose = () => undefined; end = () => undefined; tune = () => undefined;
    record = () => ({ durationMs: 0, speakingMs: 0, numbers: undefined });
  },
}));
import { Talk, type TalkOptions } from './talk';

const talk = (callOk: boolean) => {
  const t = new Talk({ live: true, callOk, character: 'classic', role: 'free', customRole: '', lang: 'uz', voiceId: '', inputMode: 'handsfree', rate: 1, config: { sessionMinutes: 30 }, context: () => ({}) } as unknown as TalkOptions);
  t.onLiveSpent = vi.fn();
  t.start();
  const turns = [{ role: 'user', text: 'salom' }];
  made.live.at(-1)!.onUpdate!({ phase: 'ended', endReason: 'limit', turns, neverConnected: false, dropped: false, liveTutor: '', liveUser: '', elapsedMs: 600_000, limitMs: 600_000, error: null, muted: false, cue: {} } as unknown as LiveSnap);
  return t;
};

beforeEach(() => { vi.useFakeTimers(); made.live.length = 0; made.call.length = 0; });
afterEach(() => { vi.useRealTimers(); });

describe('soatlik jonli vaqt tugaganda', () => {
  it('suhbat uzilmaydi: oddiy rejimda davom etadi va sababi aytiladi', () => {
    const t = talk(true);
    expect(made.call).toHaveLength(1);
    expect(t.snap).toMatchObject({ live: false, phase: 'connecting', endReason: null });
    expect(t.snap.noticeText).toContain('oddiy rejimda davom etamiz');
    expect(t.onLiveSpent).toHaveBeenCalledOnce();
  });
  it('sababi oddiy rejim gapira boshlaganda ham 4,5 soniya ko\'rinib turadi, keyin o\'chadi', () => {
    const t = talk(true);
    const ready = { phase: 'ready', turns: [], live: '', partial: '', draft: '', sttResult: null, retryAvailable: false, image: null, notice: null, noticeText: '', error: null, elapsedMs: 0, limitMs: 1_800_000, muted: false, endReason: null, cue: {} };
    made.call[0].onUpdate!(ready);
    vi.advanceTimersByTime(4000);
    made.call[0].onUpdate!(ready);
    expect(t.snap.noticeText).toContain('jonli vaqt tugadi');
    vi.advanceTimersByTime(600);
    expect(t.snap).toMatchObject({ notice: null, noticeText: '' });
    made.call[0].onUpdate!({ ...ready, notice: 'weak', noticeText: 'x' });
    expect(t.snap.notice).toBe('weak');
    made.call[0].onUpdate!(ready);
    expect(t.snap.notice).toBeNull();
  });
  it('oddiy rejim ishlamasa — suhbat odatdagidek yakunlanadi', () => {
    const t = talk(false);
    expect(made.call).toHaveLength(0);
    expect(t.snap).toMatchObject({ phase: 'ended', endReason: 'limit' });
  });
});
