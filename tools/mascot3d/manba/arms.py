"""Silliq bilaklar: shakl asl torдан (radius profili), rang asl rasmdan; bilakuzuk alohida halqa."""
import numpy as np,vivi as K
from rs import *
from PIL import Image
from scipy import ndimage as N
from scipy.spatial import cKDTree
from kit import ss
L=np.load('v_l.npz');V0,F0=L['V'],L['F'];W0=K.weights(V0,F0);q=np.load('v_cam.npy');S=2200;hi=np.asarray(Image.open('v_hi.png')).astype(float);Z,I,_=rast(view(q,V0),F0,S);Z=np.where(I>=0,Z,99.);rot=R.from_euler('xyz',q[:3])
def frame(ax):u=np.cross(ax,[0,1,0]);u/=np.linalg.norm(u);return u,np.cross(ax,u)
RM=(.182,.150,.135)
PXS=[(1235,1238),(1185,1212),(1108,1172),(1022,1112),(1000,1078),(975,1040),(960,1020)];RPS=[116,120,126,136,130,96,4]
def tube(s0,ax,names,t0,t1,nr,na,infl=0.,prof=None):
    s0=np.array(s0,float);u,v=frame(ax);T=np.linspace(t0,t1,nr);A=np.linspace(0,2*np.pi,na,endpoint=False)
    if prof is None:
        m=W0[:,[K.RIG.i[k] for k in names]].sum(1)>.5;d=V0[m]-s0;t=d@ax;p=d-t[:,None]*ax;x,y=p@u,p@v;TT=np.linspace(.08,t1,24);C=np.array([[np.median(x[np.abs(t-a)<.03]),np.median(y[np.abs(t-a)<.03])] for a in TT]);C=N.gaussian_filter1d(C,2,axis=0)
        cx,cy=np.interp(t,TT,C[:,0]),np.interp(t,TT,C[:,1]);r=np.hypot(x-cx,y-cy);an=np.arctan2(y-cy,x-cx);G=np.zeros((24,36))
        for i,a in enumerate(TT):
            for j in range(36):
                g=j*np.pi/18;da=np.abs((an-g+np.pi)%(2*np.pi)-np.pi);w=np.exp(-((t-a)/.02)**2-(da/.3)**2);G[i,j]=(w*r).sum()/(w.sum()+1e-9)
        G=np.minimum(G,np.interp(TT,[.08,.2,.36],[RM[0],RM[1],RM[2]])[:,None]);G=N.gaussian_filter(G,(2.,2.5),mode=('nearest','wrap'));prof=(TT,C,G)
    TT,C,G=prof;V=[]
    for a in T:
        i=np.interp(a,TT,np.arange(24));cx=np.interp(a,TT,C[:,0]);cy=np.interp(a,TT,C[:,1]);r=N.map_coordinates(G,[np.full(na,i),A/(2*np.pi)*36],order=1,mode='grid-wrap')+infl;V.append(s0+a*ax+np.outer(cx+r*np.cos(A),u)+np.outer(cy+r*np.sin(A),v))
    V=np.concatenate(V);F=[]
    for i in range(nr-1):
        for j in range(na):a,b,c,d=i*na+j,i*na+(j+1)%na,(i+1)*na+j,(i+1)*na+(j+1)%na;F+=[(a,b,c),(b,d,c)]
    F=np.array(F);fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);ctr=s0+np.outer((V-s0)@ax,ax)
    if (fn*(V-ctr)[F[:,0]]).sum()<0:F=F[:,::-1];fn=-fn
    n=np.zeros_like(V);[np.add.at(n,F[:,k],fn) for k in range(3)];n/=np.linalg.norm(n,axis=1)[:,None];return V,F,n,(V-s0)@ax,prof
_dk=N.binary_dilation((hi[...,0]<140)&(hi[...,2]>hi[...,0]+60),iterations=14);HB=[(lambda w:N.gaussian_filter(hi[...,k]*w,5)/(N.gaussian_filter(w,5)+1e-4))((~_dk)*(hi[...,3]>200)*1.) for k in range(3)]
def color(V,n,base,tol,gear):
    p=view(q,V);X=rot.apply(V);vd=np.array([0,0,1/q[3]])-X;vd/=np.linalg.norm(vd,axis=1)[:,None];fc=(rot.apply(n)*vd).sum(1);u,v=p[:,0]*S-.5,p[:,1]*S-.5;C=np.stack([N.map_coordinates(HB[k],[v,u],order=1) for k in range(3)],1);z=N.map_coordinates(N.minimum_filter(Z,7),[v,u],order=0,mode='nearest');a=N.map_coordinates(N.gaussian_filter((N.binary_erosion(hi[...,3]>200,iterations=10)&~_dk)*1.,4),[v,u],order=1)
    dk=(C[:,0]<128);w=ss(.1,.4,fc)*(np.abs(z-p[:,2])<tol)*a;g=w>.7;print('korinadi',g.mean().round(2))
    if g.sum()>30:
        global LASTG;LASTG=g
        d,j=cKDTree(np.c_[V[g],n[g]*.08]).query(np.c_[V,n*.08],k=30);wt=1/(d**2+1e-3);f=(C[g][j]*wt[...,None]).sum(1)/wt.sum(1)[:,None];k=ss(.05,.2,d[:,0])[:,None];base=f*(1-k*.7)+base*k*.7
    return C*w[:,None]+base*(1-w[:,None])
