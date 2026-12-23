"""Vivi sahnasi. python vr.py out_ yaw,pitch ..."""
import bpy,numpy as np,sys,os
from sr import *
from PIL import Image
def smoothstep(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def tailmask(X):
    er=np.sqrt((((X-[.25,.37,.2])/[.55,.45,.49])**2).sum(1));return ((X[:,0]<-.27)&(X[:,1]<.06)&(X[:,2]<.36)&~((X[:,1]<-.55)&(X[:,2]>.12)))|((X[:,2]<-.24)&(X[:,1]<.13)&(er>1.08)&(X[:,0]<.5))
ROOT=np.array([-.17,-.50,.12])
def hairpts(V,F,uv,tex,n=38000,seed=2):
    r=np.random.default_rng(seed);c=V[F].mean(1);k=np.nonzero(tailmask(c))[0];a=np.linalg.norm(np.cross(V[F[k,1]]-V[F[k,0]],V[F[k,2]]-V[F[k,0]]),axis=1);i=k[r.choice(len(k),n,p=a/a.sum())];b=r.dirichlet((1,1,1),n)
    P=(V[F[i]]*b[...,None]).sum(1);fn=np.cross(V[F[i,1]]-V[F[i,0]],V[F[i,2]]-V[F[i,0]]);fn/=np.linalg.norm(fn,axis=1)[:,None]+1e-12;t=(uv[F[i]]*b[...,None]).sum(1);T=tex.shape[0];C=tex[(t[:,1]*T).astype(int).clip(0,T-1),(t[:,0]*T).astype(int).clip(0,T-1),:3]/255.
    lm=C.mean(1);bad=lm<.16;C[bad]=C[~bad][r.integers(0,(~bad).sum(),bad.sum())] if bad.any() else C[bad]
    d=P-ROOT;D=np.linalg.norm(d,axis=1);d/=D[:,None];d+=np.array([-.15,.25,-.1]);tg=d-(d*fn).sum(1)[:,None]*fn;tg/=np.linalg.norm(tg,axis=1)[:,None]+1e-9;L=(.024+.052*smoothstep(.15,.65,D))*r.uniform(.6,1.25,n)
    cl=np.random.default_rng(5).normal(size=(400,3))*.35;ci=(np.abs(np.sin(P@np.array([31.,57,23])))*399).astype(int);dr=tg*.95+fn*.42+cl[ci]*.55+r.normal(size=(n,3))*.08;dr/=np.linalg.norm(dr,axis=1)[:,None]
    m=5;s=np.linspace(0,1,m);Q=P[:,None]-fn[:,None]*.022+dr[:,None]*(s[None,:,None]*L[:,None,None])+(tg*.5-fn*.45)[:,None]*((s**2)[None,:,None]*L[:,None,None]*.5);return Q,C
def hair(Q,C):
    n,m,_=Q.shape;h=bpy.data.hair_curves.new('tail');h.add_curves([m]*n);h.points.foreach_set('position',b3(Q).astype('f4').ravel());w=np.linspace(1,.12,m)[None]*np.full((n,1),.0026);h.attributes.new('radius','FLOAT','POINT').data.foreach_set('value',w.astype('f4').ravel())
    j=np.random.default_rng(1).uniform(.90,1.10,(n,1));c=srgb(np.clip(C*j,0,1));a=h.attributes.new('col','FLOAT_COLOR','CURVE');a.data.foreach_set('color',np.c_[c,np.ones(n)].astype('f4').ravel())
    mt=bpy.data.materials.new('hair');mt.use_nodes=True;t=mt.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');e=t.nodes.new('ShaderNodeEmission');x=t.nodes.new('ShaderNodeAttribute');x.attribute_name='col';t.links.new(x.outputs['Color'],e.inputs[0]);t.links.new(e.outputs[0],o.inputs[0]);h.materials.append(mt);ob=bpy.data.objects.new('tailhair',h);bpy.context.scene.collection.objects.link(ob);return ob
def inset(V,F,d=.02):
    n=np.zeros_like(V);fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);[np.add.at(n,F[:,k],fn) for k in range(3)];n/=np.linalg.norm(n,axis=1)[:,None]+1e-12
    return V-n*(d*tailmask(V)*smoothstep(.1,.3,np.linalg.norm(V-ROOT,axis=1)))[:,None]
srgb=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
if __name__=='__main__':
    sc,cam=scene();z=np.load(HERE+'/v_u.npz');tex=np.asarray(Image.open(HERE+'/v_tex.png'));V,F,uv=z['V'],z['F'],z['uv'];m=material('body',image('body',tex),rim=.5)
    L=np.load(HERE+'/v_l.npz');o=mesh('body',inset(L['V'],L['F']),L['F'],m);l=o.data.uv_layers.new(name='uv');u=uv.copy();u[:,1]=1-u[:,1];l.data.foreach_set('uv',u[F.ravel()].astype('f4').ravel())
    hair(*hairpts(V,F,uv,tex));q=np.load(HERE+'/v_cam.npy');a=sys.argv[1:]
    for i,(y,p) in enumerate([tuple(map(float,s.split(','))) for s in a[1:]]):
        camera(cam,q,y,p,1 if i==0 else .92);sc.render.resolution_x=sc.render.resolution_y=1100 if i==0 else 550;sc.cycles.samples=16;sc.render.filepath=f'{HERE}/{a[0]}{i}.png';bpy.ops.render.render(write_still=True)
