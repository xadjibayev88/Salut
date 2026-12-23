rm -f v_rig.npz
../b3/g/bin/python -c "
import numpy as np,vivi as K
L=np.load('v_l.npz');W=K.weights(L['V'],L['F']);np.savez('v_rig0.npz',a=W[:,6:9].sum(1)>.5);K.body()"
../b3/g/bin/python vtex.py & ../b3/g/bin/python arms.py; wait
timeout 100 ../b3/v/bin/python vz.py ${1:-xafa,oylash,galaba,salom} 2>&1 | grep -iE "Error|line"
