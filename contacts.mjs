import {sculpt} from './sculpt.mjs'
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
// Exact mesh contact graph for the sculpt and all mounted hardware. A buried
// anchor counts only when its mesh crosses the surface of the socket.
const head=sculpt(process.argv.includes("--live")).children[0]
const nodes=head.children.map((o,i)=>{
 const g=o.geometry.applyMatrix4(o.matrixWorld)
 g.computeBoundingBox()
 return {i,g,box:g.boundingBox,links:[],id:o.material.userData.id}
})
const identity=new T.Matrix4()
for(let a of nodes)for(let b of nodes){
 if(b.i>=a.i)break
 if(!a.box.intersectsBox(b.box))continue
 for(let o of [a,b])o.g.boundsTree??=new MeshBVH(o.g)
 if(a.g.boundsTree.intersectsGeometry(b.g,identity)){a.links.push(b.i);b.links.push(a.i)}
}
const seen=new Set()
const components=[]
function visit(n,group){
 if(seen.has(n))return
 seen.add(n)
 group.push(n)
 for(let i of n.links)visit(nodes[i],group)
}
for(let n of nodes)if(!seen.has(n)){
 let group=[]
 visit(n,group);components.push(group)
}
console.log(nodes.length,'meshes',components.length,'groups')
for(let group of components.slice(0,22)){
 let n=group[0]
 console.log('count',group.length,n.i,n.id,n.box.getCenter(new T.Vector3()).toArray().map(v=>v.toFixed(3)).join(','), n.g.attributes.position.count)
}
for(let n of nodes)if(n.i<20)console.log(n.i,n.links.slice(0,9))
if(components.length!==1)process.exitCode=1
