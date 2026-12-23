"""python3 tools/hud3d/pack.py <kadrlar papkasi> — public/hud/ ga: <nom>.webp (gorizontal lenta) va <nom>-1.webp (bitta kadr)."""
import glob, os, sys
from PIL import Image
CELL, STILL = 108, 216
out = os.path.join(os.path.dirname(__file__), '../../public/hud'); os.makedirs(out, exist_ok=True)
for n in ['coin', 'flame', 'fish', 'bolt', 'flame-off', 'fish-off']:
    fs = sorted(glob.glob(f'{sys.argv[1]}/{n}_*.png'))
    ims = [Image.open(f).convert('RGBA') for f in fs]
    ims[0].resize((STILL, STILL), Image.LANCZOS).save(f'{out}/{n}-1.webp', quality=88, method=6)
    if len(ims) == 1: continue
    W = Image.new('RGBA', (CELL * len(ims), CELL))
    for i, im in enumerate(ims): W.paste(im.resize((CELL, CELL), Image.LANCZOS), (i * CELL, 0))
    W.save(f'{out}/{n}.webp', quality=82, method=6)
for f in sorted(os.listdir(out)): print(f, os.path.getsize(f'{out}/{f}') // 1024, 'KB')
