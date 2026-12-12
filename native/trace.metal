#include <metal_stdlib>
#include <metal_raytracing>
using namespace metal;
using namespace raytracing;
constant float PI=M_PI_F;
struct Vertex{float4 p,n;};
struct Frame{uint w,h,start,count;float4 eye,target;float time;uint realtime,water,side;};
inline float sq(float x){return x*x;}
inline uint hash(uint n){n ^=n>>16;n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;return n^(n>>16);}
inline float rnd(thread uint& n){n=1664525u*n+1013904223u;return float(hash(n))*2.32830643654e-10f;}
inline uint key(int3 p){return as_type<uint>(p.x)*17531u+as_type<uint>(p.y)*120391u+as_type<uint>(p.z)*293117u;}
inline float h1(uint n){return float(hash(n))*2.32830643654e-10f;}
inline float noise(float3 p){
 float3 x=fract(p);x=x*x*(3-2*x);
 uint k=key(int3(floor(p)));
 float4 a=float4(h1(k),h1(k+17531),h1(k+120391),h1(k+137922));
 k+=293117;
 float4 b=float4(h1(k),h1(k+17531),h1(k+120391),h1(k+137922));
 float4 c=mix(a,b,x.z);
 return mix(mix(c.x,c.y,x.x),mix(c.z,c.w,x.x),x.y);
}
__attribute__((noinline)) float fb(float3 p,int n=5){
 float sum=0,a=.53;
 for(int i=0;i<n;i++){sum+=a*noise(p);p=p.zxy*2.09+11.73;a*=.486;}
 return sum;
}
__attribute__((noinline)) float edge(float3 p){
 float a=12,b=12;
 int3 k=int3(floor(p));float3 f=fract(p);
 for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  int3 j=int3(x,y,z);uint h=key(k+j);
  float3 r=float3(j)-f+.12+.76*float3(h1(h),h1(h+57),h1(h+64));
  float d=dot(r,r);b=min(b,max(a,d));a=min(a,d);
 }
 return sqrt(b)-sqrt(a);
}
float3 frame(float3 n,float3 local){
 float3 u=normalize(cross(n,abs(n.y)>.98?float3(1,0,0):float3(0,1,0)));
 return local.x*u+local.y*cross(n,u)+local.z*n;
}
float3 polar(float a,float z){return float3(float2(cos(a),sin(a))*sqrt(saturate(1-z*z)),z);}
constant float3 sun=float3(-.607,.041,-.7936);
float2 turn(float2 p,float a){return float2(p.x*cos(a)-p.y*sin(a),p.y*cos(a)+p.x*sin(a));}
float lift(float t){return .115+.114*sin(t*2)+.029*sin(3*t);}
float yaw(float t){return .16*sin(t)+.036*sin(2*t);}
float3 wave(float2 p,float t){
 float r=length(p);
 float4 a=float4(dot(p,float2(1.83,1.29))-7*t,dot(p,float2(-2.9,2.13))-10*t,6.45*r-14*t,dot(p,float2(3.1,8.2))-17*t);
 float4 amp=float4(.072,.042,.046*exp(-.16*abs(r-3)),.018)*smoothstep(1.41,3.16,r);
 float4 g=amp*cos(a);
 float2 slope=g.x*float2(1.83,1.29)+g.y*float2(-2.9,2.13)+g.z*6.45*p/max(.01f,r)+g.w*float2(3.1,8.2);
 return float3(dot(amp,sin(a)),slope);
}
float surfaceY(float2 p,float phase,device const Vertex* sea,uint side);
float surge(float2 center,float t){
 float swell=sin(dot(center,float2(1.8f,2.3f))-7.f*t)+.68*sin(dot(center,float2(-3.8f,2.1f))-10.f*t);
 float beat=.5+.5*sin(dot(center,float2(3.11f,-1.48f))-13.f*t+.47*swell);
 return .28+.83*smoothstep(-.14,1.63f,swell)+.37*beat*beat;
}
// Preserve the rest pose. Every frame displaces the same indexed geometry
// before the Metal 4 acceleration structure is refit in place.
kernel void animate(device Vertex* live [[buffer(1)]],constant Frame& f [[buffer(3)]],device const Vertex* rest [[buffer(5)]],uint k [[thread_position_in_grid]]){
 Vertex v=rest[k];float t=f.time*(PI/8);
 if(v.n.w>0){
   float h=v.n.w-1;
   float phase=fract(h*.735+t*(2+floor(h*.89))/(2*PI));
   v.p.y+=phase*8-h;
   v.p.x+=sin(phase*7+h)*.41+.23*cos(h*97+3*t)+phase*2.19;
   v.p.z+=cos(phase*10-h*7)*.41;
   v.p.y+=.18*sin(h*44+3*t);
   v.n.w=max(.0001f,smoothstep(.015,.096,phase)*(1-smoothstep(.68,.99,phase)));v.p.xyz=mix(float3(v.p.x,phase*8+.18*sin(h*44+3*t),v.p.z),v.p.xyz,v.n.w);
 }else if(v.p.w<4.5){
   v.p.xz=turn(v.p.xz,yaw(t));v.n.xz=turn(v.n.xz,yaw(t));v.p.y+=lift(t);
 }else if(v.p.w==5){
   float3 w=wave(v.p.xz,t);
   v.p.y+=w.x;
   v.n.xyz=normalize(v.n.xyz+float3(-w.y,0,-w.z)*sign(v.n.y));
 }
 if(v.p.w==8.f){
   float energy=surge(v.p.xz,t);
   float local=v.p.y;
   v.p.y=surfaceY(v.p.xz,t,rest+f.water,f.side)+min(local,0.f)+max(local,0.f)*energy;
 }else if(v.p.w==9.f){
   float3 center=v.p.xyz-.01*v.n.xyz;
   float packedHeight=floor(center.y*4096.f+.5)/4096.f;
   float seed=fract(packedHeight);
   float heading=floor(packedHeight)/16.f-PI;
   float2 base=floor(center.xz*4096.f+.5)/4096.f;
   float period=14.f;
   float u=fract(t*period/(2.f*PI)+seed);
   float birth=t-u*2.f*PI/period;
   float force=surge(base,birth);
   float speed=(2.05f+.74*sin(seed*714.f))*(.51+.69*force);
   float age=u*16.f/period;
   float size=.003+.009*fract(seed*71.f);
   float2 slide=float2(sin(heading),cos(heading))*age*(.56+.87*fract(seed*13.f));
   v.p.xz=base+slide+v.n.xz*size;
   v.p.y=surfaceY(base,birth,rest+f.water,f.side)-.041+speed*age-4.905f*age*age+size*v.n.y*(1.f+.18*abs(speed-9.81f*age));
 }
 live[k]=v;
}
// World-space plumes. Bound each march to its hot vent, then integrate
// only as far as the closest solid. Two rising fields overlap at the seam.
constant float4 vents[]={
 float4(-5.3,0,2.8,1.62),float4(5.22,0,1.3,1.64),float4(-2.54,0,3.61,.77),
 float4(-6.44,0,-1.71,2.48),float4(4.56,0,-5.4,2.31),float4(7.81,0,-1.21,1.83),
 float4(-9.75,0,-6.21,3.13),float4(1.6,0,-10.4,2.68),float4(-5.84,0,-9.47,2.72)
};
__attribute__((noinline)) float3 flame(ray line,float dist,float t,float jitter){
 float3 rgb=0;
 for(int i=0;i<9;i++){
   float4 vent=vents[i];
   float s=vent.w;
   float3 center=vent.xyz+float3(.081,.47,.0)*s;
   float3 to=center-line.origin;
   float at=dot(to,line.direction);
   if(at<0||at-.84*s>dist)continue;
   float3 miss=to-at*line.direction;
   if(dot(miss,miss)>.62*s*s)continue;
   float2 flat=line.direction.xz;
   float2 offset=line.origin.xz-vent.xz;
   float den=max(dot(flat,flat),.00001f);
   float mid=-dot(offset,flat)/den;
   if(length(offset+flat*mid)>.64*s)continue;
   float near=max(at-.82*s,mid-.61*s/sqrt(den)),far=min(min(at+.82*s,mid+.61*s/sqrt(den)),dist);
   if(far<=near)continue;
   float heat=0,amount=0,smoke=0;
   float stepSize=(far-near)/18;
   float power=.93+.11*sin(9*t+i*7)+.103*sin(14*t+i*3);
   float phase=fract(t*4/(2*PI)+i*.173);
   float blend=smoothstep(0.f,1.f,abs(phase*2-1));
   for(int j=0;j<18;j++){
     float3 p=(line.origin+line.direction*(near+stepSize*(j+jitter))-vent.xyz)/s;
     float y=p.y/power;
     if(y<-.17||y>1.14)continue;
     p.x-=y*(.167+.12*sin(6*t+i+y*4));
     p.x-=.081*y*sin(15*y+i+10*t);
     float side=abs(p.x)-.104*smoothstep(.06,.52,y);
     p.x=mix(abs(p.x),side,smoothstep(.084,.39,y));
     float3 q=float3(p.x*5+i*33,log(1.25+max(y,-.125f)*3.3)*2.31,p.z*5.54);
     float3 a=q-float3(0,phase*6.2,0),b=q-float3(0,fract(phase+.5)*6.2,0);
     float d=mix(fb(a,4),fb(b,4),blend);
     float flicker=mix(noise(a*3.39+d),noise(b*3.39+d),blend);
     float value=(d-.46)*1.31+.294-length(p.xz)*1.46-y*.364+.107*(flicker-.5);
     float density=smoothstep(.048,.141,value);
     heat=max(heat,density*(.76+.28*flicker-.47*y));
     amount+=density*stepSize/s;
     smoke+=smoothstep(.44,.69,d)*smoothstep(.4,1.,y)*stepSize/s;
   }
   rgb+=float3(5.86,1.00*sq(heat),.151*sq(sq(heat)))*min(1.44f,amount*3.14)*heat+float3(.108,.029,.022)*smoke;
 }
 return rgb;
}

