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
 // Every basalt column must stay embedded even under the lowest trough.
 // Bound the displaced surface with the sum of the wave amplitudes.
 const columns=scene.children.slice(1,scene.children.findIndex(o=>o.material?.userData.id===5))
 if(columns.length!==414)throw Error('Unexpected column count')
 let clearance=Infinity
 for(const rock of columns){
   const vertices=rock.geometry.attributes.position
   const bottom=vertices.getY(0)
   if(!Number.isFinite(bottom))throw Error('Invalid rock base')
   clearance=min(clearance,-(.071+.023+.02+.013+.011+.072+.042+.046+.018)-bottom)
 }
 if(clearance<=0)throw Error('Column exposed below the waterline')
 console.log('Submerged rock bases',columns.length,'minimum depth bound',clearance)
 const drops=scene.children[0].children.filter(o=>o.material.userData.id===3&&abs(o.position.x)>2.45&&abs(o.scale.y-.096)<.0001)
 if(drops.length!==14)throw Error('Unexpected pendant count '+drops.length)
 const pts=drops.flatMap(o=>{
  const p=o.geometry.attributes.position
  return Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))
 })
 let least=Infinity, extentX=0,extentY=0
 const target=new T.Vector3(-.34,3.12,0)
 for(let frame=0;frame<384;frame++){
  const t=frame/384*PI*2,angle=.16*sin(t)+.036*sin(2*t),lift=.115+.114*sin(t*2)+.029*sin(3*t)
  for(let p of pts){
   let x=p.x*cos(angle)-p.z*sin(angle),z=p.x*sin(angle)+p.z*cos(angle)
   least=min(least,p.y+lift-level(x,z,t))
  }
  let eye=new T.PerspectiveCamera(30.4,1.5,.04,220)
  eye.position.set(7.2,4.15,16.3).sub(target).applyAxisAngle(new T.Vector3(0,1,0),.275*sin(t))
  eye.position.y+=1.16*sin(2*t);eye.position.setLength(17.98+.58*(1-cos(t))).add(target)
  eye.lookAt(target);eye.updateMatrixWorld()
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
 console.log({live,frames:384,pendants:drops.length,vertices:pts.length,minimumClearance:least,extentX,extentY})
 if(least<=0||extentX>=1||extentY>=1)process.exitCode=1
}
check(true);check(false)
