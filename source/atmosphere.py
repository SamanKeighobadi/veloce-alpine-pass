# Blender world and surface texture builder. Run inside Blender.
import bpy, numpy as np, math, random, os
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image,ImageDraw,ImageFilter,ImageFont
from math import *
np.random.seed(36)
random.seed(66)
def write(a,name,fmt='png'):
 im=Image.fromarray(np.uint8(np.clip(a,0,255))) if isinstance(a,np.ndarray) else a
 im.save(name+'.'+fmt,quality=95,subsampling=0)
def noise(x,y):
 return map_coordinates(np.random.randn(512,512).astype('f'),[y,x],order=1,mode='grid-wrap')
def mix(a,b,f):
 return a+(b-np.asarray(a))*np.clip(f,0,1)[...,None]
W,H=6144,1408
a=np.linspace(-pi,pi,W,endpoint=False,dtype='f')[None,:]
el=np.linspace(1.13,-.31,H,dtype='f')[:,None]
sun=1.044
alt=.153
ang=np.cos(a-sun)
d=np.sqrt(2-2*ang*np.cos(el-alt))
sky=mix([255,191,148],[78,143,194],1-np.exp(-el*3.4))
sky=mix(sky,[17,57,110],el*.83)
sky=mix(sky,[255,212,159],np.exp(-d*4.1)*.92)
X=np.sin(a)/np.maximum(.05,el+.05)
Y=np.cos(a)/np.maximum(.05,el+.05)
cloud=0
for i in range(8):
 t=.73*2**i
 cloud+=noise(X*t,Y*t)*.58**i
cloud=np.clip((cloud-.3)*.84,0,1)*np.clip(el*11,0,1)
sky=mix(sky,mix([251,169,139],[244,225,209],el*2.7),cloud*.76)
sky+=np.exp(-d*12)[:,:,None]*[109,74,40]
# cylindrical landscape, ridged multifractals
for layer in range(3):
 R=800
 r=np.linspace(0,1,R,dtype='f')[:,None]
 x=np.repeat(a*1.1,R,0);y=np.broadcast_to(r,x.shape)
 w=noise(x*6,y*6)*.044
 h=0
 for i in range(9):
  t=4.2*2**i
  h+= (1-abs(noise((x+w)*t,(y+w)*t)))*.52**i
 base=(.42-abs(y-.55))*.53+.10*noise(x*2.4,y*1.6)+h*.092
 base*=1-.66*np.exp(-((a-sun)*5)**2)
 base+=.11*np.exp(-((a-.685)*11)**2)
 z=base*[1,.62,.37][layer]-[0,.045,.059][layer]
 z-=np.maximum(.14-r,0)*2
 dx,dy=np.gradient(gaussian_filter(z,.95),axis=(1,0))
 sx=np.sin(sun-a);sy=np.cos(sun-a)
 L=(.00023-dx*sx-dy*sy)/np.sqrt(dx**2+dy**2+.0000018)
 light=np.clip(L*1.2+.15,0,1)
 # terrain occlusion
 yy,xx=np.mgrid[:R,:W].astype('f')
 for t in (4,11,26,54,93,154):
  shadow=map_coordinates(z,[yy+t*sy,xx+t*sx],order=1,mode='nearest')-z-.0013*t
  light*=1-.67*np.clip(shadow*90,0,1)
 snow=np.clip((z-.16+.024*h+.032*noise(x*18,y*16)-abs(dx)*5)*28,0,1)
 stone=mix([47,64,96],[210,144,106],light)
 col=mix(stone,mix([137,156,188],[255,242,219],light),snow)
 if layer:
  col=mix([[26,46,71],[11,29,44]][layer-1],[[92,88,84],[55,58,51]][layer-1],light*.7)
 fog=([.16,.11,.053][layer]+np.exp(-np.maximum(z,0)*9)*.54)
 haze=mix([148,164,193],[255,172,123],np.exp(-(a-sun)**2*4.5))
 col=mix(col,haze,fog*.79) + (np.clip(dx*95,-1,1)*11+noise(x*124,y*124)*5)[...,None]
 col+=np.exp(-np.sqrt((a-sun)**2+(z-alt)**2)*7.5)[...,None]*[149,87,46]
 old=np.full(W,H)
 for i in range(R):
  row=((1.13-z[i])*H/1.44).astype(int).clip(0,H)
  if layer==2:row-=np.random.randint(0,5,W)
  for j in range(min(38,max(old-row))):
   k=(row+j<old)
   sky[row[k]+j,k]=col[i,k]
  old=np.minimum(row,old)
 print(layer,flush=True)
write(sky,'evening','jpg')
# macro and micro road grain
n=1024
y,x=np.mgrid[:n,:n].astype('f')/n
tex=np.zeros((n,n,3))
for i in range(9):
 t=2**(i+2)
 g=np.random.randn(t,t).astype('f')
 tex[:,:,0]+=map_coordinates(g,[y*t,x*t],order=1,mode='grid-wrap')*(5+i*1.4)
 tex[:,:,1]+=map_coordinates(g,[y*t*.5,x*t],order=1,mode='grid-wrap')*10
tex[:,:,2]=np.random.normal(0,49,(n,n))
write(tex+127,'grain','jpg')
# Fir atlas
im=Image.new('RGBA',(1536,1024),(25,40,42,0));p=ImageDraw.Draw(im)
for k in range(3):
 cx=256+k*512
 p.polygon([(cx-11,1024),(cx+11,1024),(cx,15)],fill='#231e21')
 for q in reversed(range(340)):
  yy=q*2.6+10
  t=q/340
  length=(.035+t**.8)*random.uniform(60,230)*random.choice([-1,1])
  if random.random()<.2: continue
  droop=random.random()*.37
  c=random.uniform(.52,1.3)*(1.23-.5*t)
  for i in range(23):
   f=i/23
   xx=cx+length*f
   by=yy+abs(length)*(f* droop+.14*sin(f*pi))
   color=tuple(int(a*c*(.64+.5*f)) for a in [49,71,63])
   p.line((cx,yy,xx,by),color,4)
   for j in range(7):
    v=random.uniform(.4,1.3)*(1-f*.65)*(.26+t**.4)
    bx=xx+copysign(random.uniform(2,31)*v,length)
    ey=by+random.uniform(-31,43)*v
    p.line((xx,by,bx,ey),color,random.randint(2,5))
    p.line((bx,ey,bx+random.randint(-8,8),ey-8),color,2)
write(im,'fir')
