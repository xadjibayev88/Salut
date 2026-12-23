"""python vanim.py stills | python vanim.py frames <emotsiya> <px> <fps>"""
import sys
from vr import *
import vivi as K
from vface import BOX
CH='v'
def decal(L,q,skin):
    V,F=L['V'],L['F'];X=euler(*q[:3])@V.T;z=1-q[3]*X[2];u=np.c_[.5+q[4]+q[6]*X[0]/z,.5+q[5]-q[6]*X[1]/z]*2200;n=np.zeros_like(V);fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);[np.add.at(n,F[:,k],fn) for k in range(3)];n/=np.linalg.norm(n,axis=1)[:,None]+1e-12
    vd=np.array([0,0,1/q[3]])[:,None]-X;fc=((euler(*q[:3])@n.T)*vd/np.linalg.norm(vd,axis=0)).sum(0);x0,y0,x1,y1=BOX;m=(u[:,0]>x0+4)&(u[:,0]<x1-4)&(u[:,1]>y0+4)&(u[:,1]<y1-4)&(fc>.04)&(V[:,2]>.25)&skin
    f=F[m[F].all(1)];k,i=np.unique(f,return_inverse=True);return V[k]+n[k]*.0025,i.reshape(-1,3),np.c_[(u[k,0]-x0)/(x1-x0),(u[k,1]-y0)/(y1-y0)],k
def amat(n,im):
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');e=t.nodes.new('ShaderNodeEmission');x=t.nodes.new('ShaderNodeTexImage');x.image=im;x.extension='CLIP';im.alpha_mode='CHANNEL_PACKED';tr=t.nodes.new('ShaderNodeBsdfTransparent');mx=t.nodes.new('ShaderNodeMixShader');t.links.new(x.outputs[0],e.inputs[0]);t.links.new(x.outputs[1],mx.inputs[0]);t.links.new(tr.outputs[0],mx.inputs[1]);t.links.new(e.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],o.inputs[0]);return m
def vcmat():
    m=bpy.data.materials.new('vc');m.use_nodes=True;t=m.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');e=t.nodes.new('ShaderNodeEmission');x=t.nodes.new('ShaderNodeAttribute');x.attribute_name='col';t.links.new(x.outputs[0],e.inputs[0]);t.links.new(e.outputs[0],o.inputs[0]);return m
def setco(o,V):o.data.vertices.foreach_set('co',b3(V).astype('f4').ravel());o.data.update()
class PropSet:
    def __init__(s,P):
        s.P=P;s.o={};s.m=vcmat()
        for k,(V,F,C) in P.items():
            o=mesh(k,V,F,s.m);a=o.data.color_attributes.new('col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[srgb(np.asarray(C)/255),np.ones(len(V))].astype('f4').ravel());o.hide_render=True;s.o[k]=o
    def set(s,L,K,t,W,T):
        for o in s.o.values():o.hide_render=True
        cnt={}
        for k,j,pos,ro,sc_ in L:
            c=cnt.get(k,0);cnt[k]=c+1;key=k if c==0 else f'{k}#{c}'
            if key not in s.o:n=s.o[k].copy();n.data=s.o[k].data.copy();bpy.context.scene.collection.objects.link(n);s.o[key]=n
            jj,p,r,sc=K.place(k,t,(j,pos,ro,sc_));o=s.o[key]
            if sc<.02:continue
            V=r.apply(s.P[k][0]*sc)+p
            if jj:i=K.RIG.i[jj];V=W[i].apply(V-K.RIG.p[i])+T[i]
            setco(o,V);o.hide_render=False
class Vivi:
    def __init__(s,px=700,spp=16):
        s.sc,s.cam=scene();z=np.load(HERE+'/v_u.npz');tex=np.asarray(Image.open(HERE+'/v_texc.png'));L=np.load(HERE+'/v_l.npz');s.L=L;s.W=K.body();rg=np.load(HERE+'/v_rig.npz');L=dict(V=L['V'],F=rg['F']);s.L=L;z=dict(V=z['V'],F=z['F'][rg['k']],uv=z['uv']);s.V=inset(L['V'],L['F']);s.q=np.load(HERE+'/v_cam.npy')
        s.o=mesh('body',s.V,L['F'],material('body',image('body',tex),rim=.5));l=s.o.data.uv_layers.new(name='uv');u=z['uv'].copy();u[:,1]=1-u[:,1];l.data.foreach_set('uv',u[z['F'].ravel()].astype('f4').ravel())
        s.Q,C=hairpts(z['V'],z['F'],z['uv'],tex);s.h=hair(s.Q,C);from scipy.spatial import cKDTree as KD;s.hw=s.W[KD(L['V']).query(s.Q[:,0])[1]]
        s.dV,dF,du,k=decal(L,s.q,s.W[:,K.RIG.i['head']]>.5);s.dw=np.zeros((len(s.dV),len(K.J)));s.dw[:,K.RIG.i['head']]=1;f=np.load(HERE+'/v_faces.npz');u=du.copy();u[:,1]=1-u[:,1];s.d={}
        for n in f.files:s.d[n]=mesh('f_'+n,s.dV,dF,amat(n,image('f_'+n,f[n])),uv=u)
        ar=np.load(HERE+'/v_arms.npz');s.aV,s.aW=ar['V'],ar['W'];s.a=mesh('arms',s.aV,ar['F'],vcmat());at=s.a.data.color_attributes.new('col','FLOAT_COLOR','POINT');at.data.foreach_set('color',np.c_[srgb(ar['C']/255),np.ones(len(s.aV))].astype('f4').ravel());s.p=PropSet(K.props());s.px=px;s.sc.render.resolution_x=s.sc.render.resolution_y=px;s.sc.cycles.samples=spp;s.zoom=.90
    def set(s,name,t,face=None):
        r,T,P=K.solve(name,t);W,T=K.RIG.fk(r,T);setco(s.o,K.RIG.lbs(s.V,s.W,W,T));setco(s.a,K.RIG.lbs(s.aV,s.aW,W,T));dv=K.RIG.lbs(s.dV,s.dw,W,T);Q=s.Q.reshape(-1,3);hw=np.repeat(s.hw,s.Q.shape[1],0);s.h.data.points.foreach_set('position',b3(K.RIG.lbs(Q,hw,W,T)).astype('f4').ravel());s.h.data.update_tag()
        face=face or('blink' if name in K.BLINK and .46<t<.52 and name!='oqish' else name)
        for n,o in s.d.items():
            o.hide_render=n!=face
            if n==face:setco(o,dv)
        s.p.set(P,K,t,W,T)
    def render(s,fn):camera(s.cam,s.q,0,0,s.zoom);s.sc.render.filepath=fn;bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    a=sys.argv
    if a[1]=='stills':
        c=Vivi(520,12)
        for n in (a[2].split(',') if len(a)>2 else K.NAMES):c.set(n,.27);c.render(f'{HERE}/st/v_{n}.png')
    else:
        n,px,fps=a[2],int(a[3]),int(a[4]);c=Vivi(px,16);N_=round(K.DUR[n]*fps);os.makedirs(f'{HERE}/fr/v_{n}',exist_ok=True)
        for i in range(N_):c.set(n,i/N_);c.render(f'{HERE}/fr/v_{n}/{i:03d}.png')
