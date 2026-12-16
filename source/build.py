import bpy, math, random, struct, os, numpy as np, json
from math import *
from mathutils import Vector
from scipy.interpolate import PchipInterpolator as spline, CubicSpline
from collections import defaultdict
from PIL import Image,ImageDraw,ImageFont
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(123)
mats={}
def material(name):
 if name not in mats:
  m=mats[name]=bpy.data.materials.new(name)
  c=colors.get(name,[.18,.21,.23])
  m.diffuse_color=(*c,1)
  m.roughness=.18 if name in ['paint','glass','rim'] else .61
  m.metallic=.65 if name in ['paint','rim','metal'] else .1
 return mats[name]
colors={'paint':[1,.107,.005],'glass':[.012,.024,.04],'carbon':[.018,.021,.024],'black':[.003,.003,.004],'rim':[.09,.096,.11],'tail':[1,0,.002],'tire':[.014]*3,'asphalt':[.11]*3,'ivory':[.91]*3,'kerb':[.8,.02,.02],'green':[.15,.22,.11]}
def start(name):
 global group,data
 group=bpy.data.collections.new(name)
 bpy.context.scene.collection.children.link(group)
 data=defaultdict(lambda:[[],[],[],[]])
def flush():
 for (name,smooth), (v,f,uv,_) in data.items():
  if not f:continue
  mesh=bpy.data.meshes.new(name)
  mesh.from_pydata([(x,-z,y) for x,y,z in v],[],f)
  mesh.materials.append(material(name))
  if smooth: mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),bool))
  layer=mesh.uv_layers.new()
  idx=np.empty(len(mesh.loops),dtype=np.int32)
  mesh.loops.foreach_get('vertex_index',idx)
  layer.data.foreach_set('uv',np.asarray(uv,'f')[idx].ravel())
  mesh.update()
  obj=bpy.data.objects.new(name,mesh)
  group.objects.link(obj)
def mesh(mat,v,f,uv=None,smooth=False):
 a,b,c,_=data[(mat,smooth)]
 n=len(a)
 a.extend(v);b.extend([tuple(n+i for i in p) for p in f]);c.extend(uv if uv is not None else [(0,0)]*len(v))
def grid(mat,rows,smooth=True,uv=None,rev=False):
 n,m=len(rows),len(rows[0]);f=[]
 for j in range(n-1):
  for i in range(m-1):
   a=j*m+i;p=(a,a+1,a+m+1,a+m)
   f.append(p[::-1] if rev else p)
 mesh(mat,[p for row in rows for p in row],f,uv if uv is not None else [(i/(m-1),j/(n-1)) for j in range(n) for i in range(m)],smooth)
def box(m,p,size,rot=0,tilt=0):
 v=[]
 for i in range(8):
  x,y,z=[s*(.5 if i>>j&1 else -.5) for j,s in enumerate(size)]
  y,z=y*cos(tilt)-z*sin(tilt),y*sin(tilt)+z*cos(tilt)
  v.append((p[0]+x*cos(rot)+z*sin(rot),p[1]+y,p[2]+z*cos(rot)-x*sin(rot)))
 mesh(m,v,[(0,4,6,2),(1,3,7,5),(0,1,5,4),(2,6,7,3),(0,2,3,1),(4,5,7,6)])
def tube(mat,path,r=.01,n=8):
 rows=[]
 for i,pos in enumerate(path):
  v=(Vector(path[min(len(path)-1,i+1)])-Vector(path[max(0,i-1)])).normalized()
  a=v.cross(Vector((0,1,0) if abs(v.y)<.98 else (1,0,0))).normalized()
  b=v.cross(a)
  rows.append([Vector(pos)+r*(a*cos(j*2*pi/n)+b*sin(j*2*pi/n)) for j in range(n+1)])
 grid(mat,rows)
def lin(a,b,n):return np.linspace(a,b,n).tolist()
def profile(P):
 a=np.array(P);fn=spline(a[:,0],a[:,1:])
 return lambda z:fn(z).tolist()
start('Veloce • R7')
# longitudinal stations: half beam, centre deck, crown, belt
shape=profile([[-2.31,.69,.45,.44,.38],[-2.22,.91,.54,.56,.48],[-2,.99,.612,.692,.585],[-1.68,1.036,.68,.827,.68],[-1.39,1.05,.72,.865,.72],[-1.06,1.026,.755,.828,.72],[-.76,.989,.778,.777,.7],[-.23,.958,.78,.762,.69],[.43,.97,.79,.791,.736],[.83,1.03,.82,.872,.792],[1.28,1.104,.87,.94,.842],[1.57,1.112,.901,.94,.847],[1.94,1.06,.936,.942,.843],[2.12,1.013,.955,.956,.863],[2.21,.933,.931,.927,.85]])
zs=lin(-2.31,2.21,201)
wheels=[-1.397,1.42]
def arch(z):
 d=min(abs(z-k) for k in wheels)
 return .14 if d>.417 else .345+sqrt(max(0,.421**2-d**2))
