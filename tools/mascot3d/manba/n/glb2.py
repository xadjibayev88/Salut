"""python glb2.py v|s [--faqat a,b] -> n/vivi.raw.glb | n/safar.raw.glb : bitta skelet, morph yuz, 55+ klip, buyumlar, liboslar"""
import sys,json,time
import feat,buyum,emo
import numpy as np
from PIL import Image
from kit import *
from scipy.spatial import cKDTree
from multiprocessing import Pool
c=sys.argv[1];V_=c=='v';K=feat.load_kind(c)[1];RIG=K.RIG;FPS=24;EM=emo.emos(c);only=None
if '--faqat' in sys.argv:only=sys.argv[sys.argv.index('--faqat')+1].split(',');EM={k:v for k,v in EM.items() if k in only}
HELD={'heart','book','gift','cup','mic','mag','pointer','chiziq','star'}
if V_:
    from vivi import PAW_A,PAW_B;q_=np.load('v_cam.npy');rot_=R.from_euler('xyz',q_[:3]).inv();P0=rot_.apply([0,0,1.]);F0=rot_.apply([-.1,.97,.2]);F0/=np.linalg.norm(F0)
def rod(v):
    a=np.sqrt(v@v)+1e-12;x,y,z=v/a;s,c_=np.sin(a),np.cos(a);k=1-c_
    return np.array([[c_+x*x*k,x*y*k-z*s,x*z*k+y*s],[y*x*k+z*s,c_+y*y*k,y*z*k-x*s],[z*x*k-y*s,z*y*k+x*s,c_+z*z*k]])
def ik(r,T,names,tip,g,x0,aim,L,sc):
    W0,T0=RIG.fk(r,T);j=[RIG.i[k] for k in names];d=np.linalg.norm(g-T0[j[0]]);f=max(1.,d/L)*(1.03 if d>L else 1)
    for a,b in((0,1),(1,2)):
        if f>1:T[names[b]]=(f-1)*(RIG.p[j[b]]-RIG.p[j[a]])
    m=len(names);Wp=W0[RIG.par[j[0]]].as_matrix();q0=T0[RIG.par[j[0]]];of=[RIG.p[j[i]]-RIG.p[RIG.par[j[i]]]+np.asarray(T.get(names[i],(0,0,0)),float) for i in range(m)];tl=tip-RIG.p[j[-1]];reg=np.repeat([.05,.05,.07],3);am=[(v0,np.asarray(aim[k][0],float)/np.linalg.norm(aim[k][0]),aim[k][1]*.35) for v0,k in((P0,'palm'),(F0,'fing')) if aim and k in aim]
    def fn(x):
        w=Wp;p=q0
        for i in range(m):p=p+w@of[i];w=w@rod(x[3*i:3*i+3])
        return np.concatenate([(w@tl+p-g)*4,x*reg]+[(w@v0-v1)*k for v0,v1,k in am])
    s=least_squares(fn,np.zeros(3*m) if x0 is None else x0,max_nfev=60);r.update({k:R.from_rotvec(s.x[3*i:3*i+3]) for i,k in enumerate(names)});return s.x
def spring(name,rot,tr,loop,N,dt):
    """dum/quloq/qanot uchlari: tana tezlanishiga prujinali ergashish (ikkilamchi harakat)"""
    rt=RIG.i['root'];hd=RIG.i['head'] if V_ else RIG.i['body'];y=tr[:,rt,1];ang=np.array([R.from_quat(a).as_rotvec() for a in rot[:,hd]]);ra=np.array([R.from_quat(a).as_rotvec() for a in rot[:,rt]]);
    if name in('levelUp','turning'):ra=ra*0
    m=N if loop else N+1;src=np.c_[np.gradient(y),np.gradient(ang[:,2]+ra[:,2]),np.gradient(ang[:,0]+ra[:,0])]/dt;chains=dict(earL=(.9,13,.0,.35),earR=(.9,13,.0,.35),t1=(.5,7,.25,.3),t2=(.9,6,.5,.4),t3=(1.3,5,.7,.5)) if V_ else dict(wL2=(-.9,11,.5,.3),wR2=(.9,11,-.5,.3),fin=(0,9,.5,.3),sL=(-.5,11,.3,.3),sR=(.5,11,-.3,.3))
    for k,(gy,w,gz,z) in chains.items():
        x=np.zeros(3);v=np.zeros(3);O=np.zeros((N+1,3));w*=2.2
        for lap in range(3 if loop else 1):
            for i in range(m):
                drv=np.array([-src[i,2]*.35,0,-(gy*src[i,0]*1.1 if k not in('earR',) else -gy*src[i,0]*1.1)-src[i,1]*(.35+abs(gz)*.4)])
                for _ in range(4):v+=(-w*w*x-2*z*w*v+w*w*drv*.55)*dt/4;x=x+v*dt/4
                O[i]=x
        if loop:O[N]=O[0]
        else:O*=ss(1,.88,np.linspace(0,1,N+1))[:,None]
        O=np.clip(O,-.38,.38);j=RIG.i[k];rot[:,j]=np.array([(R.from_quat(a)*R.from_rotvec(o)).as_quat() for a,o in zip(rot[:,j],O)])
    return rot
