import { afterEach, describe, expect, it, vi } from 'vitest';
import { heardAs, heardWrong, pcmWav, uzScript } from './heard';

afterEach(() => vi.unstubAllGlobals());
describe("jonli rejimda o'quvchining gapi", () => {
  it("kirill va turkcha yozuv o'zbek lotiniga o'tadi, o'zbekcha va koreyscha tegilmaydi", () => {
    expect(uzScript('Салом, қалайсиз?')).toBe('Salom, qalaysiz?');
    expect(uzScript('Yahşı, teşekkür')).toBe('Yahshi, teshekkur');
    expect(uzScript("Rahmat 감사합니다 — to'g'rimi?")).toBe("Rahmat 감사합니다 — to'g'rimi?");
  });
  it("boshqa yozuv ekranga chiqmaydi", () => {
    for (const t of ['سلام', '你好吗', 'नमस्ते', 'こんにちは']) expect(uzScript(t)).toBe('');
  });
  it("butunlay boshqa tilda eshitilgan gap topiladi, mayda farq emas", () => {
    expect(heardWrong('Mein Gesicht ist trocken, bitte Bering.', 'Menga sekinroq tushuntirib bering, iltimos.')).toBe(true);
    expect(heardWrong('سلام', 'Salom, qalaysiz?')).toBe(true);
    expect(heardWrong('ja', 'Ha')).toBe(false); // juda qisqa: taqqoslashga yetmaydi
    expect(heardWrong('"Rahma" degan so\'zni koreyschada qanday aytamiz?', "Rahmat degan so'zni koreyschada qanday aytamiz?")).toBe(false);
    expect(heardWrong('Кеча дўстим билан бозорга бордим', "Kecha do'stim bilan bozorga bordim")).toBe(false);
  });
  it("ovoz o'zbekcha tanish so'roviga WAV bo'lib boradi", async () => {
    const f = vi.fn(async (_u: string, _i: { body: string }) => new Response(JSON.stringify({ text: "Bugun nima o'rganamiz?" })));
    vi.stubGlobal('fetch', f);
    expect(await heardAs([new Uint8Array(20_000)], 'Salom')).toBe("Bugun nima o'rganamiz?");
    expect(f.mock.calls[0][0]).toBe('./api/stt');
    expect(JSON.parse(f.mock.calls[0][1].body)).toMatchObject({ mime: 'audio/wav', hint: 'auto' });
    expect(atob(pcmWav([new Uint8Array(4)])).slice(0, 4)).toBe('RIFF');
    expect(await heardAs([new Uint8Array(100)], '')).toBeNull();
  });
});
