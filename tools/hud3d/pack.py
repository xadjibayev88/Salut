"""python3 tools/hud3d/pack.py <kadrlar papkasi> — public/hud/ ga: <nom>.webp (gorizontal lenta) va <nom>-1.webp (bitta kadr)."""
import glob, os, sys
from PIL import Image
CELL, STILL = 108, 216
out = os.path.join(os.path.dirname(__file__), '../../public/hud'); os.makedirs(out, exist_ok=True)
for n in ['coin', 'flame', 'fish', 'bolt', 'flame-off', 'fish-off', 'umbrella', 'trophy', 'target', 'headphones', 'book', 'film', 'star', 'shield', 'check', 'medal', 'chat', 'compass', 'calendar', 'gift', 'gift-opened']:
    fs = sorted(glob.glob(f'{sys.argv[1]}/{n}_*.png'))
    if not fs: continue
    ims = [Image.open(f).convert('RGBA') for f in fs]
    ims[0].resize((STILL, STILL), Image.LANCZOS).save(f'{out}/{n}-1.webp', quality=88, method=6)
    if len(ims) == 1: continue
    W = Image.new('RGBA', (CELL * len(ims), CELL))
    for i, im in enumerate(ims): W.paste(im.resize((CELL, CELL), Image.LANCZOS), (i * CELL, 0))
    W.save(f'{out}/{n}.webp', quality=82, method=6)
# Quti ochilishi: 5×4 katakli bitta rasm (400 px), GiftBox.tsx canvas'da bir marta o'ynatadi.
fs = sorted(glob.glob(f'{sys.argv[1]}/gift-open_*.png'))
if fs:
    W = Image.new('RGBA', (2000, 1600))
    for i, f in enumerate(fs): W.paste(Image.open(f).convert('RGBA'), (i % 5 * 400, i // 5 * 400))
    W.save(f'{out}/gift-open.webp', quality=80, method=6)
for f in sorted(os.listdir(out)): print(f, os.path.getsize(f'{out}/{f}') // 1024, 'KB')
