import numpy as np,time
from rs import *
from plane import *
from PIL import Image
from scipy import ndimage as N
from scipy.optimize import minimize
S=260;al=np.asarray(Image.open('s_cut.png').resize((S,S),Image.LANCZOS))[...,3]>127;D=np.minimum(N.distance_transform_edt(~al)+N.distance_transform_edt(al),14)
K=list(P0);q0=np.r_[np.load('s_fit.npy'),.1,0,.03,0,0]
st=np.r_[[.06,.06,.06,.08,.02,.02,.03],[.05,.04,.1,.05,.05,.05,.05,.04,.05,.06,.05,.06,.05,.04,.03,.15,.3,.06,.05,.08]]
LM=[('hubL',(490,683)),('hubR',(970,623))]
def ev(q):
    p=dict(zip(K,q[7:]));d=build(p);V,F=cat(d);pv=view(q[:7],V);Z,I,B=rast(pv,F,S);M=I>=0;x=M^al;c=(x*D).sum()/al.sum();l=0
    for n,t in LM:
        h=view(q[:7],d[n][0]).mean(0)[:2]*1100;l+=np.hypot(*(h-t))
    # dvigatel labining o'lchami
    e=view(q[:7],d['cowlL'][0])[:,:2]*1100;l+=.6*abs(e[:,0].max()-568)+.6*abs(e[:,1].max()-778)+.4*abs(e[:,1].min()-600);e=view(q[:7],d['cowlR'][0])[:,:2]*1100;l+=.6*abs(e[:,0].max()-1028)+.4*abs(e[:,1].max()-718)
    k=view(q[:7],d['coneL'][0])[:,:2]*1100;l+=.5*np.hypot(*(k[0]-[322,748]));k=view(q[:7],d['wingR'][0])[:,:2]*1100;l+=.4*abs(k[:,0].max()-1048)+.4*abs(k[:,1].min()-452);k=view(q[:7],d['coneR'][0])[:,:2]*1100;l+=.4*abs(k[:,1].max()-722)+.4*abs(k[:,0].min()-768)
    return c,l,M,p
def cost(q):
    if not .02<q[3]<.95:return 9
    c,l,_,_=ev(q);return c+l*.003+.10*np.mean((q[7:]/st[7:])**2)*.2
t=time.time();q=q0
for it in range(2):
    r=minimize(cost,q,method='Powell',options=dict(maxfev=1500,direc=np.diag(st*(.5**it)),xtol=1e-3,ftol=1e-4));q=r.x;c,l,M,p=ev(q);print(round(time.time()-t),round(r.fun,4),'IoU',round((M&al).sum()/(M|al).sum(),4),'lm',round(l,1),flush=True)
print(q[:7].round(3),{k:round(v,3) for k,v in p.items()});np.save('s_fit.npy',q)
