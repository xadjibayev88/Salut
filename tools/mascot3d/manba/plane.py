"""Safar: toza qismlar. O'qlar: x o'ng, y yuqori, z burun tomoni. Har qism — to'r (nu x nv)."""
import numpy as np
from scipy.interpolate import PchipInterpolator as PI
I=lambda xs,ys:PI(np.asarray(xs,float),np.asarray(ys,float))
P0=dict(ex=0.,ey=0.,er=0.,ez=0.,wy=0.,wx=0.,wz=0.,fy=0.,fz=0.,sx=0.,sy=0.,sz=0.,nw=0.,nh=0.,nz=0.,ep=.1,el=0.,rw=0.,rx=0.,fl=0.)
def grid(nu,nv,cu=False,cv=False):
    """cv: v yopiq halqa"""
    f=[];mv=nv if cv else nv-1
    i,j=np.meshgrid(np.arange(nu-1),np.arange(mv),indexing='ij');j2=(j+1)%nv;a=i*nv+j;b=i*nv+j2;c=(i+1)*nv+j2;d=(i+1)*nv+j
    return np.concatenate([np.stack([a,b,c],-1).reshape(-1,3),np.stack([a,c,d],-1).reshape(-1,3)])
def fus(p,nu=120,nv=128):
    z =[-.885,-.86,-.8,-.7,-.6,-.4,-.2,0,.2,.4,.55,.65,.72,.78,.82,.85,.868,.876]
    top=[-.272,-.235,-.165,-.110,-.080,-.022,.036,.090,.148,.198,.232,.240,.224,.183,.125,.050,-.025,-.085]
    bot=[-.276,-.302,-.349,-.371,-.380,-.392,-.400,-.408,-.408,-.400,-.380,-.350,-.314,-.268,-.222,-.172,-.128,-.087]
    w=[.003,.050,.110,.155,.180,.205,.240,.262,.283,.298,.304,.303,.289,.255,.212,.155,.090,.002]
    z=np.array(z);k=np.clip((z-.0)/.6,0,1);z=z+p['nz']*k**2;w=np.array(w)*(1+p['nw']*k);top=np.array(top)+p['nh']*k
    s=np.r_[0,np.cumsum(np.hypot(np.diff(z),np.diff(w)))];s/=s[-1];t=np.linspace(0,1,nu);t=t-.06*np.sin(4*np.pi*t)/2
    Z,T,B,W=[I(s,q)(t) for q in(z,top,bot,w)];yc=T*.45+B*.55;a=np.linspace(0,2*np.pi,nv,endpoint=False)
    c,sn=np.cos(a),np.sin(a);e=2/2.12;sg=lambda v:np.sign(v)*abs(v)**e
    X=W[:,None]*sg(c);Y=yc[:,None]+np.where(sn>0,(T-yc)[:,None],(yc-B)[:,None])*sg(sn);V=np.stack([X,Y,np.repeat(Z[:,None],nv,1)],-1).reshape(-1,3)
    return V,grid(nu,nv,cv=True)
def loft(st,nu=48,nv=56,tail=.35,cap=True):
    """st: ro'yxat (pos_span, LE(z,y), TE(z,y), qalinlik) -> yopiq qanot. qaytaradi span, z, y"""
    st=np.array(st,float);s=np.r_[0,np.cumsum(np.hypot(np.diff(st[:,0]),np.diff(st[:,1]-st[:,3])*.5))];s/=s[-1];t=np.linspace(0,1,nu)
    sp,lz,ly,tz,ty,th=[I(s,st[:,k])(t)[:,None] for k in range(6)]
    a=np.linspace(0,2*np.pi,nv,endpoint=False);c=.5+.5*np.cos(a);sn=np.sin(a) # c=1 LE
    prof=np.abs(sn)**.9*np.sign(sn)*(tail+(1-tail)*c**.55)
    z=tz+(lz-tz)*c;y=ty+(ly-ty)*c+.5*th*prof
    return np.repeat(sp,nv,1),z,y
def wing(p,sd):
    k=lambda x:np.clip((x-.25)/.72,0,1)
    S=[]
    for x,le,te,yc,th in[(.10,.36,-.29,-.178,.100),(.22,.56,-.24,-.174,.116),(.31,.625,-.20,-.170,.120),(.45,.600,-.12,-.163,.114),(.55,.552,-.06,-.155,.110),(.65,.513,.003,-.143,.106),(.75,.477,.058,-.130,.102),(.85,.443,.104,-.111,.096),(.92,.412,.145,-.092,.086),(.96,.370,.190,-.080,.070),(.978,.318,.240,-.074,.040),(.981,.282,.276,-.073,.003)]:
        c=(le+te)/2;yy=yc+(p['wy']+(p['rw'] if sd>0 else 0))*k(x);S.append((x+(p['wx']+(p['rx'] if sd>0 else 0))*k(x),le+p['wz']*k(x),yy+.13*(le-c),te+p['wz']*k(x),yy-.13*(c-te),th))
    x,z,y=loft(S);V=np.stack([x*sd,y,z],-1).reshape(-1,3);F=grid(*x.shape,cv=True);return V,F[:,::-sd]
