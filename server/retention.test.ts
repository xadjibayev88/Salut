import { beforeEach, describe, expect, it } from 'vitest';
process.env.SALUT_DB = ':memory:';
process.env.SESSION_SECRET = 'x'.repeat(40);
import { register } from './accounts.ts';
import { db, resetDbForTests } from './db.ts';
import { dayOf, shift } from './friends.ts';
import { dueReminders, markSent, setReminderOptOut } from './retention.ts';

const H = 3600_000;
const EVE = Date.parse('2026-12-23T14:00:00Z'); // 19:00 Toshkent
const today = dayOf(EVE);
beforeEach(() => resetDbForTests());

/** Oxirgi darsi `ago` kun oldin bo'lgan, shu kungacha `streak` kun ketma-ket o'qigan odam. */
function user(name: string, chat: string, ago: number, streak = 3) {
  const r = register(`${chat}@t.uz`, '12345678', name);
  if (!r.ok) throw new Error('reg');
  db().prepare("INSERT INTO identities (provider, subject, user_id) VALUES ('telegram', ?, ?)").run(chat, r.user.id);
  const xpByDay = Object.fromEntries(Array.from({ length: streak }, (_, i) => [shift(today, -ago - i), 10]));
  db().prepare('INSERT INTO progress (user_id, state, updated_at) VALUES (?, ?, ?)').run(r.user.id, JSON.stringify({ streak, lastActiveDay: shift(today, -ago), xpByDay }), EVE - ago * 24 * H);
  return r.user.id;
}
const kinds = (now: number) => Object.fromEntries(dueReminders(now).map((r) => [r.chat, r.kind]));

describe('evening reminders', () => {
  it('one message in the evening: live streak, or a rare comeback note', () => {
    user('Bugun', '1', 0);
    const a = user('Aziza Karimova', '2', 1, 4);
    user('Ikki', '3', 2); user('Uch', '4', 3); user('Hafta', '5', 7); user('Oy', '6', 30); user('Eski', '7', 40);
    expect(kinds(EVE)).toEqual({ 2: 'streak', 3: 'comeback', 5: 'comeback', 6: 'comeback' });
    const text = dueReminders(EVE).find((r) => r.chat === '2')!.text;
    expect(text).toContain('Aziza');
    expect(text).toContain('4');
    expect(text).not.toContain('Karimova');
    expect(kinds(EVE - 8 * H)).toEqual({}); // 11:00
    expect(kinds(EVE + 3 * H)).toEqual({}); // 22:00
    markSent(a, EVE);
    expect(kinds(EVE + H)).not.toHaveProperty('2');
  });
  it('/eslatma_off stops everything, /eslatma_on brings it back', () => {
    user('Aziza', '2', 1);
    expect(setReminderOptOut('2', true)).toBe(true);
    expect(kinds(EVE)).toEqual({});
    expect(setReminderOptOut('2', false)).toBe(true);
    expect(kinds(EVE)).toEqual({ 2: 'streak' });
    expect(setReminderOptOut('404', true)).toBe(false);
  });
});