for s in [-1,1]:
 top=[];side=[]
 for z in zs:
  w,h,k,b=shape(z);l=arch(z)
  b=max(l+.028,b)
  top.append([(s*w*t,h+(k-h)*f+g,z) for t,f,g in [(0,0,0),(.25,.02,-.002),(.51,.08,-.013),(.63,.24,-.014),(.74,.58,-.006),(.824,.9,-.002),(.886,1,0),(.93,.97,-.009),(.968,.9,-.033)] ]+[(s*w*.989,b+.018,z),(s*w,b,z)])
  inset=.078*exp(-((z-.24)/.78)**4)
  side.append([(s*(w+dw-inset*f),b+(l-b)*p,z) for p,dw,f in [(0,0,0),(.03,.003,0),(.12,0,.12),(.30,-.017,.65),(.64,-.024,1.1),(.89,-.014,.72),(1,.006,.37),(1,-.068,0)]])
 grid('paint',top,rev=s<0);grid('paint',side,rev=s<0)
 for zz in wheels:
  for k in [-1,1]:
   z=zz+k*.417
   x=s*shape(z)[0]
   mesh('black',[(x,.35,z),(x,.119,z),(s*.69,.14,z),(s*.69,.35,z)],[(0,1,2,3)])
   mesh('paint',[(x,.369,z),(x,.128,z),(s*(abs(x)-.006),.139,z+.036*k),(s*(abs(x)-.006),.391,z+.036*k)],[(0,1,2,3)])
 for zz in wheels:
  def archpoint(a,dr):
   z=zz+(.416+dr)*cos(a);return (s*(shape(z)[0]+.012),.345+(.416+dr)*sin(a),z)
  grid('paint',[[archpoint(a,d) for d in [0,.009]] for a in lin(0,pi,45)])
  grid('black',[[archpoint(a,0),(s*.71,.345+.405*sin(a),zz+.405*cos(a))] for a in lin(0,pi,45)])
 # rocker panel and sculpted air intake
 grid('carbon',[[(s*x,y,z) for x,y in [(.77,.15),(w,.20),(w+.02,.14),(w+.011,.094),(.76,.104)]] for z,w in [(-.99,1.047),(-.86,1.037),(-.41,.99),(.58,.994),(.92,1.09),(1,1.10)]],False)
 tube('paint',[(s*1.04,.134,-.98),(s*.996,.134,-.4),(s*1.006,.134,.56),(s*1.105,.18,.98)],.009)
 mesh('black',[(s*x,y,z) for x,y,z in [(.937,.232,.24),(.947,.34,.39),(.986,.68,.67),(1.057,.742,.95),(.996,.28,.84)]],[(0,1,2,3,4)])
 tube('carbon',[(s*.94,.22,.2),(s*.96,.432,.46),(s*.994,.69,.66),(s*1.058,.746,.96)],.018)
 # Door cutline and handle
 tube('black',[(s*(shape(z)[0]+.004),shape(z)[3],z) for z in lin(-.79,.61,28)],.004)
 tube('black',[(s*.998,.7,-.8),(s*.97,.57,-.8),(s*.947,.32,-.75),(s*.943,.208,-.68),(s*.93,.202,.085)],.004)
 box('rim',(s*.965,.7,.39),(.02,.022,.144))
 # lamp eyebrows
 grid('black',[[(s*x,y,z) for x,y in [(w-.24,k-.043),(w-.11,k+.008),(w-.028,k-.021)]] for z,w,k in [(z,shape(z)[0],shape(z)[2]) for z in lin(-2.227,-1.89,14)]])
 for j in range(2):
  tube('head',[(s*(.715+.21*t),.567+.109*t+j*.022,-2.208+.197*t+j*.021) for t in lin(0,1,12)],.009)
# cockpit glass
can=profile([[-1.004,.773,.724,.789],[-.75,.908,.745,.794],[-.28,1.18,.759,.771],[-.087,1.246,.767,.774],[.12,1.266,.778,.781],[.49,1.255,.805,.8],[.66,1.225,.815,.806],[1,1.114,.848,.825],[1.53,.967,.896,.853],[1.84,.93,.92,.877]])
def cabin(s,z,t):
 h,b,w=can(z);return (s*(w-(h-b)*.348*(1-t)),(h-.047)* (1-t)+b*t,z)
