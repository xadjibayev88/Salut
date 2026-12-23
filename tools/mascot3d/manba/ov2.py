import numpy as np
from rs import *;from plane import *
from PIL import Image
q=np.load('s_fit.npy');d=build(dict(zip(P0,q[7:])));V,F=cat(d);pv=view(q[:7],V);S=1100;Z,I,B=rast(pv,F,S)
Vr=R.from_euler('xyz',q[:3]).apply(V);n=np.cross(Vr[F[:,1]]-Vr[F[:,0]],Vr[F[:,2]]-Vr[F[:,0]]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12
sh=np.where(I>=0,np.clip(n[I]@np.array([-.4,.6,.7]),0,1)*200+40,0);r=np.asarray(Image.open('s_cut.png'));ref=r[...,:3]*(r[...,3:]/255.);g=np.repeat(sh[...,None],3,2)
Image.fromarray(np.concatenate([g,.5*ref+.5*g],1).astype('uint8')[280:820]).save('s_ov.png')
