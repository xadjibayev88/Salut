"""Umumiy: suyak FK, teri (LBS), IK, buyumlar, GLB yozuvchi. O'qlar: x o'ng, y tepa, z old."""
import numpy as np,json,struct,io
from scipy.spatial.transform import Rotation as R
from scipy.optimize import least_squares
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
E=lambda x=0,y=0,z=0:R.from_euler('yxz',[y,x,z],degrees=True)
class Rig:
    def __init__(s,J):s.n=[j[0] for j in J];s.par=[s.n.index(j[1]) if j[1] else -1 for j in J];s.p=np.array([j[2] for j in J],float);s.i={k:i for i,k in enumerate(s.n)}
    def fk(s,rot={},tr={}):
        W=[];T=[]
        for i,k in enumerate(s.n):
            r=rot.get(k,R.identity());t=np.asarray(tr.get(k,(0,0,0)),float);a=s.par[i]
            if a<0:W.append(r);T.append(s.p[i]+t)
            else:W.append(W[a]*r);T.append(T[a]+W[a].apply(s.p[i]-s.p[a]+t))
        return W,np.array(T)
    def lbs(s,V,wt,W,T):
        o=np.zeros_like(V)
        for i in range(len(s.n)):
            k=wt[:,i]>1e-4
            if k.any():o[k]+=wt[k,i,None]*(W[i].apply(V[k]-s.p[i])+T[i])
        return o
    def ik(s,rot,tr,chain,tip,target,x0=None,reg=.05,aim=None):
        """chain bo'g'imlarini burib, chain[-1] dagi tip nuqtasini nishonga olib boradi"""
        m=len(chain);x0=np.zeros(3*m) if x0 is None else x0;L=chain[-1]
        def f(x):
            q=dict(rot);q.update({c:R.from_rotvec(x[3*i:3*i+3]) for i,c in enumerate(chain)});W,T=s.fk(q,tr);j=s.i[L];e=[(W[j].apply(np.asarray(tip)-s.p[j])+T[j]-target)*3,x*reg]
            if aim is not None:e.append((W[j].apply(aim[0])-aim[1])*aim[2])
            return np.concatenate(e)
        r=least_squares(f,x0,max_nfev=40);rot.update({c:R.from_rotvec(r.x[3*i:3*i+3]) for i,c in enumerate(chain)});return r.x
# ------------------------------------------------ buyumlar (V,F,rang)
def lit(V,F,col,amb=.62,spec=.25):
    V=np.asarray(V,float);F=np.asarray(F,int);n=np.zeros_like(V);f=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);[np.add.at(n,F[:,k],f) for k in range(3)];n/=np.linalg.norm(n,axis=1)[:,None]+1e-12
    l=np.array([-.35,.75,.56]);d=(n@l)*.5+.5;h=np.clip(n@np.array([-.2,.45,.87]),0,1)**24;r=np.clip(1-np.abs(n[:,2]),0,1)**3*np.clip(.5+n[:,0],0,1);c=np.asarray(col,float);c=np.broadcast_to(c,V.shape)
    return V,F,np.clip(c*(amb+(1-amb)*1.25*d)[:,None]+h[:,None]*spec*255+r[:,None]*np.array([20,60,70])*.6,0,255)
def join(*P):
    V=[];F=[];C=[];o=0
    for v,f,c in P:V.append(v);F.append(np.asarray(f)+o);C.append(c);o+=len(v)
    return np.concatenate(V),np.concatenate(F),np.concatenate(C)
def tf(P,s=1,r=None,t=(0,0,0)):v=P[0]*s;v=r.apply(v) if r is not None else v;return v+np.array(t),P[1],P[2]
def sphere(c=(0,0,0),r=1.,n=20):
    u=np.linspace(0,np.pi,n);v=np.linspace(0,2*np.pi,2*n,endpoint=False);P=np.array([[np.sin(a)*np.cos(b),np.cos(a),np.sin(a)*np.sin(b)] for a in u for b in v]);m=2*n;F=[]
    for i in range(n-1):
        for j in range(m):a,b,c_,d=i*m+j,i*m+(j+1)%m,(i+1)*m+j,(i+1)*m+(j+1)%m;F+=[(a,b,c_),(b,d,c_)]
    return P*r+np.array(c),np.array(F)
def lathe(prof,n=40):
    a=np.linspace(0,2*np.pi,n,endpoint=False);V=np.array([[r*np.cos(t),y,r*np.sin(t)] for r,y in prof for t in a]);F=[]
    for i in range(len(prof)-1):
        for j in range(n):p,q,r,s=i*n+j,i*n+(j+1)%n,(i+1)*n+j,(i+1)*n+(j+1)%n;F+=[(p,r,q),(q,r,s)]
    return V,np.array(F)
