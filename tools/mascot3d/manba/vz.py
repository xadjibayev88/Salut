import sys
if len(sys.argv)>3:from sanim import *;Vivi=Safar
else:from vanim import *
import sys
c=Vivi(1500,10);c.zoom=.9
from PIL import Image
out=[]
for n in sys.argv[1].split(','):
    c.set(n,.27);c.sc.render.use_border=True;c.sc.render.use_crop_to_border=True;b=eval(sys.argv[2]) if len(sys.argv)>2 else (.30,.72,.36,.78);c.sc.render.border_min_x,c.sc.render.border_max_x,c.sc.render.border_min_y,c.sc.render.border_max_y=b;c.render('st/z_%s%s.png'%(sys.argv[3] if len(sys.argv)>3 else '',n));out.append(Image.open('st/z_%s%s.png'%(sys.argv[3] if len(sys.argv)>3 else '',n)))
W=Image.new('RGB',(sum(i.width for i in out[:2]),out[0].height*((len(out)+1)//2)),(62,34,200))
for i,o in enumerate(out):W.paste(o,(i%2*o.width,i//2*o.height),o)
W.save('pz%s.png'%(sys.argv[3] if len(sys.argv)>3 else ''))
