// Tayyor rasm uchun og'iz shakllari: npx vite (port 5199) ishlab turganda `node tools/mascot3d/lips.cjs`. Avval posters.cjs ishlatiladi.
// Rasm bilan bir xil kadr (TIME) har shaklda chiziladi, farq qilgan joy kesiladi va chetlari yumshatiladi.
const fs = require('fs'), path = require('path');
const { chromium } = (() => { try { return require('playwright'); } catch { return require('/opt/node22/lib/node_modules/playwright'); } })();
const WHO = { classic: 'explaining', strict: 'teaching', kind: 'heart', witty: 'excited', adult: 'sunglasses' };
const MOOD = ['happy', 'laughing', 'curious', 'confused', 'surprised', 'encouraging', 'proud', 'sad', 'skeptical', 'unimpressed', 'angry', 'nervous', 'sly', 'calm'];
const TIME = { confused: 0.3, angry: 0.17, nervous: 0.33, sly: 0.17 }; // posters.cjs dagi AT bilan bir xil
const SHAPES = ['yopiq', 'a1', 'a2', 'a3', 'o1', 'o2', 'e1'];
const LIPS = [['a', 0], ['a', 0.25], ['a', 0.6], ['a', 1], ['o', 0.45], ['o', 1], ['e', 0.8]];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const g = await b.newPage(); g.on('pageerror', (e) => console.log('XATO', e.message));
  await g.goto(`http://localhost:${process.env.PORT ?? 5199}/tools/mascot3d/posters.html`); await g.waitForFunction('window.ready', null, { timeout: 60000 });
  const clips = [...Object.values(WHO), ...MOOD];
  const r = await g.evaluate(async ({ clips, LIPS, TIME }) => {
    const S = 320, PAD = 7, SOFT = 6;
    const pix = async (url) => { const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, S, S); };
    const out = [];
    for (const clip of clips) {
      const u = TIME[clip] ?? 0.45;
      const f = []; for (const [shape, level] of LIPS) f.push(await pix(shotPng(clip, u, false, S, { lips: { shape, level } })));
      const own = await pix(shotPng(clip, u, false, S));
      let x0 = S, y0 = S, x1 = 0, y1 = 0;
      for (const p of [own, ...f.slice(1)]) for (let i = 0; i < p.data.length; i += 4) if (Math.abs(p.data[i] - f[0].data[i]) + Math.abs(p.data[i + 1] - f[0].data[i + 1]) + Math.abs(p.data[i + 2] - f[0].data[i + 2]) > 24) { const n = i / 4, x = n % S, y = (n / S) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      x0 -= PAD; y0 -= PAD; out.push({ clip, x: x0, y: y0, w: x1 + PAD + 1 - x0, h: y1 + PAD + 1 - y0, f });
    }
    const cw = Math.max(...out.map((o) => o.w)), ch = Math.max(...out.map((o) => o.h));
    const c = document.createElement('canvas'); c.width = cw * LIPS.length; c.height = ch * out.length; const x = c.getContext('2d');
    out.forEach((o, row) => o.f.forEach((p, i) => {
      const d = new ImageData(o.w, o.h);
      for (let yy = 0; yy < o.h; yy++) for (let xx = 0; xx < o.w; xx++) { const a = ((yy + o.y) * S + xx + o.x) * 4, t = (yy * o.w + xx) * 4; const e = Math.min(1, (Math.min(xx, yy, o.w - 1 - xx, o.h - 1 - yy) + 1) / SOFT); for (let k = 0; k < 3; k++) d.data[t + k] = p.data[a + k]; d.data[t + 3] = p.data[a + 3] * e; }
      x.putImageData(d, i * cw, row * ch);
    }));
    return { cell: [cw, ch], clips: Object.fromEntries(out.map((o, row) => [o.clip, { row, x: o.x, y: o.y, w: o.w, h: o.h }])), url: c.toDataURL('image/webp', 0.86) };
  }, { clips, LIPS, TIME });
  const dir = path.join(__dirname, '../../src/mascot3d'), img = Buffer.from(r.url.split(',')[1], 'base64');
  fs.writeFileSync(path.join(dir, 'lips.webp'), img);
  fs.writeFileSync(path.join(dir, 'lips.json'), JSON.stringify({ shapes: SHAPES, cell: r.cell, clips: r.clips }) + '\n');
  console.log(clips.length, 'klip', r.cell, (img.length / 1024).toFixed(1) + ' KB', JSON.stringify(r.clips));
  await b.close();
})();
