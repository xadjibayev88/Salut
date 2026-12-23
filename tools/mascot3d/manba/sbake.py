import numpy as np
from rs import *;from plane import *
from PIL import Image
from scipy import ndimage as N
from scipy.interpolate import RBFInterpolator as RBF
from scipy.spatial import cKDTree
Q=np.load('s_fit.npy');q=Q[:7];d=build(dict(zip(P0,Q[7:])));S=1100
hi=np.asarray(Image.open('s_hi.png')).astype(float);al=hi[::2,::2,3]>127
names=list(d);grp=lambda n:'eng'+n[-1] if n[:-1] in('cowl','cone','hub','disc','fan') else n
def rid(d):
    V,F=cat(d);pid=np.concatenate([np.full(len(d[n][1]),i) for i,n in enumerate(names)]);Z,I,B=rast(view(q,V),F,S);return Z,np.where(I>=0,pid[I],-1)
rot=R.from_euler('xyz',q[:3])
def shift(V,du):
    """ekrandagi siljish (0..1) -> 3D"""
    z=view(q,V)[:,2];return V+rot.inv().apply(np.c_[du[:,0]/(q[6]*z),-du[:,1]/(q[6]*z),0*z])
LMK={'engL':[('top',(484,612)),('right',(557,682)),('bot',(473,778)),('cone',(320,735)),('hub',(485,687)),('il',(440,687)),('ir',(548,687)),('it',(497,630)),('ib',(492,746))],'engR':[('right',(1027,616)),('top',(979,553)),('bot',(902,722)),('cone',(767,706)),('hub',(965,620)),('il',(930,612)),('ir',(1008,626)),('it',(966,565)),('ib',(976,672))],'wingL':[('rootr',(574,600))],}
from scipy.optimize import least_squares
def engpose(V,x,piv):
    s_,sz,rx,ry,rz,tx,ty,tz=x;W=(V-piv)*[1+s_,1+s_,1+sz];return R.from_euler('xyz',[rx,ry,rz]).apply(W)+piv+[tx,ty,tz]
def englm(dd_,g,cv0,hub,cone):
    out=[];cv=view(q,cv0)[:,:2]*S;w=cv.reshape(46,72,2)[38];H=(view(q,hub)[:,:2]*S).mean(0);C=(view(q,cone)[:,:2]*S)[0]
    for nme,t in LMK[g]:
        if nme=='hub':p=H
        elif nme=='cone':p=C
        elif nme[0]=='i':p=w[{'l':w[:,0].argmin(),'r':w[:,0].argmax(),'t':w[:,1].argmin(),'b':w[:,1].argmax()}[nme[1]]]
        else:p=cv[{'top':cv[:,1].argmin(),'bot':cv[:,1].argmax(),'right':cv[:,0].argmax()}[nme]]
        ax={'l':0,'r':0,'t':1,'b':1}.get(nme[1]) if nme[0]=='i' else {'top':1,'bot':1,'right':0}.get(nme)
        e=p-np.array(t);out+= list(e) if ax is None else [e[ax]*1.5]
    return np.array(out)
for sd in 'LR':
    g='eng'+sd;piv=d['cowl'+sd][0].mean(0);cone0=d['cone'+sd][0]
    fn=lambda x:np.r_[englm(d,g,*[engpose(d[n+sd][0],x,piv) for n in('cowl','hub','cone')]),x*[40,20,30,30,5,20,20,20]]
    r=least_squares(fn,np.zeros(8),diff_step=1e-3);print(g,np.abs(fn(r.x)[:-8]).round(1),r.x.round(3))
    for n in('cowl','cone','hub','disc','fan'):d[n+sd]=(engpose(d[n+sd][0],r.x,piv),d[n+sd][1])