def sample(n):
    D,loop,_=EM[n];N=round(D*FPS);ts=np.arange(N+1)/N;J=len(RIG.n);rot=np.zeros((N+1,J,4));tr=np.zeros((N+1,J,3));sc=np.zeros((N+1,3));P={};FC=[];xa=xb=None;acc=set();CF=emo._conf
    for i,t in enumerate(ts):
        tt=t if (t<1 or not loop) else 0.
        if V_:
            r,T,sq,A,B,aim,pl=emo.vivi_pose(n,tt);rt=np.array(T.get('root',(0,0,0)),float);mvd=rt if n not in('sleeping','book') else rt*0
            if n=='levelUp':qr=r['root'];o=RIG.p[0];tf_=lambda g:qr.apply(np.asarray(g)-o)+o+mvd
            else:tf_=lambda g:np.asarray(g,float)+mvd
            if A is not None:xa=ik(r,T,['aU','aF','aP'],PAW_A,tf_(A),xa,aim,.577,0)
            if B is not None:xb=ik(r,T,['bU','bF','bP'],PAW_B,tf_(B),xb,None,.405,0)
        else:r,T,sq,pl=emo.safar_pose(n,tt);mvd=np.zeros(3)
        for j,k in enumerate(RIG.n):
            rot[i,j]=r[k].as_quat() if k in r else (0,0,0,1);a=RIG.par[j];tr[i,j]=RIG.p[j]-(RIG.p[a] if a>=0 else 0)+np.asarray(T.get(k,(0,0,0)))
        sc[i]=(1-sq*.5,1+sq,1-sq*.5);cnt={}
        for k,jn,p,q,s in pl:
            if k.endswith('@'):acc.add(k[:-1]);continue
            if k.startswith('conf'):
                x,a,ph=CF[int(k[4:])];u=(t+ph)%1;s=float(ss(0,.08,u)*(1-ss(.88,1,u)));q=E(a[0]+360*u,a[1]+360*u,a[2])
                if V_:p=(x+.06*np.sin(9*u+ph*6),1.12-1.75*u,-.45)
                else:p=emo.at(x+.02*np.sin(9*u+ph*6),.04+.84*u,-.45);s*=1.2
            elif k=='thumb':p=PAW_A+[.085,.03,-.02];q=E(0,0,-78)
            elif V_ and jn is None and k in HELD:p=np.asarray(p)+mvd
            h=cnt.get(k,0);cnt[k]=h+1;P.setdefault((k,h,jn),([],[],[]));l=P[k,h,jn];l[0].append(np.asarray(p)-(RIG.p[RIG.i[jn]] if jn else 0));l[1].append(q.as_quat());l[2].append(float(s))
        FC.append(emo.yuz(c,n,tt))
    for j in range(J):
        for i in range(1,N+1):
            if rot[i,j]@rot[i-1,j]<0:rot[i,j]*=-1
    rot=spring(n,rot,tr,loop,N,D/N)
    for j in range(J):
        for i in range(1,N+1):
            if rot[i,j]@rot[i-1,j]<0:rot[i,j]*=-1
    bl=np.zeros(N+1)
    for x in emo.BLINKS.get(n,()):bl=np.maximum(bl,np.clip(1.25-np.abs(ts-x)*D/.085,0,1))
    return n,ts*D,rot,tr,sc,P,FC,bl,acc
