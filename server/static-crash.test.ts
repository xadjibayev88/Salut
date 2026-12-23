import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Haqiqiy server alohida jarayonda: bitta buzilgan manzil uni yiqitmasligi kerak.
const PORT = 18_790 + Math.floor(Math.random() * 900);
const dir = mkdtempSync(join(tmpdir(), 'voila-static-'));
let child: ChildProcess;

const get = (path: string) =>
  new Promise<number>((ok, fail) => {
    const r = request({ host: '127.0.0.1', port: PORT, path }, (res) => {
      res.resume();
      ok(res.statusCode ?? 0);
    });
    r.on('error', fail);
    r.end();
  });

beforeAll(async () => {
  child = spawn(process.execPath, ['server/main.ts'], {
    env: { PATH: process.env.PATH, PORT: String(PORT), SALUT_DATA_DIR: dir, SALUT_DB: ':memory:' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 100; i++) {
    if (await get('/api/health').catch(() => 0)) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('server ishga tushmadi');
}, 15_000);

afterAll(() => {
  child.kill();
  rmSync(dir, { recursive: true, force: true });
});

describe('statik fayllar', () => {
  it("buzilgan manzil 400 qaytaradi va server ishlashda davom etadi", async () => {
    expect(await get('/%E0%A4%A')).toBe(400);
    expect(await get('//')).toBe(400);
    expect(await get('/api/health')).toBe(200);
  });
});
