"""Yuz qatlamlari. Hammasi asl rasm fazosida (2200x2200), keyin 3D yuzaga proyeksiya qilinadi."""
import numpy as np,sys
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as N
SS=2
def poly_mask(P,box,blur=1.2):
    x0,y0,x1,y1=box;im=Image.new('L',((x1-x0)*SS,(y1-y0)*SS));ImageDraw.Draw(im).polygon([((x-x0)*SS,(y-y0)*SS) for x,y in P],fill=255)
    return N.gaussian_filter(np.asarray(im.resize((x1-x0,y1-y0),Image.BOX)).astype(float)/255,blur)
def ell(cx,cy,a,b,t=0,n=80,a0=0,a1=360):
    k=np.radians(np.linspace(a0,a1,n));t=np.radians(t);x=a*np.cos(k);y=b*np.sin(k);return np.c_[cx+x*np.cos(t)-y*np.sin(t),cy+x*np.sin(t)+y*np.cos(t)]
def bez(*p,n=50):
    from math import comb
    p=np.array(p,float);t=np.linspace(0,1,n)[:,None];d=len(p)-1;return sum(comb(d,i)*(1-t)**(d-i)*t**i*p[i] for i in range(d+1))
def stroke(P,w):
    """o'zgaruvchan qalinlikdagi chiziq -> ko'pburchak"""
    P=np.asarray(P);t=np.gradient(P,axis=0);t/=np.linalg.norm(t,axis=1)[:,None]+1e-9;n=np.c_[-t[:,1],t[:,0]];s=np.linspace(0,1,len(P));w=np.interp(s,np.linspace(0,1,len(w)),w)[:,None]/2;return np.r_[P+n*w,(P-n*w)[::-1]]
class Layer:
    def __init__(s,box):s.box=box;h,w=box[3]-box[1],box[2]-box[0];s.c=np.zeros((h,w,3));s.a=np.zeros((h,w))
    def over(s,col,m):
        m=np.clip(m,0,1);col=np.asarray(col,float);col=col if col.ndim==3 else np.broadcast_to(col,s.c.shape);a=m+s.a*(1-m);s.c=np.where(a[...,None]>1e-6,(col*m[...,None]+s.c*(s.a*(1-m))[...,None])/np.maximum(a,1e-6)[...,None],col);s.a=a;return s
    def poly(s,P,col,blur=1.2,op=1.):return s.over(col,poly_mask(P,s.box,blur)*op)
    def grad(s,P,c0,c1,p0,p1,blur=1.2,op=1.):
        x0,y0,x1,y1=s.box;Y,X=np.mgrid[y0:y1,x0:x1];d=np.subtract(p1,p0);t=np.clip(((X-p0[0])*d[0]+(Y-p0[1])*d[1])/(d@d),0,1)[...,None];return s.over(np.array(c0)*(1-t)+np.array(c1)*t,poly_mask(P,s.box,blur)*op)
    def patch(s,P,sh=(0,0),rot=0,sc=(1,1),piv=None):
        """asl belgi piksellarini surib/burib qo'yish. P=(rgb,alpha) quti o'lchamida"""
        c,a=P;x0,y0,x1,y1=s.box;piv=np.array(piv or(0,0),float)-[x0,y0];t=np.radians(rot);Y,X=np.mgrid[0:s.a.shape[0],0:s.a.shape[1]];u=X-piv[0]-sh[0];v=Y-piv[1]-sh[1];x=(u*np.cos(t)+v*np.sin(t))/sc[0]+piv[0];y=(-u*np.sin(t)+v*np.cos(t))/sc[1]+piv[1]
        f=lambda q:N.map_coordinates(q,[y,x],order=1,mode='nearest');m=N.map_coordinates(a,[y,x],order=1);return s.over(np.stack([f(c[...,k]) for k in range(3)],-1),m)
    def rgba(s):
        al=s.a;ok=al>.02;ix=N.distance_transform_edt(~ok,return_indices=True)[1];c=s.c[ix[0],ix[1]];return np.dstack([c,al*255]).clip(0,255).astype('uint8')
def inpaint(im,m,bad=None):
    """silliq to'ldirish (Laplas, ko'p o'lchovli)"""
    out=im.copy();k=~N.binary_dilation(m,iterations=4) if bad is None else ~(N.binary_dilation(m,iterations=4)|N.binary_dilation(bad,iterations=9))
    for s in(120,60,30,14,6):
        w=N.gaussian_filter(k*1.,s);g=np.stack([N.gaussian_filter(im[...,c]*k,s) for c in range(3)],-1)/np.maximum(w,1e-6)[...,None];q=np.clip(w*4,0,1)[...,None] if s<120 else 1;out=np.where(m[...,None],g*q+out*(1-q),im)
    for s in(20,8,4):
        b=np.stack([N.gaussian_filter(out[...,c],s) for c in range(3)],-1);out=np.where(m[...,None],b,out)
    return out
def load(n,box):return np.asarray(Image.open(n+'_hi.png').convert('RGB')).astype(float)[box[1]:box[3],box[0]:box[2]]
