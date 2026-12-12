// One continuous camera move for the native film and both live viewers.
// Two laps of the physical simulation take place during one camera orbit.
export const orbitDuration=30
export const worldTime=seconds=>seconds*32/orbitDuration%16
export function orbitShot(seconds,aspect=1.5){
 const q=seconds*(2*Math.PI/orbitDuration)
 const {sin,cos,sqrt}=Math
 // Slow slightly over the face. Rise over the shoulders for the rear
 // reveal, then descend to let foreground waves sweep across the return.
 const angle=.405+q-.13*sin(2*q)-.085*sin(q)
 const rise=1.03+1.56*sin(2*q)+1.14*(1-cos(q))+.36*sin(q)
 const distance=18.12+.54*(1-cos(q))+.47*(1-cos(2*q))
 const r=sqrt(distance*distance-rise*rise)
 const shift=aspect<1.15?0:-.31*cos(q)
 const tx=shift*cos(angle),tz=-shift*sin(angle)
 return [tx+r*sin(angle),3.12+rise,tz+r*cos(angle),tx,3.12,tz,30.7,.037]
}

// Native scrolling steers the same camera as the film. The world clock
// stays independent, so reversing the camera never reverses the fire.
export function createTour(camera,orbit,invalidate){
 let active=false,dragging=false,manual=false,journey=0,pending=0
 let lastFrame=0,lastScroll=-Infinity,scrollPosition=0,entry=null
 const pageFraction=()=>Math.max(0,Math.min(1,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)))
 const wrap=t=>((t%orbitDuration)+orbitDuration)%orbitDuration
 const clamp=t=>Math.max(0,Math.min(1,t))
 const ease=t=>clamp(t)**2*(3-2*clamp(t))
 function enter(enabled,seconds){
   active=enabled
   journey=seconds
   manual=false;entry=null;pending=0;lastFrame=0;lastScroll=-Infinity
   document.documentElement.classList.toggle('touring',enabled)
   orbit.enableZoom=!enabled
   orbit.domElement.style.touchAction=enabled?'pan-y':'none'
   if(enabled&&seconds===0)scrollTo(0,0)
   scrollPosition=pageFraction()
 }
 function leavePath(){
   manual=true
   entry=null
   pending=0
 }
 // A click can unlock sound without cancelling the running shot.
 orbit.addEventListener('start',()=>{dragging=true})
 orbit.addEventListener('end',()=>{dragging=false})
 orbit.addEventListener('change',()=>{if(active&&dragging)leavePath()})
 addEventListener('resize',()=>{scrollPosition=pageFraction()})
 addEventListener('scroll',()=>{
   if(!active)return
   const next=pageFraction(),delta=next-scrollPosition
   scrollPosition=next
   if(!delta)return
   if(manual){
     // Invert the monotonic azimuth curve to rejoin at the dragged angle.
     const pos=camera.position.clone().sub(orbit.target)
     const bearing=Math.atan2(pos.x,pos.z)
     let q=bearing-.405
     for(let i=0;i<10;i++)q=bearing-.405+.13*Math.sin(2*q)+.085*Math.sin(q)
     journey=wrap(q*orbitDuration/(2*Math.PI))
     entry={target:orbit.target.clone(),rise:pos.y,distance:pos.length(),start:performance.now()}
     manual=false
   }
   pending+=delta*orbitDuration
   lastScroll=performance.now()
   invalidate()
 },{passive:true})
 function update(seconds,now=performance.now()){
   if(!active||manual)return false
   const dt=lastFrame?Math.min(.1,(now-lastFrame)*.001):0
   lastFrame=now
   const drift=Math.max(-dt*9,Math.min(dt*9,pending*(1-Math.exp(-dt*9))))
   pending-=drift
   if(Math.abs(pending)<.0005)pending=0
   // Let long scrolls settle before resuming, including a jump to End.
   if(Math.abs(pending)>.025)lastScroll=now
   journey=wrap(journey+drift+seconds*ease((now-lastScroll-1600)/800))
   const shot=orbitShot(journey,camera.aspect)
   orbit.target.fromArray(shot,3)
   camera.position.fromArray(shot)
   if(entry){
     const weight=1-ease((now-entry.start)/610)
     const pos=camera.position.sub(orbit.target)
     const distance=pos.length()*(1-weight)+entry.distance*weight
     const rise=pos.y*(1-weight)+entry.rise*weight
     const scale=Math.sqrt(Math.max(0,distance*distance-rise*rise))/Math.hypot(pos.x,pos.z)
     orbit.target.lerp(entry.target,weight)
     pos.set(pos.x*scale,rise,pos.z*scale).add(orbit.target)
     if(!weight)entry=null
   }
   camera.lookAt(orbit.target)
   return true
 }
 return {enter,update,leavePath,get moving(){return !!(pending||entry)},get time(){return journey}}
}
