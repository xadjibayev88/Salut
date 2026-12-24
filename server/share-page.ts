// Ulashilgan rasmning ochiq sahifasi (/share/<id>): Telegram tayyor xabarni bilmasa, shu havola rasm bilan ko'rinadi.
// Rasm diskda 30 kun turadi (yuborilgan havola ishlab turishi uchun), keyin o'zi tozalanadi.
import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const KEEP_MS = 30 * 86_400_000;
const MAX_FILES = 1500;
const dir = () => join(resolve(process.env.SALUT_DATA_DIR ?? 'data'), 'share');

/** Faqat shu fayl yaratgan vaqtinchalik rasmlar tozalanadi: 30 kundan eski yoki eng yangi 1500 tadan ortig'i. */
export function sweepShares(now = Date.now()): void {
  const files = readdirSync(dir()).filter((f) => /^[a-f0-9]{24}\.jpg$/.test(f)).map((f) => ({ f, t: statSync(join(dir(), f)).mtimeMs })).sort((a, b) => b.t - a.t);
  files.forEach(({ f, t }, i) => { if (i >= MAX_FILES || now - t > KEEP_MS) unlinkSync(join(dir(), f)); });
}

export function saveShare(buf: Buffer): string {
  mkdirSync(dir(), { recursive: true });
  const id = randomBytes(12).toString('hex');
  writeFileSync(join(dir(), `${id}.jpg`), buf);
  sweepShares();
  return id;
}

export function readShare(id: string): Buffer | null {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  try {
    return readFileSync(join(dir(), `${id}.jpg`));
  } catch {
    return null;
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** GET /share/<id>.jpg — rasm; GET /share/<id> — havola yuborilganda Telegram oldindan ko'rsatadigan sahifa. */
export function shareFile(path: string, o: { origin: string; app: string; bot: string | null }): { type: string; body: Buffer | string } | null {
  const m = /^\/share\/([a-f0-9]{24})(\.jpg)?$/.exec(path);
  const img = m && readShare(m[1]);
  if (!m || !img) return null;
  if (m[2]) return { type: 'image/jpeg', body: img };
  const src = `${o.origin}/share/${m[1]}.jpg`, app = esc(o.app), to = o.bot ? `https://t.me/${o.bot}` : o.origin;
  return {
    type: 'text/html; charset=utf-8',
    body: `<!doctype html><html lang="uz"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${app}</title><meta property="og:title" content="${app}"><meta property="og:image" content="${esc(src)}"><meta property="og:image:width" content="1080"><meta property="og:image:height" content="1350"><meta name="twitter:card" content="summary_large_image"><style>body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:20px;background:#0B0D24;font:700 17px system-ui,sans-serif}img{width:min(88vw,400px);border-radius:28px}a{padding:16px 34px;border-radius:99px;background:#fff;color:#14162E;text-decoration:none}</style><img src="${esc(src)}" alt="${app}"><a href="${esc(to)}">${app}</a></html>`,
  };
}
