import numpy as np,sys
from rs import *
from PIL import Image
z=np.load(sys.argv[1]);V,F=z['V'],z['F'];q=np.load('v_cam.npy').copy();rot0=R.from_euler('xyz',q[:3]);S=700;out=[]
C=z['C'] if 'C' in z.files else None
for y,p in((0,0),(-60,0),(60,0),(130,0),(-120,5),(180,0),(0,60),(0,-50)):
    r=R.from_euler('x',p,degrees=True)*R.from_euler('y',y,degrees=True)*rot0;q2=q.copy();q2[:3]=r.as_euler('xyz');q2[6]*=.9;Z,I,B=rast(view(q2,V),F,S);X=r.apply(V);n=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12;s=np.where(I>=0,np.clip(n[I]@np.array([-.4,.6,.7]),0,1)*.45+.55,0)
    out.append(s[...,None]*(C[F[I]].mean(2) if C is not None else np.array([230,230,230])))
Image.fromarray(np.concatenate([np.concatenate(out[:4],1),np.concatenate(out[4:],1)]).clip(0,255).astype('uint8')).save('p.png')
