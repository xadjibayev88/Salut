"""Safar: qismlar, 12 emotsiya, buyumlar. Samolyotligicha qoladi: faqat qanot egiladi, korpus og'adi, parrak aylanadi."""
import numpy as np,os
from kit import *
HERE=os.path.dirname(os.path.abspath(__file__));Q=np.load(HERE+'/s_fit.npy')[:7];M=R.from_euler('xyz',Q[:3]);Mi=M.inv();G=np.load(HERE+'/s_geo.npz')
hub=lambda s:G['hub'+s+'_V'].reshape(-1,3).mean(0)
J=[('root','',(0,-.08,.12)),('body','root',(0,-.08,.12)),('wL1','body',(-.20,-.13,.15)),('wL2','wL1',(-.52,-.12,.18)),('wR1','body',(.20,-.13,.15)),('wR2','wR1',(.52,-.10,.20)),('eL','body',(-.36,-.18,.3)),('eR','body',(.36,-.18,.32)),('fL','eL',hub('L')),('fR','eR',hub('R')),('fin','body',(0,.05,-.4)),('sL','body',(-.08,-.27,-.45)),('sR','body',(.08,-.27,-.45))]
RIG=Rig(J)
def ax(s):c=G['cone'+s+'_V'].reshape(-1,3)[:72].mean(0);d=hub(s)-c;return d/np.linalg.norm(d)
AXF=dict(L=ax('L'),R=ax('R'))
def weights(n,V):
    W=np.zeros((len(V),len(J)));i=RIG.i
    if n[:4]=='wing':
        s=n[4];x=np.abs(V[:,0]);a=ss(.17,.34,x);b=ss(.42,.80,x);W[:,i['body']]=1-a;W[:,i['w'+s+'1']]=a*(1-b);W[:,i['w'+s+'2']]=a*b
    else:W[:,i[dict(fus='body',fin='fin').get(n) or dict(stab='s',cowl='e',cone='e',disc='e',hub='f',fan='f')[n[:-1]]+n[-1]]]=1
    return W
C=lambda r:Mi*r*M            # kamera o'qlarida burish
def at(u,v,z=.5):            # rasmdagi (u,v) nuqtaga, z — kameraga yaqinlik
    k=1-Q[3]*z;return Mi.apply([(u-.5-Q[4])*k/Q[6],-(v-.5-Q[5])*k/Q[6],z])
