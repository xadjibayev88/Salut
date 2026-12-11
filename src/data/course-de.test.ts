import { describe, expect, it } from 'vitest';
import { DE_COURSE } from './course-de';
import { TARGETS } from '../langs';

describe('German course (Safar AI)', () => {
  it('has unique lesson ids and complete lessons', () => {
    const ids = DE_COURSE.flatMap((u) => u.lessons.map((l) => l.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const u of DE_COURSE) {
      expect(u.guide.length).toBeGreaterThan(0);
      for (const l of u.lessons) {
        expect(l.words.length).toBeGreaterThanOrEqual(6);
        expect(l.sentences.length).toBeGreaterThanOrEqual(4);
        for (const w of [...l.words, ...l.sentences]) expect(w.fr.trim() && w.uz.trim()).toBeTruthy();
      }
    }
  });
  it('is marked ready with German locale and special letters', () => {
    expect(TARGETS.de.ready).toBe(true);
    expect(TARGETS.de.locale).toBe('de-DE');
    expect(TARGETS.de.chars).toContain('ß');
  });
});
