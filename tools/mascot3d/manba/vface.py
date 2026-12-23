from faces import *
BOX=(1080,360,1900,1100);im=load('v',BOX);T=13.
E1=(1300,700);E2=(1716,796);M=lambda P,b=2.:poly_mask(P,BOX,b)
# --- asl belgilar niqobi
mE1=[(1122,560),(1200,520),(1320,520),(1420,590),(1432,700),(1410,790),(1330,825),(1240,790),(1170,740),(1135,650)]
mE2=[(1585,740),(1620,680),(1700,655),(1790,690),(1828,740),(1850,790),(1830,860),(1790,915),(1710,935),(1640,905),(1592,840)]
mB1=[(1258,452),(1300,405),(1360,395),(1430,425),(1445,462),(1360,470)];mB2=[(1690,505),(1730,500),(1800,560),(1818,630),(1790,632),(1740,580),(1698,560)]
mM=[(1362,848),(1395,868),(1440,890),(1500,880),(1545,915),(1595,905),(1580,950),(1540,1010),(1480,1040),(1420,1020),(1380,960)]
F={k:(im,M(p,3.)) for k,p in dict(E1=mE1,E2=mE2,B1=mB1,B2=mB2,M=mM).items()}
hole=np.zeros(im.shape[:2],bool)
for k,(c,a) in F.items():hole|=a>.03
hole=N.binary_dilation(hole,iterations=11);nose=M([(1455,800),(1500,790),(1555,805),(1545,850),(1505,875),(1470,850)],1.)>.4
clean=inpaint(im,hole&~nose,(im.min(2)<150)|nose)
D=(22,14,48);LINE=(70,48,120);rt=lambda c,P:(lambda t:np.array(c)+np.asarray(P,float)@np.array([[np.cos(t),np.sin(t)],[-np.sin(t),np.cos(t)]]))(np.radians(T))
def happy(L,e,k=1.,sx=1.):
    c=(e[0],e[1]+14);P=bez(*rt(c,[(-104*sx,34),(-62*sx,-62),(58*sx,-66),(100*sx,30)]));L.poly(stroke(P,[7,20,25,24,18,7]),D)
    o=-1 if e is E1 else 1 # tashqi kiprik
    for a,b in(((92,18),(134,-10)),((82,2),(118,-34)),((66,-14),(92,-50))):
        p=rt(c,[(o*a[0]*sx,a[1]),(o*(a[0]+b[0])/2*sx,(a[1]+b[1])/2+6),(o*b[0]*sx,b[1])]);L.poly(stroke(bez(*p),[11,8,2]),D)
def closed(L,e,sx=1.):
    c=(e[0],e[1]+30);P=bez(*rt(c,[(-100*sx,-14),(-55*sx,52),(55*sx,52),(100*sx,-14)]));L.poly(stroke(P,[7,19,23,19,7]),D);o=-1 if e is E1 else 1
    for a,b in(((90,2),(130,18)),((72,18),(106,44)),((48,28),(70,62))):L.poly(stroke(bez(*rt(c,[(o*a[0]*sx,a[1]),(o*b[0]*sx,b[1])])),[11,2]),D)
def half(L,e,P0,f):
    """yarim yumuq: asl ko'z + qovoq"""
    L.patch(P0);sx=1. if e is E1 else .82;c=(e[0],e[1]-6);x0,y0,x1,y1=BOX;Y,X=np.mgrid[y0:y1,x0:x1];t=np.radians(T);u=(X-c[0])*np.cos(t)+(Y-c[1])*np.sin(t);v=-(X-c[0])*np.sin(t)+(Y-c[1])*np.cos(t);lid=v<f+10*(1-np.minimum((u/(110*sx))**2,.7))
    m=N.gaussian_filter(lid*1.,2)*np.clip(P0[1]*1.3,0,1);sk=clean-np.array([26,30,8])*np.clip((v+90)/140,0,1)[...,None];L.over(sk,m)
    P=bez(*rt(c,[(-120*sx,f-12),(-50*sx,f+14),(50*sx,f+14),(114*sx,f-12)]));L.poly(stroke(P,[6,18,20,18,6]),D);P=bez(*rt(c,[(-104*sx,-46),(-60*sx,-112),(60*sx,-112),(102*sx,-46)]));L.poly(stroke(P,[2,6,6,2]),(150,128,205),1.5,.8)
MC=(1484,900)
def omega(L,w=10,k=1.):
    P=np.r_[bez(*rt(MC,[(-104*k,-22),(-96*k,30),(-18,34),(6,-14)]),n=30),bez(*rt(MC,[(6,-14),(20,30),(92*k,28),(100*k,-30)]),n=30)];L.poly(stroke(P,[4,w,w,w,w,4]),LINE)
