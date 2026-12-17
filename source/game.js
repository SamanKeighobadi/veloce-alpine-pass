import * as T from 'three'
import layout from './mesh.json'
import path from './path.json'
import canyon from './canyon.json'
import city from './city.json'
const $=s=>document.getElementById(s),pi=Math.PI,{sin,cos,abs,min,max,exp,atan2,hypot}=Math,clamp=(v,l,h)=>max(l,min(h,v)),mix=(a,b,t)=>a+(b-a)*t, V=(...a)=>new T.Vector3(...a)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.055,1300)
const renderer=new T.WebGLRenderer({canvas:$('game'),antialias:true,alpha:false,powerPreference:'high-performance'})
const gl=renderer.getContext(),debugGL=gl.getExtension('WEBGL_debug_renderer_info'),softGPU=debugGL&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(debugGL.UNMASKED_RENDERER_WEBGL))
const sections=[]
let tex={},geos=[],cars=[],W,H,mode='menu',cam=0,paint=0
const paints=[[1,.32,.035],[.78,.023,.065],[.09,.49,.98],[.82,.866,.91],[.135,.145,.16],[.73,1,.04]]
const U={locationId:{value:0},sun:{value:V()},env:{},grain:{},atlas:{},signal:{value:0},carPos:{value:V()},ratio:{value:1}}
const vs=`
varying vec3 N,P,L;
varying vec2 v;
void main(){
 v=uv;L=position;
 vec4 world=modelMatrix*vec4(position,1.);
 N=mat3(modelMatrix)*normal;
 #ifdef TREE
 float index=floor(uv.y/100.);
 float top=step(1.,mod(uv.y,100.));
 world.x-=uv.x;
 world.xz+=normalize(vec2(viewMatrix[0][0],viewMatrix[2][0]))*uv.x;
 
 v=vec2((index+step(0.,uv.x))/3.,top);
 #endif
 P=world.xyz;
 gl_Position=projectionMatrix*viewMatrix*world;
 #ifdef SKY
 gl_Position=vec4(position.xy,1.,1.);
 P=mat3(viewMatrix)[0]*0.+(vec3(position.xy/projectionMatrix[0][0],-1.)*mat3(viewMatrix));
 P=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
 #endif
}`
const fs=`
varying vec3 P,N,L;
varying vec2 v;
uniform sampler2D env,grain,atlas;
uniform vec3 paint,carPos;
uniform float signal,brakes;
uniform float locationId;
uniform vec3 sun;
vec3 sky(vec3 d,float bias){
 vec2 uv=vec2(.5+atan(d.x,-d.z)*.15915494,(asin(clamp(d.y,-.999,.999))+.31)/1.44);
 return texture2D(env,uv,bias).rgb;
}
float sat(float v){return clamp(v,0.,1.);}
void main(){
 bool night=locationId>1.5;
 bool desert=locationId>.5&&!night;
 vec3 toCam=cameraPosition-P;
 float dist=length(toCam);
 #ifndef SKY
 if(dist>247.)discard;
 #endif
 vec3 E=normalize(toCam);
 vec3 n=normalize(N);
 if(dot(E,n)<0.)n=-n;
 vec3 R=reflect(-E,n);
 float fr=pow(1.-sat(dot(n,E)),4.);
 float nd=dot(n,sun);
 float spec=sat(dot(R,sun));
 float diff=sat(dot(-E,sun));
 vec3 c=vec3(.018,.021,.029);
 float alpha=1.;
 vec3 gold=night?vec3(.26,.41,.92):vec3(1.,.71,.41);
 #ifdef SKY
 vec3 d=normalize(P);
 c=sky(normalize(d*vec3(1.,desert?1.:(night?1.44:1.43),1.)),0.);
 float r=length(d-sun);
 if(night)c+=vec3(.81,.914,1.)*(.46*exp(-r*22.)+.84*(1.-smoothstep(.021,.022,r)));
 else c+=vec3(1.,.86,.52)*(.76*exp(-r*22.)+.95*(1.-smoothstep(.017,.018,r)));
 gl_FragColor=vec4(c,1.);return;
 #endif
 #ifdef SAND
 vec3 coarse=texture2D(grain,P.xz*.054).rgb;
 c=vec3(.86,.59,.39)*(.87+coarse.g*.32)+.064*(coarse.r-.5);
 c*=.81+.19*smoothstep(.0,.13,v.x);
 #endif
 #ifdef CACTUS
 c=vec3(.12,.25,.115)*(.73+.91*sat(nd))+vec3(.07,.04,.025);
 #endif
 #ifdef ROCK
 vec2 stratum=vec2(P.x+P.z,P.y*6.+sin(P.x*.3)+.36*cos(P.z*.5));
 float sediment=texture2D(grain,stratum*.019).g-.5;
 float flecks=texture2D(grain,(P.zy+P.xy)*.19).r-.5;
 float light=sat(dot(n,normalize(vec3(-.4,.74,.44))));
 c=mix(vec3(.39,.159,.119),vec3(.91,.437,.212),light*.89+.16);
 c+=vec3(.16,.131,.075)*sin(stratum.y*.41)*.32+sediment*.22+flecks*.124;
 c*=.81+.19*smoothstep(-1.,8.,P.y);
 #endif
 #ifdef TOWER
 vec2 wall=vec2(abs(n.z)>.5?P.x:P.z,P.y);
 vec2 tile=wall/vec2(1.91,3.31);
 vec2 r=fract(tile);
 float hash=fract(sin(dot(floor(tile),vec2(41.152,17.713)))*7473.136);
 float tint=fract(sin(floor(P.y*.3)*4.+floor((P.x+P.z)*.04))*1739.);
 float on=step(.49,hash)*step(.12,r.x)*step(.2,r.y)*step(r.y,.82);
 vec3 light=mix(vec3(.19,.62,1.),vec3(.875,.65,1.),tint);
 c=vec3(.036,.054,.14)+.058*max(n.z,0.)+vec3(.062,.075,.11)*tint;
 c+=light*on*(.12+hash*.65)*step(abs(n.y),.5);
 c+=vec3(.11,.027,.12)*(1.-smoothstep(.0,28.,P.y));
 #endif
 #ifdef WALL
 c=vec3(.057,.071,.122)+vec3(.056,.05,.083)*sat(n.y);
 c+=vec3(.106,.09,.16)*fr;
 #endif
 #ifdef AQUA
 c=vec3(.12,.95,1.);
 #endif
 #ifdef PINK
 c=vec3(1.,.092,.516);
 #endif
 #ifdef LAMP
 c=vec3(.76,.898,1.);
 #endif
 #ifdef TREE
 vec4 a=texture2D(atlas,v);
 if(dist>330.||a.a<.39)discard;
 c=a.rgb*vec3(.57,.61,.74)*(.75+.4*v.y)+gold*pow(diff,19.)*(.06+.21*v.y);
 #endif
 #ifdef ROAD
 vec3 rough=texture2D(grain,v*3.1).rgb-.5;
 vec3 fine=texture2D(grain,v*11.).rgb-.5;
 float patches=texture2D(grain,v*.6).r-.5;
 float wear=texture2D(grain,v*vec2(4.,.147)).g-.5;
 float lines=sin(v.x*32.);
 float tracks=exp(-pow(abs(v.x-.5)*5.,2.));
 float g=rough.r*.24+rough.g*.13+fine.b*.19+patches*.10+wear*.094;
 c=vec3(.255,.267,.30)+g-.056*tracks-.034*lines*lines;
 c+=vec3(.088,.103,.119)*fr;
 c+=gold*(pow(spec,14.)*.29+pow(spec,75.)*.58)*(.63+patches*.6+g*3.9);
 
 if(desert)c=c*vec3(1.08,.96,.93)+vec3(.071,.064,.043);
 if(night){
  float trackX=v.x+g*.14;
  float pole=fract(v.y*17.6/24.);
  float pool=pow(.5+.5*cos(pole*6.283),4.);
  vec3 neon=mix(vec3(.023,.66,1.),vec3(1.,.025,.39),smoothstep(.35,.65,trackX));
  vec3 refl=sky(normalize(R+vec3(g*.18,.1*rough.r,g*.08)),1.2);
  float streak=.48+.55*pool+wear*1.11;
  float edge=pow(abs(trackX-.5)*1.89,3.);
  c=vec3(.042,.046,.09)+refl*(.38+fr*.33)+g*.46;
  c+=neon*streak*(.13+edge*.77)+pool*vec3(.075,.097,.18);
  c+=vec3(.08,.079,.12)*fr;
 }
 c*=.81+.19*smoothstep(0.,.09,min(v.x,1.-v.x));
 #endif
 #ifdef GRASS
 vec3 a=texture2D(grain,P.xz*.19).rgb;
 c=vec3(.217,.25,.138)*(.46+a.g)+a.r*.115;
 #endif
 #ifdef BARRIER
 c=vec3(.31,.329,.367)*(.67+.46*n.y)+gold*pow(spec,9.)*.41;
 #endif
 #ifdef KERB
 c=mix(vec3(.79,.81,.82),vec3(.78,.087,.044),step(.49,fract(v.y)))*(.8+.34*texture2D(grain,P.xz*.61).r);
 if(night)c=mix(vec3(.32,.68,.88),vec3(.124,.09,.228),step(.49,fract(v.y)));
 #endif
 #ifdef CHECKER
 c=vec3(.11+.75*mod(floor(v.x*28.)+floor(v.y*4.),2.));
 #endif
 #ifdef ARROW
 float w=abs(v.x-.44*abs(v.y-.5)-.38);
 c=mix(vec3(.073),vec3(1.,.77,.04),step(w,.15));
 #endif
 #ifdef FLAG
 c=mix(vec3(.064,.07,.092),vec3(.85,1.,.01),step(.48,fract(6.*v.y-.48*v.x))*step(.59,v.y)*step(v.y,.966));
 #endif
 #ifdef PAINT
 vec3 mirror=sky(R,1.);
 mirror=mix(vec3(.043,.047,.061)+.06*max(0.,-R.y),mirror,smoothstep(-.03,.095,R.y));
 float horizon=smoothstep(.00,.065,R.y)*(1.-smoothstep(.062,.135,R.y));
 float ao=.47+.53*smoothstep(.13,.74,L.y);
 vec3 base=paint*(vec3(.98,.77,.71)*(.87+.34*n.y)+gold*sat(nd)*.85);
 c=base*ao+mirror*(.075+.54*fr+.14*max(n.y,0.))+.12*paint*pow(sat(nd),5.);
 c+=gold*(pow(spec,88.)*.44+pow(spec,1200.)*2.);
 c+=vec3(.9,.89,.93)*horizon*.147; c+=vec3(.39,.24,.14)*smoothstep(.2,.82,n.y)*exp(-abs(R.y-.31)*14.);
 c+=vec3(.84,.9,1.)*pow(sat(dot(R,normalize(vec3(-.74,.56,.37)))),22.)*.28;
 float gloss=exp(-abs(R.y-.07)*20.);
 c+=gloss*vec3(.143,.131,.109)*smoothstep(.22,.72,L.y);
 c*=1.-.145*step(.74,L.y)*step(L.z,-.92)*smoothstep(.154,.161,abs(L.x))*(1.-smoothstep(.179,.185,abs(L.x)));
 #endif
 #ifdef GLASS
 c=vec3(.027,.047,.065)+sky(R,2.)*(.145+fr*.55)*smoothstep(-.018,.06,R.y)+gold*pow(spec,480.)*1.6;
 #endif
 #ifdef TRIM
 c=vec3(.023,.026,.037)+sky(R,2.1)*(.11+fr*.28)*smoothstep(-.3,.3,R.y)+gold*pow(spec,90.)*.43;
 #endif
 #ifdef RIM
 c=vec3(.052,.059,.069)+sky(R,2.1)*(.15+fr*.33)*smoothstep(-.28,.6,R.y)+gold*pow(spec,40.)*.62+.07*sat(nd);
 #endif
 #ifdef CHROME
 c=vec3(.114)+sky(R,1.)*vec3(.77,.85,.9)*(.45+.55*smoothstep(-.16,.19,R.y))+gold*pow(spec,20.);
 #endif
 #ifdef DISC
 c=vec3(.18,.17,.155)+gold*pow(spec,13.)*.4;
 #endif
 #ifdef RUBBER
 c=vec3(.059,.065,.077)*(.75+.39*n.y)+pow(spec,4.)*gold*.16+.116*fr+.022*texture2D(grain,L.yz*3.).r;
 #endif
 #ifdef TAIL
 c=vec3(1.,.08,.031)+vec3(.54,.18,.13)*(.4+brakes);
 #endif
 #ifdef STOP
 c=vec3(.576,.008,.01)+brakes*vec3(.72,.28,.14);
 #endif
 #ifdef HEAD
 c=vec3(.87,.968,1.);
 #endif
 #ifdef LOGO
 vec4 a=texture2D(atlas,v);
 if(a.a<.46)discard;c=a.rgb*.927;
 #endif
 #ifdef LIGHT
 c=signal<.5?vec3(.16,.04,.034):signal<1.5?vec3(1.,.045,.02):vec3(.14,1.,.065);
 #endif
 #ifdef LIME
 c=vec3(.812,1.,.04);
 #endif
 #ifdef WHITE
 c=vec3(.884,.864,.855);
 #endif
 #ifdef RED
 c=vec3(.89,.11,.056);
 #endif
 #ifdef SHADOW
 vec2 q=abs(v-.5);
 float f=length(max(q-vec2(.171,.224),vec2(0.)));
 alpha=.5*exp(-f*f*40.)+.48*(1.-smoothstep(.055,.122,f));
 c=vec3(.014,.011,.021);
 #endif
 #ifdef GLOW
 vec2 q=abs(v-.5);
 float r=length(q);
 alpha=(exp(-r*8.)*.68+exp(-q.y*55.-q.x*6.)*.37)*(1.07+brakes*.55);
 c=vec3(1.,.039,.006);
 #endif
 #if !defined(GLOW) && !defined(SHADOW)
 if(night){
  #if defined(PAINT) || defined(GLASS) || defined(TRIM) || defined(RIM) || defined(CHROME)
  vec3 rimLight=mix(vec3(.06,.68,1.),vec3(1.,.027,.46),smoothstep(-.44,.44,R.x));
  c=c*vec3(.75,.72,.92)+rimLight*(.32*fr+.092+.34*exp(-abs(R.y-.12)*21.));
  #endif
  #ifdef WHITE
  c=vec3(.62,.79,.93);
  #endif
 }
 float fog=1.-exp(-dist*(night?.006:.0042));
 if(night)c=mix(c,vec3(.19,.124,.355),fog*.91);
 else if(desert)c=mix(c,vec3(.965,.716,.522),fog*.87);
 else
 c=mix(c,mix(vec3(.516,.576,.699),vec3(1.,.683,.458),pow(diff,5.)),fog*.94);
 c+=gold*pow(diff,30.)*.1*smoothstep(3.,43.,dist);
 #endif
 gl_FragColor=vec4(c,alpha);
}`
const kinds={sand:'SAND',rock:'ROCK',cactus:'CACTUS',tower:'TOWER',wall:'WALL',deck:'WALL',aqua:'AQUA',pink:'PINK',lamp:'LAMP',sky:'SKY',paint:'PAINT',rim:'RIM',tire:'RUBBER',rubber:'RUBBER',disc:'DISC',carbon:'TRIM',metal:'CHROME',glass:'GLASS',tail:'TAIL',head:'HEAD',brake:'STOP',shadow:'SHADOW',glow:'GLOW',ivory:'WHITE',asphalt:'ROAD',fir:'TREE',rail:'BARRIER',kerb:'KERB',kerbRed:'RED',green:'GRASS',post:'BARRIER',finish:'CHECKER',lime:'LIME',signals:'LIGHT',flag:'FLAG',arrow:'ARROW',badge:'LOGO',plate:'LOGO',sponsor:'LOGO',number:'LOGO'}
const materials={}
function buildMesh(g,name,id=0){
 const k=kinds[name]||'DARK',key=name+(['paint','glow','brake','tail'].includes(name)?id:0)
 const transparent=['glow','shadow'].includes(name)
 const mat=materials[key]??=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,defines:{[k]:1},uniforms:{...U,paint:{value:V(...paints[id%paints.length])},brakes:{value:0},atlas:{value:tex[name]||null}},side:T.DoubleSide,transparent,depthWrite:!transparent&&name!='sky',blending:name=='glow'?T.AdditiveBlending:T.NormalBlending})
 const m=new T.Mesh(g,mat)
 if(name==='sky'){m.frustumCulled=false;m.renderOrder=-999}
 return m
}
// Both effects reuse the glow card exported from the Blender scene.
const trails=[]
let smokeCards,smokeAt=0
function createEffects(){
 const card=geos.find(a=>a[1]==='glow')[2]
 const jetMat=new T.ShaderMaterial({
  uniforms:{clock:{value:0},gain:{value:0}},depthWrite:false,transparent:true,
  blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   uniform float clock,gain;
   varying vec2 q;
   varying float t;
   void main(){
    float i=float(gl_InstanceID);
    float nozzle=floor(i/10.);
    t=mod(i,10.)/9.;
    float x=(mod(nozzle,2.)<.5?.609:.793)*(nozzle<2.?-1.:1.);
    float flicker=.8+.14*sin(clock*79.+nozzle*27.)+.08*sin(clock*113.);
    float r=(.145-.078*t)*(.81+.22*flicker);
    vec3 pos=vec3(x,.366,2.305+gain*t*flicker*.91);
    pos.xy+=position.xy*r;
    pos.y+=.018*t*sin(clock*38.+t*13.+i);
    q=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
   }`,
  fragmentShader:`
   varying vec2 q;
   varying float t;
   uniform float gain;
   void main(){
    float r=dot(q,q);
    vec3 c=mix(vec3(.026,.43,1.),vec3(.69,1.,1.),exp(-r*22.)*(1.-t));
    float a=exp(-r*5.)*(1.-t*.79)*gain;
    gl_FragColor=vec4(c,a*.86);
   }`
 })
 for(const car of cars){
  const jets=new T.InstancedMesh(card,jetMat.clone(),40)
  jets.frustumCulled=false;jets.visible=false;jets.renderOrder=2
  // Attach to the root to keep flames visible on reduced-detail models.
  car.root.add(jets);car.jets=jets
 }
 const smokeMat=new T.ShaderMaterial({
  uniforms:{grain:U.grain},depthWrite:false,transparent:true,
  vertexShader:`
   varying vec2 q;varying float age;varying vec2 seed;
   void main(){
    age=instanceMatrix[0][0];q=position.xy;
    seed=instanceMatrix[1].xy;
    vec4 c=viewMatrix*vec4(instanceMatrix[3].xyz,1.);
    c.xy+=q*(.24+age*.98);
    gl_Position=projectionMatrix*c;
   }`,
  fragmentShader:`
   uniform sampler2D grain;
   varying vec2 q;varying float age;varying vec2 seed;
   void main(){
    float n=texture2D(grain,seed+q*.067+vec2(age*.053,age*.026),1.4).r;
    float a=1.-smoothstep(.15,.98,length(q)+.37*(n-.5));
    gl_FragColor=vec4(vec3(.76,.815,.9)+n*.1,.33*a*(1.-age)*(.5+n));
   }`
 })
 smokeCards=new T.InstancedMesh(card,smokeMat,36)
 smokeCards.visible=false;smokeCards.frustumCulled=false;smokeCards.renderOrder=3
 scene.add(smokeCards)
}
function updateSmoke(c){
 if(time<smokeAt||(!c.yawSpeed&&abs(c.slide)<.11)||c.speed<4)return
 smokeAt=time+.032
 const f=at(c.s,c.x),yaw=f.yaw-headingSlip(c)
 for(let sign of [-1,1]){
  const x=sign*.922,z=1.5
  trails.push({x:f.p.x+x*cos(yaw)+z*sin(yaw),y:f.p.y+.118,z:f.p.z-x*sin(yaw)+z*cos(yaw),
   birth:time,drift:-sin(c.slide)*3.1+sign*.57,seed:Math.random()})
 }
 if(trails.length>36)trails.splice(0,trails.length-36)
}
function applyEffects(c){
 for(const car of cars){
  const j=car.jets
  j.visible=car.root.visible&&car.boostFx>.04
  if(!j.visible)continue
  j.rotation.copy(car.body.rotation)
  j.material.uniforms.clock.value=time
  j.material.uniforms.gain.value=car.boostFx
 }
 let n=0
 for(const s of trails){
  const age=(time-s.birth)/.54
  if(age>=1)continue
  let m=smokeCards.instanceMatrix.array,j=(n++)*16
  m[j]=age;m[j+4]=s.seed;m[j+5]=s.seed*19
  m[j+12]=s.x+age*s.drift*.38;m[j+13]=s.y+age*.55;m[j+14]=s.z
 }
 smokeCards.count=n;smokeCards.visible=n>0&&cam!==2
 smokeCards.instanceMatrix.needsUpdate=true
}

function makeCar(i){
 const lod=new T.Group(),root=new T.Group(),body=new T.Group(),wheels=[],lights=[]
 root.rotation.order='YXZ'
 root.add(body,lod);lod.visible=false
 for(const [type,name,g] of geos){
  if(type==4)lod.add(buildMesh(g,name,i))
  if(type==0)body.add(buildMesh(g,name,i))
  if(name=='shadow')root.add(buildMesh(g,name))
 }
 for(const s of [-1,1]){
  for(let j=0;j<2;j++){
   let wheel=new T.Group()
   for(const [type,name,g] of geos)if(type==1)wheel.add(buildMesh(g,name))
   wheel.position.set(s*(j?.922:.868),.382,j?1.42:-1.397);wheel.scale.x=s
   wheel.rotation.order='YXZ';root.add(wheel);wheels.push(wheel)
  }
  let light=buildMesh(geos.find(a=>a[1]=='glow')[2],'glow',i)
  light.position.set(s*.704,.778,2.32)
  light.scale.set(.88,.371,1)
  lights.push(light);body.add(light)
 }
 scene.add(root);cars.push({root,lod,body,wheels,lights})
}
const tracks=[
 {title:'Alpine Pass',path,sky:'evening',group:3,theme:0,tag:'Alpine Pass · Sunset'},
 {title:'Red Canyon',path:canyon,sky:'canyon',group:5,theme:1,tag:'Red Canyon · Daylight'},
 {title:'Neon City',path:city,sky:'city',group:6,theme:2,tag:'Neon City · Night'}
]
let active=0,step,map,len,grid,curvature,limits,paceNotes,ghostKey,storage
function mapBounds(points,w,h,pad){
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
 for(const [x,,z] of points){
  left=min(x,left);right=max(x,right);top=min(top,z);bottom=max(bottom,z)
 }
 const scale=min((w-2*pad)/(right-left),(h-2*pad)/(bottom-top))
 return ([x,,z])=>[(x-(left+right)*.5)*scale+w*.5,(z-(top+bottom)*.5)*scale+h*.5]
}
let project
function selectCourse(index){
 if(mode!=='menu')return
 active=(index+tracks.length)%tracks.length
 const course=tracks[active]
 step=course.path[0];map=course.path[1];grid=map.length;len=step*grid
 project=mapBounds(map,520,460,34)
 curvature=map.map((_,j)=>{
  let a=map[(j+grid-2)%grid],b=map[(j+2)%grid]
  return (a[3]*b[4]-a[4]*b[3])/(4*step)
 })
 limits=brakingPlan(16.8,77,10.5)
 paceNotes=profiles.map(spec=>({...spec,speeds:brakingPlan(spec.grip,spec.top,spec.brake)}))
 U.env.value=tex[course.sky];U.locationId.value=course.theme
 U.sun.value.copy([V(.859,.107,-.499),V(.822,.321,-.47),V(.814,.226,-.538)][active]).normalize()
 // Keep the original storage keys for existing Alpine Pass records.
 ghostKey=active?'velo-ghost-'+course.sky:'velo-ghost-1'
 storage=active?'velo-fastest-'+course.sky:'ap-7-fastest'
 ghostData=null;trialRecord=record=Infinity
 if(ghostCar)ghostCar.visible=false
 try{
  localStorage.setItem('velo-circuit',course.sky)
  record=Number(localStorage.getItem(storage))||Infinity
  const best=JSON.parse(localStorage.getItem(ghostKey))
  if(best?.frames?.length>20){ghostData=best.frames;trialRecord=best.time}
 }catch{}
 document.title='Veloce • '+course.title
 $('courseName').innerHTML=course.title.toUpperCase().replace(' ','<br>')
 $('distanceText').textContent=(len/1000).toFixed(2)+' km'
 $('hudCourse').textContent=course.title.toUpperCase()
 document.querySelectorAll('#courses button').forEach((b,j)=>b.setAttribute('aria-pressed',j===active))
 if(W&&H)hero()
}
function mountCourses(){
 tracks.forEach((course,i)=>{
  const b=document.createElement('button')
  b.type='button';b.title=course.tag;b.setAttribute('aria-label',course.title)
  const points=course.path[1],xy=mapBounds(points,76,54,4)
  const outline=points.filter((_,k)=>k%4===0).map(pt=>xy(pt).map(v=>v.toFixed(1)).join(',')).join(' ')
  b.innerHTML='<svg viewBox="0 0 76 54" aria-hidden="true"><polygon points="'+outline+'"/></svg><span>'+course.title+'</span>'
  b.onclick=()=>selectCourse(i)
  $('courses').append(b)
 })
 let saved=0
 try{saved=max(0,tracks.findIndex(t=>t.sky===localStorage.getItem('velo-circuit')))}catch{}
 selectCourse(saved)
}

function at(d,x=0){
 let f=((d/step)%map.length+map.length)%map.length,j=Math.floor(f),p=map[j],n=map[(j+1)%map.length],t=f-j
 let c=mix(p[3],n[3],t),s=mix(p[4],n[4],t)
 // Keep the interpolated normal unit length so projecting back preserves the offset.
 x/=hypot(c,s)
 return {p:V(mix(p[0],n[0],t)+x*c,mix(p[1],n[1],t),mix(p[2],n[2],t)+x*s),yaw:atan2(-s,c),pitch:Math.asin((n[1]-p[1])/step)}
}
let mobile=false
function resize(){
 W=innerWidth;H=innerHeight;mobile=W/H<1
 renderer.setPixelRatio(min(devicePixelRatio,1.6,Math.sqrt((mode=='menu'?3500000:softGPU?304000:2100000)/(W*H))))
 renderer.setSize(W,H,false)
 camera.clearViewOffset();camera.aspect=W/H;camera.updateProjectionMatrix()
 if(mode=='menu')hero();else if(mode=='pause'||mode=='finish')draw()
}
function render(){
 for(let part of sections){
  let s=part.geometry.boundingSphere
  part.visible=part.userData.track===tracks[active].group&&s.center.distanceTo(camera.position)-s.radius<248
 }
 renderer.render(scene,camera)
}
function hero(){
 if(smokeCards){smokeCards.visible=false;for(const car of cars)car.jets.visible=false}
 let p=cars[0];if(!p)return; p.body.visible=true;p.lod.visible=false;p.wheels.forEach(w=>w.visible=true)
 cars.forEach((v,i)=>v.root.visible=!i)
 p.root.position.copy(at(9).p);p.root.position.y+=.014;p.root.rotation.set(at(9).pitch,-.191,0);p.body.rotation.set(0,0,0)
 p.wheels.forEach((w,i)=>w.rotation.y=i%2?0:-.16)
 camera.fov=Math.atan(Math.max(.194,(mobile?.322:.462)*H/W)) *360/pi
 camera.position.copy(p.root.position).add(V(-6.38,1.53,5.716))
 camera.lookAt(p.root.position.clone().add(V(0,.731,0)))
 camera.setViewOffset(W,H,(mobile?0:-.128)*W,(mobile?-.076:-.081)*H,W,H)
 camera.updateProjectionMatrix()
 render()
}
async function load(){
 let loader=new T.TextureLoader()
 await Promise.all(['evening.jpg','canyon.jpg','city.jpg','grain.jpg','fir.png','sponsor.png','badge.png','plate.png','number.png'].map(async url=>{
  let t=await loader.loadAsync(files[url]||url)
  tex[url.split('.')[0]]=t
  if(url=='grain.jpg'){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4}
  if(['evening.jpg','canyon.jpg','city.jpg'].includes(url))t.wrapS=T.RepeatWrapping
 }))
 U.env.value=tex.evening;U.grain.value=tex.grain
 let resp=await fetch(files.model||'model.bin.gz')
 let bytes=await new Response(resp.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 let start=0
 for(const [type,name,count] of layout){
  let g=new T.BufferGeometry(),b=new T.InterleavedBuffer(new Float32Array(bytes,start,count*8),8)
  for(const [key,n,off] of [['position',3,0],['normal',3,3],['uv',2,6]])g.setAttribute(key,new T.InterleavedBufferAttribute(b,n,off))
  start+=count*32
  if(type<3||type==4)geos.push([type,name,g])
  else{
   // Cut the long ribbon meshes into groups that can be individually culled.
   let cells=new Map()
   for(let j=0;j<count;j+=3){
    let x=b.array[j*8],z=b.array[j*8+2]
    let key=Math.floor(x/96)+':'+Math.floor(z/96)
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push(j,j+1,j+2)
   }
   for(let ids of cells.values()){
    const chunk=new T.BufferGeometry()
    chunk.attributes=g.attributes;chunk.setIndex(ids)
    const bounds=new T.Box3()
    for(let id of ids)bounds.expandByPoint(V().fromArray(b.array,8*id))
    chunk.boundingSphere=bounds.getBoundingSphere(new T.Sphere());chunk.boundingSphere.radius+=2
    let m=buildMesh(chunk,name);m.userData.track=type;scene.add(m);sections.push(m)
   }
  }
  if(name=='glow')scene.add(buildMesh(g,'sky'))
 }
 for(let i=0;i<6;i++)makeCar(i)
 createEffects()
 mountCourses();resize();window.addEventListener('resize',resize)
 document.body.classList.add('ready')
 init()
}
load().catch(e=>{console.error(e);$('loading').textContent=e.message})

const shades=['#ff5b12','#e12e47','#248cff','#f2f5fc','#494d57','#bbef21']
function init(){

 shades.forEach((s,i)=>{
  let b=document.createElement('button')
  b.style.background=s;b.title=['Tangerine','Scarlet','Azure','Pearl','Graphite','Citron'][i];b.setAttribute('aria-label',b.title)
  b.setAttribute('aria-pressed',paint==i);$('paints').append(b)
  b.onclick=()=>{paint=i;document.querySelectorAll('#paints button').forEach((a,j)=>a.setAttribute('aria-pressed',i===j));materials.paint0.uniforms.paint.value.set(...paints[i]);hero()}
 })
 setupEvents()
}

const keys=new Set(), settings={laps:3,level:1,trial:0}, me=()=>cars[0]
const bin=(s)=>((Math.round(s/step)%grid)+grid)%grid
function brakingPlan(grip,top,brake){
 const speeds=curvature.map(k=>min(top,Math.sqrt(grip/max(.0001,abs(k)))))
 for(let j=grid*2-1;j>=0;j--){
  let i=j%grid
  speeds[i]=min(speeds[i],Math.sqrt(speeds[(i+1)%grid]**2+2*brake*step))
 }
 return speeds
}
let sound=true,audio,master,voice=[],wind,tire,jetNoise,count=0,time=0,lapStart=0,laps=[],last=0,pausedFrom,dlg='',record=Infinity,flash=0,flashText='',finishOrder=[],soundCount=0,acc=0,run=0
let trace=[],ghostData=null,ghostCar=null,trialRecord=Infinity,split=0
let padBoost=false,padSteer=0,padThrottle=0,padBrake=0,padHand=false,lastCamera=false
function saveTrace(t){
 if(t<trialRecord){
  trialRecord=t;ghostData=trace
  try{localStorage.setItem(ghostKey,JSON.stringify({time:t,frames:trace}))}catch{}
 }
 trace=[]
}
function drawGhost(){
 if(!ghostCar){
  ghostCar=new T.Group()
  let glass=new T.MeshBasicMaterial({color:0x76faff,transparent:true,opacity:.23,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
  for(const [type,name,g] of geos)if(type==4)ghostCar.add(new T.Mesh(g,glass))
  scene.add(ghostCar)
 }
 ghostCar.visible=false
 if(!ghostData||!settings.trial||!['race','count','pause'].includes(mode))return
 const t=(time-lapStart)*20,i=Math.floor(t),a=ghostData[i],b=ghostData[i+1]
 if(!a||!b)return
 const d=mix(a[0],b[0],t-i),x=mix(a[1],b[1],t-i),gap=d-me().s%len
 if(gap< -3||gap>147||hypot(gap,me().x-x)<2.9)return
 const f=at(d,x)
 const delta=b[2]-a[2]
 ghostCar.visible=true;ghostCar.position.copy(f.p)
 ghostCar.rotation.set(f.pitch,f.yaw,0,'YXZ')
 ghostCar.rotateY(-a[2]-atan2(sin(delta),cos(delta))*(t-i))
}
function readPad(){
 padSteer=padThrottle=padBrake=0;padHand=false;padBoost=false
 let g
 try{g=navigator.getGamepads?.()[0]}catch{}
 if(!g||g.mapping!=='standard')return
 let x=g.axes[0]
 padSteer=Math.sign(x)*max(0,(abs(x)-.105)/.895)
 padThrottle=g.buttons[7].value;padBrake=g.buttons[6].value;padHand=g.buttons[0].pressed;padBoost=g.buttons[5].pressed
 if(g.buttons[3].pressed&&!lastCamera)cam=(cam+1)%3
 lastCamera=g.buttons[3].pressed
}
const format=t=>isFinite(t)?Math.floor(t/60)+':'+(t%60).toFixed(3).padStart(6,'0'):'–:––.–––'
function engine(){
 if(!sound||!window.AudioContext)return
 if(audio){audio.resume();return}
 audio=new AudioContext();master=audio.createGain();master.gain.value=0;master.connect(audio.destination)
 const f=audio.createBiquadFilter();f.type='lowpass';f.frequency.value=720;f.connect(master)
 for(let i=0;i<5;i++){
  const o=audio.createOscillator(),g=audio.createGain()
  o.type=['sawtooth','triangle','sawtooth','sine','triangle'][i];g.gain.value=[.18,.27,.12,.19,.085][i]
  o.connect(g);g.connect(f);o.start();voice.push(o)
 }
 let b=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate)
 let a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
 function noise(hz,q){
  let n=audio.createBufferSource(),g=audio.createGain(),f=audio.createBiquadFilter()
  n.buffer=b;n.loop=true;f.type='bandpass';f.frequency.value=hz;f.Q.value=q;n.connect(f);f.connect(g);g.connect(master);g.gain.value=0;n.start();return g
 }
 wind=noise(640,.6);tire=noise(1920,7);jetNoise=noise(1310,.91)
}
function ping(high){
 if(!audio||!sound)return
 let n=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
 o.frequency.value=high?1000:590;o.connect(g);g.connect(audio.destination)
 g.gain.setValueAtTime(.109,n);g.gain.exponentialRampToValueAtTime(.001,n+(high?.52:.23));o.start();o.stop(n+.6)
}
function mute(){if(audio)master.gain.setTargetAtTime(0,audio.currentTime,.042)}
function sfx(rpm){
 if(!audio||!sound)return
 let c=me(),n=audio.currentTime
 master.gain.setTargetAtTime(.17+((c.gas||c.boosting)?.142:.02),n,.08)
 voice.forEach((v,i)=>v.frequency.setTargetAtTime(rpm/60*[.5,1,2.018,4,6.03][i],n,.054))
 wind.gain.setTargetAtTime(.44*c.speed/75,n,.17)
 tire.gain.setTargetAtTime(c.skid*1.04,n,.062)
 jetNoise.gain.setTargetAtTime(c.boostFx*.75,n,.054)
}
function dialog(type,title,contents,canClose=true){
 dlg=type;$('overlay').hidden=false;$('title').textContent=title;$('options').innerHTML=contents;$('closeBtn').hidden=!canClose
}
const btn=(id,label,p=false)=>'<button class="wide '+(p?'primary':'')+'" id="'+id+'">'+label+'</button>'
const row=(l,r)=>'<div class="row">'+l+'<b>'+r+'</b></div>'
function closeDialog(){
 if(dlg=='pause'){resume();return}
 $('overlay').hidden=true;dlg=''
}
function configure(){
 dialog('setup','Race setup',['Laps','AI difficulty','Mode'].map((l,i)=>'<div class="row">'+l+'<div><button aria-label="Previous '+l+'" data-step="-1">‹</button><span></span><button aria-label="Next '+l+'" data-step="1">›</button></div></div>').join('')+btn('apply','DONE',true))
 let choices=[[1,2,3,4,5],['Club','Sport','Pro'],['Race','Time trial']]
 document.querySelectorAll('#options .row').forEach((el,i)=>{
  let k=['laps','level','trial'][i]
  function adjust(n){
   let a=choices[i],offset=i==0?1:0
   settings[k]=(settings[k]+n-offset+a.length)%a.length+offset
   el.querySelector('span').textContent=a[settings[k]-offset]
   $('field').textContent=settings.trial?'Solo':'6 cars'
   $('event').textContent=settings.trial?'TIME TRIAL':'QUICK RACE'
   $('start').firstChild.textContent=settings.trial?'START TRIAL':'START RACE'
   document.querySelectorAll('#options .row')[1].hidden=!!settings.trial
   $('laps').textContent=settings.laps+(settings.laps==1?' lap':' laps')
  }
  el.querySelectorAll('button').forEach(b=>b.onclick=()=>adjust(+b.dataset.step));adjust(0)
 })
 $('apply').onclick=closeDialog
}
function controls(){
 dialog('help','Controls',row('Accelerate','W  /  ↑')+row('Brake','S  /  ↓')+row('Steer','A D  /  ← →')+row('Nitro','Shift / N / RB')+row('Drift while steering','Brake or reapply gas')+row('Handbrake','Space')+row('Camera','C')+row('Recover to track','R')+row('Pause','Esc  /  P')+row('Gamepad','Left stick · RT / LT')+btn('got','GOT IT',true)+(location.protocol.startsWith('http')?'<a class="source" href="Veloce.zip" download>Download game &amp; Blender project ↓</a>':''))
 $('got').onclick=closeDialog
}
function setupEvents(){
 $('start').onclick=start;$('setup').onclick=configure;$('help').onclick=controls
 $('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{})}
 $('audio').onclick=()=>{sound=!sound;$('audio').querySelector('use').setAttribute('href',sound?'#on':'#off');if(!sound)mute();else{engine();ping(false)}}
 $('pauseBtn').onclick=pause;$('closeBtn').onclick=closeDialog
 $('overlay').onclick=e=>{if(e.target===$('overlay')&&!$('closeBtn').hidden)closeDialog()}
 addEventListener('keydown',e=>{
  let k=e.code
  if(k.startsWith('Arrow')||k=='Space')e.preventDefault()
  if(e.repeat)return
  if(k=='Escape'||k=='KeyP'){if(dlg&&dlg!='result')closeDialog();else pause();return}
  if(dlg)return
  if(mode=='menu'){
   if(k=='ArrowLeft'||k=='ArrowRight'){
    selectCourse(active+(k=='ArrowLeft'?-1:1))
    if(document.activeElement.closest('#courses'))document.activeElement.blur()
   }
   if(k=='Enter'&&document.activeElement.tagName!='BUTTON')start();return}
  if(k=='KeyC')cam=(cam+1)%3
  if(k=='KeyR'&&mode=='race'){resetHandling(me());Object.assign(me(),{x:0,dx:0,speed:min(17,me().speed),steer:0,bearing:-at(me().s).yaw})}
  keys.add(k);controlEdge()
 })
 addEventListener('keyup',e=>{keys.delete(e.code);controlEdge()})
 addEventListener('blur',()=>{keys.clear();pause()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
}
function mainMenu(){
 mute();if(ghostCar)ghostCar.visible=false;mode='menu';run++;dlg='';$('overlay').hidden=true;$('hud').hidden=true;$('menu').hidden=false
 U.signal.value=0;setBrakes(0,false);resize()
}
function pause(){
 if(!['race','count'].includes(mode))return
 pausedFrom=mode;mode='pause';run++;mute();keys.clear()
 dialog('pause','Paused',btn('resume','RESUME',true)+btn('switch','Change camera')+btn('restart','Restart race')+btn('exit','Main menu'))
 $('resume').onclick=resume;$('restart').onclick=start;$('exit').onclick=mainMenu
 $('switch').onclick=()=>{cam=(cam+1)%3;draw();resume()}
}
function resume(){
 mode=pausedFrom;$('overlay').hidden=true;dlg='';engine();animate()
}
function setBrakes(i,v){
 for(let name of ['tail','glow','brake'])materials[name+i].uniforms.brakes.value=v?1:0
}
function start(){
 trails.length=smokeAt=0
 trace=[];split=0;engine();keys.clear();mode='count';time=lapStart=flash=acc=0;count=3.35;cam=0;laps=[];soundCount=0;finishOrder=[]
 cars.forEach((c,i)=>{
  Object.assign(c,{speed:0,dx:0,x:2.7*(i%2?-1:1),s:-4-8*(5-i),steer:0,spin:0,brake:false,gas:false,skid:0,hit:0,finished:false})
  resetHandling(c);c.nitro=1;c.empty=false
  if(i)initRival(c,i)
  c.root.visible=true;setBrakes(i,false)
 })
 if(settings.trial)Object.assign(me(),{s:0,x:0})
 me().bearing=-at(me().s).yaw
 document.querySelector('.pos label').textContent=settings.trial?'TIME TRIAL':'POSITION'
 $('total').textContent=settings.trial?'':' / 6'
 $('hud').hidden=false;$('menu').hidden=true;$('overlay').hidden=true;dlg='';document.activeElement.blur()
 resize();hud();draw();animate()
}
function finish(){
 mode='finish';mute();run++
 let place=finishOrder.indexOf(0)+1
 dialog('result',settings.trial?'Trial complete':place==1?'Victory':'Race complete',(settings.trial?'':row('Position',place+' / 6'))+row('Total time',format(time))+row('Best lap',format(min(...laps)))+row('Personal best',format(settings.trial?trialRecord:record))+btn('again',settings.trial?'TRY AGAIN':'RACE AGAIN',true)+btn('exit','Main menu'),false)
 $('again').onclick=start;$('exit').onclick=mainMenu
}
// The angle is measured from the direction of travel, positive into a right turn.
function resetHandling(c){
 Object.assign(c,{slide:0,slideDir:0,yawSpeed:0,loadTime:0,spinDelay:0,contactDelay:0,coast:0,liftAt:-10,tipIn:-10,
  pedalDown:false,boosting:false,boostFx:0,recharge:0})
}
function direction(){
 return Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'))||padSteer
}
// Sample digital pedal edges at the event as well as the physics tick, so
// a quick lift and re-application works even between rendered frames.
function pedal(c,pressed){
 if(pressed===c.pedalDown)return
 if(!pressed){c.liftAt=time;c.tipIn=-10}
 else if(time-c.liftAt<=1.2)c.tipIn=time
 c.pedalDown=pressed
}
function controlEdge(){
 if(mode==='race')pedal(me(),keys.has('KeyW')||keys.has('ArrowUp')||padThrottle>.18)
}
function updateNitro(c,dt,request,slip,off){
 if(c.boosting){
  c.nitro=max(0,c.nitro-dt/4);c.recharge=.65
  if(c.nitro<.00001){c.nitro=0;c.empty=true}
 }else{
  c.recharge=max(0,c.recharge-dt)
  c.nitro=min(1,c.nitro+dt*((c.recharge?0:.032)+(off||c.hit?0:.185*slip)))
  if(!request||c.nitro>=.25)c.empty=false
 }
 c.boostFx=mix(c.boostFx,Number(c.boosting),1-exp(-dt*9))
}
// The body can rotate independently of its velocity. Tyre friction and
// countersteering dissipate angular momentum, with no target road heading.
function breakTraction(c,omega){
 if(c.yawSpeed||c.spinDelay>0)return
 c.yawSpeed=omega;c.slideDir=0;c.loadTime=0;c.tipIn=-10;c.coast=0
 c.boosting=false
}
function rotateLoose(c,input,brake,dt,off){
 const sign=Math.sign(c.yawSpeed),counter=max(0,-sign*input)
 const drag=3.1+counter*10+brake*1.6
 const next=sign*max(0,abs(c.yawSpeed)-drag*dt)
 const rotation=(c.yawSpeed+next)*.5*dt
 c.yawSpeed=next
 // Partial grip deflects the velocity while the chassis continues rotating.
 const lateral=sin(2*c.slide)*(off?3:6)+input*3
 const deflection=dt*lateral*min(1,c.speed/8)/max(12,c.speed)
 c.bearing+=deflection
 c.slide+=rotation-deflection
 c.steer=input;c.brake=brake;c.skid=1
 c.speed=max(0,c.speed-dt*(4+abs(sin(c.slide))*8+brake*9+(off?4:0)))
 if(!next){
  c.slide=atan2(sin(c.slide),cos(c.slide))
  c.spinDelay=1.5
 }
}
// A corner impact has more leverage than a centred shunt. Ignore taps
// and suppress repeated impulses while two cars are rubbing together.
function impactYaw(c,other,dx,ds,endOn){
 if(c.yawSpeed||c.contactDelay>0||c.speed<9)return
 const side=Math.sign(dx),end=Math.sign(ds)
 const closing=endOn?(c.speed*cos(c.bearing+at(c.s).yaw)-other.speed)*end:(c.dx-other.dx)*side
 const lever=endOn?min(1,abs(dx)/1.35):min(1,abs(ds)/2.5)
 const strength=lever*max(0,closing/(endOn?21:10))
 if(strength<.2)return
 const dir=(endOn?1:-1)*side*end
 c.contactDelay=.55
 c.bearing-=side*min(.115,strength*(endOn?.045:.09))
 if(strength>=.85&&c.spinDelay<=0){
  breakTraction(c,dir*min(6.6,5.7+.65*strength))
 }else{
  c.slide=clamp(c.slide+dir*.36*strength,-1.1,1.1)
 }
}
function drive(c,dt,off){
 const v=c.speed,input=direction(),hand=keys.has('Space')||padHand
 c.gas=(keys.has('ArrowUp')||keys.has('KeyW'))?1:padThrottle
 const brakeInput=(keys.has('ArrowDown')||keys.has('KeyS')||hand)?1:padBrake
 const request=keys.has('ShiftLeft')||keys.has('ShiftRight')||keys.has('KeyN')||padBoost
 const nitroReady=!!(request&&c.nitro>0&&!c.hit&&!c.empty)
 pedal(c,c.gas>.18)
 const turning=abs(input)>.21,dir=Math.sign(input),braking=brakeInput>.1
 c.contactDelay=max(0,c.contactDelay-dt)
 c.spinDelay=max(0,c.spinDelay-dt)
 if(c.yawSpeed){
  rotateLoose(c,input,brakeInput,dt,off)
  updateNitro(c,dt,request,0,off)
  return
 }
 const catching=input*c.slide<-.05
 // At walking speed the handbrake can hold the rear wheels in a tight
 // powered circle. Releasing any of the three inputs exits this manoeuvre.
 const donut=hand&&c.gas>.85&&abs(input)>.9&&v<9.5&&!nitroReady&&!c.hit&&!catching
 const canSlide=(v>=5||donut)&&!c.hit&&!catching
 if(canSlide&&turning&&(braking||time-c.tipIn<.22)){
  c.slideDir=dir;c.coast=.33;c.tipIn=-10
 }
 if(c.slideDir){
  if(turning&&dir===c.slideDir&&(c.gas>.15||braking||nitroReady))c.coast=.33
  else c.coast-=dt
  if((v<3.6&&!donut)||c.hit||c.coast<=0||input*c.slideDir<-.21)c.slideDir=0
 }
 // While steering into a slide the brake controls yaw. Restore normal
 // braking as soon as the driver straightens the wheel.
 const steeringSlide=turning&&dir===c.slideDir
 c.brake=braking&&!steeringSlide?brakeInput:0
 c.boosting=nitroReady&&!c.brake
 const drifting=c.slideDir!==0||abs(c.slide)>.04
 // The wheel returns to neutral on release, without rotating the car.
 if(!input||c.steer*input<0)c.steer=0
 c.steer=mix(c.steer,input,1-exp(-dt*(catching?28:18)))
 // More lock and power push the tail out. A short tap stays shallow.
 const angle=donut?1.16*min(1,v/6):(.38+.53*abs(input)+(hand?.16:0)+(c.boosting?.06:0))*clamp(v/15,.43,1)
 const target=c.slideDir*angle
 const change=(target-c.slide)*(1-exp(-dt*(catching?13:c.slideDir?7.2:5.8)))
 c.slide+=c.spinDelay>1?clamp(change,-4*dt,4*dt):change
 if(abs(c.slide)<.002)c.slide=0
 const slip=min(1,abs(c.slide)/.64)
 // Limit steering by wheel lock at low speed and tyre grip at high speed.
 const grip=(off?12:26.5)*(1+.29*slip)
 const rate=donut?min(2.15,v*.28):min(1.38,grip/max(1,v),v*.17)
 const atRail=abs(c.x)>9&&c.gas&&v<8
 const yawRate=c.steer*max(rate,atRail?.72:0)
 c.bearing+=yawRate*dt
 // Full lock under sustained power can break rear traction. A quick
 // correction, a straight boost or a normal brake drift cannot build it.
 const loaded=abs(c.steer)>.88&&c.gas>.92&&!catching&&!off&&!c.hit&&!c.spinDelay
 const stress=clamp((v-40)/16,0,1)*(steeringSlide?1.32:1)*(c.boosting?1.12:1)
 if(c.loadTime*input<0)c.loadTime=0
 if(loaded&&stress>0)c.loadTime+=dir*dt*stress
 else c.loadTime=Math.sign(c.loadTime)*max(0,abs(c.loadTime)-dt*3)
 if(abs(c.loadTime)>.77){
  breakTraction(c,dir*(steeringSlide?5.95:6.4))
  rotateLoose(c,input,brakeInput,dt,off)
  updateNitro(c,dt,request,0,off)
  return
 }
 c.skid=clamp(max(slip,(abs(yawRate)*v-(drifting?7:22))*.07+Number(hand)+.56*Number(off)),0,1)*min(1,v/12)
 updateNitro(c,dt,request,slip,off)
 const power=c.boosting?21.2-.058*v:c.gas?c.gas*(10.8-.065*v):-1.12
 const resistance=.00087*v*v+abs(c.steer)*v*.022
 let a=(c.brake?-c.brake*(hand?10.3:15.5):power)-resistance
 if(!off&&!c.hit&&!c.brake&&steeringSlide){
  // Conserve momentum during the slide. Throttle and nitro add drive
  // even when a brake or handbrake initiated the drift.
  const floor=c.boosting?8.5:c.gas*max(0,5.4-.064*v)
  a=max(a,floor)
 }
 if(donut)a=min(a,(7.6-v)*4)
 if(off)a-=4.7+.13*v
 if(!c.boosting&&v>84)a=min(a,steeringSlide?0:-4)
 c.speed=clamp(v+dt*a,0,96)
}
function headingSlip(c){
 if(c!==me())return atan2(c.dx,9+c.speed)*.72
 const angle=c.bearing+at(c.s).yaw
 return atan2(sin(angle),cos(angle))+c.slide
}

// Leave enough clearance for the nose and tail when broadside.
function railLimit(yaw){
 return min(10.27,11.58-2.24*abs(sin(yaw))-1.05*abs(cos(yaw)))
}

// Move in world space first. The road is a coordinate system for lap
// progress, boundaries and collisions, never a steering target.
function movePlayer(c,dt){
 const distance=c.speed*dt
 const start=at(c.s,c.x)
 const room=railLimit(c.bearing+start.yaw+c.slide)
 if(!distance||(abs(c.x)>=room&&c.speed<.25&&c.x*sin(c.bearing+start.yaw)>0)){
  c.x=clamp(c.x,-room,room)
  c.dx=0;c.speed=0;return
 }
 const x=start.p.x+sin(c.bearing)*distance,z=start.p.z-cos(c.bearing)*distance
 // Project the new position onto the nearby track normal. The second
 // correction accounts for the change in tangent within the step.
 let s=c.s
 for(let j=0;j<2;j++){
  const f=at(s)
  const along=-(x-f.p.x)*sin(f.yaw)-(z-f.p.z)*cos(f.yaw)
  s+=along/(1-curvature[bin(s)]*c.x)
 }
 const f=at(s)
 const offset=(x-f.p.x)*cos(f.yaw)-(z-f.p.z)*sin(f.yaw)
 c.dx=(offset-c.x)/dt
 c.x=offset;c.s=s;c.spin-=distance/.382
 const limit=railLimit(c.bearing+f.yaw+c.slide)
 if(abs(c.x)>limit){
  // Sustained contact scrubs off speed. Don't rotate onto the rail.
  c.x=Math.sign(c.x)*limit;c.dx=0
  if(!c.hit)c.speed*=.68
  c.speed=max(0,c.speed-26*dt);c.hit=.45
 }
}

// Work backwards from corner speeds to choose braking points before each bend.
const profiles=[
 {grip:11.6,brake:10.4,top:70,drive:.88},
 {grip:16,brake:12.9,top:80,drive:.978},
 {grip:20.4,brake:15.2,top:87,drive:1.04}
]
function initRival(c,i){
 c.skill=[0,.955,.984,.973,1,.993][i]
 c.line=c.x;c.planAt=0;c.burst=0;c.nextBurst=[0,1.56,3.54,2.38,4.35,1.14][i]+(1-settings.level)*.31
 c.preference=i%2?-1:1
}
function planLine(c,i,level){
 // Assess free space now and where the cars will be in the next second.
 const look=clamp(c.speed*.56,10,38)
 const corner=curvature[bin(c.s+look)],approach=curvature[bin(c.s+look*2.85)]
 const apex=clamp(corner*220-approach*79,-3.85,3.85)
 const aim=apex+.44*c.preference+.31*sin(.011*c.s+i)
 const horizon=.72+.13*level
 let best=Infinity,chosen=c.line
 for(let lane=-5.4;lane<5.45;lane+=.6){
  let cost=abs(lane-aim)+.47*abs(lane-c.x)+.31*abs(lane-c.line)
  for(const other of cars){
   if(other===c)continue
   const gap=other.s-c.s
   if(gap< -13||gap>48)continue
   const projected=gap+(other.speed-c.speed)*horizon
   if(projected>20||projected< -6&&gap< -4)continue
   const ox=other.x+clamp(other.dx*.32,-1.7,1.7)
   const space=min(abs(lane-ox),abs(lane-other.x))
   const danger=clamp((20-projected)/13,0,1)
   cost+=max(0,3.2-space)*danger*5.5
   if(abs(gap)<8&&(c.x-other.x)*(lane-other.x)<0)cost+=25
  }
  if(cost<best){best=cost;chosen=lane}
 }
 c.line=chosen;c.planAt=time+.19-level*.03
}
function driveRival(c,i,k,dt){
 const level=settings.level,notes=paceNotes[level],v=c.speed
 if(time>=c.planAt)planLine(c,i,level)
 let lane=c.line
 const pace=notes.speeds[bin(c.s+2)]*c.skill
 let target=pace,blocked=false,duel=false
 for(const other of cars){
  if(other===c)continue
  const gap=other.s-c.s,side=c.x-other.x
  if(gap< -20||gap>40)continue
  if(abs(gap)<17)duel=true
  if(abs(gap)<8.7&&abs(side)<3.9){
   // Stay on the same side until the rear axle has cleared the other car.
   if(side>0)lane=max(lane,other.x+2.7)
   else lane=min(lane,other.x-2.7)
  }
  if(gap<=0||abs(side)>2.47)continue
  const closing=max(0,v-other.speed),free=max(0,gap-5.3)
  if(gap<12+.8*closing)blocked=true
  if(free<3+closing*.52+closing*closing/27)
   target=min(target,max(0,other.speed+(free-2)*1.6))
 }
 const desired=clamp((clamp(lane,-5.87,5.87)-c.x)*2.12,-6.5,6.5)
 c.dx=mix(c.dx,desired,1-exp(-5.3*dt))*min(1,v/4)
 c.steer=clamp(c.dx*.135+k*20,-1,1)
 const ahead=notes.speeds[bin(c.s+max(16,v*.68))]*c.skill
 const open=!blocked&&!c.hit&&abs(k)<.0088&&target>v+1.6&&ahead>v+2.4
 if(c.burst<=0&&open&&v>12&&time>=c.nextBurst&&c.nitro>.16&&ahead>v+(duel?5:8)){
  c.burst=(duel?.86:.72)+.19*((i+level)%3)
  c.nextBurst=time+c.burst+2.6+(i%3)*.43
 }
 c.boosting=c.burst>0&&open&&c.nitro>0&&!c.empty
 c.burst=c.boosting?max(0,c.burst-dt):0
 updateNitro(c,dt,c.boosting,0,false)
 const power=c.boosting?21.2-.058*v:notes.drive*c.skill*(10.8-.065*v)
 const accel=max(.35,power-.00087*v*v)
 c.brake=v>target+.52
 c.speed+=clamp(target-v,-(notes.brake+1.9)*dt,accel*dt)
}

function tick(dt){
 if(mode=='count'){
  count-=dt
  let k=Math.ceil(count)
  if(k<=3&&k>0&&k!=soundCount){ping(k==0);soundCount=k}
  if(count<=0){mode='race';flashText='GO';flash=.85;ping(true)}
  return
 }
 if(mode!='race')return
 if(settings.trial&&(time-lapStart)*20>=trace.length){
  const c=me()
  trace.push([Math.round((c.s-laps.length*len)*100)/100,Math.round(c.x*100)/100,Math.round(headingSlip(c)*1000)/1000])
 }
 time+=dt;flash-=dt
 for(let i=0;i<cars.length;i++){
  if(settings.trial&&i)break
  let c=cars[i],human=!i,idx=bin(c.s),k=curvature[idx],off=abs(c.x)>7.63
  c.hit=max(0,c.hit-dt)
  if(human){
   drive(c,dt,off)
   movePlayer(c,dt)
   updateSmoke(c)
  }else{
   driveRival(c,i,k,dt)
   c.x+=dt*c.dx
   if(abs(c.x)>10.27){
    c.x=Math.sign(c.x)*10.27;c.dx*=-.26
    if(!c.hit)c.speed*=.68
    c.hit=.45
   }
   const ds=dt*Math.sqrt(max(0,c.speed**2-c.dx**2))/(1-k*c.x)
   c.s+=ds;c.spin-=ds/.382
  }
  if(!i&&c.s>=(laps.length+1)*len){
   let lap=time-lapStart;laps.push(lap);lapStart=time
   flash=2;flashText=format(lap)
   if(settings.trial)saveTrace(lap)
   else if(lap<record){record=lap;try{localStorage.setItem(storage,record)}catch{}}
  }
  if(!c.finished&&c.s>=settings.laps*len){
   finishOrder.push(i);c.finished=true
  }
 }
 if(!settings.trial)for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){
  const a=cars[i],b=cars[j],dx=b.x-a.x,ds=b.s-a.s
  if(abs(dx)>2.13||abs(ds)>4.47)continue
  const endOn=abs(ds)>3.54&&abs(dx)<1.86
  if(!i)impactYaw(a,b,dx,ds,endOn)
  if(endOn){
   let back=ds>0?a:b,front=ds>0?b:a
   let impulse=max(0,back.speed-front.speed)
   back.s=front.s-4.47;back.speed-=impulse*.72;front.speed+=impulse*.36
  }else{
   let dir=dx>=0?1:-1,shove=(2.13-abs(dx))*.5
   a.x-=dir*shove;b.x+=dir*shove
   a.dx=dir*min(-.36,a.dx*dir);b.dx=dir*max(.36,b.dx*dir)
  }
 }
 if(me().finished)finish()
}
function draw(){
 const p=me()
 for(let i=0;i<cars.length;i++){
  const c=cars[i],{root,body,wheels}=c,f=at(c.s,c.x)
  let slip=headingSlip(c)
  root.visible=i?!settings.trial&&c.s-p.s> -10&&c.s-p.s<216:cam!==2
  if(!root.visible)continue
  let far=i>0&&c.s-p.s>(softGPU?5:34)
  c.lod.visible=far;body.visible=!far
  wheels.forEach(w=>w.visible=!far)
  root.position.copy(f.p);root.position.y+=.016
  root.rotation.set(f.pitch,f.yaw,0,'YXZ')
  root.rotateY(-slip)
  body.rotation.z=(c.steer*.031+sin(c.slide)*.05)*min(1,c.speed/20)
  body.rotation.x=c.brake?-.022:c.boostFx*.016
  wheels.forEach((w,j)=>{w.rotation.x=c.spin;w.rotation.y=j%2?0:clamp(-c.steer*.31+sin(c.slide)*1.28,-.58,.58)})
  setBrakes(i,c.brake)
 }
 let {p:pos,pitch}=at(p.s,p.x),spd=p.speed/80
 let h=cam==0?2.16:cam==1?3.53:1.14,back=cam==0?6.1+spd*.81:cam==1?8.21:-.035
 // Keep the chase camera with the momentum, even during a full spin.
 const sideways=sin(p.slide)
 if(cam!==2)back+=.88*abs(sideways)
 let ang=-p.bearing-sideways*.12
 camera.position.copy(pos).add(V(sin(ang)*back,h-pitch*back,cos(ang)*back))
 const lead=pos.clone().add(V(-sin(ang)*11,pitch*11+(cam==2?.61:cam==0?.24:-.64),-cos(ang)*11))
 camera.lookAt(lead)
 camera.rotateZ(-sideways*.057)
 if(p.hit>0)camera.rotateZ(sin(time*62)*p.hit*.025*min(1,p.speed/10))
 camera.fov=(cam==2?67:cam?56:51)+spd*9+p.boostFx*8+(mobile?28:0);camera.updateProjectionMatrix()
 applyEffects(p)
 if(settings.trial||ghostCar)drawGhost()
 U.signal.value=count>0?1:2
 render()
}
const ctx=$('map').getContext('2d')
function minimap(){
 ctx.clearRect(0,0,520,460)
 ctx.beginPath()
 for(let i=0;i<grid;i+=3)ctx.lineTo(...project(map[i]))
 ctx.closePath();ctx.strokeStyle='#05070bab';ctx.lineWidth=20;ctx.stroke()
 ctx.strokeStyle='#ffffffd4';ctx.lineWidth=8;ctx.stroke()
 for(let i=settings.trial?0:5;i>=0;i--){
  const [x,z]=project(map[bin(cars[i].s)])
  ctx.beginPath();ctx.arc(x,z,i?10:17,0,pi*2);ctx.strokeStyle='#131416';ctx.lineWidth=5;ctx.stroke();ctx.fillStyle=i?'white':'#d2fc34';ctx.fill()
 }
}
function hud(){
 const p=me(),v=p.speed*3.6,kph=Math.round(v)
 const ranges=[0,77,124,170,213,258,330]
 const gear=min(6,1+ranges.slice(1).filter(t=>v>=t).length)
 const revs=clamp((v-ranges[gear-1])/(ranges[gear]-ranges[gear-1]),0,1)
 const rpm=gear===1?1010+revs*6880:5150+revs*2820
 $('rank').style.fontSize=settings.trial?'1.95rem':''
 $('rank').textContent=settings.trial?(ghostData?'GHOST':'SOLO'):1+cars.filter(c=>c.s>p.s).length
 $('timer').textContent=format(time-lapStart)
 $('lap').textContent=min(settings.laps,laps.length+1)+' / '+settings.laps
 const best=settings.trial?trialRecord:record
 $('best').textContent=isFinite(best)?'BEST  '+format(best):''
 $('speed').textContent=kph;$('gear').textContent=gear
 let bar=$('rpm').firstElementChild
 bar.style.width=(100*rpm/8000)+'%';bar.style.background=rpm>7370?'#ff4924':'var(--accent)'
 $('notice').textContent=mode=='count'?Math.ceil(min(count,3)):flash>0?flashText:''
 let hint=curvature[bin(p.s+max(15,p.speed*.99))]
 $('advice').textContent=p.yawSpeed?'SPIN':abs(p.loadTime)>.36?'LIFT OFF':abs(p.x)>7.6?'OFF TRACK':p.slideDir?'':p.speed>limits[bin(p.s+9)]*.965?'SLOW DOWN':abs(hint)>.0105?(hint>0?'RIGHT  ›':'‹  LEFT'):''
 const drift=!p.yawSpeed&&abs(p.slide)>.101
 $('drift').hidden=!drift
 if(drift)$('angle').textContent=Math.round(abs(p.slide)*180/pi)+'°'
 $('tank').style.transform='scaleX('+p.nitro+')'
 $('boostLabel').textContent=p.boosting?'BOOST':drift&&abs(p.x)<7.63&&p.nitro<1?'NITRO +':'NITRO'
 $('level').textContent=Math.round(p.nitro*100)+'%'
 $('hud').classList.toggle('boosting',p.boosting)
 minimap();sfx(rpm)
}
function animate(){
 let r=++run;last=performance.now()
 function animateFrame(now){
  if(r!==run)return
  readPad()
  let t=min(.36,(now-last)/1000);last=now;acc+=t
  while(acc>=1/120){tick(1/120);acc-=1/120}
  if(mode=='race'||mode=='count'){hud();draw();requestAnimationFrame(animateFrame)}
 }
 requestAnimationFrame(animateFrame)
}
