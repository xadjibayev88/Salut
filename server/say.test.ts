import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

process.env.SALUT_DATA_DIR = mkdtempSync(join(tmpdir(), 'say-'));
const { SAY_LANG, sayAudio, sayText } = await import('./say.ts');

const mp3 = () => new Response(new Uint8Array(1000), { headers: { 'content-type': 'audio/mpeg' } });

describe('sayAudio', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn(async () => mp3());
  });

  it('normalizes and limits text', () => {
    expect(sayText('  a   b ')).toBe('a b');
    expect(sayText('x'.repeat(500))).toHaveLength(160);
    expect(sayText(42)).toBe('');
  });

  it('fetches once in the app language, then serves from disk cache', async () => {
    const t = `soz-${Date.now()}`;
    const a = await sayAudio(t, fetchMock);
    const b = await sayAudio(t, fetchMock);
    expect(a?.byteLength).toBe(1000);
    expect(b?.byteLength).toBe(1000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain(`tl=${SAY_LANG}`);
    expect(readdirSync(join(process.env.SALUT_DATA_DIR!, 'say')).some((f) => f.endsWith('.mp3'))).toBe(true);
  });

  it('shares one request between concurrent taps', async () => {
    const t = `bir-${Date.now()}`;
    const [a, b] = await Promise.all([sayAudio(t, fetchMock), sayAudio(t, fetchMock)]);
    expect(a && b).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns null for empty text, non-audio or failed upstream (nothing cached)', async () => {
    expect(await sayAudio('', fetchMock)).toBeNull();
    const html = vi.fn(async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }));
    expect(await sayAudio(`h-${Date.now()}`, html)).toBeNull();
    const boom = vi.fn(async () => { throw new Error('net'); });
    const t = `b-${Date.now()}`;
    expect(await sayAudio(t, boom)).toBeNull();
    expect(await sayAudio(t, fetchMock)).not.toBeNull(); // keyingi urinishda olinadi
  });
});
