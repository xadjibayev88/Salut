import numpy as np
from rs import *
from PIL import Image
from scipy import ndimage as N
from scipy.interpolate import RBFInterpolator as RBF
from scipy.spatial import cKDTree
m=np.load('v_m.npz');V=m['V'].astype(float);F=m['F'];q=np.load('v_cam.npy');S=1100
hi=np.asarray(Image.open('v_hi.png')).astype(float);al=hi[::2,::2,3]>127;rot=R.from_euler('xyz',q[:3])
def shade(V):
    Z,I,B=rast(view(q,V),F,S);X=rot.apply(V);n=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12;return I>=0,np.where(I>=0,np.clip(n[I]@np.array([-.4,.6,.7]),0,1)*200+40,0)
for it in range(3):
    p=view(q,V);M=rast(p,F,S)[1]>=0;M=N.binary_opening(M,iterations=2);A=N.binary_opening(al,iterations=3)
    ed=M&~N.binary_erosion(M);er=A&~N.binary_erosion(A);ry,rx=np.nonzero(er);ga=N.gaussian_filter(A*1.,3);gm=N.gaussian_filter(M*1.,3)
    nr=np.stack([N.sobel(ga,1)[er],N.sobel(ga,0)[er]],1);nr/=np.linalg.norm(nr,axis=1)[:,None]+1e-9;ey,ex=np.nonzero(ed);nm=np.stack([N.sobel(gm,1)[ed],N.sobel(gm,0)[ed]],1);nm/=np.linalg.norm(nm,axis=1)[:,None]+1e-9
    dd,ii=cKDTree(np.c_[rx,ry]).query(np.c_[ex,ey],k=16);ok=(nr[ii]*nm[:,None]).sum(2)>.75;dd=np.where(ok&(dd<30),dd,1e9);b=dd.argmin(1);g=dd.min(1)<1e8
    print(it,'IoU',round((M&al).sum()/(M|al).sum(),4),'kontur',dd.min(1)[g].mean().round(2))
    src=np.c_[ex,ey][g].astype(float);dst=np.c_[rx,ry][ii[np.arange(len(b)),b]][g].astype(float);tail=(src[:,0]<470)&(src[:,1]>560)&(src[:,1]<990);k=np.r_[np.nonzero(~tail)[0][::7],np.nonzero(tail)[0][::25]];src,dst=src[k],dst[k];u,ui=np.unique(src,axis=0,return_index=True);src,dst=src[ui],dst[ui]
    if it==0 and __import__('os').path.exists('v_lm.npy'):
        l=np.load('v_lm.npy');LM=l
    if __import__('os').path.exists('v_lm.npy') and it==0:src=np.r_[src,LM[:,:2]];dst=np.r_[dst,LM[:,2:]]
    elif __import__('os').path.exists('v_lm.npy'):src=np.r_[src,LM[:,2:]];dst=np.r_[dst,LM[:,2:]]
    f=RBF(src,dst-src,kernel='thin_plate_spline',smoothing=len(src)*2.,degree=1,neighbors=60)
    G=np.mgrid[0:S+1:20,0:S+1:20];D=f(np.c_[G[1].ravel(),G[0].ravel()].astype(float)).clip(-30,30).reshape(*G.shape[1:],2)
    du=np.stack([N.map_coordinates(D[...,c],[p[:,1]*S/20,p[:,0]*S/20],order=1,mode='nearest') for c in(0,1)],1)/S;V=V+rot.inv().apply(np.c_[du[:,0]/(q[6]*p[:,2]),-du[:,1]/(q[6]*p[:,2]),0*du[:,0]])
M,sh=shade(V);print('yakun',round((M&al).sum()/(M|al).sum(),4));np.savez('v_w.npz',V=V,F=F)
r=hi[::2,::2];g=np.repeat(sh[...,None],3,2);Image.fromarray(np.concatenate([g,.6*r[...,:3]*(r[...,3:]/255)+.4*g],1).astype('uint8')[40:1060]).save('p.png')
