import numpy as np
from rs import *
from PIL import Image
from scipy import ndimage as N
from scipy.spatial import cKDTree
z=np.load('v_u.npz');V,F,uv=z['V'],z['F'],z['uv'];q=np.load('v_cam.npy');T=3072;S=2200;rot=R.from_euler('xyz',q[:3]);d_=1/q[3]
L=np.load('v_l.npz');fn=np.cross(L['V'][L['F'][:,1]]-L['V'][L['F'][:,0]],L['V'][L['F'][:,2]]-L['V'][L['F'][:,0]]);nv=np.zeros_like(L['V']);[np.add.at(nv,L['F'][:,k],fn) for k in range(3)];nv/=np.linalg.norm(nv,axis=1)[:,None]+1e-12;NV=nv[z['src']]
hi=np.asarray(Image.open('v_clean.png')).astype(float);pv=view(q,V);Z,I,_=rast(pv,F,S)
# UV rastri: har tekselga uchburchak va baritsentrik
_,TI,_=rast(np.c_[uv,np.ones(len(uv))],F,T);ty,tx=np.nonzero(TI>=0);f=F[TI[ty,tx]];P2=np.c_[(tx+.5)/T,(ty+.5)/T];a,b,c=uv[f[:,0]],uv[f[:,1]],uv[f[:,2]]
den=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(b[:,1]-a[:,1]);den=np.where(np.abs(den)<1e-14,1e-14,den);w1=((P2[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(P2[:,1]-a[:,1]))/den;w2=((b[:,0]-a[:,0])*(P2[:,1]-a[:,1])-(P2[:,0]-a[:,0])*(b[:,1]-a[:,1]))/den;w1=w1.clip(0,1);w2=w2.clip(0,1-w1);B=np.c_[1-w1-w2,w1,w2]
X=(V[f]*B[...,None]).sum(1);Nn=(NV[f]*B[...,None]).sum(1);Nn/=np.linalg.norm(Nn,axis=1)[:,None]+1e-9
p=view(q,X);Xr=rot.apply(X);vd=np.array([0,0,d_])-Xr;vd/=np.linalg.norm(vd,axis=1)[:,None];fc=(rot.apply(Nn)*vd).sum(1);u=p[:,0]*S-.5;v=p[:,1]*S-.5;C=np.stack([N.map_coordinates(hi[...,k],[v,u],order=1,mode='nearest') for k in range(3)],1)
Zf=np.where(I>=0,Z,99.);zz=N.map_coordinates(N.minimum_filter(Zf,3),[v,u],order=0,mode='nearest')
front=N.minimum_filter(Zf[::2,::2],25);fr=N.map_coordinates(front,[v/2,u/2],order=0,mode='nearest')
al=N.binary_erosion(hi[...,3]>200,iterations=7);A=N.map_coordinates(al.astype(float),[v,u],order=1)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
w=ss(.05,.30,fc)*(np.abs(zz-p[:,2])<.03)*(p[:,2]-fr<.10)*A
_a=np.array([-.42,.19,.34]);_a/=np.linalg.norm(_a);_h=w>.9;_h&=(np.hypot(u/2-505,v/2-572)<12);print('bilakuzuk t',np.median((X[_h]-[-.03,-.19,.50])@_a).round(3));print('teksel',len(X),'korinadi',(w>.5).mean().round(3))
# --- qismlar
lum=C@[.3,.5,.2];gearc=((C[:,1]<125)&(C[:,2]>C[:,1]+20)&(C[:,2]>C[:,0]+25))|(lum<70);pink=(C[:,0]>C[:,2]+8)
tail=(X[:,0]<-.27)&(X[:,1]<.06)&(X[:,2]<.36)&~((X[:,1]<-.55)&(X[:,2]>.12))
gz=np.load('parts.npy',allow_pickle=True).item() if __import__('os').path.exists('parts.npy') else {}
cL,cR=np.array([-.31,.46,.39]),np.array([.85,.31,.21])
def cap(X,P,r):
    P=np.array(P,float);m=np.zeros(len(X),bool)
    for a_,b_ in zip(P[:-1],P[1:]):
        t=((X-a_)@(b_-a_)/((b_-a_)@(b_-a_))).clip(0,1);m|=np.linalg.norm(X-a_-t[:,None]*(b_-a_),axis=1)<r
    return m
ell=lambda X,c,r:(((X-c)/r)**2).sum(1)<1
def region(X):
    g=ell(X,cL-[0,.015,0],(.18,.245,.24))|ell(X,cR,(.17,.25,.24))
    g|=ell(X,(.20,-.28,.0),(.33,.27,.21))|ell(X,(-.12,-.33,.16),(.17,.24,.17))
    g|=cap(X,[(.40,-.04,.30),(.46,-.12,.31),(.54,-.26,.27),(.53,-.38,.2),(.44,-.45,.08)],.055)
    g|=cap(X,[(.40,-.04,.30),(.42,-.05,.18),(.38,-.12,.05)],.055)
    g|=cap(X,[(-.29,.64,.44),(-.12,.71,.51),(.27,.84,.53),(.6,.73,.46),(.8,.53,.33)],.05)
    g|=cap(X,[(.15,-.08,.43),(.07,-.15,.52),(-.02,-.25,.52),(-.08,-.38,.42),(-.17,-.47,.33),(-.22,-.5,.2)],.07)|cap(X,[(.15,-.08,.43),(.3,-.07,.43),(.42,-.05,.32)],.05)
    s0=np.array([-.03,-.19,.50]);ax=np.array([-.42,.19,.34]);ax/=np.linalg.norm(ax);t=(X-s0)@ax;pass
    er=np.sqrt((((X-[.25,.37,.2])/[.55,.45,.49])**2).sum(1))
    g|=(er>1.035)&(X[:,1]<.60)&(X[:,1]>.06)&(ell(X,cR,(.24,.30,.34))|ell(X,cL,(.22,.28,.30)))&(np.abs(X[:,0]-.25)>.40)
    g|=(X[:,2]<.03)&(X[:,1]<-.07)&(X[:,1]>-.45)&(X[:,0]>-.24)&(X[:,0]<.46)&~T2(X)&((X[:,0]<.40)|(X[:,1]>-.14))
    return g
def T2(X):
    er=np.sqrt((((X-[.25,.37,.2])/[.55,.45,.49])**2).sum(1));return ((X[:,0]<-.27)&(X[:,1]<.06)&(X[:,2]<.36)&~((X[:,1]<-.55)&(X[:,2]>.12)))|((X[:,2]<-.24)&(X[:,1]<.13)&(er>1.08)&(X[:,0]<.5))|((X[:,2]<-.16)&(X[:,1]<-.42)&(X[:,1]>-.8)&(X[:,0]<.05))
BR=.345
gear=region(X)
w=w*~(~gear&gearc&~tail&(((fc<.2)&(X[:,1]<-.03))|((X[:,0]>.36)&(X[:,1]<-.06))))
_s=np.array([-.03,-.19,.50]);_x=np.array([-.42,.19,.34]);_x/=np.linalg.norm(_x);_t=(X-_s)@_x;_r=np.linalg.norm(X-_s-_t[:,None]*_x,axis=1)
w=w*~((_t>.1)&(_r<.24)&~gear&(X[:,2]>.55)&(X[:,0]<.0)&(gearc|((_t>.4)&(lum<130)&~pink))&(X[:,1]<.2)&((_t>.44)|((_t<.27)&(_t>.1))|(X[:,1]>-.06)))
w=w*~((X[:,1]<-.58)&(X[:,2]>.22)&(X[:,0]>-.2)&gearc&~tail&~gear)*~((X[:,0]>.6)&gearc&~gear&(fc<.12)&(X[:,1]<.4))
_r0=np.load('v_rig0.npz')['a'];_m=N.gaussian_filter(N.binary_dilation((I>=0)&_r0[z['src']][F][:,:].any(1)[I.clip(0)],iterations=46)*1.,14);_o=N.map_coordinates(_m,[v,u],order=1);_pw=(_r0[z['src']].astype(float)[f]*B).sum(1);w=w*np.where(_pw<.5,1-ss(.1,.9,_o),1);w=np.where((_pw>.9)&(_t>.30)&(__import__('vivi').bandplane(X)>.02)&(C[:,0]>150)&(fc>.12)&(A>.5)&(np.abs(zz-p[:,2])<.05),np.maximum(w,ss(.12,.3,fc)*A),w)
w=w*~((_pw>.5)&(_t<.44)&(_t>-.02)&~pink&((C[:,0]<150)|(__import__('vivi').bandplane(X)<.02)))
# ko'rinish og'irligini to'r bo'ylab yumshatish: qattiq choklar bo'lmasin
import scipy.sparse as sp
_sv=z['src'][f];_n=len(L['V']);_d=np.bincount(_sv.ravel(),B.ravel(),_n);_wv=np.bincount(_sv.ravel(),(B*w[:,None]).ravel(),_n)/np.maximum(_d,1e-9)
_E=np.r_[L['F'][:,:2],L['F'][:,1:],L['F'][:,[2,0]]];_A=sp.csr_matrix((np.ones(len(_E)),(_E[:,0],_E[:,1])),(_n,_n));_A=((_A+_A.T)>0).astype(float);_D=sp.diags(1/np.maximum(np.asarray(_A.sum(1)).ravel(),1))@_A;_s=_wv.copy()
for _ in range(7):_s=np.minimum(.4*_s+.6*(_D@_s),_wv*.5+.5*_s)
_sm=ss(.25,.85,(_s[_sv]*B).sum(1));w=np.where(gear|gearc|(X[:,1]>.1)&(X[:,2]>.3),w,w*_sm)
good=(w>.6)
reg=lambda X:((X[:,0]<-.27)&(X[:,1]<.06)&(X[:,2]<.36)&~((X[:,1]<-.55)&(X[:,2]>.12)))
def fillv(src,dst,k,kn=.15):
    i=np.nonzero(src)[0];i=np.random.default_rng(0).choice(i,min(len(i),40000),replace=False);d,j=cKDTree(np.c_[X[i],Nn[i]*kn]).query(np.c_[V[dst],NV[dst]*kn],k=k,workers=4);wt=1/(d**2+3e-4);return (C[i][j]*wt[...,None]).sum(1)/wt.sum(1)[:,None]
cy=(C[:,1]>C[:,0]+70)
G0=fillv(good&gearc&~cy&~tail&gear,np.ones(len(V),bool),40);W0=fillv(good&~gearc&~pink&~tail&~gear&(lum>135),np.ones(len(V),bool),60)
sg=np.nonzero(good&~gearc&~pink&~tail&~gear&(lum>150)&(X[:,2]<.75))[0];sg=np.random.default_rng(3).choice(sg,3000,replace=False);D2=((V[:,None]-X[sg][None])**2).sum(2)+.25*((NV[:,None]-Nn[sg][None])**2).sum(2);w_=np.exp(-D2/.12)+1e-9;W1=(w_@C[sg])/w_.sum(1)[:,None];kk=ss(.05,.18,cKDTree(X[good][::9]).query(V,workers=4)[0])[:,None];W0=W0*(1-kk)+W1*kk;_kv=.75*ss(.06,.22,cKDTree(X[good&~gear][::9]).query(V,workers=4)[0])
it=lambda R0:(R0[f]*B[...,None]).sum(1)
fl=np.where(gear[:,None],it(G0),it(W0))
_kf=(_kv[f]*B).sum(1)[:,None];_bs=np.array([196,182,242.])+(np.array([242,230,251.])-[196,182,242])*ss(-.8,.6,Nn[:,1])[:,None];fl=np.where(gear[:,None],fl,fl*(1-_kf)+_bs*_kf)
fl[tail]=np.where((A>.5)[:,None],C,fl)[tail]
_t2=T2(X)&~((np.abs(X[:,0]-.25)<.34)&(X[:,1]<-.72));_dr=np.linalg.norm(X-[-.10,-.50,.10],axis=1) # dumning orqa yuzi: eng yaqin ko'ringan dum rangi
_i=np.nonzero(tail&(w>.6))[0];_i=np.random.default_rng(1).choice(_i,30000,replace=False);_ft=lambda P,D:np.c_[D*1.6,P[:,1],P[:,0]*.3];_dd,_jj=cKDTree(_ft(X[_i],_dr[_i])).query(_ft(X[_t2],_dr[_t2]),k=12,workers=4);_wt=1/(_dd**2+1e-3);_c=(C[_i][_jj]*_wt[...,None]).sum(1)/_wt.sum(1)[:,None];_kk=(1-w[_t2]*(A[_t2]>.5))[:,None];_xt=X[_t2];_D=_dr[_t2];_p=(ss(.24,.44,_D)*(1-.65*ss(.80,1.02,_D)))[:,None];_y=ss(-.62,-.02,_xt[:,1])[:,None];_gr=np.array([44,120,238.])*(1-_y)+np.array([138,92,236.])*_y;_an=np.array([226,214,250.])*(1-_p)+_gr*_p;_f=ss(.03,.16,cKDTree(X[_i]).query(_xt,k=1,workers=4)[0])[:,None];fl[_t2]=_c*(1-_f)+_an*_f
_g=gear&~_t2;_lt=ss(-.7,.8,Nn[:,1]*.8+.35*Nn[:,0]*np.sign(X[:,0]-.25))[:,None];_pal=np.array([34,20,112.])+(np.array([112,72,226.])-[34,20,112])*_lt;fl[_g]=(.4*fl+.6*_pal)[_g]
_u=(~gear&~_t2);_nz=(np.sin(X[:,0]*170+4*np.sin(X[:,1]*23))*np.sin(X[:,1]*60+3*np.sin(X[:,2]*31)))[:,None];_ao=(1-.13*np.exp(-((X[:,1]+.10)/.07)**2)*(np.abs(X[:,0]-.25)<.45))[:,None];fl[_u]=(fl*_ao+_nz*np.array([1.5,1.5,.6]))[_u]
# o'ng quloqchin tashqi yuzi = chap quloqchinning ko'zgudagi aksi
nn_=(cR-cL)/np.linalg.norm(cR-cL);m_=(cR+cL)/2;r_=ell(X,cR,(.19,.27,.26));Xm=X[r_]-2*((X[r_]-m_)@nn_)[:,None]*nn_
i=np.nonzero(good&ell(X,cL,(.22,.28,.28))&gear&(gearc|cy))[0];dd,jj=cKDTree(X[i]).query(Xm,k=3,workers=4);k_=(1-ss(.03,.06,dd[:,0]))[:,None];fl[r_]=C[i][jj].mean(1)*k_+fl[r_]*(1-k_)
O=C*w[:,None]+fl*(1-w[:,None]);im=np.zeros((T,T,3));im[ty,tx]=O;m=np.zeros((T,T),bool);m[ty,tx]=1
di,ix=N.distance_transform_edt(~m,return_indices=True);im=im[ix[0],ix[1]];Image.fromarray(im.clip(0,255).astype('uint8')).save('v_texc.png')
# tez ko'rish uchun uch ranglari
vc=np.stack([N.map_coordinates(im[...,k],[uv[:,1]*T-.5,uv[:,0]*T-.5],order=1) for k in range(3)],1);np.savez('v_c.npz',V=V,F=F,C=vc)
