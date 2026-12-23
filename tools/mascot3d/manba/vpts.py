import numpy as np
from rs import *
z=np.load('v_w.npz');V,F=z['V'],z['F'];q=np.load('v_cam.npy');S=1100;Z,I,B=rast(view(q,V),F,S)
print('bbox',V.min(0).round(3),V.max(0).round(3))
for n,x,y in [('paw',435,470),('thumb',385,495),('toe1',405,425),('toe2',447,410),('toe3',493,420),('wrist',490,545),('fore',545,580),('shoulder',610,610),('pend',735,622),('padref',470,500),('nose',765,440),('eyeL',640,350),('eyeR',840,370),('chin',760,560),('neck',690,570),('hand2',880,740),('strap2',800,640),('hip',480,820),('tailmid',300,760),('tailroot',470,780),('footL',500,980),('footR',770,980),('kneeL',560,880),('kneeR',750,880),('earL',540,110),('earR',930,240),('cupL',460,310),('cupR',980,440),('band',760,150)]:
    i=I[y,x];print(n,(x,y),V[F[i]].mean(0).round(3) if i>=0 else None)
