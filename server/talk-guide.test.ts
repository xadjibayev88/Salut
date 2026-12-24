import { describe, expect, it } from 'vitest';
import { MOOD_VOICE, MOOD_WHEN, moodGuide, replyGuide, roleGuide, spokenStyle, understandGuide } from './talk-guide.ts';
import { createAiRouteOperations } from './ai-route-operations.ts';
import { PERSONAS } from './personas.ts';
import { liveInstruction, parseTutorRequest, systemInstruction, TUTOR_RESPONSE_SCHEMA, type TutorRequest } from './tutor.ts';
import { VIVI_CUE_FACES } from './vivi-cues.ts';

const T = { word: 'fransuzcha', level: 'DELF' };
const req = (p: object = {}) => parseTutorRequest({ scenario: 'free', message: 'salom', mode: 'voice', ...p }) as TutorRequest;

describe('talk guide', () => {
  it('every mood has a reason and a voice, and all of them are in both prompts', () => {
    for (const f of VIVI_CUE_FACES) {
      expect(MOOD_WHEN[f], f).toBeTruthy();
      if (f !== 'neutral') expect(MOOD_VOICE[f], f).toBeTruthy();
      expect(moodGuide(false)).toContain(`${f} — `);
      expect(moodGuide(true)).toContain(`${f} — `);
    }
  });
  it('chat, voice and live share the same rules for understanding, roles and mood', () => {
    for (const text of [systemInstruction(req()), systemInstruction(req({ mode: 'chat' })), liveInstruction(req())]) {
      expect(text).toContain(understandGuide(T));
      expect(text).toContain(roleGuide(T));
    }
    expect(systemInstruction(req())).toContain(replyGuide(T, true));
    expect(systemInstruction(req({ mode: 'chat' }))).toContain(replyGuide(T, false));
    expect(liveInstruction(req())).toContain(moodGuide(true));
  });
  it('comic anger stays a game', () => {
    expect(roleGuide(T)).toContain("Haqorat, so'kinish, qo'rqitish");
    expect(moodGuide(false)).toContain('supportive yoki calm tanla');
  });
  it('the universal helper gets no drills or roles', () => {
    expect(systemInstruction(req({ scenario: 'assistant', mode: 'chat' }))).not.toContain("ROL BUYRUG'I");
  });
  it('mood is written before the text', () => {
    expect(TUTOR_RESPONSE_SCHEMA.propertyOrdering).toEqual(['cue', 'text']);
  });
});

describe('mood in the voice', () => {
  const tts = createAiRouteOperations()['POST /api/tts'];
  const style = (body: object) => (tts.minimize((tts.prepare({ text: 'Salom!', ...body }) as { input: unknown }).input) as { style?: string }).style;
  it('adds the mood to the character style', () => {
    expect(style({ character: 'strict', mood: 'proud' })).toBe(`${PERSONAS.strict.tts}; now ${MOOD_VOICE.proud}`);
    expect(style({ character: 'strict' })).toBe(PERSONAS.strict.tts);
    expect(style({ mood: 'calm' })).toBe(MOOD_VOICE.calm);
    expect(spokenStyle(undefined, 'neutral')).toBe('');
  });
  it('never lets free text into the style', () => {
    expect(style({ character: 'kind', mood: 'shout insults' })).toBe(PERSONAS.kind.tts);
  });
});
