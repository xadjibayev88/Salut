import { beforeEach, describe, expect, it } from 'vitest';
process.env.SALUT_DB = ':memory:';
process.env.SESSION_SECRET = 'x'.repeat(40);
import { createSessionToken, login, register, upsertGoogleUser, verifySessionToken } from './accounts.ts';
import { aiUsageToday, changePassword, exportAccount, finishReset, logoutEverywhere, mailReady, rateReply, startReset } from './account-security.ts';
import { db, resetDbForTests } from './db.ts';

const NEW = 'yangi-parol-1';
const user = (email = 'ali@example.com') => {
  const r = register(email, 'parol12345', 'Ali');
  if (!r.ok) throw new Error('reg');
  return r.user;
};
beforeEach(() => resetDbForTests());

describe('parol', () => {
  it("eski parolsiz almashmaydi, almashgach eski seanslar yopiladi", () => {
    const u = user();
    const old = createSessionToken(u.id);
    expect(changePassword(u.id, 'xato', NEW)).toMatchObject({ ok: false, status: 403 });
    expect(changePassword(u.id, 'parol12345', 'qisqa')).toMatchObject({ ok: false, status: 400 });
    expect(changePassword(u.id, 'parol12345', NEW).ok).toBe(true);
    expect(verifySessionToken(old)).toBeNull();
    expect(login('ali@example.com', NEW).ok).toBe(true);
    expect(login('ali@example.com', 'parol12345').ok).toBe(false);
  });
  it("Google hisobida parol qo'yib bo'lmaydi", () => {
    const g = upsertGoogleUser('g1', 'g@example.com', 'G', null);
    expect(changePassword(g.id, '', NEW)).toMatchObject({ ok: false, status: 409 });
  });
  it('hamma qurilmadan chiqaradi', () => {
    const u = user();
    const t = createSessionToken(u.id);
    expect(logoutEverywhere(u.id).ok).toBe(true);
    expect(verifySessionToken(t)).toBeNull();
    expect(logoutEverywhere('yoq')).toMatchObject({ status: 401 });
  });
});

describe('parolni tiklash', () => {
  const run = async (email: string, now = 1000) => {
    const sent: string[] = [];
    await startReset(email, async (_to, _s, text) => (sent.push(/\d{6}/.exec(text)![0]), true), now);
    return sent;
  };
  it("kod bir marta ishlaydi", async () => {
    user();
    const [code] = await run(' ALI@example.com ');
    expect(finishReset('ali@example.com', code, NEW, 2000).ok).toBe(true);
    expect(login('ali@example.com', NEW).ok).toBe(true);
    expect(finishReset('ali@example.com', code, NEW, 2000)).toMatchObject({ ok: false, status: 400 });
  });
  it("yo'q email va Google hisobiga xat ketmaydi, xato chiqmaydi", async () => {
    upsertGoogleUser('g1', 'g@example.com', 'G', null);
    expect(await run('yoq@example.com')).toEqual([]);
    expect(await run('g@example.com')).toEqual([]);
  });
  it("5 ta xatodan keyin to'g'ri kod ham o'tmaydi", async () => {
    user();
    const [code] = await run('ali@example.com');
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) expect(finishReset('ali@example.com', wrong, NEW, 2000).ok).toBe(false);
    expect(finishReset('ali@example.com', code, NEW, 2000).ok).toBe(false);
  });
  it("muddati o'tgan kod o'tmaydi va kod daqiqada bir marta yuboriladi", async () => {
    user();
    const [code] = await run('ali@example.com', 1000);
    expect(await run('ali@example.com', 30_000)).toEqual([]);
    expect(finishReset('ali@example.com', code, NEW, 1000 + 15 * 60_000).ok).toBe(false);
  });
  it('kod bazada ochiq saqlanmaydi', async () => {
    user();
    const [code] = await run('ali@example.com');
    expect(JSON.stringify(db().prepare('SELECT * FROM password_resets').all())).not.toContain(code);
  });
  it('xizmat sozlanmaguncha yopiq', () => {
    expect(mailReady({})).toBe(false);
    expect(mailReady({ RESEND_API_KEY: 'k', MAIL_FROM: 'a@b.uz' })).toBe(true);
  });
});

describe("ma'lumot", () => {
  it("yuklab olingan nusxada parol xeshi yo'q", () => {
    const u = user();
    const out = exportAccount(u.id);
    expect(out).toMatchObject({ user: { id: u.id } });
    expect(JSON.stringify(out)).not.toContain('scrypt$');
    expect(exportAccount('yoq')).toBeNull();
  });
  it("AI hisobi: sarf va chegara", () => {
    const u = user();
    db().prepare("INSERT INTO ai_quota_usage (day, scope_key, scope_type, subject_id, requests) VALUES ('1970-01-01', ?, 'subject', ?, 7)").run(`subject:${u.id}`, u.id);
    const r = aiUsageToday(u.id, { VIVI_AI_MAX_SUBJECT_REQUESTS_PER_DAY: '50' }, 1000);
    expect(r.requests).toEqual({ used: 7, limit: 50 });
    expect(r.tts_characters).toEqual({ used: 0, limit: null });
  });
  it('baho faqat son bo‘lib saqlanadi', () => {
    expect(rateReply('up', 'cafe', 0)).toBe(true);
    expect(rateReply('up', "x'; DROP", 0)).toBe(true);
    expect(rateReply('zo‘r', 'cafe')).toBe(false);
    expect(db().prepare('SELECT * FROM reply_votes ORDER BY scenario').all().map((r) => ({ ...r }))).toEqual([
      { day: '1970-01-01', scenario: 'cafe', vote: 'up', n: 1 }, { day: '1970-01-01', scenario: 'free', vote: 'up', n: 1 },
    ]);
  });
});
