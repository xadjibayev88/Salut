// Kunlik zaxira: baza nusxasi → tekshiruv → gzip → shifr (AES-256-GCM) → Telegram'dagi bitta admin chatiga fayl.
// Parol faqat BACKUP_PASSWORD o'zgaruvchisida. U bo'lmasa zaxira yuborilmaydi: baza hech qachon ochiq holda chiqmaydi.
// Tiklash: docs/ZAXIRA.md, `node server/restore-backup.ts`.
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import { db } from './db.ts';

const sqlite = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
const pack = promisify(gzip);
const unpack = promisify(gunzip);

const MAGIC = Buffer.from('VLBK1');
const HEAD = MAGIC.length + 16 + 12 + 16; // belgi, tuz, IV, muhr
/** Telegram bot 50 MB gacha fayl yuboradi — zaxira bilan bo'laklanadi. */
export const PART_BYTES = 45 * 1024 * 1024;
export const MIN_PASSWORD = 16;
const TZ_MS = 5 * 3600_000;
const HOUR = 3; // Toshkent vaqti

export const backupPassword = () => {
  const p = (process.env.BACKUP_PASSWORD ?? '').trim();
  return p.length >= MIN_PASSWORD ? p : null;
};

const keyOf = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) => scrypt(password, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));

export async function seal(plain: Buffer, password: string): Promise<Buffer> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', await keyOf(password, salt), iv);
  c.setAAD(MAGIC);
  const body = Buffer.concat([c.update(await pack(plain)), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body]);
}

export async function unseal(file: Buffer, password: string): Promise<Buffer> {
  if (file.length <= HEAD || !file.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("Bu Voilà zaxira fayli emas yoki birinchi bo'lak yo'q");
  let at = MAGIC.length;
  const take = (n: number) => file.subarray(at, (at += n));
  const salt = take(16);
  const iv = take(12);
  const tag = take(16);
  const d = createDecipheriv('aes-256-gcm', await keyOf(password, salt), iv);
  d.setAAD(MAGIC);
  d.setAuthTag(tag);
  try {
    return await unpack(Buffer.concat([d.update(file.subarray(at)), d.final()]));
  } catch {
    throw new Error("Ochilmadi: parol noto'g'ri, fayl buzilgan yoki bo'laklar to'liq emas");
  }
}

/** Nusxa sog'lommi va ichida nima bor. Buzuq bo'lsa xato beradi. */
export function inspect(file: string): { users: number; progress: number } {
  const d = new sqlite.DatabaseSync(file, { readOnly: true });
  try {
    const r = d.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
    if (r.integrity_check !== 'ok') throw new Error('Baza nusxasi butun emas');
    const n = (t: string) => (d.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
    return { users: n('users'), progress: n('progress') };
  } finally {
    d.close();
  }
}

/** Ishlab turgan bazadan izchil nusxa (server to'xtamaydi), tekshirilgan va shifrlangan. */
export async function makeBackup(password: string): Promise<{ data: Buffer; users: number; progress: number }> {
  const dir = await mkdtemp(join(tmpdir(), 'voila-zaxira-'));
  try {
    const file = join(dir, 'copy.db');
    await sqlite.backup(db(), file);
    const info = inspect(file);
    return { data: await seal(await readFile(file), password), ...info };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export function split(data: Buffer, size = PART_BYTES): Buffer[] {
  const out: Buffer[] = [];
  for (let i = 0; i < data.length; i += size) out.push(data.subarray(i, i + size));
  return out;
}

// ---------- Jadval ----------

let ready: unknown = null;
function ensure() {
  if (ready === db()) return;
  db().exec('CREATE TABLE IF NOT EXISTS backup_sent (day TEXT PRIMARY KEY, at INTEGER NOT NULL, bytes INTEGER NOT NULL)');
  ready = db();
}

/** Soat 03:00 (Toshkent) dan keyin, shu kunning zaxirasi hali ketmagan bo'lsa — kun; aks holda null. */
export function backupDue(now = Date.now()): string | null {
  const t = new Date(now + TZ_MS);
  if (t.getUTCHours() < HOUR) return null;
  const day = t.toISOString().slice(0, 10);
  ensure();
  return db().prepare('SELECT 1 FROM backup_sent WHERE day = ?').get(day) ? null : day;
}

export type SendFile = (name: string, data: Buffer, caption: string) => Promise<unknown>;

/** Bugungi zaxirani yuboradi. Hamma bo'lak yetib borgandagina «yuborildi» deb belgilanadi. */
export async function sendBackup(day: string, password: string, sendFile: SendFile, partBytes = PART_BYTES): Promise<{ parts: number; bytes: number }> {
  const b = await makeBackup(password);
  const parts = split(b.data, partBytes);
  const mb = (b.data.length / 1048576).toFixed(1);
  for (const [i, part] of parts.entries()) {
    const n = parts.length > 1 ? `.${String(i + 1).padStart(2, '0')}` : '';
    const caption = [
      `🔐 Baza zaxirasi · ${day}`,
      `${b.users} foydalanuvchi · ${mb} MB${parts.length > 1 ? ` · ${i + 1}/${parts.length}-bo'lak` : ''}`,
      "Shifrlangan. Ochish paroli: Railway → Voilà → Variables → BACKUP_PASSWORD",
    ].join('\n');
    await sendFile(`voila-${day}.vlbk${n}`, part, caption);
  }
  ensure();
  db().prepare('INSERT OR REPLACE INTO backup_sent (day, at, bytes) VALUES (?, ?, ?)').run(day, Date.now(), b.data.length);
  return { parts: parts.length, bytes: b.data.length };
}
