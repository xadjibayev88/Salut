"""Buyumlar va liboslar (V,F,rang 0..255). Vivi va Safar uchun umumiy."""
import feat # yo'l
import numpy as np
from kit import *
import safar as SF,vivi as VV
from safar import torus,rbox,mag,cup,cap,bag,cloud,swoosh
gold=(255,190,70)
def cyl(r0,r1,h,n=32,cap_=True,bev=.12):
    b=min(h,max(r0,r1))*bev;P=[(0,-h/2),(r0-b,-h/2),(r0,-h/2+b),(r1,h/2-b),(max(r1-b,1e-3),h/2),(0,h/2)];return lathe(P,n)
def book2():
    b=VV.book();return b
def openbook_page():return book2()
def mic():
    v,f=sphere((0,.115,0),.052,20);g=np.sin(v[:,0]*160)*np.sin(v[:,1]*160)*np.sin(v[:,2]*160);hd=lit(v,f,np.array([190,196,235.])+g[:,None]*np.array([30,30,20.]),.6,.5)
    return join(hd,tf(lit(*torus(.044,.010),(120,92,240),.7,.6),1,E(90,0,0),(0,.075,0)),lit(*lathe([(0,-.17),(.020,-.17),(.024,-.15),(.036,.06),(.040,.078),(0,.08)],28),(44,34,120),.6,.5),tf(lit(*sphere((0,0,0),.011,10),(70,225,255),.95,.2),1,None,(0,-.01,.031)))
def lens(w=.155,h=.125):
    a=np.linspace(0,2*np.pi,48,endpoint=False);s=np.sign;p=2/3.2;return np.c_[w*s(np.cos(a))*np.abs(np.cos(a))**p,h*s(np.sin(a))*np.abs(np.sin(a))**p*np.where(np.sin(a)<0,1.05,.9)]
def shades(gap=.36,k2=1.,y2=0.,z2=0.,rot2=0.,arm=.35,s=1.):
    """k2 — ikkinchi ko'z tomoni kichikligi (bosh burilgani uchun)"""
    O=[]
    for x,k,y,z in((-gap/2,s,0,0),(gap/2,k2*s,y2,z2)):
        L=lens()*k;V,F=puff(L,.035,.25,5);V[:,2]-=1.1*(V[:,0]/.16)**2*.018;g=np.clip(V[:,1:2]/.12*.5+.5,0,1);c=np.array([18,14,52.])*g+np.array([96,60,210.])*(1-g);b=np.exp(-((V[:,0]*.7+V[:,1]-.03)/.018)**2)*(V[:,2]>0);V2,F2=tube(np.r_[np.c_[L*1.03,np.zeros(48)],[np.r_[L[0]*1.03,0]]],.012,8)
        O+=[tf(lit(V,F,c+b[:,None]*110,.85,.35),1,None,(x,y,z)),tf(lit(V2,F2,(58,40,170),.7,.7),1,None,(x,y,z))]
    O.append(lit(*tube([(-gap/2+.14*s,.03,.01),(0,.055+y2/2,.03+z2/2),(gap/2-.14*k2*s,.03+y2,.01+z2)],.011,8),(58,40,170),.7,.6));return join(*O)
def gift():
    b=lit(*rbox(.30,.24,.30,9.),(108,84,246),.62,.3);l=lit(*[(lambda V,F:(V+[0,.145,0],F))(*rbox(.335,.07,.335,9.))][0],(128,104,255),.66,.35);R1=[lit(*[(lambda V,F:(V+[0,.02,0],F))(*rbox(*d,9.))][0],(255,130,205),.72,.3) for d in((.055,.325,.345),(.345,.325,.055))]
    B=[]
    for s in(-1,1):t=np.linspace(0,2*np.pi,40);P=np.c_[s*(.075-.075*np.cos(t)),.20+.055*np.sin(t)*(1-.35*np.cos(t)),.0*t];B.append(lit(*tube(P,.020,10),(255,130,205),.72,.3))
    return join(b,l,*R1,*B,lit(*sphere((0,.195,0),.030,12),(255,150,215),.72,.35))
def crown():
    n=60;a=np.linspace(0,2*np.pi,n,endpoint=False);H=.075+.075*np.abs(((a/(2*np.pi)*5)%1)-.5)*2;V=[];F=[]
    for r,yy in((.150,-.02*np.ones(n)),(.158,H),(.146,H),(.138,-.02*np.ones(n))):V.append(np.c_[r*np.cos(a),yy,r*np.sin(a)])
    for i in range(4):
        for j in range(n):p,q,r_,s=i*n+j,i*n+(j+1)%n,(i+1)%4*n+j,(i+1)%4*n+(j+1)%n;F+=[(p,r_,q),(q,r_,s)]
    O=[lit(np.concatenate(V),np.array(F),gold,.6,.6),tf(lit(*torus(.153,.013),(255,205,96),.62,.6),1,E(90,0,0),(0,-.015,0))]
    for i in range(5):t=2*np.pi*(i/5);O.append(lit(*sphere((.152*np.cos(t),.158,.152*np.sin(t)),.018,10),((255,120,200),(110,215,255))[i%2],.8,.5));t+=np.pi/5;O.append(lit(*sphere((.158*np.cos(t),.03,.158*np.sin(t)),.014,10),(150,110,255),.8,.5))
    return join(*O)