for it in range(4):
    Z,L=rid(d);M=L>=0;ed=M&~N.binary_erosion(M);er=al&~N.binary_erosion(al);ry,rx=np.nonzero(er);ga=N.gaussian_filter(al.astype(float),3);gm=N.gaussian_filter(M.astype(float),3)
    nr=np.stack([N.sobel(ga,1)[er],N.sobel(ga,0)[er]],1);nr/=np.linalg.norm(nr,axis=1)[:,None]+1e-9;T=cKDTree(np.c_[rx,ry])
    ey,ex=np.nonzero(ed);nm=np.stack([N.sobel(gm,1)[ed],N.sobel(gm,0)[ed]],1);nm/=np.linalg.norm(nm,axis=1)[:,None]+1e-9;lab=L[ey,ex]
    dd,ii=T.query(np.c_[ex,ey],k=12);ok=(nr[ii]*nm[:,None]).sum(2)>.75;dd=np.where(ok&(dd<30),dd,1e9);b=dd.argmin(1);good=dd.min(1)<1e8;tgt=np.c_[rx,ry][ii[np.arange(len(b)),b]]
    print(it,'IoU',round((M&al).sum()/(M|al).sum(),4),'kontur',dd.min(1)[good].mean().round(2))
    for g in sorted(set(map(grp,names))):
        mem=[n for n in names if grp(n)==g];ix=[names.index(n) for n in mem];k=good&np.isin(lab,ix);src=np.c_[ex,ey][k].astype(float)[::4];dst=tgt[k].astype(float)[::4]
        if g[:3]=='eng':continue
        ls=[];lt=[]
        if g in LMK:
            cv=view(q,d['cowl'+g[-1]][0])[:,:2]*S if g[:3]=='eng' else view(q,d[g][0])[:,:2]*S
            for nme,t in LMK[g]:
                if nme=='hub':p=(view(q,d['hub'+g[-1]][0])[:,:2]*S).mean(0)
                elif nme[0]=='i':w=cv.reshape(46,72,2)[38];p=w[{'l':w[:,0].argmin(),'r':w[:,0].argmax(),'t':w[:,1].argmin(),'b':w[:,1].argmax()}[nme[1]]]
                elif nme=='cone':p=(view(q,d['cone'+g[-1]][0])[:,:2]*S)[0]
                elif nme=='rootr':p=cv[cv[:,0].argmax()]
                else:p=cv[{'top':cv[:,1].argmin(),'bot':cv[:,1].argmax(),'right':cv[:,0].argmax()}[nme]]
                ls.append(p);lt.append(t)
        if g[:3]=='eng':
            s_=np.array(ls);t_=np.array(lt,float);f=RBF(s_,t_-s_,kernel='thin_plate_spline',smoothing=60.,degree=1)
        else:
            if ls:src=np.r_[src,np.array(ls)];dst=np.r_[dst,np.array(lt,float)]
            if len(src)<8:continue
            u,ui=np.unique(src,axis=0,return_index=True);src,dst=src[ui],dst[ui]
            # ichki langarlar: korpus markazi joyida qolsin
            if g=='fus':
                a=np.array([[700,600],[800,560],[600,620],[760,480],[850,560]],float);src=np.r_[src,a];dst=np.r_[dst,a]
            f=RBF(src,dst-src,kernel='thin_plate_spline',smoothing=len(src)*4.,degree=1)
        for n in mem:
            V,F=d[n];p=view(q,V)[:,:2]*S;du=np.clip(f(p),-32,32)/S;d[n]=(shift(V,du*(1. if it<2 else .8)),F)
Z,L=rid(d);M=L>=0;print('yakun IoU',round((M&al).sum()/(M|al).sum(),4))
np.savez('s_geo.npz',**{n+'_V':v for n,(v,f) in d.items()},**{n+'_F':f for n,(v,f) in d.items()})
sh=np.zeros((S,S,3));COL=np.random.default_rng(3).uniform(60,255,(20,3));sh=np.where(M[...,None],COL[L],0);r=hi[::2,::2];Image.fromarray((.35*sh+.65*r[...,:3]*(r[...,3:]/255)).astype('uint8')[270:830]).save('p.png')
