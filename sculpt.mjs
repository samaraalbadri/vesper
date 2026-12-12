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
 const mats=[0x51434b,0xd29046,0x221b26,0x520e08,0xffac4c,0x261823,0x1f1722,0x842113].map((color,i)=>{
   const m=new T.MeshStandardMaterial({color,roughness:[.53,.32,.39,.22,.3,.37,.75,.32][i],metalness:i===1?1:0,side:T.DoubleSide})
   if(i===4)m.emissive.setRGB(6,1.1,.11)
   m.userData.id=i;return m
 })
 function add(g,id,p,r){
   const o=new T.Mesh(g,mats[id]);if(p)o.position.copy(p);if(r)o.rotation.set(...r)
   parent.add(o);return o
 }
 function ball(id,p,x,y=x,z=x,r){
   const o=add(new T.SphereGeometry(1,max(x,y,z)>.12?(preview?28:52):(preview?9:16),max(x,y,z)>.12?(preview?16:32):(preview?6:10)),id,p,r);o.scale.set(x,y,z);return o
 }
 function ring(id,p,R,r,s=1,rot){
   const o=add(new T.TorusGeometry(R,r,preview?8:12,Math.max(32,Math.ceil(124*R))),id,p,rot);o.scale.y=s;return o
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
   if(preview){rad=Math.min(rad,7);n=Math.max(10,Math.ceil(n*.66))}
   const line=new T.CatmullRomCurve3(Array.from({length:n+1},(_,i)=>fn(i/n)))
   const frame=line.computeFrenetFrames(n,false)
   const pts=line.getSpacedPoints(n)
   return surface(id,rad,n,(u,t)=>{
     let i=Math.round(t*n),w=typeof r==='function'?r(t):r
     if(!i||i===n)w=0
     return pts[i].clone().addScaledVector(frame.normals[i],cos(tau*u)*w).addScaledVector(frame.binormals[i],sin(tau*u)*w)
   })
 }
 surface(0,preview?380:848,preview?310:680,(u,v)=>{
   const y=-3.05+6.28*v,a=tau*u,c=cos(a),x=sin(a)*profile(y,widths),b=profile(y,backs),f=profile(y,fronts)
   let z=c>0&&v>0&&v<1?face(x,y):(f+b)*.5+(f-b)*.5*c
   const deep=.0045*noise(x*16,y*16,z*16)+.013*noise(x*5,y*5,z*5)
   const d=(deep-.043*step(.44,.86,noise(x*3,y*3,z*3)))*(.47+.73*step(.8,1.7,abs(x)))
   return V(x*(1+d*.43),y,z*(1+d*.45))
 })
 function onFace(x,y,lift){return V(x,y,face(x,y)+lift)}
 for(const s of [-1,1]){
   wire(2,80,t=>{let x=.295+t*1.237;return onFace(s*x,lid(x)-.003,.014)},t=>.042*pow(sin(t*PI),.65),12)
   wire(1,88,t=>{let x=.322+t*1.31;return onFace(s*x,lid(x)+.044,.013)},t=>.022*sin(PI*t)**.67)
   wire(2,90,t=>onFace(s*(.276+t*1.336),.585+.237*sin(PI*t*.958)-.045*t,.016),t=>.074*pow(sin(PI*t),.55)*(1.25-t*.75),12)
   wire(1,90,t=>onFace(s*(.29+t*1.34),.628+.249*sin(PI*t*.958)-.052*t,.026),t=>.018*sin(PI*t))
   // Tapered, inlaid tracks descend from each closed eye.
   for(let j=0;j<3;j++){
    const x=.984+.122*j
    wire(j===1?4:1,148,t=>{
      let y=lid(x)+.044-t*[1.08,1.90,.726][j],a=x+.052*sin(t*3.1)+.012*sin(12*t)
      return onFace(s*a,y,.014+.034*bell((y-lid(x))/.034))
    },t=>[.018,.021,.012][j]*(.63+.38*cos(t*PI)+.77*bell((t-.963)/.035)))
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
   surface(i%2?1:2,preview?10:22,36,(u,t)=>{
     const b=tau*u,w=sin(PI*t)**.68*(1.29-.91*t)
     return place(.046*w*sin(b),2.62+t*(L+.83),.055+.112*cos(b)*w+.148*t*t+.014*w*cos(6*b)*sin(PI*t))
   })
   for(let s of [-1,1]){
    wire(1,28,t=>place(s*.047*sin(t*PI)**.68*(1.29-.91*t),2.62+(L+.83)*t,.061+.148*t*t),t=>.024*(1-.83*t))
    wire(1,26,t=>place(s*.054*sin(t*PI)**.85,2.664+.791*t,.183+.036*sin(t*PI)),.017)
   }
   wire(1,24,t=>place(0,2.65+(L+.794)*t,.061+.115*sin(PI*t)**.68*(1.29-.91*t)+.15*t*t),t=>.032*(1-t*.9))
   ball(1,place(0,3.12,.203),.113,.154,.058,[0,0,-a])
   ball(i%4?3:1,place(0,3.12,.24),.082,.126,.059,[0,0,-a])
   ball(1,place(PI/56,3.405,.001),.055)
 }
 for(let s of [-1,1]){
   // A continuous metal channel above the fluting, with one riveted
   // socket at either end. Studs and wire ends share its local coordinates.
   const rail=t=>V(s*1.735*t,1.382+.307*t,2.147-.336*t*t-.213*t**4+.062*sin(PI*t))
   for(let j=-1;j<=1;j++){
    wire(j===0?2:1,130,t=>rail(t).add(V(0,j*.082,0)),j===0?.072:.034,16)
   }
   for(let i=4;i<=24;i++){
    const t=i/25
    ball(1,rail(t).add(V(0,0,.061)),i%4?.032:.052)
   }
   for(let j=0;j<3;j++){
     const cord=t=>{
       const base=rail(.127+.873*t)
       const sag=sin(PI*t)
       return base.add(V(0,-.056-(.226+.122*j)*sag,.066*sag+.018*j*sag+.006))
     }
     wire(1,84,cord,.013)
     for(let i=1;i<24;i++){
        const spread=sin(PI*i/24)
        const r=min(i%4?.018:.036,.041*spread)
        ball((i%4||!j)?1:3,cord(i/24),r,r*1.36,r)
     }
   }
   const socket=rail(1)
   ball(1,socket.clone().add(V(-s*.054,0,-.087)),.175,.173,.27,[0,.69*s,0])
   ball(3,socket.clone().add(V(s*.131,0,.113)),.089,.109,.079,[0,.69*s,0])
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
    for(let k=0;k<7;k++)ball(k%3?1:3,bead(k/7),.024+(k%3?0:.021))
    ball(1,bead(1),.055,.072,.055,[.304,0,0]);ball(3,bead(1.11),.052,.096,.052,[.304,0,0])
   }
 }
 // A chased bezel and recessed support keep the small beads seated.
 for(let j=0;j<2;j++)ring(1,V(0,1.428,2.18),.234+.069*j,.029,1.64)
 ball(1,V(0,1.428,2.15),.232,.398,.13)
 ring(2,V(0,1.428,2.155),.267,.049,1.63)
 ring(1,V(0,1.428,2.238),.203,.016,1.69)
 // An oval cut with a flat table, staggered facets and recessed pavilion.
 const facets=[],indices=[],sectors=20
 const tiers=[[.001,-.095],[.985,-.018],[1,0],[.982,.018],[.82,.076],[.60,.108],[.51,.116],[.001,.116]]
 const cut=(j,k)=>{
   const [r,z]=tiers[j],a=tau*(k+(j===4?.5:0))/sectors
   return V(.196*r*sin(a),1.428+.331*r*cos(a),2.247+z)
 }
 function facet(a,b,c){
   for(const p of [a,b,c]){indices.push(indices.length);facets.push(...p.toArray())}
 }
 for(let j=0;j<tiers.length-1;j++)for(let k=0;k<sectors;k++){
   const a=cut(j,k),b=cut(j,k+1),c=cut(j+1,k),d=cut(j+1,k+1)
   facet(a,c,b);facet(b,c,d)
 }
 for(const j of [0,tiers.length-1])for(let k=0;k<sectors;k++)
    facet(cut(j,k),cut(j,k+1),V(0,1.428,2.247+tiers[j][1]))
 const gem=new T.BufferGeometry()
 gem.setAttribute('position',new T.Float32BufferAttribute(facets,3))
 gem.setIndex(indices);gem.computeVertexNormals()
 add(gem,3)
 // The six gold claws turn over the girdle, each tied into the back plate.
 for(let i=0;i<6;i++){
   const a=tau*(i+.5)/6
   const claw=t=>V((.238-.066*t**2)*sin(a),1.428+(.39-.098*t**2)*cos(a),2.186+.128*sin(1.46*t))
   wire(1,15,claw,t=>.018+.004*sin(PI*t),10)
   ball(1,claw(1),.018)
 }
 for(let j=0;j<2;j++)wire(1,288,t=>{
   const a=t*tau,b=a*38+j*PI
   return V((.303+.009*cos(b))*sin(a),1.428+(.499+.009*cos(b))*cos(a),2.207+.008*sin(b))
 },.007)
 for(let i=0;i<30;i++)ball(1,V(.273*sin(i*tau/30),1.428+.441*cos(i*tau/30),2.193),i%5?.021:.044)
 wire(1,10,t=>V(0,.848+t*.27,2.196),.023)
 // A small polished pear with a rolled collar below the central ruby.
 surface(1,preview?24:48,28,(u,t)=>{
   const a=tau*u,r=.055*sin(PI*t)**.63*(1.32-.79*t)*(1+.049*cos(9*a))
   return V(r*sin(a),.766+.202*t,2.225+r*cos(a))
 })
 ring(1,V(0,.929,2.225),.044,.009,1,[PI/2,0,0])
 // Catenaries between alternate spines. Stagger the beads against each nested arc.
 for(let i=-16;i<16;i+=2){
  const angle=i*tau/56
  for(let j=0;j<2;j++){
   const z=.16+j*.026
   const arc=t=>{
     let a=angle+tau/28*t
     return polar(a,3.95+.39*cos(a*8)*.46+.45*max(0,cos(a))**4+.32*j-(.343+.106*j)*4*t*(1-t),z+.044*sin(PI*t))
   }
   wire(1,26,arc,.011)
   for(let k=0;k<14;k++)ball(k%4?1:3,arc(k/14),k%4?.016:.032)
   ball(1,arc(0),.069,.072,.17)
   if(i===14)ball(1,arc(1),.069,.072,.17)
  }
 }
 parent=scene
 // Fractured outcrops stand in groups on the outer shelf.
 for(let i=0;i<46;i++){
   let a=tau*(i+.4*random())/46,d=26+random()*33,h=1+random()**2*6.1
   if(cos(a)>.36)d+=9
   for(let k=0;k<9;k++){
     const x=d*sin(a)+(random()-.5)*7,z=d*cos(a)+(random()-.5)*7
     const r=.51+random()*2.3,l=h*(.24+random()*.76),sl=.48-random()*.84
     // Closed, tapered columns. Construct horizontal sections first and
     // shear the entire rock once so that adjacent strata cannot fold over.
     const tilt=.137*sin(x*4.7),dip=.11*cos(z*2.1),lean=sl*.48
     const sides=5+(k%3),base=1.45,shoulder=.795+.095*sin(x+z)
     surface(6,preview?19:26,preview?21:35,(u,t)=>{
       const b=tau*u,dx=sin(b),dz=cos(b)
       const y=min(1,t/.95)
       const cap=step(shoulder,1,t)
       const face=cos(PI/sides)/cos(Math.atan2(sin(sides*b+x),cos(sides*b+x))/sides)
       const strata=sin(tau*(t*2.47+.118*dx+.091*dz+sin(z)))
       const grain=noise(x+dx*1.86,z+dz*1.86,2.61*t)
       const chisels=.053*noise(dx*4+x,dz*4+z,t*5.1)
       const mass=1-.273*t+.048*strata+.117*grain+chisels+.079*sin(3*b+x)
       const rad=r*face*mass*(1-.68*cap)*(1-step(.958,1,t))*step(0,.062,t)
       const height=-base+y*(l+base)
       const localX=dx*rad,localZ=dz*rad
       const Y=height+tilt*localX+dip*localZ
       return V(x+localX+lean*(Y+base),Y,z+localZ)
     })
   }
 }
 const N=preview?326:894
 surface(5,N,N,(u,v)=>{
   const warp=t=>{let x=t*2-1;return x*11+pow(x,9)*103}
   let x=warp(u),z=warp(v)
   const y=.071*noise(x*.397,z*.48,0)+.023*noise(x*1.04,z*1.41,6)+.02*noise(x*2,z*3.4,51)+.013*noise(x*6,z*8,2)+.011*noise(x*13,z*12,3)
   return V(x,y,z)
 },false)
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
