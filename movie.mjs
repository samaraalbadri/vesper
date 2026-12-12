import {soundtrack} from './soundtrack.mjs'
import {spawn} from 'node:child_process'
import * as T from 'three'
const fps=24, width=1620, height=1080
const out=spawn('ffmpeg',['-nostdin','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',width+'x'+height,'-r',String(fps),'-i','-',...soundtrack,'-vf','scale=out_color_matrix=bt709,format=yuv420p,hqdn3d=2:2:3:3','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','fast','-crf','15','-movflags','+faststart','renders/Vesper.mp4'],{stdio:['pipe','inherit','inherit']})
const trace=spawn('.cache/trace',[],{stdio:['pipe','pipe','inherit']})
trace.stdout.pipe(out.stdin)
let count=0
trace.stdout.on('data',chunk=>{
 let prev=count;count+=chunk.length
 if(Math.floor(prev/(width*height*4*fps))!==Math.floor(count/(width*height*4*fps)))console.log(count/(width*height*4*fps),'s')
})
for(let i=0;i<16*fps;i++){
 const time=i/fps, phase=time*Math.PI/8, target=new T.Vector3(-.34,3.12,0)
 const pos=new T.Vector3(7.2,4.15,16.3).sub(target)
 pos.applyAxisAngle(new T.Vector3(0,1,0),.275*Math.sin(phase))
 pos.y+=1.16*Math.sin(phase*2)
 pos.setLength(17.98+.58*(1-Math.cos(phase))).add(target)
 trace.stdin.write([width,height,16,'-',...pos.toArray(),...target.toArray(),30.4,.019,time].join(' ')+'\n')
}
trace.stdin.end()
out.on('exit',code=>{if(code||count!==width*height*4*fps*16)process.exitCode=1})
