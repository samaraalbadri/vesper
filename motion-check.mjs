import {orbitShot,orbitDuration,worldTime} from './orbit.mjs'
import {sculpt} from './sculpt.mjs'
import * as T from 'three'
import fs from 'node:fs'
const {sin,cos,hypot,abs,exp,PI,min,max,floor}=Math
const bounds=new Float32Array(fs.readFileSync('.cache/bounds').buffer)
function check(live){
 const scene=sculpt(live)
 const sea=scene.children.find(o=>o.material?.userData.id===5).geometry.attributes.position
 const n=Math.round(Math.sqrt(sea.count))
 // A wave height at every vertex of the real, nonuniform grid. Interpolate
 // either face of the cell with the same diagonal used in sculpt.mjs.
 function sample(i,t){
  const x=sea.getX(i),z=sea.getZ(i),r=hypot(x,z),s=max(0,min(1,(r-1.41)/1.75))
  return sea.getY(i)+s*s*(3-2*s)*(.072*sin(1.83*x+1.29*z-7*t)+.042*sin(-2.9*x+2.13*z-10*t)+.046*exp(-.16*abs(r-3))*sin(6.45*r-14*t)+.018*sin(3.1*x+8.2*z-17*t))
 }
 function index(x){
  let i=0,j=n-1
  while(j-i>1){let mid=(i+j)>>1;if(sea.getX(mid)<=x)i=mid;else j=mid}
  return i+(x-sea.getX(i))/(sea.getX(i+1)-sea.getX(i))
 }
 function level(x,z,t){
  const a=index(x),b=index(z),u=a-floor(a),v=b-floor(b),i=floor(a)+n*floor(b)
  return u+v<1?(1-u-v)*sample(i,t)+u*sample(i+1,t)+v*sample(i+n,t):
   (u+v-1)*sample(i+n+1,t)+(1-u)*sample(i+n,t)+(1-v)*sample(i+1,t)
 }
 // Inspect both buried rings on each caldera and every collapsed base
 // around the lake. Use a trough bound that covers every wave phase.
 const rocks=scene.children.slice(1,scene.children.findIndex(o=>o.material?.userData.id===5))
 const rims=rocks.filter(o=>o.name==='Caldera rim')
 const falls=rocks.filter(o=>o.name==='Spillway')
 if(rims.length!==2||falls.length!==3)throw Error('Missing rim or spillway')
 const trough=-(.071+.023+.02+.013+.011+.072+.042+.046+.018)
 let clearance=Infinity,innerRadius=Infinity
 for(const rock of rocks){
   const vertices=rock.geometry.attributes.position
   const stride=rock.geometry.index.getX(2)
   if(stride<3||vertices.count%stride!==0)throw Error('Invalid radial grid')
   for(let i=0;i<vertices.count;i++){
     const r=hypot(vertices.getX(i),vertices.getZ(i))
     innerRadius=min(innerRadius,r)
     const y=vertices.getY(i)
     if(!Number.isFinite(r+y))throw Error('Invalid rock vertex')
     if(i<stride||(rims.includes(rock)&&i>=vertices.count-stride))
       clearance=min(clearance,trough-y)
   }
 }
 if(clearance<=0)throw Error('Exposed edge at low tide')
 console.log({rocks:rocks.length,clearance,innerRadius})
 // Both sides of the moving wash must end below the local tide.
 const sheets=scene.children.filter(o=>o.name==='Wave run-up')
 const spray=scene.children.filter(o=>o.name==='Spatter')
 if(!sheets.length||!spray.length)throw Error('Missing bank interaction')
 let depth=Infinity
 for(const sheet of sheets){
   const g=sheet.geometry,p=g.attributes.position,stride=g.index.getX(2)
   for(let i=0;i<stride;i++)depth=min(depth,-p.getY(i),-p.getY(p.count-stride+i))
 }
 // Bound the top of the fastest drop at the repeat point, even with
 // the launch at maximum swell and landing at the deepest trough.
 const age=16/14,speed=2.79*(.51+.69*1.48)
 const endHeight=-trough-.041+speed*age-4.905*age*age+.012*(1+.18*9.81*age)
 if(!(depth>.06&&endHeight<trough))throw Error('Exposed splash edge or spray reset')
 console.log({sheets:sheets.length,droplets:spray.length,depth,endHeight})
 // Track three adjacent longitudinal edges on each flared spillway.
 // Interpolate the crossing with the animated tide and verify it stays
 // inside the common pool field, including the orbit wrap.
 const channels=[[-2.154,29],[-.36,32],[1.76,30]]
 const frames=orbitDuration*24
 for(const [k,fall] of falls.entries()){
   const [a,d]=channels[k]
   const p=fall.geometry.attributes.position
   const stride=fall.geometry.index.getX(2)
   let furthest=0
   for(let offset=-1;offset<=1;offset++){
     const start=Math.round(stride*.5)+offset
     for(let i=0;i<=frames;i++){
       const t=worldTime(i/24)*PI/8
       const gap=j=>p.getY(j)-level(p.getX(j),p.getZ(j),t)
       let high=start+stride
       while(high<p.count&&gap(high)<0)high+=stride
       if(high>=p.count||gap(start)>=0)throw Error('Lost wave contact at spillway '+k)
       const low=high-stride
       const fraction=gap(low)/(gap(low)-gap(high))
       const x=p.getX(low)+(p.getX(high)-p.getX(low))*fraction
       const z=p.getZ(low)+(p.getZ(high)-p.getZ(low))*fraction
       furthest=max(furthest,hypot(x-(d-4.18)*sin(a),z-(d-4.18)*cos(a)))
     }
   }
   if(!Number.isFinite(furthest)||furthest>=1)throw Error('Flow outside pool at spillway '+k)
   console.log('Maximum distance to impact center',k,furthest)
 }
 const drops=scene.children[0].children.filter(o=>o.material.userData.id===3&&abs(o.position.x)>2.45&&abs(o.scale.y-.096)<.0001)
 if(drops.length!==14)throw Error('Unexpected pendant count '+drops.length)
 const pts=drops.flatMap(o=>{
  const p=o.geometry.attributes.position
  return Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))
 })
 let least=Infinity, extentX=0,extentY=0
 for(let frame=0;frame<frames;frame++){
  const t=worldTime(frame/24)*PI/8,angle=.16*sin(t)+.036*sin(2*t),lift=.115+.114*sin(t*2)+.029*sin(3*t)
  for(let p of pts){
   let x=p.x*cos(angle)-p.z*sin(angle),z=p.x*sin(angle)+p.z*cos(angle)
   least=min(least,p.y+lift-level(x,z,t))
  }
  const shot=orbitShot(frame/24)
  const eye=new T.PerspectiveCamera(shot[6],1.5,.04,220)
  if(hypot(shot[0],shot[2])>=innerRadius)throw Error("Camera entered the shore")
  eye.position.fromArray(shot)
  eye.lookAt(new T.Vector3().fromArray(shot,3));eye.updateMatrixWorld()
  const model=new T.Matrix4().makeRotationY(-angle).setPosition(0,lift,0)
  const m=eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse).multiply(model).elements
  for(let i=0;i<bounds.length;i+=6){
   for(let k=0;k<8;k++){
    const x=bounds[i+(k&1?3:0)],y=bounds[i+(k&2?4:1)],z=bounds[i+(k&4?5:2)]
    let w=m[3]*x+m[7]*y+m[11]*z+m[15]
    extentX=max(extentX,abs(m[0]*x+m[4]*y+m[8]*z+m[12])/w)
    extentY=max(extentY,abs(m[1]*x+m[5]*y+m[9]*z+m[13])/w)
   }
  }
 }
 console.log({live,frames,pendants:drops.length,vertices:pts.length,minimumClearance:least,extentX,extentY})
 if(!Number.isFinite(least+extentX+extentY)||least<=0||extentX>=1||extentY>=1)process.exitCode=1
}
check(true);check(false)
