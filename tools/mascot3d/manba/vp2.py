import numpy as np
from rs import *
z=np.load('v_c.npz');V,F=z['V'],z['F'];q=np.load('v_cam.npy');r0=R.from_euler('xyz',q[:3]);S=700
VW=[(0,0),(-60,0),(60,0),(130,0),(-120,5),(180,0),(0,60),(0,-50)]
P={1:[('cupR_c',1105,265),('cupR_top',1105,190),('cupR_front',1055,260),('cupR_back',1150,250),('cupR_bot',1100,320),('bandR',1040,180),('strapR_top',1010,350),('strapR_mid',1005,390),('strapR_low',1010,440),('strapL',870,360),('armR_sh',1050,380)],
2:[('cupL_c',1665,205),('cupL_top',1670,152),('cupL_bot',1665,245),('cupL_back',1623,200),('cupL_front',1712,200),('pack_back',1605,410),('pack_top',1640,330),('pack_bot',1640,455),('pocket',1670,430),('strap_bot',1700,435),('packfront',1690,400)],
4:[('cupR_c',220,910),('cupR_back',280,900),('strapRs',225,1040),('packside',330,1070),('strap2',250,1080)],
5:[('pack_c',920,1050),('pack_l',870,1060),('pack_r',985,1050),('pack_t',920,1000),('pack_b',930,1100),('backL',860,1010),('cupRb',765,910),('cupLb',1022,860)],
6:[('band_mid',1735,920),('band_b',1720,905),('band_l',1620,960)]}
for k,L in P.items():
    y,p=VW[k];r=R.from_euler('x',p,degrees=True)*R.from_euler('y',y,degrees=True)*r0;q2=q.copy();q2[:3]=r.as_euler('xyz');q2[6]*=.9;I=rast(view(q2,V),F,S)[1]
    for n,x,yy in L:
        xx=int(x*1.087)-(k%4)*700;Y=int(yy*1.087)-(k//4)*700;i=I[Y,xx];print(k,n,V[F[i]].mean(0).round(2) if i>=0 else None)
