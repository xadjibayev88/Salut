import numpy as np
from PIL import Image
from scipy import ndimage as N
from scipy.optimize import minimize
S=2200
for n,(bx,by),sc,box in(('v',(40,5),2.479,(55,12)),('s',(478,140),1.984,(484,148))):
    c=np.asarray(Image.open(n+'_cut.png')).astype(float);X4=np.asarray(Image.open(n+'_x4.png')).astype(float);low=N.gaussian_filter(X4,(1.5,1.5,0))
    m=N.binary_erosion(c[...,3]>250,iterations=6);yy,xx=np.nonzero(m);k=np.random.default_rng(0).choice(len(yy),30000);yy,xx=yy[k],xx[k];t=c[yy,xx,:3]
    # cut px -> ref px: r=(p-o)/s ; x4 px=(r-b)*4
    def f(q,full=False):
        s,ox,oy=q;rx=(xx+.5-ox)/s;ry=(yy+.5-oy)/s;u=(rx-bx)*4-.5;v=(ry-by)*4-.5
        return np.abs(np.stack([N.map_coordinates(low[...,i],[v,u],order=1,mode='nearest') for i in range(3)],1)-t).mean()
    al=c[...,3]>127;ys,xs=np.nonzero(al)
    # boshlang'ich: qirqim chap-yuqori burchagi noma'lum -> to'r qidiruvi
    best=min(((f((sc,ox,oy)),ox,oy) for ox in range(-int(box[0]*sc)-100,-int(box[0]*sc)+260,24) for oy in range(-int(box[1]*sc)-100,-int(box[1]*sc)+420,24)))
    r=minimize(f,(sc,best[1],best[2]),method='Nelder-Mead',options=dict(initial_simplex=[(sc,best[1],best[2]),(sc*1.01,best[1],best[2]),(sc,best[1]+15,best[2]),(sc,best[1],best[2]+15)],maxiter=300));print(n,best,r.x,r.fun)
    s,ox,oy=r.x;Y,Xx=np.mgrid[0:S,0:S];px=(Xx+.5)/2;py=(Y+.5)/2;u=((px-ox)/s-bx)*4-.5;v=((py-oy)/s-by)*4-.5
    im=np.stack([N.map_coordinates(X4[...,i],[v,u],order=1,mode='nearest') for i in range(3)],-1)
    a=np.asarray(Image.fromarray(c[...,3].astype('uint8')).resize((S,S),Image.BICUBIC)).astype(float)
    Image.fromarray(np.dstack([im,a]).clip(0,255).astype('uint8')).save(n+'_hi.png');np.save(n+'_map.npy',r.x)
