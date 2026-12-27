import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LIVE_REPLY_MS, LiveSession, recapText, type LiveOptions } from './live';


const options = (inputMode: LiveOptions['inputMode']): LiveOptions => ({
  character: 'classic',
  role: 'free',
  customRole: '',
  explicit: false,
  lang: 'uz',
  inputMode,
  context: () => ({}),
});

const internals = (session: LiveSession) => session as unknown as {
  vad: { on: boolean; ptt: boolean };
  ws: WebSocket | null;
  sendAudio: (pcm: Uint8Array) => void;
  vadStep: (rms: number, chunkMs: number, pcm: Uint8Array) => void;
};

beforeEach(() => {
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('WebSocket', { OPEN: 1 });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
});

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('Gemini Live input mode', () => {
  it('does not auto-open or send audio in PTT mode until deliberately activated', () => {
    const session = new LiveSession(options('ptt'));
    session.snap = { ...session.snap, phase: 'listening' };
    const inner = internals(session);
    inner.ws = { readyState: 1, send: vi.fn() } as unknown as WebSocket;
    const sendAudio = vi.fn();
    inner.sendAudio = sendAudio;
    const pcm = new Uint8Array([1, 2]);

    inner.vadStep(0.5, 100, pcm);
    expect(inner.vad.on).toBe(false);
    expect(sendAudio).not.toHaveBeenCalled();

    session.togglePushToTalk();
    expect(inner.vad.on).toBe(true);
    expect(inner.vad.ptt).toBe(true);
    inner.vadStep(0.5, 100, pcm);
    expect(sendAudio).toHaveBeenCalledOnce();

    session.togglePushToTalk();
    expect(inner.vad.on).toBe(false);
    expect(inner.vad.ptt).toBe(false);
  });

  it("Google boshqa tilda yozgan gap o'zbekcha tanish natijasi bilan almashadi", async () => {
    let answer!: (r: Response) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => { answer = r; })));
    const session = new LiveSession(options('handsfree'));
    const inner = session as unknown as { rewrite: (c: Uint8Array[]) => Promise<void>; pushSpoken: () => void };
    const done = inner.rewrite([new Uint8Array(20_000)]);
    session.snap = { ...session.snap, liveUser: 'سلام' };
    inner.pushSpoken();
    expect(session.snap.turns.at(-1)).toEqual({ role: 'user', text: 'سلام' });
    answer(new Response(JSON.stringify({ text: 'Salom, qalaysiz?' })));
    await done;
    expect(session.snap.turns.at(-1)).toEqual({ role: 'user', text: 'Salom, qalaysiz?' });
  });

  it("xato eshitilgan gapga javob to'xtaydi va to'g'ri gap bir marta yuboriladi", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ text: 'Menga sekinroq tushuntirib bering' }))));
    const session = new LiveSession(options('handsfree'));
    const send = vi.fn();
    const inner = session as unknown as { ws: unknown; quiet: boolean; reply: { audio: boolean }; rewrite: (c: Uint8Array[]) => Promise<void>; pushSpoken: () => void };
    inner.ws = { readyState: 1, send };
    session.snap = { ...session.snap, phase: 'speaking', liveUser: 'Mein Gesicht ist trocken' };
    inner.pushSpoken();
    inner.reply = { audio: true } as never;
    // rewrite yangi yozuv ochadi, shuning uchun Google matni undan keyin keladi
    const done = inner.rewrite([new Uint8Array(20_000)]);
    session.snap = { ...session.snap, liveUser: 'Mein Gesicht ist trocken' };
    inner.pushSpoken();
    await done;
    const sent = send.mock.calls.map((c) => String(c[0]));
    expect(sent.filter((x) => x.includes('[TUZATISH]') && x.includes('Menga sekinroq'))).toHaveLength(1);
    expect(inner.quiet).toBe(true);
    expect(session.snap.turns.at(-1)?.text).toBe('Menga sekinroq tushuntirib bering');
    clearTimeout((session as unknown as { replyTimer: number }).replyTimer);
  });

  it('keeps automatic voice activity detection in hands-free mode', () => {
    const session = new LiveSession(options('handsfree'));
    session.snap = { ...session.snap, phase: 'listening' };
    const inner = internals(session);
    inner.ws = { readyState: 1, send: vi.fn() } as unknown as WebSocket;

    inner.vadStep(0.1, 100, new Uint8Array([1]));
    inner.vadStep(0.1, 100, new Uint8Array([1]));

    expect(inner.vad.on).toBe(true);
    expect(inner.vad.ptt).toBe(false);
  });

  it('requests a Live token and the microphone as soon as the learner starts Live', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ token: 'mock-token' }), { status: 200 }));
    const getUserMedia = vi.fn(async () => { throw new Error('mock microphone only'); });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    const session = new LiveSession(options('ptt') as LiveOptions);

    await session.start();

    expect(String((fetchMock.mock.calls[0] as unknown as [string])[0])).toContain('api/live/token');
    expect(getUserMedia).toHaveBeenCalledOnce();
    expect(session.snap.phase).toBe('ended'); // the mocked microphone refuses
  });

  it('ends without opening the microphone when the server refuses a token', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ code: 'ai_consent_required', message: 'rozilik kerak' }), { status: 403 }));
    const getUserMedia = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    const session = new LiveSession(options('ptt') as LiveOptions);
    await session.start();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(session.snap.error).toContain('rozilik');
  });
});