def roof(s,z,t):
 h,b,w=can(z);return (cabin(s,z,0)[0]*t,h-.047*t**3,z)
for s in [-1,1]:
 for mat,a,b in [('glass',-1.004,-.08),('carbon',-.08,.68),('glass',.68,1.84)]:
  grid(mat,[[roof(s,z,t) for t in lin(0,1,17)] for z in lin(a,b,40)],rev=s<0)
 grid('glass',[[cabin(s,z,t) for t in lin(0,1,7)] for z in lin(-.92,1.65,66)],rev=s<0)
 tube('paint',[cabin(s,z,0) for z in lin(-.985,1.75,50)],.032,12)
 tube('carbon',[cabin(s,z,1) for z in lin(-.92,1.52,40)],.018)
 grid('paint',[[(x+s*.009,y,z) for x,y,z in [cabin(s,z,t) for t in lin(0,1,6)]] for z in lin(.695,1.72,36)])
 tube('black',[cabin(s,.472+.065*t,t) for t in lin(0,1,5)],.023)
 for j in range(7):
  z=.84+.116*j
  grid('carbon',[[tuple(Vector(roof(s,t,u))+Vector((0,.018,0))) for u in lin(0,.84,10)] for t in [z,z+.051]])
 # aero mirrors
 tube('carbon',[(s*.813,.782,-.552),(s*.974,.873,-.571),(s*1.073,.88,-.586)],.026)
 grid('paint',[[(s*(1.053+.149*cos(a)*r),.905+.055*sin(a)*r,z) for a in lin(0,2*pi,25)] for z,r in [(-.73,.02),(-.711,.6),(-.632,1),(-.57,.96),(-.565,.8)]])
 grid('glass',[[(s*(1.053+.119*cos(a)*r),.905+.043*sin(a)*r,-.564) for a in lin(0,2*pi,25)] for r in [1,0]])
# tail treatment
def back(x):
 return 2.213-.07*x*x-.21*x**10
def band(mat,prof,width=1.008):
 grid(mat,[[(x,y+dy*x*x,back(x)+d) for y,d,dy in prof] for x in lin(-width,width,91)],False)
band('paint',[(.92,-.13,.01),(.952,-.019,-.009),(.943,.008,-.012),(.879,.012,-.015),(.856,.005,-.014),(.833,-.019,-.02)])
band('black',[(.858,-.01,-.02),(.668,.012,-.014),(.594,-.021,0)])
band('paint',[(.695,.024,-.017),(.665,.051,-.017),(.622,.064,-.023),(.562,.046,-.06),(.53,.012,-.06)],1.017)
band('carbon',[(.56,.004,-.04),(.46,.036,-.02),(.24,.028,-.02),(.138,-.031,0),(.127,-.22,0)],1.003)
band('black',[(.484,.053,-.052),(.262,.069,-.005)],.964)
band('tail',[(.81,.024,-.025),(.793,.024,-.025)],.97)
for s in [-1,1]:
 for j in range(2):
  tube('tail',[(x*s,.801-j*.054-.025*x*x,back(x)+.03) for x in lin(.48,.999,34)],.012)
 tube('tail',[(x*s,.785-.047*t,back(x)+.03) for t,x in enumerate([.974,.915])],.011)
 for j in range(8):
  x=.566+j*.039
  tube('brake',[(x*s,.784-.022*x*x,back(x)+.024),((x-.019)*s,.758-.023*x*x,back(x-.019)+.024)],.009)
 for j in range(3):
  box('carbon',(s*.965,.313+j*.06,2.053),(.078,.024,.056),s*.41)
 for j in range(5):
  x=.62+j*.049
  z=back(x)+.034
  box('black',(s*x,.575-.05*x*x,z),(.028,.039,.021),s*.25,.06)
 # rear corner guard
 box('carbon',(s*.96,.137,2.037),(.12,.068,.12),s*.28)
 for j in range(5):
  x=.18+j*.151
  box('rim',(s*x,.184,2.154-.071*x*x),(.021,.196,.38),s*.058,-.12)
 for x in [.609,.793]:
  grid('metal',[[(s*x+.074*r*cos(a),.366+.072*r*sin(a),z) for a in lin(0,2*pi,28)] for r,z in [(.94,2.21),(1,2.283),(.93,2.298),(.8,2.296),(.77,2.252)]])
  grid('black',[[(s*x+.064*r*cos(a),.366+.062*r*sin(a),2.27) for a in lin(0,2*pi,28)] for r in [1,0]])
 # wing supports
 for x in [s*.564]:
  grid('carbon',[[(x+dx,y,z) for dx in [-.019,.019]] for z,y in [(1.74,.94),(1.898,1.245),(2.11,1.234),(1.964,1.139),(1.911,.927),(1.74,.94)]],False)
  for dx in [-.019,.019]:
   mesh('carbon',[(x+dx,y,z) for z,y in [(1.74,.94),(1.898,1.245),(2.11,1.234),(1.964,1.139),(1.911,.927)]],[(0,1,2,3,4)])
 for dx,m in [(0,'carbon'),(.009,'rim')]:
  mesh(m,[(s*(1.109+dx),y,z) for y,z in [(1.142,1.803),(1.275,1.819),(1.349,2.221),(1.18,2.186)]],[(0,1,2,3)])
 tube('paint',[(s*1.12,1.261,1.863),(s*1.12,1.318,2.19)],.008)
