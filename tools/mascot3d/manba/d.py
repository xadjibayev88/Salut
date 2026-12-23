import numpy as np,vivi as K
from rs import *
V=np.load('v_l.npz')['V'];F=np.load('v_l.npz')['F'];W=np.load('v_rig.npz')['W'];s0=np.array([-.03,-.19,.50]);t=(V-s0)@K.AX;rad=np.linalg.norm(V-s0-t[:,None]*K.AX,axis=1);er=np.sqrt((((V-[.25,.37,.2])/[.55,.45,.49])**2).sum(1));a=W[:,6:9].sum(1)
A=np.load('v_arms.npz');q=np.load('v_cam.npy');Z,I,_=rast(view(q,V),F,1100);p=view(q,A['V'][:70*96]);u=(p[:,0]*1100).astype(int);v=(p[:,1]*1100).astype(int);d=Z[v,u]-p[:,2]
for lo in np.arange(-.02,.36,.04):
    m=(t>lo)&(t<lo+.04)&(a<.5)&(er>1)&(V[:,2]>.40)&(V[:,0]<.1)&(V[:,1]>-.35);print('t%.2f'%lo,m.sum(),(m&(rad<.25)).sum(),V[m&(rad<.25)].mean(0).round(2) if (m&(rad<.25)).any() else '',V[m&(rad<.25)].min(0).round(2) if (m&(rad<.25)).any() else '',V[m&(rad<.25)].max(0).round(2) if (m&(rad<.25)).any() else '',rad[m].min() if m.any() else '')
