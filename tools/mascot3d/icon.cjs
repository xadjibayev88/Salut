// Ilova belgisi 3D maskotdan: vite (port 5199) ishlab turganda `node tools/mascot3d/icon.cjs`.
const fs = require('fs'), path = require('path');
const { chromium } = (() => { try { return require('playwright'); } catch { return require('/opt/node22/lib/node_modules/playwright'); } })();
const pub = path.join(__dirname, '../../public');
const BG = { hi: '#8a6bff', a: '#5a34f0', b: '#1f5eff' };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const g = await b.newPage();
  await g.goto('http://localhost:5199/tools/mascot3d/posters.html'); await g.waitForFunction('window.ready', null, { timeout: 60000 });
  const face = await g.evaluate(() => shot('smiling', 0.2, true, 512));
  const page = (r) => `<body style="margin:0;background:none"><div style="width:512px;height:512px;border-radius:${r}px;overflow:hidden;background:radial-gradient(70% 60% at 50% 34%,${BG.hi},transparent),linear-gradient(150deg,${BG.a},${BG.b})"><img src="${face}" style="width:530px;margin:-4px 0 0 -9px;display:block"></div>`;
  await g.setViewportSize({ width: 512, height: 512 }); await g.setContent(page(0)); await g.waitForTimeout(200);
  const full = await g.screenshot(); fs.writeFileSync(path.join(pub, 'icon-512.png'), full);
  const small = await g.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); const o = [];
    for (const [n, t] of [[192, 'image/png'], [256, 'image/webp']]) { const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(i, 0, 0, n, n); o.push(c.toDataURL(t, 0.86)); } return o; }, 'data:image/png;base64,' + full.toString('base64'));
  fs.writeFileSync(path.join(pub, 'icon-192.png'), Buffer.from(small[0].split(',')[1], 'base64'));
  fs.writeFileSync(path.join(pub, 'icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><clipPath id="r"><rect width="512" height="512" rx="116"/></clipPath><image width="512" height="512" clip-path="url(#r)" href="${small[1]}"/></svg>\n`);
  await b.close();
})();
