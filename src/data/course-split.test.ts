import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COURSE_EXT } from './course-ext';
import { ALL_LESSONS, COURSE } from './course';
import { fillUnits, outline, parseExt } from './course-split.mjs';

const src = readFileSync(new URL('./course-ext.ts', import.meta.url), 'utf8');

describe("kursni bo'lib yuklash", () => {
  it("fayl to'g'ri o'qiladi va skelet + matn = asl kurs", () => {
    const full = parseExt(src);
    expect(full).toEqual(COURSE_EXT);
    const sk = outline(full);
    expect(sk.map((u) => u.lessons.map((l) => l.id))).toEqual(full.map((u) => u.lessons.map((l) => l.id)));
    expect(sk.flatMap((u) => u.lessons).every((l) => !l.words.length && !l.sentences.length)).toBe(true);
    const lesson = sk[3].lessons[1];
    fillUnits(sk, full);
    expect(sk).toEqual(full);
    expect(sk[3].lessons[1]).toBe(lesson); // obyekt o'sha-o'sha: ro'yxatlar yangi matnni ko'radi
  });
  it("har darsda so'z va gap bor", () => {
    expect(COURSE.length).toBeGreaterThan(40);
    expect(ALL_LESSONS.filter((l) => !l.words.length || !l.sentences.length).map((l) => l.id)).toEqual([]);
  });
  it("emojilar butun (yarmi kesilgani ekranda buzuq belgi bo'ladi)", () => {
    const bad = ALL_LESSONS.flatMap((l) => l.words).filter((w) => w.emoji && !(w.emoji as string & { isWellFormed(): boolean }).isWellFormed());
    expect(bad.map((w) => w.fr)).toEqual([]);
  });
});
