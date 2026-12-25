// Kun so'zi ro'yxati: kursdagi so'z + shu so'z qatnashgan qisqa gap (matnlar kursdan, yangi narsa to'qilmaydi).
// Ishlatish: node scripts/cards/words.cjs
const { execSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const ROOT = path.join(__dirname, '../..'), LANG = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/card/theme.json'), 'utf8')).lang;
const tmp = path.join(os.tmpdir(), `cards-${process.pid}.cjs`);
execSync(`npx esbuild src/data/course.ts --bundle --format=cjs --outfile=${tmp} --log-level=error`, { cwd: ROOT });
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { COURSE } = require(tmp);
const ko = LANG === 'ko', article = /^(l'|l’|le |la |les |un |une |des |du |de la |d'|d’)/i;
const core = (w) => (ko ? w : w.replace(article, '').trim());
const units = COURSE.flatMap((u) => u.lessons), sentences = units.flatMap((l) => l.sentences ?? []);
// Koreyscha so'zdan keyin qo'shimcha yoki bo'sh joy keladi — boshqa so'zning bir qismi bo'lib qolmasin (회사 ≠ 회사원).
const after = '(?=[\\s.,?!~]|$|은|는|이(?!야기)|가|을|를|에|도|의|로|으로|와|과|랑|하고|만|부터|까지|예요|입|보다|처럼|하|했|해|합|할)';
const seen = new Set(), out = [];
for (const w of units.flatMap((l) => l.words)) {
  const c = core(w.fr);
  if (seen.has(c) || w.uz.length > 34) continue;
  if (ko ? !/^[가-힣]{2,5}$/.test(w.fr) : !/^[\p{L}'’ -]{3,18}$/u.test(w.fr) || c.length < 3 || c.includes(' ')) continue;
  const q = c.replace(/[\\^$*+?.()|[\]{}]/g, '\\$&');
  const re = ko ? new RegExp(`(^|\\s)${q}${after}`, 'u') : new RegExp(`(^|[^\\p{L}])${q}(?=[^\\p{L}]|$)`, 'iu');
  const s = sentences.filter((x) => x.fr.length <= (ko ? 22 : 40) && x.fr.length >= (ko ? 6 : 10) && x.uz.length <= 48 && re.test(x.fr)).sort((a, b) => a.fr.length - b.fr.length)[0];
  if (!s) continue;
  seen.add(c);
  out.push({ w: w.fr, ...(w.ro ? { r: w.ro } : {}), m: w.uz, s: s.fr, t: s.uz });
}
// Ketma-ket kunlarda bir mavzudagi so'zlar chiqmasin: barqaror aralashtirish.
let h = 7; const rnd = () => ((h = (h * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
fs.writeFileSync(path.join(ROOT, 'server/card/words.json'), `[\n${out.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`);
fs.rmSync(tmp); console.log(out.length, "ta so'z");
