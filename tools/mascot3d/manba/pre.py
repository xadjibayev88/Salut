from vanim import *
import sanim
z=np.load('v_u.npz');Q,C=hairpts(z['V'],z['F'],z['uv'],np.asarray(Image.open('v_texc.png')),n=11000);np.savez('v_hair.npz',Q=Q,C=C);np.savez_compressed('s_texf.npz',**sanim.tex())
