import numpy as np,numba as nb
from scipy.spatial.transform import Rotation as R
def view(q,P):
    """-> (u,v 0..1, chuqurlik: katta=yaqin)"""
    rx,ry,rz,f,tx,ty,s=q;X=R.from_euler('xyz',[rx,ry,rz]).apply(P);d=1/max(f,.02);z=d/np.maximum(d-X[:,2],.05);return np.c_[.5+tx+s*X[:,0]*z,.5+ty-s*X[:,1]*z,z]
@nb.njit(cache=True)
def _r(p,F,S,Z,I,B):
    for t in range(len(F)):
        a,b,c=p[F[t,0]],p[F[t,1]],p[F[t,2]];d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-12:continue
        x0=max(int(min(a[0],b[0],c[0])),0);x1=min(int(max(a[0],b[0],c[0]))+1,S-1);y0=max(int(min(a[1],b[1],c[1])),0);y1=min(int(max(a[1],b[1],c[1]))+1,S-1)
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                X=x+.5;Y=y+.5;v=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d;w=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d;u=1-v-w
                if u<-1e-6 or v<-1e-6 or w<-1e-6:continue
                z=u*a[2]+v*b[2]+w*c[2]
                if z>Z[y,x]:Z[y,x]=z;I[y,x]=t;B[y,x,0]=u;B[y,x,1]=v;B[y,x,2]=w
def rast(p,F,S):
    p=p.copy();p[:,:2]*=S;Z=np.full((S,S),-1e9);I=np.full((S,S),-1);B=np.zeros((S,S,3));_r(p,F.astype(np.int64),S,Z,I,B);return Z,I,B
