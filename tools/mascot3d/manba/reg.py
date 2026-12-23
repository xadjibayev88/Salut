import trimesh,numpy as np,sys
from PIL import Image
from scipy import ndimage as N
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation as R
n=sys.argv[1];m=trimesh.load(f'../hyl/{n}1234.glb',force='mesh')
cs=m.split(only_watertight=False) if n=='v' else [m]
m=max(cs,key=lambda c:len(c.vertices)) if n=='v' else m
V=np.asarray(m.vertices);V=V-(V.max(0)+V.min(0))/2
P=m.sample(60000)-(m.vertices.max(0)+m.vertices.min(0))/2
print(V.min(0),V.max(0))
S=200;al=np.asarray(Image.open(n+'_cut.png').resize((S,S),Image.LANCZOS))[...,3]>127
def proj(q,P):
    rx,ry,rz,f,tx,ty,s=q;X=R.from_euler('xyz',[rx,ry,rz]).apply(P);d=1/max(f,.02);z=d/np.maximum(d-X[:,2],.05);return np.c_[.5+tx+s*X[:,0]*z,.5+ty-s*X[:,1]*z]
def mask(q):
    u=(proj(q,P)*S).astype(int);k=((u>=0)&(u<S)).all(1);M=np.zeros((S,S),bool);M[u[k,1],u[k,0]]=1;return N.binary_closing(M,iterations=1)
D=np.minimum(N.distance_transform_edt(~al)+N.distance_transform_edt(al),12)
def cost(q):
    if not 0<=q[3]<.95:return 9
    x=mask(q)^al;return (x*D).sum()/al.sum()
res=[]
yaws=[.2,.5,.8] if n=='s' else [-.5,-.2,.1,.4]
for y in yaws:
  for p in ([-.3,0,.3] if n=='s' else [0]):
    q=np.array([p,y,.2 if n=='s' else 0,.4,0,0,.45 if n=='s' else .42])
    r=minimize(cost,q,method='Nelder-Mead',options=dict(maxiter=330,initial_simplex=np.vstack([q]+[q+np.eye(7)[i]*[.2,.2,.2,.15,.04,.04,.06][i] for i in range(7)])))
    M=mask(r.x);res.append((r.fun,(M&al).sum()/(M|al).sum(),r.x));print(y,p,round(r.fun,3),round(res[-1][1],3),r.x.round(3),flush=True)
b=min(res,key=lambda t:t[0]);np.save(n+'_cam.npy',b[2]);M=mask(b[2]);Image.fromarray(np.dstack([M*255,al*255,al*0]).astype('uint8')).resize((700,700)).save(n+'_reg.png')
