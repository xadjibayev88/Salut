// Statik fayllarni siqib yuborish (brotli yoki gzip). Railway javoblarni o'zi siqmaydi:
// siqilmagan JS/CSS telefonga 3–4 barobar ko'p ma'lumot bo'lib borardi va ilova sekin ochilardi.
// Siqilgan nusxalar xotirada saqlanadi; ishga tushganda /assets fayllari oldindan eng kuchli darajada siqiladi.
import { brotliCompress, constants, gzip } from 'node:zlib';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { promisify } from 'node:util';

const br = promisify(brotliCompress);
const gz = promisify(gzip);

const TEXT = new Set(['.js', '.mjs', '.css', '.html', '.svg', '.json', '.webmanifest', '.txt', '.xml', '.ico', '.wasm', '.glb']);
const MAX_ENTRIES = 600;

interface Packed {
  br: Buffer;
  gz: Buffer;
}

const cache = new Map<string, Promise<Packed>>();

const keyOf = (file: string, data: Buffer) => `${file}:${data.length}`;

function pack(data: Buffer, quality: number): Promise<Packed> {
  return Promise.all([
    br(data, { params: { [constants.BROTLI_PARAM_QUALITY]: quality, [constants.BROTLI_PARAM_SIZE_HINT]: data.length } }),
    gz(data, { level: 9 }),
  ]).then(([b, g]) => ({ br: b, gz: g }));
}

function remember(key: string, p: Promise<Packed>): Promise<Packed> {
  cache.set(key, p);
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  p.catch(() => cache.delete(key));
  return p;
}

/** Fayl siqiladimi (matnli va 1 KB dan katta). */
export function compressible(file: string, size: number): boolean {
  return TEXT.has(extname(file).toLowerCase()) && size > 1024;
}

/** So'rov `accept-encoding` iga qarab siqilgan tanani qaytaradi (bo'lmasa — asl ma'lumot). */
export async function encodeFor(file: string, data: Buffer, acceptEncoding: string | string[] | undefined): Promise<{ body: Buffer; encoding?: 'br' | 'gzip' }> {
  if (!compressible(file, data.length)) return { body: data };
  const accept = String(acceptEncoding ?? '');
  const wantBr = /\bbr\b/.test(accept);
  const wantGz = /\bgzip\b/.test(accept);
  if (!wantBr && !wantGz) return { body: data };
  const key = keyOf(file, data);
  try {
    const packed = await (cache.get(key) ?? remember(key, pack(data, 9)));
    if (wantBr && packed.br.length < data.length) return { body: packed.br, encoding: 'br' };
    if (wantGz && packed.gz.length < data.length) return { body: packed.gz, encoding: 'gzip' };
  } catch {
    /* siqib bo'lmadi — asl holida yuboriladi */
  }
  return { body: data };
}

/** Ishga tushganda: dist/assets va index.html ni fonda eng kuchli darajada (brotli 11) siqib qo'yadi. */
export function warmCompressed(root: string): void {
  void (async () => {
    const files: string[] = [join(root, 'index.html')];
    try {
      for (const f of await readdir(join(root, 'assets'))) files.push(join(root, 'assets', f));
    } catch {
      return;
    }
    for (const file of files) {
      try {
        const data = await readFile(file);
        if (!compressible(file, data.length)) continue;
        const key = keyOf(file, data);
        const strong = await pack(data, 11);
        cache.set(key, Promise.resolve(strong));
      } catch {
        /* keyingi fayl */
      }
    }
  })();
}