S=lambda t,k=1,p=0.:np.sin(2*np.pi*(k*t+p))
def pose(name,t):
    b=S(t);r={'root':C(E(0,0,.8*b))};T={'root':Mi.apply([0,.012*b,0])};P=[];up=lambda l,r_,f=1:(r.__setitem__('wL1',E(0,0,-l)),r.__setitem__('wL2',E(0,0,-l*.7*f)),r.__setitem__('wR1',E(0,0,r_)),r.__setitem__('wR2',E(0,0,r_*.7*f)))
    up(1.5*b,1.5*b);spin=2;rc=lambda x,y,z:r.__setitem__('root',C(E(x,y,z)));mv=lambda x,y,z=0:T.__setitem__('root',Mi.apply([x,y,z]))
    if name=='salom':w=np.clip(np.sin(np.pi*t)*1.6,0,1);up(10*w+9*w*S(t,3),2+2*b);rc(0,0,2.5*w*S(t,1.))
    elif name=='xursand':f=S(t,2);up(24+7*f,22+7*f);mv(0,.03*abs(S(t,1)));rc(-2,0,-2+3*b)
    elif name=='hayajon':f=S(t,3);up(28+8*f,26+8*f);mv(0,.05*abs(S(t,2)));rc(-3,0,4*b);spin=4;P=[('conf%d'%i,None,None,None,1.) for i in range(26)]
    elif name=='oylash':up(16+b,-10-b);rc(2,-4+2*b,-13+1.5*b);spin=1
    elif name=='qidirish':x=.05*S(t,1);up(4+2*b,2+2*b);rc(1,-3+5*S(t,1),1);P=[('mag','root',at(.875+.4*x,.40+.012*S(t,2),.95),Mi*E(0,0,-14+5*b),1.)]
    elif name=='hayrat':s=ss(0,.12,t)*(1-ss(.88,1,t));up(24*s+2*S(t,2),24*s+2*S(t,2));rc(-5*s,0,0);mv(0,.05*np.sin(np.pi*np.clip(t/.2,0,1)));k=ss(.02,.14,t)*(1-ss(.9,1,t));P=[('ex','root',at(.33,.13-.01*S(t,2),.3),Mi*E(0,0,14),1.15*k),('ex','root',at(.22,.21-.01*S(t,2),.3),Mi*E(0,0,34),.85*k)]
    elif name=='xafa':up(-11+b,-13+b);rc(7+b,0,-3);mv(0,-.03+.008*b);spin=1
    elif name=='uxlash':
        up(-5+b,-6+b);rc(6+1.2*b,0,-6);mv(0,.05+.012*b);spin=0;P=[('cloud',None,at(.47,.80,-.02),Mi,1.12)]
        for i in range(3):u=(t+i/3)%1;P.append(('z',None,at(.80+.05*np.sin(6*u)+.05*u,.22-.17*u,.5),Mi*E(0,0,-8+10*np.sin(5*u)),(.5+.7*u)*ss(0,.15,u)*(1-ss(.8,1,u))))
    elif name=='parvoz':up(3+2*b,3+2*b);rc(-4,0,5+2*b);mv(.02*b,.03+.02*S(t,1,.25));spin=6;P=[('sw',None,at(.36,.70,-.1),Mi*E(-64,0,10)*E(0,0,14*S(t,1)),1.12+.04*S(t,2)),('sw2',None,at(.36,.70,-.1),Mi*E(-64,0,10)*E(0,0,14*S(t,1)),1.12+.04*S(t,2))]
    elif name=='galaba':f=abs(S(t,1));up(6+4*b,20+4*b);mv(0,.04*f);rc(-2,0,3*b);P=[('cup','root',at(.90,.27-.012*S(t,2),.75),Mi*E(6,0,-8+4*b),1.)]+[('spark%d'%i,None,at(x,y,.6),Mi*E(0,0,50*S(t,1,i/3)),.4+.25*S(t,2,i/3)) for i,(x,y) in enumerate(((.70,.12),(.97,.52),(.30,.14)))]
    elif name=='xavfsizlik':rc(0,0,1.5*b);P=[('cap','body',(-.005,.232,.33),E(-15,0,3),1.)]
    elif name=='sayohat':up(3+2*b,3+2*b);rc(0,0,2*b);P=[('bag','root',at(.225,.755,.45),Mi*E(0,-14,4*S(t,1,.2)),1.15)]
    for s in 'LR':r['f'+s]=R.from_rotvec(AXF[s]*2*np.pi*round(spin*DUR[name])*t) if spin else R.identity()
    return r,T,P
def solve(name,t):return pose(name,t)
def rbox(w,h,d,k=5.,n=26):
    V,F=sphere((0,0,0),1.,n);s=np.sign(V)*np.abs(V)**(2/k);m=(np.abs(V)**1).max(1);U=V/((np.abs(V)**k).sum(1)**(1/k))[:,None];return U*np.array([w,h,d])/2,F
def torus(r,a,n=64,m=16,sc=(1,1)):
    t=np.linspace(0,2*np.pi,n+1);return tube(np.c_[r*np.cos(t)*sc[0],r*np.sin(t)*sc[1],0*t],a,m)