def gradcap():
    nv=(44,34,128);b=lit(*lathe([(0,-.06),(.150,-.06),(.158,-.05),(.150,.03),(0,.04)],44),nv,.62,.3);V,F=rbox(.42,.022,.42,14.);V=E(0,45,0).apply(V)+[0,.05,0];t=lit(V,F,(56,44,156),.66,.35);k=lit(*sphere((0,.066,0),.017,12),gold,.65,.5);T=lit(*tube([(0,.066,0),(.12,.066,.12),(.185,.055,.165),(.195,-.02,.172),(.195,-.07,.172)],.006,8),gold,.7,.4);d=lit(*lathe([(0,-.05),(.008,-.05),(.020,-.13),(0,-.13)],14),gold,.65,.4);return join(b,t,k,T,tf(d,1,None,(.195,-.03,.172)))
def partyhat():
    n=40;P=[(.0,.27),(.012,.262),(.128,-.015),(.120,-.02),(0,-.02)];V,F=lathe(P[::-1],n);an=np.arctan2(V[:,2],V[:,0]);s=(np.sin(an*2+V[:,1]*42)>0);c=np.where(s[:,None],(255,120,200),(120,92,246));hat=lathe([(0,-.02),(.12,-.02)]+[(.128*(1-u)+.010*u,-.015+.28*u) for u in np.linspace(0,1,22)]+[(0,.27)],n);V,F=hat;an=np.arctan2(V[:,2],V[:,0]);k=ss(-.25,.25,np.sin(an*3+V[:,1]*46))[:,None];return join(lit(V,F,np.array([255,120,200.])*k+np.array([112,86,246.])*(1-k),.7,.3),lit(*sphere((0,.275,0),.032,14),(255,214,90),.8,.2),tf(lit(*torus(.126,.012),(110,220,255),.75,.3),1,E(90,0,0),(0,-.015,0)))
def santa():
    P=np.array([(0,0,0),(.0,.09,-.005),(.03,.17,-.01),(.095,.215,-.01),(.165,.195,0),(.205,.13,.01)]);t=np.linspace(0,5,30);Q=np.stack([np.interp(t,range(6),P[:,k]) for k in range(3)],1);from scipy.ndimage import gaussian_filter1d as g;Q=g(Q,2.2,axis=0,mode='nearest');r=np.interp(t,[0,1,2,3,4,5],[.168,.140,.100,.066,.044,.028]);return join(lit(*tube(Q,r,28),(236,52,92),.66,.25),tf(lit(*torus(.166,.036),(248,244,255),.86,.05),1,E(90,0,0),(0,.0,0)),lit(*sphere(tuple(Q[-1]),.045,14),(250,246,255),.88,.05))
def explorer():
    a=lit(*lathe([(0,-.012),(.25,-.03),(.262,-.02),(.25,-.008),(.175,.012),(.170,.02),(.158,.09),(.13,.135),(.07,.15),(0,.148)],52),(226,184,128),.68,.15);b=lit(*lathe([(.172,.012),(.181,.016),(.175,.052),(.166,.05)],52),(98,62,180),.7,.3);return join(a,b)
def medal():
    O=[]
    for s in(-1,1):V,F=rbox(.05,.20,.012,8.);O.append(lit(E(0,0,-s*20).apply(V)+[s*.035,.13,0],F,((255,120,200),(112,86,246))[s>0],.72,.2))
    V,F=cyl(.085,.085,.03,40);V=E(90,0,0).apply(V);return join(*O,lit(V,F,gold,.62,.6),tf(star(.048,(255,226,140)),1,None,(0,0,.018)),tf(lit(*torus(.078,.009),(255,214,120),.62,.6),1,None,(0,0,.013)))
def hphones(w=.40):
    """Safar uchun quloqchin: yoy + ikki kosacha"""
    t=np.linspace(0,np.pi,40);O=[lit(*tube(np.c_[w*np.cos(t),w*.86*np.sin(t),0*t],.024,12),(52,40,150),.65,.5)]
    for s in(-1,1):V,F=cyl(.115,.105,.075,36,bev=.3);V=E(0,0,90).apply(V);O.append(lit(V+[s*(w-.005),-.02,0],F,(86,62,214),.65,.5));V,F=cyl(.085,.085,.03,32,bev=.3);V=E(0,0,90).apply(V);O.append(lit(V+[s*(w+.035),-.02,0],F,(70,220,255),.9,.4))
    return join(*O)
