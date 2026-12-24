import { describe, expect, it } from 'vitest';
import { moodFromText, moodOf } from './mood';

describe('mood from the sentence itself', () => {
  it.each([
    ["Barakalla! Endi to'liq gap bilan ayting.", 'proud'],
    ["Hechqisi yo‘q, yana bir marta urinib ko'ramiz.", 'supportive'],
    ['Xa-xa, bu so‘z menyuda bo‘lsa, ofitsiant qochardi.', 'amused'],
    ['Rostdanmi? Isbotlang-chi.', 'skeptical'],
    ["Jahlim chiqyapti! Kechagi darsni nega qilmadingiz?", 'fired_up'],
    ['Voy-voy, ertaga imtihon!', 'nervous'],
    ["Sekin-sekin, shoshilma. Nafas ol.", 'calm'],
    ['Молодец! Теперь быстрее.', 'proud'],
    ["Don't worry, take your time.", 'supportive'],
    ['잘했어요! 다시 한번.', 'proud'],
    ['Bugun nimani mashq qilamiz?', 'curious'],
    ["Koreys tilida fe'l gap oxirida keladi.", 'neutral'],
    ['Того человека зовут Ким, у него своя дорога и культура.', 'neutral'],
    ['This content is about the history of Seoul.', 'neutral'],
    ['', 'neutral'],
  ] as const)('%s → %s', (text, mood) => expect(moodFromText(text)).toBe(mood));

  it('the same sentence always gives the same mood', () => {
    for (let i = 0; i < 5; i++) expect(moodFromText('Really? I doubt it.')).toBe('skeptical');
  });
  it('the face chosen by the model wins; text only fills in a neutral one', () => {
    expect(moodOf('sly', 'Barakalla!')).toBe('sly');
    expect(moodOf('neutral', 'Barakalla!')).toBe('proud');
  });
});
