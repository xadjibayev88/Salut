import sys,shutil,time
from gradio_client import Client,handle_file
space,src,out,ep=sys.argv[1:5]
t=time.time()
def path(x):
  while isinstance(x,dict): x=x.get('value') or x.get('path')
  return x
try:
  c=Client(space,verbose=False)
  r=c.predict(image=handle_file(src),steps=30,guidance_scale=5,seed=int(sys.argv[6]) if len(sys.argv)>6 else 1234,octree_resolution=int(sys.argv[5]) if len(sys.argv)>5 else 384,check_box_rembg=False,num_chunks=8000,randomize_seed=False,api_name=ep)
  for i,x in enumerate(r[:2]):
    p=path(x) if not isinstance(x,str) or x.startswith('/') else None
    if p: shutil.copy(p,f'{out}_{i}.glb')
  print('ok',time.time()-t,r[-2])
except Exception as e: print('ERR',str(e),time.time()-t)