const { playSfxMock } = vi.hoisted(() => ({ playSfxMock: vi.fn() }));
vi.mock('../audio', () => ({ playSfx: playSfxMock }));
import { NEUTRAL_VIVI_CUE } from '../../shared/vivi-cue.ts';

describe('Task 8 Live cue safety boundary (unit-only; no Live session is started)', () => {
  it.each([
    ['angry face', { face: 'angry', gesture: 'wave' }],
    ['flip action', { face: 'happy', gesture: 'flip' }],
    ['punch action', { face: 'happy', gesture: 'punch' }],
    ['sound command', { face: 'happy', gesture: 'wave', sfx: 'slap' }],
    ['sound-command field even when none', { face: 'happy', gesture: 'wave', sfx: 'none' }],
    ['action without required face', { gesture: 'wave' }],
    ['shape morph', { face: 'happy', gesture: 'wave', shape: 'heart' }],
    ['arbitrary command', { face: 'happy', gesture: 'wave', code: 'alert(1)' }],
  ])('maps %s to neutral and dispatches no effect', (_label, cue) => {
    playSfxMock.mockClear();
    const session = new LiveSession(options('ptt'));
    const react = (session as unknown as { react: (value: Record<string, string>) => void }).react;
    react.call(session, cue);
    expect(session.snap.cue).toEqual(NEUTRAL_VIVI_CUE);
    expect(playSfxMock).not.toHaveBeenCalled();
  });

  it('keeps a valid semantic action inside the shared cue contract', () => {
    const session = new LiveSession(options('ptt'));
    const react = (session as unknown as { react: (value: Record<string, string>) => void }).react;
    react.call(session, { face: 'happy', gesture: 'wave' });
    expect(session.snap.cue).toEqual({ state: 'idle', face: 'happy', action: 'wave' });
    expect(playSfxMock).not.toHaveBeenCalled();
  });

  const setTargetAtTime = vi.fn();
  const live = async (status: number, body: object) => {
    const opened: { url: string; onerror?: () => void; onclose?: (e: { code: number }) => void }[] = [];
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) } });
    const node = () => ({ connect: vi.fn(), gain: { value: 1, setTargetAtTime } });
    vi.stubGlobal('AudioContext', class { currentTime = 0; createGain = node; createAnalyser = node; close = async () => undefined; });
    const dispatchEvent = vi.fn();
    vi.stubGlobal('window', { addEventListener: vi.fn(), dispatchEvent, setTimeout, clearTimeout });
    vi.stubGlobal('WebSocket', class { static OPEN = 1; close = vi.fn(); constructor(public url: string) { opened.push(this as never); } });
    const session = new LiveSession(options('handsfree'));
    await session.start();
    return { session, opened, dispatchEvent };
  };

  it('changes the tutor volume at once and without reconnecting', async () => {
    const { session, opened } = await live(200, { token: 't', setup: {} });
    session.tune({ volume: 0.5 });
    expect(setTargetAtTime.mock.calls.at(-1)?.[0]).toBeCloseTo(0.25);
    expect(opened).toHaveLength(1);
    session.end('user');
  });

  it('marks a session that never connected so the hub can start an ordinary call', async () => {
    const wsUrl = 'wss://generativelanguage.googleapis.com/ws/x';
    const { session, opened } = await live(200, { token: 't', wsUrl, setup: {} });
    expect(opened[0].url).toBe(`${wsUrl}?access_token=t`);
    opened[0].onerror?.();
    expect(session.snap).toMatchObject({ phase: 'ended', endReason: 'error', neverConnected: true });
  });

  it('never sends the token to a foreign host', async () => {
    const { opened, session } = await live(200, { token: 't', wsUrl: 'wss://evil.example/ws', setup: {} });
    expect(new URL(opened[0].url).host).toBe('generativelanguage.googleapis.com');
    session.end();
  });

  it('opens the consent dialog instead of falling back when consent is missing', async () => {
    const { session, opened, dispatchEvent } = await live(403, { code: 'ai_consent_required', message: 'rozilik' });
    expect(opened).toHaveLength(0);
    expect((dispatchEvent.mock.calls[0][0] as Event).type).toBe('ai-consent-needed');
    expect(session.snap).toMatchObject({ phase: 'ended', neverConnected: false, error: 'rozilik' });
  });
});

