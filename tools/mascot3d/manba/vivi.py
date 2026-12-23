"""Vivi: teri og'irliklari, 12 emotsiya, buyumlar."""
import numpy as np,os
from kit import *
import scipy.sparse as sp
HERE=os.path.dirname(os.path.abspath(__file__))
J=[('root','',(.14,-1.,.2)),('hips','root',(.14,-.52,.2)),('chest','hips',(.2,-.30,.22)),('head','chest',(.25,-.08,.18)),('earL','head',(-.08,.66,.40)),('earR','head',(.70,.62,.28)),
 ('aU','chest',(-.01,-.20,.42)),('aF','aU',(-.155,-.134,.60)),('aP','aF',(-.290,-.074,.708)),('bU','chest',(.50,-.15,.07)),('bF','bU',(.64,-.24,.0)),('bP','bF',(.735,-.30,-.045)),
 ('lU','hips',(-.06,-.60,.27)),('lF','lU',(-.17,-.84,.32)),('rU','hips',(.34,-.60,.2)),('rF','rU',(.38,-.86,.2)),('t1','hips',(-.14,-.50,.10)),('t2','t1',(-.42,-.46,-.05)),('t3','t2',(-.62,-.32,-.18))]
RIG=Rig(J);PAW_A=np.array([-.42,-.0,.80]);PAW_B=np.array([.82,-.35,-.08]);AX=np.array([-.42,.19,.34]);AX/=np.linalg.norm(AX);ARMC=.345
def tailmask(X):return (X[:,0]<-.27)&(X[:,1]<.06)&(X[:,2]<.36)&~((X[:,1]<-.55)&(X[:,2]>.12))
def weights(V,F):
    from scipy.sparse.csgraph import connected_components as cc
    n=len(V);i=RIG.i;W=np.zeros((n,len(J)));x,y,z=V.T;P=RIG.p
    t=(V-[-.03,-.19,.50])@AX;rad=np.linalg.norm(V-[-.03,-.19,.50]-t[:,None]*AX,axis=1)
    er=np.sqrt((((V-[.25,.37,.2])/[.55,.45,.49])**2).sum(1));c=(t>-.02)&(rad<np.interp(t,[.03,.08,.24,.34],[.15,.25,.25,.30]))&((t>.24)|((z>.38)&(y>-.29)))&(er>1.0);nv=np.zeros_like(V);fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);[np.add.at(nv,F[:,k],fn) for k in range(3)];nv/=np.linalg.norm(nv,axis=1)[:,None]+1e-12;hd=V-[.25,.37,.2];hd=hd/np.linalg.norm(hd,axis=1)[:,None];c&=~((er<1.25)&((nv*hd).sum(1)>.5)&(y>-.07)&(t<.33));Ed=np.r_[F[:,:2],F[:,1:],F[:,[2,0]]];A=sp.csr_matrix((np.ones(len(Ed)),(Ed[:,0],Ed[:,1])),(n,n));A=((A+A.T)>0).astype(float)
    ix=np.nonzero(c)[0];l=cc(A[ix][:,ix])[1];q=np.argmin(np.linalg.norm(V[ix]-[-.42,.02,.84],axis=1));arm=np.zeros(n,bool);arm[ix[l==l[q]]]=1
    b=((x-.44)*.83+(y+.10)*-.45+(z-.09)*-.33);bx=np.array([.32,-.20,-.15]);bx=bx/np.linalg.norm(bx);bd=V-[.50,-.15,.07];br=np.linalg.norm(bd-(bd@bx)[:,None]*bx,axis=1);armb=(b>.02)&(br<np.interp(b,[.05,.15,.25],[.12,.15,.22]))&(y<.0)&(y>-.52)&(x>.44)&~((z>.13)&(x<.60))
    armb|=(x>.62)&(y<-.06)&(y>-.56)&(er>1.02)
    head=(y>-.068)&((er<1.45)|(y>.15));tl=tailmask(V)|((x<-.16)&(z<.12)&(y<-.33)&(y>-.68))|((x<.05)&(z<.07)&(y<-.50)&(y>-.95))|((z<-.16)&(y<.13)&(er>1.08)&(x<.42))|((x<-.27)&(z<.3)&(y<.13)&(er>1.08)&(y>0));tl=tl&~armb&~arm;head&=~arm&~armb&~tl;leg=(y<-.56)&~tl
    W[:,i['hips']]=1
    s=ss(-.50,-.32,y);W[:,i['chest']]=s;W[:,i['hips']]=1-s
    def put(m,name,w=1.):
        w=np.broadcast_to(w,n)[m];W[m]*=(1-w)[:,None];W[m,i[name]]+=w
    def chain(m,names,co,cuts,w0):
        put(m,names[0],w0)
        for nm,(a,b_) in zip(names[1:],cuts):
            k=ss(a,b_,co)*w0;kk=np.where(m,k,0);W[m]*=(1-ss(a,b_,co)[m])[:,None];W[m,i[nm]]+=ss(a,b_,co)[m]
    chain(arm,['aU','aF','aP'],t,[(.10,.25),(.31,.40)],ss(.0,.09,t));chain(armb,['bU','bF','bP'],b,[(.13,.22),(.28,.34)],ss(.02,.10,b))
    L=leg&(x<.135);r=leg&~L;d=-y
    chain(L,['lU','lF'],d,[(.78,.88)],ss(.56,.68,d));chain(r,['rU','rF'],d,[(.80,.90)],ss(.56,.68,d))
    td=np.linalg.norm(V-[-.10,-.50,.12],axis=1);chain(tl,['t1','t2','t3'],td,[(.26,.46),(.50,.72)],ss(.05,.20,td))
    W[head]=0;W[head,i['head']]=1;global FC;hb=np.where(head,1,np.where(arm|armb,2,0));fl=hb[F];FC=~((fl==1).any(1)&(fl==2).any(1));print('kesilgan',(~FC).sum());F2=F[FC];Ed=np.r_[F2[:,:2],F2[:,1:],F2[:,[2,0]]];A=sp.csr_matrix((np.ones(len(Ed)),(Ed[:,0],Ed[:,1])),(n,n));A=((A+A.T)>0).astype(float)
    Wd=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
    keep=head&(y>-.02)
    for _ in range(4):N_=.4*W+.6*(Wd@W);N_[keep]=W[keep];W=N_
    for e,(ax,ay) in dict(earL=(-.08,.66),earR=(.70,.62)).items():
        cx,cy,cz=P[i[e]];tip=dict(earL=(-.18,.90,.45),earR=(.82,.82,.27))[e];u=np.array(tip)-P[i[e]];u/=np.linalg.norm(u);k=(V-P[i[e]])@u;rr=np.linalg.norm(V-P[i[e]]-k[:,None]*u,axis=1);w=ss(.0,.12,k)*ss(.20,.13,rr)*ss(1.04,1.2,er)*head;W[:,i[e]]+=w;W[:,i['head']]-=w
    W=np.clip(W,0,1);return W/W.sum(1)[:,None]