def stab(p,sd):
    S=[]
    for x,le,te,yc,th in[(.05,-.22,-.72,-.270,.085),(.20,-.27,-.71,-.280,.080),(.32,-.33,-.69,-.290,.075),(.42,-.395,-.672,-.297,.066),(.50,-.455,-.640,-.303,.054),(.54,-.50,-.605,-.306,.036),(.552,-.548,-.556,-.307,.003)]:
        k=x/.552;S.append((x+p['sx']*k,le+p['sz'],yc+p['sy']*k+.14*(le-te)/2,te+p['sz'],yc+p['sy']*k-.14*(le-te)/2,th))
    x,z,y=loft(S,36,48);V=np.stack([x*sd,y,z],-1).reshape(-1,3);F=grid(*x.shape,cv=True);return V,F[:,::-sd]
def fin(p):
    S=[]
    for y,te,le,th in[(-.12,-.67,.18,.115),(0,-.705,.12,.108),(.10,-.745,.03,.100),(.20,-.785,-.16,.096),(.30,-.822,-.335,.092),(.37,-.838,-.45,.086),(.41,-.822,-.515,.070),(.428,-.79,-.57,.045),(.433,-.71,-.70,.003)]:
        k=np.clip(y/.43,0,1);S.append((y+p['fy']*k,le+(p['fz']+p['fl'])*k,0,te+p['fz']*k,0,th))
    y,z,x=loft(S,44,48,tail=.6);V=np.stack([x,y,z],-1).reshape(-1,3);F=grid(*x.shape,cv=True);return V,F
def lathe(pr,nv=72):
    pr=np.array(pr,float);a=np.linspace(0,2*np.pi,nv,endpoint=False);V=np.stack([pr[:,1:2]*np.cos(a),pr[:,1:2]*np.sin(a),np.repeat(pr[:,:1],nv,1)],-1).reshape(-1,3);return V,grid(len(pr),nv,cv=True)
def spl(pts,n):
    pts=np.array(pts,float);s=np.r_[0,np.cumsum(np.hypot(*np.diff(pts,axis=0).T))];t=np.linspace(0,s[-1],n);from scipy.interpolate import CubicSpline as C;return np.c_[PI(s,pts[:,0])(t),PI(s,pts[:,1])(t)]
def engine(p,sd):
    r=1+p['er'];o=np.array([sd*(.420+p['ex']),-.285+p['ey'],p['ez']])
    cowl=spl([(.350,.101),(.355,.110),(.375,.118),(.43,.128),(.54,.135),(.62,.134),(.665,.127),(.686,.115),(.690,.106),(.684,.098),(.665,.093),(.62,.092),(.585,.092)],46)
    cone=spl([(.09,.0005),(.096,.014),(.125,.036),(.19,.064),(.255,.086),(.32,.097),(.375,.100)],20)
    hub=spl([(.585,.036),(.62,.034),(.645,.024),(.655,.012),(.657,.0005)],14);disc=spl([(.592,.094),(.592,.02)],4)
    for q in(cowl,cone):q[:,0]=np.where(q[:,0]<.5,.5-(.5-q[:,0])*(1+p['el']),q[:,0])
    cp,sp_=np.cos(p['ep']),np.sin(p['ep']);T=lambda V:(V-[0,0,.62])@np.array([[1,0,0],[0,cp,sp_],[0,-sp_,cp]]).T+[0,0,.62]+o
    out=[]
    for n,q in(('cowl',cowl),('cone',cone),('hub',hub),('disc',disc)):
        V,F=lathe(q*[1,r]);out.append((n,T(V),F))
    # parraklar
    BV=[];BF=[];nb_=14
    for k in range(nb_):
        a=2*np.pi*k/nb_;u=np.linspace(.03,.090,6)*r;w=np.linspace(-1,1,4);U,Wd=np.meshgrid(u,w,indexing='ij');an=a+Wd*(.16+.02*U/.09)+(U-.03)*4.5;zz=.606+Wd*.012;BF.append(grid(6,4)+24*k);BV.append(np.stack([U*np.cos(an),U*np.sin(an),zz],-1).reshape(-1,3))
    out.append(('fan',T(np.concatenate(BV)),np.concatenate(BF)));return out,o
def build(p=None,**k):
    p={**P0,**(p or {}),**k};d={'fus':fus(p)}
    for sd,s in((-1,'L'),(1,'R')):
        d['wing'+s]=wing(p,sd);d['stab'+s]=stab(p,sd);e,o=engine(p,sd)
        for n,V,F in e:d[n+s]=(V,F)
    d['fin']=fin(p);return d
def cat(d):
    V=[];F=[];o=0
    for v,f in d.values():V.append(v);F.append(f+o);o+=len(v)
    return np.concatenate(V),np.concatenate(F)
def outward(V,F):
    a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]];return (a*np.cross(b,c)).sum()/6
if __name__=='__main__':
    for n,(v,f) in build().items():print(n,len(v),round(outward(v-v.mean(0),f),4))
