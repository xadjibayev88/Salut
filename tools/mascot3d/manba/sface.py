from faces import *
BOX=(1080,540,1860,1240);im=load('s',BOX);T=-13.
E1=(1302,922);E2=(1652,836);M=lambda P,b=2.:poly_mask(P,BOX,b)
mE1=ell(1302,920,140,134,0);mE2=ell(1655,834,92,122,-18)
mB1=[(1166,826),(1178,770),(1220,730),(1290,712),(1328,722),(1322,748),(1260,762),(1210,796),(1184,828)];mB2=[(1500,706),(1502,682),(1530,668),(1580,672),(1628,694),(1622,712),(1570,706),(1530,722)]
mM=[(1456,1018),(1480,1012),(1550,1012),(1610,992),(1650,968),(1666,975),(1664,1040),(1640,1110),(1600,1150),(1550,1156),(1500,1124),(1470,1070)]
F={k:(im,M(p,2.5)) for k,p in dict(E1=mE1,E2=mE2,B1=mB1,B2=mB2,M=mM).items()}
hole=np.zeros(im.shape[:2],bool)
for k,(c,a) in F.items():hole|=a>.03
hole=N.binary_dilation(hole,iterations=9);al=np.asarray(Image.open('s_hi.png'))[BOX[1]:BOX[3],BOX[0]:BOX[2],3]
clean=inpaint(im,hole,(im.min(2)<130)|(al<250))
D=(20,16,70);t0=np.radians(T);rt=lambda c,P:np.array(c)+np.asarray(P,float)@np.array([[np.cos(t0),np.sin(t0)],[-np.sin(t0),np.cos(t0)]])
sx=lambda e:1. if e is E1 else .66
def happy(L,e):
    k=sx(e);P=bez(*rt((e[0],e[1]+20),[(-112*k,36),(-66*k,-70),(66*k,-70),(112*k,36)]));L.poly(stroke(P,[8,24,30,24,8]),D)
def closed(L,e):
    k=sx(e);P=bez(*rt((e[0],e[1]+26),[(-108*k,-16),(-58*k,50),(58*k,50),(108*k,-16)]));L.poly(stroke(P,[7,22,26,22,7]),D)
def half(L,e,P0,f=8):
    L.patch(P0);k=sx(e);x0,y0,x1,y1=BOX;Y,X=np.mgrid[y0:y1,x0:x1];u=(X-e[0])*np.cos(t0)+(Y-e[1])*np.sin(t0);v=-(X-e[0])*np.sin(t0)+(Y-e[1])*np.cos(t0);lid=v<f+12*(1-np.minimum((u/(125*k))**2,1.4));m=N.gaussian_filter(lid*1.,2)*np.clip(P0[1]*1.3,0,1);L.over(clean-np.array([24,26,8])*np.clip((v+100)/150,0,1)[...,None],m);P=bez(*rt(e,[(-134*k,f-10),(-55*k,f+18),(55*k,f+18),(130*k,f-10)]));L.poly(stroke(P,[7,20,22,20,7]),D)
MC=(1562,1040);MT=np.radians(-15)
rm=lambda P:np.array(MC)+np.asarray(P,float)@np.array([[np.cos(MT),np.sin(MT)],[-np.sin(MT),np.cos(MT)]])
def cavity(L,P,tg):
    L.poly(stroke(np.r_[P,P[:1]],[8]),(120,90,190),2.5,.55);L.grad(P,(70,4,34),(110,10,44),(1550,1000),(1560,1130));L.over(np.array((226,60,112.)),M(tg)*poly_mask(P,BOX))
def m_small(L):
    P=np.r_[bez(*rm([(-62,-18),(-30,4),(30,4),(64,-26)])),bez(*rm([(64,-26),(56,66),(-44,70),(-62,-18)]))];cavity(L,P,ell(*rm([(0,58)])[0],36,30,-15))
def m_O(L):
    P=ell(*rm([(0,22)])[0],44,58,-15);cavity(L,P,ell(*rm([(0,72)])[0],38,30,-15))
def m_frown(L,k=1.):L.poly(stroke(bez(*rm([(-52*k,34),(-26*k,-14),(26*k,-14),(52*k,30)])),[6,14,17,14,6]),(74,22,84))
def m_hm(L):L.poly(stroke(bez(*rm([(-46,14),(-20,-14),(14,26),(48,-6)])),[6,13,14,13,6]),(74,22,84))
def m_smile(L):L.poly(stroke(bez(*rm([(-64,-8),(-30,36),(30,36),(64,-14)])),[6,14,17,14,6]),(74,22,84))
def brows(L,mode):
    k=dict(n=((0,0),0,(0,0),0),up=((0,-16),0,(0,-12),0),sad=((10,6),-24,(-12,0),26),hm=((0,8),6,(2,-16),-4),low=((6,14),12,(-2,12),-10),soft=((4,4),-10,(-6,2),12))[mode];L.patch(F['B1'],k[0],k[1],piv=(1250,765));L.patch(F['B2'],k[2],k[3],piv=(1565,692))
def face(name):
    L=Layer(BOX);o1=lambda:L.patch(F['E1']);o2=lambda:L.patch(F['E2']);h1=lambda:happy(L,E1);h2=lambda:happy(L,E2);om=lambda:L.patch(F['M']);big=lambda:L.patch(F['M'],(-2,4),0,(1.1,1.13),piv=(1560,1010))
    R=dict(salom=('n',o1,o2,om),xursand=('up',h1,o2,big),hayajon=('up',h1,h2,big),oylash=('hm',o1,o2,lambda:m_frown(L,.8)),qidirish=('up',o1,o2,lambda:m_hm(L)),hayrat=('up',lambda:L.patch(F['E1'],(0,0),0,(1.05,1.06),piv=E1),lambda:L.patch(F['E2'],(0,0),0,(1.04,1.06),piv=E2),lambda:m_O(L)),xafa=('sad',o1,o2,lambda:m_frown(L)),uxlash=('soft',lambda:closed(L,E1),lambda:closed(L,E2),lambda:m_smile(L)),
      parvoz=('low',o1,o2,om),galaba=('up',o1,o2,big),xavfsizlik=('n',o1,o2,lambda:m_small(L)),sayohat=('n',h1,o2,lambda:m_small(L)),blink=('n',lambda:closed(L,E1),lambda:closed(L,E2),lambda:0))[name]
    brows(L,R[0]);[f() for f in R[1:]];return L.rgba()
NAMES='salom xursand hayajon oylash qidirish hayrat xafa uxlash parvoz galaba xavfsizlik sayohat blink'.split()
if __name__=='__main__':
    full=np.asarray(Image.open('s_hi.png')).copy();full[BOX[1]:BOX[3],BOX[0]:BOX[2],:3]=clean.clip(0,255);Image.fromarray(full).save('s_clean.png');out={};W=Image.new('RGB',(4*390,4*350))
    for i,n in enumerate(NAMES):
        r=face(n);out[n]=r;b=Image.fromarray(np.dstack([clean,al]).clip(0,255).astype('uint8'));b.paste(Image.fromarray(r),(0,0),Image.fromarray(r));b=b.resize((390,350));W.paste(b,(i%4*390,i//4*350),b)
    W.save('ps.png');np.savez_compressed('s_faces.npz',**out)
