import numpy as np
from PIL import Image
from scipy import ndimage as N
for n in('vm','sm'):
    a=np.asarray(Image.open(n+'_pre.png').convert('RGB')).astype(float);m=a.max(2)
    s=N.binary_fill_holes(m>10);l,k=N.label(s);s=l==1+np.argmax(N.sum(s,l,range(1,k+1)))
    # tashqi chegarada yumshoq alfa (premultiplied qora fon)
    d=N.distance_transform_edt(s);al=np.where(d>5,1,np.clip(m/150,0,1))*s
    c=a/np.maximum(al,.05)[...,None];im=np.dstack([np.clip(c,0,255),al*255]).astype('uint8')
    im=Image.fromarray(im);W=Image.new('RGBA',(1100,1100));W.paste(im,((1100-im.width)//2,(1100-im.height)//2));W.save(n[0]+'_cut.png')