__attribute__((noinline)) float3 sky(float3 d,bool primary,float t){
 float y=max(.0f,d.y),r=length(d-sun);
 float band=exp(-7*y);
 float3 c=mix(float3(.032,.018,.052),float3(.96,.137,.036),band);
 c+=float3(.82,.154,.032)*exp(-3.8*r);
 if(primary){
   // Multiple turbulent layers, with the sunset extinguished below dense cloud.
   float3 q=float3(d.x*5,d.y*14,d.z*5)/(y+.29);
   q+=float3(2.42*sin(t),.33*sin(2*t),1.43*(cos(t)-1));
   float u=fb(q*.46,5);
   float f=fb(q+u*float3(3,1.6,1.2),8);
   float g=fb(q*2.13+f*1.2,6);
   float a=smoothstep(.277,.61,f+.35*(u-.5)+y*.77);
   float3 clouds=mix(float3(.312,.042,.029),float3(.014,.011,.023),smoothstep(.34,.65,f+.63*y+.32*(g-.46)));
   float3 fire=float3(1,.235,.05)*exp(-abs(f+.28*(g-.5)-.402)*31)*(.17+.91*band);
   c+=float3(3.2,1.26,.267)*exp(-12*r);
   c=mix(c,clouds+fire,a*(.984-.45*exp(-8*r)));
   float w=fb(q*3.73+1.3*g,5);
   float density=saturate((g*.62+w*.38-.45)*4.+y*.67);
   float light=fb(q*2.13+f*1.2+float3(-.06,.21,-.08),5);
   c=mix(c,float3(.029,.012,.026)+float3(.389,.059,.029)*saturate(1.-light*1.57),density*.55);
   c+=float3(26,12,3.1)*(1-smoothstep(.022,.023,r))*(1-.83*a);
   c+=float3(1.41,.339,.08)*exp(-33*y);
 }else{
   c*=.29;c+=float3(.232,.254,.399)*max(0.f,d.y);
 }
 return c;
}
// World-space spillway. The channel is cut into the basalt surface itself.
// Flow phase increases down the bank, with a dark skin along the edges.
__attribute__((noinline)) float3 cascade(float3 p,float a,float d,float h,float clock){
 float2 axis=float2(sin(a),cos(a));
 float z=dot(p.xz,axis)-d;
 float x=dot(p.xz,float2(axis.y,-axis.x));
 if(abs(x)>4.8f||z>1.f||z< -7.f)return float3(0.f);
 float v=h-p.y;
 float veil=fb(p*float3(4.8f,1.7f,4.8f),4);
 float bank=x+.145*sin(v*1.53f+a)+.22*sin(.72*v)+.29*(veil-.46);
 float w=.233+.045*cos(v*1.22f)+.31*exp(-abs(p.y)*2.f)+.22*exp(-abs(v)*2.f);
 float pulse=clock*18.f-v*5.3f;
 float hot=.44+.16*cos(pulse+bank*8.f)+.4*noise(float3(x*6.f,p.y*1.64f+2.f*sin(clock*3.f),cos(clock*3.f)));
 float lip=(1.f-smoothstep(.1,.86,z))*smoothstep(-7.f,-6.f,z);
 float split=min(abs(bank),abs(bank+.64+.134*sin(v*2.41f)) * 2.25f);
 if(a>0.f)split=abs(bank-.31*sin(v*1.02f)) * 1.71f;
 if(a<0.f&&a> -1.f)split=min(split,1.68f*abs(bank-.74-.11*sin(v*2.f)));
 float skin=1.f-smoothstep(w*.51,w*1.38f,split+.066*sin(24.f*x+pulse));
 float streak=pow(abs(sin(bank*8.f+.51*sin(pulse))),4.f);
 float crust=smoothstep(.27,.68,veil+.125*sin(pulse+2.3f*veil+4.f*bank));
 float core=skin*(.21+.95*hot)*(.98-.84*streak)*(.17+1.21f*crust);
 // Coherent ribbons of cooling skin carried down the channel.
 float threadHeat=fb(float3(bank*23.f+.87*veil,1.57f*sin(.83*v-clock*6.f),cos(.83*v-clock*6.f)+v*.42),3);
 core*=.49+.82*smoothstep(.23,.67,threadHeat+.14*veil);
 return lip*(float3(4.1f,.64,.042)*core+float3(1.02f,.056,.007)*exp(-3.65f*split)*(.29+veil)+float3(.56,.36,.072)*core*core);
}
// Radiating melt channels follow sloping stone. Select the summit in this
// sector, then branch the flow down either side of the same ridge.
__attribute__((noinline)) float3 mountainFire(float3 p,float clock){
 float3 peak=p.x<0.f?(p.z< -63.f?float3(-15.21f,20.13f,-86.95f):p.z<0.f?float3(-78.88f,27.87f,-41.22f):
   p.z<43.f?float3(-87.60f,20.55f,16.79f):float3(-57.08f,26.18f,69.44f)):
   (p.z< -61.f?float3(44.38f,26.34f,-77.14f):p.z<0.f?float3(81.26f,18.50f,-39.76f):
   p.z<58.f?float3(83.96f,30.23f,31.67f):float3(40.33f,22.84f,79.73f));
 float2 offset=p.xz-peak.xz;
 float r=length(offset),drop=max(0.f,peak.y-p.y);
 float heat=(1.f-smoothstep(6.f,17.f,r))*(1.f-smoothstep(.34,.91,drop/peak.y));
 if(heat<.001)return float3(0.f);
 float2 dir=offset/max(.035,r);
 float warp=fb(p*.57,4)-.44;
 float2 axis=normalize(peak.xz);
 float gully=dot(offset,float2(axis.y,-axis.x))+.72*warp+.36*sin(drop*1.2f);
 float asym=sin(peak.x*.63);
 float rivuletA=abs(gully-(.23+.16*asym)*drop-.41*sin(.84*drop+asym));
 float rivuletB=abs(gully+(.16-.27*asym)*drop+.83*sin(drop*.37)+.64*warp);
 float across=dot(dir,float2(.89,.456))+.29*warp;
 float f=min(abs(across-.38),min(abs(across+.57),abs(across-.02-.023*drop)));
 float seam=min(min(rivuletA,rivuletB+.51*smoothstep(.1,.82,asym)),max(.0,f*r-.23*warp)+.75);
 // A brittle crust breaks the channels into a few exposed ribbons
 // and hot scabs. Use metre-scale features at the long lens.
 float crust=fb(p*float3(1.27f,.87,1.27f)+warp,3);
 float t=1.78f*drop-clock*7.f+4.2f*warp;
 float width=.13+.19*smoothstep(.31,.71,crust);
 float core=1.f-smoothstep(.02,width,seam+.094*(.48-crust));
 float openRock=smoothstep(.27,.66,crust+.067*sin(t)+.27*warp);
 float flow=(.86+.14*sin(t))*(.09+.91*openRock);
 float mouth=exp(-1.91f*r-.53*drop)*(.81+.12*cos(clock*5.f))*(.28+crust);
 float rim=exp(-3.24f*seam-.06*drop)*(.22+.82*crust);
 return heat*(float3(3.6f,.67,.079)*mouth+float3(2.83f,.394,.041)*core*flow+float3(.31,.026,.004)*rim);
}
__attribute__((noinline)) float4 valley(float3 p,float depth,float clock){
 // Attenuate distant ridges with the same ochre skylight. Keep
 // the red steam concentrated at the water's edge.
 float haze=smoothstep(23.f,126.f,depth);
 float drift=fb(p*float3(.087,.205,.073)+float3(sin(clock),.26*cos(clock),cos(clock)),3);
 float steam=exp(-max(p.y,0.f)*(.32+.29*drift))*(.24+.84*drift);
 float extent=smoothstep(5.f,54.f,depth);
 float mist=exp(-max(p.y-2.f,0.f)*.115)*(.27+.74*drift);
 float3 air=mix(float3(.14,.041,.019),float3(.32,.108,.044),haze);
 air+=float3(.48,.078,.009)*steam;
 return float4(air,min(.78,haze*(.151+.16*mist)+extent*(.024+.39*steam+.14*mist)));
}
// One thermal field on both sides of the contact. Its coordinates remain
// fixed to the basin while wave height and entrained clinker change.
__attribute__((noinline)) float4 outflow(float3 p,float clock){
 float a=p.x< -14.f?-2.154f:p.z>0.f?-.36:1.76f;
 float2 dir=float2(sin(a),cos(a));
 float d=a< -1.f?29.f:a<0.f?32.f:30.f;
 float2 q=p.xz-(d-4.18f)*dir;
 float dist=length(q);
 if(dist>5.6f)return float4(0.f);
 float x=dot(q,float2(dir.y,-dir.x)),z=dot(q,dir);
 float tilt=dot(q,float2(.91,.41));
 float eddy=fb(float3(q*2.14f+.33*float2(sin(clock*4.f),cos(clock*4.f)),dist+.1*tilt),4);
 float grain=fb(p*6.2f+.43*sin(clock*7.f+5.f*dist),4);
 float r=length(float2(x*1.25f,z*.72))+.24*(eddy-.49);
 float wake=.5+.5*sin(15.f*r-clock*21.f+grain*7.f+eddy*5.f);
 float salt=fb(p*14.8f+.47*sin(clock*7.f+dist*5.f),3);
 float pulse=.16+.64*eddy+.32*grain+.17*wake;
 float crust=smoothstep(.36,.79,eddy+.29*grain-.16*wake+.27*(salt-.4));
 float light=clamp((1.24f-.28*r)*pulse-.49*crust+.29*(salt-.42),.03,1.18f);
 float foam=smoothstep(.56,.9,grain+.17*salt)*(.21+.79*wake);
 float fade=1.f-smoothstep(.91,2.77f,r+.54*(grain-.4));
 float3 color=float3(4.4f,.82,.095)*light*light+float3(.93,.064,.004)*light+float3(1.46f,.61,.13)*foam;
 return float4(color,fade);
}
struct Material{float3 albedo,emission;float rough,metal;};
__attribute__((noinline)) Material material(int id,float3 p,thread float3& n,bool nearHit,float clock,float viewDist){
 float a=fb(p*3.1,4),b=noise(p*51),f=noise(p*163);
 float3 grain=float3(b,noise(p*51+31),noise(p*51+6))-.5;
 float3 pores=float3(f,noise(p*163+8),noise(p*163+21))-.5;
 float3 bump=grain*.31+pores*.21;
 Material m={float3(.047,.044,.057),float3(0),.48,0};
 if(id==5){
   float2 flow=p.xz;
   float radius=length(flow);
   flow=turn(flow,.43*sin(clock+radius*.38)+.089*sin(3*clock+radius*.68));
   flow+=float2(1.23*sin(2*clock+p.z*.18),.97*cos(2*clock+p.x*.26));
   float3 q=float3(flow.x*.64,.43*sin(clock*3),flow.y*.98);
   float u=fb(q*1.26),v=fb(q+9);
   float3 w=q+float3(u,0,v)*2.24+a*.16;
   float k=fb(w*1.25,6);
   float vein=edge(w*.59);
   float chips=fb(p*14,4);
   float film=fb(float3(w.x*3.2,w.y,w.z*8)+chips*.66,5);
   k+=.24*(film-.49);
   float t=clamp((.408-k)*7.9+.87*exp(-vein*13)+.73*(chips-.5)+.087*(b-.5),0.f,1.f);
   t=max(t,.37*exp(-vein*34));
   float front=exp(-sq((radius-2.12-.19*sin(5*clock+p.x*2))/.18));
   t=max(t,.72*front*smoothstep(.174,.647,chips));
   float heat=sq(t)*(.28+1.17*chips);
   m.emission=float3(7.5*heat,1.41*sq(heat),.189*heat*heat*heat)+float3(.44,.024,.002)*t;
   m.albedo=float3(.027,.022,.039)*(.4+a);
   m.rough=.193+.14*smoothstep(14.,33.,viewDist)+.34*smoothstep(.36,.67,k);
   bump=bump*(.66-.44*t)*(1.-.76*smoothstep(10.,29.,viewDist))+(float3(a,0,v)-float3(.5,0,.5))*.55;
 }else if(id==1){
   // Rolled gold with long polishing marks, softer tool marks at a distance
   // and low-reflectance pits. Both colour and roughness follow the wear.
   float grainA=noise(p*float3(28.,331.,81.));
   float grainB=noise(p.yzx*float3(29.,265.,93.));
   float fine=1.-smoothstep(2.7,8.,viewDist);
   float cuts=smoothstep(.67,.91,max(grainA,grainB))*fine;
   float hammer=noise(p*22.+.19);
   float pat=smoothstep(.51,.79,a+.13*b)*smoothstep(.29,.68,b+.07*f);
   float pits=smoothstep(.71,.92,.71*b+.29*f)*smoothstep(.31,.61,a);
   float castGold=step(1.45,p.z)*step(abs(p.x),1.48)*(1.-smoothstep(2.56,2.74,p.y));
   pat=saturate(.9*pat+.66*pits)*(1.-.72*castGold);
   m.albedo=mix(float3(1.,.71,.29),float3(.194,.068,.021),pat);
   m.metal=1.;
   m.rough=.152+.129*hammer+.2*pat+.135*cuts+.047*(1.-fine)-.054*castGold;
   bump=(grain*.059+pores*.035*fine+float3(hammer-.5,grainA-.5,grainB-.5)*float3(.041,.037*fine,.039*fine))*(1.+pat*1.5-.58*castGold);
 }else if(id==3){
   m.albedo=float3(.014,.00021,.0011);
   m.rough=.082+.027*a+.013*b;
   bump*=.012;
 }else if(id==4){
   m.emission=float3(6,1.025,.149)*(.68+a)*(.92+.17*sin(6*clock+p.y*6)+.11*sin(clock*11+p.y*12));bump*=.145;
 }else if(id==6){
   // Eroded joints, raised terraces and small deposits of cooled lava.
   float3 layer=p+float3(.31,.2,.29)*fb(p*.57,4);
   layer+=.19*float3(fb(p*3.14,4),fb(p*3.74+9.,4),fb(p*4.3+6.,3));
   float fracture=edge(layer*float3(.97,.74,.97));
   float bedding=fb(layer*float3(.94,5.4,1.13),4);
   float recess=exp(-fracture*32.)*smoothstep(.29,.64,noise(p*1.64));
   float slab=smoothstep(.26,.72,bedding+.14*a);
   float worn=.44+.63*noise(layer*8.2)+.18*b;
   m.albedo=mix(float3(.019,.013,.026),float3(.159,.126,.14),slab)*worn*(1.-.81*recess);
   float chipped=fb(p*5.3+3.2,4);
   float grit=fb(p*17.9,3);
   float joint=edge(layer*2.51+chipped*.12);
   float stria=noise(layer*float3(2.4,22.6,2.9));
   float cleft=exp(-joint*38.)*smoothstep(.26,.58,chipped);
   m.albedo*=mix(.34,1.27,smoothstep(.21,.73,chipped*.54+grit*.34+stria*.21))*(1.-cleft*.75);
   bump+=float3(grit-.48,stria-.48,chipped-.48)*(.42+cleft);
   m.albedo*=.47+.77*smoothstep(.22,.77,noise(p*11.+chipped)+.33*(grit-.51));
   m.rough=.58+.29*bedding-.22*exp(-abs(p.y)*4.);
   bump*=.69+1.41*recess;
   bump.y+=.31*(bedding-.48);
   m.emission=float3(.77,.082,.018)*exp(-max(0.,p.y)*1.6)*recess*smoothstep(.47,.68,a);
   if(length(p.xz)>20.f){
     float range=length(p.xz);
     float3 rock=p*float3(.81,.26,.82)+.24*noise(p*.69);
     float flutes=fb(rock,4);
     float seams=abs(noise(rock*2.9f)-.47);
     float columns=abs(noise(rock*float3(1.95f,.44,1.95f))-.47);
     // Oxidised basalt is almost neutral in shade. Inclined fractured
     // strata catch the same bronze skylight as the metalwork.
     float beddingPlane=p.y+.29*p.x+.16*p.z+.74*flutes;
     float strata=abs(noise(float3(p.x*.55,beddingPlane*2.47f,p.z*.58))-.52);
     float ribs=abs(noise(rock*float3(1.61f,.38,1.61f)+.59*flutes)-.54);
     float shelf=smoothstep(.13,.37,ribs+.41*strata);
     float soot=(.34+.65*flutes+.35*smoothstep(.03,.28,seams))*(.55+.69*shelf);
     float facing=smoothstep(-.23,.84,n.y);
     float fractureLight=(.23+.78*facing)*(.39+1.12f*flutes);
     m.albedo=mix(float3(.015,.012,.011),float3(.118,.096,.082),clamp(.43*fractureLight,0.f,1.f))*soot;
     m.albedo*=mix(.51,1.07f,smoothstep(.02,.16,seams))*(1.f-.79*recess);
     float closeUp=1.f-smoothstep(5.f,38.f,viewDist);
     m.albedo*=mix(1.f,.43+grit+.19*stria,closeUp);
     bump=bump*(.14+.5*closeUp)+float3(flutes-.43,strata-.19,ribs-.25)*.56;
     m.rough=.72+.15*flutes-.19*exp(-abs(p.y)*1.82f);
     // Narrow fracture faces trap light. Filter their finest relief
     // before it falls below a pixel in the distant ridges.
     float crack=abs(noise(rock*1.46f+.41*strata)-.47);
     float cleave=exp(-16.f*crack)*smoothstep(.19,.63,flutes);
     float flakes=fb(p*float3(1.81f,2.53f,1.52f)+.31*shelf,3);
     float ash=smoothstep(.22,.71,flakes+.2*strata);
     float strength=smoothstep(7.f,22.f,viewDist);
     m.albedo*=mix(1.f,(.55+.72*ash)*(1.f-.72*cleave),strength);
     bump+=strength*float3(flakes-.46,cleave-.19,strata-.21)*.38;
     float bounceLight=exp(-max(p.y,0.f)*.77)*(.21+.94*flutes);
     float dusk=smoothstep(1.4f,5.7f,p.y);
     float ledge=smoothstep(.05,.98,dot(n,normalize(float3(-.82,.25,-.48))));
     m.emission+=float3(.174,.029,.003)*bounceLight;
     m.emission+=float3(.076,.022,.004)*ledge*soot*dusk*(.34+.91*ash)*(1.f-.84*cleave);
     if(range>70.f)m.emission+=mountainFire(p,clock);
     if(range<35.f){
       float3 melt=cascade(p,-2.154f,29.f,6.15f,clock)+cascade(p,-.36,32.f,4.35f,clock)+cascade(p,1.76f,30.f,5.5f,clock);
       float fluid=smoothstep(.09,.87,melt.r);
       bump*=1.f-.91*fluid;
       m.rough=mix(m.rough,.27,fluid);
       m.emission+=melt;
     }
   }


 }else{
   float3 w=p+.31*float3(fb(p*1.64,5),fb(p*2+7,5),fb(p*2.55+12,4))+.037*a+.009*b;
   float e=edge(w*.705);
   float hairline=edge(w*2.07);
   float hot=smoothstep(.39,.69,fb(p*.762+4))*(.28+.72*smoothstep(.23,.72,a));
   float cracks=exp(-e*213)+.21*exp(-hairline*217);
   float erosion=smoothstep(.392,.688,a*.53+b*.25+.22*f);
   float mask=smoothstep(.23,1.56,abs(p.x))+.27;
   hot*=mask*(.24+1.4*erosion);
   if(id==2)hot*=.29;
   float damage=saturate(exp(-e*58)+.52*exp(-hairline*108));
   float stain=fb(p*.98+15);
   m.albedo=mix(float3(.026,.022,.03),float3(.136,.127,.126),smoothstep(.288,.691,stain*.63+a*.37));
   m.albedo*= (.49+.34*b+.21*f+.57*erosion)*(1-.71*damage);
   if(id==2)m.albedo*=.31;
   m.emission=float3(2.65,.29,.031)*hot*cracks*(1.06+.54*sin(clock*5-p.y*4+p.x));
   m.rough=.324+.21*a+.103*b+.068*erosion;
   float chips=smoothstep(.62,.751,.57*b+.43*f);
   float aeolian=noise(p*float3(22,104,22)+a*6);
   m.albedo*=.67+.54*aeolian+.26*f-.57*chips;
   m.rough+=.17*chips-.063*aeolian;
   bump*=.46+damage*2.7+.81*smoothstep(.56,.77,a)+1.81*chips;
   if(nearHit){
     // Approximate the relief gradient of the flaked stone and eroded fissures.
     float3 u=normalize(cross(n,abs(n.y)>.97?float3(1,0,0):float3(0,1,0)));
     float3 v=cross(n,u);
     float3 dx=u*.004,dy=v*.004;
     float gx=noise((p+dx)*51)-noise((p-dx)*51),gy=noise((p+dy)*51)-noise((p-dy)*51);
     bump+=(u*gx+v*gy)*(.21+.42*chips);
     float3 ridge=u*(edge((w+dx)*.705)-edge((w-dx)*.705))+v*(edge((w+dy)*.705)-edge((w-dy)*.705));
     bump-=ridge*92*exp(-e*58);
   }
 }
 if(nearHit){
   if(id==0||id==2)bump*=1.-.45*smoothstep(4.,18.,viewDist);
   n=normalize(n+bump);
 }
 return m;
}
// Trace paired swept leaves, a beaded border and two concentric grooves
// in the local tangent plane of the fluted stone. Distances are in metres.
float chasing(float2 p){
 float r=length(p);
 float a=atan2(p.y,p.x+.000001);
 float u=a*12.+2.85*r;
 float leaf=.76+.56*cos(u);
 float line=abs(r-leaf)*(.25+.75*sq(cos(u)));
 float v=a*12.-3.17*r;
 float inner=abs(r-.807-.439*cos(v))*(.235+.765*sq(cos(v)));
 float heart=min(abs(r-.237),abs(r-.172-.022*cos(12.*a)));
 inner=min(inner,heart);
 float fine=abs(r-1.362-.029*cos(3.*u));
 float dots=length(float2(r-1.456,.060*sin(36.*a)));
 float d=min(min(abs(r-1.518),abs(r-1.409)),min(fine,dots*.69));
 return min(d,min(line,inner));
}
__attribute__((noinline)) void engraving(float3 p,float3 v,float clock,float dist,thread float3& n,thread Material& m){
 float2 loc=turn(float2(p.y-1.876,p.z),.304);
 if(loc.y> -1.49)return;
 float2 uv=float2(p.x,(loc.x-1.06)*.95);
 float radius=length(uv);
 if(radius>1.58)return;
 float k=smoothstep(1.49,1.71,-loc.y);
 float width=.015+.014*smoothstep(6.,22.,dist);
 float d=chasing(uv);
 float cut=k*(1.-smoothstep(.001,width,d));
 if(cut<.001)return;
 float2 dx=float2(.006,0.);
 float2 gradient=float2(chasing(uv+dx)-chasing(uv-dx),chasing(uv+dx.yx)-chasing(uv-dx.yx));
 float3 slope=float3(gradient.x,.794*gradient.y,-.249*gradient.y);
 slope.xz=turn(slope.xz,yaw(clock));
 n=normalize(n-49.*cut*(slope-n*dot(n,slope)));
 // Dark incisions at normal incidence, warm burnished bevels at a rake.
 float glancing=1.-smoothstep(.16,.86,abs(dot(v,n)));
 float polished=cut*(.26+.74*glancing)*(.61+.39*noise(p*61.));
 m.albedo=mix(m.albedo*(1.-.68*cut),float3(.86,.476,.127),polished);
 m.metal=.86*polished;
 m.rough=mix(m.rough,.235,polished);
 float3 r=reflect(-v,n);
 float gleam=exp(-sq((r.y-.15)*3.3));
 m.emission=m.emission*(1.-cut)+float3(1.,.54,.149)*polished*(.24+.97*gleam+.89*glancing);
}
// Two elongated light reflections. The polished dome sees the same
// sky sources as the adjacent gold. No synthetic stripe on the horizon.
__attribute__((noinline)) float3 jewellery(int k,float3 p,float3 n,float3 v,Material m,float clock,float3 eyePos){
 float3 r=reflect(-v,n);
 // A narrow warm reflection sweeps from the crown to the tears
 // as the camera crosses the front arc. Reverse travel reverses it.
 float bearing=atan2(eyePos.x,eyePos.z);
 float height=3.09-5.36*bearing;
 float dy=p.y-height+.24*p.x+.122*sin(2.2*p.x);
 float gate=exp(-sq(dy/.391))*smoothstep(-1.35,1.1,p.z+.31*p.y);
 gate*=1.-smoothstep(1.64,2.23,abs(p.x))*(1.-smoothstep(2.7,3.74,p.y));
 float lobe=exp(-sq((r.x+.48*r.y-.16)*2.41));
 float small=exp(-sq(dy/.109))*exp(-sq((r.x+.28)*3.16));
 float3 sweep=float3(1.,.829,.49)*gate*(.48+2.94*lobe+5.4*small);
 float face=smoothstep(.03,.68,r.z);
 float sharp=1./(.085+sq(m.rough)*.97);
 float card=exp(-sq((r.x+.51+.09*r.y)*sharp)-sq((r.y-.46)*4.17))*face;
 float slit=exp(-sq((r.x-.74)*sharp*2.)-sq((r.y-.23)*7.9))*face;
 float3 lights=float3(1.,.94,.88)*card+float3(1.,.64,.37)*slit*.73;
 if(k==1){
   float broad=exp(-sq((r.x+.38)*2.67)-sq((r.y-.41)*1.96))*face;
   float fire=exp(-sq((r.y+.46)*3.1))*(.37+.63*noise(r*4.+p+.28*sin(clock*2.)));
   float molten=step(1.45,p.z)*step(abs(p.x),1.48)*(1.-smoothstep(2.56,2.74,p.y));
   float horizon=exp(-sq((r.y+.28)*1.87))*molten;
   return m.albedo*(float3(.54,.29,.057)*horizon+lights*1.74+sweep+float3(.34,.32,.36)*broad+float3(.41,.132,.035)*fire)*(1.-m.rough);
 }
 // Corundum. Trace a refracted chord to an ellipsoidal back on the
 // center stone, with a unit sphere approximation for small settings.
 float3 rayIn=refract(-v,n,1./1.76);
 float3 inward=rayIn;
 inward.xz=turn(inward.xz,-yaw(clock));
 float3 ctr=float3(0.,3.94825,1.83483);
 float3 delta=p-ctr;
 float size=.046;
 float chord=-2.*dot(rayIn,n);
 float3 back=normalize(n+rayIn*chord);
 if(abs(p.x)<.21 && length(delta)<.38){
   float3 radii=float3(.199,.336,.148);
   float3 pos=delta,dir=inward;
   pos.yz=turn(delta.yz,.304)/radii.yz;pos.x/=radii.x;
   dir.yz=turn(inward.yz,.304);dir/=radii;
   float travel=-2.*dot(pos,dir)/dot(dir,dir);
   back=normalize((pos+dir*travel)/radii);
   back.yz=turn(back.yz,-.304);
   back.xz=turn(back.xz,yaw(clock));
   size=.148;
   chord=travel/size;
 }
 float3 inside=p+inward*size*chord*.77;
 float cloud=fb(inside*30.+.35,4);
 float silk=smoothstep(.59,.84,noise(inside*float3(64.,304.,71.)+cloud*1.92));
 float nv=saturate(dot(n,v));
 float3 reflected=reflect(rayIn,back);
 float3 key=normalize(float3(-.65,.81,.89));
 float caustic=saturate(dot(reflected,key));
 float arc=exp(-sq((caustic-.88)*12.));
 float base=exp(-sq((n.y+.46)*3.7)-sq((n.x-.31)*1.79));
 float optical=abs(chord)*(.74+.43*cloud);
 float3 beer=exp(-float3(.89,4.38,3.36)*optical);
 float focus=.114+.68*sq(caustic)+1.26*arc+2.95*base;
 float seat=smoothstep(.01,.57,nv);
 float3 ruby=beer*focus*seat*(.27+1.09*cloud+.27*silk);
 return ruby+float3(.008,.00019,.00067)+lights*.91+sweep*.24;
}
// Recover the exact interpolation triangle under each point, including
// the widely spaced grid cells near the distant basalt outcrops.
float surfaceY(float2 p,float phase,device const Vertex* sea,uint side) {
 float2 u=sign(p)*min(abs(p)/11,powr(abs(p)/103,float2(1.f/9)));
 for(int j=0;j<6;j++){
   float2 u8=u*u;u8*=u8;u8*=u8;
   u-=(11*u+103*u*u8-p)/(11+927*u8);
 }
 uint2 cell=uint2(clamp(floor((.5+.5*u)*(side-1)),float2(0),float2(side-2)));
 uint i=cell.y*side+cell.x;
 float3 a=sea[i].p.xyz,b=sea[i+1].p.xyz,c=sea[i+side].p.xyz;
 float2 f=saturate((p-a.xz)/float2(b.x-a.x,c.z-a.z));
 if(f.x+f.y>1){a=sea[i+side+1].p.xyz;f=1-f.yx;}
 return (1-f.x-f.y)*(a.y+wave(a.xz,phase).x)+f.x*(b.y+wave(b.xz,phase).x)+f.y*(c.y+wave(c.xz,phase).x);
}
// Replay the past 3.6 seconds at the material point. This is a deterministic
// wetting history even when seeking, wrapping the loop or changing cameras.
__attribute__((noinline)) float3 waterline(float3 uv,float3 p,float3 geom,thread float3& n,thread Material& mat,
                 float phase,device const Vertex* sea,uint side,bool rock,thread float& wet) {
 float gap=p.y-surfaceY(p.xz,phase,sea,side);
 float tide=-gap,stain=-gap;
 for(int i=1;i<=18;i++){
   float age=i*.2;
   float past=phase-age*PI/8;
   float previous=rock ? surfaceY(p.xz,past,sea,side)-p.y :
      surfaceY(turn(uv.xz,yaw(past)),past,sea,side)-lift(past)-uv.y;
   tide=max(tide,previous-.049*age);
   stain=max(stain,previous-.019*age);
 }
 float3 upright=uv*float3(18,3.4,18);
 float streak=fb(upright,4);
 float fine=noise(uv*92);
 float capillary=.012+.054*streak+.008*fine+.025*smoothstep(.53,.79,streak);
 float history=tide+capillary;
 float soaked=1-smoothstep(.018,.081,-stain-capillary);
 float bead=powr(smoothstep(.5,.79,streak),2.f);
 float run=bead*(1-smoothstep(.005,.146,gap))*(.62+.38*sin(28*uv.y+phase*20+7*streak));
 wet=max(1-smoothstep(.001,.047,-history),run);
 wet=max(wet,1-smoothstep(.012,.054,gap));
 float3 up=float3(0,1,0);
 float ridge=exp(-abs(history+.014)*142);
 float lip=exp(-max(gap,0.f)*83);
 float3 smoothN=normalize(mix(n,geom,.76*wet)+up*(.29*lip+.249*ridge+.113*run));
 n=smoothN;
 mat.albedo*=1-.49*soaked-.22*wet;
 mat.rough=mix(mat.rough,(rock?.399:.176)+.074*fine,wet);
 return (rock?.29:1.)*float3(1.67,.347,.05)*(lip*(.14+.27*streak)+ridge*(.009+.028*fine))+float3(.32,.067,.019)*run;
}


