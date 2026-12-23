import trimesh,numpy as np,sys
from rs import *
from PIL import Image
for n in 'sv':
    m=trimesh.load(f'../hyl/{n}1234.glb',force='mesh');cs=sorted(m.split(only_watertight=False),key=lambda c:-len(c.vertices));print(n,[len(c.vertices) for c in cs[:8]])
    if n=='v':
        k=cs[0];C=(k.vertices.max(0)+k.vertices.min(0))/2
    else:k=m;C=(m.vertices.max(0)+m.vertices.min(0))/2
    k=trimesh.util.concatenate([c for c in cs if len(c.vertices)>3000]) if n=='s' else k
    V=np.asarray(k.vertices)-C;F=np.asarray(k.faces);np.savez(n+'_m.npz',V=V,F=F)
    q=np.load(n+'_cam.npy');S=1100;p=view(q,V);Z,I,B=rast(p,F,S)
    N=np.asarray(k.vertex_normals);Nr=R.from_euler('xyz',q[:3]).apply(N)
    nn=(Nr[F[I]]*B[...,None]).sum(2);nn/=np.maximum(np.linalg.norm(nn,axis=2),1e-9)[...,None];sh=np.where(I>=0,np.clip(nn@np.array([-.4,.6,.7]),0,1)*200+40,0)
    r=np.asarray(Image.open(n+'_cut.png'));ref=r[...,:3]*(r[...,3:]/255.)
    g=np.repeat(sh[...,None],3,2);mix=.5*ref+.5*g;a=np.concatenate([g,mix],1).astype('uint8')
    if n=='s':a=a[280:820]
    Image.fromarray(a).save(n+'_ov.png')
