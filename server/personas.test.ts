import { describe, expect, it } from 'vitest';
import { CHARACTERS, PERSONAS, personaVoice, VOICE_CHOICES } from './personas.ts';
import { LIVE_LANGUAGE, liveSetup } from './live-route.ts';
import { liveInstruction, parseTutorRequest, systemInstruction, tutorBehaviorContract, type TutorRequest } from './tutor.ts';

const ask = (over: Record<string, unknown> = {}) => parseTutorRequest({ scenario: 'free', message: 'Salom', mode: 'voice', ...over }) as TutorRequest;

describe('Ustoz xarakterlari', () => {
  it('har xarakterning o‘z ovozi, ohangi va ko‘rsatmasi bor', () => {
    const voices = CHARACTERS.map((c) => personaVoice(c, '', 'Leda'));
    expect(new Set(voices).size).toBe(CHARACTERS.length);
    for (const key of ['guide', 'speech', 'tts', 'humor'] as const) expect(new Set(CHARACTERS.map((c) => PERSONAS[c][key])).size).toBe(CHARACTERS.length);
    for (const c of CHARACTERS) expect(PERSONAS[c].tts.length).toBeLessThan(80);
  });

  it('qo‘lda tanlangan ovoz ustun, noma‘lum ovoz rad etiladi', () => {
    expect(personaVoice('strict', 'Puck', 'Leda')).toBe('Puck');
    expect(personaVoice('strict', '../x', 'Leda')).toBe('Charon');
    expect(personaVoice('yo‘q', undefined, 'Leda')).toBe('Leda');
    expect(VOICE_CHOICES).toContain('Leda');
  });

  it('murojaat butun suhbatda bir xil: xarakterga qarab «siz» yoki «sen»', () => {
    expect(tutorBehaviorContract('uz', 'strict')).toContain('«siz» (iliq');
    expect(tutorBehaviorContract('uz', 'adult')).toContain('«sen» (iliq');
  });

  it('matnli va jonli rejim bitta xarakter ko‘rsatmasidan foydalanadi', () => {
    for (const character of CHARACTERS) {
      const req = ask({ character });
      expect(systemInstruction(req)).toContain(PERSONAS[character].guide);
      expect(liveInstruction(req)).toContain(PERSONAS[character].guide);
      expect(liveInstruction(req)).toContain(PERSONAS[character].speech);
    }
  });

  it('o‘zbekcha bo‘lmagan tilda namunalar tarjima qilinishi aytiladi', () => {
    expect(systemInstruction(ask({ character: 'adult', lang: 'ru' }))).toContain("o'zbekcha namuna");
    expect(systemInstruction(ask({ character: 'adult', lang: 'uz' }))).not.toContain("o'zbekcha namuna");
  });

  it('keskin xarakterlarda ham insonning o‘zi nishonga olinmaydi', () => {
    expect(PERSONAS.adult.humor).toContain('hech qachon nishonga olma');
    expect(PERSONAS.adult.guide).toContain("haqorat, bosim va majburiy so'kinish yo'q");
    for (const c of CHARACTERS) expect(systemInstruction(ask({ character: c }))).toContain('haqorat, uyaltirish');
  });
});

describe('Jonli rejim sozlamasi', () => {
  it('tushuntirish tili ovozga ham beriladi', () => {
    const base = { model: 'gemini-live-1', voice: 'Puck', instruction: 'x', react: false, manualVad: false };
    expect(liveSetup({ ...base, lang: 'uz' }).generationConfig.speechConfig).toEqual({ voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } }, languageCode: 'uz' });
    expect(liveSetup(base).generationConfig.speechConfig).not.toHaveProperty('languageCode');
    expect(Object.keys(LIVE_LANGUAGE)).toHaveLength(12);
  });

  it('xarakter almashganda suhbat davom etadi, salomlashish takrorlanmaydi', () => {
    const live = liveInstruction(ask({ history: [{ role: 'user', text: 'Kafega bordim' }, { role: 'tutor', text: 'Très bien !' }] }));
    expect(live).toContain('SUHBAT DAVOMI');
    expect(live).toContain("O'quvchi: Kafega bordim");
    expect(liveInstruction(ask())).not.toContain('SUHBAT DAVOMI');
  });
});