def tube(P,r,n=12):
    P=np.asarray(P,float);t=np.gradient(P,axis=0);t/=np.linalg.norm(t,axis=1)[:,None];u=np.array([0,0,1.]) if abs(t[0][2])<.9 else np.array([1.,0,0]);V=[];r=np.broadcast_to(r,len(P));a=np.linspace(0,2*np.pi,n,endpoint=False)
    for p,d,q in zip(P,t,r):u=u-(u@d)*d;u/=np.linalg.norm(u);w=np.cross(d,u);V+=[p+q*(np.cos(b)*u+np.sin(b)*w) for b in a]
    F=[]
    for i in range(len(P)-1):
        for j in range(n):p,q,s,z=i*n+j,i*n+(j+1)%n,(i+1)*n+j,(i+1)*n+(j+1)%n;F+=[(p,q,s),(q,z,s)]
    V+=[P[0],P[-1]];m=len(V);F+=[(m-2,(j+1)%n,j) for j in range(n)]+[(m-1,(len(P)-1)*n+j,(len(P)-1)*n+(j+1)%n) for j in range(n)];return np.array(V),np.array(F)
def puff(O,d,bev=.35,rings=7,rad=0):
    """yassi shaklni yumaloq qirrali hajmga aylantirish (yulduz, yurak, harf)"""
    O=np.asarray(O,float);n=len(O);c=O.mean(0);t=np.roll(O,-1,0)-np.roll(O,1,0);t/=np.linalg.norm(t,axis=1)[:,None]+1e-9;N_=np.c_[t[:,1],-t[:,0]];
    if (N_*(O-c)).sum()<0:N_=-N_
    V=[];
    for a in np.linspace(-np.pi/2,np.pi/2,rings):V.append(np.c_[(O-N_*bev*d*(1-np.cos(a))) if not rad else c+(O-c)*(1-(1-np.cos(a))*rad),np.full(n,np.sin(a)*d/2)])
    V=np.concatenate(V);F=[]
    for i in range(rings-1):
        for j in range(n):p,q,s,z=i*n+j,i*n+(j+1)%n,(i+1)*n+j,(i+1)*n+(j+1)%n;F+=[(p,q,s),(q,z,s)]
    import mapbox_earcut as me
    I=V[-n:,:2];T=me.triangulate_float64(I,np.array([n],np.uint32)).reshape(-1,3);b=(rings-1)*n;F=np.r_[np.array(F),T+b,T[:,::-1]]
    A=I[T];B=A[:,1]-A[:,0];D=A[:,2]-A[:,0];s_=(B[:,0]*D[:,1]-B[:,1]*D[:,0]).sum()
    if s_<0:F[-2*len(T):]=F[-2*len(T):][:,::-1]
    # tomonlarni tashqariga
    v=np.einsum('ij,ij->i',V[F[:2*n*(rings-1),0]],np.cross(V[F[:2*n*(rings-1),1]],V[F[:2*n*(rings-1),2]])).sum()
    if v<0:F[:2*n*(rings-1)]=F[:2*n*(rings-1)][:,::-1]
    return V,F
def heart(s=.2):
    t=np.linspace(0,2*np.pi,90,endpoint=False);O=np.c_[16*np.sin(t)**3,13*np.cos(t)-5*np.cos(2*t)-2*np.cos(3*t)-np.cos(4*t)]/16*s;V,F=puff(O,s*.8,.42,17,rad=.62);r=np.hypot(V[:,0]/s,V[:,1]/s);V[:,2]*=np.clip(1.15-.45*r**2,.3,1.2);g=np.clip(V[:,1:2]/s*.5+.5,0,1);return lit(V,F,np.array([255,40,190])*(1-g)+np.array([255,125,220])*g,.72,.3)
def star(s=.13,col=(255,205,70)):
    a=np.linspace(0,2*np.pi,10,endpoint=False)+np.pi/2;r=np.where(np.arange(10)%2==0,1,.52);C=np.c_[r*np.cos(a),r*np.sin(a)]*s;O=[]
    for i in range(10):
        p,c,q=C[i-1],C[i],C[(i+1)%10];k=.32;A=c+(p-c)*k;B=c+(q-c)*k;O+=[(1-t)**2*A+2*t*(1-t)*c+t*t*B for t in np.linspace(0,1,7)]
    V,F=puff(np.array(O),s*.6,.4,9);rr=np.hypot(V[:,0],V[:,1])/s;V[:,2]*=np.clip(1.3-rr*.8,.35,1.3);return lit(V,F,col,.72,.35)
def glyph(kind,s=.12,col=(235,235,255)):
    if kind=='Z':return lit(*puff(np.array([(-.5,.5),(.5,.5),(.5,.3),(-.12,-.3),(.5,-.3),(.5,-.5),(-.5,-.5),(-.5,-.3),(.12,.3),(-.5,.3)])*s,s*.25,.12,5),col,.8,.1)
    P=lit(*puff(np.array([(-.17,.6),(-.08,.68),(.08,.68),(.17,.6),(.09,-.12),(0,-.17),(-.09,-.12)])*s*1.2,s*.3,.2,7),col,.8,.15);v,f=sphere((0,-.42*s,0),.13*s,12);return join(P,lit(v,f,col,.8,.15))
