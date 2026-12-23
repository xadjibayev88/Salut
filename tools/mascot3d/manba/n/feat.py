"""Modulli yuz: har belgi — boshning sirtiga yotgan alohida to'r + morph target'lar.
Belgilar etalon piksellaridan yoki o'sha uslubda chizilgan; hammasi etalon rasm fazosida (2200 px)."""
import sys,os
os.chdir(os.path.dirname(os.path.abspath(__file__))+'/..');sys.path.insert(0,os.getcwd())
import numpy as np
from PIL import Image
from scipy import ndimage as N
from faces import *
from kit import R
from rs import rast,view
def load_kind(c):
    if c=='v':
        import vface as m,vivi as K;L=np.load('v_l.npz');V,F,q=L['V'],L['F'],np.load('v_cam.npy');T=13.;bone='head'
    else:
        import sface as m,safar as K;V,F,q=K.G['fus_V'].reshape(-1,3),K.G['fus_F'],K.Q;T=-13.;bone='body'
    return m,K,V,F,q,T,bone
class Face:
    def __init__(s,c):
        s.c=c;s.m,s.K,V,F,s.q,s.T,s.bone=load_kind(c);m=s.m;q=s.q
        Z,I,_=rast(view(q,V),F,1100);d=1/max(q[3],.02);z=np.where(I>=0,d-d/np.maximum(Z,1e-3),np.nan)
        ok=np.isfinite(z);ix=N.distance_transform_edt(~ok,return_indices=True)[1];z=z[ix[0],ix[1]]
        s.z=N.gaussian_filter(N.maximum_filter(N.median_filter(z,9),5),9);s.rot=R.from_euler('xyz',q[:3]).inv()
    def pt(s,P,off):
        """piksel -> model fazosi"""
        P=np.asarray(P,float);q=s.q;z=N.map_coordinates(s.z,[P[:,1]/2-.5,P[:,0]/2-.5],order=1,mode='nearest')+off;k=1-q[3]*z
        return s.rot.apply(np.c_[(P[:,0]/2200-.5-q[4])*k/q[6],-(P[:,1]/2200-.5-q[5])*k/q[6],z])
    def layer(s,fn):
        L=Layer(s.m.BOX);fn(L);return L.rgba()
def frame(P,c,T):
    t=np.radians(T);d=P-np.array(c);return np.c_[d[:,0]*np.cos(t)+d[:,1]*np.sin(t),-d[:,0]*np.sin(t)+d[:,1]*np.cos(t)]
