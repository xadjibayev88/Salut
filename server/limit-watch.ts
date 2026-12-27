// AI limiti tugashidan oldin egasiga Telegram xabari. Ikki hisob kuzatiladi: ilovaning o'z kunlik chegarasi va
// Google'ning modelga bergan kunlik limiti (uning sonini Google birinchi rad javobida o'zi aytadi — shundan keyin eslab qolinadi).
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { AiUsage } from './ai-quota.ts';

/** Shu foizda ogohlantiriladi; har pog'ona kuniga bir marta. */
export const WARN_AT = [80, 100] as const;
const CHECK_MS = 2 * 60_000;

interface Saved {
  day: string;
  own: number;
  /** Google kuni (Tinch okeani vaqti) — uning limitlari shu payt yangilanadi. */
  gday: string;
  used: Record<string, number>;
  warned: Record<string, number>;
  cap: Record<string, number>;
}
export interface LimitWatchDeps {
  app: string;
  usage: () => { day: string; used: AiUsage; limit: AiUsage } | null;
  send: (html: string) => Promise<unknown> | void;
  file?: string;
  now?: () => number;
}

const NAMES: Record<keyof AiUsage, string> = { requests: "so'rov", tokens: 'token', sttAudioSeconds: 'soniya nutq', ttsCharacters: 'belgi ovoz', ttsAudioSeconds: 'soniya ovoz' };
const googleDay = (at: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(at);
const spaced = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const step = (percent: number) => [...WARN_AT].reverse().find((x) => percent >= x) ?? 0;

/** Google'ning 429 javobidagi kunlik limit soni; kunlik bo'lmasa yoki yozilmagan bo'lsa — null. */
export function dailyCap(detail: string): number | null {
  try {
    const parsed = JSON.parse(detail) as unknown;
    const err = (Array.isArray(parsed) ? parsed[0] : parsed) as { error?: { details?: { violations?: { quotaId?: string; quotaValue?: string }[] }[] } };
    for (const d of err.error?.details ?? []) for (const v of d.violations ?? []) {
      if (/RequestsPerDay/i.test(v.quotaId ?? '') && Number(v.quotaValue) > 0) return Number(v.quotaValue);
    }
  } catch { /* boshqa shakl */ }
  return null;
}

export function createLimitWatch(d: LimitWatchDeps) {
  const now = d.now ?? Date.now;
  const file = d.file ?? join(resolve(process.env.SALUT_DATA_DIR ?? 'data'), 'limit-watch.json');
  let s: Saved = { day: '', own: 0, gday: '', used: {}, warned: {}, cap: {} };
  try { s = { ...s, ...(JSON.parse(readFileSync(file, 'utf8')) as Partial<Saved>) }; } catch { /* birinchi marta */ }
  let dirty = false;
  const save = () => {
    if (!dirty) return;
    try { mkdirSync(dirname(file), { recursive: true }); writeFileSync(`${file}.tmp`, JSON.stringify(s)); renameSync(`${file}.tmp`, file); dirty = false; } catch { /* keyingi safar */ }
  };
  const tell = (html: string) => { try { void Promise.resolve(d.send(html)).catch(() => undefined); } catch { /* ogohlantirish ishni to'xtatmaydi */ } };
  const turn = () => { const g = googleDay(now()); if (g !== s.gday) { s.gday = g; s.used = {}; s.warned = {}; dirty = true; } };

  const checkOwn = () => {
    const u = d.usage();
    if (!u) return;
    if (u.day !== s.day) { s.day = u.day; s.own = 0; dirty = true; }
    const [name, percent] = (Object.keys(NAMES) as (keyof AiUsage)[])
      .map((k) => [k, u.limit[k] > 0 ? (u.used[k] / u.limit[k]) * 100 : 0] as const)
      .reduce((a, b) => (b[1] > a[1] ? b : a));
    const at = step(percent);
    if (at <= s.own) return;
    s.own = at; dirty = true;
    tell(`${at >= 100 ? '⛔' : '⚠️'} <b>${d.app}: AI limiti ${at >= 100 ? 'tugadi' : `tugayapti (${Math.floor(percent)}%)`}</b>\n\nBugun ${spaced(u.used[name])} / ${spaced(u.limit[name])} ${NAMES[name]} ishlatildi.\nSoat 05:00 da (Toshkent) yangilanadi${at >= 100 ? ", ungacha AI javob bermaydi." : '.'}`);
  };
  const checkGoogle = (model: string) => {
    const cap = s.cap[model], used = s.used[model] ?? 0;
    if (!cap) return;
    const at = step((used / cap) * 100);
    if (at !== 80 || (s.warned[model] ?? 0) >= 80) return;
    s.warned[model] = 80; dirty = true;
    tell(`⚠️ <b>${d.app}: Google limiti tugayapti</b>\n\n${model}: bugun ${spaced(used)} / ${spaced(cap)} so'rov. Tugasa, ilova zaxira modelga o'tadi.`);
  };
  return {
    /** Google'ga so'rov ketdi. */
    count(model: string) { turn(); s.used[model] = (s.used[model] ?? 0) + 1; dirty = true; checkGoogle(model); },
    /** Google 429 qaytardi: kunlik limit bo'lsa soni eslab qolinadi va bir marta xabar beriladi. */
    refused(model: string, detail: string) {
      const cap = dailyCap(detail);
      if (!cap) return;
      turn();
      s.cap[model] = cap; dirty = true;
      if ((s.warned[model] ?? 0) >= 100) return;
      s.warned[model] = 100;
      tell(`⛔ <b>${d.app}: Google limiti tugadi</b>\n\n${model}: kunlik ${spaced(cap)} so'rov ishlatildi. Ilova zaxira modelda davom etadi. Limit Tinch okeani vaqti bilan yarim tunda yangilanadi.`);
    },
    /** Hamma jonli model band: kuniga bir marta xabar. */
    liveGone() {
      turn();
      if (s.warned.live) return;
      s.warned.live = 100; dirty = true;
      tell(`⛔ <b>${d.app}: jonli AI limiti tugadi</b>\n\nGoogle hamma jonli modelni vaqtincha chekladi. Suhbat oddiy ovozli rejimda davom etyapti, bir-ikki daqiqadan keyin jonli rejim yana sinaladi.`);
    },
    check() { checkOwn(); save(); },
    start() { const t = setInterval(() => { try { checkOwn(); save(); } catch { /* keyingi safar */ } }, CHECK_MS); t.unref(); return t; },
  };
}

const mark = (x: string) => createHash('sha256').update(x).digest('hex').slice(0, 8);
/**
 * Kalit va u turgan Google loyihasining izi (o'zi emas): ilovalar bitta limitni bo'lishayotganini bilish uchun.
 * Loyiha raqami yoqilmagan bepul xizmatning rad javobidan olinadi.
 */
export async function keyTrace(key: string, fetchImpl: typeof fetch = fetch): Promise<{ key: string; project: string | null }> {
  let project: string | null = null;
  try {
    const r = await fetchImpl('https://www.googleapis.com/youtube/v3/videoCategories?part=id&id=1', { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(10_000) });
    const n = /project[s]?[/ :"]+(?:number:)?(\d{6,})/i.exec(await r.text())?.[1];
    if (n) project = mark(n);
  } catch { /* tarmoq */ }
  return { key: mark(key), project };
}