fur=lambda n:np.array([196,182,242.])+(np.array([242,230,251.])-[196,182,242])*ss(-.8,.6,n[:,1])[:,None]
def chain(names,t,cuts,w0):
    W=np.zeros((len(t),len(K.J)));i=K.RIG.i;W[:,i['chest']]=1-w0;W[:,i[names[0]]]=w0
    for nm,(a,b) in zip(names[1:],cuts):k=ss(a,b,t);W*=(1-k)[:,None];W[:,i[nm]]+=k
    return W
A=('aU','aF','aP');B=('bU','bF','bP');P=[]

# --- ko'tarilgan qo'l: o'q va radius etalon piksellaridan
def cam3(px,py,z):k=1-q[3]*z;return np.array([(px/S-.5-q[4])*k/q[6],-(py/S-.5-q[5])*k/q[6],z])
zc=lambda t,o=0:rot.apply(np.array([-.03,-.19,.50])+t*K.AX)[2]+o
KT=np.array([-.05,.05,.17,.30,.35,.40,.43]);PX=np.array(PXS,float);RP=np.array(RPS,float)
CC=np.array([cam3(x,y,zc(t,o)) for (x,y),t,o in zip(PX,KT,(-.17,-.11,-.02,0,0,0,0))]);RR=np.array([r/S*(1-q[3]*c[2])/q[6] for r,c in zip(RP,CC)])
NB=np.array([-.475*.8,.88*.8,.6]);NB/=np.linalg.norm(NB)
def ring(T,na,infl=lambda t:0.):
    c=np.stack([I_(KT,CC[:,k])(T) for k in range(3)],1);tg=np.stack([I_(KT,CC[:,k])(T+.01)-I_(KT,CC[:,k])(T-.01) for k in range(3)],1);tg/=np.linalg.norm(tg,axis=1)[:,None];w=ss(.10,.26,T)[:,None];nn=tg*(1-w)+NB*w;nn/=np.linalg.norm(nn,axis=1)[:,None];r=I_(KT,RR)(T);A_=np.linspace(0,2*np.pi,na,endpoint=False);V=[];Nr=[]
    for ci,ni,ri,t in zip(c,nn,r,T):
        u=np.cross(ni,[0,0,1.]);u/=np.linalg.norm(u);v=np.cross(ni,u);d=np.outer(np.cos(A_),u)+np.outer(np.sin(A_),v);V.append(ci+d*(ri+infl(t)));Nr.append(d)
    V=rot.inv().apply(np.concatenate(V));Nr=rot.inv().apply(np.concatenate(Nr));F=[]
    for i in range(len(T)-1):
        for j in range(na):a,b,c_,d=i*na+j,i*na+(j+1)%na,(i+1)*na+j,(i+1)*na+(j+1)%na;F+=[(a,b,c_),(b,d,c_)]
    F=np.array(F);fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
    if (fn*Nr[F[:,0]]).sum()<0:F=F[:,::-1];fn=-fn
    n=np.zeros_like(V);[np.add.at(n,F[:,k],fn) for k in range(3)];return V,F,n/np.linalg.norm(n,axis=1)[:,None],np.repeat(T,na)
from scipy.interpolate import PchipInterpolator as _P
I_=lambda x,y:_P(x,y,extrapolate=True)
V,F,n,t=ring(np.linspace(-.05,.43,80),96);P.append((V,F,color(V,n,fur(n),.12,False),chain(A,t,[(.08,.25),(.27,.34)],ss(-.03,.08,t))))
B0,B1=.252,.338;V,F,n,t=ring(np.linspace(B0,B1,21),96,lambda t:.016*np.clip(1-abs((t-(B0+B1)/2)/((B1-B0)/2))**6,0,1)**.5-.004);h=(t-(B0+B1)/2)/((B1-B0)/2)
sx=(n@rot.inv().apply([1.,0,0]));bc=(np.array([58,50,186.])*(1-ss(-.2,.9,-sx))[:,None]+np.array([58,92,214.])*ss(-.2,.9,-sx)[:,None]);bc=bc*(1+.22*ss(-.3,.9,n[:,1]))[:,None];e=ss(.72,.98,np.abs(h))[:,None];bc=bc*(1-e)+np.array([24,18,120.])*e
W=np.zeros((len(V),len(K.J)));k=float(ss(.27,.34,.30));W[:,K.RIG.i['aF']]=1-k;W[:,K.RIG.i['aP']]=k;P.append((V,F,bc,W))
s0=np.array([.50,-.15,.07]);V,F,n,t,_=tube(s0,K.BXD,B,-.05,.27,50,80);P.append((V,F,color(V,n,fur(n),.05,False),chain(B,t,[(.06,.20),(.24,.32)],ss(-.03,.08,t))))
o=0;Fs=[]
for p in P:Fs.append(p[1]+o);o+=len(p[0])
np.savez('v_arms.npz',V=np.concatenate([p[0] for p in P]),F=np.concatenate(Fs),C=np.concatenate([p[2] for p in P]).clip(0,255),W=np.concatenate([p[3] for p in P]))
