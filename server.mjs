// Only serve the viewer and its explicitly listed resources on loopback.
// Separate acceleration structures for live animation and accumulated stills.
import http from 'node:http'
import { spawn } from 'node:child_process'
import { readFile, unlink } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname,resolve } from 'node:path'
const build=dirname(fileURLToPath(import.meta.resolve('three')))
const port=Number(process.env.PORT||4178)
const files={
 '/orbit.mjs':'orbit.mjs','/sound.mjs':'sound.mjs',
 '/audio/water.wav':'audio/water.wav','/audio/fire.wav':'audio/fire.wav','/audio/deep.wav':'audio/deep.wav',
 '/bounds':'.cache/bounds','/world':'.cache/world','/':'viewer.html','/three.js':resolve(build,'three.module.js'),
 '/three.core.js':resolve(build,'three.core.js'),
 '/orbit.js':resolve(build,'../examples/jsm/controls/OrbitControls.js')
}
function backend(live){
 const engine=spawn('.cache/trace',[],{stdio:['pipe','pipe','inherit'],env:live?{...process.env,VESPER_LIVE:'1'}:process.env})
 const queue=[]
 let active,uid=0
 engine.on('exit',code=>{console.error('Metal renderer exited',code);process.exit(code||1)})
 function pump(){
   if(active)return
   while(queue.length){
     const job=queue.shift()
     if(job.res.destroyed)continue
     active=job
     engine.stdin.write(job.line+'\n')
     break
   }
 }
 engine.stdout.on('data',chunk=>{
   const job=active
   if(job.raw){
     job.received+=chunk.length
     if(!job.res.destroyed)job.res.write(chunk)
     if(job.received<job.bytes)return
     if(!job.res.destroyed)job.res.end()
     active=null;pump()
   }else{
     job.output+=chunk.toString()
     if(!job.output.endsWith('\n'))return
     active=null;pump()
     readFile(job.path).then(data=>job.res.end(data)).catch(()=>job.res.destroy()).finally(()=>unlink(job.path).catch(()=>{}))
   }
 })
 return (w,h,s,params,res)=>{
   if(queue.length>6)return res.writeHead(429).end()
   const raw=s<128,path=raw?'-':'.cache/frame-'+process.pid+'-'+uid++ +'.png'
   const bytes=w*h*4
   res.writeHead(200,{'Content-Type':raw?'application/octet-stream':'image/png','Cache-Control':'no-store',...(raw?{'Content-Length':bytes}:{})})
   queue.push({path,line:[w,h,s,path,...params].join(' '),raw,res,received:0,bytes,output:''});pump()
 }
}
const cinematic=backend(false),interactive=backend(true)
const server=http.createServer(async(req,res)=>{
 if(!['localhost:'+port,'127.0.0.1:'+port].includes(req.headers.host))return res.writeHead(403).end()
 if(req.method==='GET' && Object.hasOwn(files,req.url)){
   try{
     const contents=await readFile(files[req.url])
     res.writeHead(200,{'Content-Type':req.url.endsWith('.wav')?'audio/wav':req.url==='/world'?'application/octet-stream':req.url==='/'?'text/html':'text/javascript'})
     res.end(contents)
   }catch{res.writeHead(404).end()}
   return
 }
 if(req.url!='/frame'||req.method!=='POST'||req.headers['x-vesper']!=='1')return res.writeHead(404).end()
 let text=''
 for await(const chunk of req){text+=chunk;if(text.length>512)return res.writeHead(400).end()}
 const [w,h,s,...params]=text.split(',').map(Number)
 if(![w,h,s].every(Number.isInteger)||w<1||h<1||w>4096||h>4096||w*h>11000000||
 ![2,3,12,64,128].includes(s)||params.length!==9||!params.every(v=>Number.isFinite(v)&&Math.abs(v)<150)||
 params[6]<2||params[6]>110||params[7]<0||params[7]>.15)return res.writeHead(400).end()
 const send=s<12?interactive:cinematic
 send(w,h,s,params,res)
})
server.listen(port,'127.0.0.1',()=>console.log('Vesper  ·  http://127.0.0.1:'+port))
