#import <ImageIO/ImageIO.h>
#import <simd/simd.h>
template<class F> void rows(int h,F fn){dispatch_apply(h,DISPATCH_APPLY_AUTO,^(size_t y){fn(y);});}
using Pixel=simd_float4;
using Layer=std::vector<Pixel>;
inline int at(int x,int y,int w,int h){return std::clamp(y,0,h-1)*w+std::clamp(x,0,w-1);}
inline float luma(Pixel p){return p.x*.26f+p.y*.63f+p.z*.11f;}
// Depth and luminance range filter followed by linear-light diffusion at five scales.
void develop(Pixel* raw,int w,int h,int spp,std::string path){
 int n=w*h;
 Layer rgb(n),glow(n);
 for(int i=0;i<n;i++)raw[i]/=float(spp);
 rows(h,[&](size_t j){
  int y=j;
  for(int x=0;x<w;x++){
    int i=y*w+x;
    Pixel a=raw[i],sum=a;float wt=1;
    float lum=luma(a),sigma=(.09f+lum*.85f)*sqrtf(8.f/spp);
    for(int dy=-2;dy<=2;dy++)for(int dx=-2;dx<=2;dx++){
     Pixel b=raw[at(x+dx,y+dy,w,h)];
     float d=(luma(b)-lum)/sigma;
     float z=(a.w-b.w)/(.0025f*a.w+.001f);
     float r=1/(1+d*d+z*z+.5f*(dx*dx+dy*dy));
     sum+=b*r;wt+=r;
    }
    rgb[i]=sum/wt;
  }
 });
 Layer src=rgb;
 int sw=w,sh=h;
 for(int k=0;k<7 && sw>2 && sh>2;k++){
   int dw=sw/2,dh=sh/2;
   Layer dest(dw*dh);
   for(int y=0;y<dh;y++)for(int x=0;x<dw;x++){
     int p=y*2*sw+2*x;
     dest[y*dw+x]=(src[p]+src[p+1]+src[p+sw]+src[p+sw+1])*.25f;
   }
   if(k>=1){
    rows(h,[&](size_t y){
     for(int x=0;x<w;x++){
      float u=(x+.5f)*dw/w-.5f,v=(y+.5f)*dh/h-.5f;
      int ix=floorf(u),iy=floorf(v);u-=ix;v-=iy;
      auto row=[&](int t){return dest[at(ix,t,dw,dh)]*(1-u)+dest[at(ix+1,t,dw,dh)]*u;};
      glow[y*w+x]+=(row(iy)*(1-v)+row(iy+1)*v)*.009f;
     }
    });
   }
   src.swap(dest);sw=dw;sh=dh;
 }
 std::vector<unsigned char> bytes(n*4);
 rows(h,[&](size_t y){
  for(int x=0;x<w;x++){
    int i=y*w+x;
    float u=(x+.5f)/w-.5f,v=(y+.5f)/h-.5f;
    Pixel c=(rgb[i]+glow[i])*(1.0f-.72f*(u*u+v*v));
    unsigned int r=i*747796405u+2891336453u;r=((r>>((r>>28u)+4u))^r)*277803737u;
    float grain=((r&65535)/65535.f-.5f)*2.7f;
    for(int ch=0;ch<3;ch++){
     float t=std::max(0.f,c[ch]);
     float a=t*(2.51f*t+.03f)/(t*(2.43f*t+.59f)+.14f);
     bytes[i*4+ch]=std::clamp(int(255*powf(a,1.f/2.2f)+.5f+grain),0,255);
    }
    bytes[4*i+3]=255;
  }
 });
 if(path=="-"){fwrite(bytes.data(),4,n,stdout);fflush(stdout);return;}
 if(path.ends_with(".rgba")){
    FILE* stream=fopen(path.c_str(),"wb");
    if(!stream)exit(1);
    fwrite(bytes.data(),4,n,stream);fclose(stream);return;
 }
 auto space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
 auto ctx=CGBitmapContextCreate(bytes.data(),w,h,8,w*4,space,kCGImageAlphaNoneSkipLast);
 auto image=CGBitmapContextCreateImage(ctx);
 NSURL *url=[NSURL fileURLWithPath:@(path.c_str())];
 auto file=CGImageDestinationCreateWithURL((__bridge CFURLRef)url,CFSTR("public.png"),1,nil);
 CGImageDestinationAddImage(file,image,nil);
 if(!CGImageDestinationFinalize(file))exit(1);
 CFRelease(file);CGImageRelease(image);CGContextRelease(ctx);CGColorSpaceRelease(space);
}
