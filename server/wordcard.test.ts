import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { sendCard, wordCard, cardAt, cardWords } from './wordcard.ts';

const card = (key: string) => ({ key, n: 1, word: { w: 'la pause', m: 'tanaffus', s: 'Nous avons une pause.', t: 'Bizda tanaffus bor.' } });
const png = async () => Buffer.from('89504e470d0a1a0a', 'hex');

describe("kun so'zi kartasi", () => {
  it('haqiqiy PNG chizadi (ikki xil joylashuv)', async () => {
    for (const n of [0, 1]) {
      const b = await wordCard(card('x').word, n, new Date('2026-12-25T07:00:00Z'));
      expect(b?.subarray(1, 4).toString()).toBe('PNG');
      expect(b!.readUInt32BE(16)).toBe(1080);
      expect(b!.length).toBeGreaterThan(30_000);
    }
  });
  it("rasm bir marta yuklanadi, keyingi odamga file_id bilan ketadi", async () => {
    const tg = vi.fn(async (_m: string, _b: Record<string, unknown>): Promise<unknown> => ({ photo: [{ file_id: 'kichik' }, { file_id: 'katta' }] }));
    const draw = vi.fn(png);
    await sendCard(tg, 1, card('bir'), '<b>Matn</b>', { inline_keyboard: [] }, draw);
    await sendCard(tg, 2, card('bir'), '<b>Matn 2</b>', undefined, draw);
    expect(draw).toHaveBeenCalledTimes(1);
    const form = tg.mock.calls[0][1].__form as FormData;
    expect([form.get('chat_id'), form.get('caption'), form.get('parse_mode'), form.get('reply_markup')]).toEqual(['1', '<b>Matn</b>', 'HTML', '{"inline_keyboard":[]}']);
    expect(tg.mock.calls[1]).toEqual(['sendPhoto', { chat_id: 2, photo: 'katta', caption: '<b>Matn 2</b>', parse_mode: 'HTML' }]);
  });
  it('rasm chizilmasa yoki Telegram rad etsa — oddiy matn; bloklagan odam xatosi yuqoriga chiqadi', async () => {
    const tg = vi.fn(async (m: string): Promise<unknown> => { if (m === 'sendPhoto') throw Object.assign(new Error('Bad Request'), { code: 400 }); return {}; });
    await sendCard(tg, 1, card('ikki'), 'Matn', undefined, async () => null);
    expect(tg.mock.calls.map((c) => c[0])).toEqual(['sendMessage']);
    await sendCard(tg, 1, card('uch'), 'Matn', undefined, png);
    expect(tg.mock.calls.map((c) => c[0])).toEqual(['sendMessage', 'sendPhoto', 'sendMessage']);
    await sendCard(tg, 1, null, 'Matn');
    expect(tg.mock.calls.at(-1)![0]).toBe('sendMessage');
    const blocked = async () => { throw Object.assign(new Error('Forbidden'), { code: 403 }); };
    await expect(sendCard(blocked, 1, card("to'rt"), 'Matn', undefined, png)).rejects.toMatchObject({ code: 403 });
  });
  it('Docker rasmida chizuvchi kutubxona bor', () => {
    expect(readFileSync(join(import.meta.dirname, '../Dockerfile'), 'utf8')).toContain('/app/node_modules/@resvg');
  });
  it("ro'yxat: har so'zning ma'nosi va shu so'z qatnashgan gapi bor", () => {
    expect(cardWords.length).toBeGreaterThan(150);
    for (const x of cardWords) expect(x.w && x.m && x.s && x.t, x.w).toBeTruthy();
    expect(cardAt(0)!.word).toBe(cardWords[0]);
    expect(cardAt(cardWords.length)!.word).toBe(cardWords[0]);
  });
});
