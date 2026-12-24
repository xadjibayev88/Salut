import { describe, expect, it, vi } from 'vitest';
import { jpegOf, linkOf, SHARE_TTL, shareRoutes } from './share.ts';

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(600, 7), Buffer.from([0xff, 0xd9])]).toString('base64');
const res = () => {
  const r = { status: 0, head: {} as Record<string, string>, body: null as unknown, writeHead(s: number, h: Record<string, string>) { r.status = s; r.head = h; }, end(b: unknown) { r.body = b; } };
  return r;
};
function setup(over: Record<string, unknown> = {}) {
  let t = 1_000;
  const telegram = vi.fn(async () => ({ id: 'prep1' }) as unknown);
  const routes = shareRoutes({
    json: (r, s, b) => { (r as unknown as ReturnType<typeof res>).status = s; (r as unknown as ReturnType<typeof res>).body = b; },
    readBody: async (req) => (req as unknown as { b: unknown }).b,
    originOk: () => true, limited: () => null, telegramUser: (x) => (x === 'imzo' ? { id: '77' } : null), telegram, fileName: 'x.jpg', button: 'Ochish', now: () => t, ...over,
  });
  const post = async (b: unknown) => { const r = res(); await routes['POST /api/share']({ b, headers: { host: 'app.example.uz' } } as never, r as never); return r; };
  const get = (url: string) => { const r = res(); void routes['GET /api/share/card.jpg']({ url: url.replace('https://app.example.uz', '') } as never, r as never); return r; };
  return { post, get, telegram, tick: (ms: number) => { t += ms; } };
}

describe('share card', () => {
  it('keeps the picture for Telegram, prepares the message for that user and serves it back', async () => {
    const s = setup();
    const r = await s.post({ initData: 'imzo', image: jpeg, text: 'Salom', link: 'https://t.me/bot?start=do_ABC', w: 1080, h: 1350 });
    const b = r.body as { url: string; msg: string };
    expect(b.msg).toBe('prep1');
    const [method, body] = s.telegram.mock.calls[0] as unknown as [string, { user_id: number; result: Record<string, unknown> }];
    expect(method).toBe('savePreparedInlineMessage');
    expect(body.user_id).toBe(77);
    expect(body.result).toMatchObject({ type: 'photo', photo_url: b.url, caption: 'Salom', photo_width: 1080, reply_markup: { inline_keyboard: [[{ text: 'Ochish', url: 'https://t.me/bot?start=do_ABC' }]] } });
    const g = s.get(b.url);
    expect([g.status, g.head['content-type'], g.head['content-disposition']]).toEqual([200, 'image/jpeg', undefined]);
    expect(s.get(`${b.url}&d=1`).head['content-disposition']).toContain('attachment');
    s.tick(SHARE_TTL + 1);
    expect(s.get(b.url).status).toBe(404);
  });
  it('still returns the picture link when the bot cannot prepare a message', async () => {
    const s = setup({ telegram: async () => { throw new Error('x'); } });
    expect((await s.post({ initData: 'imzo', image: jpeg })).body).toMatchObject({ msg: null });
  });
  it('refuses strangers, anything that is not a JPEG and foreign links', async () => {
    const s = setup();
    expect((await s.post({ initData: 'soxta', image: jpeg })).status).toBe(401);
    expect((await s.post({ initData: 'imzo', image: Buffer.from('<svg onload=1>'.repeat(60)).toString('base64') })).status).toBe(400);
    expect(jpegOf('A'.repeat(2_000_000))).toBeNull();
    expect(linkOf('https://evil.example/x', 'app.example.uz')).toBeNull();
    expect(linkOf('javascript:alert(1)', 'app.example.uz')).toBeNull();
    expect(linkOf('https://app.example.uz/?do=AB', 'app.example.uz')).toBe('https://app.example.uz/?do=AB');
  });
});