def mag():
    ring=lit(*torus(.135,.017),(34,36,120),.7,.6);r2=lit(*torus(.128,.009),(150,200,255),.85,.4);v,f=sphere((0,0,0),1,20);v=v*[.128,.128,.012];ln=lit(v,f,np.array([90,190,250.])+np.clip((v[:,1:2]-v[:,:1])/.18,-1,1)*np.array([45,40,5]),.92,.3);g=tf(lit(*sphere((0,0,0),1,10),(225,245,255),1,0),1);g=(g[0]*[.016,.038,.004]+[-.06,.06,.012],g[1],g[2]);neck=lit(*tube([(0,-.145,0),(0,-.20,0)],.013),(150,160,215),.7,.5);h=lit(*tube([(0,-.19,0),(0,-.20,0),(0,-.25,0),(0,-.37,0),(0,-.40,0)],[.014,.022,.025,.027,.016],16),(40,36,110),.65,.5);return join(ln,ring,r2,g,neck,h)
def cup():
    g=(255,184,66);b=lit(*lathe([(0,-.02),(.03,-.02),(.07,.0),(.105,.05),(.120,.12),(.125,.185),(.137,.20),(.137,.212),(.118,.212),(.110,.19),(.09,.08),(0,.05)],48),g,.5,.7);st=lit(*lathe([(0,-.16),(.055,-.16),(.055,-.135),(.028,-.115),(.018,-.08),(.034,-.062),(.034,-.05),(.018,-.035),(.03,-.015),(0,-.01)],40),g,.5,.7);bs=lit(*lathe([(0,-.225),(.085,-.225),(.088,-.215),(.078,-.165),(.07,-.158),(0,-.158)],40),(58,42,72),.6,.4);H=[]
    for s in(-1,1):t=np.linspace(0,1,24);P=np.c_[s*(.112+.085*np.sin(np.pi*t)**.8),.175-.125*t+.012*np.sin(np.pi*2*t),0*t];H.append(lit(*tube(P,.0125),g,.5,.7))
    return join(b,st,bs,*H,tf(star(.045,(255,224,130)),1,None,(0,.115,.122)))
def cap():
    nv=(30,24,92);cr=lathe([(.0,.150),(.08,.152),(.17,.140),(.235,.108),(.252,.082),(.240,.062),(.195,.030),(.186,.0),(.186,-.035),(.0,-.035)],64);V=cr[0].copy();k=np.clip(V[:,1]/.15,0,1);V[:,1]+=k*(.10*V[:,2]/.25+.02);crown=lit(V,cr[1],nv,.62,.35);gb=lit(*lathe([(.184,-.012),(.1905,-.010),(.1905,.016),(.184,.018)],64),(245,176,64),.6,.6);dk=lit(*lathe([(.183,-.04),(.1895,-.038),(.1895,-.011),(.183,-.01)],64),(18,14,62),.7,.3)
    a=np.linspace(-1.12,1.12,40);r=np.linspace(0,1,10);P=[];n=len(a)
    for o in(0,.012):
        for q in r:P+=[((.183+.115*q*np.cos(x*.92)**.7)*np.sin(x),-.022-.055*q**1.4*np.cos(x)+o,(.183+.115*q*np.cos(x*.92)**.7)*np.cos(x)) for x in a]
    F=[]
    for s in(0,1):
        for i in range(9):
            for j in range(n-1):p=s*10*n+i*n+j;t=[(p,p+1,p+n),(p+1,p+n+1,p+n)];F+=t if s==0 else [z[::-1] for z in t]
    for j in range(n-1):p=9*n+j;F+=[(p,p+1,p+10*n),(p+1,p+1+10*n,p+10*n)]
    pk=lit(np.array(P),np.array(F)[:,::-1],(24,18,78),.62,.7);w=[]
    for s in(-1,1):t=np.linspace(0,1,16);w.append(lit(*tube(np.c_[s*(.008+.040*t),.004+.034*t-.0*t,.0*t+.004*np.sin(np.pi*t)],.0085*(1-.45*t)),(255,196,80),.65,.5))
    em=join(*w,lit(*sphere((0,.03,0),.0125,10),(255,206,96),.65,.5),lit(*sphere((0,.004,0),.012,10),(255,196,80),.65,.5));z0=E(-22,0,0);em=tf(em,1.35,z0,(0,.075,.236));return join(crown,gb,dk,pk,em)
