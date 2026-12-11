// Lug'at so'zlari va misollarning ovozi: GET /api/say?t=<matn>
// Telefon/brauzerda fr ovozi bo'lmasa ham ovoz chiqishi uchun. Har matn bir marta olinadi va diskda
// keshlanadi (DATA_DIR/say), keyin hamma foydalanuvchiga darhol beriladi. Foydalanuvchi ma'lumoti yuborilmaydi —
// faqat ilovadagi o'quv matni.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export const SAY_LANG = 'fr';
/** Safar AI tillari: ?l=de|en|fr|ru|ja|pl (standart — fr). */
export const SAY_LANGS = ['de', 'en', 'fr', 'ru', 'ja', 'pl'] as const;
export const sayLang = (raw: unknown): string => (typeof raw === 'string' && (SAY_LANGS as readonly string[]).includes(raw) ? raw : SAY_LANG);
const MAX_CHARS = 160;
const MISSES_PER_MINUTE = 90;

export function sayText(raw: unknown): string {
  return typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS) : '';
}

const dir = () => join(resolve(process.env.SALUT_DATA_DIR ?? 'data'), 'say');
const inflight = new Map<string, Promise<Buffer | null>>();
let windowStart = 0;
let misses = 0;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

async function synth(text: string, fetchImpl: Fetch, lang: string): Promise<Buffer | null> {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(text)}`;
  const r = await fetchImpl(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(7000) });
  if (!r.ok || !(r.headers.get('content-type') ?? '').includes('audio')) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  return buf.byteLength > 300 ? buf : null;
}

/** MP3 (audio/mpeg) yoki null. */
export async function sayAudio(raw: unknown, fetchImpl: Fetch = fetch, now = Date.now(), langRaw: unknown = SAY_LANG): Promise<Buffer | null> {
  const text = sayText(raw);
  const lang = sayLang(langRaw);
  if (!text) return null;
  const key = createHash('sha1').update(`${lang}:${text}`).digest('hex');
  const file = join(dir(), `${key}.mp3`);
  try {
    return await readFile(file);
  } catch {
    /* keshda yo'q */
  }
  const running = inflight.get(key);
  if (running) return running;
  if (now - windowStart > 60_000) {
    windowStart = now;
    misses = 0;
  }
  if (++misses > MISSES_PER_MINUTE) return null;
  const job = synth(text, fetchImpl, lang)
    .then(async (buf) => {
      if (buf) {
        await mkdir(dir(), { recursive: true });
        await writeFile(file, buf).catch(() => {});
      }
      return buf;
    })
    .catch(() => null)
    .finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}
