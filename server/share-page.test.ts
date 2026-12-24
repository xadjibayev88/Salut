import { mkdtempSync, readdirSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
const dir = mkdtempSync(join(tmpdir(), 'share-'));
process.env.SALUT_DATA_DIR = dir;
import { readShare, saveShare, shareFile, sweepShares } from './share-page.ts';

const jpeg = () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('ulashilgan rasm sahifasi', () => {
  it('rasm va sahifa beriladi, begona yo‘l emas', () => {
    const id = saveShare(jpeg());
    const o = { origin: 'https://ilova.uz', app: 'Ilova', bot: 'ilova_bot' };
    expect(shareFile(`/share/${id}.jpg`, o)?.type).toBe('image/jpeg');
    expect(String(shareFile(`/share/${id}`, o)?.body)).toContain(`og:image" content="https://ilova.uz/share/${id}.jpg"`);
    expect(shareFile('/share/../salut.db', o)).toBeNull();
    expect(shareFile(`/share/${'0'.repeat(24)}.jpg`, o)).toBeNull();
    expect(readShare('../../etc/passwd')).toBeNull();
  });

  it('30 kundan eski rasm tozalanadi, yangisi qoladi', () => {
    const old = saveShare(jpeg()), fresh = saveShare(jpeg());
    const t = Date.now() / 1000 - 31 * 86_400;
    utimesSync(join(dir, 'share', `${old}.jpg`), t, t);
    sweepShares();
    expect(readdirSync(join(dir, 'share'))).not.toContain(`${old}.jpg`);
    expect(readdirSync(join(dir, 'share'))).toContain(`${fresh}.jpg`);
  });
});