def drop(s=.05,c=(130,215,255)):
    t=np.linspace(0,np.pi,22);r=np.sin(t)*(1-.0*t);y=np.cos(t);r=r*np.where(y>0,(1-y)**.6,1);P=[(max(a,1e-4)*s*.72,b*s*(1.45 if b>0 else .8)) for a,b in zip(r,y)][::-1];return lit(*lathe(P,24),c,.86,.6)
def bulb():
    V,F=lathe([(0,-.05),(.035,-.05),(.045,-.02),(.085,.05),(.092,.09),(.078,.135),(.042,.165),(0,.172)],36);return join(lit(V,F,(255,222,96),.94,.5),lit(*lathe([(0,-.10),(.022,-.10),(.034,-.088),(.030,-.078),(.036,-.068),(.032,-.058),(.037,-.05),(0,-.048)],28),(130,120,210),.6,.6),*[lit(*tube([(np.cos(a)*.13,.085+np.sin(a)*.13,0),(np.cos(a)*.175,.085+np.sin(a)*.175,0)],.009,8),(255,230,130),.95,0) for a in np.radians([0,45,90,135,180])])
def gear(r=.10,c=(120,96,250)):
    n=9;O=[]
    for i in range(n):
        a=2*np.pi*i/n;d=np.pi/n
        for f,q in((-.55,.78),(-.36,1.),(.36,1.),(.55,.78)):O.append((r*q*np.cos(a+f*d),r*q*np.sin(a+f*d)))
    return join(lit(*puff(np.array(O),.045,.2,5),c,.7,.45),tf(lit(*torus(r*.40,.014),(190,176,255),.75,.4),1,None,(0,0,.018)),tf(lit(*puff(np.c_[np.cos(np.linspace(0,2*np.pi,24,endpoint=False)),np.sin(np.linspace(0,2*np.pi,24,endpoint=False))]*r*.36,.052,.1,3),(40,30,120),.8,.1),1))
def pillow():
    V,F=rbox(1.05,.20,.50,3.2,34);V[:,1]*=1-.25*np.exp(-(V[:,0]/.22)**2);g=np.clip(V[:,1:2]/.1*.5+.5,0,1);return lit(V,F,np.array([146,120,246.])*(1-g)+np.array([198,182,255.])*g,.84,.08)
def pointer():return join(lit(*tube([(0,-.30,0),(0,.30,0)],[.013,.008],12),(255,236,214),.75,.3),lit(*sphere((0,.31,0),.022,12),(255,110,190),.8,.4),lit(*tube([(0,-.31,0),(0,-.17,0)],.018,12),(74,54,196),.7,.4))
def tri():
    c=.0;P=[]
    for a in(90,210,330):
        q=np.array([np.cos(np.radians(a)),np.sin(np.radians(a))])*.115
        for b in np.linspace(-55,55,7):P.append(q+.035*np.array([np.cos(np.radians(a+b)),np.sin(np.radians(a+b))]))
    return join(lit(*puff(np.array(P),.05,.25,6),(255,190,64),.82,.3),tf(glyph('!',.085,(70,40,110)),1,None,(0,.012,.026)))
def badge(ok=True):
    a=np.linspace(0,2*np.pi,48,endpoint=False);b=lit(*puff(np.c_[np.cos(a),np.sin(a)]*.12,.05,.25,6),(56,214,150) if ok else (255,92,122),.82,.35);L=[[(-.055,0,.033),(-.015,-.042,.033),(.058,.045,.033)]] if ok else [[(-.042,-.042,.033),(.042,.042,.033)],[(-.042,.042,.033),(.042,-.042,.033)]];return join(b,*[lit(*tube(np.array(l),.0155,10),(255,255,255),.95,.1) for l in L],*[lit(*sphere(p,.0155,8),(255,255,255),.95,.1) for l in L for p in l])
def qmark(s=.13,c=(150,225,255)):
    t=np.linspace(np.radians(170),np.radians(-60),22);P=np.r_[np.c_[.30*np.cos(t),.30*np.sin(t)+.30,0*t],[(.02,-.10,0),(0,-.24,0)]]*s*1.3;return join(lit(*tube(P,.062*s*1.9,12),c,.85,.2),lit(*sphere(tuple(P[0]),.062*s*1.9,8),c,.85,.2),lit(*sphere(tuple(P[-1]),.062*s*1.9,8),c,.85,.2),lit(*sphere((0,-.47*s*1.3,0),.095*s*1.6,12),c,.85,.2))
