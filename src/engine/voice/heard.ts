// Jonli rejimda Google o'zbekcha gapni ba'zan boshqa tilda eshitadi. Tushuntirish tili o'zbekcha bo'lsa, gapni
// o'zimiz ham yozib olamiz (/api/stt) va solishtiramiz; `uzScript` faqat solishtirish uchun.
const CYR: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', ғ: "g'", д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', қ: 'q', л: 'l', м: 'm', н: 'n', о: 'o', ў: "o'", п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ҳ: 'h', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: "'", ь: '', ы: 'i', э: 'e', ю: 'yu', я: 'ya', ә: 'a', ө: "o'", ү: 'u', ұ: 'u', ң: 'ng', і: 'i', һ: 'h', ӣ: 'i', ӯ: "o'", ҷ: 'j' };
const TURKISH: Record<string, string> = { ş: 'sh', ç: 'ch', ğ: "g'", ı: 'i', ö: "o'", ü: 'u', ə: 'a' };

/** Kirill va turkcha harflar o'zbek lotiniga o'giriladi; lotin va hangildan boshqa yozuv bo'lsa — bo'sh. */
export function uzScript(text: string): string {
  let out = '';
  for (const ch of text.trim()) {
    const low = ch.toLowerCase();
    const r = CYR[low] ?? TURKISH[low];
    out += r === undefined ? ch : low === ch ? r : r.charAt(0).toUpperCase() + r.slice(1);
  }
  return /[^\p{Script=Latin}\p{Script=Hangul}\P{L}]/u.test(out) ? '' : out;
}

/** Google gapni butunlay boshqacha eshitdimi (masalan, o'zbekchani nemischa deb)? Imlo farqi hisobga olinmaydi. */
export function heardWrong(google: string, ours: string): boolean {
  const pairs = (s: string) => { const t = (uzScript(s) || s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); return Array.from({ length: Math.max(0, t.length - 1) }, (_, i) => t.slice(i, i + 2)); };
  const a = pairs(google), b = pairs(ours);
  if (!a.length || b.length < 4) return false;
  const left = [...b];
  const same = a.filter((x) => { const i = left.indexOf(x); if (i >= 0) left.splice(i, 1); return i >= 0; }).length;
  return (2 * same) / (a.length + b.length) < 0.45;
}

/** Modelga: gapni xato eshitding, mana aslida nima deyilgan. */
export const correction = (text: string) => `[TUZATISH] Gapim xato eshitildi. Aslida o'zbekcha shunday dedim: «${text}». Uzr so'ramasdan, to'g'ridan-to'g'ri shunga o'zbekcha javob ber.`;

/** 16 kHz PCM bo'laklari → WAV (base64). */
export function pcmWav(chunks: Uint8Array[]): string {
  const n = chunks.reduce((s, c) => s + c.byteLength, 0);
  const b = new Uint8Array(44 + n);
  const v = new DataView(b.buffer);
  const str = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, 16_000, true); v.setUint32(28, 32_000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n, true);
  let o = 44;
  for (const c of chunks) { b.set(c, o); o += c.byteLength; }
  let bin = '';
  for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Shu gapni o'zimizning o'zbekcha tanish so'rovi yozadi (/api/stt); bo'lmasa null. */
export async function heardAs(chunks: Uint8Array[], context: string): Promise<string | null> {
  const bytes = chunks.reduce((s, c) => s + c.byteLength, 0);
  if (bytes < 9_600 || bytes > 1_600_000) return null; // 0,3 s dan qisqa yoki 50 s dan uzun
  try {
    const r = await fetch('./api/stt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ audio: pcmWav(chunks), mime: 'audio/wav', hint: 'auto', context: context.slice(-300) }), signal: AbortSignal.timeout(12_000) });
    if (!r.ok) return null;
    const v = (await r.json()) as { text?: unknown };
    return typeof v.text === 'string' && v.text.trim() ? v.text.trim() : null;
  } catch {
    return null;
  }
}
