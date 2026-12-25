# Karta shriftlari: ochiq (OFL) o'zgaruvchan shriftlardan kerakli qalinlik va faqat ishlatiladigan belgilar olinadi.
# Ishlatish: python3 scripts/cards/fonts.py <shriftlar papkasi>   (google/fonts: ofl/…[wght].ttf fayllari)
import json, os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
SRC, ROOT = sys.argv[1], os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '../..'))
OUT = os.path.join(ROOT, 'server/card'); cfg = json.load(open(os.path.join(OUT, 'theme.json'), encoding='utf-8'))
LATIN = ''.join(map(chr, [*range(0x20, 0x7f), *range(0xa0, 0x180), 0x2bb, 0x2bc, 0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2026, 0x20ac]))
CYR = ''.join(map(chr, range(0x400, 0x460)))
used = ''.join(cfg.pop('chars', [])) if 'chars' in cfg else ''
wf = os.path.join(OUT, 'words.json')
if os.path.exists(wf): used += ''.join(x['w'] + x.get('s', '') for x in json.load(open(wf, encoding='utf-8')))
extra = os.path.join(OUT, 'chars.txt')
if os.path.exists(extra): used += open(extra, encoding='utf-8').read()
for name, (file, wght, sets) in cfg['fonts'].items():
    f = instancer.instantiateVariableFont(TTFont(f'{SRC}/{file}.ttf'), {'wght': wght})
    o = subset.Options(); o.layout_features = ['kern', 'liga', 'mark', 'mkmk', 'ccmp', 'locl']; o.name_IDs = [1, 2, 3, 4, 6]; o.notdef_outline = True; o.hinting = False
    sb = subset.Subsetter(o); sb.populate(text=(LATIN if 'L' in sets else ' .,!?') + (CYR if 'C' in sets else '') + (used if 'U' in sets else '')); sb.subset(f)
    for r in f['name'].names:
        r.string = {1: name, 2: 'Regular', 3: name, 4: name, 6: name}.get(r.nameID, name)
    f['OS/2'].usWeightClass = 400; f['OS/2'].fsSelection = 0x40; f['head'].macStyle = 0
    p = f'{OUT}/{name}.ttf'; f.save(p); print(name, file, wght, len(f.getBestCmap()), 'belgi', os.path.getsize(p) // 1024, 'KB')
