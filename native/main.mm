#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#include <iostream>
#include <vector>
#include <chrono>
#include "lens.h"
using Buffer=id<MTLBuffer>;
using namespace std;
void check(bool ok, NSString *reason){
 if (!ok){ NSLog(@"%@",reason); exit(1); }
}
MTL4BufferRange rangeOf(Buffer b){return MTL4BufferRangeMake(b.gpuAddress,b.length);}
struct Frame {
 uint32_t width,height,start,count;
 float eye[3],fov,look[3],aperture,time; uint32_t realtime,water,side;
};
int main(int argc,char** argv){@autoreleasepool{
 auto device=MTLCreateSystemDefaultDevice();
 check(device.supportsRaytracing && [device supportsFamily:MTLGPUFamilyMetal4],@"Requires a Metal 4 GPU with ray tracing");
 NSError *err=nil;
 auto code=[NSString stringWithContentsOfFile:@"native/trace.metal" encoding:NSUTF8StringEncoding error:&err];
 check(code!=nil,err.description);
 auto opt=[MTLCompileOptions new]; opt.languageVersion=MTLLanguageVersion4_0;
 // Preserve finite ray contributions across divergent material branches.
 opt.optimizationLevel=MTLLibraryOptimizationLevelSize;
 opt.mathMode=MTLMathModeSafe;
 opt.mathFloatingPointFunctions=MTLMathFloatingPointFunctionsPrecise;
 auto lib=[device newLibraryWithSource:code options:opt error:&err];
 check(lib!=nil,err.description);
 auto pipeline=[device newComputePipelineStateWithFunction:[lib newFunctionWithName:@"integrate"] error:&err];
 check(pipeline!=nil,err.description);
 auto display=[device newComputePipelineStateWithFunction:[lib newFunctionWithName:@"resolveFilm"] error:&err];
 check(display!=nil,err.description);
 auto deform=[device newComputePipelineStateWithFunction:[lib newFunctionWithName:@"animate"] error:&err];
 check(deform!=nil,err.description);
 auto q=[device newMTL4CommandQueue];
 auto alloc=[device newCommandAllocator];
 auto event=[device newSharedEvent];
 auto set=[device newResidencySetWithDescriptor:[MTLResidencySetDescriptor new] error:&err];
 check(set!=nil,err.description);
 [q addResidencySet:set];
 auto buffer=[&](size_t n){
   Buffer b=[device newBufferWithLength:n options:MTLResourceStorageModeShared];
   check(b!=nil,@"GPU allocation failed"); [set addAllocation:b];return b;
 };
 FILE *file=fopen(getenv("VESPER_LIVE")?".cache/live":".cache/world","rb");check(file!=nullptr,@"Run make first");
 uint32_t nv=0,nt=0;
 check(fread(&nv,4,1,file)&&fread(&nt,4,1,file),@"Bad header");
 Buffer vertices=buffer(nv*32ul),indices=buffer(nt*12ul);
 check(fread(vertices.contents,32,nv,file)==nv && fread(indices.contents,12,nt,file)==nt,@"Bad geometry");fclose(file);
 cerr<<device.name.UTF8String<<" / Metal 4 / "<<nt<<" triangles\n";
 const float *vdata=(float*)vertices.contents;
 uint32_t water=0,end=0;
 while(water<nv && vdata[water*8+3]!=5)water++;
 end=water;while(end<nv && vdata[end*8+3]==5)end++;
 uint32_t side=uint32_t(round(sqrt(double(end-water))));
 check(side>1 && side*side==end-water,@"Sea must be a square indexed grid");
 Buffer rest=buffer(vertices.length);
 memcpy(rest.contents,vertices.contents,vertices.length);
 auto geo=[MTL4AccelerationStructureTriangleGeometryDescriptor new];
 geo.vertexBuffer=rangeOf(vertices);geo.vertexFormat=MTLAttributeFormatFloat3;geo.vertexStride=32;
 geo.indexBuffer=rangeOf(indices);geo.indexType=MTLIndexTypeUInt32;geo.triangleCount=nt;geo.opaque=YES;
 auto desc=[MTL4PrimitiveAccelerationStructureDescriptor new];desc.geometryDescriptors=@[geo];desc.usage=MTLAccelerationStructureUsageRefit;
 auto sizes=[device accelerationStructureSizesWithDescriptor:desc];
 auto as=[device newAccelerationStructureWithSize:sizes.accelerationStructureSize];
 [set addAllocation:as];
 Buffer scratch=buffer(max(sizes.buildScratchBufferSize,sizes.refitScratchBufferSize));
 Buffer params=buffer(sizeof(Frame));
 auto td=[MTL4ArgumentTableDescriptor new];td.maxBufferBindCount=7;
 auto args=[device newArgumentTableWithDescriptor:td error:&err];check(args!=nil,err.description);
 [args setResource:as.gpuResourceID atBufferIndex:0];
 [args setAddress:vertices.gpuAddress atIndex:1];[args setAddress:indices.gpuAddress atIndex:2];
 [args setAddress:params.gpuAddress atIndex:3];
 [args setAddress:rest.gpuAddress atIndex:5];
 uint64_t serial=0;
 auto submit=[&](auto encode){@autoreleasepool{
    [set commit];[alloc reset];
    auto cb=[device newCommandBuffer];[cb beginCommandBufferWithAllocator:alloc];
    auto enc=[cb computeCommandEncoder];encode(enc);[enc endEncoding];[cb endCommandBuffer];
    [q commit:&cb count:1];[q signalEvent:event value:++serial];
    check([event waitUntilSignaledValue:serial timeoutMS:60000],@"GPU timeout");
 }};
 submit([&](auto enc){[enc buildAccelerationStructure:as descriptor:desc scratchBuffer:rangeOf(scratch)];});
 
 Buffer preview=nil,accum=nil;
 auto render=[&](Frame f,int spp,string path){@autoreleasepool{
   auto clock=chrono::steady_clock::now();
   check(f.width>0 && f.height>0 && f.width<=8192 && f.height<=8192 && spp>0,@"Invalid size");
   f.water=water; f.side=side; f.realtime=getenv("VESPER_LIVE")!=nullptr;
   size_t n=size_t(f.width)*f.height;
   if(!accum || accum.length<n*16){
     if(accum){[set removeAllocation:preview];[set removeAllocation:accum];}
     accum=buffer(n*16);preview=buffer(n*4);
   }
   [args setAddress:accum.gpuAddress atIndex:4];
   [args setAddress:preview.gpuAddress atIndex:6];
   memcpy(params.contents,&f,sizeof(f));
   submit([&](auto enc){
     [enc setComputePipelineState:deform];[enc setArgumentTable:args];
     [enc dispatchThreads:MTLSizeMake(nv,1,1) threadsPerThreadgroup:MTLSizeMake(128,1,1)];
     [enc barrierAfterEncoderStages:MTLStageDispatch beforeEncoderStages:MTLStageAccelerationStructure visibilityOptions:MTL4VisibilityOptionNone];
     [enc refitAccelerationStructure:as descriptor:desc destination:nil scratchBuffer:rangeOf(scratch)];
   });
   int step=max(1,min(16,int(4000000/(f.width*f.height))));
   for(int s=0;s<spp;s+=step){
     f.start=s; f.count=min(spp-s,step);memcpy(params.contents,&f,sizeof(f));
     submit([&](auto enc){
       [enc setComputePipelineState:pipeline];[enc setArgumentTable:args];
       [enc dispatchThreads:MTLSizeMake(f.width,f.height,1) threadsPerThreadgroup:MTLSizeMake(8,8,1)];
       if(f.realtime){
        [enc barrierAfterEncoderStages:MTLStageDispatch beforeEncoderStages:MTLStageDispatch visibilityOptions:MTL4VisibilityOptionNone];
        [enc setComputePipelineState:display];
        [enc dispatchThreads:MTLSizeMake(f.width,f.height,1) threadsPerThreadgroup:MTLSizeMake(8,8,1)];
       }
     });
     if(argc>=5 && spp>8 && (s+f.count==spp || s%8==0))cerr<<"\r"<<s+f.count<<"/"<<spp<<flush;
   }
   if(f.realtime){
     FILE* dest=path=="-"?stdout:fopen(path.c_str(),"wb");fwrite(preview.contents,4,n,dest);if(dest!=stdout)fclose(dest);
   }else develop((simd_float4*)accum.contents,f.width,f.height,spp,path);
   if(argc>=5 || getenv("VESPER_LOG"))cerr<<" "<<path<<" "<<chrono::duration<double>(chrono::steady_clock::now()-clock).count()<<" s\n";
 }};
 Frame f={960,640,0,0,{7.2,4.15,16.3},29.4,{-.34,3.12,0},.021};
 if(argc>=5){
  f.width=atoi(argv[1]);f.height=atoi(argv[2]);
  if(argc>=12) {for(int i=0;i<3;i++){f.eye[i]=atof(argv[5+i]);f.look[i]=atof(argv[8+i]);}f.fov=atof(argv[11]);}
  if(argc>=13) f.aperture=atof(argv[12]);
  if(argc>=14) f.time=atof(argv[13]);
  render(f,atoi(argv[3]),argv[4]);
 }else {
  int s;string name;
  while(cin>>f.width>>f.height>>s>>name>>f.eye[0]>>f.eye[1]>>f.eye[2]>>f.look[0]>>f.look[1]>>f.look[2]>>f.fov>>f.aperture>>f.time){
    render(f,s,name);if(name!="-")cout<<name<<endl;
  }
 }
}}