def norm(V,F):n=np.zeros_like(V);fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);[np.add.at(n,F[:,k],fn) for k in range(3)];return n/(np.linalg.norm(n,axis=1)[:,None]+1e-12)
class G2(GLB):
    def morph(s,name,X,F,uv,mat,mo):
        i=s.mesh(name,X,F,mat,uv=uv);m=s.g['meshes'][i];m['primitives'][0]['targets']=[dict(POSITION=s.acc(d.astype('f4'),'VEC3',34962,mm=True)) for d in mo.values()];
        if mo:m['weights']=[0.]*len(mo);m['extras']=dict(targetNames=list(mo))
        else:del m['primitives'][0]['targets']
        return i
    def anim2(s,name,tr):
        """tr: (times, node, path, qiymat, interp) — har kanal o'z vaqt o'qi bilan"""
        A=dict(name=name,samplers=[],channels=[]);tc={}
        for ti,n,p,v,it in tr:
            k=np.asarray(ti,'f4').tobytes()
            if k not in tc:tc[k]=s.acc(np.asarray(ti,'f4'),'SCALAR',mm=True)
            v=np.asarray(v,'f4');o=s.acc(v.ravel(),'SCALAR') if p=='weights' else s.acc(v,'VEC4' if v.shape[1]==4 else 'VEC3');A['samplers'].append(dict(input=tc[k],output=o,interpolation=it));A['channels'].append(dict(sampler=len(A['samplers'])-1,target=dict(node=n,path=p)))
        s.g['animations'].append(A)
def rdp(ts,v,tol):
    """chiziqli kalitlarni siyraklashtirish"""
    v=np.asarray(v,float).reshape(len(ts),-1);keep=np.zeros(len(ts),bool);keep[[0,-1]]=1;st=[(0,len(ts)-1)]
    while st:
        a,b=st.pop()
        if b-a<2:continue
        u=(ts[a+1:b]-ts[a])/(ts[b]-ts[a]);e=np.abs(v[a+1:b]-(v[a]+(v[b]-v[a])*u[:,None])).max(1);i=e.argmax()
        if e[i]>tol:k=a+1+i;keep[k]=1;st+=[(a,k),(k,b)]
    return keep
