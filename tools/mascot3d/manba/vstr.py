import os,numpy as np
if os.path.exists('v_rig.npz'):os.remove('v_rig.npz')
import vivi as K
W=K.body();V=np.load('v_l.npz')['V'];F=np.load('v_rig.npz')['F'];E_=np.unique(np.sort(np.r_[F[:,:2],F[:,1:],F[:,[2,0]]],1),axis=0);l=np.linalg.norm(V[E_[:,0]]-V[E_[:,1]],axis=1);t=(V-[-.03,-.19,.50])@K.AX;rad=np.linalg.norm(V-[-.03,-.19,.50]-t[:,None]*K.AX,axis=1)
er=np.sqrt((((V-[.25,.37,.2])/[.55,.45,.49])**2).sum(1))
for n in K.NAMES:
    r,T,_=K.solve(n,.27);w,T=K.RIG.fk(r,T);Q=K.RIG.lbs(V,W,w,T);q=np.linalg.norm(Q[E_[:,0]]-Q[E_[:,1]],axis=1);b=np.nonzero(q-l>.06)[0]
    print(n,len(b));
    if n in('oylash','xafa','hayrat','galaba'):
        for k in b[np.argsort(-(q-l)[b])[:40:5]]:
            for j in E_[k]:print('   ',V[j].round(2),'t%.2f r%.2f er%.2f'%(t[j],rad[j],er[j]),{K.J[i][0]:round(float(W[j,i]),2) for i in np.argsort(-W[j])[:3] if W[j,i]>.03},end='')
            print()