def bandplane(X):
    """bilakuzuk tekisligidan masofa: musbat = kaft tomoni (etalon pikselidan)"""
    q=np.load(HERE+'/v_cam.npy');M=R.from_euler('xyz',q[:3]);z=M.apply(np.array([-.03,-.19,.50])+.30*AX)[2];k=1-q[3]*z;c=np.array([(1035/2200-.5-q[4])*k/q[6],-(1102/2200-.5-q[5])*k/q[6],z]);n=np.array([-.475*.8,.88*.8,.6]);return (M.apply(X)-c)@(n/np.linalg.norm(n))
def armcut(V,W):
    t=(V-[-.03,-.19,.50])@AX;b=(V-[.50,-.15,.07])@BXD;a=W[:,[RIG.i[k] for k in('aU','aF','aP')]].sum(1)>.55;c=W[:,[RIG.i[k] for k in('bU','bF','bP')]].sum(1)>.55
    return (a&(t>.03)&(bandplane(V)<.012))|(c&(b>.0)&(b<.235))
BXD=np.array([.32,-.20,-.15])/np.linalg.norm([.32,-.20,-.15])
def body():
    f=HERE+'/v_rig.npz'
    if not os.path.exists(f):
        L=np.load(HERE+'/v_l.npz');W=weights(L['V'],L['F']);k=FC&~armcut(L['V'],W)[L['F']].any(1);np.savez(f,W=W,F=L['F'][k],k=k)
    return np.load(f)['W']
# ---------------- emotsiyalar: t 0..1 (aylanma), N soniya
S=lambda t,k=1,p=0.:np.sin(2*np.pi*(k*t+p))
def sit(r,T,b=0.):
    """yerga o'tirish: oyoqlar oldinga, tos pastga, dum yon tomonda"""
    T['root']=(0,-.20,0);r['lU']=E(-62,0,-12);r['rU']=E(-62,0,14);r['lF']=E(-8,0,0);r['rF']=E(-8,0,0);r['t1']=E(0,4*b,-38);r['t2']=E(0,5*b,-6)
def lie(r,T,b=0.):
    """qorni bilan yotish: gavda o'ngga cho'zilgan, bosh oldinda tik"""
    M=R.from_matrix(np.array([[0,-1,0],[0,0,-1],[1,0,0.]]));M=E(0,6,0)*M*E(0,-22,0);p=RIG.p;h=p[RIG.i['head']];o=p[RIG.i['root']];H=np.array([-.22,-.80+.008*b,.42])
    r['root']=M;T['root']=tuple(H-o-M.apply(h-o));r['head']=M.inv()*E(4+1.*b,0,13);r['chest']=E(0,0,0);r['lU']=E(-28,0,0);r['rU']=E(-28,0,0);r['t1']=E(0,0,110+2*b);r['t2']=E(0,0,20+3*b)
