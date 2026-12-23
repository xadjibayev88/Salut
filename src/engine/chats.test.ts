import { describe, expect, it } from 'vitest';
import { createChat, findChats, MAX_MESSAGES, migrate, patchMessages, renameChat, titleFrom } from './chats';
import type { ChatMessage } from './tutor';

const msg = (role: 'user' | 'tutor', text: string, ts = 1): ChatMessage => ({ id: `${role}${ts}`, role, text, ts });

describe('suhbatlar', () => {
  it("eski ko'rinishdagi suhbatlar yo'qolmaydi", () => {
    const [c] = migrate(JSON.stringify({ cafe: [msg('user', 'Bonjour'), msg('tutor', 'Salut', 9)], yot: [msg('user', 'x')], free: [] }));
    expect(c).toMatchObject({ scenario: 'cafe', title: 'Bonjour', at: 9 });
    expect(c.messages).toHaveLength(2);
  });
  it("buzilgan ma'lumotda yiqilmaydi", () => expect(migrate('{oops')).toEqual([]));
  it("nom birinchi savoldan olinadi, qo'lda qo'yilgani saqlanadi", () => {
    const c = patchMessages(createChat('free'), (m) => [...m, msg('user', 'Birinchi savol')]);
    expect(c.title).toBe('Birinchi savol');
    const r = patchMessages(renameChat(c, 'Mening nomim'), (m) => [...m, msg('user', 'Ikkinchi')]);
    expect(r.title).toBe('Mening nomim');
    expect(renameChat(c, '  ')).toBe(c);
  });
  it('uzun nom qisqaradi', () => expect(titleFrom('a'.repeat(90)).length).toBeLessThanOrEqual(44));
  it('xabarlar soni cheklanadi', () => {
    const c = patchMessages(createChat('free'), () => Array.from({ length: 200 }, (_, i) => msg('user', String(i), i)));
    expect(c.messages).toHaveLength(MAX_MESSAGES);
    expect(c.messages.at(-1)?.text).toBe('199');
  });
  it("matn ichidan ham qidiradi, bo'shini ko'rsatmaydi", () => {
    const a = patchMessages(createChat('free'), () => [msg('user', 'Salom'), msg('tutor', 'Le croissant')], 5);
    expect(findChats([createChat('cafe'), a], 'CROISSANT')).toEqual([a]);
    expect(findChats([createChat('cafe'), a], '')).toEqual([a]);
  });
});
