// node tools/arcade3d/render.cjs <three papkasi> <chiqish papkasi> [nomlar] — keyin: python3 tools/arcade3d/pack.py <chiqish papkasi>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const [three, out, only] = process.argv.slice(2);
(async () => {
  const srv = http.createServer((q, s) => { const u = q.url.split('?')[0];
    if (u === '/') return s.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/t/build/three.module.js","three/addons/":"/t/examples/jsm/"}}</script><script type="module" src="/scene.js"></script>');
    const f = u.startsWith('/t/') ? path.join(three, path.normalize(u.replace('/t/', '/'))) : path.join(__dirname, path.basename(u));
    fs.readFile(f, (e, d) => (e ? s.writeHead(404).end() : s.writeHead(200, { 'content-type': f.endsWith('.json') ? 'application/json' : 'text/javascript' }).end(d))); }).listen(0);
  const url = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('XATO', e.message)); await p.goto(url); await p.waitForFunction('window.ready', null, { timeout: 60000 });
  const names = await p.evaluate('[...names.scenes, ...names.sprites]');
  for (const n of names.filter((x) => !only || only.split(',').includes(x))) {
    const im = await p.evaluate((a) => window.shoot(a), n);
    im.forEach((d, i) => fs.writeFileSync(path.join(out, `${n}_${i}.png`), Buffer.from(d.split(',')[1], 'base64')));
  }
  await b.close(); srv.close();
})();
