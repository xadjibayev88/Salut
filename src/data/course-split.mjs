// Kurs davomini ikkiga bo'ladi: skelet (sarlavhalar, ranglar — bosh sahifadagi yo'l uchun) va to'liq matn.
// Vite plagini (vite.config.ts) build paytida ishlatadi: birinchi ochilishda ~90 KB kam yuklanadi.
/** @param {string} src course-ext.ts matni */
export function parseExt(src) {
  const i = src.indexOf('= [');
  return JSON.parse(src.slice(i + 2).trim().replace(/;$/, ''));
}
/** @param {any[]} units */
export const outline = (units) =>
  units.map((u) => ({ ...u, guide: [], lessons: u.lessons.map((l) => ({ ...l, words: [], sentences: [] })) }));
/** Skeletni to'liq matn bilan joyida to'ldiradi (obyektlar almashmaydi: ALL_LESSONS ham shu obyektlarni ko'radi).
 * @param {any[]} course @param {any[]} full */
export function fillUnits(course, full) {
  const byId = new Map(course.map((u) => [u.id, u]));
  for (const f of full) {
    const u = byId.get(f.id);
    if (!u) continue;
    u.guide = f.guide;
    f.lessons.forEach((l, i) => { if (u.lessons[i]?.id === l.id) Object.assign(u.lessons[i], { words: l.words, sentences: l.sentences }); });
  }
}
