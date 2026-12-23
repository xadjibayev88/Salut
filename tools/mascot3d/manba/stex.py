import numpy as np
from rs import *
from PIL import Image
from scipy import ndimage as N
g=np.load('s_geo.npz');names=[k[:-2] for k in g.files if k.endswith('_V')];q=np.load('s_fit.npy')[:7];S=2200
NV=dict(fus=128,wing=56,stab=48,fin=48,cowl=72,cone=72,hub=72,disc=72);TX=dict(fus=(1024,1536),wing=(640,640),stab=(320,320),fin=(512,512),cowl=(384,768),cone=(128,384),hub=(96,256),disc=(16,256))
base=lambda n:n if n in('fus','fin') else n[:-1]
hi=np.asarray(Image.open('s_clean.png')).astype(float)
V=[];F=[];pid=[];o=0
for i,n in enumerate(names):V.append(g[n+'_V']);F.append(g[n+'_F']+o);pid.append(np.full(len(F[-1]),i));o+=len(V[-1])
V=np.concatenate(V);F=np.concatenate(F);pid=np.concatenate(pid);Z,I,B=rast(view(q,V),F,S);L=np.where(I>=0,pid[I],-1)
rot=R.from_euler('xyz',q[:3]);d_=1/q[3]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def texgrid(n):
    b=base(n);nv=NV[b];P=g[n+'_V'].reshape(-1,nv,3);P=np.concatenate([P,P[:,:1]],1);h,w=TX[b]
    yy=np.linspace(0,P.shape[0]-1,h);xx=(np.arange(w)+.5)/w*nv;Y,X=np.meshgrid(yy,xx,indexing='ij');Pt=np.stack([N.map_coordinates(P[...,k],[Y,X],order=1) for k in range(3)],-1)
    a=np.gradient(Pt,axis=0);c=np.concatenate([Pt[:,-1:],Pt,Pt[:,:1]],1);c=(c[:,2:]-c[:,:-2]);nn=np.cross(c,a);nn/=np.linalg.norm(nn,axis=2)[...,None]+1e-12
    # tashqariga
    f=g[n+'_F'];v=g[n+'_V'];fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]).mean(0);
    ct=P[:,:-1].mean(1);ct=np.stack([np.interp(yy,np.arange(len(ct)),ct[:,k]) for k in range(3)],1)[:,None]
    if b!='cowl' and ((Pt-ct)*nn).sum()<0:nn=-nn
    return Pt,nn
tri=lambda n:None
def project(n,Pt,nn):
    i=names.index(n);sh=Pt.shape[:2];p=view(q,Pt.reshape(-1,3));Xr=rot.apply(Pt.reshape(-1,3));nr=rot.apply(nn.reshape(-1,3));vd=np.array([0,0,d_])-Xr;vd/=np.linalg.norm(vd,axis=1)[:,None];fc=(nr*vd).sum(1)
    if base(n)=='cowl':
        pass
    u=p[:,0]*S-.5;v=p[:,1]*S-.5;c=np.stack([N.map_coordinates(hi[...,k],[v,u],order=1,mode='nearest') for k in range(3)],1)
    own=(L==i);own=N.binary_erosion(own,iterations=5);D=N.distance_transform_edt(own);dd=N.map_coordinates(D,[v,u],order=1,mode='constant')
    zz=N.map_coordinates(np.where(I>=0,Z,0),[v,u],order=0);vis=np.abs(zz-p[:,2])<.03
    w=(ss(.08,.34,fc) if n=='fus' else ss(.02,.20,fc))*np.clip(dd/6,0,1)*vis;return c.reshape(*sh,3),w.reshape(sh),fc.reshape(sh)
from scipy.spatial import cKDTree
def fill3(Pt,C,W,sc,ok,k=48,sm=5,kn=.25):
    """ko'rinmagan teksellar: 3D fazodagi yaqin ko'ringan ranglardan"""
    v=(W>.55)&ok;Pt=np.concatenate([Pt*sc,NRM[n]*kn],-1);P=Pt.reshape(-1,6);src=np.nonzero(v.ravel())[0]
    if len(src)>14000:src=np.random.default_rng(1).choice(src,14000,replace=False)
    A=P[src];col=C.reshape(-1,3)[src]
    if n=='fus':A=np.r_[A,A*[-1,1,1,-1,1,1]];col=np.r_[col,col]
    st=4;h,w_=W.shape;gp=Pt[::st,::st].reshape(-1,6);d,i=cKDTree(A).query(gp,k=k);wt=1/(d**2+4e-4);L_=(col[i]*wt[...,None]).sum(1)/wt.sum(1)[:,None]
    L_=L_.reshape(*W[::st,::st].shape,3);L_=N.gaussian_filter(L_,(sm,sm,0),mode=['nearest','wrap','constant']);
    yy,xx=np.mgrid[0:h,0:w_]/st;E=np.concatenate([L_,L_[:,:1]],1);return np.stack([N.map_coordinates(E[...,q_],[yy,xx],order=1,mode='nearest') for q_ in range(3)],-1)
