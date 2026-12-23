// node tools/hud3d/render.cjs <three papkasi> <chiqish papkasi> [bitta nom] — kadrlarni PNG qilib yozadi, keyin pack.py yig'adi.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const [three, out, only] = process.argv.slice(2);
const N = { coin: 28, flame: 28, fish: 28, bolt: 28, 'flame-off': 1, 'fish-off': 1, umbrella: 1, trophy: 1, target: 1, headphones: 1, book: 1, film: 1, star: 1, shield: 1, check: 1, medal: 1, chat: 1, compass: 1, calendar: 1, gift: 1, 'gift-opened': 1, 'gift-open': 20 };
(async () => {
  const srv = http.createServer((q, s) => { const u = q.url.split('?')[0];
    if (u === '/') return s.writeHead(200, { 'content-type': 'text/html' }).end('<script type="importmap">{"imports":{"three":"/t/build/three.module.js","three/addons/":"/t/examples/jsm/"}}</script><script type="module" src="/scene.js"></script>');
    const f = u === '/scene.js' ? path.join(__dirname, 'scene.js') : path.join(three, path.normalize(u.replace('/t/', '/')));
    fs.readFile(f, (e, d) => (e ? s.writeHead(404).end() : s.writeHead(200, { 'content-type': 'text/javascript' }).end(d))); }).listen(4877);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(Object.keys(N).filter((n) => !only || only.split(',').includes(n)).map(async (n) => {
    const p = await b.newPage(); p.on('pageerror', (e) => console.log(n, e.message)); await p.goto('http://localhost:4877/'); await p.waitForFunction('window.ready');
    const im = await p.evaluate(([a, c]) => window.shoot(a, c), [n, N[n]]);
    im.forEach((d, i) => fs.writeFileSync(path.join(out, `${n}_${String(i).padStart(2, '0')}.png`), Buffer.from(d.split(',')[1], 'base64')));
  }));
  await b.close(); srv.close();
})();
