"""55+ emotsiya. Yuz jadvali ikkala maskot uchun umumiy, tana harakati alohida (vivi_pose, safar_pose).
Har klip: davomiylik, aylanma (loop) yoki bir martalik (once)."""
import buyum
import numpy as np
from kit import *
import vivi as VV,safar as SF
at=SF.at;Mi=SF.Mi
tau=2*np.pi
S=lambda t,k=1,p=0.:np.sin(tau*(k*t+p))
hop=lambda t,k=1:abs(np.sin(np.pi*k*t))           # sakrash yoyi
env=lambda t,a=.14,b=.16:float(ss(0,a,t)*(1-ss(1-b,1,t)))
def back(t):                                        # tayyorgarlik + oshib ketish
    t=np.clip(t,0,1);return 1+2.2*(t-1)**3+1.2*(t-1)**2
# nom: (davomiylik s, loop?, o'zbekcha nom)
EMO=dict(idle=(4.8,1,'Tinch'),happy=(1.8,1,'Xursand'),excited=(1.2,1,'Hayajon'),laughing=(1.4,1,'Kulish'),smiling=(3.6,1,'Tabassum'),winking=(1.8,0,'Ko‘z qisish'),proud=(3.,1,'Faxr'),confident=(3.,1,'Ishonch'),
 curious=(3.2,1,'Qiziqish'),thinking=(3.6,1,'O‘ylash'),deepThinking=(4.4,1,'Chuqur o‘ylash'),confused=(3.,1,'Chalkashish'),surprised=(1.8,0,'Hayrat'),shocked=(2.,0,'Lol qolish'),listening=(2.8,1,'Tinglash'),speaking=(2.4,1,'Gapirish'),
 explaining=(3.2,1,'Tushuntirish'),teaching=(3.6,1,'O‘qitish'),encouraging=(2.,1,'Dalda'),motivating=(1.6,1,'Motivatsiya'),concerned=(3.2,1,'Xavotir'),sad=(3.6,1,'Xafa'),disappointed=(3.6,1,'Afsus'),embarrassed=(2.8,1,'Uyalish'),
 shy=(3.4,1,'Tortinish'),sleepy=(4.,1,'Uyqusirash'),sleeping=(4.4,1,'Uxlash'),wakingUp=(3.,0,'Uyg‘onish'),yawning=(3.,0,'Esnash'),stretching=(3.,0,'Kerishish'),greeting=(2.6,0,'Salom'),goodbye=(2.4,0,'Xayr'),
 celebrating=(1.6,1,'Bayram'),dancing=(2.,1,'Raqs'),jumping=(1.3,0,'Sakrash'),clapping=(1.2,1,'Qarsak'),thumbsUp=(2.2,0,'Zo‘r!'),heart=(2.2,1,'Yurak'),victory=(1.8,1,'G‘alaba'),levelUp=(2.4,0,'Yangi daraja'),
 reward=(2.2,1,'Mukofot'),achievement=(2.4,1,'Yutuq'),loading=(1.8,1,'Yuklanmoqda'),searching=(3.2,1,'Qidirish'),processing=(2.4,1,'Ishlov berish'),error=(2.4,1,'Xato'),warning=(2.4,1,'Ogohlantirish'),success=(2.,0,'Muvaffaqiyat'),
 sunglasses=(3.,1,'Ko‘zoynakda'),book=(3.6,1,'Kitob'),microphone=(2.,1,'Mikrofon'),headphones=(2.,1,'Quloqchin'),trophy=(2.2,1,'Kubok'),gift=(2.4,1,'Sovg‘a'),seasonal=(3.,1,'Mavsumiy bayram'),
 # suhbatdagi tuyg'ular
 skeptical=(3.2,1,'Shubha'),unimpressed=(3.6,1,'Hafsalasi pir'),angry=(1.8,1,'Jahl'),nervous=(2.4,1,'Hayajonli xavotir'),sly=(3.,1,'Ayyorlik'),calm=(4.4,1,'Xotirjam'))
SAFAR_EXTRA=dict(flying=(1.6,1,'Parvoz'),turning=(3.2,0,'Burilish'),travel=(2.4,1,'Sayohat'),captain=(3.,1,'Kapitan'))
VIVI_EXTRA=dict(love=(2.4,1,'Mehr'))
def F_(l='ochiq',r=None,m='tabassum',up=(0,0),gam=(0,0),g=(0,0),jag=0,keng=0,qiya=0,uyat=0,katta=0,tor=0):
    return dict(l=l,r=r or l,m=m,up=up,gam=gam,g=g,jag=jag,keng=keng,qiya=qiya,uyat=uyat,katta=katta,tor=tor)
def talk(t,k=6):
    """nutq: og'iz shakllari ketma-ketligi (tekis almashadi, tasodif yo'q)"""
    q=['kichik','ochiq','kichik','o','tish','kichik','ochiq','tabassum'][int(t*8)%8];return q,.35*S(t,k)
