import { mkdtempSync, readdirSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
process.env.SALUT_DB = ':memory:';
const dir = mkdtempSync(join(tmpdir(), 'share-'));
process.env.SALUT_DATA_DIR = dir;
import { MAX_IMAGE, readShare, saveShare, shareFile, shareRoute, sweepShares } from './share.ts';

const jpeg = (n = 200) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(n, 7)]).toString('base64');
const reply = (body: unknown) => vi.fn(async (..._a: unknown[]) => ({ json: async () => body }));
type Over = Partial<Parameters<typeof shareRoute>[0]>;
async function post(body: unknown, over: Over = {}) {
  const out = { status: 0, body: {} as { page?: string; msg?: string | null } };
  const d = {
    app: 'Ilova', json: (_r: ServerResponse, status: number, b: unknown) => { out.status = status; out.body = b as typeof out.body; },
    readBody: async () => body, userOf: () => null, originOk: () => true, limited: () => null, tgUser: () => '12345',
    origin: () => 'https://ilova.uz', token: () => 'T', botName: () => 'ilova_bot', ...over,
  };
  await shareRoute(d)['POST /api/share']({} as IncomingMessage, {} as ServerResponse);
  return out;
}
beforeEach(() => rmSync(join(dir, 'share'), { recursive: true, force: true }));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('ulashish', () => {
  it('Telegram uchun tayyor xabar yasaydi: rasm, matn va botni ochadigan tugma', async () => {
    const send = reply({ ok: true, result: { id: 'M1' } });
    const r = await post({ image: jpeg(), text: '472 XP' }, { send: send as unknown as typeof fetch });
    expect(r.status).toBe(200);
    expect(r.body.msg).toBe('M1');
    expect(r.body.page).toMatch(/^https:\/\/ilova\.uz\/share\/[a-f0-9]{24}$/);
    const [url, init] = send.mock.calls[0] as [string, { body: string }];
    expect(url).toBe('https://api.telegram.org/botT/savePreparedInlineMessage');
    const b = JSON.parse(init.body);
    expect(b.user_id).toBe(12345);
    expect(b.result).toMatchObject({ type: 'photo', photo_url: `${r.body.page}.jpg`, caption: '472 XP' });
    expect(b.result.reply_markup.inline_keyboard[0][0].url).toBe('https://t.me/ilova_bot');
  });

  it("Telegram rad etsa ham sahifa havolasi qaytadi", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = await post({ image: jpeg(), text: '' }, { send: reply({ ok: false, description: 'USER_ID_INVALID' }) as unknown as typeof fetch });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ msg: null });
    expect(r.body.page).toBeTruthy();
  });

  it('begona, kirmagan va limitdan oshgan so‘rov rad etiladi', async () => {
    const b = { image: jpeg() };
    expect((await post(b, { originOk: () => false })).status).toBe(403);
    expect((await post(b, { tgUser: () => null })).status).toBe(401);
    expect((await post(b, { limited: () => 'sekinroq' })).status).toBe(429);
  });

  it('faqat JPEG va belgilangan hajm qabul qilinadi', async () => {
    expect(saveShare(Buffer.from('<svg onload=alert(1)>'.padEnd(300)).toString('base64'))).toBeNull();
    expect(saveShare(jpeg(MAX_IMAGE))).toBeNull();
    expect(saveShare(42)).toBeNull();
    expect((await post({})).status).toBe(400);
  });

  it('rasm va sahifa beriladi, begona yo‘l emas', () => {
    const id = saveShare(jpeg())!;
    const o = { origin: 'https://ilova.uz', app: 'Ilova', bot: 'ilova_bot' };
    expect(shareFile(`/share/${id}.jpg`, o)?.type).toBe('image/jpeg');
    expect(String(shareFile(`/share/${id}`, o)?.body)).toContain(`og:image" content="https://ilova.uz/share/${id}.jpg"`);
    expect(shareFile('/share/../salut.db', o)).toBeNull();
    expect(shareFile(`/share/${'0'.repeat(24)}.jpg`, o)).toBeNull();
    expect(readShare('../../etc/passwd')).toBeNull();
  });

  it('30 kundan eski rasm tozalanadi, yangisi qoladi', () => {
    const old = saveShare(jpeg())!, fresh = saveShare(jpeg())!;
    const t = Date.now() / 1000 - 31 * 86_400;
    utimesSync(join(dir, 'share', `${old}.jpg`), t, t);
    sweepShares();
    expect(readdirSync(join(dir, 'share'))).toEqual([`${fresh}.jpg`]);
  });
});
