"""Generate two panorama textures inside Blender for the track environments."""
import bpy
import math, random, numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import map_coordinates
W,H=4096,1024
random.seed(834)
rng=np.random.default_rng(16)
a=np.linspace(-math.pi,math.pi,W,endpoint=False,dtype='f')[None,:]
el=np.linspace(1.13,-.31,H,dtype='f')[:,None]
def shade(a,b,v):
 return np.asarray(a)+(np.asarray(b)-a)*np.clip(v,0,1)[...,None]
def paint(c):
 return Image.fromarray(np.uint8(np.clip(c,0,255)))
def noise(x,y):
 return map_coordinates(rng.normal(size=(512,512)).astype('f'),[y,x],order=1,mode='grid-wrap')
def save(im,n):
 im.save(n+'.jpg',quality=93,subsampling=0)
x=np.sin(a)/np.maximum(.05,el+.05)
y=np.cos(a)/np.maximum(.05,el+.05)
cloud=sum(noise(x*.91*2**i,y*.91*2**i)*.57**i for i in range(8))
air=shade([255,209,161],[46,143,206],1-np.exp(-el*5.7))
air=shade(air,[7,58,136],.81*el)
sky=shade(air,shade([247,189,155],[255,255,255],el*3.1),np.clip((cloud+.3)*.65,0,1)*np.clip(el*5,0,1))
sky+=np.exp(-np.hypot(a-1.08,el-.33)*4)[...,None]*[174,116,76]
im=paint(sky);d=ImageDraw.Draw(im)
for level,color in enumerate([(236,174,132),(213,127,99),(172,89,71)]):
 ys=np.zeros(W)+(.095-.037*level)
 for k in range(5):
  ys+=np.interp(np.arange(W),np.linspace(0,W,30*2**k),rng.uniform(-1,1,30*2**k))*.066*.47**k
 for _ in range(22):
  i=random.randint(0,W-1);w=random.randint(25,118)
  top=random.uniform(.07,.21)-.04*level
  ys=np.maximum(ys,top-np.clip(abs(np.arange(W)-i)/w-.32,0,1)*.86)
 for i,h in enumerate(ys):
  v=(1.13-h)*H/1.44
  d.line((i,v+random.random()*3,i,H),fill=color)
save(im,'canyon')
night=shade([139,76,185],[11,18,69],1-np.exp(-el*5.9))
night=shade(night,[1,5,21],el*1.04)
night=night+np.maximum(0,cloud[...,None])*[12,6,16]
night+=np.exp(-np.hypot(a-.98,el-.33)*7)[...,None]*[79,111,135]
im=paint(night);d=ImageDraw.Draw(im)
for _ in range(2200):
 u=random.randint(0,W);v=random.randint(0,676)
 b=random.randint(123,245)
 d.point((u,v),(b,b,255))
for layer in [0,1]:
 x=0
 while x<W:
  w=random.randint(8,41)
  y=random.randint(578+layer*52,775)
  col=(46,42,99) if layer==0 else (16,20,53)
  d.rectangle((x,y,x+w,H),col)
  if random.random()>.5:d.rectangle((x+3,y-5,x+w-3,y),col)
  for j in range(x+2,x+w,4):
   for k in range(y+4,823,6):
    if random.random()<.54:d.rectangle((j,k,j+1,k+2),random.choice([(112,137,231),(55,68,124),(247,159,209),(88,206,251)]))
  if random.random()<.28:d.line((x,y+1,x+w,y+1),random.choice([(126,238,255),(254,75,165)]),2)
  x+=w+random.randint(1,5)
save(im,'city')