grid('carbon',[[(x,y+.051*x*x,z-.083*x*x) for y,z in [(1.246,1.849),(1.268,1.919),(1.269,2.116),(1.294,2.273),(1.27,2.27),(1.24,2.113),(1.236,1.912),(1.246,1.849)]] for x in lin(-1.11,1.11,31)],False)
# nose splitter
box('black',(0,.134,0),(1.56,.12,4.274))
grid('black',[[(x,y,z+.285*x**4) for y,z in [(.49,-2.31),(.28,-2.309),(.133,-2.341)]] for x in lin(-1,1,32)])
grid('carbon',[[(x,y,z+.29*x**4) for y,z in [(.17,-2.29),(.121,-2.431),(.089,-2.42),(.093,-2.12)]] for x in lin(-1.038,1.038,40)],False)
for s in [-1,1]:
 tube('paint',[(s*.52,.461,-2.284),(s*.618,.158,-2.305)],.04)
 tube('paint',[(s*.912,.549,-2.123),(s*.958,.148,-2.064)],.045)
# rear badging, livery UV
def label(name,txt,w,h,fs,italic=False):
 im=Image.new('RGBA',(w,h))
 f=ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Bold'+('Italic' if italic else '')+'.ttf',fs)
 ImageDraw.Draw(im).text((w/2,h*.46),txt,(255,255,255,255),font=f,anchor='mm')
 im.save(name+'.png')
label('badge','V E L O C E',512,84,66,True)
label('plate','R 7    /   G T',512,124,87,True)
label('number','07',256,198,185,True)
for m,y,z,w,h in [('badge',.75,2.244,.413,.066),('plate',.377,2.309,.379,.095)]:
 grid(m,[[(x,yy,z) for x in [-w*.5,w*.5]] for yy in [y-h*.5,y+h*.5]])
box('black',(0,.378,2.284),(.414,.135,.043))
for s in [-1,1]:
 grid('number',[[(s*x,y,-s*z-.173) for z in [-.213,.213]] for x,y in [(.914,.326),(.913,.452),(.946,.636)]])
flush()
start('Forged wheel')
# wheel axis X, outside +x
angles=lin(0,2*pi,53)
def lathe(mat,p):
 grid(mat,[[(x,r*cos(a),r*sin(a)) for a in angles] for x,r in p],True)
lathe('tire',[(-.154,.26),(-.161,.336),(-.154,.361),(-.137,.377),(-.12,.382),(.117,.382),(.139,.378),(.15,.37),(.161,.35),(.166,.324),(.158,.307),(.152,.299)])
for r in [.318,.348,.361]:
 lathe('rubber',[(.164,r-.002),(.166,r),(.164,r+.002)])
lathe('rim',[(.14,.309),(.164,.304),(.165,.291),(.15,.282),(-.137,.282),(-.145,.2)])
lathe('metal',[(.163,.308),(.166,.304),(.166,.302)])
lathe('disc',[(.063,0),(.066,.248),(.073,.251),(.079,.247),(.079,0)])
lathe('black',[(.084,0),(.085,.116),(.098,.115),(.099,0)])
lathe('rim',[(.103,.082),(.139,.074),(.146,.034),(.149,0)])
for i in range(10):
 a=i*pi/5
 for d in [-1,1]:
  grid('rim',[[(x+dx,r*cos(t+u/r),r*sin(t+u/r)) for dx,u in [(0,-w),(.012,-w*.76),(.012,w*.76),(0,w),(-.026,w),(-.026,-w),(0,-w)]] for x,r,t,w in [(.109,.041,a,.01),(.134,.107,a+d*.049,.013),(.146,.28,a+d*.16,.01),(.138,.301,a+d*.168,.013)]],False)
 if i%2==0:tube('metal',[(.14,.052*cos(a),.052*sin(a)),(.151,.052*cos(a),.052*sin(a))],.011,6)
 for j in range(5):
  ang=a+j*.11
  tube('black',[(.079,.224*cos(ang),.224*sin(ang)),(.082,.224*cos(ang),.224*sin(ang))],.006,5)
