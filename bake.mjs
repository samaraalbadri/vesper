import {sculpt} from './sculpt.mjs'
import * as fs from 'node:fs'
import * as T from 'three'
const live=process.argv.includes("--live")
const scene=sculpt(live)
let nv=0,ni=0
scene.traverse(o=>{if(o.isMesh){nv+=o.geometry.attributes.position.count;ni+=o.geometry.index.count}})
const data=new Float32Array(nv*8),ix=new Uint32Array(ni)
let offset=0,index=0
scene.traverse(o=>{
 if(!o.isMesh)return
 let g=o.geometry,nmat=new T.Matrix3().getNormalMatrix(o.matrixWorld),v=new T.Vector3()
 for(let i of g.index.array)ix[index++]=offset+i
 for(let i=0;i<g.attributes.position.count;i++){
   const k=8*offset++
   v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(o.matrixWorld).toArray(data,k)
   data[k+3]=o.material.userData.id
   v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(nmat).toArray(data,k+4)
   if(o.parent===scene && o.material.userData.id===4){
     data[k+7]=o.position.y+1
   }
 }
})
if(!data.every(Number.isFinite))throw Error('Non-finite vertex')
const file=fs.openSync(live?'.cache/live':'.cache/world','w')
for(let buf of [new Uint32Array([nv,ni/3]),data,ix])fs.writeSync(file,buf)
fs.closeSync(file)
console.log(nv,'vertices',ni/3,'triangles')

// Conservative envelopes of the visible sculpt only. Compress vertex
// positions into occupied 15 cm cells for view-dependent lens fitting.
const bins=new Map()
let count=scene.children[0].children.reduce((n,o)=>n+o.geometry.attributes.position.count,0)
for(let i=0;i<count;i++){
 let x=data[8*i],y=data[8*i+1],z=data[8*i+2]
 if(y<-.18)continue
 let k=Math.floor(6*x)+128*(Math.floor(6*y)+128*Math.floor(6*z))
 let a=bins.get(k)
 if(!a)bins.set(k,[x,y,z,x,y,z])
 else{
  a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.min(a[2],z)
  a[3]=Math.max(a[3],x);a[4]=Math.max(a[4],y);a[5]=Math.max(a[5],z)
 }
}
if(!live)fs.writeFileSync('.cache/bounds',new Float32Array([...bins.values()].flat()))