def face(n,t):
    m,j=talk(t);b=S(t)
    T=dict(idle=lambda:F_(m='tabassum',g=(.35*ss(.30,.36,t)*(1-ss(.62,.68,t)),0)),happy=lambda:F_('kulgi',m='ochiq',up=(.6,.6),jag=.15*b),excited=lambda:F_(m='ochiq',up=(1,1),katta=.8,jag=.4+.2*S(t,2)),
     laughing=lambda:F_('kulgi',m='ochiq',up=(.5,.5),jag=.5+.5*S(t,4),uyat=.4),smiling=lambda:F_(m='tabassum',up=(.2,.2),tor=.25,uyat=.35),winking=lambda:F_('kulgi' if .22<t<.78 else 'ochiq','ochiq','kichik',up=(-.2,.8)),
     proud=lambda:F_('yopiq',m='tabassum',up=(.7,.7)),confident=lambda:F_(m='kichik',up=(.1,1.),gam=(-.35,0),qiya=.5,tor=.2),curious=lambda:F_(m='hm',up=(1,.5),katta=.4,g=(.6*b,.15)),
     thinking=lambda:F_(m='hm',up=(.9,-.2),gam=(0,-.2),g=(.75,-.95)),deepThinking=lambda:F_('ochiq' if t<.34 or t>.78 else 'yopiq',m='tekis',up=(-.3,-.3),gam=(-.5,-.5),g=(-.6,-.9)),
     confused=lambda:F_(m='tolqin',up=(1.2,-.4),gam=(.3,-.4),g=(.3*S(t,2),0),qiya=-.3),surprised=lambda:F_(m='o',up=(1.3,1.3),katta=.9,jag=.2),shocked=lambda:F_(m='o',up=(1.6,1.6),gam=(.5,.5),katta=1.3,jag=1.,keng=.3),
     listening=lambda:F_(m='tabassum',up=(.5,.5),g=(.5,0)),speaking=lambda:F_(m=m,up=(.3+.3*b,.3+.3*b),jag=j),explaining=lambda:F_(m=m,up=(.7,.2),jag=j,g=(.5*S(t,1),0)),teaching=lambda:F_(m=m,up=(.5,.5),jag=j,g=(.7*ss(.2,.3,t)*(1-ss(.7,.8,t)),-.2)),
     encouraging=lambda:F_(m='ochiq',up=(.6,.6),tor=.2,uyat=.3),motivating=lambda:F_('ochiq',m='ochiq',up=(.4,.4),gam=(-.6,-.6),jag=.4,katta=.3),concerned=lambda:F_(m='tolqin',gam=(.8,.8),up=(.4,.4),g=(.3*b,.2)),
     sad=lambda:F_(m='xafa',gam=(1.1,1.1),up=(.2,.2),g=(-.2,.7),tor=.15),disappointed=lambda:F_('yarim',m='xafa',gam=(.7,.7),g=(-.4,.5)),embarrassed=lambda:F_(m='tolqin',gam=(.7,.7),up=(.6,.6),g=(-.9,.4),uyat=1.),shy=lambda:F_('ochiq' if t<.55 else 'yopiq',m='tabassum',gam=(.5,.5),g=(.8,.6),uyat=1.,tor=.2),
     sleepy=lambda:F_('yarim' if not .55<t<.72 else 'yopiq',m='tekis',gam=(.3,.3)),sleeping=lambda:F_('yopiq',m='o' if .15<t<.5 else 'tabassum',jag=-.75,keng=-.5),
     wakingUp=lambda:F_('yopiq' if t<.25 else 'yarim' if t<.5 else 'ochiq',m='tekis' if t<.5 else 'tabassum',up=(1.*ss(.4,.6,t),)*2,katta=.5*ss(.5,.62,t)*(1-ss(.8,.95,t))),yawning=lambda:F_('yarim' if t<.2 or t>.82 else 'yopiq',m='o' if .18<t<.8 else 'tekis',up=(1.1*env(t),)*2,jag=1.5*np.sin(np.pi*np.clip((t-.18)/.62,0,1)),keng=.5*env(t)),
     stretching=lambda:F_('yopiq',m='tabassum' if t<.25 or t>.7 else 'ochiq',up=(.8*env(t),)*2,jag=-.3),greeting=lambda:F_(m='ochiq',up=(.6,.6)),goodbye=lambda:F_('kulgi' if .35<t<.8 else 'ochiq',m='kichik',gam=(.25,.25)),
     celebrating=lambda:F_('kulgi',m='ochiq',up=(1,1),jag=.4),dancing=lambda:F_('kulgi',m='ochiq' if S(t,2)>0 else 'kichik',up=(.5,.5)),jumping=lambda:F_('ochiq' if t<.25 or t>.8 else 'kulgi',m='ochiq',up=(.8,.8),jag=.3),clapping=lambda:F_('kulgi',m='ochiq',up=(.6,.6)),
     thumbsUp=lambda:F_('kulgi','ochiq',m='ochiq',up=(.2,.9)),heart=lambda:F_('kulgi',m='kichik',uyat=.9),victory=lambda:F_('kulgi',m='ochiq',up=(1,1),jag=.3),levelUp=lambda:F_('ochiq' if t<.3 else 'kulgi',m='ochiq',up=(1.2,1.2),katta=.8,jag=.4),
     reward=lambda:F_(m='ochiq',up=(1,1),katta=.6,g=(0,.5)),achievement=lambda:F_('kulgi',m='ochiq',up=(.8,.8),uyat=.3),loading=lambda:F_(m='tekis',up=(.4,.4),g=(.7*np.cos(tau*t),-.6+.3*np.sin(tau*t))),searching=lambda:F_(m='hm',up=(.9,.1),g=(.9*S(t,1,.05),.1),katta=.2),
     processing=lambda:F_(m='tekis',gam=(-.4,-.4),g=(.5,-.7),tor=.2),error=lambda:F_(m='tolqin',gam=(.7,.7),up=(.5,.5),tor=.2),warning=lambda:F_(m='o',up=(.9,.9),gam=(.3,.3),katta=.3,jag=-.3),success=lambda:F_('kulgi' if t>.25 else 'ochiq',m='ochiq',up=(.8,.8)),
     sunglasses=lambda:F_(m='kichik',up=(.6,1.),qiya=.6),book=lambda:F_('yarim' if .42<t<.5 else 'ochiq',m='tabassum',g=(-.5+1.*((t*2)%1),.95),tor=.2),microphone=lambda:F_('yopiq' if .5<t<.8 else 'ochiq',m='ochiq' if S(t,2)>-.3 else 'o',jag=.3+.4*S(t,4),up=(.8,.8)),headphones=lambda:F_('yopiq',m='tabassum',up=(.4,.4)),
     trophy=lambda:F_(m='ochiq',up=(1,1),jag=.2,uyat=.2),gift=lambda:F_(m='kichik',up=(.8,.8),uyat=.6),seasonal=lambda:F_('kulgi' if .3<t<.6 else 'ochiq',m='ochiq',up=(.7,.7),uyat=.3),
     skeptical=lambda:F_('ochiq','yarim',m='tekis',up=(1.9,-1.3),gam=(.15,-1.1),qiya=.6,g=(.35+.2*b,.05)),unimpressed=lambda:F_('yarim',m='tekis',up=(-.35,-.35),gam=(.1,.1),g=(.75*ss(.25,.4,t)*(1-ss(.7,.85,t)),-.7*ss(.25,.4,t)*(1-ss(.7,.85,t)))),
     angry=lambda:F_('ochiq',m='xafa',up=(-2.7,-2.7),gam=(-1.5,-1.5),tor=.75,keng=.35,uyat=.6),nervous=lambda:F_(m='tolqin',up=(.8,.8),gam=(1.,1.),katta=.35,g=(.85*S(t,2),.1)),
     sly=lambda:F_('yarim',m='tabassum',up=(1.3,-1.),gam=(-.3,-1.),qiya=.8,g=(-.8+.15*b,.05)),calm=lambda:F_('yopiq',m='tabassum',up=(.35+.1*b,.35+.1*b)),
     love=lambda:F_('kulgi',m='tabassum',uyat=1.,up=(.4,.4)),flying=lambda:F_(m='ochiq',gam=(-.4,-.4),jag=.2),turning=lambda:F_(m='kichik',up=(.5,.5),g=(.8*env(t),0)),travel=lambda:F_('kulgi','ochiq',m='kichik',up=(.3,.7)),captain=lambda:F_(m='kichik',up=(.4,.4)))
    return T[n]()
def yuz(c,n,t):
    """maskotning yuzi: Vivi'ning qoshi ko'zidan uzoqroq, shuning uchun jahlda pastroq tushadi"""
    f=face(n,t)
    if c=='v' and n=='angry':f.update(up=(-4.6,-4.2),gam=(-1.35,-1.35),tor=.95)
    if c=='v' and n=='sly':f.update(up=(.9,-1.8))
    return f