describe('Jonli suhbat: tuyg\'u har gapga mos, uzilish suhbatni tugatmaydi (aloqa yolg\'ondan)', () => {
  type Sent = { toolResponse?: { functionResponses: { id: string; scheduling: string }[] }; realtimeInput?: { text?: string } };
  const pcm = Buffer.from(new Int16Array(480).buffer).toString('base64');
  const audio = { serverContent: { modelTurn: { parts: [{ inlineData: { data: pcm } }] } } };
  const says = (text: string) => ({ serverContent: { outputTranscription: { text } } });
  const tool = (face: string) => ({ toolCall: { functionCalls: [{ id: `c-${face}`, name: 'vivi', args: { face, gesture: 'none' } }] } });

  const talking = () => {
    vi.useFakeTimers();
    const session = new LiveSession(options('handsfree'));
    const sent: Sent[] = [];
    const inner = session as unknown as {
      ws: unknown; startedAt: number; play: (p: Int16Array) => void; reopen: (how: string) => Promise<void>; snap: LiveSession['snap'];
      onMessage: (ev: { data: string }, mine: () => boolean) => Promise<void>; activity: (on: boolean) => void; lost: (code?: number, reason?: string) => void;
    };
    inner.ws = { readyState: 1, send: (raw: string) => sent.push(JSON.parse(raw) as Sent), close: vi.fn() };
    inner.startedAt = Date.now();
    inner.play = vi.fn();
    const reopen = vi.fn(async () => undefined);
    inner.reopen = reopen;
    session.snap = { ...session.snap, phase: 'listening' };
    const get = (m: unknown) => inner.onMessage({ data: JSON.stringify(m) }, () => true);
    const tools = () => sent.flatMap((x) => x.toolResponse?.functionResponses ?? []);
    return { session, inner, sent, get, tools, reopen };
  };

  it('ovoz ketayotgan bo\'lsa tuyg\'u jim tasdiqlanadi — ustoz gapini ikkinchi marta aytmaydi', async () => {
    const { session, get, tools } = talking();
    await get(tool('proud'));
    expect(session.snap.cue.face).toBe('proud');
    expect(tools()).toHaveLength(0);
    await get(audio);
    expect(tools()).toEqual([expect.objectContaining({ id: 'c-proud', scheduling: 'SILENT' })]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(tools()).toHaveLength(1);
  });

  it('model faqat tuyg\'u tanlab to\'xtasa — davom etishga undaladi', async () => {
    const { get, tools } = talking();
    await get(tool('curious'));
    await get({ serverContent: { turnComplete: true } });
    expect(tools()).toEqual([expect.objectContaining({ id: 'c-curious', scheduling: 'WHEN_IDLE' })]);
  });

  it('tuyg\'u tanlanmasa gapning o\'zidan olinadi, tanlangani esa ustun; keyingi javobgacha saqlanadi', async () => {
    const { session, get } = talking();
    await get(says('Barakalla, juda chiroyli aytdingiz!'));
    expect(session.snap.cue.face).toBe('proud');
    await get({ serverContent: { turnComplete: true } });
    expect(session.snap.cue.face).toBe('proud');
    await get(tool('sly'));
    await get(says('Barakalla, endi qiyinroq savol.'));
    expect(session.snap.cue.face).toBe('sly');
  });

  it('ustoz javob bermasa savol bir marta matn bilan qaytariladi, keyin aloqa yangilanadi', async () => {
    const { session, inner, sent, get, reopen } = talking();
    inner.activity(true);
    await get({ serverContent: { inputTranscription: { text: 'Bugun nima o\'rganamiz?' } } });
    inner.activity(false);
    expect(session.snap.thinking).toBe(true);
    await vi.advanceTimersByTimeAsync(LIVE_REPLY_MS + 10);
    expect(sent.filter((x) => x.realtimeInput?.text)).toEqual([{ realtimeInput: { text: 'Bugun nima o\'rganamiz?' } }]);
    await vi.advanceTimersByTimeAsync(LIVE_REPLY_MS + 10);
    expect(reopen).toHaveBeenCalledWith('resume');
  });

  it('savoldan keyin uzilsa — qayta ulangach savol o\'zi qayta yuboriladi, gap o\'rtasida uzilsa — gap davom etadi', async () => {
    const setup = { setupComplete: {} };
    const cut = async (stop: boolean, text = '') => {
      const { session, inner, sent, get } = talking();
      const raw = LiveSession.prototype as unknown as { reopen: (how: string) => Promise<void> };
      inner.reopen = raw.reopen.bind(session);
      (inner as unknown as { token: () => Promise<null> }).token = async () => null;
      const ws = inner.ws, voice = inner as unknown as { sendAudio: (p: Uint8Array) => void; vad: { on: boolean } };
      inner.activity(true);
      voice.sendAudio(new Uint8Array([1, 2]));
      if (text) await get({ serverContent: { inputTranscription: { text } } });
      if (stop) inner.activity(false);
      inner.lost(1006);
      expect(session.snap).toMatchObject({ phase: 'connecting', userTalking: false });
      sent.length = 0;
      inner.ws = ws;
      await get(setup);
      const kinds = sent.map((x) => Object.keys(x.realtimeInput ?? {})[0]);
      return { session, sent, kinds, vad: voice.vad };
    };
    const asked = await cut(true);
    expect(asked.kinds).toEqual(['activityStart', 'audio', 'activityEnd']);
    expect(asked.session.snap.thinking).toBe(true);
    const known = await cut(true, 'Menga kofe kerak');
    expect(known.sent).toEqual([{ realtimeInput: { text: 'Menga kofe kerak' } }]);
    expect(known.session.snap.turns).toHaveLength(1);
    const middle = await cut(false, 'Menga');
    expect(middle.kinds).toEqual(['activityStart', 'audio']);
    expect(middle.vad.on).toBe(true);
    expect(middle.session.snap).toMatchObject({ userTalking: true, turns: [] });
  });

  it('faqat shovqin eshitilgan bo\'lsa — hech narsa yuborilmaydi, tinglash davom etadi', async () => {
    const { session, inner, sent, reopen } = talking();
    inner.activity(true);
    inner.activity(false);
    await vi.advanceTimersByTimeAsync(LIVE_REPLY_MS + 10);
    expect(session.snap.thinking).toBe(false);
    expect(sent.some((x) => x.realtimeInput?.text)).toBe(false);
    expect(reopen).not.toHaveBeenCalled();
  });

  it("ulangan model jim qolsa — aloqa keyingi modelda yangilanadi", async () => {
    const { inner, get, reopen } = talking();
    const live = inner as unknown as { model: string; skip: Set<string>; busy: unknown };
    live.model = 'a';
    inner.activity(true);
    await get({ serverContent: { inputTranscription: { text: 'Salom' } } });
    inner.activity(false);
    await vi.advanceTimersByTimeAsync(2 * LIVE_REPLY_MS + 20);
    expect([...live.skip]).toEqual(['a']);
    expect(live.busy).toEqual({ busy: 'a', why: 0 });
    expect(reopen).toHaveBeenCalledWith('resume');
  });

  it("uzoq suhbatda o'quvchining eski gaplari eslatma bo'lib boradi va javob so'ramaydi", async () => {
    const { session, sent, get } = talking();
    const turns = Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? 'tutor' as const : 'user' as const, text: i ? `gap ${i}` : 'Mening ismim Anvar', at: i }));
    (session as unknown as { snap: { turns: unknown[] } }).snap.turns = turns;
    const recaps = () => sent.filter((x) => 'clientContent' in x) as unknown as { clientContent: { turnComplete: boolean; turns: { parts: { text: string }[] }[] } }[];
    await get({ serverContent: { turnComplete: true } });
    await get({ serverContent: { turnComplete: true } });
    expect(recaps()).toHaveLength(1);
    expect(recaps()[0].clientContent.turnComplete).toBe(false);
    expect(recaps()[0].clientContent.turns[0].parts[0].text).toContain('ismim Anvar');
    expect(recapText(turns.slice(0, 5))).toBe('');
    expect(recapText(Array.from({ length: 80 }, (_, i) => ({ role: 'user', text: `${i} `.padEnd(80, 'x') }))).length).toBeLessThan(800);
  });

  it('model cheklansa suhbat uzilmaydi — keyingi model bilan davom etadi', () => {
    const { session, inner, reopen } = talking();
    const live = inner as unknown as { model: string; skip: Set<string>; busy: unknown };
    for (const m of ['a', 'b', 'c', 'd']) {
      live.model = m;
      inner.lost(1011, 'You exceeded your current quota');
      expect(live.busy).toEqual({ busy: m, why: 1011 });
    }
    expect([...live.skip]).toEqual(['a', 'b', 'c', 'd']);
    expect(reopen).toHaveBeenCalledTimes(4);
    expect(reopen).toHaveBeenLastCalledWith('resume');
    expect(session.snap.phase).not.toBe('ended');
    live.model = 'e';
    inner.lost(1011, 'You exceeded your current quota');
    expect(session.snap).toMatchObject({ phase: 'ended', dropped: true });

    // Jim turgani uchun yopilgan aloqa modelning aybi emas.
    const quiet = talking();
    const q = quiet.inner as unknown as { model: string; skip: Set<string> };
    q.model = 'a';
    quiet.inner.lost(1008, 'Session closed due to client inactivity.');
    expect(q.skip.size).toBe(0);
    expect(quiet.reopen).toHaveBeenCalledOnce();
  });

  it('limit tugasa yoki ketma-ket uzilsa — suhbat oddiy rejimga topshiriladi', () => {
    const quota = talking();
    quota.inner.lost(1011, 'You exceeded your current quota');
    expect(quota.session.snap).toMatchObject({ phase: 'ended', dropped: true });
    expect(quota.reopen).not.toHaveBeenCalled();

    const weak = talking();
    weak.inner.lost(1006);
    weak.inner.lost(1006);
    expect(weak.reopen).toHaveBeenCalledTimes(2);
    expect(weak.session.snap.phase).not.toBe('ended');
    weak.inner.lost(1006);
    expect(weak.session.snap).toMatchObject({ phase: 'ended', dropped: true });
  });

  it('vaqt tugaganda gap o\'rtasida uzilmaydi: gap tugashini kutadi, lekin 8 soniyadan ortiq emas', () => {
    const { session } = talking();
    const tick = () => (session as unknown as { tick: () => void }).tick();
    session.snap = { ...session.snap, limitMs: 60_000, phase: 'speaking' };
    vi.advanceTimersByTime(60_500);
    tick();
    expect(session.snap.phase).toBe('speaking');
    session.snap = { ...session.snap, phase: 'listening' };
    tick();
    expect(session.snap).toMatchObject({ phase: 'ended', endReason: 'limit' });

    const long = talking();
    long.session.snap = { ...long.session.snap, limitMs: 60_000, phase: 'speaking' };
    vi.advanceTimersByTime(68_100);
    (long.session as unknown as { tick: () => void }).tick();
    expect(long.session.snap).toMatchObject({ phase: 'ended', endReason: 'limit' });
  });

  it('suhbat tugagani serverga bir marta aytiladi, faqat ulangan vaqt yechilishi uchun', async () => {
    const { session } = talking();
    const beacon = vi.fn((_url: string, _body: Blob) => true);
    vi.stubGlobal('navigator', { sendBeacon: beacon, userAgent: 'test' });
    (session as unknown as { session: string }).session = 'sess-1';
    session.end('user');
    session.end('user');
    const ends = beacon.mock.calls.filter(([url]) => url === './api/live/end');
    expect(ends).toHaveLength(1);
    expect(JSON.parse(await ends[0][1].text())).toEqual({ session: 'sess-1', use: [0, 0, 0, expect.any(Number)] });
  });
});
