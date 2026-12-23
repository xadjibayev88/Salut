import numpy as np,sys
from rs import *
n=sys.argv[1];d=np.load(n+'_m.npz');V,F=d['V'],d['F'];q=np.load(n+'_cam.npy');Z,I,B=rast(view(q,V),F,1100)
for a in sys.argv[2:]:
    x,y=map(int,a.split(','));t=I[y,x];print(a,(V[F[t]]*B[y,x][:,None]).sum(0).round(3) if t>=0 else None)
