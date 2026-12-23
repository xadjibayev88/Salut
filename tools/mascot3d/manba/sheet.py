import sys
from PIL import Image
import importlib
c=sys.argv[1];K=importlib.import_module('vivi' if c=='v' else 'safar');W=Image.new('RGB',(2080,1560),(62,34,200))
for i,n in enumerate(K.NAMES):a=Image.open(f'st/{c}_{n}.png');W.paste(a,(i%4*520,i//4*520),a)
W.save('p.png')