// The same object-space relief drives the slope, colour and roughness.
// Long cooling joints cross inclined broken sheets. The centimetre-scale
// pores fade before they can alias. The liquid itself carries no rock grain.
__attribute__((noinline)) float reliefStone(float3 p,float micro){
 float warp=fb(p*2.71f,4)+.34*noise(p*12.7f)-.63;
 float3 q=p*float3(2.16f,.84,2.61f)+warp*float3(.68,.51,.58);
 float joint=abs(noise(q)-.51);
 float along=p.y+.23*p.x+.14*p.z+.091*warp;
 float bed=abs(noise(float3(q.x*.76,along*6.2f,q.z*.84))-.48);
 float block=smoothstep(.015,.11,joint)*(.39+.55*smoothstep(.016,.12,bed));
 float fissure=edge(q*1.15f+warp*.43);
 float split=exp(-19.f*fissure)*smoothstep(.28,.63,noise(p*5.9f));
 float flakes=fb(p*float3(9.6f,14.3f,9.7f)+warp*1.38f,3);
 float poreBand=smoothstep(.36,.68,noise(q*2.91f+flakes*.51));
 float pits=poreBand*smoothstep(.55,.86,noise(p*54.2f+flakes*1.43f));
 float crumbs=noise(p*57.5f);
 return .26*block-.19*split+.63*flakes+micro*(.12*crumbs-.16*pits);
}
__attribute__((noinline)) void detailStone(float3 p,float distanceToEye,float3 view,float clock,thread float3& n,thread Material& m){
 float rock=1.f-smoothstep(.11,.61,m.emission.r);
 float amount=rock*(1.f-smoothstep(10.f,25.f,distanceToEye));
 if(amount<.001)return;
 float3 tangent=normalize(cross(n,abs(n.y)>.94?float3(1.f,0.f,0.f):float3(0.f,1.f,0.f)));
 float3 across=cross(n,tangent);
 float width=.0026+.00084*distanceToEye;
 float micro=1.f-smoothstep(6.f,14.f,distanceToEye);
 float3 du=tangent*width,dv=across*width;
 float h=reliefStone(p,micro);
 float3 grad=tangent*(reliefStone(p+du,micro)-reliefStone(p-du,micro))
          +across*(reliefStone(p+dv,micro)-reliefStone(p-dv,micro));
 float3 carved=normalize(n-grad*(.0125/width));
 n=normalize(mix(n,carved,amount));
 float cavities=1.f-smoothstep(.21,.56,h);
 float crest=smoothstep(.39,.72,h);
 float soot=fb(p*24.12f,3);
 float glass=crest*smoothstep(.23,.78,soot);
 m.rough=mix(m.rough,.52+.28*cavities+.14*soot-.15*glass,amount);
 m.albedo*=mix(1.f,(.52+1.51f*crest)*(.54+1.08f*soot),amount);
 m.emission*=1.f-.65*amount*cavities;

 // A broad vertical light follows the actual spillway. It warms facets
 // facing the falling sheet, while fractured pockets stay dark.
 float a=p.x< -14.f?-2.154f:p.z>0.f?-.36:1.76f;
 float d=a< -1.f?29.f:a<0.f?32.f:30.f;
 float2 delta=(d-3.94f)*float2(sin(a),cos(a))-p.xz;
 float dist2=dot(delta,delta);
 float fall=1.f/(1.f+.73*dist2);
 float3 l=normalize(float3(delta.x,.37-p.y*.31,delta.y));
 float3 halfway=normalize(view+l);
 float spec=pow(clamp(dot(n,halfway),0.f,1.f),14.f+16.f*glass);
 float light=.93+.08*sin(clock*13.f+p.y*3.f)+.048*sin(clock*7.f-p.y*6.f);
 float facing=max(0.f,dot(n,l));
 float glow=light*(.05+.95*facing)*(.11+.46*crest+.73*spec)*(1.f-.81*cavities);
 m.emission+=amount*float3(.49,.088,.014)*glow*fall;
}
 // A broken hot rim rides the crest. Darker scales of cooling crust
 // come apart where fast-moving ripples climb the bank.
