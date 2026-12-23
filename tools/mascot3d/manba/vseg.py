import numpy as np,vivi as K,importlib
L=np.load('v_l.npz');W=np.load('v_rig.npz')['W'];c=np.random.default_rng(2).uniform(40,255,(len(K.J),3));c[K.RIG.i['head']]=(230,230,230);c[K.RIG.i['aU']]=(255,60,60);c[K.RIG.i['aF']]=(255,160,40);c[K.RIG.i['aP']]=(255,240,60);c[K.RIG.i['chest']]=(60,140,255)
F=np.load('v_rig.npz')['F'] if 'F' in np.load('v_rig.npz').files else L['F'];np.savez('v_s.npz',V=L['V'],F=F,C=W@c)
