"""python3 tools/arcade3d/pack.py <kadrlar papkasi> — public/arcade/<nom>.webp: orqa qatlam + maskot + old qatlam."""
import glob, json, os, sys
from PIL import Image, ImageDraw, ImageFilter
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, '../..'); out = os.path.join(root, 'public/arcade'); os.makedirs(out, exist_ok=True)
P = json.load(open(f'{here}/palette.json')); B = P['buddy']
# sahna: maskot markazi x, oyoq y, balandligi (1200×900 kadrda)
SPOT = {'lanes': (600, 800, 500), 'rain': (600, 840, 560), 'wheel': (250, 850, 520), 'cloud': (560, 880, 440), 'spar': (640, 800, 520), **{k: tuple(v) for k, v in P.get('spot', {}).items()}}
def buddy(n):
    im = Image.open(os.path.join(root, B['dir'], B[n] + '.webp')).convert('RGBA'); return im.crop(im.getbbox())
for f in sorted(glob.glob(f'{sys.argv[1]}/*_0.png')):
    n = os.path.basename(f)[:-6]; a = Image.open(f).convert('RGBA')
    if os.path.exists(f'{sys.argv[1]}/{n}_1.png'):
        if n in SPOT:
            x, y, h = SPOT[n]; m = buddy(n); w = round(m.width * h / m.height); m = m.resize((w, h), Image.LANCZOS)
            sh = Image.new('RGBA', a.size); ImageDraw.Draw(sh).ellipse((x - w * .36, y - 26, x + w * .36, y + 22), fill=(11, 13, 36, 120)); a.alpha_composite(sh.filter(ImageFilter.GaussianBlur(12)))
            a.alpha_composite(m, (x - w // 2, y - h))
        a.alpha_composite(Image.open(f'{sys.argv[1]}/{n}_1.png').convert('RGBA')); box = a.getbbox(); a = a.crop(box); a.thumbnail((840, 640), Image.LANCZOS)
    elif n == 'sleep-cloud': a = a.crop(a.getbbox()); a.thumbnail((640, 460), Image.LANCZOS)
    else: a = a.resize((280, 280), Image.LANCZOS)
    a.save(f'{out}/{n}.webp', quality=86, method=6)
# Chat rasmchasi: maskotning yuzi doira ichida
s = B.get('avatar', {'clip': 'idle', 'box': [0.225, 0.13, 0.55]}); im = Image.open(os.path.join(root, B['dir'], s['clip'] + '.webp')).convert('RGBA'); x, y, w = s['box']; W = im.width
im = im.crop((round(x * W), round(y * im.height), round((x + w) * W), round(y * im.height + w * W))).resize((112, 112), Image.LANCZOS)
bg = Image.new('RGBA', (112, 112), P['b']); bg.alpha_composite(im); k = Image.new('L', (448, 448)); ImageDraw.Draw(k).ellipse((0, 0, 447, 447), fill=255); bg.putalpha(k.resize((112, 112), Image.LANCZOS)); bg.save(f'{out}/avatar.webp', quality=88)
print({f: os.path.getsize(f'{out}/{f}') // 1024 for f in sorted(os.listdir(out))})
