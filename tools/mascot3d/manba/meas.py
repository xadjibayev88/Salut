import numpy as np,trimesh
d=np.load('s_m.npz');m=trimesh.Trimesh(d['V'],d['F'],process=False);np.set_printoptions(precision=3,suppress=True,linewidth=200)
def sec(ax,c):
    o=np.zeros(3);o[ax]=c;n=np.zeros(3);n[ax]=1;s=m.section(n,o);return s.vertices if s is not None else np.zeros((0,3))
print('korpus z: ytop ybot(|x|<.03,fin tashqari) | xw@y')
for z in np.r_[-.86,-.8,-.7,-.6,-.4,-.2,0,.2,.4,.55,.65,.72,.78,.82,.85]:
    v=sec(2,z);t=v[(abs(v[:,0])>.055)&(abs(v[:,0])<.075)];c=v[abs(v[:,0])<.05]
    row=[]
    for y in np.arange(-.4,.25,.08):
        k=v[(abs(v[:,1]-y)<.008)&(v[:,0]>0)];row.append(k[:,0].min() if len(k) else np.nan)
    print(z,'top@.065',t[:,1].max() if len(t) else 0,'bot',v[:,1].min(),np.array(row))
print('qanot x: zmin zmax, y@LE y@mid thick')
for x in(.35,.45,.55,.65,.75,.85,.93,.97):
    v=sec(0,x);v=v[~((v[:,1]<-.19)&(v[:,2]>.05))]
    print(x,'z',v[:,2].min(),v[:,2].max(),[ (round(zz,2),v[abs(v[:,2]-zz)<.012][:,1].min().round(3),v[abs(v[:,2]-zz)<.012][:,1].max().round(3)) for zz in np.arange(-.65,.65,.1) if (abs(v[:,2]-zz)<.012).any()])
print('dvigatel');
for z in(.1,.2,.3,.4,.5,.6,.68):
    v=sec(2,z);v=v[(v[:,0]>.27)&(v[:,1]<-.15)];print(z,v[:,0].min(),v[:,0].max(),v[:,1].min(),v[:,1].max())
print('kil');
for y in(.42,.4,.3,.2,.1,0):
    v=sec(1,y);v=v[(abs(v[:,0])<.06)&(v[:,2]<.1)];print(y,v[:,2].min() if len(v) else 0,v[:,2].max() if len(v) else 0,v[:,0].max() if len(v) else 0)
