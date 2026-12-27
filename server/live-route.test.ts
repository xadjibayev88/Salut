import { describe, expect, it, vi } from 'vitest';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createLiveEndRoute, createLiveTokenRoute, LIVE_REACT_TOOL, mintGeminiLiveToken, type LiveRouteDeps } from './live-route.ts';

const req = {} as IncomingMessage;
const res = {} as ServerResponse;

function deps(over: Partial<LiveRouteDeps> = {}) {
  const respond = vi.fn();
  const mintToken = vi.fn(async () => 'auth_tokens/abc');
  const d: LiveRouteDeps = {
    enabled: () => true,
    originAllowed: () => true,
    subject: () => ({ kind: 'account', userId: 'u1' }),
    hasConsent: () => true,
    killSwitchActive: () => false,
    rateLimited: () => null,
    leftMs: () => 10 * 60_000,
    start: vi.fn(() => 'sess-1'),
    readBody: async () => ({ react: true, vad: 'manual' }),
    instruction: () => 'Sen Vivi.',
    mintToken,
    live: () => ({ model: 'gemini-3.8-live', version: 'v1alpha' }),
    voice: () => 'Leda',
    respond,
    ...over,
  };
  return { d, respond, mintToken };
}

describe('Gemini Live token route', () => {
  it('returns a one-use token and a setup with safe mimicry tools', async () => {
    const { d, respond, mintToken } = deps();
    await createLiveTokenRoute(d)(req, res);
    expect(mintToken).toHaveBeenCalledWith(10, expect.anything(), 'v1alpha');
    const [, status, body] = respond.mock.calls[0];
    expect(status).toBe(200);
    expect(body.token).toBe('auth_tokens/abc');
    expect(body.wsUrl).toMatch(/^wss:\/\/generativelanguage\.googleapis\.com\/ws\/.*v1alpha.*Constrained$/);
    expect(body.setup.model).toBe('models/gemini-3.8-live');
    expect(body.model).toBe('gemini-3.8-live');
    expect(body.setup.contextWindowCompression.slidingWindow.targetTokens).toBeLessThan(body.setup.contextWindowCompression.triggerTokens);
    expect(body.setup.tools[0].functionDeclarations[0]).toBe(LIVE_REACT_TOOL);
    expect(body.setup.realtimeInputConfig.automaticActivityDetection.disabled).toBe(true);
    expect(JSON.stringify(body)).not.toMatch(/slap|punch|angry|spit/);
    expect(d.start).toHaveBeenCalledWith(req, 10 * 60_000, 'gemini-3.8-live');
    expect(body.session).toBe('sess-1');
    expect(body.minutes).toBe(10);
  });

  it.each([
    ['disabled', { enabled: () => false }, 503],
    ['bad origin', { originAllowed: () => false }, 403],
    ['signed out', { subject: () => null }, 401],
    ['no live consent', { hasConsent: () => false }, 403],
    ['kill switch', { killSwitchActive: () => true }, 503],
    ['rate limited', { rateLimited: () => 'tez' }, 429],
    ['out of minutes for this hour', { leftMs: () => 59_000 }, 429],
  ] as const)('never mints a token when %s', async (_name, over, status) => {
    const { d, respond, mintToken } = deps(over as Partial<LiveRouteDeps>);
    await createLiveTokenRoute(d)(req, res);
    expect(mintToken).not.toHaveBeenCalled();
    expect(respond.mock.calls[0][1]).toBe(status);
  });

  it('grants exactly what is left of the hour, to the second', async () => {
    const { d, respond, mintToken } = deps({ leftMs: () => 6.5 * 60_000 });
    await createLiveTokenRoute(d)(req, res);
    expect(mintToken).toHaveBeenCalledWith(6.5, expect.anything(), 'v1alpha');
    expect(respond.mock.calls[0][2].minutes).toBe(6.5);
  });

  it('passes the request to the model picker and says «busy» when no model is left', async () => {
    const live = vi.fn(() => null);
    const { d, respond, mintToken } = deps({ live, readBody: async () => ({ skip: ['x'], busy: 'x' }) });
    await createLiveTokenRoute(d)(req, res);
    expect(live).toHaveBeenCalledWith({ skip: ['x'], busy: 'x' }, expect.anything());
    expect(respond.mock.calls[0].slice(1)).toMatchObject([503, { code: 'busy' }]);
    expect(mintToken).not.toHaveBeenCalled();
    expect(d.start).not.toHaveBeenCalled();
  });

  it('does not start the clock when Google refuses the token', async () => {
    const { d, respond } = deps({ mintToken: async () => null });
    await createLiveTokenRoute(d)(req, res);
    expect(respond.mock.calls[0][1]).toBe(503);
    expect(d.start).not.toHaveBeenCalled();
  });

  it.each([
    [{ session: 'sess-1' }, true, 200, true],
    [{ session: 5 }, true, 400, false],
    [null, true, 400, false],
    [{ session: 'sess-1' }, false, 403, false],
  ] as const)('end report %j (origin ok: %s) → %i', async (body, ok, status, ends) => {
    const respond = vi.fn(), end = vi.fn();
    await createLiveEndRoute({ originAllowed: () => ok, readBody: async () => body, end, respond })(req, res);
    expect(respond.mock.calls[0][1]).toBe(status);
    expect(end).toHaveBeenCalledTimes(ends ? 1 : 0);
  });

  it('mints with the key only in a server-side header', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ name: 'auth_tokens/xyz' }), { status: 200 }));
    await expect(mintGeminiLiveToken('SERVER-KEY', 5, new AbortController().signal, fetchImpl as unknown as typeof fetch)).resolves.toBe('auth_tokens/xyz');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain('SERVER-KEY');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('SERVER-KEY');
    expect(JSON.parse(String(init.body)).uses).toBe(1);
  });
});
