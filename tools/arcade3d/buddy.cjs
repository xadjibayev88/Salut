// Kartalardagi maskot: npx vite --port 5199 ishlab turganda `node tools/arcade3d/buddy.cjs` → tools/arcade3d/buddy/*.webp (keyin pack.py).
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const AT = { jumping: 0.45, idle: 0.02 };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const g = await b.newPage(); g.on('pageerror', (e) => console.log('XATO', e.message));
  await g.goto('http://localhost:5199/tools/mascot3d/posters.html'); await g.waitForFunction('window.ready', null, { timeout: 60000 });
  for (const n of ['jumping', 'excited', 'happy', 'surprised', 'confident', 'idle']) fs.writeFileSync(path.join(__dirname, 'buddy', `${n}.webp`), Buffer.from((await g.evaluate(([c, u]) => window.shot(c, u, false, 900), [n, AT[n] ?? 0.45])).split(',')[1], 'base64'));
  await b.close();
})();
