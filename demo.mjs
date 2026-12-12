import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
const fps=24, duration=20, preview=process.argv.includes('--preview')
const width=preview?600:1620, height=preview?400:1080
const {sin,cos,PI}=Math
const sceneTime=t=>t*.8
function camera(t) {
 const phase=sceneTime(t)*PI/8
 const yaw=.16*sin(phase)+.036*sin(phase*2)
 const y=.115+.114*sin(phase*2)+.029*sin(3*phase)
 if(t>=4.5 && t<8) {
   const u=(t-4.5)/3.5
   const fall=u*u*(1.81-.81*u)
   const a=.57-.42*u-yaw
   const x=(.12+.84*fall)*cos(yaw)-1.88*sin(yaw), z=1.88*cos(yaw)+(.12+.84*fall)*sin(yaw)
   const r=4.28+.46*u
   return [x+r*sin(a),4.92-2.48*fall+y,z+r*cos(a),x,3.83-1.93*fall+y,z,24,.017]
 }
 if(t>=8 && t<12.5) {
   const u=(t-8)/4.5, a=.52-.64*u
   return [5.45*sin(a),.77+.89*u,2+5.45*cos(a),0,.45+.14*u,2.24,21,.026]
 }
 // The opening and ending share one moving shot across the loop seam.
 const s=t>12?t-20:t
 const a=.388+.105*s-.00033*s*s*s
 const r=18.35-.124*s
 return [r*sin(a)-.22,4.1+1.48*sin(.335*s),r*cos(a),-.22,3.12,0,30.7,.044]
}
mkdirSync('renders',{recursive:true})
const trace=spawn('.cache/trace',[],{stdio:['pipe','pipe','inherit']})
const frames=preview?[0,2.25,4.46,4.5,6.15,7.96,8,10,12.46,12.5,14.5,16.5,18,19.96]:Array.from({length:duration*fps},(_,i)=>i/fps)
const args=['-y','-v','error','-f','rawvideo','-pix_fmt','rgba','-s',width+'x'+height,'-r',String(fps),'-i','-']
if(preview)args.push('-vf','scale=384:256,tile=3x5','-frames:v','1','.cache/shots.jpg')
else {
 for(const name of ['water','fire','deep'])args.push('-i','audio/'+name+'.wav')
 const auto=(from,to)=>'between(t,'+from+','+to+')*min(1,min((t-'+from+')*4,('+to+'-t)*4))'
 const filters=[1,2,3].map((i)=>"["+i+":a]asetrate=38400,aresample=48000,volume='1+"+[.42,-.48,-.31][i-1]+'*'+auto(7.83,12.72)+'+'+[-.13,.2,.06][i-1]+'*'+auto(4.32,8.1)+"':eval=frame[a"+i+"]")
 args.push('-filter_complex',filters.join(';')+';[a1][a2][a3]amix=inputs=3:normalize=0,volume=1.18,alimiter=limit=0.73:attack=5:release=95:level=0:latency=1[mix]',
 '-map','0:v','-map','[mix]','-c:a','aac','-b:a','256k',
 '-vf','scale=out_color_matrix=bt709,format=yuv420p,hqdn3d=2:2:3:3','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
 '-c:v','libx264','-preset','fast','-crf','16','-movflags','+faststart','renders/Vesper-20s.mp4')
}
const out=spawn('ffmpeg',args,{stdio:['pipe','inherit','inherit']})
trace.stdout.pipe(out.stdin)
let bytes=0
trace.stdout.on('data',b=>{
 const old=bytes;bytes+=b.length
 const block=width*height*4*fps
 if(Math.floor(old/block)!==Math.floor(bytes/block))console.log(new Date().toISOString(),Math.floor(bytes/block),'s')
})
const finished=Promise.all([once(trace,'exit'),once(out,'exit')])
for(const t of frames) trace.stdin.write([width,height,preview?5:16,'-',...camera(t),sceneTime(t)].join(' ')+'\n')
trace.stdin.end()
if((await finished).some(([code])=>code)||bytes!==frames.length*width*height*4)throw Error('Incomplete render')