def pose(name,t):
    """-> rot, tr, buyumlar[(kalit, bo'g'im|None, joy, burilish, o'lcham)]"""
    b=S(t);r=dict(chest=E(0,0,1.*b),head=E(1.2*S(t,1,.1),0,1.5*b),t1=E(0,6*b,0),t2=E(0,8*S(t,1,-.12),0),t3=E(0,10*S(t,1,-.2),0));T={'hips':(0,.006*S(t,2),0)};P=[];A=B=None;aA=aB=None
    if name=='salom':
        w=S(t,3)*np.clip(np.sin(np.pi*t)*1.6,0,1);r['aF']=E(0,0,14*w);r['aP']=E(0,0,12*w);r['head']=E(0,0,3*b);r['aU']=E(0,0,3*w)
    elif name=='xursand':
        h=abs(S(t,1));T['root']=(0,.07*h,0);r['head']=E(-4,0,-9+4*S(t,1));r['aU']=E(-8,0,-10+6*S(t,2));r['bU']=E(0,-10,24+8*S(t,2));r['chest']=E(0,0,-3);r['lU']=E(-10*h,0,0);r['earL']=E(0,0,5*S(t,2));r['earR']=E(0,0,-5*S(t,2))
    elif name=='sevgi':
        k=1+.05*max(0,S(t,2));C=np.array([.17,-.27,.80]);A=C+[-.21,-.04,-.07];B=C+[.20,-.04,-.10];P=[('heart',None,C,E(0,8,0),k)];r['head']=E(4,0,5*b)
    elif name=='oylash':
        A=np.array([.20,-.135,.70])+[0,.008*S(t,2),0];B=np.array([.18,-.33,.52]);r['head']=E(-5,8,7+2*b)
    elif name=='oqish':
        sit(r,T,b);C=np.array([.17,-.62,.80]);A=C+[-.20,-.02,-.06];B=C+[.21,-.02,-.08];P=[('book',None,C,E(-28+1.5*b,6,0),1.)];r['head']=E(9+1.5*b,0,2)
    elif name=='xafa':
        r['chest']=E(5,0,0);r['head']=E(7+1.2*b,0,-5);r['aU']=E(40,35,60);r['bU']=E(10,0,-24);r['earL']=E(0,0,12);r['earR']=E(0,0,-12);r['t1']=E(0,3*b,0);A=np.array([-.12,-.52,.52])
    elif name=='uxlash':
        lie(r,T,b);r['earL']=E(0,0,7);r['earR']=E(0,0,-7);r['bU']=E(0,-55,-25);A=np.array([-.30,-.86,.88])
        for i in range(3):
            u=(t+i/3)%1;P.append(('z',None,(.30+.10*np.sin(6*u)+.1*u,-.0+.50*u,.75),E(0,0,-8+10*np.sin(5*u)),(.55+.75*u)*ss(0,.15,u)*(1-ss(.8,1,u))))
    elif name=='galaba':
        h=abs(S(t,1));T['root']=(0,.12*h,0);r['aU']=E(-25,0,-22+8*S(t,2));B=np.array([.96,.20,.24])+[0,.05*S(t,2),0];r['head']=E(-6,0,6*S(t,1));r['rU']=E(-20*h-4,0,9);r['chest']=E(0,0,3*S(t,1))
        P=[('conf%d'%i,None,None,None,1.) for i in range(26)]
    elif name=='qiziqish':
        r['head']=E(-2,6*S(t,1),15+2*b);sit(r,T,b);A=np.array([.02,-.80,.70]);B=np.array([.46,-.80,.60]);r['chest']=E(5,0,-3);r['earL']=E(0,0,-6*max(0,S(t,2)));r['earR']=E(0,0,6*max(0,S(t,2)))
    elif name=='hayrat':
        s=ss(0,.18,t)*(1-ss(.85,1,t));T['root']=(0,.05*np.sin(np.pi*np.clip(t/.25,0,1)),0);A=np.array([-.085,-.075,.80]);B=np.array([.50,-.075,.70]);r['head']=E(-6*s,0,1.5*b);r['earL']=E(0,0,-8*s);r['earR']=E(0,0,8*s)
    elif name=='tinglash':
        r['head']=E(3*S(t,2),0,9+3*S(t,2,.25));r['chest']=E(0,0,3*S(t,2));B=np.array([.56,-.44,.38]);A=np.array([-.26,.02,.70]);r['t1']=E(0,10*S(t,2),0)
    elif name=='motivatsiya':
        h=abs(S(t,1));T['root']=(0,.08*h,0);r['aU']=E(-18,0,-14+6*S(t,2));B=np.array([.98,.05,.28]);r['head']=E(-4,0,-6+3*S(t,1));r['lU']=E(-20*h,0,-6);P=[('star','bP',(.90,-.30,.10),E(0,0,6*S(t,1)),1.+.05*S(t,2))]
        for i,(x,y) in enumerate(((-.55,.80),(1.12,.85),(-.62,.30))):P.append(('spark%d'%i,None,(x,y,.3),E(0,0,40*S(t,1,i/3)),.35+.25*S(t,2,i/3)))
    return r,T,P,A,B
