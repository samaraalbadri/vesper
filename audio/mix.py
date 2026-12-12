"""Build three sample-aligned stereo loops from the field recordings in takes/."""
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile

base = Path(__file__).resolve().parent
rate = 48000
n = rate*16
t = np.arange(n)/rate
phase = t*np.pi/8
sin, cos = np.sin, np.cos

def read(take):
    data = subprocess.check_output(['ffmpeg','-v','error','-i',str(base/'takes'/f'{take}.mp3'),
                                    '-ar',str(rate),'-ac','2','-f','f32le','-'])
    return np.frombuffer(data,'<f4').astype(float).reshape(-1,2)

def band(x, low, high):
    sos = signal.butter(2, [low,high], btype='bandpass', fs=rate,output='sos')
    return signal.sosfiltfilt(sos,x,axis=0)

def level(x, db):
    return x*10**(db/20)/np.sqrt(np.mean(x*x))

def bed(data, start, speed, low, high):
    # Equal-power overlap before the wrap. Leave the two samples at the
    # actual join consecutive in the source for every layer.
    size = rate*2
    first = round(rate*start)
    a = signal.resample_poly(data[first:first+round((n+size)*speed)],100,round(100*speed),axis=0)
    a = band(a,low,high)
    f = np.linspace(0,np.pi/2,size)[:,None]
    a[:size] = cos(f)*a[n:n+size]+sin(f)*a[:size]
    return a[:n]

def cue(dst, src, mark, at, speed, before, after, db, pan=0):
    # 'mark' is the sound's attack, not the start of the source region.
    left,right = round(rate*before), round(rate*after)
    start = round((mark-before*speed)*rate)
    x = signal.resample_poly(src[start:start+round((left+right)*speed)+4],100,round(speed*100),axis=0)
    x = x[:left+right]
    f = np.linspace(0,np.pi/2,left)
    x[:left] *= sin(f[:,None])**2
    x[left:] *= cos(np.linspace(0,np.pi/2,right)[:,None])**2
    dst[(np.arange(-left,right)+round(at*rate))%n] += level(x,db)*np.sqrt([1-pan,1+pan])

def pressure(u):
    # Approximate the moving jaw with three probes. Same phase and wave
    # vectors as lift(), yaw() and wave() in native/trace.metal.
    yaw=.16*sin(phase)+.036*sin(phase*2)
    z0=2.57-.25*u*u
    x,z=u*cos(yaw)-z0*sin(yaw),u*sin(yaw)+z0*cos(yaw)
    r=np.hypot(x,z)
    s=np.clip((r-1.41)/1.75,0,1)
    h=(.072*sin(1.83*x+1.29*z-7*phase)+.042*sin(-2.9*x+2.13*z-10*phase)
       +.046*np.exp(-.16*abs(r-3))*sin(6.45*r-14*phase)+.018*sin(3.1*x+8.2*z-17*phase))
    return h*s*s*(3-2*s)-.114*sin(2*phase)-.029*sin(3*phase)

height=np.stack([pressure(x) for x in (-.8,0,.8)])
rise=(height-np.roll(height,rate//6,axis=1)).mean(axis=0)*6
hits=signal.find_peaks(np.tile(rise,3),distance=rate*1.28,prominence=.145)[0]
hits=[i for i in hits if n<=i<2*n]
print('Wash attacks', [round(float(i/rate-16),3) for i in hits])

lapping=read(654444)
water=level(bed(lapping,6,.88,100,11500),-32)
wet=band(lapping,75,10500)
for j,i in enumerate(hits):
    k=i%n
    gain=-35+np.clip(36*rise[k]+height[:,k].mean()*9,0,8)
    side=np.clip((height[2,k]-height[0,k])*2,-.36,.36)
    cue(water,wet,[28.50,35.45,40.80,3.30,49.15,5.4][j%6],k/rate,
        [.74,.95,.81,.86,.78][j%5],.36,1.55,gain,side)

# A slower, more distant surf layer. The two strongest washes follow
# the sculpture settling into the water on the two halves of the shot.
surf=read(585620)
deep=level(bed(surf,6,.68,46,1300),-27)
quake=band(read(369485),17,100)
for j,half in enumerate((0,8)):
    idx=max([i%n for i in hits if half<=(i%n)/rate<half+8],key=lambda k:rise[k])
    when=idx/rate
    cue(deep,quake,5.48,when-.22,[1.86,1.54][j],1.9,5.6,[-23,-24][j])
    cue(deep,band(surf,65,4100),[25.90,38.15][j],when+.12,.72,1.05,2.7,-28)

wood=read(86342)
fire=np.zeros_like(water)
for i,(start,speed) in enumerate(((.24,.77),(7,.83))):
    # Match the two nearest major vents' power modulation.
    power=.93+.11*sin(9*phase+i*7)+.103*sin(14*phase+i*3)
    crackle=level(bed(wood,start,speed,58,9600),-32)
    fire+=.095*np.tanh(crackle/.095)*(power[:,None]**2.3)*([1,.46] if i==0 else [.46,1])
fire+=level(bed(wood,4,.49,43,510),-30)
tracks=dict(water=water,fire=fire,deep=deep)
mix=sum(tracks.values())
gain=min(.77/np.max(abs(mix)),10**(-20/20)/np.sqrt(np.mean(mix**2)))
for name,x in tracks.items():
    assert np.max(abs(x*gain))<1
    wavfile.write(base/(name+'.wav'),rate,np.rint(x*gain*32767).astype('<i2'))
    print(name,'peak',abs(x*gain).max(),'rms',np.sqrt(np.mean((x*gain)**2)))
print('gain',gain,'peak mix',abs(mix*gain).max())