if __name__=='__main__':
    t0=time.time();PR,emo._conf=buyum.props(c);AT,FT,FA=feat.features(c);OUT=buyum.outfits(c,FA)
    with Pool(4) as p:SM=p.map(sample,list(EM),chunksize=1)
    print('namuna',round(time.time()-t0),'s')
    g=G2();top=g.node(name='Vivi' if V_ else 'Safar');JN=[]
    for i,k in enumerate(RIG.n):a=RIG.par[i];JN.append(g.node(top if a<0 else JN[a],name=k,translation=(RIG.p[i]-(RIG.p[a] if a>=0 else 0)).tolist()))
    ibm=np.tile(np.eye(4,dtype='f4'),(len(JN),1,1));ibm[:,3,:3]=-RIG.p;g.g['skins'].append(dict(joints=JN,skeleton=JN[0],inverseBindMatrices=g.acc(ibm.reshape(-1,16),'MAT4')));vc=g.mat('rang',double=True)
    if V_:
        L=np.load('v_l.npz');rg=np.load('v_rig.npz');z=np.load('v_u.npz');W=rg['W'];F=z['F'][rg['k']];tex=np.asarray(Image.open('v_texc.png'));TM=lambda X:((X[:,0]<-.27)&(X[:,1]<.06)&(X[:,2]<.36)&~((X[:,1]<-.55)&(X[:,2]>.12)))|((X[:,2]<-.24)&(X[:,1]<.13)&(X[:,0]<.5));V=L['V']-norm(L['V'],L['F'])*(.012*TM(L['V'])*ss(.1,.3,np.linalg.norm(L['V']-[-.17,-.50,.12],axis=1)))[:,None]
        g.node(top,name='tana',skin=0,mesh=g.mesh('tana',V[z['src']],F,g.mat('tana',g.tex(Image.fromarray(tex[...,:3]).resize((2048,2048),Image.LANCZOS),95),double=True),uv=z['uv'],wt=W[z['src']]))
        a=np.load('v_arms.npz');g.node(top,name='bilaklar',skin=0,mesh=g.mesh('bilaklar',a['V'],a['F'],vc,col=a['C'],wt=a['W']))
        H=np.load('v_hair.npz');Q,C=H['Q'][::3],H['C'][::3];n=len(Q);d=Q[:,-1]-Q[:,0];r=np.random.default_rng(3).normal(size=(n,3));sd=np.cross(d,r);sd/=np.linalg.norm(sd,axis=1)[:,None];w=.0086;HV=np.stack([Q[:,0]-sd*w,Q[:,0]+sd*w,Q[:,2]-sd*w*.7,Q[:,2]+sd*w*.7,Q[:,4]],1).reshape(-1,3);HF=(np.array([[0,1,2],[1,3,2],[2,3,4]])[None]+5*np.arange(n)[:,None,None]).reshape(-1,3);HC=np.repeat(C*255*np.random.default_rng(1).uniform(.92,1.08,(n,1)),5,0).clip(0,255);hw=W[cKDTree(L['V']).query(Q[:,0])[1]];g.node(top,name='dum_tolalari',skin=0,mesh=g.mesh('dum',HV,HF,vc,col=HC,wt=np.repeat(hw,5,0)))
    else:
        T={k:v for k,v in np.load('s_texf.npz').items() if k!='face' and k[:4]!='disc'};NV=dict(fus=128,wing=56,stab=48,fin=48,cowl=72,cone=72,hub=72,disc=72);base=lambda n:n if n in('fus','fin') else n[:-1]
        # bitta atlas: bitta material, bitta mesh
        im={n:Image.fromarray(T[n]) for n in T};print({n:k.size for n,k in im.items()});SK=min(.8,1900/max(k.width for k in im.values()));S_={n:(lambda k:(max(8,round(k.width*SK)),max(8,round(k.height*SK))))(im[n]) for n in im};order=sorted(im,key=lambda n:-S_[n][1]);AW=2048;x=y=h=0;pos={};A_=Image.new('RGB',(AW,2048))
        for n in order:
            w_,h_=S_[n]
            if x+w_+8>AW:x=0;y+=h+8;h=0
            pos[n]=(x+4,y+4,w_,h_);I=im[n].resize((w_,h_),Image.LANCZOS).convert('RGB');A_.paste(I.resize((w_+8,h_+8)),(x,y));A_.paste(I,(x+4,y+4));x+=w_+8;h=max(h,h_)
        AH=y+h+8;AH=[k for k in(256,512,1024,2048) if k>=AH][0];A_=A_.crop((0,0,AW,AH));print('safar atlas',AW,AH,{n:S_[n] for n in order[:3]});Vs=[];Fs=[];Us=[];Ws=[];o=0;V2=[];F2=[];C2=[];W2=[];o2=0
        for k in K.G.files:
            if not k.endswith('_V'):continue
            n=k[:-2];b=base(n);V=K.G[k].reshape(-1,3);F=K.G[n+'_F'];wt=K.weights(n,V)
            if n in T and b!='disc':
                nv=NV[b];nu=len(V)//nv;i=F//nv;j=F%nv;wr=(j.max(1)-j.min(1))>nv/2;j[wr]=np.where(j[wr]<nv/2,j[wr]+nv,j[wr]);code=i*(nv+1)+j;u,inv=np.unique(code,return_inverse=True);ii,jj=u//(nv+1),u%(nv+1);src=ii*nv+jj%nv;px=pos[n];Vs.append(V[src]);Fs.append(inv.reshape(-1,3)+o);o+=len(src);Us.append(np.c_[(px[0]+.5+jj/nv*(px[2]-1))/AW,(px[1]+.5+ii/(nu-1)*(px[3]-1))/AH]);Ws.append(wt[src])
            else:V2.append(V);F2.append(F+o2);o2+=len(V);C2.append(np.tile((13,16,53) if b=='fan' else (7,7,30),(len(V),1)));W2.append(wt)
        cc=np.concatenate;g.node(top,name='tana',skin=0,mesh=g.mesh('tana',cc(Vs),cc(Fs),g.mat('tana',g.tex(A_,95),double=True),uv=cc(Us),wt=cc(Ws)));g.node(top,name='parraklar',skin=0,mesh=g.mesh('parraklar',cc(V2),cc(F2),vc,col=cc(C2),wt=cc(W2)))
    fb=RIG.i[FA.bone];fm=g.mat('yuz',g.tex(Image.fromarray(AT)),alpha=True);FN={};MO={}
    vis0=emo.face('idle',0);st0={'kozL_'+vis0['l'],'kozR_'+vis0['r'],'ogiz_'+vis0['m'],'qosh'}
    for n,X,F,uv,mo in FT:FN[n]=g.node(JN[fb],name='yuz_'+n,mesh=g.morph('yuz_'+n,X-RIG.p[fb],F,uv,fm,mo),scale=[1.]*3 if n in st0 else [0.]*3);MO[n]=list(mo)
    PM={};PN={};AN={}
    for n,(P,jn,p,q,s) in OUT.items():AN[n]=g.node(JN[RIG.i[jn]],name='libos_'+n,translation=(np.asarray(p)-RIG.p[RIG.i[jn]]).tolist(),rotation=q.as_quat().tolist(),scale=[0.]*3);g.node(AN[n],name='libosm_'+n,mesh=g.mesh('libos_'+n,P[0],P[1],vc,col=P[2]))
    OS={n:OUT[n][4] for n in OUT}
    for s in SM:
        for (k,h,jn) in s[5]:
            if k not in PM:PM[k]=g.mesh(k,*PR[k][:2],vc,col=PR[k][2])
            if (k,h,jn) not in PN:PN[k,h,jn]=g.node(top if jn is None else JN[RIG.i[jn]],name=f'buyum_{k}_{h}'+(f'_{jn}' if jn else ''),mesh=PM[k],scale=[0.]*3)
    ident=np.array([0,0,0,1.])
    for n,ts,rot,tr,sc,P,FC,bl,acc in SM:
        ch=[];e2=ts[[0,-1]]
        def put(nd,p,v,tol,it='LINEAR'):
            v=np.asarray(v,float).reshape(len(ts),-1)
            if np.ptp(v,0).max()<tol:ch.append((e2,nd,p,v[[0,-1]],it));return
            k=rdp(ts,v,tol) if it=='LINEAR' else np.r_[True,np.abs(np.diff(v,axis=0)).max(1)>1e-6];k[-1]=True;ch.append((ts[k],nd,p,v[k],it))
        for j,k in enumerate(RIG.n):
            put(JN[j],'rotation',rot[:,j],.0012)
            if np.ptp(tr[:,j],0).max()>1e-4 or np.abs(tr[0,j]-(RIG.p[j]-(RIG.p[RIG.par[j]] if RIG.par[j]>=0 else 0))).max()>1e-4:put(JN[j],'translation',tr[:,j],.0008)
        put(JN[0],'scale',sc,.001);vz={k:np.zeros(len(ts)) for k in FN};vz['qosh'][:]=1;wt={k:np.zeros((len(ts),len(MO[k]))) for k in FN}
        for i,f in enumerate(FC):
            for k in('kozL_'+f['l'],'kozR_'+f['r'],'ogiz_'+f['m']):vz[k][i]=1
            if f['uyat']>0:vz['uyat'][i]=min(1,f['uyat'])**.5
            for k in FN:
                m=MO[k]
                if k.startswith('koz'):o_=1-bl[i];d=dict(yopiq=bl[i] if vz[k][i] else 0,tor=f['tor']*o_,katta=f['katta']*o_,ong=f['g'][0]*o_,past=f['g'][1]*o_)
                elif k=='qosh':d=dict(qoshL=f['up'][0],qoshR=f['up'][1],gamL=f['gam'][0],gamR=f['gam'][1])
                else:d=dict(jag=f['jag'],keng=f['keng'],qiya=f['qiya'])
                for a,x in enumerate(m):wt[k][i,a]=d.get(x,0)
        # morphlarni yumshatish: holat keskin sakramasin
        for k in FN:
            if MO[k]:
                w=wt[k];m=[i for i,x in enumerate(MO[k]) if x!='yopiq'];pad=lambda a:np.r_[a[-7:-1],a,a[1:7]] if EM[n][1] else np.r_[np.repeat(a[:1],6,0),a,np.repeat(a[-1:],6,0)];G=np.exp(-(np.arange(-3,4)/1.5)**2);G/=G.sum()
                for i in m:w[:,i]=np.convolve(pad(w[:,i]),G,'same')[6:-6]
                if k.startswith('koz') and 'yopiq' in MO[k]:w[:,[i for i,x in enumerate(MO[k]) if x!='yopiq']]*=(1-bl)[:,None]
                if vz[k].any() and np.abs(w).max()>1e-3:put(FN[k],'weights',w,.012)
            put(FN[k],'scale',np.repeat(vz[k][:,None],3,1),1e-3,'STEP')
        for key,nd in PN.items():
            if key in P:A,B,C=P[key];B=np.array(B);[B.__setitem__(i,-B[i]) for i in range(1,len(B)) if B[i]@B[i-1]<0];put(nd,'translation',A,.002);put(nd,'rotation',B,.004);put(nd,'scale',np.repeat(np.array(C)[:,None],3,1),.004)
        for k in acc:ch.append((e2,AN[k],'scale',np.full((2,3),OS[k]),'STEP'))
        g.anim2(n,ch)
    g.g['extras']=dict(liboslar={k:OS[k] for k in OS},klip={k:dict(loop=bool(v[1]),nom=v[2],s=v[0]) for k,v in EM.items()})
    fn=('n/vivi' if V_ else 'n/safar')+'.raw.glb';g.save(fn);import os;print(fn,round(os.path.getsize(fn)/1e6,2),'MB',len(g.g['animations']),'klip',round(time.time()-t0),'s')