_X={}
def solve(name,t):
    r,T,P,A,B=pose(name,t)
    # nishonlar ko'krak bilan birga emas, dunyo fazosida
    W0,T0=RIG.fk(r,T)
    for g,j,L_ in((A,'aU',.55),(B,'bU',.36)):
        if g is None:continue
        d=np.asarray(g)-T0[RIG.i[j]];D=np.linalg.norm(d)
        if D<L_:T[j]=W0[RIG.i['chest']].inv().apply(-d/D*(L_-D))
        elif D>L_*1.04:T[j]=W0[RIG.i['chest']].inv().apply(d/D*min(D-L_*1.04,.12))
    if A is not None:_X['a',name]=RIG.ik(r,T,['aU','aF'],PAW_A,A,_X.get(('a',name)))
    if B is not None:_X['b',name]=RIG.ik(r,T,['bU','bF'],PAW_B,B,_X.get(('b',name)))
    return r,T,P
def book(s=.21):
    O=[]
    for sd in(-1,1):
        u=np.linspace(0,1,12);X=np.concatenate([[(sd*a*s*1.05,v*s*.72,-.02+.10*s*4*a*(.5)) for a in u] for v in(-1,1)]);
        def sheet(off,th,w,h,col):
            V=[];F=[]
            for z in(0,th):
                for v in(-1,1):
                    for a in u:V.append((sd*a*w,v*h,off+z+.22*w*np.sin(a*2.2)))
            n=len(u);I=lambda k,v,i:(k*2+v)*n+i
            for i in range(n-1):
                for k in(0,1):q=[(I(k,0,i),I(k,0,i+1),I(k,1,i)),(I(k,0,i+1),I(k,1,i+1),I(k,1,i))];F+=q if (k==1)==(sd==1) else [t[::-1] for t in q]
                for v in(0,1):q=[(I(0,v,i),I(0,v,i+1),I(1,v,i)),(I(0,v,i+1),I(1,v,i+1),I(1,v,i))];F+=q if (v==0)==(sd==1) else [t[::-1] for t in q]
            i=n-1;q=[(I(0,0,i),I(0,1,i),I(1,0,i)),(I(0,1,i),I(1,1,i),I(1,0,i))];F+=q if sd==1 else [t[::-1] for t in q];return lit(np.array(V),np.array(F),col,.75,.08)
        O+=[sheet(0,.018,s*1.12,s*.80,(24,110,190)),sheet(-.040,.038,s*1.04,s*.74,(250,238,246))]
    O.append(lit(*lathe([(0,-s*.8),(.028,-s*.8),(.028,s*.8),(0,s*.8)],16),(18,84,160)))
    return join(*O)
def props():
    P=dict(heart=heart(.215),book=book(),z=glyph('Z',.15),star=star(.17));[P.__setitem__('spark%d'%i,star(.10,c)) for i,c in enumerate(((255,205,70),(255,140,110),(255,205,70)))]
    for i,c in enumerate(confetti(26,4,(-.75,1.25))):P['conf%d'%i]=c[:3];CONF.append(c[3:])
    return P
CONF=[]
def place(k,t,pl):
    j,pos,ro,s=pl
    if k.startswith('conf'):x,a,ph=CONF[int(k[4:])];u=(t+ph)%1;z=-.45;return None,np.array([x+.06*np.sin(9*u+ph*6),1.12-1.75*u,z]),E(a[0]+360*u,a[1]+360*u,a[2]),float(ss(0,.08,u)*(1-ss(.88,1,u)))
    return j,np.array(pos),ro,s
NAMES='salom xursand sevgi oylash oqish xafa uxlash galaba qiziqish hayrat tinglash motivatsiya'.split()
DUR=dict(salom=2.4,xursand=1.6,sevgi=2.,oylash=3.,oqish=3.2,xafa=3.2,uxlash=3.6,galaba=1.6,qiziqish=3.,hayrat=2.4,tinglash=2.,motivatsiya=1.6)
BLINK=set('salom oylash oqish xafa qiziqish'.split())
