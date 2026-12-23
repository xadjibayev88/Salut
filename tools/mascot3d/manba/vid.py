import numpy as np,glob,subprocess,sys,os
from PIL import Image,ImageDraw,ImageFont
import vivi as KV,safar as KS
f=[x for x in glob.glob('font.ttf')] or subprocess.run("fc-match -f '%{file}' 'Inter:bold'",shell=True,capture_output=True,text=True).stdout.split('\n');f=f[0];print(f)
L=dict(salom='Salom',xursand='Xursand',sevgi='Sevgi',oylash='O‘ylash',oqish='O‘qish',xafa='Xafa',uxlash='Uxlash',galaba='G‘alaba',qiziqish='Qiziqish',hayrat='Hayrat',tinglash='Tinglash',motivatsiya='Motivatsiya',hayajon='Hayajon',qidirish='Qidirish',parvoz='Parvoz',xavfsizlik='Xavfsizlik',sayohat='Sayohat')
yy,xx=np.mgrid[0:1080,0:1920]/np.array([1080,1920])[:,None,None];k=np.clip(xx*.75+yy*.25,0,1)[...,None];a,b,c=[np.array(v,float) for v in((58,26,190),(40,58,205),(16,140,200))];g=np.where(k<.6,a+(b-a)*k/.6,b+(c-b)*(k-.6)/.4);g*=(.72+.28*(1-np.abs(yy-.5)*1.6).clip(0,1))[...,None];BG=Image.fromarray(g.astype('uint8'))
F=ImageFont.truetype(f,44);FB=ImageFont.truetype(f,30)
p=subprocess.Popen('ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s 1920x1080 -r 15 -i - -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -r 30 -movflags +faststart out/vivi-safar-emotsiyalar.mp4'.split(),stdin=subprocess.PIPE)
for nv,ns in zip(KV.NAMES,KS.NAMES):
    base=BG.copy();d=ImageDraw.Draw(base,'RGBA')
    for cx,t,n in((480,'Vivi',nv),(1440,'Safar',ns)):
        w=d.textlength(L[n],font=F);d.rounded_rectangle((cx-w/2-40,950,cx+w/2+40,1030),40,fill=(18,10,84,215));d.text((cx,990),L[n],font=F,anchor='mm',fill=(255,255,255));d.text((cx,60),t,font=FB,anchor='mm',fill=(255,255,255))
    A=[[Image.open(x).resize((880,880),Image.LANCZOS) for x in sorted(glob.glob(f'fr/{c}_{n}/*.png'))] for c,n in(('v',nv),('s',ns))]
    for i in range(45):
        im=base.copy()
        for cx,q in((480,A[0]),(1440,A[1])):s=q[i%len(q)];im.paste(s,(cx-440,85),s)
        p.stdin.write(im.tobytes())
p.stdin.close();p.wait()
# etalon bilan solishtirish
H=1000;W=Image.new('RGB',(2*H+60,2*H+1900),(46,24,170));d=ImageDraw.Draw(W)
d.text((H/2,50),'Etalon (sizning rasmingiz)',font=F,anchor='mm',fill='white');d.text((H*1.5+60,50),'Bizning 3D model',font=F,anchor='mm',fill='white')
for i,c in enumerate('vs'):
    for j,fn in enumerate((f'{c}_hi.png',f'cmp_{c}.png')):
        a=Image.open(fn).convert('RGBA').resize((H,H),Image.LANCZOS)
        if c=='s':a=a.crop((0,150,H,H-50))
        W.paste(a,(j*(H+60),90+i*(H-20)),a)
r=Image.open('ref.png').convert('RGB').crop((20,435,1000,935));y=90+2*H-190;W.paste(r.resize((2020,1030),Image.LANCZOS),(20,y));y+=1050
# bizning 24 ta
t=Image.new('RGBA',(2020,790))
for i,(n,m) in enumerate(zip(KV.NAMES,KS.NAMES)):
    for ox,c,q in((0,'v',n),(1020,'s',m)):
        a=Image.open(f'st/{c}_{q}.png').convert('RGBA').resize((260,260),Image.LANCZOS);t.paste(a,(ox+i%4*250-8,i//4*262),a)
W.paste(t,(20,y-10),t);W=W.crop((0,0,W.width,min(W.height,y+790)));W.save('out/etalon-solishtirish.png');print(W.size)
