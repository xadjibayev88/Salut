"""Safar sahnasi. python sr.py out.png yaw pitch [spp]"""
import bpy,numpy as np,math,sys,os,mathutils
HERE=os.path.dirname(os.path.abspath(__file__));NV=dict(fus=128,wing=56,stab=48,fin=48,cowl=72,cone=72,hub=72,disc=72);base=lambda n:n if n in('fus','fin') else n[:-1]
b3=lambda P:np.stack([P[...,0],-P[...,2],P[...,1]],-1)
def euler(rx,ry,rz):
    cx,sx,cy,sy,cz,sz=math.cos(rx),math.sin(rx),math.cos(ry),math.sin(ry),math.cos(rz),math.sin(rz);X=np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]);Y=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]);Z=np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]]);return Z@Y@X
def image(n,a):
    a=np.asarray(a);h,w=a.shape[:2];im=bpy.data.images.new(n,w,h,alpha=a.shape[2]==4);b=np.ones((h,w,4),'f4');b[...,:a.shape[2]]=a[::-1]/255.;im.pixels.foreach_set(b.ravel());im.pack();return im
def material(n,im=None,col=None,emi=1.,rim=.75):
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');e=t.nodes.new('ShaderNodeEmission')
    if im:x=t.nodes.new('ShaderNodeTexImage');x.image=im;x.extension='EXTEND';src=x.outputs[0]
    else:r=t.nodes.new('ShaderNodeRGB');r.outputs[0].default_value=(*col,1);src=r.outputs[0]
    if rim: # chekka yorug'i: rasmda qahramon atrofida oq-havorang hoshiya
        l=t.nodes.new('ShaderNodeLayerWeight');l.inputs[0].default_value=.5;p=t.nodes.new('ShaderNodeMath');p.operation='POWER';p.inputs[1].default_value=9;t.links.new(l.outputs['Facing'],p.inputs[0]);k=t.nodes.new('ShaderNodeMath');k.operation='MULTIPLY';k.inputs[1].default_value=rim;t.links.new(p.outputs[0],k.inputs[0]);mx=t.nodes.new('ShaderNodeMix');mx.data_type='RGBA';t.links.new(k.outputs[0],mx.inputs[0]);t.links.new(src,mx.inputs[6]);g=t.nodes.new('ShaderNodeNewGeometry');vt=t.nodes.new('ShaderNodeVectorTransform');vt.vector_type='NORMAL';vt.convert_from='WORLD';vt.convert_to='CAMERA';t.links.new(g.outputs['Normal'],vt.inputs[0]);dp=t.nodes.new('ShaderNodeVectorMath');dp.operation='DOT_PRODUCT';dp.inputs[1].default_value=(.8,-.6,0);t.links.new(vt.outputs[0],dp.inputs[0]);mr=t.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=-.3;mr.inputs[2].default_value=.7;t.links.new(dp.outputs['Value'],mr.inputs[0]);rc=t.nodes.new('ShaderNodeMix');rc.data_type='RGBA';t.links.new(mr.outputs[0],rc.inputs[0]);rc.inputs[6].default_value=(.80,.72,1,1);rc.inputs[7].default_value=(.16,.72,1,1);t.links.new(rc.outputs[2],mx.inputs[7]);src=mx.outputs[2]
    t.links.new(src,e.inputs[0]);t.links.new(e.outputs[0],o.inputs[0]);return m
def mesh(n,V,F,m,nv=None,uv=None):
    me=bpy.data.meshes.new(n);me.from_pydata(b3(V).tolist(),[],F.tolist())
    me.polygons.foreach_set('use_smooth',np.ones(len(F),bool));me.materials.append(m)
    if nv:
        nu=len(V)//nv;i=F//nv;j=(F%nv).astype(float);w=(j.max(1)-j.min(1))>nv/2;j[w]=np.where(j[w]<nv/2,j[w]+nv,j[w]);h=1/(nu-1);U=np.stack([j/nv,1-i*h],-1);l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',U.reshape(-1,2).astype('f4').ravel())
    if uv is not None:l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',uv[F.ravel()].astype('f4').ravel())
    o=bpy.data.objects.new(n,me);bpy.context.scene.collection.objects.link(o);return o
def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;r=sc.render;r.engine='CYCLES';sc.cycles.device='CPU';r.film_transparent=True;r.image_settings.color_mode='RGBA';sc.view_settings.view_transform='Standard';sc.cycles.max_bounces=2;sc.cycles.use_denoising=False;w=bpy.data.worlds.new('w');sc.world=w
    c=bpy.data.cameras.new('c');cam=bpy.data.objects.new('c',c);sc.collection.objects.link(cam);sc.camera=cam;return sc,cam
def camera(cam,q,yaw=0,pitch=0,zoom=1.,center=None):
    """yaw=pitch=0 -> asl rasm kamerasi"""
    d=1/q[3];M=euler(*q[:3]);T=euler(math.radians(pitch),math.radians(yaw),0)@M # dunyo->kamera
    Rt=T.T;pos=Rt@np.array([0,0,d]);A=np.array([[1,0,0],[0,0,-1],[0,1,0]]);Rb=A@Rt;m=mathutils.Matrix([[*Rb[i],float((A@pos)[i])] for i in range(3)]+[[0,0,0,1]]);cam.matrix_world=m
    c=cam.data;c.sensor_width=36;c.sensor_fit='HORIZONTAL';c.lens=q[6]*d*36*zoom;c.shift_x=-q[4]*zoom;c.shift_y=q[5]*zoom;c.clip_start=.01
def plane(tex=None):
    g=np.load(HERE+'/s_geo.npz');T=np.load(HERE+'/s_tex.npz');O={}
    for k in g.files:
        if not k.endswith('_V'):continue
        n=k[:-2];b=base(n)
        if b=='fan':m=material(n,col=(.004,.005,.035),rim=False)
        elif b=='disc':m=material(n,col=(.002,.002,.012),rim=False)
        else:m=material(n,image(n,(tex or {}).get(n,T[n])),rim=dict(hub=0,cone=.15,cowl=.4,wing=.6).get(b,.75))
        O[n]=mesh(n,g[k],g[n+'_F'],m,NV.get(b))
    return O
if __name__=='__main__':
    sc,cam=scene();plane();q=np.load(HERE+'/s_fit.npy')[:7]
    a=sys.argv[1:];out=a[0]
    for i,(y,p) in enumerate([tuple(map(float,s.split(','))) for s in a[1:]]):
        camera(cam,q,y,p,1 if i==0 else .92);sc.render.resolution_x=sc.render.resolution_y=1100 if i==0 else 700;sc.cycles.samples=16;sc.render.filepath=f'{HERE}/{out}{i}.png';bpy.ops.render.render(write_still=True)
