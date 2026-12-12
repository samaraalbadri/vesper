import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import {orbitDuration as duration,orbitShot,worldTime} from './orbit.mjs'
const fps=24,preview=process.argv.includes('--preview')
const width=preview?600:1620,height=preview?400:1080
mkdirSync('renders',{recursive:true})
const trace=spawn('.cache/trace',[],{stdio:['pipe','pipe','inherit']})
const frames=preview?Array.from({length:20},(_,i)=>i*1.5):Array.from({length:duration*fps},(_,i)=>i/fps)
const args=['-y','-v','error','-f','rawvideo','-pix_fmt','rgba','-s',width+'x'+height,'-r',String(fps),'-i','-']
if(preview)args.push('-vf','scale=342:228,tile=4x5','-frames:v','1','.cache/orbit-shots.jpg')
else {
 // Each 16-second recording plays twice at 16/15 speed, matching the waves.
 for(const name of ['water','fire','deep'])args.push('-stream_loop','1','-i','audio/'+name+'.wav')
 const filters=[1,2,3].map(i=>'['+i+':a]asetrate=51200,aresample=48000[a'+i+']')
 args.push('-filter_complex',filters.join(';')+';[a1][a2][a3]amix=inputs=3:normalize=0,volume=1.18,alimiter=limit=0.73:attack=5:release=95:level=0:latency=1[mix]',
 '-map','0:v','-map','[mix]','-c:a','aac','-b:a','256k',
 '-vf','scale=out_color_matrix=bt709,format=yuv420p,hqdn3d=2:2:3:3','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
 '-c:v','libx264','-preset','fast','-crf','16','-movflags','+faststart','renders/Vesper-30s.mp4')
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
for(const t of frames) trace.stdin.write([width,height,preview?5:16,'-',...orbitShot(t),worldTime(t)].join(' ')+'\n')
trace.stdin.end()
if((await finished).some(([code])=>code)||bytes!==frames.length*width*height*4)throw Error('Incomplete render')
