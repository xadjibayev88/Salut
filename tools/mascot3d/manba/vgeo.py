import numpy as np,scipy.sparse as sp
from scipy.sparse.linalg import spsolve
from scipy.sparse.csgraph import connected_components
from rs import *
from PIL import Image,ImageDraw
from scipy import ndimage as N
from scipy.interpolate import RBFInterpolator as RBF
z=np.load('v_w.npz');V,F=z['V'],z['F'];q=np.load('v_cam.npy');S=1100;n=len(V);rot=R.from_euler('xyz',q[:3])
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
E=np.r_[F[:,:2],F[:,1:],F[:,[2,0]]];A=sp.csr_matrix((np.ones(len(E)),(E[:,0],E[:,1])),(n,n));A=((A+A.T)>0).astype(float)
# --- ko'tarilgan qo'l
s0=np.array([-.03,-.19,.50]);ax=np.array([-.42,.19,.34]);ax/=np.linalg.norm(ax);t=(V-s0)@ax;rad=np.linalg.norm((V-s0)-t[:,None]*ax,axis=1)
c=(t>0)&(rad<.25)&~((V[:,0]>-.27)&(V[:,1]>-.09)&(V[:,2]<.70));l=connected_components(A[c][:,c])[1];idx=np.nonzero(c)[0];j=idx[np.argmin(np.linalg.norm(V[idx]-[-.429,0,.842],axis=1))];arm=np.zeros(n,bool);arm[idx[l==l[np.searchsorted(idx,j)]]]=1
print('qo`l',arm.sum(),V[arm].min(0).round(2),V[arm].max(0).round(2))
p=view(q,V);P=p[:,:2]*S
src=np.array([[405,410],[447,402],[490,405],[517,440],[363,490],[460,500],[395,520],[490,545],[545,580],[610,610],[560,660],[505,600]],float);dst=np.array([[400,410],[454,389],[524,404],[558,445],[360,486],[472,500],[402,532],[503,555],[552,583],[610,610],[560,660],[505,600]],float)
f=RBF(src,dst-src,kernel='thin_plate_spline',smoothing=20.,degree=1);w=ss(.0,.22,t[arm])[:,None];du=f(P[arm])*w/S
V2=V.copy();V2[arm]+=rot.inv().apply(np.c_[du[:,0]/(q[6]*p[arm,2]),-du[:,1]/(q[6]*p[arm,2]),0*du[:,0]])
# --- yuzni silliqlash
Z,I,B=rast(view(q,V2),F,S);vis=np.zeros(n,bool);vis[F[I[I>=0]].ravel()]=1;P=view(q,V2)[:,:2]*S
im=Image.new('L',(S,S));d=ImageDraw.Draw(im);d.polygon([(560,215),(640,185),(740,185),(860,225),(915,300),(935,390),(915,470),(880,530),(800,560),(700,555),(610,515),(570,440),(555,330)],fill=255);im=np.asarray(im)
fm=im[P[:,1].astype(int).clip(0,S-1),P[:,0].astype(int).clip(0,S-1)]>0;Xh=V2-np.array([.25,.33,.0]);nv=np.zeros((n,3));fn=np.cross(V2[F[:,1]]-V2[F[:,0]],V2[F[:,2]]-V2[F[:,0]]);[np.add.at(nv,F[:,k],fn) for k in range(3)];nv/=np.linalg.norm(nv,axis=1)[:,None]+1e-12
face=fm&(V2[:,2]>.30)&~arm&(V2[:,1]>-.12)
def smooth(V,mask,wt,lam):
    ring=mask.copy()
    for _ in range(3):ring|=(A@ring.astype(float))>0
    ix=np.nonzero(ring)[0];AA=A[ix][:,ix];D=sp.diags(1/np.maximum(np.asarray(AA.sum(1)).ravel(),1));L=sp.identity(len(ix))-D@AA;W=np.where(mask[ix],wt[ix],1e4);M=(lam*(L.T@L)+sp.diags(W)).tocsc();X=np.stack([spsolve(M,W*V[ix,k]) for k in range(3)],1);V=V.copy();V[ix]=X;return V
nose=np.exp(-((P-[765,425])**2/np.array([34,34])**2).sum(1));wt=.0006+.5*nose**2
V3=smooth(V2,face,wt,30.);print('yuz',face.sum(),np.abs(V3-V2).max().round(3))
# --- dum: yung tikanlari o'rniga silliq hajm
tl=(V3[:,0]<-.30)&(V3[:,2]<.40)&(V3[:,1]<.02)&~arm&~((V3[:,1]<-.55)&(V3[:,2]>.12));V4=smooth(V3,tl,np.full(n,.008),60.);print('dum',tl.sum())
np.savez('v_g.npz',V=V4,F=F,arm=arm,tail=tl,face=face)
Z,I,B=rast(view(q,V4),F,S);X=rot.apply(V4);nn=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]);nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-12;sh=np.where(I>=0,np.clip(nn[I]@np.array([-.4,.6,.7]),0,1)*200+40,0)
r=np.asarray(Image.open('v_hi.png')).astype(float)[::2,::2];g=np.repeat(sh[...,None],3,2);Image.fromarray(np.concatenate([g[300:700,300:900],(.6*r[...,:3]*(r[...,3:]/255)+.4*g)[300:700,300:900]],1).astype('uint8')).save('p1.png')