BLINKS=dict(idle=(.18,.80),smiling=(.45,),curious=(.5,),thinking=(.62,),listening=(.4,),speaking=(.55,),explaining=(.6,),teaching=(.5,),concerned=(.35,),sad=(.55,),confused=(.45,),confident=(.7,),searching=(.5,),processing=(.4,),loading=(.55,),warning=(.6,),error=(.5,),trophy=(.6,),gift=(.5,),reward=(.55,),encouraging=(.5,),embarrassed=(.5,),captain=(.5,),greeting=(.75,),skeptical=(.6,),angry=(.5,),nervous=(.2,.45,.8),sly=(.55,))
def conf(n):return [('conf%d'%i,None,None,None,1.) for i in range(n)]
FWD=np.array([-.2,-.1,.97]);IN=np.array([.95,0,.3]);UP=np.array([0,1.,0]);BK=np.array([.2,-.1,-.97]);DN=np.array([0,-1.,.2])
REST_A=(np.array([-.26,-.50,.50]),dict(palm=(np.array([.55,-.1,-.8]),.9),fing=(np.array([-.12,-1.,.2]),.8)))
def vivi_pose(n,t):
    """-> r (burilish), T (siljish), sq (siqilish), A/B nishon, aim, buyumlar, thumb"""
    b=S(t);r=dict(chest=E(.6*b,0,0),head=E(-.8*b,0,1.2*S(t,1,.12)),t1=E(0,7*b,2*b),t2=E(0,8*S(t,1,-.12),0),t3=E(0,10*S(t,1,-.2),0));T={};P=[];A,aim=REST_A;B=None;sq=.006*b;H=lambda x=0,y=0,z=0:r.__setitem__('head',E(x,y,z));C=lambda x=0,y=0,z=0:r.__setitem__('chest',E(x,y,z));Y=lambda x=0,y=0,z=0:T.__setitem__('root',(x,y,z))
    ears=lambda l,q=None:(r.__setitem__('earL',E(0,0,l)),r.__setitem__('earR',E(0,0,-(l if q is None else q))));tail=lambda a,k=1,z=0:(r.__setitem__('t1',E(0,a*S(t,k),z)),r.__setitem__('t2',E(0,a*1.2*S(t,k,-.12),z*.4)),r.__setitem__('t3',E(0,a*1.4*S(t,k,-.22),0)))
    leg=lambda l=0,q=0:(r.__setitem__('lU',E(-l,0,-l*.12)),r.__setitem__('rU',E(-q,0,q*.12)));hip=lambda x=0,z=0:(r.__setitem__('hips',E(0,0,z)),r.__setitem__('lU',E(0,0,-z)),r.__setitem__('rU',E(0,0,-z)),T.__setitem__('hips',(x,0,0)))
    v=lambda *a:np.array(a,float);wave=dict(palm=(FWD,.6),fing=(UP,.4));up=v(-.42,.0,.80);ctr=v(.17,-.30,.80);hold=dict(palm=(IN,.5),fing=(v(0,.5,.8),.3))
    def both(c,w=.20,dy=-.02,dz=-.05):return c+[-w,dy,dz],c+[w*.95,dy,dz-.02]
    if n=='idle':H(-.6*b,3*ss(.30,.40,t)*(1-ss(.62,.72,t)),1.5*b);ears(0,-9*float(np.exp(-((t-.52)/.018)**2)+np.exp(-((t-.58)/.018)**2)))
    elif n=='happy':h=hop(t,2);Y(0,.045*h);H(-3,0,5*b);A=v(-.40,-.12+.04*S(t,2),.74);aim=wave;B=v(.90,-.10+.04*S(t,2),.12);tail(14,1);sq=.03*(h-.5);ears(4*S(t,2))
    elif n=='excited':h=hop(t,2);Y(0,.09*h);H(-5,0,5*S(t,1));A=v(-.38,.10+.05*S(t,2),.72);aim=wave;B=v(.93,.12+.05*S(t,2),.18);leg(12*h,0 if t<.5 else 12*h);sq=.06*(h-.6);tail(18,2);ears(8*S(t,2))
    elif n=='laughing':k=S(t,4);C(-4+2*k,0,0);H(-9+3*k,0,4*b);A=v(-.02,-.34+.012*k,.72);aim=dict(palm=(BK,.5),fing=(IN,.4));B=v(.42,-.40+.012*k,.58);sq=.018*k;tail(8,2)
    elif n=='smiling':H(-1,0,5+2*b);tail(7)
    elif n=='winking':e=env(t,.2,.22);H(-2*e,-6*e,-9*e);A=REST_A[0]*(1-e)+v(-.38,-.02,.80)*e;aim=wave if e>.4 else aim
    elif n=='proud':C(-6,0,0);H(-9+1.5*b,0,2);A=v(.05,-.27,.72);aim=dict(palm=(BK,.6),fing=(IN,.4));B=v(.72,-.42,.10);sq=.02+.01*b;tail(6)
    elif n=='confident':C(-3,-5,0);H(-3,4,-5+1.5*b);A=v(-.17,-.42,.56);aim=dict(palm=(BK,.4),fing=(DN,.3));B=v(.60,-.44,.30);hip(.02,2);tail(12)
    elif n=='curious':C(5,0,-3);H(3,5*b,14*S(t,1,.05));A=v(-.10,-.34,.74);aim=dict(palm=(DN,.4),fing=(v(0,0,1),.3));B=v(.44,-.36,.52);ears(-6,6*b);tail(16,1)
    elif n=='thinking':H(-6,7,8+2*b);A=v(.07,-.085+.008*S(t,3),.78);aim=dict(palm=(BK,.55),fing=(v(.6,.8,0),.45));B=v(.30,-.36,.56);tail(9);P=[('dot%d'%i,None,(.80+.10*i,.72+.12*i,.35),E(),(.6+.35*i)*(.55+.45*np.clip(S(t,2,-i*.16),0,1))) for i in range(3)]
    elif n=='deepThinking':H(8+1.5*b,0,6);C(4,0,0);A=v(.09,-.075,.79);aim=dict(palm=(BK,.55),fing=(v(.6,.8,0),.45));B=v(.30,-.36,.56);tail(5);k=ss(.72,.80,t)*(1-ss(.94,1,t));P=[('bulb','head',(.50,1.22,.30),E(0,0,-8+4*S(t,2)),1.05*back(float(np.clip((t-.72)/.14,0,1)))*(1-ss(.94,1,t))*(t>.72))];r['head']=E(8-14*k,0,6)
    elif n=='confused':H(2,0,16*S(t,1));A=v(-.36,.40,.56);aim=dict(palm=(IN,.5),fing=(v(.4,1,0),.5));B=v(.86,-.18,.20);ears(10,-6);P=[('q',None,(.02,1.20+.02*S(t,2),.35),E(0,0,12+6*b),1.),('q',None,(.82,1.02+.02*S(t,2,.3),.30),E(0,0,-16+6*b),.7)];tail(8)
    elif n=='surprised':e=env(t,.08,.2);j=np.sin(np.pi*np.clip(t/.24,0,1));Y(0,.09*j);C(-5*e);H(-6*e,0,0);A=REST_A[0]*(1-e)+v(-.32,-.02,.80)*e;aim=wave if e>.3 else aim;B=v(.88,-.08,.18) if e>.02 else None;ears(-9*e);sq=.07*j-.03*e;leg(10*j,10*j);P=[('ex',None,(-.28,1.02,.35),E(0,0,18),1.05*e),('ex',None,(-.50,.86,.30),E(0,0,34),.75*e)]
    elif n=='shocked':e=env(t,.07,.2);k=S(t,14)*e*.006;Y(k,.05*np.sin(np.pi*np.clip(t/.2,0,1)));C(-7*e);H(-5*e);A=REST_A[0]*(1-e)+v(-.12,-.01,.86)*e;aim=dict(palm=(v(.8,.1,-.5),.5),fing=(UP,.5)) if e>.3 else aim;B=v(.52,.10,.66) if e>.02 else None;ears(-14*e);sq=.05*e;P=[('ex',None,(.27,1.26,.35),E(0,0,0),1.15*e),('ex',None,(-.02,1.18,.32),E(0,0,18),.85*e),('ex',None,(.55,1.18,.30),E(0,0,-18),.85*e)]
    elif n=='listening':H(1+2*S(t,2),-6,11);C(2,0,2);A=v(-.45,.34,.60);aim=dict(palm=(v(.8,0,.3),.5),fing=(UP,.5));ears(-8+3*S(t,2),2);tail(6);P=[('note',None,(-.62-.03*S(t,2),.62+.28*((t)%1),.35),E(0,0,8*b),.95*ss(0,.15,t)*(1-ss(.75,1,t)))]
    elif n=='speaking':H(-1+2*S(t,2),0,3*b);A=v(-.26,-.20+.04*S(t,2),.80);aim=dict(palm=(v(0,.8,.6),.5),fing=(v(-.5,.3,.8),.4));B=v(.74,-.34+.02*S(t,2),.26);tail(8)
    elif n=='explaining':H(-1,5*S(t,1),4*b);A=v(-.32,-.10+.06*S(t,1),.80);aim=dict(palm=(v(.2,.9,.4),.5),fing=(v(-.7,.4,.5),.4));B=v(.82,-.18-.05*S(t,1),.32);C(0,3*b,0);tail(9)
    elif n=='teaching':k=.05*S(t,2)*ss(.15,.3,t)*(1-ss(.7,.85,t));A=v(-.38,-.10+k,.76);aim=dict(palm=(IN,.4),fing=(UP,.4));H(-2,-5,3*b);B=v(.66,-.42,.22);P=[('pointer',None,A+[-.03,.26,.02],E(-6,0,12+60*k),1.1)];tail(6)
    elif n=='encouraging':h=S(t,2);A=v(-.30,-.04+.05*h,.80);aim=dict(palm=(IN,.5),fing=(UP,.4));B=v(.90,-.02+.05*h,.22);H(-3+2*h,0,4*b);sq=.015*h;tail(12)
    elif n=='motivating':h=hop(t,2);Y(0,.05*h);A=v(-.34,.22+.05*S(t,2),.66);aim=dict(palm=(IN,.4),fing=(UP,.5));B=v(.64,-.40,.24);H(-6,0,-4+4*S(t,1));C(-3,0,-2);leg(0,8*h);sq=.03*(h-.5);tail(16,2);P=[('star',None,(-.40,.86+.03*S(t,2),.55),E(0,14*b,12*b),1.05)]
    elif n=='concerned':H(4,0,-8+2*b);C(3,0,0);A=v(.10,-.24,.76);aim=dict(palm=(BK,.5),fing=(v(.8,.4,0),.4));B=v(.36,-.28,.62);ears(9);tail(4)
    elif n=='sad':C(7,0,0);H(10+1.5*b,0,-6);A=v(-.20,-.54,.52);aim=dict(palm=(BK,.3),fing=(DN,.6));ears(22);tail(3,1,-14);sq=-.02+.008*b;u=(t*1.)%1;P=[('drop','head',(.045,.33-.34*u**1.6,.735-.03*u),E(0,-20,0),.85*ss(0,.12,u)*(1-ss(.8,.95,u)))]
    elif n=='disappointed':k=ss(0,.3,t)*(1-ss(.8,1,t));C(6*k+2);H(9*k+3,10*S(t,2)*k,0);A=v(-.24,-.55,.46);aim=dict(palm=(BK,.2),fing=(DN,.6));ears(18);tail(3,1,-12);sq=-.03*k
    elif n=='embarrassed':H(5,-9,9+2*b);A=v(-.17,-.11,.84);aim=dict(palm=(v(1,.3,-.4),.5),fing=(UP,.5));C(0,-4,0);B=v(.44,-.40,.46);ears(14);tail(8);P=[('drop','head',(-.02,.66-.03*b,.70),E(0,-15,18),.95)]
    elif n=='shy':H(8,8,-10+2*b);A=v(.10,-.20,.80);aim=dict(palm=(IN,.5),fing=(v(.4,.7,.3),.4));B=v(.30,-.21,.72);ears(12);hip(.012*b,2*b);tail(10)
    elif n=='sleepy':k=ss(.35,.62,t)*(1-ss(.72,.80,t));H(6+14*k,0,5+5*k);C(3+2*k);ears(14);A=v(-.24,-.54,.47);tail(3,1,-6);sq=-.02*k
    elif n=='sleeping':
        VV.lie(r,T,b);r['earL']=E(0,0,9);r['earR']=E(0,0,-9);r['bU']=E(0,-55,-25);A=v(-.02,-.70,.98);aim=dict(palm=(DN,.5),fing=(v(.4,-.2,.8),.4));sq=0;P=[('pillow',None,(-.02,-.90,.66),E(4,4,0),1.3)]
        for i in range(3):u=(t+i/3)%1;P.append(('z',None,(.42+.08*np.sin(6*u)+.16*u,.02+.62*u,.75),E(0,0,-8+10*np.sin(5*u)),(.5+.75*u)*ss(0,.15,u)*(1-ss(.8,1,u))))
    elif n=='wakingUp':k=1-ss(.15,.5,t);H(14*k-5*np.sin(np.pi*np.clip((t-.4)/.3,0,1)),0,8*k);C(4*k);w=env(np.clip((t-.45)/.5,0,1),.3,.3);A=REST_A[0]*(1-w)+v(-.30,.42,.56)*w;aim=wave if w>.4 else aim;B=v(.92,.22,.12) if w>.03 else None;ears(16*k);sq=.05*w-.02*k
    elif n=='yawning':e=np.sin(np.pi*np.clip((t-.1)/.8,0,1));H(-10*e,0,6*e);A=REST_A[0]*(1-e)+v(.04,.02,.88)*e;aim=dict(palm=(BK,.5),fing=(v(.4,.9,0),.4)) if e>.35 else aim;ears(16*e);C(-4*e);sq=.035*e;P=[('drop','head',(-.05,.42,.70),E(0,-20,10),.6*ss(.6,.75,t)*(1-ss(.92,1,t)))]
    elif n=='stretching':e=float(np.sin(np.pi*np.clip((t-.05)/.9,0,1))**.7);A=REST_A[0]*(1-e)+v(-.26,.50,.50)*e;aim=wave if e>.4 else aim;B=v(.90,.36,.10) if e>.03 else None;H(-10*e,0,-7*e);C(-8*e,0,4*e);sq=.09*e;ears(14*e);tail(4+8*e,1)
    elif n=='greeting':e=env(t,.16,.18);w=S(t,4)*e;A=REST_A[0]*(1-e)+(up+[.07*w,.03,0])*e;aim=dict(palm=(FWD,.6),fing=(v(.35*w,1,0),.6)) if e>.3 else aim;H(-2*e,0,5*e+2*w);C(0,0,-2*e);tail(12,2);sq=.03*np.sin(np.pi*np.clip(t/.25,0,1));ears(3*w)
    elif n=='goodbye':e=env(t,.16,.2);w=S(t,3)*e;A=REST_A[0]*(1-e)+(v(-.38,.10,.76)+[.09*w,0,0])*e;aim=dict(palm=(FWD,.6),fing=(v(.45*w,1,0),.6)) if e>.3 else aim;H(2*e,0,-9*e);C(0,0,3*e);tail(8)
    elif n=='celebrating':h=hop(t,2);Y(0,.12*h);A=v(-.32,.34+.04*S(t,4),.62);aim=wave;B=v(.94,.26+.04*S(t,4),.16);H(-7,0,7*S(t,1));leg(18*h if t<.5 else 0,18*h if t>=.5 else 0);sq=.07*(h-.6);tail(18,2);ears(8*S(t,2));P=conf(18)
    elif n=='dancing':k=S(t,1);h=hop(t,4);hip(.05*k,7*k);T['root']=(0,.025*h,0);C(0,4*k,-9*k);H(-2,0,9*k);A=v(-.34+.08*k,.05+.18*k,.72);aim=dict(palm=(FWD,.5),fing=(UP,.4));B=v(.88+.03*k,-.04-.18*k,.22);tail(22,1);P=[('note',None,(-.62,.70+.05*S(t,2),.4),E(0,0,14*k),.95),('note2',None,(1.10,.62+.05*S(t,2,.5),.3),E(0,0,-14*k),.95)];ears(6*S(t,2))
    elif n=='jumping':
        a=np.sin(np.pi*np.clip(t/.22,0,1))*(t<.22);j=np.sin(np.pi*np.clip((t-.20)/.52,0,1));l=np.sin(np.pi*np.clip((t-.72)/.26,0,1));Y(0,.34*j);sq=-.11*a+.07*np.clip(np.cos(np.pi*np.clip((t-.2)/.52,0,1)),-.3,1)*(j>0)-.10*l;leg(28*j,16*j);A=REST_A[0]*(1-j)+v(-.32,.32,.64)*j;aim=wave if j>.35 else aim;B=v(.93,.22,.16) if j>.03 else None;H(6*a-8*j+5*l);ears(-6*a+12*j-8*l)
    elif n=='clapping':k=.5+.5*np.cos(tau*2*t);c=v(.19,-.13,.84);A=c+[-.04-.17*k,-.02*k,0];aim=dict(palm=(IN,.6),fing=(v(0,.9,.4),.5));B=c+[.05+.17*k,-.02*k,-.03];H(-3,0,4*b);sq=.012*k;tail(12,2);P=[('chiziq',None,c+[x,.12,.06],E(0,0,z),1.1*(1-k)**3) for x,z in((-.10,28),(0,0),(.10,-28))]
    elif n=='thumbsUp':e=env(t,.18,.18);o=back(np.clip(t/.22,0,1)) if t<.5 else 1;A=REST_A[0]*(1-e)+v(-.30,-.06,.86)*e*(.94+.06*o);aim=dict(palm=(IN,.7),fing=(v(.4,-.1,.9),.5)) if e>.3 else aim;H(-3*e,0,-7*e+2*S(t,3)*e);C(0,-3*e);sq=.02*e;P=[('thumb','aP',None,None,1.*e)];tail(10,2)
    elif n in('heart','love'):
        k=1+.07*max(0,S(t,2));A,B=both(ctr,.21,-.04,-.07);aim=hold;H(4,0,6*b);tail(10);P=[('heart',None,ctr,E(0,8,0),k)]
        if n=='love':P+=[('heart2',None,(.17+x+.03*np.sin(7*u),.0+1.05*u,.72),E(0,0,14*np.sin(6*u)),(.8+.5*u)*ss(0,.12,u)*(1-ss(.75,1,u))) for x,u in((-.42,(t)%1),(.40,(t+.4)%1),(-.30,(t+.7)%1))]
    elif n=='victory':h=hop(t,2);Y(0,.07*h);A=v(-.24,.44+.04*S(t,2),.56);aim=dict(palm=(FWD,.5),fing=(UP,.5));B=v(.64,-.40,.24);H(-6,0,-6+4*S(t,1));C(-3);leg(0,14*h);sq=.05*(h-.5);tail(16,2);P=conf(10)+[('spark',None,(-.55,.95,.4),E(0,0,40*b),.7+.3*S(t,2)),('spark2',None,(1.12,.80,.3),E(0,0,-40*b),.7-.3*S(t,2))]
    elif n=='levelUp':
        a=np.sin(np.pi*np.clip(t/.16,0,1))*(t<.16);j=np.sin(np.pi*np.clip((t-.15)/.4,0,1));e=ss(.15,.3,t)*(1-ss(.86,1,t));Y(0,.26*j);sq=-.10*a+.06*j;A=REST_A[0]*(1-e)+v(-.28,.42,.58)*e;aim=wave if e>.35 else aim;B=v(.92,.30,.14) if e>.03 else None;leg(20*j,12*j);H(-8*e);r['root']=E(0,16*np.sin(tau*2*np.clip((t-.15)/.6,0,1))*e,0);P=[('arrow',None,(x,-.7+1.9*((t*1.3+p)%1),.1),E(),1.1*e*ss(0,.15,(t*1.3+p)%1)*(1-ss(.75,1,(t*1.3+p)%1))) for x,p in((-.62,0),(1.12,.35))]+[('star',None,(.27,1.26,.3),E(0,0,20*S(t,2)),1.1*e)]
    elif n=='reward':c=ctr+[0,.03*S(t,2),0];A,B=both(c,.21,-.05,-.07);aim=hold;H(3,0,5*b);Y(0,.02*hop(t,2));tail(14,2);P=[('star',None,c,E(0,25*b,0),1.35),('spark',None,(-.25,.02,.75),E(0,0,60*t),.5+.35*S(t,2)),('spark2',None,(.62,.02,.60),E(0,0,-60*t),.5-.35*S(t,2))]
    elif n=='achievement':h=hop(t,2);Y(0,.03*h);A=v(-.30,-.02+.03*S(t,2),.80);aim=wave;B=v(.90,.14+.03*S(t,2),.2);H(-5,0,5*b);tail(14);P=[('medal@','chest',None,None,1.)]+conf(8)
    elif n=='loading':A=v(-.10,-.30,.76);aim=dict(palm=(UP,.5),fing=(v(0,0,1),.3));B=v(.42,-.34,.60);H(-4,0,4*b);P=[('dot%d'%i,None,(.17+.17*np.cos(tau*(t-i/3)),.02-.13+.11*np.sin(tau*(t-i/3)),.86+.05*np.sin(tau*(t-i/3))),E(),1.1) for i in range(3)];tail(6)
    elif n=='searching':x=.10*S(t,1);A=v(-.24+x,.0+.02*S(t,2),.86);aim=dict(palm=(IN,.4),fing=(UP,.3));H(3,9*S(t,1),6*S(t,1));C(3,3*S(t,1));P=[('mag',None,A+[.06,.25,.06],E(0,0,-6+4*b),1.15)];tail(10);B=v(.66,-.42,.22)
    elif n=='processing':H(-4,5,5*b);A=v(.08,-.085,.78);aim=dict(palm=(BK,.55),fing=(v(.6,.8,0),.45));B=v(.30,-.36,.56);P=[('gear',None,(.78,.94,.30),E(0,0,120*t),1.15),('gear2',None,(.955,.795,.32),E(0,0,-120*t+17),1.15)];tail(6)
    elif n=='error':H(5,0,-9+3*S(t,2));C(3);A=v(-.14,-.02,.84);aim=dict(palm=(v(.8,.1,-.5),.5),fing=(UP,.5));B=v(.74,-.36,.20);ears(14);P=[('err',None,(.86,.92+.015*S(t,2),.30),E(0,0,5*b),1.15),('drop','head',(-.02,.66,.70),E(0,-15,18),.8)];tail(4)
    elif n=='warning':A=v(-.40,-.02,.82);aim=wave;H(-2,0,4*b);B=v(.74,-.36,.20);P=[('tri',None,(.86,.90+.02*S(t,2),.30),E(0,0,3*S(t,2)),1.35+.06*S(t,2))];ears(-5);tail(5)
    elif n=='success':e=env(t,.14,.18);j=np.sin(np.pi*np.clip(t/.34,0,1));Y(0,.12*j);A=REST_A[0]*(1-e)+v(-.30,.26,.66)*e;aim=wave if e>.3 else aim;B=v(.66,-.42,.22);H(-5*e,0,-5*e);sq=.04*j;P=[('ok',None,(.90,.92,.30),E(0,0,-6+6*S(t,1)),1.2*e*(back(np.clip(t/.3,0,1)) if t<.4 else 1))];leg(12*j,12*j);tail(12,2)
    elif n=='sunglasses':C(-4,-6,0);H(-5,3,-6+3*S(t,1));A=v(-.18,-.42,.56);aim=dict(palm=(BK,.4),fing=(DN,.3));B=v(.60,-.44,.30);hip(.03*b,3*b);tail(12);P=[('kozoynak@',None,None,None,1.)]
    elif n=='book':VV.sit(r,T,b);c=v(.17,-.60,.82);A,B=both(c,.22,-.02,-.06);aim=dict(palm=(IN,.4),fing=(v(.3,.4,.8),.3));H(11+1.5*b,2-4*((t*2)%1),2);P=[('book',None,c,E(-28+1.5*b,6,0),1.05)];sq=.006*b
    elif n=='microphone':A=v(-.06,-.15+.015*S(t,2),.90);aim=dict(palm=(IN,.6),fing=(v(.1,.3,1),.4));B=v(.92,.02+.10*S(t,1),.22);H(-7+3*S(t,2),0,7*S(t,1));C(0,0,-4*b);hip(.03*b,4*b);tail(16);P=[('mic',None,A+[.075,.10,.07],E(-12,0,-22),1.25),('note',None,(-.60,.52+.5*t,.4),E(0,0,14*b),.9*ss(0,.15,t)*(1-ss(.75,1,t))),('note2',None,(1.08,.40+.5*((t+.5)%1),.3),E(0,0,-14*b),.9*ss(0,.15,(t+.5)%1)*(1-ss(.75,1,(t+.5)%1)))]
    elif n=='headphones':A=v(-.45,.32,.60);aim=dict(palm=(IN,.5),fing=(UP,.5));B=v(.88,.18,.22);H(3+3*S(t,2),0,7*S(t,1));hip(.02*b,3*b);tail(14);sq=.012*S(t,2);P=[('note',None,(-.66,.60+.4*t,.4),E(0,0,14*b),.95*ss(0,.15,t)*(1-ss(.75,1,t))),('note2',None,(1.14,.50+.4*((t+.5)%1),.3),E(0,0,-14*b),.95*ss(0,.15,(t+.5)%1)*(1-ss(.75,1,(t+.5)%1)))]
    elif n=='trophy':h=S(t,2);A=v(-.30,.14+.03*h,.78);aim=dict(palm=(IN,.5),fing=(UP,.4));B=v(.64,-.40,.24);H(-4,-6,6+3*b);P=[('cup',None,A+[.04,.33,.05],E(4,0,5*b),1.15),('spark',None,(-.60,.80,.7),E(0,0,60*t),.55+.35*S(t,2)),('spark2',None,(-.08,.92,.6),E(0,0,-60*t),.55-.35*S(t,2))];tail(14)
    elif n=='gift':c=v(.17,-.33+.012*S(t,2),.80);A,B=both(c,.22,-.05,-.08);aim=hold;H(3,0,7*b);tail(14);P=[('gift',None,c,E(8,16,0),1.05)]
    elif n=='seasonal':h=hop(t,2);Y(0,.03*h);A=v(-.40,.02,.78);aim=dict(palm=(FWD,.5),fing=(v(.25*S(t,3),1,0),.5));B=v(.90,.05,.2);H(-3,0,5*b);tail(14);P=[('qish@',None,None,None,1.)]+conf(12)
    # suhbatdagi tuyg'ular
    elif n=='skeptical':C(-4,-4,0);H(-3,-7,11+1.5*b);A=v(-.17,-.42,.56);aim=dict(palm=(BK,.4),fing=(DN,.3));B=v(.22,-.17+.01*b,.80);hip(.015,2);ears(2,12);tail(5+5*ss(.4,.5,t)*(1-ss(.55,.7,t)),2)
    elif n=='unimpressed':C(4,0,2);H(5+1.2*b,-4,9);A=v(-.24,-.55,.46);aim=dict(palm=(BK,.2),fing=(DN,.6));ears(13);tail(4,1,-9);sq=-.018+.006*b
    elif n=='angry':k=S(t,14)*.005;h=S(t,2);Y(k,0);C(7+2*h,0,0);H(5+3*h,0,5*S(t,1));A=v(-.30,-.23+.04*h,.76);aim=dict(palm=(IN,.6),fing=(v(.5,.2,.8),.5));B=v(.76,-.22-.04*h,.36);ears(24);tail(24,3);sq=.018*S(t,4);leg(0,9*max(0,h))
    elif n=='nervous':k=S(t,17)*.0035;Y(k,0);C(4,0,0);H(3,6*S(t,1),-6+2*S(t,2));A,B=both(ctr+[-.02,.10+.008*S(t,8),.0],.12,-.02,-.03);aim=dict(palm=(IN,.5),fing=(UP,.4));ears(16,12);tail(5,4);P=[('drop','head',(-.02,.66-.10*((t*2)%1),.70),E(0,-15,18),.9*ss(0,.12,(t*2)%1)*(1-ss(.8,.98,(t*2)%1)))]
    elif n=='sly':C(5,-9,0);H(5,-10,-9+2.5*b);u=.022*S(t,3);A,B=both(ctr+[0,.05,.0],.11,-.02,-.04);A=A+[0,u,0];B=B-[0,u,0];aim=dict(palm=(IN,.6),fing=(v(.1,.9,.3),.5));ears(-5,9);tail(16,1)
    elif n=='calm':C(-2+1.2*b,0,0);H(-2+1.5*b,0,2);A=v(-.32,-.33+.015*b,.66);aim=dict(palm=(UP,.5),fing=(v(.2,.1,1),.4));B=v(.72,-.33+.015*b,.42);tail(7);sq=.016*b
    return r,T,sq,A,B,aim,P
