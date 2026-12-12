import * as T from 'three'
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js'
const {sin,cos,PI,abs,exp,sqrt,pow,max,min}=Math, tau=PI*2
const V=(...a)=>new T.Vector3(...a), saturate=t=>max(0,min(t,1)), sq=t=>t*t, bell=t=>exp(-t*t)
function step(a,b,t){t=saturate((t-a)/(b-a));return t*t*(3-2*t)}
function profile(v,A){
 let i=0;while(i<A.length-2&&v>A[i+1][0])i++
 let a=A[max(0,i-1)],b=A[i],c=A[i+1],d=A[min(i+2,A.length-1)]
 let t=saturate((v-b[0])/(c[0]-b[0]))
 return b[1]+(c[1]-b[1])*t*t*(3-2*t)+(c[0]-b[0])*t*(1-t)*((1-t)*(c[1]-a[1])/(c[0]-a[0])-t*(d[1]-b[1])/(d[0]-b[0]))
}
const widths=[[-3.05,0],[-2.95,.52],[-2.7,.94],[-2.3,1.37],[-1.93,1.64],[-1,1.93],[-.42,2.05],[.46,2.01],[1.55,2.02],[2.35,1.73],[2.9,1.11],[3.23,0]]
const fronts=[[-3.05,1.0],[-2.91,1.69],[-2.65,1.935],[-2.44,1.94],[-2.17,1.86],[-1.72,1.99],[-1.08,2.01],[-.42,2.04],[.26,1.926],[.76,2.09],[1.56,2.04],[2.22,1.81],[2.89,1.14],[3.23,0]]
const backs=[[-3.05,1],[-2.85,.39],[-2.35,-.82],[-1.9,-1.32],[-.91,-2.05],[.6,-2.49],[1.7,-2.32],[2.55,-1.81],[3,-1.05],[3.23,0]]
const lid=x=>.075+.148*sq((x-.88)/.59)+.089*(x-.88)
function relief(x,y){
 x=abs(x)
 const g=(u,v,a,b)=>bell((x-u)/a)*bell((y-v)/b)
 let z=.183*g(1.15,-.43,.59,.43)-.128*g(1.35,-1.29,.56,.66)+.11*g(0,-2.53,.58,.35)
 // Orbital rim, sockets, eyelid volume, crease and brow.
 let a=(x-.88)/.59, h=y-lid(x), w=exp(-a*a*a*a*1.1)
 z+=.14*g(.82,.66+.096*sin(x*3-2),.65,.176)-.246*g(.86,.24,.68,.43)
 z+=.254*g(.89,.181,.505,.314)+w*(.079*bell((h-.083)/.079)-.072*bell(h/.031)+.054*bell((h+.074)/.08)-.041*bell((h-.31+a*a*.19)/.042))
 // Glabella, ridge, alar wings, tip, septum and undercuts.
 z+=.38*g(0,-.24,.254,.816)+.16*g(0,.32,.29,.72)+.546*g(0,-.739,.313,.334)
 z+=.259*g(.345,-.835,.17,.185)-.213*g(.256,-.944+.103*(x-.25),.116,.058)+.144*g(0,-.99,.107,.136)
 z-=.054*g(.514,-.892,.049,.142)
 z+=.038*g(.113,-1.215,.07,.172)-.026*g(0,-1.21,.062,.16)
 // A cupid's bow carved into the same uninterrupted surface as the jaw.
 const l=y+1.642+.031*bell(x/.134)-.027*bell((x-.232)/.135)-.074*sq(x/.76)
 const f=step(.81,.36,x), top=.117+.056*bell((x-.185)/.137)-.026*bell(x/.088)
 z+=.092*g(0,-1.61,.73,.42)+f*(.215*bell((l-top*.73)/top)+.211*bell((l+.143)/.157)-.159*bell(l/.043))
 z-=.053*g(.731,-1.57,.126,.075)+.075*g(0,-1.989,.473,.112)
 return z
}
function face(x,y){
 const r=profile(y,widths),co=sqrt(max(0,1-sq(x/r))),f=profile(y,fronts),b=profile(y,backs)
 return (f+b)*.5+(f-b)*.5*pow(co,.76)+relief(x,y)*step(.12,.54,co)
}
export function sculpt(preview=false){
 let seed=9896731
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const simplex=new SimplexNoise({random}), noise=(x,y,z)=>simplex.noise3d(x,y,z)
 const scene=new T.Scene(),head=new T.Group();head.rotation.x=-.304;head.position.y=1.876;scene.add(head)
 let parent=head
 const mats=[0x51434b,0xd29046,0x221b26,0x520e08,0xffac4c,0x261823,0x1f1722,0x842113,0x9c4218,0xe8842f].map((color,i)=>{
   const m=new T.MeshStandardMaterial({color,roughness:[.53,.32,.39,.22,.3,.37,.75,.32,.32,.29][i],metalness:i===1?1:0,side:T.DoubleSide})
   if(i===4)m.emissive.setRGB(6,1.1,.11)
   m.userData.id=i;return m
 })
 function add(g,id,p,r){
   const o=new T.Mesh(g,mats[id]);if(p)o.position.copy(p);if(r)o.rotation.set(...r)
   parent.add(o);return o
 }
 function ball(id,p,x,y=x,z=x,r){
   // Give every polished stone enough rings for a smooth moving highlight.
   // The width of tiny garnets is far more visible than that of distant sparks.
   const radius=max(x,y,z), jewel=id===3,hero=jewel&&radius>.3
   const steps=hero?(preview?104:160):jewel?
      (radius>.18?(preview?64:108):radius>.06?(preview?36:62):(preview?20:30)):
      radius>.12?(preview?40:68):radius>.041?(preview?22:32):(preview?14:20)
   const o=add(new T.SphereGeometry(1,steps,Math.ceil(steps*.59)),id,p,r)
   o.scale.set(x,y,z)
   return o
 }
 function ring(id,p,R,r,s=1,rot){
   const o=add(new T.TorusGeometry(R,r,preview?22:34,max(preview?112:164,Math.ceil(158*R))),id,p,rot)
   o.scale.y=s;return o
 }
 function surface(id,n,m,fn,loop=true){
   const g=new T.BufferGeometry(),verts=[],ix=[]
   const stride=loop?n:n+1
   for(let j=0;j<=m;j++)for(let i=0;i<stride;i++){
    let v=fn(i/n,j/m);verts.push(v.x,v.y,v.z)
    if(j<m&&i<n){let a=i+stride*j,b=(i+1)%stride+stride*j;ix.push(a,b,a+stride,b,b+stride,a+stride)}
   }
   g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(ix);g.computeVertexNormals();return add(g,id)
 }
 function wire(id,n,fn,r,rad=8){
   if(preview){rad=Math.min(rad,n>=80?12:8);n=Math.max(12,Math.ceil(n*.83))}
   else if(n>=80)rad=max(14,rad)
   const line=new T.CatmullRomCurve3(Array.from({length:n+1},(_,i)=>fn(i/n)))
   const frame=line.computeFrenetFrames(n,false)
   const pts=line.getSpacedPoints(n)
   return surface(id,rad,n,(u,t)=>{
     let i=Math.round(t*n),w=typeof r==='function'?r(t):r
     if(!i||i===n)w=0
     return pts[i].clone().addScaledVector(frame.normals[i],cos(tau*u)*w).addScaledVector(frame.binormals[i],sin(tau*u)*w)
   })
 }
 const skinCols=preview?406:848,skinRows=preview?344:680
 const skin=surface(0,skinCols,skinRows,(u,v)=>{
   const y=-3.05+6.28*v,a=tau*u,c=cos(a),x=sin(a)*profile(y,widths),b=profile(y,backs),f=profile(y,fronts)
   let z=c>0&&v>0&&v<1?face(x,y):(f+b)*.5+(f-b)*.5*c
   const deep=.0045*noise(x*16,y*16,z*16)+.013*noise(x*5,y*5,z*5)
   const d=(deep-.043*step(.44,.86,noise(x*3,y*3,z*3)))*(.47+.73*step(.8,1.7,abs(x)))
   return V(x*(1+d*.43),y,z*(1+d*.45))
 })
 // Sample the actual sculpt triangles under a surface detail, including the
 // eroded heights. Row x coordinates stay monotone on the front of the face.
 const pos=skin.geometry.attributes.position
 function skinAt(x,y){
   const row=(y+3.05)*skinRows/6.28,j=Math.floor(row),f=row-j
   const i=(r,k)=>r*skinCols+(k+skinCols)%skinCols
   const lerp=(a,b)=>a+(b-a)*f
   const slice=k=>lerp(pos.getX(i(j,k)),pos.getX(i(j+1,k)))
   let lo=-Math.floor(skinCols/4),hi=-lo
   while(hi-lo>1){const mid=(lo+hi)>>1;if(slice(mid)<x)lo=mid;else hi=mid}
   const a=i(j,lo),b=i(j,hi),c=i(j+1,lo),d=i(j+1,hi)
   const diagonal=lerp(pos.getX(b),pos.getX(c))
   const slope=(u,v)=>(pos.getZ(u)-pos.getZ(v))/(pos.getX(u)-pos.getX(v))
   return lerp(pos.getZ(b),pos.getZ(c))+(x-diagonal)*(x<diagonal?slope(b,a):slope(d,c))
 }
 function onFace(x,y,lift){return V(x,y,skinAt(x,y)+lift)}
 for(const s of [-1,1]){
   wire(2,80,t=>{let x=.295+t*1.237;return onFace(s*x,lid(x)-.003,.014)},t=>.042*pow(sin(t*PI),.65),12)
   wire(1,88,t=>{let x=.322+t*1.31;return onFace(s*x,lid(x)+.044,.013)},t=>.022*sin(PI*t)**.67)
   wire(2,90,t=>onFace(s*(.276+t*1.336),.585+.237*sin(PI*t*.958)-.045*t,.016),t=>.074*pow(sin(PI*t),.55)*(1.25-t*.75),12)
   wire(1,90,t=>onFace(s*(.29+t*1.34),.628+.249*sin(PI*t*.958)-.052*t,.026),t=>.018*sin(PI*t))
   // Elliptical gold rivulets run along the skin and pool at rounded tips.
   // The lower back of the cross section is continuously embedded in stone.
   for(let j=0;j<3;j++){
     const x=.984+.122*j,len=[1.08,1.9,.726][j],size=[.018,.028,.012][j]
     const offset=s*.68+j*1.357
     surface(1,preview?24:36,preview?154:265,(u,v)=>{
       const t=1-(1-v)**1.36
       const y=lid(x)+.048-t*len
       const tipLength=1.42*size/len
       const hTip=(1-t)/tipLength
       const fullTip=hTip<1?sqrt(max(0,1-sq(1-hTip))):bell((hTip-1)/1.36)
       const wobble=.047*sin(t*3.1)+.016*sin(t*10+offset)+.004*sin(t*31+offset)
       const path=s*(x+wobble*step(0,.11,t))
       const swell=.74+.18*cos(t*6)+.18*sin(13*t+offset)+.085*cos(36*t+offset)
       const w=size*((swell+.62*bell(t/.12))*step(.8,2.39,hTip)+1.42*fullTip)*sqrt(saturate(t/.019))
       const a=tau*u,X=path+w*sin(a)
       const h=lid(x)-y
       // Bridge the carved eyelid groove before flowing over the cheek.
       const mount=skinAt(X,lid(x)+.042)+.011
       const support=skinAt(X,y)
       const bridge=(1-step(.009,.073,h))*max(0,mount-support)
       const z=support+.001+.27*w+.84*w*cos(a)+bridge*(.58+.42*cos(a))
       return V(X,y,z)
     }).name="tear"
   }
 }
 // Cap of fluted dark stone embracing the rear of the head.
 surface(2,preview?245:610,146,(u,t)=>{
   let a=u*tau,c=cos(a),lo=-2.72+4.23*step(-.23,.725,c)+.36*(1-c),y=lo+(3.23-lo)*t
   let wave=cos(35*a+3.94*t+sin(4*a)+1.14*sin(9*a+4*t)+.56*sin(13*a-6*t)),k=.957+.102*step(0,.064,t)+(.025+.015*wave+.006*cos(87*a+6*t)+.006*noise(5*sin(a),5*cos(a),t*7))*sin(PI*t)**.4
   let b=profile(y,backs),f=profile(y,fronts)
   return V(sin(a)*profile(y,widths)*k,y+.094*t,(f+b)*.5+(f-b)*.5*Math.sign(c)*pow(abs(c),c>0?.76:1)*k)
 })
 // Diadem and articulated sunburst. The circular frame is bedded into both temple bosses.
 const H=.135,Z=-1.015
 const polar=(a,r,z=0)=>V(r*sin(a),H+r*cos(a),Z+z)
 for(let [r,b,id,z] of [[2.59,.14,2,0],[2.44,.044,1,.06],[2.705,.044,1,.067],[2.85,.022,1,0],[2.953,.036,1,0],[3.36,.035,1,0],[3.45,.021,1,0],[3.413,.026,4,-.036]])ring(id,V(0,H,Z+z),r,b)
 for(let i=0;i<180;i++)ball(1,polar(tau*i/180,2.598,.127),i%5?.031:.068)
 for(let i=-28;i<28;i++){
   const a=i*tau/56, L=(i%2===0?1.58:.85)+.25*cos(a*8)+.55*max(0,cos(a))**4
   const place=(d,r,z)=>polar(a+d,r,z)
   // Folded lancets with a raised spine, rolled borders and openwork loops.
   surface(i%2?1:2,preview?18:34,preview?42:64,(u,t)=>{
     const b=tau*u,w=sin(PI*t)**.68*(1.29-.91*t)
     return place(.046*w*sin(b),2.62+t*(L+.83),.055+.112*cos(b)*w+.148*t*t+.014*w*cos(6*b)*sin(PI*t))
   })
   for(let s of [-1,1]){
    wire(1,28,t=>place(s*.047*sin(t*PI)**.68*(1.29-.91*t),2.62+(L+.83)*t,.061+.148*t*t),t=>.024*(1-.83*t))
    wire(1,26,t=>place(s*.054*sin(t*PI)**.85,2.664+1.11*t,.183+.036*sin(t*PI)),.017)
   }
   wire(1,24,t=>place(0,2.65+(L+.794)*t,.061+.115*sin(PI*t)**.68*(1.29-.91*t)+.15*t*t),t=>.032*(1-t*.9))
   ball(1,place(0,3.415,.185),.113,.154,.077,[0,0,-a])
   ball(i%4?3:1,place(0,3.415,.252),.082,.126,.066,[0,0,-a])
   // A continuous fine bezel around each of the smaller inset stones.
   surface(1,preview?38:68,preview?9:14,(u,t)=>{
     const R=.009*cos(tau*t)
     return place((.081+R)*sin(tau*u)/3.415,3.415+(.124+R)*cos(tau*u),.258+.009*sin(tau*t))
   })
   ball(1,place(PI/56,3.405,.001),.055)
 }
 for(let s of [-1,1]){
   // A continuous metal channel above the fluting, with one riveted
   // socket at either end. Studs and wire ends share its local coordinates.
   const rail=t=>V(s*1.735*t,1.382+.307*t,2.147-.336*t*t-.213*t**4+.062*sin(PI*t))
   for(let j=-1;j<=1;j++){
    wire(j===0?2:1,130,t=>rail(t).add(V(0,j*.082,0)),j===0?.072:.034,16)
   }
   // Terminate the rolled rails inside a curved ferrule on either
   // shoulder of the raised oval. Gather the three strands underneath.
   const shoulder=rail(.177)
   ball(1,shoulder.clone().add(V(0,0,.019)),.049,.126,.091)
   ball(1,shoulder.clone().add(V(.012*s,-.087,.038)),.045,.043,.055)
   for(let i=6;i<=24;i++){
    const t=(i-.37)/24.6
    ball(1,rail(t).add(V(0,0,.085+.045*t**4)),i===24?.03:i%4?.028:.039)
   }
   for(let j=0;j<3;j++){
     const cord=t=>{
       const base=rail(.182+.818*t)
       const sag=sin(PI*t)
       return base.add(V(0,-.056-(.226+.138*j)*sag,.066*sag+.018*j*sag+.006+.038*(1-step(0,.143,t))))
     }
     wire(1,84,cord,.013)
     for(let i=2;i<23;i++){
        const spread=sin(PI*i/24)
        const r=min(i%4?.016:.032,.055*spread)
        ball((i%4||!j)?1:3,cord(i/24),r,r*1.22,r)
     }
   }
   const socket=rail(1)
   // Mount the end stone and its rolled seat on the same outward axis.
   const axis=[0,.81*s,0], along=(d)=>socket.clone().add(V(s*sin(.81)*d,0,cos(.81)*d))
   ball(1,along(-.091),.159,.165,.25,axis)
   ball(2,along(.122),.118,.137,.05,axis)
   ring(1,along(.159),.091,.013,1.218,axis)
   ball(3,along(.16),.09,.109,.079,axis)
   // Temple shields and hanging strings of metal and garnet.
   ball(2,V(s*2.099,-.072,-.14),.314,.962,1.05)
   // Recessed metal carrier behind the fine outer wires.
   ball(1,V(s*2.375,-.058,.023),.135,.802,.802)
   ball(2,V(s*2.434,-.058,.023),.108,.732,.732)
   for(let j=0;j<4;j++)ring(1,V(s*(2.54-.018*j),-.058,.023),.327+.139*j,j===3?.047:.027,1,[0,PI/2,0])
   ball(1,V(s*2.54,-.058,.023),.108,.326,.326)
   ball(3,V(s*2.603,-.058,.023),.121,.25,.25)
   for(let j=0;j<32;j++){
     let a=tau*j/32;ball(1,V(s*2.519,-.058+.602*sin(a),.023+.602*cos(a)),.045)
   }
   for(let j=-3;j<=3;j++){
    let a=j*.195,p=V(s*2.49,-.058-.74*cos(a),.023+.74*sin(a))
    let dir=V(.012*s,-.954,-.30),len=.742-.094*abs(j)
    const bead=t=>p.clone().addScaledVector(dir,t*len)
    wire(1,28,bead,.016)
    for(let k=1;k<6;k++)ball(k===3?3:1,bead(k/7),k===3?.041:min(.024,len*.054))
    ball(1,bead(1),.055,.072,.055,[.304,0,0]);ball(3,bead(1+.102/len),.052,.096,.052,[.304,0,0])
   }
 }
 // Raised oval plinth beds into the brow. The braid and rolled edges
 // have clearance over the ridge of the nose even at their lowest point.
 surface(2,preview?96:156,36,(u,t)=>{
   const k=sqrt(1-(2*t-1)**6)
   return V(.31*k*sin(tau*u),1.428+.501*k*cos(tau*u),2.027+.269*t)
 })
 const mount=head.children.length
 // A chased bezel and recessed support keep the small beads seated.
 for(let j=0;j<2;j++)ring(1,V(0,1.428,2.18),.234+.069*j,.029,1.64)
 ball(1,V(0,1.428,2.15),.232,.398,.13)
 ring(2,V(0,1.428,2.155),.267,.049,1.63)
 ring(1,V(0,1.428,2.238),.203,.016,1.69)
 // Oval cabochon. The uninterrupted polished dome seats inside the
 // rolled bezel. The matching optical model is in the gemstone shader.
 ball(3,V(0,1.428,2.244),.199,.336,.148)
 // The six gold claws turn over the girdle, each tied into the back plate.
 for(let i=0;i<6;i++){
   const a=tau*(i+.5)/6
   const claw=t=>V((.238-.066*t**2)*sin(a),1.428+(.39-.098*t**2)*cos(a),2.186+.135*sin(1.46*t))
   wire(1,15,claw,t=>.018+.004*sin(PI*t),10)
   ball(1,claw(1),.018)
 }
 for(let j=0;j<2;j++)wire(1,476,t=>{
   const a=t*tau,b=a*38+j*PI
   return V((.303+.009*cos(b))*sin(a),1.428+(.499+.009*cos(b))*cos(a),2.207+.008*sin(b))
 },.007)
 for(let i=0;i<30;i++)ball(1,V(.27*sin(i*tau/30),1.428+.441*cos(i*tau/30),2.211),i%5?.019:.034)
 // Roll the front lip directly into the neck of the drop. One continuous
 // section from foot to socket, so the rim can never float across the pear.
 wire(1,18,t=>V(0,.939+t*.157,2.216-.031*t),.022,14)
 surface(1,preview?56:88,preview?68:108,(u,t)=>{
   const a=tau*u,y=.769+.225*t
   const ridge=bell((y-.959)/.008)
   const taper=sin(PI*t)**.58
   const r=.055*taper*(1.29-.83*t)*(1+.025*cos(9*a))+.009*ridge
   return V(r*sin(a),y,2.225+r*cos(a)+.006*ridge*(.5+.5*cos(a)))
 })
 for(const part of head.children.slice(mount))part.position.z+=.127
 // Catenaries between alternate spines. Stagger the beads against each nested arc.
 for(let i=-16;i<16;i+=2){
  const angle=i*tau/56
  for(let j=0;j<2;j++){
   const z=.357+j*.061
   const arc=t=>{
     let a=angle+tau/28*t
     return polar(a,4.11+.39*cos(a*8)*.46+.45*max(0,cos(a))**4+.32*j-(.343+.106*j)*4*t*(1-t),z+.044*sin(PI*t))
   }
   wire(1,26,arc,.011)
   for(let k=1;k<14;k++)ball(k%4?1:3,arc(k/14),k%4?.016:.032)
   function fasten(t){
     const p=arc(t)
     const heel=Z+.083
     wire(1,16,u=>V(p.x,p.y,heel+(p.z-heel)*u),.027,12)
     ball(1,p,.045,.045,.041)
   }
   fasten(0)
   if(i===14)fasten(1)
  }
 }
 parent=scene
 // The old shelf used 46 groups of nine boulders. Keep the subsequent
 // particle and clinker seed independent of the tessellation of the basin.
 for(let i=0;i<46*(3+9*5);i++)random()
 const landscapeSeed=seed
 seed=7137
 // Serrated caldera in two depth bands. Each is a single wrapped surface
 // with both edges buried below the deepest possible trough.
 for(let band=0;band<2;band++){
   const radius=band?89:56,spread=band?18:12
   const peaks=band?[
     [-2.98,17,.19],[-2.04,23,.21],[-1.65,12,.17],[-1.37,16,.22],
     [-.68,22,.19],[-.51,15,.19],[-.03,12,.24],[.46,19,.22],
     [1.21,26,.265],[1.49,13,.17],[2.03,16,.15],[2.62,21,.24],[2.92,12,.13]
   ]:[[-3.09,8,.23],[-2.22,7,.13],[-1.84,11,.16],[-1.05,8,.21],
     [-.48,10,.27],[.24,7,.18],[.83,11,.17],[1.68,8,.21],[2.39,9,.22],[2.79,6,.14]]
   const cols=preview?1152:2016,rows=preview?52:92
   const crags=surface(6,cols,rows,(u,t)=>{
     const a=tau*u,dx=sin(a),dz=cos(a),v=t*2-1
     const r=radius+v*spread, x=r*dx,z=r*dz
     const fold=noise(x*.061,band+4,z*.061),w=v+.13*fold
     const theta=a+.037*w+.019*noise(x*.093,7,z*.093)
     let crest=0
     for(const [center,h,width] of peaks){
       const along=2*sin(.5*(theta-center))/width
       crest=max(crest,h*pow(max(0,1-sqrt(along*along+w*w*.91)),1.18))
     }
     const grain=abs(noise(x*.166+fold*.58,2,z*.166))
     const filigree=abs(noise(x*.426,4,z*.37))+.46*abs(noise(x*.91,5,z*.73))
     const window=step(0,.24,t)*step(1,.78,t)
     const bulk=(band?5.3:3.35)+crest+fold*1.62-1.31*abs(v)
     // Faults run from ridge to foot. Long grooves and localized breaks
     // vary their width down the flanks without moving the main divide.
     const rut=abs(noise(dx*63+.81*fold,dz*63+.92*fold,3*w))
     const slip=abs(noise(x*.74,4.2,z*.71))
     const gouge=(rut-.33)*.127+(slip-.34)*.064
     const y=-2+window*bulk*(1.12-.24*grain-.111*filigree-gouge*step(.5,6,crest)*step(0,.25,abs(w)+grain))
     return V(x,y,z)
   })
   crags.name='Caldera rim'
 }
 // A broad angular foot supports a chipped, raked crest. Horizontal
 // sections shrink monotonically at the cap, independent of surface wear.
 function basalt(a,d,width,depth,h,rake,cap,azimuth,channel=false,bench=false){
   const px=d*sin(a),pz=d*cos(a),angle=a+azimuth
   const sides=5+Math.floor(random()*3),twist=random()*tau
   const rise=h+1.6
   const count=channel?158:bench?40:h>4?51:21,levels=channel?143:bench?32:h>4?44:19
   const rock=surface(6,preview?count:Math.ceil(count*1.6),preview?levels:Math.ceil(levels*1.75),(u,t)=>{
     const b=u*tau,dx=sin(b),dz=cos(b)
     const facet=b*sides+twist
     const polygon=cos(PI/sides)/cos(Math.atan2(sin(facet),cos(facet))/sides)
     const f=noise(px+dx*2.32,pz+dz*2.32,t*1.48)
     const flake=noise(px+dx*6,pz+dz*6,t*5.4)
     const bed=abs(sin(13*t+.37*dx+f*.39+twist))
     const taper=h>3&&!channel?(1-t)*(1+(.49+.57*cos(twist))*t)+.113*step(.25,.61,t)*step(1,.65,t):1-cap*t-(1-cap)*pow(t,channel?21:8)
     const scar=abs(noise(px+dx*4.3,pz+dz*4.3,t*7.4+.34*f))
     const edge=(1+.174*f+.088*flake-.085*bed+.069*sin(3*b+twist))*(.94+.081*step(.035,.31,scar))
     const fault=h>3&&!channel?.114*step(.77,.71,t)*step(.49,.54,t)+.089*step(.31,.28,t):0
     // Worn shoreline blocks widen under the water. Ease the final
     // rings across the cap to avoid a flat, jutting shelf at low tide.
     const level=bench?1-sq(1-t):t
     const worn=(.76+.24*polygon)*(1+.067*f+.029*flake-.034*bed+.035*sin(3*b+twist)-.031*scar)
     const scale=bench?worn*sqrt(max(0,1-pow(level,3.2)))*step(0,.2,t):polygon*(taper+fault)*edge*step(0,.063,t)
     const notch=channel?.17*bell(dx*4)*step(.21,.9,-dz):0
     // Preserve ordered sections across the molten apron, including
     // its steep sides. This prevents a narrow fold at the bank.
     const flowFace=channel?step(.34,.87,-dz):0
     const x=width*dx*(scale*(1-flowFace)+taper*step(0,.063,t)*flowFace)
     let z=depth*dz*scale*(1-notch)
     const y=rise*level-1.6
     if(channel&&dz<0){
       // Extrude a rounded, flaring tongue from the same cliff grid.
       // It rolls out into the lake below the lowest trough.
       const apron=step(1.08,-.38,y)
       const off=x+.145*sin((h-y)*1.53+a)+.22*sin(.72*(h-y))
       const sheet=bell(off/(.52+.82*apron))*step(0,.65,-dz)*step(0,.09,t)*step(1,.92,t)
       const flow=-3.21-.14*sin(2*y+a)-1.74*apron-.074*flake
       z=z*(1-flowFace)+flowFace*depth*dz*taper*(.795+.039*flake)*step(0,.063,t)
       // Broken cooling ledges are real relief. The molten channel
       // rounds them away progressively towards the middle of the sheet.
       const fissure=abs(noise(px+1.86*x,y*.59,pz))
       const terrace=abs(noise(x*.83,y*2.21+.28*x,pz))
       const chips=noise(x*3.59,y*4.12,px)
       const strata=.11*step(.05,.24,fissure)+.062*step(.025,.31,terrace)+.032*chips
       z-=strata*flowFace*(1-sheet)*step(0,.11,t)*step(1,.86,t)
       z+=min(0,flow-z)*sheet
     }
     const ax=x+rake*y
     // A shear across the complete block preserves horizontal section order.
     const ledge=channel?0:(bench?.32:1)*((.14+.16*sin(twist))*ax+.17*z)
     return V(px+ax*cos(angle)+z*sin(angle),y+ledge,pz-ax*sin(angle)+z*cos(angle))
   })
   rock.name=channel?'Spillway':'Basalt'
 }
 // Steep molten spillways share their banks' actual surface. The opening
 // faces the setting sun through a saddle between the first two groups.
 for(const [a,d,h] of [[-2.154,29,6.15],[-.36,32,4.35],[1.76,30,5.5]]){
   basalt(a,d,a>0?3.9:4.6,4.1,h,0,a>0?.46:.21,0,true)
   for(const side of [-1,1]){
     basalt(a+side*.117,d+.9,3.2,3.6,h*(a===-.36?(side<0?1.7:1.19):side<0?.54:1.58),.21*side,.49,.05)
     basalt(a+side*.16,d-1.2,2.6,2.5,h*.62,.39*side,.71,.29)
   }
 }
 for(const [a,d,h,rake] of [[3.026,32,8.9,-.35],[2.61,40,4,-.62],[2.27,29,6,.33],
   [1.19,39,7,-.41],[.72,31,11,.46],[.04,36,5,-.29],[-.94,33,8,-.52],
   [-1.53,29,6,.36],[-2.78,40,3,-.51]]){
   for(let k=-3;k<=3;k++){
     const size=k===0?1:(.44+.51*random())*(1-.115*abs(k))
     basalt(a+k*.056,d+random()*4-2,2.85*size+1,2.3+random()*1.5,
       h*size,rake*(.25+random()*1.18)*(k===2?-.48:1.),.62+.29*random(),random()*.76-.38)
   }
 }
 for(let i=0;i<118;i++){
   const a=tau*random(),d=26.5+random()*19
   if(cos(a+2.154)>.975||cos(a+.36)>.975||cos(a-1.76)>.975)continue
   const w=1.15+random()*3.43
   basalt(a,d,w,1.45+random()*2.16,.18+random()**2*1.95,.32,.17,random()*1.36)
 }
 // Thin overlapping benches of recently solidified lava at the feet of
 // the tilted dikes. Keep the central line of each molten channel open.
 for(const a of [-2.154,-.36,1.76,3.026,.72,-.94]){
   const d=a===-.36?32:a===3.026?32:a===.72?31:a===-.94?33:a===1.76?30:29
   for(let k=0;k<23;k++){
     const dir=k%2?1:-1
     const x=2.75+random()*5.8
     basalt(a+dir*x/d,d-3.25-random()*1.4,.54+random()*1.38,1.24+random(),.16+random()**2*(x*.35),.16*dir,.2,.21,false,true)
   }
 }
 seed=landscapeSeed
 const N=preview?326:894
 surface(5,N,N,(u,v)=>{
   const warp=t=>{let x=t*2-1;return x*11+pow(x,9)*103}
   let x=warp(u),z=warp(v)
   const y=.071*noise(x*.397,z*.48,0)+.023*noise(x*1.04,z*1.41,6)+.02*noise(x*2,z*3.4,51)+.013*noise(x*6,z*8,2)+.011*noise(x*13,z*12,3)
   return V(x,y,z)
 },false)
 // Trace the waterline of each rock near a fall. Extend a low, irregular
 // sheet through the bank and taper it below the moving lake. No decals.
 const shoreSeed=seed
 const mouths=[[-2.154,29],[-.36,32],[1.76,30]]
 for(const rock of scene.children.slice(1)){
   if(!['Basalt','Spillway'].includes(rock.name))continue
   const g=rock.geometry,P=g.attributes.position,count=g.index.getX(2)
   const cx=P.getX(0),cz=P.getZ(0)
   const distance=(x,z)=>min(...mouths.map(([a,d])=>Math.hypot(x-(d-4.13)*sin(a),z-(d-4.13)*cos(a))))
   if(distance(cx,cz)>8.4)continue
   const rim=[]
   for(let i=0;i<count;i++){
     let hi=i+count
     while(hi<P.count&&P.getY(hi)<0)hi+=count
     if(hi>=P.count)break
     const lo=hi-count,t=-P.getY(lo)/(P.getY(hi)-P.getY(lo))
     rim.push(V().fromBufferAttribute(P,lo).lerp(V().fromBufferAttribute(P,hi),t))
   }
   if(rim.length!==count||rim.every(p=>distance(p.x,p.z)>4.8))continue
   function edge(u){
     const n=u*count,i=Math.floor(n)%count
     const p=rim[i].clone().lerp(rim[(i+1)%count],n-Math.floor(n))
     const out=V(p.x-cx,0,p.z-cz).normalize()
     const r=distance(p.x,p.z)
     const weight=step(.18,1.15,r)*step(5.1,3.7,r)
     return {p,out,weight}
   }
   const samples=min(count,rock.name==='Spillway'?120:26)
   // Subdivide in proportion to shoreline length. Large blocks need
   // extra spans to keep the crest round when viewed from water level.
   const perimeter=rim.reduce((s,p,i)=>s+p.distanceTo(rim[(i+1)%count]),0)
   const spans=Math.ceil(perimeter/(preview?.059:.039))
   const lip=surface(8,spans,preview?13:18,(u,v)=>{
     const {p,out,weight}=edge(u)
     const width=.92+.24*noise(p.x*2.1,.33,p.z*2.1)
     const lobes=step(-.51,.57,noise(p.x*1.52,8,p.z*1.52))
     const height=(.057+.153*lobes+.036*noise(p.x*4.1,2,p.z*4.1))
     p.addScaledVector(out,(v-.3)*width)
     p.y=weight*height*bell((v-.31)/.31)-.032-.044*step(.68,1,v)-.26*step(.23,0,v)
     return p
   })
   lip.name='Wave run-up'
   // Short fans of molten droplets depart along the local outward
   // direction. Quantized centers keep every vertex of a drop in phase.
   for(let i=0;i<samples;i++){
     const {p,out,weight}=edge((i+random())/samples)
     if(weight<.42||random()>.69)continue
     const heading=Math.atan2(out.x,out.z)
     const birth=random()
     const groupSize=3+Math.floor(4*random())
     for(let j=0;j<groupSize;j++){
       const center=p.clone().addScaledVector(out,.068+.087*random())
       center.x+=(random()-.5)*.12
       center.z+=(random()-.5)*.12
       // Integer encodes heading, fraction encodes launch time.
       center.y=Math.round((heading+PI+(random()-.5)*1.15)*16)+(birth+.11*random())%1
       center.multiplyScalar(4096).round().multiplyScalar(1/4096)
       const drop=add(new T.SphereGeometry(.01,preview?7:10,preview?5:7),9,center)
       drop.name='Spatter'
     }
   }
 }
 seed=shoreSeed
 // Patches of wrinkled cooling slag and suspended incandescent grit.
 for(let i=0;i<190;i++){
   const x=random()*31-15,z=random()*25-14
   if(x*x+z*z<7)continue
   const scale=.08+.86*random()**2
   for(let j=0;j<9;j++){
     let X=x+scale*(random()-.5)*2,Z=z+scale*(random()-.5)*2
     let r=scale*(.08+.53*random()**2)
     surface(6,preview?7:12,preview?5:7,(u,t)=>{
       let a=tau*u,rd=r*sin(PI*t)*(.88+.24*noise(sin(a)*2,cos(a)*2,t*3))
       return V(X+rd*sin(a),-.085-r*cos(t*PI)*.42-.09*step(.52,0,t)+rd*.125*sin(a*3),Z+rd*cos(a)*.71)
     })
   }
 }
 for(let i=0;i<840;i++){
   let a=random()*tau,r=4+random()*7
   let size=.0016+.008*random()**4
   let p=V(r*cos(a),.08+random()**3*6,r*sin(a)),height=size*(1+random()*1.7)
   if(!(p.z>2&&p.x>0&&p.y>1.18&&abs(p.x/p.z-.40)<.26))ball(4,p,size,height,size)
 }
 scene.updateMatrixWorld(true)
 return scene
}