def cavity(L,P,tg,c0=(92,8,34),c1=(120,14,40)):
    L.poly(stroke(np.r_[P,P[:1]],[6]),(120,60,120),2.,.6);L.grad(P,c0,c1,(1480,870),(1470,1030));m=poly_mask(P,BOX);x0,y0,x1,y1=BOX;L.over(np.array((240,78,122.)),poly_mask(tg,BOX,2.)*m);return L
def m_small(L):
    P=np.r_[bez(*rt(MC,[(-52,14),(-30,28),(-10,18),(6,2)]),n=20),bez(*rt(MC,[(6,2),(20,18),(40,24),(56,8)]),n=20),bez(*rt(MC,[(56,8),(46,80),(-34,84),(-52,14)]),n=30)];cavity(L,P,ell(*rt(MC,[(4,70)])[0],34,26,T));omega(L,8,.86)
def m_O(L):
    P=ell(*rt(MC,[(4,58)])[0],36,52,T);cavity(L,P,ell(*rt(MC,[(4,104)])[0],30,26,T));P=np.r_[bez(*rt(MC,[(-46,-10),(-36,8),(-14,6),(6,-10)]),n=20),bez(*rt(MC,[(6,-10),(20,6),(40,6),(50,-12)]),n=20)];L.poly(stroke(P,[3,7,7,7,3]),LINE)
def m_frown(L,k=1.):
    P=bez(*rt(MC,[(-52*k,46),(-24*k,6),(28*k,6),(56*k,44)]));L.poly(stroke(P,[4,11,13,11,4]),(96,30,72));L.poly(stroke(bez(*rt(MC,[(4,-22),(4,14)])),[5,5]),LINE,1.2,.7)
def m_hm(L):
    P=np.r_[bez(*rt(MC,[(-44,34),(-26,14),(-6,22),(6,4)]),n=20),bez(*rt(MC,[(6,4),(18,22),(38,30),(54,14)]),n=20)];L.poly(stroke(P,[4,10,10,10,4]),(100,36,84));L.poly(stroke(bez(*rt(MC,[(-16,40),(4,50),(26,40)])),[3,7,3]),(214,84,130),1.5,.8)
def brows(L,mode):
    k=dict(n=((0,0),0,(0,0),0),up=((4,-16),0,(8,-12),0),sad=((14,-6),-30,(-22,-4),26),hm=((0,6),6,(4,-16),-6),low=((6,16),8,(-4,16),-8),soft=((8,-2),-14,(-10,0),10))[mode];L.patch(F['B1'],k[0],k[1],piv=(1350,435));L.patch(F['B2'],k[2],k[3],piv=(1755,565))
def face(name):
    L=Layer(BOX);o1=lambda:L.patch(F['E1']);o2=lambda:L.patch(F['E2']);h1=lambda:happy(L,E1);h2=lambda:happy(L,E2,sx=.80);om=lambda:L.patch(F['M'])
    big=lambda:L.patch(F['M'],(0,4),0,(1.12,1.14),piv=(1484,880))
    R=dict(salom=('n',o1,o2,om),xursand=('up',h1,h2,big),sevgi=('n',h1,h2,lambda:m_small(L)),oylash=('hm',o1,o2,lambda:m_hm(L)),oqish=('low',lambda:half(L,E1,F['E1'],14),lambda:half(L,E2,F['E2'],14),lambda:omega(L)),xafa=('sad',o1,o2,lambda:m_frown(L)),uxlash=('soft',lambda:closed(L,E1),lambda:closed(L,E2,.80),lambda:omega(L)),galaba=('up',h1,h2,big),
      qiziqish=('up',o1,o2,lambda:m_hm(L)),hayrat=('up',lambda:L.patch(F['E1'],(0,0),0,(1.05,1.07),piv=E1),lambda:L.patch(F['E2'],(0,0),0,(1.04,1.07),piv=E2),lambda:m_O(L)),tinglash=('n',h1,o2,lambda:m_small(L)),motivatsiya=('up',h1,o2,om),blink=('n',lambda:closed(L,E1),lambda:closed(L,E2,.80),lambda:0))[name]
    brows(L,R[0]);[f() for f in R[1:]];return L.rgba()
NAMES='salom xursand sevgi oylash oqish xafa uxlash galaba qiziqish hayrat tinglash motivatsiya blink'.split()
if __name__=='__main__':
    full=np.asarray(Image.open('v_hi.png')).copy();full[BOX[1]:BOX[3],BOX[0]:BOX[2],:3]=clean.clip(0,255);Image.fromarray(full).save('v_clean.png');out={}
    W=Image.new('RGB',(4*410,4*370))
    for i,n in enumerate(NAMES):
        r=face(n);out[n]=r;b=Image.fromarray(clean.clip(0,255).astype('uint8'));b.paste(Image.fromarray(r),(0,0),Image.fromarray(r));W.paste(b.resize((410,370)),(i%4*410,i//4*370))
    W.save('p.png');np.savez_compressed('v_faces.npz',**out)