def mirror_idx(n,A):
    if n=='fus':return np.roll(A[:,::-1],A.shape[1]//2,axis=1) # a -> pi-a
    if n=='fin':return A[:,::-1]
    return None
# yuz belgilari niqobi (hi, 2200): ko'zlar, qoshlar, og'iz
from PIL import ImageDraw
FM=Image.new('L',(S,S));dr=ImageDraw.Draw(FM)
def el(cx,cy,a,b,t):
    k=np.linspace(0,2*np.pi,60);t=np.radians(t);x=a*np.cos(k);y=b*np.sin(k);dr.polygon([(cx+u*np.cos(t)-v*np.sin(t),cy+u*np.sin(t)+v*np.cos(t)) for u,v in zip(x,y)],fill=255)
el(1302,922,146,142,0);el(1650,834,86,128,-18)
dr.polygon([(1150,830),(1180,740),(1290,705),(1345,730),(1330,780),(1230,800),(1185,850)],fill=255);dr.polygon([(1490,712),(1500,665),(1590,665),(1650,705),(1620,750),(1540,722)],fill=255)
dr.polygon([(1450,1010),(1520,1015),(1590,1005),(1660,955),(1682,980),(1670,1080),(1620,1160),(1560,1170),(1500,1130)],fill=255)
FMf=N.gaussian_filter(np.asarray(FM).astype(float)/255,3)
Image.fromarray((hi[...,:3]*(1-.6*FMf[...,None])).astype('uint8')[560:1660]).resize((1100,550)).save('fm.png')
def featw(Pt):
    p=view(q,Pt.reshape(-1,3));return N.map_coordinates(FMf,[p[:,1]*S-.5,p[:,0]*S-.5],order=1).reshape(Pt.shape[:2])
PR={};PTS={};NRM={}
for n in names:
    if base(n)=='fan':continue
    Pt,nn=texgrid(n);PTS[n]=Pt;NRM[n]=nn
    if base(n)=='cowl':
        c0,w0,f0=project(n,Pt,nn);
        if w0.sum()<project(n,Pt,-nn)[1].sum():nn=-nn;NRM[n]=nn
    PR[n]=project(n,Pt,nn)
T={}
for n in PR:
    c,w,fc=PR[n]
    if n=='fus':
        full=(c.copy(),w.copy());w=w*np.clip(1-3*featw(PTS[n]),0,1)
    if n in('fus','fin'):cm,wm=mirror_idx(n,c),mirror_idx(n,w*ss(.35,.65,fc) if n=='fus' else w*ss(.1,.4,fc))
    else:
        o_=n[:-1]+('R' if n[-1]=='L' else 'L');cm,wm=PR[o_][0],PR[o_][1]*ss(.12,.45,PR[o_][2])
        if base(n) in('cowl','cone','hub','disc'):cm=np.roll(cm[:,::-1],cm.shape[1]//2,axis=1);wm=np.roll(wm[:,::-1],wm.shape[1]//2,axis=1)
    k=wm*.999*(1-np.clip(w*3,0,1));W=np.clip(w+k,0,1);C=(c*w[...,None]+cm*k[...,None])/np.maximum(w+k,1e-6)[...,None]
    lum=C@[.35,.35,.3];b_=base(n);ok=np.ones(W.shape,bool);sc=np.array([1.,1,1])
    if b_=='fus':
        sc=np.array([.35,.35,.10]);up=PTS[n][...,1]>-.02
        ok=~(up&((C[...,0]<150)|(C.min(2)<120)))
    elif b_=='cone':W=W*(C[...,0]<115)
    elif b_=='cowl':
        rr=np.arange(W.shape[0])[:,None]/W.shape[0]*45;out_=rr<35;inn=rr>39;W=W*np.where(out_,C[...,0]>112,np.where(inn,lum<80,1.))
    if b_=='fus':fl=fill3(PTS[n],C,W,sc,ok,k=90,sm=8,kn=.4)
    elif b_=='cowl':fl=np.where((rr<37)[...,None],fill3(PTS[n],C,W,sc,rr<35),fill3(PTS[n],C,W,sc,rr>39))
    else:fl=fill3(PTS[n],C,W,sc,ok)
    ww=N.minimum_filter(W,3)[...,None];ww=N.gaussian_filter(ww,(1.5,1.5,0));ww=np.minimum(ww,W[...,None]);T[n]=C*ww+fl*(1-ww)
    if n=='fus':
        T['face']=T[n].copy();fw=np.clip(featw(PTS[n])*3,0,1)*np.clip(full[1]*2,0,1);T['fus']=T[n]*(1-fw[...,None])+full[0]*fw[...,None]
    print(n,'korinadi',round((w>.3).mean(),2),'jami',round((W>.3).mean(),2))
np.savez_compressed('s_texc.npz',**{n:t.clip(0,255).astype('uint8') for n,t in T.items()})
W=Image.new('RGB',(2400,1500));x=y=0;hh=0
for n,t in T.items():
    im=Image.fromarray(t.clip(0,255).astype('uint8'));im.thumbnail((760,480))
    if x+im.width>2400:x=0;y+=hh;hh=0
    W.paste(im,(x,y));x+=im.width+6;hh=max(hh,im.height+6)
W.save('p.png')