__attribute__((noinline)) float3 runupLight(float3 p,float liftAbove,float clock){
 float ripple=fb(p*float3(11.3f,6.4f,11.3f)+.4*sin(9.f*clock+p.y*6.f),3);
 float surgeHeat=smoothstep(.002,.17,liftAbove);
 float flecks=smoothstep(.36,.72,ripple+.08*sin(clock*16.f+p.y*11.f));
 return float3(1.97f,.286,.033)*surgeHeat*(.039+.88*flecks)+float3(1.15f,.29,.03)*flecks*flecks*surgeHeat;
}
float3 fresnel(float3 f0,float c){return f0+(1-f0)*powr(saturate(1-c),5.f);}
float smith(float c,float a2){return 2*c/(c+sqrt(a2+(1-a2)*c*c)+.00001);}
float3 path(ray r,primitive_acceleration_structure scene,device const Vertex* verts,device const uint* idx,thread uint& rng,thread float& depth,float clock,bool quick,device const Vertex* sea,uint side){
 ray primary=r;
 intersector<triangle_data> hit;hit.assume_geometry_type(geometry_type::triangle);
 float3 sum=0,through=1;float wetReturn=0;
 for(int bounce=0;bounce<4;bounce++){
   auto q=hit.intersect(r,scene);
   if(q.type==intersection_type::none){sum+=through*sky(r.direction,bounce==0,clock);break;}
   if(quick&&bounce>0){
     // Bound secondary energy for the interactive sampler. Use a filtered
     // radiance estimate on the rough crust instead of undersampling caustics.
     int other=int(verts[idx[q.primitive_id*3]].p.w);
     float3 env=other==5?float3(1.16,.145,.027):other==4?float3(4,1,.12):other==1?float3(.38,.211,.097):float3(.048,.027,.028);
     if(other==8)env=float3(1.33,.21,.025);
     if(other==9)env=float3(2.18,.39,.05);
     if(other==5){
       float3 origin=r.origin+r.direction*q.distance;
       env*=.6+.85*noise(origin*1.27+sin(clock));
       if(wetReturn>.02){
        float3 waterN=float3(0,1,0);
        Material reflected=material(5,origin,waterN,false,clock,0.);
        env=mix(env,float3(.075,.032,.03)+min(reflected.emission,float3(4.3)),.87*wetReturn);
       }
     }
     sum+=through*env;break;
   }
   if(!bounce)depth=q.distance;
   uint i=q.primitive_id*3;
   Vertex a=verts[idx[i]],b=verts[idx[i+1]],c=verts[idx[i+2]];
   float2 st=q.triangle_barycentric_coord;
   float3 p=r.origin+r.direction*q.distance,V=-r.direction;
   float3 ng=normalize(cross(b.p.xyz-a.p.xyz,c.p.xyz-a.p.xyz));
   if(dot(ng,V)<0)ng=-ng;
   float3 n=normalize((1-st.x-st.y)*a.n.xyz+st.x*b.n.xyz+st.y*c.n.xyz);
   if(dot(n,ng)<0)n=-n;
   int id=int(a.p.w);
   bool wash=id==8;
   if(wash)id=5;
   if(id==9){
     float crest=max(0.f,p.y-surfaceY(p.xz,clock,sea,side));
     float temperature=.43+.39*noise(p*6.)+.27*exp(-crest*3.);
     sum+=through*float3(4.2,.81,.089)*temperature*temperature*(.61+.39*dot(n,V));
     break;
   }
   float3 uv=p;
   if(id<5&&a.n.w==0){uv.xz=turn(p.xz,-yaw(clock));uv.y-=lift(clock);}
   float3 smoothNormal=n;
   auto mat=material(id,uv,n,bounce==0,clock,q.distance);
   if(!bounce&&id==2)engraving(uv,V,clock,q.distance,n,mat);
   if(!bounce&&id==6&&length(p.xz)>19.)detailStone(uv,q.distance,V,clock,n,mat);
   if(!bounce&&(id==1||id==3))sum+=jewellery(id,uv,n,V,mat,clock,primary.origin);
   float wet=0;
   if(!bounce&&(id==0||id==2||id==6)&&p.y<.73)
     sum+=waterline(uv,p,smoothNormal,n,mat,clock,sea,side,id==6,wet);

   if(id==5){
      float dist=smoothstep(18.f,55.f,q.distance);
      float hot=fb(uv*float3(.62,.6,1.2)+.34*sin(clock*2),3);
      mat.emission=mix(mat.emission,float3(.17,.022,.01)+float3(2.14,.475,.074)*hot*hot,.84*dist);
      mat.rough+=.16*dist;
   }
 float contactWeight=0.f;
 if((id==5||id==6)&&p.y<.98&&length(p.xz)>19.f&&length(p.xz)<35.f){
   float4 pool=outflow(p,clock);
   // At macro distance, integrate the scattered light just above the
   // hitting point on a plane halfway between the bank and the lake.
   // This keeps the bright eddies continuous even on a grazing ray.
   if(!bounce&&pool.w>.001&&q.distance<12.f){
     float a=p.x< -14.f?-2.154f:p.z>0.f?-.36:1.76f;
     float2 axis=float2(sin(a),cos(a));
     float radius=a< -1.f?29.f:a<0.f?32.f:30.f;
     float3 normal=normalize(float3(-axis.x,1.f,-axis.y));
     float dz=dot(p.xz,axis)-radius+4.18f;
     float span=(dz-p.y)*.7071/max(.35,dot(normal,V));
     float nearBank=(1.f-smoothstep(.28,1.83f,abs(dz)))*(1.f-smoothstep(.24,.86,p.y));
     float scatter=.79*smoothstep(.0,.28,pool.w)*nearBank*(1.f-smoothstep(8.f,12.f,q.distance));
     float3 plane=p+V*span;
     float3 across=float3(axis.y,0.f,-axis.x)*.072;
     float4 radiance=.54*outflow(plane,clock)+.23*(outflow(plane-across,clock)+outflow(plane+across,clock));
     pool.rgb=mix(pool.rgb,radiance.rgb,scatter);
     pool.w=mix(pool.w,smoothstep(.0,.7,radiance.w),scatter);
   }
   if(pool.w>0.f){
     float gap=id==5?0.f:max(0.f,p.y-surfaceY(p.xz,clock,sea,side));
     float blend=pool.w*(1.f-smoothstep(.018,.41+.28*noise(p*3.7f),gap));
     contactWeight=blend;
     mat.emission=mix(mat.emission,pool.rgb,blend);
     mat.albedo=mix(mat.albedo,float3(.025,.009,.01),blend);
     mat.rough=mix(mat.rough,.36,blend);
     float3 ripple=float3(noise(p*5.f)-.5,1.f,noise(p*5.f+8.f)-.5);
     n=normalize(mix(n,ripple,blend));
     wet*=1.f-blend;
   }
 }
   if(wash){
     float rise=max(0.f,p.y-surfaceY(p.xz,clock,sea,side));
     float crust=smoothstep(.003,.077,rise);
     mat.emission=mix(mat.emission,mat.emission*.61+runupLight(p,rise,clock),crust);
     mat.rough=mix(mat.rough,.39,crust);
   }
   sum+=through*mat.emission*contactWeight;through*=1-contactWeight;
   if(id==4&&a.n.w>0)mat.emission*=a.n.w;
   if(id==4&&a.n.w==0){
     if(uv.z<.15)mat.emission*=.45;
     if(uv.z>1.5&&abs(uv.x)>.5)mat.emission*=mix(.91,.22,smoothstep(2.48,2.72,p.y-lift(clock)));
   }
   if(!bounce&&id!=4){
      float glow=0;
      for(int j=0;j<9;j++){
       float3 light=vents[j].xyz+float3(0,.33*vents[j].w,0)-p;
       glow+=max(0.f,dot(n,normalize(light)))*(.81+.14*sin(clock*9+j*7)+.13*sin(clock*14+j*3))*sq(vents[j].w)/(1+dot(light,light));
      }
      sum+=through*glow*float3(.79,.121,.026)*(mat.albedo+.021);
   }
   if(dot(n,V)<=0)n=ng;
   if(!bounce){
    float fog=1-exp(-.026*max(q.distance-19.f,0.f)-q.distance*.00033);
    if(id==6&&length(p.xz)>20.){
       float4 air=valley(p,q.distance,clock);
       sum+=through*air.xyz*air.w;through*=1-air.w;fog=0;
    }else if(id==6)fog*=.145+.32*exp(-max(p.y,0.f)*.54);
    else if(id!=5)fog=.002;
    sum+=through*fog*float3(.635,.085,.037);through*=1-fog;
   }
   sum+=through*mat.emission;
   if(id==4)break;
   float3 f0=id==3?float3(.076):mix(float3(.044+.063*wet),mat.albedo,mat.metal);
   float3 kd=(1-mat.metal)*mat.albedo;
   float nv=max(.001f,dot(n,V)),a2=sq(sq(mat.rough));
   if(quick)a2=max(a2,mat.metal>.5?.013f:id==3?.006f:.046f-.044f*wet);
   float3 start=p+ng*.00055;
   // Explicit area-light sampling. The narrow horizon source and broad sky key
   // are independent of the radiance used for environment bounces.
   for(int l=0;l<(bounce?1:2);l++){
     float3 axis=l?normalize(float3(-.76,.94,.78)):normalize(sun);
     float3 power=l?float3(2.56,2.18,2.18):float3(7.42,2.46,.638);
     if(id==6&&l==1)power*=mix(float3(1),float3(.52,.21,.079),wet*smoothstep(17.f,24.f,length(p.xz)));
     float3 L=frame(axis,polar(rnd(rng)*2*PI,1-rnd(rng)*(l?.091:.00053)));
     // Integrate the finite softbox lobe analytically on polished
     // stones. An individual random key sample would produce fireflies.
     bool polish=l==1&&(id==1||id==3);
     if(quick||polish)L=axis;
     float nl=dot(n,L);
     if(nl<.0001||dot(ng,L)<0)continue;
     ray shadow(start,L,.0001,240.f);
     hit.accept_any_intersection(true);
     auto blocked=hit.intersect(shadow,scene);
     hit.accept_any_intersection(false);
     if(blocked.type!=intersection_type::none)continue;
     float3 H=normalize(L+V);
     float nh=saturate(dot(n,H));
     float variance=polish?max(a2,id==3?.029f:.041f):a2;
     float D=variance/(PI*sq(nh*nh*(variance-1)+1));
     float3 F=fresnel(f0,dot(H,L));
     float3 spec=F*(D*smith(nv,a2)*smith(nl,a2)/(4*nv));
     sum+=through*power*((1-F)*kd*(nl/PI)+min(spec,float3(4)));
   }
   if(bounce==3)break;
   if(quick){
     // Split the diffuse lobe analytically into sky and molten hemispheres.
     // Trace a real second segment for glossy returns and occlusion.
     wetReturn=wet;
     float3 diffuse=mix(float3(.98,.121,.03),float3(.21,.23,.34),n.y*.5+.5);
     sum+=through*kd*diffuse;
     float3 L=reflect(-V,n);
     if(dot(L,ng)<=0)break;
     through*=fresnel(f0,nv)*(.91-.27*mat.rough);
     r=ray(start,L,.0001f,240.f);
     continue;
   }
   float prob=mat.metal?1.f:id==3?.88f:clamp(.22+.39*wet+.66*powr(1-saturate(nv),4.f),.22f,.92f);
   float u=rnd(rng),phi=rnd(rng)*2*PI;
   float3 L;
   if(rnd(rng)<prob){
     float3 H=frame(n,polar(phi,sqrt((1-u)/(1+(a2-1)*u))));
     L=reflect(-V,H);
     float nl=dot(n,L),vh=dot(V,H);
     if(nl<=0||vh<=0)break;
     through*=fresnel(f0,vh)*(smith(nv,a2)*smith(nl,a2)*vh/max(.00001f,nv*dot(n,H)*prob));
   }else{
     L=frame(n,polar(phi,sqrt(u)));
     through*=kd*(1-fresnel(f0,dot(normalize(V+L),L)))/(1-prob);
   }
   if(dot(ng,L)<=0)break;
   if(bounce>=1){
     float survive=clamp(max3(through.x,through.y,through.z),.08f,.94f);
     if(rnd(rng)>survive)break;through/=survive;
   }
   r=ray(start,L,.0001f,240.f);
 }
 return min(sum+flame(primary,depth,clock,rnd(rng)),float3(26.f));
}
kernel void integrate(primitive_acceleration_structure scene [[buffer(0)]],device const Vertex* verts [[buffer(1)]],device const uint* idx [[buffer(2)]],constant Frame& f [[buffer(3)]],device float4* film [[buffer(4)]],device const Vertex* rest [[buffer(5)]],uint2 xy [[thread_position_in_grid]]){
 uint k=xy.y*f.w+xy.x;
 float3 axis=f.target.xyz-f.eye.xyz,back=normalize(axis),right=normalize(cross(back,float3(0,1,0))),up=cross(right,back);
 float4 total=f.start?film[k]:float4(0);
 for(uint i=f.start;i<f.start+f.count;i++){
   uint rng=hash(k^(i*0x9e3779b9u));
   float2 jitter=f.realtime?(i%2==0?float2(.18,.35):float2(.82,.65)):float2(rnd(rng),rnd(rng));
   float2 screen=(float2(xy)+jitter-.5*float2(f.w,f.h))*2/f.h;
   float3 aim=axis+(right*screen.x-up*screen.y)*length(axis)*tan(f.eye.w*PI/360);
   float phi=rnd(rng)*2*PI;
   float3 lens=(right*cos(phi)+up*sin(phi))*f.target.w*sqrt(rnd(rng))*(f.realtime?.14:1.);
   float depth=220;
   float3 value=path(ray(f.eye.xyz+lens,normalize(aim-lens),.002f,240.f),scene,verts,idx,rng,depth,f.time*PI/8,f.realtime!=0,rest+f.water,f.side);
   total+=float4(value,depth);
 }
 film[k]=total;
}