flush()
start('Contact')
grid('shadow', [[(x,.031,z) for x in [-2,2]] for z in [-3.35,3.35]])
grid('glow', [[(x,y,0) for x in [-1,1]] for y in [-1,1]])
flush()
# Track splines refined to uniform arc length
def circuit(kind,title,file,points):
 nodes=np.asarray(points)
 t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(nodes,axis=0),axis=1))]
 curve=CubicSpline(t,nodes,bc_type='periodic')
 dense=curve(np.linspace(0,t[-1],25001))
 arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(dense,axis=0),axis=1))]
 N=round(arc[-1]/2)
 road=CubicSpline(arc,dense,bc_type='periodic')
 ds=arc[-1]/N
 def frame(i):
  l=i*ds;x,z=road(l);vx,vz=road(l,1)
  h=4*(1-cos(2*pi*i/N*3))+8*(cos(2*pi*i/N*2)-1)+2*(1-cos(2*pi*i/N*5))
  theta=2*pi*i/N
  if kind=='canyon':h=11*(1-cos(theta*2))+4*(cos(theta*5)-1)
  if kind=='city':h=1.6*(1-cos(theta*3))
  return [x,h,z,-vz,vx]
 route=[frame(i) for i in range(N)]
 json.dump([ds,np.round(route,5).tolist()],open(file,'w'))
 def point(i,w,h=0,shift=0):
  x,y,z,c,s=frame(i)
  return (x+w*c+s*shift,y+h,z+w*s-c*shift)
 def strip(m,pr,k=4,a=0,b=N,step=1,soft=False):
  rows=[];uv=[]
  for i in range(a,b+1,step):
   rows.append([point(i,x,y) for x,y in pr])
   uv.extend([(j/(len(pr)-1),ds*i/k) for j in range(len(pr))])
  grid(m,rows,soft,uv)
 start(title)
 strip('asphalt',[(-8.8,0),(8.8,0)],17.6,soft=True)
 for s in [-1,1]:
  strip('ivory',[(s*6.92,.018),(s*7.09,.018)])
  strip('kerb',[(s*7.19,.015),(s*7.39,.058),(s*7.99,.052),(s*8.15,.016)],4)
  if kind=='city':
   strip('deck',[(s*8.74,-.012),(s*12.7,-.012),(s*12.7,-1)])
   strip('wall',[(s*11.7,0),(s*11.7,1.14),(s*12.2,1.14),(s*12.2,0)])
   for top in [.24,1.08]:
    strip('aqua' if s<0 else 'pink',[(s*11.64,top-.066),(s*11.64,top+.066)],step=1)
  elif kind=='canyon':
   strip('sand',[(s*8.74,-.01),(s*15,-.1),(s*27,-.82),(s*58,-2.5),(s*96,-5.5)])
  else:
   strip('green',[(s*8.74,-.01),(s*13,.035),(s*29,-.58),(s*54,-2.61),(s*82,-5.2)])
  for h in ([] if kind=='city' else [.42,.69]):
   strip('rail',[(s*(11.7+w),h+y) for w,y in [(0,-.15),(-.055,-.095),(.015,-.026),(-.055,.046),(-.05,.094),(.025,.143)]])
  for i in range(0,N,3):
   x,y,z,c,si=route[i];rot=atan2(-si,c)
   box('post',point(i,11.86*s,.48),(.18,.95,.18),rot)
   if i%12==0:box('kerbRed',point(i,11.79*s,.908),(.196,.114,.2),rot)
  # billboard fir groves
  for j in range(1650 if kind=='alpine' else 0):
   i=random.uniform(0,N);r=random.uniform(14,65)
   if s>0 and (i<32 or i>N-17):continue
   if (i//80)%4==2 and s<0:continue
   if i<62 and s<0 and j%2:continue
   v=random.randint(0,2);h=random.uniform(4.5,17)
   p=point(i,s*r,-r*.055-.5)
   mesh('fir',[(p[0]+u*h*.49,p[1]+h*k,p[2]) for u,k in [(-.5,0),(.5,0),(.5,1),(-.5,1)]],[(0,1,2,3)],[(u*h*.49,(v*32+h)*k+v*100) for u,k in [(-.5,0),(.5,0),(.5,1),(-.5,1)]])
 # start grid marks
 for j in range(8):
  i=-j*4-2; w=(-1)**j*2.7
  for a in [-1,1]:
   grid('ivory',[[point(i,w+a*q,.019,t) for q in [1.32,1.42]] for t in [-1.52,0]])
  grid('ivory',[[point(i,w+q,.019,t) for q in [-1.42,1.42]] for t in [-.12,.07]])
 strip('finish',[(-7,.021),(7,.021)],ds,0,1)
 # bridge gantries
 if kind=='alpine':label('sponsor','V E L O C E    /    M O T O R S P O R T',2048,200,77,True)
 for i in [31,N//3,N*2//3]:
  x,y,z,c,s=route[i];rot=atan2(-s,c)
  for sign in [-1,1]:
   for off in [-.56,.56]:
    box('rim',point(i,sign*10,3.65,off),(.44,7.3,.44),rot)
  box('carbon',point(i,0,6.51),(21,2.1,1.6),rot)
  grid('sponsor',[[point(i,q,h,-.83) for q in [-10.49,10.49]] for h in [5.47,7.55]])
  for sign in [-1,1]:
   for j in range(3):
    a=sign*(7+j*.81)
    grid('lime',[[point(i,q+h*.41,h+5.46,-.858) for q in [a,a+.47]] for h in [0,2.09]])
  for j in range(5):
   box('black',point(i,(j-2)*.77,5.25),(.68,.77,.59),rot)
   box('signals',point(i,(j-2)*.77,5.2,-.33),(.37,.37,.09),rot)
 # corner signs
 for i in range(0,N,6):
  x,y,z,c,s=route[i];_,_,_,c1,s1=frame(i+4)
  k=(s1*c-c1*s)
  if abs(k)<.069:continue
  side=-1 if k>0 else 1
  grid('arrow',[[point(i,side*(10.42+q),h) for q in [-side,side]] for h in [.9,2.17]])
  box('post',point(i,side*10.46,1),(.11,1.76,.11))
 for side in [-1,1]:
  for i in range(22,54,7):
   r=side*12.7
   a,b=point(i,r,.04),point(i,r,5.64)
   tube('rim',[a,b],.043,5)
   grid('flag',[[point(i,r+side*.17*sin(t*4+q),1.81+3.83*t,q*(1-.18*t**8)) for q in [0,1]] for t in lin(0,1,10)])
 if kind!='alpine':
  from scipy.spatial import cKDTree
  borders=cKDTree(np.asarray(route)[:,[0,2]])
  def clearance(p):return borders.query([p[0],p[2]])[0]
  if kind=='city':city_blocks(point,route,clearance)
  else:badlands(point,route,clearance)
 flush()
 if kind!='alpine':
  group.hide_viewport=True;group.hide_render=True

circuit('alpine','Alpine Pass','path.json',[[0,0],[0,-160],[37,-261],[185,-322],[266,-421],[405,-432],[480,-342],[552,-318],[642,-412],[773,-394],[815,-277],[655,-108],[615,-26],[680,111],[658,207],[541,235],[353,129],[294,163],[269,275],[183,310],[32,232],[0,142],[0,0]])
# Reduced meshes for distant competitors. Blender decimation keeps UVs and hard edges.
start('Race LOD')
dg=bpy.context.evaluated_depsgraph_get()
for index in [0,1]:
 for original in list(bpy.context.scene.collection.children[index].objects):
  name=original.data.materials[0].name
  if name in ['head','brake','badge','plate','rubber','disc','number']:continue
  if index and name not in ['tire','rim']:continue
  mod=original.modifiers.new('Distance','DECIMATE')
  mod.ratio=.062 if name in ['paint','carbon','glass'] else .093
  if name=='tail':mod.ratio=.173
  dg.update()
  model=original.evaluated_get(dg)
  m=bpy.data.meshes.new_from_object(model)
  original.modifiers.remove(mod)
  o=bpy.data.objects.new(name,m);group.objects.link(o)
  if index:
   for s in [-1,1]:
    for z in wheels:
     for poly in m.polygons:
      pts=m.vertices
      pos=[pts[j].co for j in poly.vertices]
      mesh('tire',[(s*(v.x+(.868 if z<0 else .922)),v.z+.382,-v.y+z) for v in pos],[tuple(range(len(pos)))])
   bpy.data.objects.remove(o,do_unlink=True)
  else:
   if name in ['rim','metal','black']:m.materials[0]=mats['carbon']
flush()
group.hide_render=True
group.hide_viewport=True
# New locations share the road markings and the vehicle assets.
colors.update({'rock':[.61,.156,.064],'sand':[.89,.57,.27],'cactus':[.1,.29,.12],
 'tower':[.028,.057,.118],'aqua':[.06,.87,1.],'pink':[1.,.04,.42],'lamp':[.89,.93,1.]})

def badlands(point,route,clearance):
 n=len(route)
 def bluff(p,w,h,detail=12):
  x,y,z=p
  angles=[(q*2*pi/detail,random.uniform(.81,1.12)) for q in range(detail)]
  angles.append(angles[0])
  rings=[(-.2,1.24),(.22,.96),(.32,.78),(.68,.74),(.74,.67),(.95,.65),(1,.57),(1.01,0)] if h>6 else [(-.55,1),(.48,.88),(.91,.42),(1.,0)]
  rows=[]
  for t,r in rings:
   row=[]
   for a,fac in angles:
    r0=r*w*fac
    row.append((x+r0*cos(a)+.11*w*t,y+t*h+h*.018*r*sin(4*a+2*t),z+r0*.84*sin(a)))
   rows.append(row)
  grid('rock',rows,False)
 for s in [-1,1]:
  for j in range(95):
   i=random.uniform(0,n)
   w=random.uniform(6,23)
   p=point(i,s*random.uniform(27,98),-3)
   if clearance(p)<16+1.4*w or p[0]>0 and abs(p[2])<56:continue
   bluff(p,w,w*random.uniform(1.15,3.8))
  for j in range(580):
   i=random.uniform(0,n)
   d=random.uniform(13,42)
   p=point(i,s*d,-.04*(d-11))
   if clearance(p)<13:continue
   if j%5:
    w=random.uniform(.33,2.1)
    bluff(p,w,w*random.uniform(.5,1.2),6)
   else:
    x,y,z=p;h=random.uniform(2.4,6)
    tube('cactus',[(x,y-.33,z),(x,y+h,z)],h*.042,6)
    for sign in (-1,1):
     level=y+h*random.uniform(.34,.55);a=sign*h*.167
     tube('cactus',[(x,level,z),(x+a*.8,level,z),(x+a,level+.13*h,z),(x+a,level+random.uniform(.22,.43)*h,z)],h*.03,6)
 # Natural gateways with a clear 12 metre opening above the road.
 for i in [109,int(n*.425),int(n*.692)]:
  for s in [-1,1]:
   bluff(point(i,23*s,-1),9,29)
   bluff(point(i,32*s,-1),12,36)
  ring=[]
  for t in lin(-1,1,25):
   bottom=14.7-5.8*t*t+.36*sin(18*t)
   top=21-2.9*cos(t*4)+.48*cos(12*t)
   ring.append([point(i,20*t,h,z) for h,z in [(bottom,-3),(bottom+.8,-4.2),(top,-3.3),(top+.4,3.4),(bottom+.74,4.2),(bottom,3),(bottom,-3)]])
  grid('rock',ring,False)
 # A cluster of tall sandstone fins near the starting straight.
 for x,z,w,h in [(88,-76,20,27),(97,-91,14,39),(114,-109,12,43),(119,-134,24,24),(49,-84,11,19),(38,-12,6,9),(-63,-144,20,40)]:
  bluff((x,-3,z),w,h,18)

def city_blocks(point,route,clearance):
 n=len(route)
 def tower(x,z,w,d,h):
  hue=random.choice(['aqua','pink','lamp'])
  box('tower',(x,h/2-14,z),(w,h+28,d))
  box(hue,(x,h-.6,z),(w+.07,.38,d+.07))
  box('tower',(x,h+2,z),(.78*w,4,.83*d))
  if random.random()<.54:
   box(hue,(x-w*.5,h*.5,z-d*.5),(.38,h,.38))
   box('wall',(x,h+8,z),(.38,9,.38))
   box('pink',(x,h+12.6,z),(.55,.65,.55))
 for x in range(-175,845,37):
  for z in range(-610,362,37):
   w=random.uniform(15,30);d=random.uniform(14,32)
   if clearance([x,0,z])<19+hypot(w,d)*.5:continue
   if random.random()<.22:continue
   h=random.uniform(12,106)
   if 0<x<105 and -155<z<60:h*=.43
   tower(x,z,w,d,h)
 for i in range(0,n,12):
  x,y,z,c,s=route[i];rot=atan2(-s,c)
  for sign in [-1,1]:
   hue='aqua' if sign<0 else 'pink'
   box('wall',point(i,sign*12,4),(.19,8,.19),rot)
   box(hue,point(i,sign*11.87,4.76),(.16,4.8,.18),rot)
   box('wall',point(i,sign*10,8),(4.33,.22,.37),rot)
   box('lamp',point(i,sign*9.34,7.88),(2.93,.11,.39),rot)
   box(hue,point(i,sign*9.34,7.95),(2.99,.19,.44),rot)
 # Lit portals across the two fastest sections
 for base in [47,round(n*.33),round(n*.68)]:
  for j in range(8):
   i=base+4*j
   x,y,z,c,s=route[i];rot=atan2(-s,c)
   hue='pink' if j%4<2 else 'aqua'
   for side in [-1,1]:
    box('wall',point(i,side*11.47,4.7),(.32,9.4,.45),rot)
    box(hue,point(i,side*11.25,4.7),(.16,9.4,.49),rot)
   box('wall',point(i,0,9.34),(23.4,.54,.56),rot)
   box(hue,point(i,0,9.04),(22.6,.19,.62),rot)

random.seed(555)
circuit('canyon','Red Canyon','canyon.json',[
 [0,0],[0,-320],[80,-532],[295,-580],[572,-403],[865,-474],[1045,-394],[1065,-194],
 [838,98],[501,318],[366,303],[293,145],[216,137],[143,283],[40,265],[0,157],[0,0]])
random.seed(763)
circuit('city','Neon City','city.json',[
 [0,0],[0,-135],[62,-201],[224,-203],[287,-265],[266,-365],[326,-430],
 [481,-430],[557,-376],[554,-276],[409,-142],[424,-61],[592,-38],[648,27],
 [580,104],[375,105],[312,49],[258,-21],[181,7],[155,132],[76,159],[0,100],[0,0]])
# editable Blender scene, linked images and world
for name in ['asphalt','fir','sponsor','number','plate','badge']:
 m=mats[name];m.use_nodes=True;nt=m.node_tree
 tex=nt.nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(os.path.abspath('grain.jpg' if name=='asphalt' else name+'.png'))
 nt.links.new(tex.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color'])
 nt.links.new(tex.outputs[1],nt.nodes['Principled BSDF'].inputs['Alpha'])
for env in ['canyon.jpg','city.jpg']:
 im=bpy.data.images.load(os.path.abspath(env));im.use_fake_user=True
world=bpy.data.worlds.new('Col de Sola • Dusk')
world.use_nodes=True;bpy.context.scene.world=world
tex=world.node_tree.nodes.new('ShaderNodeTexEnvironment')
tex.image=bpy.data.images.load(os.path.abspath('evening.jpg'))
world.node_tree.links.new(tex.outputs[0],world.node_tree.nodes['Background'].inputs[0])
# binary WebGL cache exported from Blender, normals split at hard edges
meta=[];buf=open('model.bin','wb')
for ii,g in enumerate(bpy.context.scene.collection.children):
 for ob in g.objects:
  m=ob.data
  m.calc_loop_triangles()
  ind=np.empty(3*len(m.loop_triangles),'i');m.loop_triangles.foreach_get('loops',ind)
  verts=np.empty(3*len(m.vertices),'f');m.vertices.foreach_get('co',verts)
  uv=np.empty(2*len(m.loops),'f');m.uv_layers[0].data.foreach_get('uv',uv)
  nr=np.empty(3*len(m.loops),'f');m.corner_normals.foreach_get('vector',nr)
  vi=np.empty(len(m.loops),'i');m.loops.foreach_get('vertex_index',vi)
  arr=np.hstack([verts.reshape(-1,3)[vi],nr.reshape(-1,3),uv.reshape(-1,2)])[ind]
  arr=arr[:,[0,2,1,3,5,4,6,7]]
  arr[:,[2,5]]*=-1
  meta.append([ii,m.materials[0].name,len(arr)])
  buf.write(arr.tobytes())
buf.close()
import gzip
with gzip.GzipFile('model.bin.gz','wb',compresslevel=6,mtime=0) as packed:
 packed.write(open('model.bin','rb').read())
json.dump(meta,open('mesh.json','w'))
for ob in list(bpy.data.collections['Forged wheel'].objects):
 for s in [-1,1]:
  for z in wheels:
   o=ob.copy();bpy.data.collections['Veloce • R7'].objects.link(o)
   o.location=(s*(.868 if z<0 else .922),-z,.382);o.scale.x=s
 ob.hide_set(True);ob.hide_render=True
# Display setup for editing the vehicle
bpy.ops.object.camera_add(location=(-6.38,-5.716,1.53))
cam=bpy.context.object
cam.name='Paddock camera'
cam.rotation_euler=(Vector((0,0,.68))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=51
bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=(10,5,8))
bpy.context.object.data.energy=2.2
bpy.context.object.rotation_euler=(.5,.9,0)
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  region=area.spaces.active.region_3d
  region.view_distance=6.7;region.view_rotation=cam.rotation_euler.to_quaternion();region.view_location=(0,0,.63)
  area.spaces.active.shading.color_type='MATERIAL'
  area.spaces.active.overlay.show_overlays=False
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('../Veloce.blend'),compress=True)