def unframe(U,c,T):t=np.radians(T);return np.c_[U[:,0]*np.cos(t)-U[:,1]*np.sin(t),U[:,0]*np.sin(t)+U[:,1]*np.cos(t)]+np.array(c)
def features(c):
    """-> atlas (RGBA), [nom, rect, uv, V, F, {morph:delta}]"""
    A=Face(c);m=A.m;F=m.F;E1,E2=m.E1,m.E2;D=m.D;T=A.T;V=c=='v';o=[]
    sx=(lambda e:1. if e is E1 else .80) if V else (lambda e:1. if e is E1 else .66)
    H=lambda L,e:(m.happy(L,e,sx=sx(e)) if V else m.happy(L,e));C=lambda L,e:(m.closed(L,e,sx(e)) if V else m.closed(L,e))
    P1,P2=F['E1'],F['E2'];R1=(1085,480,1470,860) if V else (1140,760,1465,1080);R2=(1550,600,1895,980) if V else (1535,690,1775,980)
    def eyem(e,kind):
        a,b=(118*sx(e),136) if V else ((138,134) if e is E1 else (92,122))
        def g(dx,dy):
            def f(P):u=frame(P,e,T);r=np.sqrt((u[:,0]/a)**2+(u[:,1]/b)**2);w=np.clip(1-r**3.2,0,1);u=u+np.c_[dx*w,dy*w];return unframe(u,e,T)
            return f
        def bl(P):u=frame(P,e,T);y0=.42*b;u=np.c_[u[:,0]*1.02,y0+(u[:,1]-y0)*.07+.10*b*(1-np.minimum(u[:,0]/a,1.3)**2)];return unframe(u,e,T)
        def sq(P):u=frame(P,e,T);return unframe(np.c_[u[:,0]*1.03,u[:,1]*.62+.12*b],e,T)
        def wd(P):u=frame(P,e,T);return unframe(u*[1.09,1.13],e,T)
        S=dict(yopiq=bl,tor=sq,katta=wd)
        if kind in('ochiq','yarim'):S.update(ong=g(.20*a,0),past=g(0,.17*b))
        return S if kind=='ochiq' else {k:v for k,v in S.items() if k!='yopiq'} if kind=='yarim' else dict(katta=wd,tor=lambda P:unframe(frame(P,e,T)*[1.03,.6],e,T))
    for n,e,P,r in(('L',E1,P1,R1),('R',E2,P2,R2)):
        o.append((f'koz{n}_ochiq',lambda L,P=P:L.patch(P),r,eyem(e,'ochiq'),(15,15)));o.append((f'koz{n}_kulgi',lambda L,e=e:H(L,e),r,eyem(e,'k'),(9,9)))
        o.append((f'koz{n}_yopiq',lambda L,e=e:C(L,e),r,eyem(e,'k'),(9,9)));o.append((f'koz{n}_yarim',lambda L,e=e,P=P:m.half(L,e,P,14 if V else 8),r,eyem(e,'yarim'),(13,13)))
    B1,B2=((1350,435),(1755,565)) if V else ((1250,765),(1565,692))
    def br(side,dy,rot):
        def f(P):
            c0=B1 if side=='L' else B2;w=(P[:,0]<1500 if V else P[:,0]<1440)==(side=='L');t=np.radians(rot);d=P-c0;q=np.c_[d[:,0]*np.cos(t)-d[:,1]*np.sin(t),d[:,0]*np.sin(t)+d[:,1]*np.cos(t)]+c0+[0,dy];return np.where(w[:,None],q,P)
        return f
    o.append(('qosh',lambda L:(L.patch(F['B1']),L.patch(F['B2'])),(1225,370,1850,665) if V else (1140,645,1655,850),dict(qoshL=br('L',-26,0),qoshR=br('R',-26,0),gamL=br('L',0,-22),gamR=br('R',0,22)),(26,10)))
    MC=m.MC;MT=13. if V else -15.;top=-18 if V else -30
    def jaw(k):
        def f(P):u=frame(P,MC,MT);return unframe(np.c_[u[:,0],np.where(u[:,1]>top,top+(u[:,1]-top)*k,u[:,1])],MC,MT)
        return f
    def wid(k):return lambda P:unframe(frame(P,MC,MT)*[k,1.],MC,MT)
    def tilt(P):u=frame(P,MC,MT);return unframe(u+np.c_[0*u[:,0],-u[:,0]*.22],MC,MT)
    MS=dict(jag=jaw(1.45),keng=wid(1.25),qiya=tilt);rt=(lambda Q:m.rt(MC,Q)) if V else m.rm;LN=m.LINE if V else (74,22,84);w=9 if V else 14
    def wavy(L):L.poly(stroke(bez(*rt([(-50,30),(-34,4),(-20,52),(0,28)]),n=24),[4,w,w]),LN);L.poly(stroke(bez(*rt([(0,28),(18,4),(34,50),(52,22)]),n=24),[w,w,4]),LN)
    def flat(L):L.poly(stroke(bez(*rt([(-44,28),(-10,32),(18,32),(48,24)])),[4,w+1,w+1,4]),LN)
    def ee(L):P=np.r_[bez(*rt([(-66,8),(-24,18),(28,18),(70,4)])),bez(*rt([(70,4),(48,60),(-40,62),(-66,8)]))];m.cavity(L,P,ell(*rt([(2,66)])[0],42,16,MT));L.over(np.array((255,250,255.)),poly_mask(np.r_[bez(*rt([(-60,10),(-24,19),(28,19),(64,6)])),bez(*rt([(60,16),(26,31),(-24,31),(-54,20)]))],m.BOX,1.5))
    ms=dict(ochiq=lambda L:L.patch(F['M']),kichik=m.m_small,o=m.m_O,xafa=m.m_frown,hm=m.m_hm,tabassum=(lambda L:m.omega(L)) if V else m.m_smile,tolqin=wavy,tekis=flat,tish=ee)
    for k,f in ms.items():o.append((f'ogiz_{k}',f,(1350,825,1625,1062) if V else (1440,950,1690,1175),MS,(12,12)))
    def blush(L):
        for (x,y),s in(((1150,850),1.),((1770,985),.75)) if V else(((1175,1090),1.),((1735,985),.6)):
            G=N.gaussian_filter(poly_mask(ell(x,y,70*s,40*s,T),m.BOX,1.),20);L.over(np.array((255,86,150.)),G*.62)
    bx=m.BOX;o.append(('uyat',blush,(bx[0]+2,790,bx[2]-2,bx[3]-20) if V else (bx[0]+2,960,bx[2]-2,1200),{},(20,10)))
    im={};W=1024;pad=6;x=y=pad;h=0;out=[];AT=np.zeros((1024,1024,4),'uint8')
    it=[]
    for n,fn,r,mo,g in o:
        a=A.layer(fn)[r[1]-bx[1]:r[3]-bx[1],max(r[0]-bx[0],0):r[2]-bx[0]];sc=.62 if n!='uyat' and n!='qosh' else .4;I=Image.fromarray(a);I=I.resize((max(8,round(I.width*sc)),max(8,round(I.height*sc))),Image.LANCZOS);it.append((n,r,mo,g,np.asarray(I)))
    for n,r,mo,g,I in sorted(it,key=lambda q:-q[4].shape[0]):
        hh,ww=I.shape[:2]
        if x+ww+pad>W:x=pad;y+=h+pad;h=0
        AT[y:y+hh,x:x+ww]=I;h=max(h,hh);rc=(max(r[0],bx[0]),r[1],r[2],r[3]);nx,ny=g;gx,gy=np.meshgrid(np.linspace(0,1,nx),np.linspace(0,1,ny));P=np.c_[rc[0]+gx.ravel()*(rc[2]-rc[0]),rc[1]+gy.ravel()*(rc[3]-rc[1])]
        off=.010 if n.startswith('koz') else .013 if n=='qosh' else .012 if n.startswith('ogiz') else .007
        X=A.pt(P,off);ix=np.arange(nx*ny).reshape(ny,nx);a,b,c_,d=ix[:-1,:-1].ravel(),ix[:-1,1:].ravel(),ix[1:,:-1].ravel(),ix[1:,1:].ravel();FF=np.r_[np.c_[a,c_,b],np.c_[b,c_,d]]
        uv=np.c_[(x+.5+gx.ravel()*(ww-1))/W,(y+.5+gy.ravel()*(hh-1))/W];out.append((n,X,FF,uv,{k:A.pt(f(P),off)-X for k,f in mo.items()}));x+=ww+pad
    assert y+h<=1024,(y+h);print('atlas',y+h);return AT,out,A
if __name__=='__main__':
    for c in 'vs':AT,o,_=features(c);Image.fromarray(AT).save(f'n/at_{c}.png');print(c,[q[0] for q in o])