CAMD=None
def safar_pose(n,t):
    b=S(t);C=SF.C;r={};T={};P=[];sp=2;rx=[0,0,1.*b];mvv=[0,.012*b,0];sq=.008*b;W=[2+2*b]*2;sw=[0,0];fold=.7
    def up(l,q=None):W[0]=l;W[1]=l if q is None else q
    def rc(x=0,y=0,z=0):rx[:]=[x,y,z]
    def mv(x=0,y=0,z=0):mvv[:]=[x,y,z]
    I=lambda z=0:Mi*E(0,0,z);bob=.012*S(t,2)
    if n=='idle':up(2+2*b);rc(.6*b,3*ss(.30,.40,t)*(1-ss(.62,.72,t)),1.2*b);sp=1
    elif n=='happy':f=S(t,2);up(20+8*f);mv(0,.03*hop(t,2));rc(-2,0,4*b)
    elif n=='excited':f=S(t,3);up(28+11*f);mv(0,.05*hop(t,2));rc(-4,0,6*S(t,1));sp=4;sq=.04*(hop(t,2)-.5)
    elif n=='laughing':k=S(t,4);up(10+5*k);rc(-7+2.5*k,0,5*b);mv(0,.012*k);sq=.022*k
    elif n=='smiling':up(5+2*b);rc(-1,0,5+2*b);sp=1
    elif n=='winking':e=env(t,.2,.22);up(3+20*e,3);rc(-2*e,-5*e,-9*e)
    elif n=='proud':up(12+b);rc(-9+b,0,2);sq=.025+.01*b;sp=1
    elif n=='confident':up(9,3);rc(-3,4,-7+1.5*b);sp=1
    elif n=='curious':up(8+3*b,2);rc(3,6*b,12*S(t,1,.05));mv(0,0,.05);sp=1
    elif n=='thinking':up(26+2*b,-8-b);sw=[34,0];rc(-4,6,-9+2*b);sp=1;P=[('dot%d'%i,'root',at(.80+.055*i,.20-.055*i,.4),I(),(.55+.3*i)*(.55+.45*np.clip(S(t,2,-i*.16),0,1))) for i in range(3)]
    elif n=='deepThinking':up(24,-10);sw=[34,0];k=ss(.72,.80,t)*(1-ss(.94,1,t));rc(8-14*k+b,0,-6);sp=1;P=[('bulb','root',at(.62,.075,.3),I(-6+4*S(t,2)),.95*back(float(np.clip((t-.72)/.14,0,1)))*(1-ss(.94,1,t))*(t>.72))]
    elif n=='confused':up(14*S(t,1),-14*S(t,1));rc(2,0,13*S(t,1));P=[('q','root',at(.30,.16,.3)+[0,bob,0],I(12+6*b),.9),('q','root',at(.90,.24,.3)+[0,-bob,0],I(-16+6*b),.65)];sp=1
    elif n=='surprised':e=env(t,.08,.2);j=np.sin(np.pi*np.clip(t/.24,0,1));up(26*e+3*S(t,2)*e);rc(-6*e);mv(0,.08*j);sq=.08*j-.02*e;P=[('ex','root',at(.33,.13,.3),I(14),1.1*e),('ex','root',at(.22,.21,.3),I(34),.8*e)]
    elif n=='shocked':e=env(t,.07,.2);up(38*e);rc(-8*e);mv(.006*S(t,14)*e,.05*e,-.10*e);sq=.06*e;sp=0;P=[('ex','root',at(.52,.05,.3),I(0),1.15*e),('ex','root',at(.38,.09,.3),I(16),.85*e),('ex','root',at(.66,.09,.3),I(-16),.85*e)]
    elif n=='listening':up(30+3*S(t,2),2);sw=[24,0];rc(1+2*S(t,2),-7,-10);sp=1;P=[('note','root',at(.18,.34-.20*t,.4),I(8*b),.9*ss(0,.15,t)*(1-ss(.75,1,t)))]
    elif n=='speaking':up(8+6*S(t,2),6+6*S(t,2,.3));rc(-1+2*S(t,2),0,3*b)
    elif n=='explaining':up(20+10*S(t,1),6-6*S(t,1));sw=[20,0];rc(-1,5*S(t,1),3*b)
    elif n=='teaching':k=S(t,2)*ss(.15,.3,t)*(1-ss(.7,.85,t));up(28+5*k,3);sw=[22,0];rc(-2,-5,3*b);P=[('star','root',at(.10,.26-.02*k,.5),I(20*b),.8),('spark','root',at(.20,.14,.4),I(-20*b),.6+.2*k)]
    elif n=='encouraging':h=S(t,2);up(20+9*h);rc(-3+2*h,0,4*b);sq=.015*h
    elif n=='motivating':h=S(t,2);up(30+8*h,8);rc(-6,0,6+3*b);mv(0,.03*hop(t,2));sp=4;P=[('star','root',at(.12,.20,.5)+[0,bob,0],I(12*b),1.)]
    elif n=='concerned':up(-6+b,-8+b);rc(4,0,-7+2*b);sp=1
    elif n=='sad':up(-17+b,-19+b);rc(10+b,0,-4);mv(0,-.05+.008*b);sp=1;u=t%1;P=[('drop','body',(-.165,.10-.30*u**1.6,.72-.06*u),E(),.8*ss(0,.12,u)*(1-ss(.8,.95,u)))]
    elif n=='disappointed':k=ss(0,.3,t)*(1-ss(.8,1,t));up(-8-10*k);rc(3+8*k,9*S(t,2)*k,0);mv(0,-.05*k);sq=-.03*k;sp=1
    elif n=='embarrassed':up(18,-6);sw=[40,0];rc(5,-10,8+2*b);sp=1;P=[('drop','root',at(.40,.17,.4)+[0,.02*b,0],I(20),.9)]
    elif n=='shy':up(16+2*b,14+2*b);sw=[42,-42];rc(8,9,-9+2*b);sp=1
    elif n=='sleepy':k=ss(.35,.62,t)*(1-ss(.72,.80,t));up(-6-8*k);rc(5+11*k,0,-4-4*k);mv(0,-.04*k);sp=1
    elif n=='sleeping':
        up(-9+b);rc(6+1.2*b,0,-6);mv(0,.05+.012*b);sp=0;P=[('cloud',None,at(.47,.80,-.02),Mi,1.12)]
        for i in range(3):u=(t+i/3)%1;P.append(('z',None,at(.80+.05*np.sin(6*u)+.05*u,.24-.19*u,.5),I(-8+10*np.sin(5*u)),(.5+.7*u)*ss(0,.15,u)*(1-ss(.8,1,u))))
    elif n=='wakingUp':k=1-ss(.15,.5,t);w=env(np.clip((t-.45)/.5,0,1),.3,.3);up(-9*k+34*w);rc(8*k-6*w,0,-6*k);sq=.05*w;sp=1
    elif n=='yawning':e=np.sin(np.pi*np.clip((t-.1)/.8,0,1));up(3+16*e);rc(-10*e,0,6*e);sq=.045*e;sp=1
    elif n=='stretching':e=float(np.sin(np.pi*np.clip((t-.05)/.9,0,1))**.7);k=S(t,9)*e*(.3<t<.7);up(2+34*e+k);rc(-9*e,0,-4*e);sq=.10*e;sp=1
    elif n=='greeting':e=env(t,.16,.18);w=S(t,4)*e;up(4+30*e+14*w,3+4*e);rc(-2*e,0,5*e);mv(0,.03*np.sin(np.pi*np.clip(t/.25,0,1)))
    elif n=='goodbye':e=env(t,.16,.2);w=S(t,3)*e;up(4+30*e+15*w,3);rc(2*e,-5*e,-8*e)
    elif n=='celebrating':h=hop(t,2);up(30+10*S(t,4));mv(0,.09*h);rc(-5,0,8*S(t,1));sq=.05*(h-.5);sp=4;P=conf(18)
    elif n=='dancing':k=S(t,1);up(14+18*k,14-18*k);rc(0,8*k,14*k);mv(.05*k,.02*hop(t,4));P=[('note','root',at(.12,.24,.4)+[0,bob,0],I(14*k),.9),('note2','root',at(.92,.22,.3)+[0,-bob,0],I(-14*k),.9)]
    elif n=='jumping':a=np.sin(np.pi*np.clip(t/.22,0,1))*(t<.22);j=np.sin(np.pi*np.clip((t-.20)/.52,0,1));l=np.sin(np.pi*np.clip((t-.72)/.26,0,1));mv(0,-.04*a+.24*j);sq=-.10*a+.07*j-.08*l;up(-10*a+34*j-4*l);rc(5*a-10*j+4*l);sp=4
    elif n=='clapping':k=.5+.5*np.cos(tau*2*t);up(34-12*k);sw=[52*(1-k)+10,-52*(1-k)-10];rc(-3,0,4*b);P=[('chiziq','root',at(.62+x,.07,.45),I(z),1.1*(1-k)**3) for x,z in((-.06,28),(0,0),(.06,-28))]
    elif n=='thumbsUp':e=env(t,.18,.18);o=back(np.clip(t/.22,0,1)) if t<.5 else 1;up(2+44*e*o,3);sw=[18*e,0];rc(-3*e,0,-6*e);P=[('ok','root',at(.17,.13,.5),I(-6),.85*e)]
    elif n=='heart':k=1+.07*max(0,S(t,2));up(16);sw=[48,-48];rc(3,0,5*b);P=[('heart','root',at(.60,.735,.86),I(),.80*k),('heart2','root',at(.20+.02*np.sin(6*t),.50-.40*t,.4),I(),1.*ss(0,.12,t)*(1-ss(.75,1,t))),('heart2','root',at(.93,.50-.40*((t+.5)%1),.4),I(),1.*ss(0,.12,(t+.5)%1)*(1-ss(.75,1,(t+.5)%1)))]
    elif n=='victory':h=hop(t,2);up(38+6*S(t,2),32+6*S(t,2));mv(0,.06*h);rc(-7,0,6*b);sp=4;P=conf(10)+[('spark',None,at(.12,.18,.4),I(40*b),.7+.3*S(t,2)),('spark2',None,at(.93,.18,.4),I(-40*b),.7-.3*S(t,2))]
    elif n=='levelUp':a=np.sin(np.pi*np.clip(t/.16,0,1))*(t<.16);j=np.sin(np.pi*np.clip((t-.15)/.45,0,1));e=ss(.15,.3,t)*(1-ss(.86,1,t));mv(0,-.04*a+.18*j);sq=-.08*a+.05*j;up(30*e);rc(-4*e,0,360*ss(.17,.58,t));sp=6;P=[('arrow',None,at(x,.98-.95*((t*1.3+p)%1),-.2),I(),1.*e*ss(0,.15,(t*1.3+p)%1)*(1-ss(.75,1,(t*1.3+p)%1))) for x,p in((.06,0),(.96,.35))]+[('star',None,at(.52,.05,.3),I(20*S(t,2)),1.*e)]
    elif n=='reward':up(16);sw=[46,-46];rc(3,0,5*b);P=[('star','root',at(.60,.745,.86)+[0,bob,0],Mi*E(0,25*b,0),1.15),('spark','root',at(.42,.62,.9),I(60*t),.5+.35*S(t,2)),('spark2','root',at(.80,.62,.85),I(-60*t),.5-.35*S(t,2))]
    elif n=='achievement':up(22+6*S(t,2));rc(-4,0,5*b);mv(0,.03*hop(t,2));P=[('medal@','body',None,None,1.)]+conf(8)
    elif n=='loading':up(3);rc(-2,0,3*b);sp=6;P=[('dot%d'%i,'root',at(.52+.13*np.cos(tau*(t-i/3)),.10+.055*np.sin(tau*(t-i/3)),.3),I(),1.) for i in range(3)]
    elif n=='searching':x=.05*S(t,1);up(5+2*b);rc(1,-3+7*S(t,1),2*b);P=[('mag','root',at(.875+.4*x,.40+.012*S(t,2),.95),I(-14+5*b),1.)];sp=1
    elif n=='processing':up(4);rc(-3,5,4*b);sp=4;P=[('gear','root',at(.27,.17,.3),I(120*t),1.1),('gear2','root',at(.365,.235,.32),I(-120*t+17),1.1)]
    elif n=='error':up(-8+b,-4);rc(5,0,-8+3*S(t,2));sp=0;P=[('err','root',at(.28,.16,.3)+[0,bob,0],I(5*b),1.05),('drop','root',at(.86,.20,.4),I(-18),.8)]
    elif n=='warning':up(14+2*b);rc(-2,0,4*b);sp=1;P=[('tri','root',at(.28,.16,.3)+[0,bob,0],I(3*S(t,2)),1.2+.06*S(t,2))]
    elif n=='success':e=env(t,.14,.18);j=np.sin(np.pi*np.clip(t/.34,0,1));mv(0,.10*j);up(28*e+5*S(t,3)*e);rc(-5*e,0,-4*e);sq=.05*j;P=[('ok','root',at(.24,.16,.35),I(-6+6*b),1.1*e*(back(np.clip(t/.3,0,1)) if t<.4 else 1))]
    elif n=='sunglasses':up(10,4);rc(-4,3,-7+3*b);sp=1;P=[('kozoynak@',None,None,None,1.)]
    elif n=='book':up(14);sw=[44,-44];rc(9+b,2-4*((t*2)%1),1);sp=1;P=[('book','root',at(.58,.76,.90),Mi*E(-28,0,0),1.0)]
    elif n=='microphone':up(18+12*b,16-12*b);rc(-6+3*S(t,2),0,6*b);P=[('mic','root',at(.80,.70,.98),Mi*E(-10,0,22),1.15),('note','root',at(.14,.40-.28*t,.4),I(14*b),.9*ss(0,.15,t)*(1-ss(.75,1,t))),('note2','root',at(.94,.36-.28*((t+.5)%1),.3),I(-14*b),.9*ss(0,.15,(t+.5)%1)*(1-ss(.75,1,(t+.5)%1)))]
    elif n=='headphones':up(12+8*S(t,2));rc(3*S(t,2),0,7*b);P=[('quloqchin@',None,None,None,1.),('note','root',at(.13,.38-.24*t,.4),I(14*b),.9*ss(0,.15,t)*(1-ss(.75,1,t))),('note2','root',at(.94,.34-.24*((t+.5)%1),.3),I(-14*b),.9*ss(0,.15,(t+.5)%1)*(1-ss(.75,1,(t+.5)%1)))]
    elif n=='trophy':up(8+4*b,22+4*b);mv(0,.03*hop(t,2));rc(-2,0,3*b);P=[('cup','root',at(.90,.27,.75)+[0,bob,0],Mi*E(6,0,-8+4*b),1.),('spark','root',at(.70,.12,.6),I(50*b),.5+.3*S(t,2)),('spark2','root',at(.97,.52,.6),I(-50*b),.5-.3*S(t,2))]
    elif n=='gift':up(16);sw=[46,-46];rc(3,0,6*b);P=[('gift','root',at(.60,.755,.86)+[0,bob,0],Mi*E(8,18,0),.9)]
    elif n=='seasonal':up(20+8*S(t,2));rc(-3,0,5*b);P=[('qish@',None,None,None,1.)]+conf(12)
    elif n=='flying':up(3+2*b);rc(-4,0,5+2*b);mv(.02*b,.03+.02*S(t,1,.25));sp=6;P=[(k,None,at(.36,.70,-.1),Mi*E(-64,0,10)*E(0,0,14*S(t,1)),1.12+.04*S(t,2)) for k in('sw','sw2')]
    elif n=='turning':e=env(t,.2,.2);k=np.sin(tau*t);up(4+26*k*e,4-26*k*e);rc(-2,22*k*e,-20*k*e);mv(.07*k*e,0);sp=5
    elif n=='travel':up(5+2*b);rc(0,0,3*b);P=[('bag','root',at(.225,.755,.45),Mi*E(0,-14,5*S(t,1,.2)),1.15)]
    elif n=='captain':up(6+b);rc(-2,0,2*b);sp=1;P=[('kapitan@',None,None,None,1.)]
    elif n=='skeptical':up(12+b,-3);rc(-3,-7,11+1.5*b);sp=1
    elif n=='unimpressed':up(-7+b,-6+b);rc(5+b,-4,8);mv(0,-.03);sp=1
    elif n=='angry':h=S(t,2);up(17+6*h,17-6*h);rc(7+3*h,0,5*S(t,1));mv(.005*S(t,14),0,.06);sq=.016*S(t,4);sp=6
    elif n=='nervous':up(7+5*S(t,8));rc(3,6*S(t,1),-5+2*S(t,2));mv(.0035*S(t,17),0);sp=3;u=(t*2)%1;P=[('drop','root',at(.86,.20+.05*u,.4),I(-18),.85*ss(0,.12,u)*(1-ss(.8,.98,u)))]
    elif n=='sly':up(15+2*b,3);sw=[30,-16];rc(4,-11,-9+2.5*b);sp=1
    elif n=='calm':up(8+5*b);rc(-3+1.5*b,0,1);mv(0,.035*b);sq=.012*b;sp=1
    r['root']=C(E(rx[0],rx[1],0)*E(0,0,rx[2]));T['root']=tuple(Mi.apply(mvv))
    r['wL1']=E(0,sw[0]*.55,-W[0]);r['wL2']=E(0,sw[0]*.75,-W[0]*fold);r['wR1']=E(0,sw[1]*.55,W[1]);r['wR2']=E(0,sw[1]*.75,W[1]*fold);r['fin']=E(0,3*S(t,1,-.1),0);r['sL']=E(0,0,-W[0]*.18);r['sR']=E(0,0,W[1]*.18)
    D=(EMO.get(n) or SAFAR_EXTRA[n])[0]
    for s in 'LR':r['f'+s]=R.from_rotvec(SF.AXF[s]*tau*round(sp*D)*t)
    return r,T,sq,P
def emos(c):return dict(EMO,**(VIVI_EXTRA if c=='v' else SAFAR_EXTRA))