def bag():
    o=(238,132,44);b=lit(*rbox(.33,.235,.12,7.),o,.6,.3);L=[b]
    for x in(-.10,.10):V,F=rbox(.030,.243,.128,9.);L.append(lit(V+[x,0,0],F,(196,92,30),.6,.3));V,F=rbox(.036,.034,.016,5.,12);L.append(lit(V+[x,.035,.066],F,(206,208,236),.7,.6))
    for sx in(-1,1):
        for sy in(-1,1):V,F=rbox(.045,.045,.126,4.,12);L.append(lit(V+[sx*.146,sy*.099,0],F,(120,56,40),.65,.3))
    t=np.linspace(0,np.pi,24);L.append(lit(*tube(np.c_[.062*np.cos(t),.115+.062*np.sin(t)**.75,0*t],.013),(122,48,40),.65,.4));return join(*L)
def cloud():
    r=np.random.default_rng(1);B=[(-.50,.0,.0,.17),(-.34,.05,.10,.20),(-.12,.04,.18,.22),(.12,.05,.18,.22),(.34,.06,.10,.21),(.52,.05,.0,.17),(-.25,-.10,.14,.18),(0,-.12,.2,.19),(.25,-.10,.14,.18),(-.42,-.09,.05,.15),(.43,-.07,.05,.15),(0,.05,-.12,.24),(-.3,.05,-.12,.2),(.3,.06,-.12,.2)];L=[]
    for x,y,z,s in B:V,F=sphere((x,y,z),s,26);k=np.clip((V[:,1:2]+.3)/.6,0,1);L.append((V,F,np.array([176,160,244.])*(1-k)+np.array([250,244,255.])*k))
    out=[]
    for V,F,c in L:out.append(lit(V,F,c,.88,.06))
    return join(*out)
def swoosh(r,w,a0,a1,c):
    t=np.linspace(0,1,90);a=a0+(a1-a0)*t;k=np.sin(np.pi*t**.7)**.8;P=np.c_[r*np.cos(a),r*np.sin(a),0*a];V,F=tube(P,w*np.maximum(k,.02),12);V[:,2]*=.35;cc=np.repeat(np.array(c)*(.82+.18*k[:,None]),12,0);return V,F,np.r_[cc,cc[:1],cc[-1:]].clip(0,255)
CONF=[]
def props():
    P=dict(mag=mag(),cup=cup(),cap=cap(),bag=bag(),cloud=cloud(),ex=glyph('!',.16,(200,240,255)),z=glyph('Z',.13),sw=swoosh(.50,.05,2.0,6.1,(110,225,255)),sw2=swoosh(.40,.022,2.6,5.7,(190,245,255)))
    for i,c in enumerate(((120,230,240),(255,205,70),(255,140,200))):P['spark%d'%i]=star(.08,c)
    for i,c in enumerate(confetti(26,6,(.04,.96))):P['conf%d'%i]=c[:3];CONF.append(c[3:])
    return P
def place(k,t,pl):
    j,p,ro,s=pl
    if k.startswith('conf'):x,a,ph=CONF[int(k[4:])];u=(t+ph)%1;z=-.45;return None,at(x+.02*np.sin(9*u+ph*6),.04+.84*u,z),Mi*E(a[0]+360*u,a[1]+360*u,a[2]),1.2*float(ss(0,.08,u)*(1-ss(.88,1,u)))
    return j,np.array(p),ro,s
NAMES='salom xursand hayajon oylash qidirish hayrat xafa uxlash parvoz galaba xavfsizlik sayohat'.split()
DUR=dict(salom=2.4,xursand=2.,hayajon=1.6,oylash=3.2,qidirish=3.2,hayrat=2.4,xafa=3.2,uxlash=3.6,parvoz=1.6,galaba=2.,xavfsizlik=3.,sayohat=2.4)
BLINK=set('salom oylash qidirish xafa xavfsizlik parvoz'.split())
