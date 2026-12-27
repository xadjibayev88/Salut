import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { AiUsage } from './ai-quota.ts';
import { createLimitWatch, dailyCap, keyTrace } from './limit-watch.ts';

const u = (requests: number, tokens = 0): AiUsage => ({ requests, tokens, sttAudioSeconds: 0, ttsCharacters: 0, ttsAudioSeconds: 0 });
const refusal = JSON.stringify({ error: { code: 429, details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier', quotaValue: '10' }] }] } });
function make() {
  const sent: string[] = []; const at = { ms: Date.UTC(2026, 11, 27, 12), day: '2026-12-27', used: u(0) };
  const file = join(mkdtempSync(join(tmpdir(), 'lw-')), 'x.json');
  const open = () => createLimitWatch({ app: 'Sinov', file, now: () => at.ms, usage: () => ({ day: at.day, used: at.used, limit: u(100, 1000) }), send: (h) => void sent.push(h) });
  return { sent, at, open };
}
describe('AI limiti haqida ogohlantirish', () => {
  it('80% da va tugaganda bir martadan xabar beradi, qayta ishga tushsa takrorlamaydi, ertasiga yana kuzatadi', () => {
    const { sent, at, open } = make(); let w = open();
    at.used = u(79); w.check(); expect(sent).toHaveLength(0);
    at.used = u(81); w.check(); w.check(); expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('81 / 100');
    w = open(); w.check(); expect(sent).toHaveLength(1);
    at.used = u(82, 1000); w.check(); expect(sent[1]).toContain('tugadi');
    at.day = '2026-12-28'; at.used = u(85); w.check(); expect(sent).toHaveLength(3);
  });
  it('Google kunlik limitini rad javobidan o‘rganadi va ertasiga oldindan ogohlantiradi', () => {
    const { sent, at, open } = make(); const w = open();
    for (let i = 0; i < 9; i++) w.count('m');
    expect(sent).toHaveLength(0);
    w.refused('m', refusal); w.refused('m', refusal);
    expect(sent).toHaveLength(1);
    at.ms += 24 * 3600_000;
    for (let i = 0; i < 9; i++) w.count('m');
    expect(sent).toHaveLength(2);
    expect(sent[1]).toContain('8 / 10');
  });
  it('hamma jonli model band bo‘lsa kuniga bir marta aytadi', () => {
    const { sent, at, open } = make(); const w = open();
    w.liveGone(); w.liveGone(); expect(sent).toHaveLength(1);
    at.ms += 24 * 3600_000; w.liveGone(); expect(sent).toHaveLength(2);
  });
  it('daqiqalik limit xabar bo‘lmaydi', () => {
    expect(dailyCap(refusal)).toBe(10);
    expect(dailyCap(refusal.replace('PerDay', 'PerMinute'))).toBeNull();
    expect(dailyCap('xato')).toBeNull();
  });
  it('kalitning o‘zi emas, faqat izi qaytadi', async () => {
    const f = vi.fn(async () => new Response('{"error":{"message":"YouTube Data API v3 has not been used in project 123456789012 before"}}', { status: 403 }));
    const t = await keyTrace('SIRLI-KALIT', f as unknown as typeof fetch);
    expect(t.project).toMatch(/^[0-9a-f]{8}$/);
    expect(JSON.stringify(t)).not.toMatch(/SIRLI|123456789012/);
  });
});