def confetti(n,seed,box,s=.035):
    r=np.random.default_rng(seed);C=[(255,90,160),(255,190,60),(70,220,235),(150,110,255),(90,230,150),(255,120,80)];O=[]
    for i in range(n):
        w=s*r.uniform(.7,1.4);h=s*r.uniform(.5,1.1);k=r.uniform(-.5,.5);u=np.linspace(-1,1,5);V=np.array([(a*w,b*h,k*w*(a*a)) for a in u for b in(-1,1)]);F=[]
        for j in range(4):a=2*j;F+=[(a,a+1,a+2),(a+1,a+3,a+2),(a,a+2,a+1),(a+1,a+2,a+3)]
        c=np.array(C[i%6],float);O.append((V,np.array(F),np.tile(c,(10,1))*np.linspace(.85,1.1,10)[:,None].clip(0,1),r.uniform(box[0],box[1]),r.uniform(-180,180,3),r.uniform(0,1)))
    return O
# ------------------------------------------------ GLB
class GLB:
    def __init__(s):s.b=bytearray();s.g=dict(asset=dict(version='2.0',generator='vivi-safar'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)],animations=[],skins=[],extensionsUsed=['KHR_materials_unlit'])
    def view(s,d,tg=None):
        while len(s.b)%4:s.b.append(0)
        v=dict(buffer=0,byteOffset=len(s.b),byteLength=len(d));tg and v.update(target=tg);s.b+=d;s.g['bufferViews'].append(v);return len(s.g['bufferViews'])-1
    def acc(s,a,typ,tg=None,norm=False,mm=False):
        a=np.ascontiguousarray(a);ct={'float32':5126,'uint32':5125,'uint16':5123,'uint8':5121}[a.dtype.name];d=dict(bufferView=s.view(a.tobytes(),tg),componentType=ct,count=len(a),type=typ)
        if norm:d['normalized']=True
        if mm:x=a.reshape(len(a),-1);d.update(min=x.min(0).tolist(),max=x.max(0).tolist())
        s.g['accessors'].append(d);return len(s.g['accessors'])-1
    def tex(s,im,q=92):
        f=io.BytesIO();a=im.mode=='RGBA';im.save(f,'PNG',optimize=True) if a else im.save(f,'JPEG',quality=q,subsampling=0);s.g['images'].append(dict(bufferView=s.view(f.getvalue()),mimeType='image/png' if a else 'image/jpeg'));s.g['textures'].append(dict(sampler=0,source=len(s.g['images'])-1));return len(s.g['textures'])-1
    def mat(s,name,tex=None,alpha=False,double=False):
        m=dict(name=name,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.9),extensions=dict(KHR_materials_unlit={}))
        if tex is not None:m['pbrMetallicRoughness']['baseColorTexture']=dict(index=tex)
        if alpha:m['alphaMode']='BLEND'
        if double:m['doubleSided']=True
        s.g['materials'].append(m);return len(s.g['materials'])-1
    def mesh(s,name,V,F,mat,uv=None,col=None,wt=None,N=None):
        a=dict(POSITION=s.acc(V.astype('f4'),'VEC3',34962,mm=True))
        if uv is not None:a['TEXCOORD_0']=s.acc(uv.astype('f4'),'VEC2',34962)
        if col is not None:c=np.asarray(col)/255.;c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);a['COLOR_0']=s.acc(np.c_[c,np.ones(len(c))].astype('f4'),'VEC4',34962)
        if wt is not None:
            j=np.argsort(-wt,1)[:,:4];w=np.take_along_axis(wt,j,1);w=w/w.sum(1)[:,None];j=np.where(w>0,j,0);a['JOINTS_0']=s.acc(j.astype('u2'),'VEC4',34962);a['WEIGHTS_0']=s.acc(w.astype('f4'),'VEC4',34962)
        s.g['meshes'].append(dict(name=name,primitives=[dict(attributes=a,indices=s.acc(F.astype('u4').ravel(),'SCALAR',34963),material=mat)]));return len(s.g['meshes'])-1
    def node(s,parent=None,**k):
        s.g['nodes'].append(k);i=len(s.g['nodes'])-1;(s.g['scenes'][0]['nodes'] if parent is None else s.g['nodes'][parent].setdefault('children',[])).append(i);return i
    def anim(s,name,times,ch):
        """ch: (node, path, qiymatlar, interp)"""
        ti=s.acc(np.asarray(times,'f4'),'SCALAR',mm=True);A=dict(name=name,samplers=[],channels=[])
        for n,p,v,it in ch:v=np.asarray(v,'f4');A['samplers'].append(dict(input=ti,output=s.acc(v,'VEC4' if v.shape[1]==4 else 'VEC3'),interpolation=it));A['channels'].append(dict(sampler=len(A['samplers'])-1,target=dict(node=n,path=p)))
        s.g['animations'].append(A)
    def save(s,fn):
        while len(s.b)%4:s.b.append(0)
        s.g['buffers']=[dict(byteLength=len(s.b))];g={k:v for k,v in s.g.items() if v!=[]};j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(fn,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(s.b))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(s.b),0x004E4942)+bytes(s.b))
