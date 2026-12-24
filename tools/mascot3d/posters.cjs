// Emotsiya posterlari: npx vite (port 5199) ishlab turganda `node tools/mascot3d/posters.cjs [sheet.png]`. Faqat ayrim kliplar: ONLY=angry,calm.
const fs = require('fs'), path = require('path');
const { chromium } = (() => { try { return require('playwright'); } catch { return require('/opt/node22/lib/node_modules/playwright'); } })();
// Ko'z ochiq va ishora eng ifodali payt; ko'rsatilmaganlari 0.45.
const AT = { confused: 0.3, deepThinking: 0.3, book: 0.3, sleepy: 0.15, stretching: 0.6, idle: 0.02, smiling: 0.2, winking: 0.5, jumping: 0.45, greeting: 0.5, levelUp: 0.36, wakingUp: 0.8, turning: 0.02, angry: 0.17, nervous: 0.33, sly: 0.17 };
const BUST = ['idle', 'happy', 'thinking', 'speaking', 'listening', 'sad', 'excited', 'smiling', 'sleeping', 'winking', 'searching', 'loading', 'proud', 'encouraging', 'concerned'];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const g = await b.newPage(); g.on('pageerror', (e) => console.log('XATO', e.message));
  await g.goto(`http://localhost:${process.env.PORT ?? 5199}/tools/mascot3d/posters.html`); await g.waitForFunction('window.ready', null, { timeout: 60000 });
  const dir = path.join(__dirname, '../../src/mascot3d/posters'); fs.mkdirSync(path.join(dir, 'bust'), { recursive: true });
  const only = process.env.ONLY?.split(','), names = (await g.evaluate('emotions')).filter((n) => !only || only.includes(n)), busts = BUST.filter((n) => !only || only.includes(n)); let size = 0;
  const put = async (f, ...a) => { const d = Buffer.from((await g.evaluate((x) => shot(...x), a)).split(',')[1], 'base64'); size += d.length; fs.writeFileSync(path.join(dir, f), d); };
  for (const n of names) await put(`${n}.webp`, n, AT[n] ?? 0.45, false, 320);
  for (const n of busts) await put(`bust/${n}.webp`, n, AT[n] ?? 0.45, n !== 'sleeping', 176);
  console.log(names.length, 'poster', (size / 1024 | 0) + ' KB', 'kadr narxi', (await g.evaluate(() => bench(20))).toFixed(1), 'ms (dasturiy GPU)');
  if (process.argv[2]) { const all = [...names.map((n) => `${n}.webp`), ...busts.map((n) => `bust/${n}.webp`)]; await g.setViewportSize({ width: 1500, height: 800 });
    await g.setContent(`<body style="margin:0;background:#5b3df0;display:grid;grid-template-columns:repeat(12,1fr);font:11px sans-serif;color:#fff">` + all.map((f) => `<div><img style="width:100%" src="data:image/webp;base64,${fs.readFileSync(path.join(dir, f), 'base64')}">${f.slice(0, -5)}</div>`).join('')); await g.screenshot({ path: process.argv[2], fullPage: true }); }
  await b.close();
})();