// Compact edge-preserving filter and diffusion for live playback. The offline
// renderer uses the full image pyramid while this pass stays GPU-resident.
kernel void resolveFilm(constant Frame& f [[buffer(3)]],device const float4* film [[buffer(4)]],device uchar4* output [[buffer(6)]],uint2 xy [[thread_position_in_grid]]){
 uint k=xy.y*f.w+xy.x;
 float4 raw=film[k]/f.count;
 float3 sum=raw.rgb*2.35,glow=0;float wt=2.35;
 int2 end=int2(f.w-1,f.h-1);
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    int2 delta=int2(i,j);
    int2 p=clamp(int2(xy)+delta,int2(0),end);
    float4 a=film[p.y*f.w+p.x]/f.count;
    float3 d=(a.rgb-raw.rgb)/(raw.rgb+.14);
    float w=1/(1+dot(d,d)*.33+sq((a.w-raw.w)*9));
    sum+=w*a.rgb;wt+=w;
    for(int s=3;s<=12;s*=2){
     p=clamp(int2(xy)+delta*s,int2(0),end);
     glow+=min(film[p.y*f.w+p.x].rgb/f.count,float3(3));
    }
 }
 float2 uv=(float2(xy)+.5)/float2(f.w,f.h)-.5;
 float3 c=(sum/wt+glow*.00173)*(1-.72*dot(uv,uv));
 c=saturate(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14));
 output[k]=uchar4(uchar3(255*powr(c,float3(1./2.2))+.5),255);
}