def note(c=(255,140,214)):
    h=[];
    for x in(-.055,.055):v,f=sphere((0,0,0),1,14);h.append(lit(E(0,0,25).apply(v*[.036,.026,.020])+[x,-.075,0],f,c,.8,.35));h.append(lit(*tube([(x+.030,-.07,0),(x+.030,.085,0)],.0085,8),c,.8,.3))
    return join(*h,lit(*tube([(-.027,.085,0),(.087,.10,0)],.015,8),c,.8,.3))
def thumb():V,F=sphere((0,0,0),1,16);V=V*[.045,.085,.048];g=np.clip(V[:,1:2]/.085*.5+.5,0,1);return V,F,np.array([206,192,246.])*(1-g)+np.array([246,238,255.])*g
def arrow():return lit(*puff(np.array([(0,.13),(.11,.01),(.045,.01),(.045,-.11),(-.045,-.11),(-.045,.01),(-.11,.01)]),.05,.2,5),(90,230,255),.85,.3)
def dot(c):return lit(*sphere((0,0,0),.05,14),c,.86,.35)
def clapline():return lit(*tube([(0,0,0),(0,.075,0)],[.011,.005],8),(255,230,140),.95,0)
def props(c):
    v=c=='v';P=dict(heart=heart(.215),book=book2(),mag=mag(),cup=tf(cup(),.95),mic=mic(),gift=gift(),bulb=bulb(),gear=gear(),gear2=gear(.072,(70,205,250)),tri=tri(),ok=badge(True),err=badge(False),ex=glyph('!',.15,(200,240,255)),q=qmark(),z=glyph('Z',.14),note=note(),note2=note((110,220,255)),arrow=arrow(),drop=drop(),star=star(.16),spark=star(.09),spark2=star(.09,(255,140,200)),dot0=dot((150,110,255)),dot1=dot((90,150,255)),dot2=dot((80,225,255)),heart2=heart(.07),chiziq=clapline())
    if v:P.update(pillow=pillow(),pointer=pointer(),thumb=thumb())
    else:P.update(cloud=cloud(),sw=swoosh(.50,.05,2.0,6.1,(110,225,255)),sw2=swoosh(.40,.022,2.6,5.7,(190,245,255)),bag=bag())
    C=confetti(18,4 if v else 6,(-.72,1.2) if v else (.04,.96))
    for i,q in enumerate(C):P[f'conf{i}']=q[:3]
    return P,[q[3:] for q in C]
# libos: nom -> (mesh, suyak, joy, burilish, o'lcham)
def outfits(c,A):
    """A — Face: ko'z joyidan ko'zoynak o'rni olinadi"""
    m=A.m;e=A.pt(np.array([m.E1,m.E2],float),.075);d=e[1]-e[0];mid=e.mean(0);v=c=='v'
    # ko'zoynak o'qlari: x — ko'zlar orasi, z — kameraga
    fw=A.rot.apply([[0,0,1.]])[0];nx=d/np.linalg.norm(d);X=nx;Z=fw-(fw@X)*X;Z/=np.linalg.norm(Z);Y=np.cross(Z,X);Mg=R.from_matrix(np.c_[X,Y,Z]);D=np.linalg.norm(d)
    if v:
        top=(.27,.80,.30);tr=E(-10,6,-6);O=dict(kozoynak=(shades(D,.86,s=1.02),'head',mid,Mg,1.),qalpoq=(gradcap(),'head',(.285,.955,.36),E(6,-8,-7),1.3),toj=(crown(),'head',(.285,.885,.34),E(6,0,-7),1.2),bayram=(partyhat(),'head',(.29,.85,.33),E(-2,0,-9),1.12),qish=(santa(),'head',(.27,.855,.34),E(-4,0,-7),1.15),sayyoh=(explorer(),'head',(.285,.90,.36),E(10,0,-7),1.3),medal=(medal(),'chest',(.115,-.36,.62),E(-4,-8,0),1.))
    else:
        O=dict(kozoynak=(shades(D,.74,s=1.06),'body',mid,Mg,1.),kapitan=(cap(),'body',(-.005,.232,.33),E(-15,0,3),1.),qalpoq=(gradcap(),'body',(0,.27,.30),E(-14,-8,3),1.05),toj=(crown(),'body',(0,.27,.31),E(-14,0,3),1.08),bayram=(partyhat(),'body',(0,.265,.31),E(-14,0,6),1.12),qish=(santa(),'body',(0,.245,.31),E(-14,0,3),1.2),sayyoh=(explorer(),'body',(0,.265,.30),E(-14,0,3),1.1),medal=(medal(),'body',SF.at(.60,.665,.93),SF.Mi*E(0,0,4),.95),quloqchin=(hphones(.44),'body',(0,.0,.46),E(-14,0,0),1.))
    return O
if __name__=='__main__':
    for c in 'vs':
        P,_=props(c);print(c,len(P),sum(len(p[1]) for p in P.values()),'uchb')
