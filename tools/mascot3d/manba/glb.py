"""python glb.py v|s -> vivi.glb / safar.glb : skin, 12 klip, yuz qatlamlari, buyumlar"""
import sys,numpy as np,importlib
from PIL import Image
from kit import *
from scipy.spatial import cKDTree
c=sys.argv[1];LT=len(sys.argv)>2;hf=lambda im:im.resize((im.width//2,im.height//2),Image.LANCZOS) if LT else im;K=importlib.import_module('vivi' if c=='v' else 'safar');RIG=K.RIG;FPS=15
def decal(V,F,q,skin,BOX):
    X=R.from_euler('xyz',q[:3]).apply(V).T;z=1-q[3]*X[2];u=np.c_[.5+q[4]+q[6]*X[0]/z,.5+q[5]-q[6]*X[1]/z]*2200;n=norm(V,F);vd=np.array([0,0,1/q[3]])[:,None]-X;fc=((R.from_euler('xyz',q[:3]).apply(n).T)*vd/np.linalg.norm(vd,axis=0)).sum(0);x0,y0,x1,y1=BOX;m=(u[:,0]>x0+4)&(u[:,0]<x1-4)&(u[:,1]>y0+4)&(u[:,1]<y1-4)&(fc>.04)&(V[:,2]>.25)&skin
    f=F[m[F].all(1)];k,i=np.unique(f,return_inverse=True);return V[k]+n[k]*.004,i.reshape(-1,3),np.c_[(u[k,0]-x0)/(x1-x0),(u[k,1]-y0)/(y1-y0)]
def norm(V,F):n=np.zeros_like(V);fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);[np.add.at(n,F[:,k],fn) for k in range(3)];return n/(np.linalg.norm(n,axis=1)[:,None]+1e-12)
g=GLB();nm=dict(v='Vivi',s='Safar')[c];top=g.node(name=nm);JN=[]
for i,k in enumerate(RIG.n):a=RIG.par[i];JN.append(g.node(top if a<0 else JN[a],name=k,translation=(RIG.p[i]-(RIG.p[a] if a>=0 else 0)).tolist()))
ibm=np.tile(np.eye(4,dtype='f4'),(len(JN),1,1));ibm[:,3,:3]=-RIG.p;g.g['skins'].append(dict(joints=JN,skeleton=JN[0],inverseBindMatrices=g.acc(ibm.reshape(-1,16),'MAT4')))
vc=g.mat('rang',double=True)
if c=='v':
    import sface as _;from vface import BOX
    L=np.load('v_l.npz');rg=np.load('v_rig.npz');z=np.load('v_u.npz');W=rg['W'];q=np.load('v_cam.npy');F=z['F'][rg['k']];tex=np.asarray(Image.open('v_texc.png'))
    TM=lambda X:((X[:,0]<-.27)&(X[:,1]<.06)&(X[:,2]<.36)&~((X[:,1]<-.55)&(X[:,2]>.12)))|((X[:,2]<-.24)&(X[:,1]<.13)&(X[:,0]<.5));V=L['V']-norm(L['V'],L['F'])*(.012*TM(L['V'])*ss(.1,.3,np.linalg.norm(L['V']-[-.17,-.50,.12],axis=1)))[:,None]
    g.node(top,name='tana',skin=0,mesh=g.mesh('tana',V[z['src']],F,g.mat('tana',g.tex(hf(Image.fromarray(tex[...,:3]).resize((2048,2048),Image.LANCZOS)),88 if LT else 92),double=True),uv=z['uv'],wt=W[z['src']]))
    a=np.load('v_arms.npz');g.node(top,name='bilaklar',skin=0,mesh=g.mesh('bilaklar',a['V'],a['F'],vc,col=a['C'],wt=a['W']))
    H=np.load('v_hair.npz');Q,C=H['Q'],H['C'];Q,C=(Q[::2],C[::2]) if LT else (Q,C);n=len(Q);d=Q[:,-1]-Q[:,0];r=np.random.default_rng(3).normal(size=(n,3));sd=np.cross(d,r);sd/=np.linalg.norm(sd,axis=1)[:,None];w=.0072 if LT else .0052
    HV=np.stack([Q[:,0]-sd*w,Q[:,0]+sd*w,Q[:,2]-sd*w*.7,Q[:,2]+sd*w*.7,Q[:,4]],1).reshape(-1,3);HF=(np.array([[0,1,2],[1,3,2],[2,3,4]])[None]+5*np.arange(n)[:,None,None]).reshape(-1,3);HC=np.repeat(C*255*np.random.default_rng(1).uniform(.92,1.08,(n,1)),5,0).clip(0,255);hw=W[cKDTree(L['V']).query(Q[:,0])[1]]
    g.node(top,name='dum_tolalari',skin=0,mesh=g.mesh('dum',HV,HF,vc,col=HC,wt=np.repeat(hw,5,0)));DV,DF,DU=decal(L['V'],rg['F'],q,W[:,RIG.i['head']]>.5,BOX);fj='head';faces=np.load('v_faces.npz')
else:
    from sface import BOX
    T=dict(np.load('s_texf.npz'));NV=dict(fus=128,wing=56,stab=48,fin=48,cowl=72,cone=72,hub=72,disc=72);base=lambda n:n if n in('fus','fin') else n[:-1]
    for k in K.G.files:
        if not k.endswith('_V'):continue
        n=k[:-2];b=base(n);V=K.G[k].reshape(-1,3);F=K.G[n+'_F'];wt=K.weights(n,V)
        if n in T and b!='disc':
            nv=NV[b];nu=len(V)//nv;i=F//nv;j=F%nv;wr=(j.max(1)-j.min(1))>nv/2;j[wr]=np.where(j[wr]<nv/2,j[wr]+nv,j[wr]);code=i*(nv+1)+j;u,inv=np.unique(code,return_inverse=True);ii,jj=u//(nv+1),u%(nv+1);src=ii*nv+jj%nv
            me=g.mesh(n,V[src],inv.reshape(-1,3),g.mat(n,g.tex(hf(Image.fromarray(T[n])),88 if LT else 93),double=True),uv=np.c_[jj/nv,ii/(nu-1)],wt=wt[src])
        else:me=g.mesh(n,V,F,vc,col=np.tile((13,16,53) if b=='fan' else (7,7,30),(len(V),1)),wt=wt)
        g.node(top,name=n,skin=0,mesh=me)
    DV,DF,DU=decal(K.G['fus_V'].reshape(-1,3),K.G['fus_F'],K.Q,True,BOX);fj='body';faces=np.load('s_faces.npz')
FN={}
for n in faces.files:
    im=faces[n].copy();im[im[...,3]==0]=0;a=im[...,3:]/255.;m=g.mesh('yuz_'+n,DV-RIG.p[RIG.i[fj]],DF,g.mat('yuz_'+n,g.tex(hf(Image.fromarray(im)),90),alpha=True),uv=DU);FN[n]=g.node(JN[RIG.i[fj]],name='yuz_'+n,mesh=m,scale=[1.]*3 if n=='salom' else [0.]*3)
PR=K.props();PM={k:g.mesh(k,*v[:2],vc,col=v[2]) for k,v in PR.items()};PN={}
def sample(name):
    N=round(K.DUR[name]*FPS);ts=np.arange(N+1)/N;rot=np.zeros((N+1,len(JN),4));tr=np.zeros((N+1,len(JN),3));P={}
    for i,t in enumerate(ts):
        r,T,pl=K.solve(name,t if t<1 else 0.);cnt={}
        for j,k in enumerate(RIG.n):
            rot[i,j]=r[k].as_quat() if k in r else (0,0,0,1);a=RIG.par[j];tr[i,j]=RIG.p[j]-(RIG.p[a] if a>=0 else 0)+np.asarray(T.get(k,(0,0,0)))
        for k,*o in pl:
            h=cnt.get(k,0);cnt[k]=h+1;jn,p,q_,s=K.place(k,t if t<1 else 0.,o);P.setdefault((k,h),(jn,[],[],[]));_,A,B,C=P[k,h];A.append(np.asarray(p)-(RIG.p[RIG.i[jn]] if jn else 0));B.append(q_.as_quat());C.append(float(s))
    for A in [rot]+[]:
        for j in range(len(JN)):
            for i in range(1,N+1):
                if (A[i,j]*A[i-1,j]).sum()<0:A[i,j]*=-1
    return ts*K.DUR[name],rot,tr,P
S={n:sample(n) for n in K.NAMES}
for n,(ts,rot,tr,P) in S.items():
    for (k,h),(jn,A,B,C) in P.items():
        if (k,h,jn) not in PN:PN[k,h,jn]=g.node(top if jn is None else JN[RIG.i[jn]],name=f'{k}_{h}',mesh=PM[k],scale=[0.]*3)
for n,(ts,rot,tr,P) in S.items():
    ch=[];fx=np.array([0,ts[-1]]) # hamma kanal bir vaqt o'qida
    for j in range(len(JN)):
        if np.ptp(rot[:,j],0).max()>1e-6 or abs(rot[0,j,3])<.999999:ch.append((JN[j],'rotation',rot[:,j],'LINEAR'))
        else:ch.append((JN[j],'rotation',rot[:,j],'STEP'))
        ch.append((JN[j],'translation',tr[:,j],'LINEAR'))
    u=ts/ts[-1];bl=(n in K.BLINK and n!='oqish')*((u>.46)&(u<.52))
    for f,nd in FN.items():ch.append((nd,'scale',np.repeat(((bl if f=='blink' else (f==n)&~bl)*1.)[:,None] if np.ndim(bl) else np.full((len(u),1),float(f==n)),3,1),'STEP'))
    for (k,h,jn),nd in PN.items():
        if (k,h) in P and P[k,h][0]==jn:
            _,A,B,C=P[k,h];B=np.array(B)
            for i in range(1,len(B)):
                if (B[i]*B[i-1]).sum()<0:B[i]*=-1
            ch+=[(nd,'translation',np.array(A),'LINEAR'),(nd,'rotation',B,'LINEAR'),(nd,'scale',np.repeat(np.array(C)[:,None],3,1),'LINEAR')]
        else:ch.append((nd,'scale',np.zeros((len(ts),3)),'STEP'))
    g.anim(n,ts,ch)
fn=dict(v='vivi',s='safar')[c]+('-lite' if LT else '')+'.glb';g.save(fn);import os;print(fn,round(os.path.getsize(fn)/1e6,2),'MB',len(g.g['nodes']),'tugun',len(g.g['animations']),'klip')
