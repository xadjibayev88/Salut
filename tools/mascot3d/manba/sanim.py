import sys
from vanim import *
import safar as K, sface
import vanim
vanim.K=K;vanim.BOX=sface.BOX
def tex():
    T=dict(np.load(HERE+'/s_texc.npz'));from scipy import ndimage as N
    V=K.G['wingR_V'].reshape(-1,3);F=K.G['wingR_F'];n=np.zeros_like(V);fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);[np.add.at(n,F[:,k],fn) for k in range(3)];n/=np.linalg.norm(n,axis=1)[:,None]+1e-12
    X=K.M.apply(V);vd=np.array([0,0,1/K.Q[3]])-X;vd/=np.linalg.norm(vd,axis=1)[:,None];fc=(K.M.apply(n)*vd).sum(1).reshape(-1,56);h,w=T['wingR'].shape[:2];i,j=np.mgrid[0:h,0:w];f=N.map_coordinates(fc,[i/(h-1)*(fc.shape[0]-1),(j+.5)/w*56],order=1,mode='grid-wrap');k=np.clip((.12-f)/.14,0,1)[...,None]*(n[:,1].reshape(-1,56).mean()*0+1);T['wingR']=(T['wingR']*(1-k)+T['wingL']*k).astype('uint8');return T
class Safar:
    def __init__(s,px=700,spp=16):
        s.sc,s.cam=scene();T=tex();s.q=K.Q;s.P=[]
        for k in K.G.files:
            if not k.endswith('_V'):continue
            n=k[:-2];b=base(n);V=K.G[k].reshape(-1,3)
            m=material(n,col=(.004,.005,.035),rim=False) if b=='fan' else material(n,col=(.002,.002,.012),rim=False) if b=='disc' else material(n,image(n,T[n]),rim=dict(hub=0,cone=.15,cowl=.4,wing=.6).get(b,.75))
            s.P.append((mesh(n,V,K.G[n+'_F'],m,NV.get(b)),V,K.weights(n,V)))
        L=dict(V=K.G['fus_V'].reshape(-1,3),F=K.G['fus_F']);s.dV,dF,du,k=decal(L,s.q,np.ones(len(L['V']),bool));s.dw=K.weights('fus',s.dV);f=np.load(HERE+'/s_faces.npz');u=du.copy();u[:,1]=1-u[:,1];s.d={n:mesh('f_'+n,s.dV,dF,amat(n,image('f_'+n,f[n])),uv=u) for n in f.files}
        s.p=PropSet(K.props());s.sc.render.resolution_x=s.sc.render.resolution_y=px;s.sc.cycles.samples=spp;s.zoom=.86
    def set(s,name,t,face=None):
        r,T,P=K.solve(name,t);W,T=K.RIG.fk(r,T)
        for o,V,w in s.P:setco(o,K.RIG.lbs(V,w,W,T))
        face=face or('blink' if name in K.BLINK and .46<t<.52 else name)
        for n,o in s.d.items():
            o.hide_render=n!=face
            if n==face:setco(o,K.RIG.lbs(s.dV,s.dw,W,T))
        s.p.set(P,K,t,W,T)
    def render(s,fn):camera(s.cam,s.q,0,0,s.zoom);s.sc.render.filepath=fn;bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    a=sys.argv
    if a[1]=='stills':
        c=Safar(520,12)
        for n in (a[2].split(',') if len(a)>2 else K.NAMES):c.set(n,.27);c.render(f'{HERE}/st/s_{n}.png')
    else:
        n,px,fps=a[2],int(a[3]),int(a[4]);c=Safar(px,16);N_=round(K.DUR[n]*fps);os.makedirs(f'{HERE}/fr/s_{n}',exist_ok=True)
        for i in range(N_):c.set(n,i/N_);c.render(f'{HERE}/fr/s_{n}/{i:03d}.png')
