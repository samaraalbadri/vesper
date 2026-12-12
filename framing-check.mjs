import {orbitShot,worldTime,orbitDuration} from './orbit.mjs'
import * as T from 'three'
import {readFileSync} from 'node:fs'
const demo=readFileSync('demo.mjs','utf8')
const html=readFileSync('index.html','utf8')
// Exercise the same frustum and camera functions shipped to the viewer.
const fitText=html.slice(html.indexOf('function frameSlope('),html.indexOf('function build()'))
const fit=new Function('camera','phase','base','T','bounds','orbit','const {sin,cos,min,max,abs}=Math;'+fitText+';return frameSlope(camera,phase,base)')
const pose=new Function('t',demo.slice(demo.indexOf('const {sin'),demo.indexOf('mkdirSync(\'renders'))+'\nreturn camera(t)')
const {sin,cos,sqrt,PI,max,abs}=Math
const bounds=new Float32Array(readFileSync('.cache/bounds').buffer)
const corners=[]
for(let i=0;i<bounds.length;i+=6)for(let k=0;k<8;k++){
  corners.push(bounds[i+(k&1?3:0)],bounds[i+1+(k&2?3:0)],bounds[i+2+(k&4?3:0)])
}
const a=Float32Array.from(corners)
function check(mode,aspect,count){
 let mx=0,my=0,inspected=0,worst=0
 for(let i=0;i<count;i++){
   const seconds=i*orbitDuration/count
   const t=(mode==='tour'||mode==='guided')?worldTime(seconds)*PI/8:i/count*2*PI
   const angle=.16*sin(t)+.036*sin(t*2)
   const lift=.115+.114*sin(t*2)+.029*sin(3*t)
   let target; const cam=new T.PerspectiveCamera(30.4,aspect,.04,220)
   if(mode==='tour'||mode==='guided'){
    const shot=orbitShot(seconds,aspect)
    cam.position.fromArray(shot)
    const aim=new T.Vector3().fromArray(shot,3)
    cam.lookAt(aim)
    if(mode==='guided')target=aim
    cam.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(shot[6]*PI/360)*max(1,1.245/aspect)))
   }else if(mode==='demo'){
    const s=i/24
    if(s>=4.5&&s<12.5)continue
    const p=pose(s)
    cam.position.fromArray(p)
    cam.lookAt(new T.Vector3().fromArray(p,3))
    cam.fov=p[6]
   }else{
    const az=t,r=17.98,h=r*cos(Number(mode))
    const radius=sqrt(r*r-h*h)
    const center=aspect<1.15?0:-.34
    cam.position.set(radius*sin(az)+center,3.12+h,radius*cos(az))
    target=new T.Vector3(center,3.12,0);cam.lookAt(target)
    cam.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(30.4*PI/360)*max(1,1.245/aspect)))
   }
   cam.updateMatrixWorld()
   if(target)cam.fov=360/PI*Math.atan(fit(cam,t,Math.tan(cam.fov*PI/360),T,bounds,{target}))
   cam.updateProjectionMatrix()
   const model=new T.Matrix4().makeRotationY(-angle).setPosition(0,lift,0)
   const m=cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).multiply(model).elements
   for(let j=0;j<a.length;j+=3){
     let x=a[j],y=a[j+1],z=a[j+2]
     let w=m[3]*x+m[7]*y+m[11]*z+m[15]
     const u=abs(m[0]*x+m[4]*y+m[8]*z+m[12])/w
     const v=abs(m[1]*x+m[5]*y+m[9]*z+m[13])/w
     if(max(u,v)>max(mx,my))worst=i
     mx=max(mx,u);my=max(my,v)
   }
   if(!Number.isFinite(mx+my)||mx>=1||my>=1)throw Error('Outside frustum at '+mode+' '+i)
   inspected++
 }
 console.log(mode,aspect,inspected,mx.toFixed(4),my.toFixed(4),'at',worst)
}
// The position, aim and first derivative must agree on both sides of the cut.
for(const aspect of [390/844,1.2,1.5,16/9]){
 for(const dt of [0,-.001,.001]){
   const first=orbitShot(dt,aspect),last=orbitShot(orbitDuration+dt,aspect)
   if(first.some((v,i)=>abs(v-last[i])>1e-8))throw Error('Orbit does not loop')
 }
}
if(worldTime(0)!==worldTime(orbitDuration))throw Error('Motion does not loop')
check('demo',1.5,480)
check('tour',1.5,orbitDuration*24)
for(const ar of [390/844,1.2,1.5,16/9])check('guided',ar,orbitDuration*24)
for(const el of [.07,.55,1,1.4,1.65])check(el,1.2,72)


// Include the oval, braid, bottom pear and retaining hardware in one
// conservative local box. Test the initial J camera at both aspect extremes
// and every combination of the limiting orbit angles at the closest zoom.
function checkSetting(aspect){
 let extent=0, tested=0
 const eye=new T.PerspectiveCamera(30.4,aspect,.04,220)
 eye.fov=360/PI*Math.atan(Math.tan(30.4*PI/360)*max(1,1.245/aspect))
 eye.updateProjectionMatrix()
 const offsets=[new T.Vector3(.64,.89,3.385)]
 const closest=Number(html.match(/mode==='jewel'\)\{\s*orbit.minDistance=([.0-9]+)/)[1])
 for(const a of [-.98,0,.98])for(const b of [.86,PI/2,1.78])
   offsets.push(new T.Vector3().setFromSphericalCoords(closest,b,a))
 for(let i=0;i<384;i++){
   const t=i*2*PI/384,yaw=.16*sin(t)+.036*sin(t*2)
   const heave=.115+.114*sin(2*t)+.029*sin(3*t)
   const head=new T.Matrix4().makeRotationY(-yaw).setPosition(0,heave,0)
   const target=new T.Vector3(0,3.82,1.835).applyMatrix4(head)
   head.multiply(new T.Matrix4().makeRotationX(-.304).setPosition(0,1.876,0))
   for(const offset of offsets){
     eye.position.copy(target).add(offset);eye.lookAt(target);eye.updateMatrixWorld()
     for(const x of [-.334,.334])for(const y of [.769,1.974])for(const z of [2.27,2.522]){
       const p=new T.Vector3(x,y,z).applyMatrix4(head).project(eye)
       extent=max(extent,abs(p.x),abs(p.y));tested++
       if(!Number.isFinite(extent)||abs(p.z)>1)throw Error('Invalid depth or projection')
     }
   }
 }
 console.log('J',aspect,tested,extent.toFixed(4))
 if(extent>=1)throw Error('Setting would crop at aspect '+aspect)
}
for(const ar of [390/844,1.2,1.5,16/9])checkSetting(ar)
